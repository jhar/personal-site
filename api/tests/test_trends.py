import asyncio
import json

from site_api.app import Deps, Request, handle_request
from site_api.store import D1Store

from .fake_d1 import FakeD1

# 2026-01-10 06:00 UTC, still 9 January in Los Angeles.
NOW = 1768024800.0
AUTH = {"x-admin-token": "secret", "host": "justinharrison.dev"}


def visit(ts, **over):
    return {"ip": "1.1.1.1", "country": "US", "path": "/", "referrer": "", "ts": ts, **over}


async def no_movies():
    return []


def trends(visits, query, headers=AUTH):
    store = D1Store(FakeD1())

    async def run():
        for i, v in enumerate(visits):
            await store.add_visit(v, str(i))
        d = Deps(store=store, fetch_movies=no_movies, admin_token="secret", now=lambda: NOW)
        return await handle_request(Request("GET", "/api/admin/trends", query, headers), d)

    return asyncio.run(run())


def test_needs_the_token_and_numbers():
    assert trends([], {}, {}).status == 401
    assert trends([], {"days": "x"}).status == 400


def test_days_follow_the_time_zone_and_include_empty_ones():
    visits = [
        visit("2026-01-07T07:59:59.000Z"),  # 6 January in Los Angeles: too old
        visit("2026-01-07T08:00:00.000Z"),
        visit("2026-01-10T05:00:00.000Z"),
    ]
    body = json.loads(trends(visits, {"days": "3", "tz": "-480"}).body)
    assert body["days"] == [
        {"day": "2026-01-07", "visits": 1},
        {"day": "2026-01-08", "visits": 0},
        {"day": "2026-01-09", "visits": 1},
    ]
    utc = json.loads(trends(visits, {"days": "1"}).body)
    assert utc["days"] == [{"day": "2026-01-10", "visits": 1}]


def test_counts_people_and_groups_referrers_by_site():
    ts = "2026-01-10T01:00:00.000Z"
    visits = [
        visit(ts, path="/about", referrer="https://www.google.com/"),
        visit(ts, path="/about", referrer="https://google.com/search?q=x", ip="2.2.2.2"),
        visit(ts, referrer="https://justinharrison.dev/about"),
        visit(ts, referrer="https://[broken"),
        visit(ts, path="/bot", country="FR", referrer="https://bot.example/", bot="Googlebot"),
    ]
    body = json.loads(trends(visits, {"days": "7"}).body)
    assert (body["visits"], body["visitors"], body["bots"]) == (4, 2, 1)
    assert body["pages"] == [{"name": "/", "visits": 2}, {"name": "/about", "visits": 2}]
    assert body["referrers"] == [
        {"name": "google.com", "visits": 2},
        {"name": "https://[broken", "visits": 1},
    ]
    assert body["countries"] == [{"name": "US", "visits": 4}]


def test_no_visits_at_all():
    body = json.loads(trends([], {}).body)
    assert len(body["days"]) == 30
    assert (body["visits"], body["visitors"], body["bots"], body["pages"]) == (0, 0, 0, [])
