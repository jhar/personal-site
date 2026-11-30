"""Tags visits that look automated, for the admin visit log.

Each visit's `bot` column holds a short label ("Googlebot", "DigitalOcean",
"no UA") or "" for people. The Worker sets it when a visit is logged, using the
patterns stored in the cache table under PATTERNS_KEY (built-in ones until the
first refresh). Once a day, and after each deploy, scripts/bot_patterns.py
downloads the open crawler list at CRAWLERS_URL, stores the merged patterns and
re-tags every old visit whose label changed. That work runs in GitHub Actions,
so it costs the Worker no CPU and D1 one read per visit per day.

Patterns are case-insensitive substrings of either
- the user agent: the crawler list plus the built-in UA_PATTERNS below, or
- the network (Cloudflare's asOrganization): hosting/cloud providers, where
  real people rarely browse from. Consumer VPN/relay networks (Cloudflare WARP,
  iCloud Private Relay on Akamai/Fastly) are deliberately left out.

The longest matching user-agent pattern names the bot; the network is only used
when no user-agent pattern matches.
"""

import json
import re
from collections.abc import Iterable

CRAWLERS_URL = "https://raw.githubusercontent.com/monperrus/crawler-user-agents/master/crawler-user-agents.json"

# (field, pattern, label): field is "ua" or "network"; pattern is lower case.
Pattern = tuple[str, str, str]

# Built in, on top of the community list: generic words that catch bots the
# list hasn't heard of yet, and a few it misses.
UA_PATTERNS: tuple[tuple[str, str], ...] = (
    ("bot/", "bot"),
    ("bot;", "bot"),
    ("-bot", "bot"),
    ("crawl", "crawler"),
    ("spider", "spider"),
    ("scanner", "scanner"),
    ("headless", "headless browser"),
    ("externalhit", "facebookexternalhit"),
    ("externalagent", "meta-externalagent"),
    ("whatsapp", "WhatsApp"),
    ("preview", "link preview"),
    ("feed", "feed reader"),
    ("uptime", "uptime monitor"),
    ("monitor", "monitor"),
    ("lighthouse", "Lighthouse"),
    ("chatgpt", "ChatGPT"),
    ("perplexity", "Perplexity"),
    ("anthropic", "Anthropic"),
    ("claude", "Claude"),
    ("curl/", "curl"),
    ("wget/", "Wget"),
    ("python", "Python"),
    ("go-http", "Go-http-client"),
    ("okhttp", "okhttp"),
    ("java/", "Java"),
    ("httpclient", "HTTP client"),
    ("http-client", "HTTP client"),
    ("axios", "axios"),
    ("node-fetch", "node-fetch"),
    ("node.js", "Node.js"),
    ("undici", "undici"),
    ("scrapy", "Scrapy"),
)

NETWORKS: tuple[tuple[str, str], ...] = (
    ("amazon", "AWS"),
    ("google llc", "Google"),
    ("google cloud", "Google Cloud"),
    ("microsoft", "Microsoft/Azure"),
    ("digitalocean", "DigitalOcean"),
    ("ovh", "OVH"),
    ("hetzner", "Hetzner"),
    ("linode", "Linode"),
    ("akamai connected cloud", "Linode"),
    ("vultr", "Vultr"),
    ("choopa", "Vultr"),
    ("constant company", "Vultr"),
    ("contabo", "Contabo"),
    ("scaleway", "Scaleway"),
    ("online s.a.s", "Scaleway"),
    ("leaseweb", "Leaseweb"),
    ("m247", "M247"),
    ("datacamp", "DataCamp"),
    ("alibaba", "Alibaba Cloud"),
    ("tencent", "Tencent Cloud"),
    ("oracle", "Oracle Cloud"),
    ("huawei", "Huawei Cloud"),
    ("hostinger", "Hostinger"),
    ("ionos", "IONOS"),
    ("netcup", "netcup"),
    ("colocrossing", "ColoCrossing"),
    ("racknerd", "RackNerd"),
    ("hostwinds", "Hostwinds"),
    ("psychz", "Psychz"),
    ("quadranet", "QuadraNet"),
    ("frantech", "BuyVM"),
    ("g-core", "G-Core"),
    ("zenlayer", "Zenlayer"),
    ("censys", "Censys"),
    ("shadowserver", "Shadowserver"),
)

# Real browsers, in-app browsers included. No pattern may match any of these;
# community patterns that do are dropped.
BROWSER_UAS = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) "
    "Version/18.1 Safari/605.1.15",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36 Vivaldi/7.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0",
    "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.1 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1 Ddg/18.1",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) GSA/343.0.695551749 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Mobile/22B83 [FBAN/FBIOS;FBAV/489.0.0.38.105;FBBV/662316834;"
    "FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/80]",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Mobile/22B83 Instagram 356.0.0.20.94 (iPhone15,2; iOS 18_1; en_US; "
    "en; scale=3.00; 1179x2556; 657000000)",
    "Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) "
    "Version/17.6 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.0.0",
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) "
    "SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 13; SM-G991U Build/TP1A.220624.014; wv) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 "
    "[FB_IAB/FB4A;FBAV/489.0.0.66.81;]",
)

