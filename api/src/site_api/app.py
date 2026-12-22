"""Routes for /api/*, kept free of Workers APIs so they can be tested with plain pytest.

src/entry.py adapts the Worker's request, env and fetch to these types.
"""

import hmac
import json
import logging
import time
import uuid
from collections import Counter
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import urlsplit

from . import bots, snek
from .letterboxd import Movie
from .net import client_key
from .store import Store, Visit

log = logging.getLogger(__name__)

NO_STORE = {"cache-control": "no-store"}
MOVIES_KEY = "letterboxd"
MOVIES_TTL_SECONDS = 15 * 60
# After Letterboxd fails, how long an isolate waits before asking it again.
MOVIES_RETRY_SECONDS = 60
MAX_FIELD = 1024
ADMIN_PAGE_SIZE = 100
MAX_ADMIN_PAGE_SIZE = 500
MAX_TREND_DAYS = 366
# How often visit logging may also prune expired visits, per isolate.
PRUNE_EVERY_SECONDS = 60 * 60
# How long an isolate reuses the bot patterns it read from D1.
BOT_PATTERNS_TTL_SECONDS = 10 * 60
# /api/visit rate limits. Someone reading the site logs one visit per page, so
# these only stop scripts from filling the log (and D1's free write quota).
VISITS_PER_IP_PER_HOUR = 120
VISITS_PER_HOUR = 1000
# Once a client is over its limit, this isolate stops asking D1 about it for a while.
BLOCK_SECONDS = 5 * 60
MAX_BLOCKED = 1000
# On every API response. The API only returns JSON, so it needs nothing loaded.
API_HEADERS = {
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
}


@dataclass
class Request:
    method: str
    path: str
    query: dict[str, str] = field(default_factory=dict)
    # Lower-cased header names.
    headers: dict[str, str] = field(default_factory=dict)
    # Cloudflare's request.cf: country, region, city, asOrganization.
    geo: dict[str, str] = field(default_factory=dict)
    # Request body, read only for POST.
    body: str = ""


@dataclass
class Response:
    status: int
    headers: dict[str, str]
    body: str = ""


@dataclass
class Deps:
    store: Store
    fetch_movies: Callable[[], Awaitable[list[Movie]]]
    admin_token: str | None = None
    # Visits older than this many days are deleted (staging); None keeps them all.
    visit_retention_days: int | None = None
    now: Callable[[], float] = time.time


async def handle_request(req: Request, deps: Deps) -> Response:
    res = await _route(req, deps)
    res.headers = {**API_HEADERS, **res.headers}
    return res


async def _route(req: Request, deps: Deps) -> Response:
    route = ROUTES.get(req.path)
    if route is None:
        return _json(404, {"error": "not found"}, NO_STORE)
    handler = route.get(req.method)
    if handler is None:
        return _json(405, {"error": "method not allowed"}, NO_STORE)
    return await handler(req, deps)


async def _log_visit(req: Request, deps: Deps) -> Response:
    path = req.query.get("path", "")
    if not path.startswith("/") or path.startswith("/admin"):
        return Response(204, NO_STORE)

    h, geo = req.headers, req.geo
    visit: Visit = {
        "ip": _clip(h.get("cf-connecting-ip")) or "unknown",
        # Cloudflare's request.cf geolocation.
        "country": _clip(geo.get("country")) or "unknown",
        "region": _clip(geo.get("region")) or "unknown",
        "city": _clip(geo.get("city")) or "unknown",
        "path": _clip(path),
        "referrer": _referrer(req.query.get("referrer")),
        "userAgent": _clip(h.get("user-agent")),
        "ts": _iso(deps.now()),
        # The network the visit came from, e.g. "Comcast Cable" or "DigitalOcean".
        "network": _clip(geo.get("asOrganization")),
    }
    try:
        if await _visit_limited(visit["ip"], deps):
            return Response(429, NO_STORE)
        visit["bot"] = bots.classify(
            visit["userAgent"], visit["network"], await _bot_patterns(deps)
        )
        await deps.store.add_visit(visit, str(uuid.uuid4()))
        if deps.now() - _last_prune.get("at", 0.0) >= PRUNE_EVERY_SECONDS:
            await _prune_visits(deps)
    except Exception:
        # Never let logging break the app
        log.exception("failed to store visit")
    return Response(204, NO_STORE)


_last_prune: dict[str, float] = {}
# Client (see net.client_key) -> when this isolate may check its limit again.
_blocked: dict[str, float] = {}


async def _visit_limited(ip: str, deps: Deps) -> bool:
    now = deps.now()
    client = client_key(ip)
    if _blocked.get(client, 0.0) > now:
        return True
    counts = await deps.store.count_visits_by_ip_since(_iso(now - 3600))
    mine = sum(n for other, n in counts.items() if client_key(other) == client)
    if mine >= VISITS_PER_IP_PER_HOUR:
        if len(_blocked) >= MAX_BLOCKED:
            _blocked.clear()
        _blocked[client] = now + BLOCK_SECONDS
        return True
    return sum(counts.values()) >= VISITS_PER_HOUR


