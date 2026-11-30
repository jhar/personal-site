"""Prints SQL that stores fresh bot patterns in D1 and re-tags old visits.

    npx wrangler d1 execute DB --remote --env staging --json \
      --command "SELECT id, user_agent, network, bot FROM visits" > visits.json
    python3 scripts/bot_patterns.py visits.json > bot-patterns.sql
    npx wrangler d1 execute DB --remote --env staging --file bot-patterns.sql

Downloads the open crawler list (site_api.bots.CRAWLERS_URL; --list FILE reads
it from disk instead), merges it with the built-in patterns, and re-tags only
the visits whose label changes. Exits non-zero, printing no SQL, if the
download fails or the list looks wrong, so what's in D1 stays as it is.
"""

import argparse
import json
import sys
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api" / "src"))

from site_api import bots  # noqa: E402

# The list has ~1,500 entries; far fewer means something went wrong upstream.
MIN_COMMUNITY = 500


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    args.add_argument("visits", help="output of wrangler d1 execute --json")
    args.add_argument("--list", help="crawler-user-agents.json on disk")
    opts = args.parse_args()

    if opts.list:
        text = Path(opts.list).read_text()
    else:
        req = urllib.request.Request(bots.CRAWLERS_URL, headers={"User-Agent": "personal-site"})
        with urllib.request.urlopen(req, timeout=30) as res:
            text = res.read().decode()
    community = bots.community_patterns(text)
    if len(community) < MIN_COMMUNITY:
        sys.exit(f"only {len(community)} crawler patterns, expected at least {MIN_COMMUNITY}")
    patterns = bots.all_patterns(text)

    # wrangler prints [{"results": [...], "success": true, ...}], possibly after
    # a log line or two.
    out = Path(opts.visits).read_text()
    visits = [row for part in json.loads(out[out.index("[") :]) for row in part["results"]]
    sql = bots.refresh_sql(patterns, visits, time.time())
    updates = sql.count("\nUPDATE ")
    print(
        f"{len(patterns)} patterns ({len(community)} from the crawler list); "
        f"{len(visits)} visits, {updates} UPDATE statements",
        file=sys.stderr,
    )
    sys.stdout.write(sql)


if __name__ == "__main__":
    main()
