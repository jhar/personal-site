#!/usr/bin/env bash
# Refreshes the bot patterns in one environment's D1 and re-tags old visits.
# Usage: scripts/refresh-bot-patterns.sh staging|production
# Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, and npm ci done.
set -euo pipefail
env="$1"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

d1() { npx wrangler d1 execute DB --remote --env "$env" "$@"; }

d1 --json --command "SELECT id, user_agent, network, bot FROM visits" > "$tmp/visits.json"
python3 scripts/bot_patterns.py "$tmp/visits.json" > "$tmp/refresh.sql"
d1 --file "$tmp/refresh.sql"