# Per-isolate copy of the bot patterns stored by scripts/bot_patterns.py.
_patterns_cache: dict[str, Any] = {}


async def _bot_patterns(deps: Deps) -> list[bots.Pattern]:
    if deps.now() - _patterns_cache.get("at", float("-inf")) < BOT_PATTERNS_TTL_SECONDS:
        return _patterns_cache["value"]
    try:
        stored = await deps.store.get_cached(bots.PATTERNS_KEY)
        patterns = bots.load_patterns(stored[0]) if stored else bots.builtin_patterns()
    except Exception:
        log.exception("failed to load bot patterns")
        patterns = bots.builtin_patterns()
    _patterns_cache.update(value=patterns, at=deps.now())
    return patterns


async def _prune_visits(deps: Deps) -> None:
    if not deps.visit_retention_days:
        return
    _last_prune["at"] = deps.now()
    cutoff = deps.now() - deps.visit_retention_days * 86400
    await deps.store.delete_visits_before(_iso(cutoff))


# Per-isolate copy of the feed, in front of the D1 copy every isolate shares.
_movies_cache: dict[str, Any] = {}


async def _letterboxd(req: Request, deps: Deps) -> Response:
    now = deps.now()
    cached = _movies_cache.get("value")
    if cached is None or now - cached["fetched_at"] >= MOVIES_TTL_SECONDS:
        shared = await _shared_movies(deps)
        if shared and (cached is None or shared["fetched_at"] > cached["fetched_at"]):
            cached = shared
    failed_at = _movies_cache.get("failed_at", float("-inf"))
    retry_ok = now - failed_at >= MOVIES_RETRY_SECONDS
    if retry_ok and (cached is None or now - cached["fetched_at"] >= MOVIES_TTL_SECONDS):
        try:
            movies = await deps.fetch_movies()
            cached = {"body": json.dumps(movies), "fetched_at": now}
            await _save_movies(deps, cached)
        except Exception:
            log.exception("letterboxd fetch failed")
            _movies_cache["failed_at"] = now
    if cached is None:
        return _json(502, [], NO_STORE)
    _movies_cache["value"] = cached
    # Browsers may keep it for 15 minutes too, and for a day show their old copy
    # at once while they fetch a new one.
    return Response(
        200,
        {
            "content-type": "application/json",
            "cache-control": "public, max-age=900, stale-while-revalidate=86400",
        },
        cached["body"],
    )


async def _shared_movies(deps: Deps) -> dict[str, Any] | None:
    try:
        row = await deps.store.get_cached(MOVIES_KEY)
    except Exception:
        log.exception("failed to read letterboxd cache")
        return None
    return {"body": row[0], "fetched_at": row[1]} if row else None


async def _save_movies(deps: Deps, cached: dict[str, Any]) -> None:
    try:
        await deps.store.put_cached(MOVIES_KEY, cached["body"], cached["fetched_at"])
    except Exception:
        log.exception("failed to write letterboxd cache")


def _is_admin(req: Request, deps: Deps) -> bool:
    given = req.headers.get("x-admin-token", "")
    return bool(deps.admin_token) and hmac.compare_digest(
        deps.admin_token.encode(), given.encode(errors="replace")
    )


def _paging(req: Request) -> tuple[int, int]:
    """(page, per_page) from ?page= (1-based) and ?per=, clamped to sane values."""

    def num(name: str, default: int) -> int:
        try:
            return int(req.query.get(name, ""))
        except ValueError:
            return default

    per = min(max(num("per", ADMIN_PAGE_SIZE), 1), MAX_ADMIN_PAGE_SIZE)
    return max(num("page", 1), 1), per


async def _admin_visits(req: Request, deps: Deps) -> Response:
    if not _is_admin(req, deps):
        return _json(401, {"error": "unauthorized"}, NO_STORE)
    await _prune_visits(deps)
    page, per = _paging(req)
    # ?bots=hide leaves out visits that look automated; either way each visit
    # carries a "bot" label ("" for people).
    humans_only = req.query.get("bots") == "hide"
    items = await deps.store.recent_visits(per, (page - 1) * per, humans_only)
    total = await deps.store.count_visits(humans_only)
    return _json(200, {"items": items, "total": total, "page": page, "per": per}, NO_STORE)