# Community patterns shorter than this are too likely to match by accident.
MIN_PATTERN = 4
MAX_LABEL = 32

PATTERNS_KEY = "bot-patterns"


def classify(user_agent: str, network: str, patterns: Iterable[Pattern]) -> str:
    """The visit's bot label, or "" if it looks like a person."""
    ua = (user_agent or "").strip().lower()
    if ua in ("", "undefined", "null"):
        return "no UA"
    net = (network or "").lower()
    hits = [
        (field == "network", -len(pattern), pattern, label)
        for field, pattern, label in patterns
        if pattern in (ua if field == "ua" else net)
    ]
    return min(hits)[3] if hits else ""


def builtin_patterns() -> list[Pattern]:
    return [("ua", p, label) for p, label in UA_PATTERNS] + [
        ("network", p, label) for p, label in NETWORKS
    ]


def community_patterns(crawlers_json: str) -> list[Pattern]:
    """Substring patterns from the crawler-user-agents list (its patterns are regexes)."""
    browsers = [b.lower() for b in BROWSER_UAS]
    out: dict[str, str] = {}
    for entry in json.loads(crawlers_json):
        literal = _literal(entry.get("pattern", ""), entry.get("instances") or [])
        pattern = literal.lower()
        if len(pattern) < MIN_PATTERN or any(pattern in b for b in browsers):
            continue
        label = re.sub(r"^\W+|\W+$", "", literal)[:MAX_LABEL] or literal[:MAX_LABEL]
        out.setdefault(pattern, label)
    return [("ua", p, label) for p, label in out.items()]


def all_patterns(crawlers_json: str | None) -> list[Pattern]:
    """Community + built-in; built-ins win where both have the same pattern."""
    merged = {(f, p): label for f, p, label in community_patterns(crawlers_json or "[]")}
    merged.update({(f, p): label for f, p, label in builtin_patterns()})
    return [(f, p, label) for (f, p), label in sorted(merged.items())]


def dump_patterns(patterns: Iterable[Pattern]) -> str:
    return json.dumps([list(p) for p in patterns], separators=(",", ":"))


def load_patterns(value: str) -> list[Pattern]:
    return [(f, p, label) for f, p, label in json.loads(value)]


def refresh_sql(patterns: list[Pattern], visits: Iterable[dict], now: float) -> str:
    """Stores patterns and re-tags the visits (id, user_agent, network, bot) whose label changed."""
    parts = [
        "INSERT OR REPLACE INTO cache (key, value, fetched_at) VALUES "
        f"({_q(PATTERNS_KEY)}, {_q(dump_patterns(patterns))}, {now});"
    ]
    changed: dict[str, list[str]] = {}
    for v in visits:
        label = classify(v.get("user_agent") or "", v.get("network") or "", patterns)
        if label != (v.get("bot") or ""):
            changed.setdefault(label, []).append(str(v["id"]))
    for label, ids in sorted(changed.items()):
        for i in range(0, len(ids), 500):
            id_list = ", ".join(_q(x) for x in ids[i : i + 500])
            parts.append(f"UPDATE visits SET bot = {_q(label)} WHERE id IN ({id_list});")
    return "\n".join(parts) + "\n"


def _q(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


_CASE_PAIR = re.compile(r"\[([a-zA-Z])([a-zA-Z])\]")


def _literal(regex: str, instances: list[str]) -> str:
    """The longest plain-text run of a regex that every example user agent contains."""
    # [wW]get -> wget; any other character class splits the text.
    regex = _CASE_PAIR.sub(
        lambda m: m.group(1) if m.group(1).lower() == m.group(2).lower() else "(", regex
    )
    runs, cur, i = [], "", 0
    while i < len(regex):
        c = regex[i]
        if c == "\\" and i + 1 < len(regex):
            n = regex[i + 1]
            if n.isalnum():  # \d, \s, \w...
                runs.append(cur)
                cur = ""
            else:
                cur += n
            i += 2
            continue
        if c == "[":
            runs.append(cur)
            cur = ""
            end = regex.find("]", i + 1)
            i = end + 1 if end > 0 else i + 1
            continue
        if c in "(){}|?*+^$.":
            # x?, x*, x{0,1}: x is optional, so it can't be part of the text.
            if c in "?*{":
                cur = cur[:-1]
            runs.append(cur)
            cur = ""
        else:
            cur += c
        i += 1
    runs.append(cur)
    runs = sorted((r for r in runs if r), key=len, reverse=True)
    lower = [x.lower() for x in instances]
    fits = [r for r in runs if all(r.lower() in x for x in lower)]
    return (fits or runs or [""])[0]
