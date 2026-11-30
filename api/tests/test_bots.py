import asyncio
from pathlib import Path

import pytest

from site_api import bots
from site_api.store import D1Store

from .fake_d1 import FakeD1

SAMPLE = (Path(__file__).parent / "crawlers_sample.json").read_text()
PATTERNS = bots.all_patterns(SAMPLE)

CHROME = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
IPHONE = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
)

CASES = [
    # People, including on networks real people browse through.
    (CHROME, "", ""),
    (IPHONE, "Comcast Cable Communications, LLC", ""),
    (CHROME, "Cloudflare, Inc.", ""),  # WARP
    (IPHONE, "Akamai Technologies, Inc.", ""),  # iCloud Private Relay
    (CHROME, "Google Fiber Inc.", ""),
    # From the crawler list; the longest matching pattern names the bot.
    ("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "", "Googlebot"),
    ("Googlebot-Image/1.0", "Google LLC", "Googlebot-Image"),
    ("Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)", "", "Ahrefs"),
    ("Wget/1.21.4", "", "Wget"),
    ("python-requests/2.32.3", "Amazon.com, Inc.", "python-requests"),
    ("Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)", "", "Slackbot-LinkExpanding"),
    # Built-in generic patterns catch bots the list doesn't know.
    ("Mozilla/5.0 (compatible; BrandNewBot/0.1)", "", "bot"),
    ("Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/120.0.0.0", "", "headless browser"),
    ("", "", "no UA"),
    ("undefined", "", "no UA"),
    # A normal browser from a hosting network.
    (CHROME, "DigitalOcean, LLC", "DigitalOcean"),
    (CHROME, "Amazon.com, Inc.", "AWS"),
    (IPHONE, "Hetzner Online GmbH", "Hetzner"),
]


@pytest.mark.parametrize(("ua", "network", "label"), CASES)
def test_classify(ua, network, label):
    assert bots.classify(ua, network, PATTERNS) == label


@pytest.mark.parametrize(
    ("regex", "instances", "text"),
    [
        ("Googlebot\\/", [], "Googlebot/"),
        ("[wW]get", [], "wget"),
        ("AdsBot-Google([^-]|$)", [], "AdsBot-Google"),
        ("Ahrefs(Bot|SiteAudit)", ["AhrefsBot/7.0", "AhrefsSiteAudit/6.1"], "Ahrefs"),
        ("Mediapartners \\(Googlebot\\)", [], "Mediapartners (Googlebot)"),
        ("^Seekbot", [], "Seekbot"),
        ("colou?r-bot", [], "r-bot"),
    ],
)
def test_literal(regex, instances, text):
    assert bots._literal(regex, instances) == text


def test_community_list_drops_short_and_browser_patterns():
    patterns = {p for _, p, _ in bots.community_patterns(SAMPLE)}
    assert "googlebot/" in patterns and "wget" in patterns
    assert not patterns & {"ds9", "safari/", "mozilla/5"}


def test_no_builtin_pattern_matches_a_browser():
    for ua in bots.BROWSER_UAS:
        assert bots.classify(ua, "", bots.builtin_patterns()) == "", ua


def test_refresh_stores_patterns_and_retags_only_changed_visits():
    db = FakeD1()
    store = D1Store(db)
    old = [("ua", "sneaky", "Sneaky")]
    rows = [
        ("a", "Sneaky/1.0", "", "Sneaky"),  # unchanged
        ("b", "Mozilla/5.0 (compatible; Googlebot/2.1)", "", ""),  # newly a bot
        ("c", CHROME, "", "Sneaky"),  # was wrongly tagged
        ("d", "", "", ""),  # no UA
    ]
    for id_, ua, network, bot in rows:
        db.conn.execute(
            "INSERT INTO visits (id, ts, user_agent, network, bot) VALUES (?, ?, ?, ?, ?)",
            (id_, f"2026-01-01T00:00:0{ord(id_) - 96}.000Z", ua, network, bot),
        )
    visits = [dict(r) for r in db.conn.execute("SELECT id, user_agent, network, bot FROM visits")]
    patterns = [*PATTERNS, *old]
    sql = bots.refresh_sql(patterns, visits, 123.0)
    assert sql.count("UPDATE visits") == 3  # Googlebot, "" and "no UA"
    db.conn.executescript(sql)

    tags = dict(db.conn.execute("SELECT id, bot FROM visits").fetchall())
    assert tags == {"a": "Sneaky", "b": "Googlebot", "c": "", "d": "no UA"}
    stored = asyncio.run(store.get_cached(bots.PATTERNS_KEY))
    assert stored and bots.load_patterns(stored[0]) == patterns and stored[1] == 123.0


def test_refresh_sql_survives_quotes():
    db = FakeD1()
    db.conn.execute("INSERT INTO visits (id, ts, user_agent) VALUES ('it''s', 't', 'O''Brien/1')")
    patterns = [("ua", "o'brien", "O'Brien")]
    visits = [{"id": "it's", "user_agent": "O'Brien/1", "network": "", "bot": ""}]
    db.conn.executescript(bots.refresh_sql(patterns, visits, 0))
    assert db.conn.execute("SELECT bot FROM visits").fetchone()[0] == "O'Brien"


def test_hide_bots_filters_in_sql():
    store = D1Store(FakeD1())

    async def run():
        for i, (ua, network, label) in enumerate(CASES):
            ts = f"2026-01-01T00:00:{i:02d}.000Z"
            visit = {"ts": ts, "path": f"/{i}", "userAgent": ua, "network": network, "bot": label}
            await store.add_visit(visit, str(i))
        return (
            await store.recent_visits(100, 0, humans_only=True),
            await store.count_visits(humans_only=True),
        )

    people, n_people = asyncio.run(run())
    expected = [f"/{i}" for i in reversed(range(len(CASES))) if not CASES[i][2]]
    assert [v["path"] for v in people] == expected
    assert all(v["bot"] == "" for v in people)
    assert n_people == len(expected)