async def _admin_trends(req: Request, deps: Deps) -> Response:
    if not _is_admin(req, deps):
        return _json(401, {"error": "unauthorized"}, NO_STORE)
    try:
        days = min(max(int(req.query.get("days", "30")), 1), MAX_TREND_DAYS)
        # Minutes ahead of UTC, for where each day starts. Real ones span -12h to +14h.
        tz = min(max(int(req.query.get("tz", "0")), -14 * 60), 14 * 60)
    except ValueError:
        return _json(400, {"error": "days and tz must be whole numbers"}, NO_STORE)
    today = datetime.fromtimestamp(deps.now() + tz * 60, UTC).date()
    first = today - timedelta(days=days - 1)
    midnight = datetime(first.year, first.month, first.day, tzinfo=UTC) - timedelta(minutes=tz)
    found = await deps.store.visit_trends(_iso(midnight.timestamp()), tz)

    by_day = {row["day"]: row for row in found["days"]}
    dates = [(first + timedelta(days=i)).isoformat() for i in range(days)]
    sites: Counter[str] = Counter()
    for row in found["referrers"]:
        # Moving around this site isn't a referral.
        host = (_host(row["name"]) or row["name"]).removeprefix("www.")
        if host != _host(f"//{req.headers.get('host', '')}"):
            sites[host] += int(row["n"])
    body = {
        "days": [
            {"day": d, "visits": int(by_day[d]["people"]) if d in by_day else 0} for d in dates
        ],
        "visits": sum(int(row["people"]) for row in found["days"]),
        "visitors": int(found["ips"][0]["n"]),
        "bots": sum(int(row["bots"]) for row in found["days"]),
        "pages": _counts(found["pages"]),
        "referrers": [{"name": host, "visits": n} for host, n in sites.most_common(10)],
        "countries": _counts(found["countries"]),
    }
    return _json(200, body, NO_STORE)


def _counts(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{"name": row["name"], "visits": int(row["n"])} for row in rows]


def _host(url: str) -> str:
    try:
        return urlsplit(url).hostname or ""
    except ValueError:
        return ""


async def _admin_snek(req: Request, deps: Deps) -> Response:
    if not _is_admin(req, deps):
        return _json(401, {"error": "unauthorized"}, NO_STORE)
    method = req.query.get("input", "keyboard")
    if method not in snek.INPUTS:
        return _json(400, {"error": "input must be keyboard or touch"}, NO_STORE)
    page, per = _paging(req)
    offset = (page - 1) * per
    scores = await deps.store.ranked_scores(method, per, offset)
    items = [{"rank": offset + i + 1, **s} for i, s in enumerate(scores)]
    total = await deps.store.count_scores(method)
    return _json(200, {"items": items, "total": total, "page": page, "per": per}, NO_STORE)


async def _snek_scores(req: Request, deps: Deps) -> Response:
    return _json(200, await snek.boards(deps.store), NO_STORE)


async def _snek_new_game(req: Request, deps: Deps) -> Response:
    if not deps.admin_token:
        return _json(503, {"error": "scoreboard unavailable"}, NO_STORE)
    return _json(200, {"token": snek.issue_token(deps.admin_token, deps.now())}, NO_STORE)


async def _snek_submit(req: Request, deps: Deps) -> Response:
    if not deps.admin_token:
        return _json(503, {"error": "scoreboard unavailable"}, NO_STORE)
    # Browsers can't send JSON cross-site without a CORS preflight, which this
    # API never approves.
    if not req.headers.get("content-type", "").startswith("application/json"):
        return _json(415, {"error": "expected application/json"}, NO_STORE)
    try:
        score_id, board = await snek.submit(
            deps.store,
            deps.admin_token,
            req.body,
            req.headers.get("cf-connecting-ip") or "unknown",
            req.geo,
            deps.now,
        )
    except snek.Rejected as e:
        return _json(e.status, {"error": e.message}, NO_STORE)
    return _json(201, {"id": score_id, "scores": board}, NO_STORE)


Handler = Callable[[Request, Deps], Awaitable[Response]]
ROUTES: dict[str, dict[str, Handler]] = {
    "/api/visit": {"GET": _log_visit},
    "/api/letterboxd": {"GET": _letterboxd},
    "/api/admin/visits": {"GET": _admin_visits},
    "/api/admin/trends": {"GET": _admin_trends},
    "/api/admin/snek": {"GET": _admin_snek},
    "/api/snek/scores": {"GET": _snek_scores, "POST": _snek_submit},
    "/api/snek/games": {"POST": _snek_new_game},
}


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _clip(value: str | None) -> str:
    return (value or "")[:MAX_FIELD]


def _referrer(value: str | None) -> str:
    # Some clients send a stringified JS undefined/null instead of nothing.
    value = (value or "").strip()
    return "" if value.lower() in ("undefined", "null") else _clip(value)


def _json(status: int, body: Any, headers: dict[str, str]) -> Response:
    return Response(status, {"content-type": "application/json", **headers}, json.dumps(body))


def reset_movies_cache() -> None:
    """Test hook."""
    _movies_cache.clear()
    _patterns_cache.clear()


def reset_rate_limits() -> None:
    """Test hook."""
    _blocked.clear()
