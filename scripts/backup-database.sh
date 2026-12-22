#!/usr/bin/env bash
# Exports the production D1 database, checks that the export restores, and
# uploads it to R2. Prints row counts only: the data has visitors' IPs in it.
# Needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, the backup bucket's
# AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY, sqlite3 and the AWS CLI.
set -euo pipefail

if [ -z "${AWS_ACCESS_KEY_ID:-}" ] || [ -z "${AWS_SECRET_ACCESS_KEY:-}" ]; then
  echo "::error::BACKUP_ACCESS_KEY_ID and BACKUP_SECRET_ACCESS_KEY aren't set (see README); nothing was backed up."
  exit 1
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# Its output names a signed download link, so keep it out of the public log.
npx wrangler d1 export DB --remote --env production --skip-confirmation \
  --output "$tmp/export.sql" > "$tmp/log" 2>&1 \
  || { echo "::error::wrangler d1 export failed; run it locally to see why."; exit 1; }

# A backup that can't be loaded isn't one.
sqlite3 "$tmp/check.db" < "$tmp/export.sql"
visits="$(sqlite3 "$tmp/check.db" 'SELECT COUNT(*) FROM visits')"
scores="$(sqlite3 "$tmp/check.db" 'SELECT COUNT(*) FROM snek_scores')"
if [ "$visits" -eq 0 ]; then
  echo "::error::The export has no visits in it; not uploading."
  exit 1
fi

gzip -9 "$tmp/export.sql"
key="production/$(date -u +%Y-%m-%d).sql.gz"
aws s3 cp "$tmp/export.sql.gz" "s3://personal-site-backups/$key" --only-show-errors \
  --endpoint-url "https://$CLOUDFLARE_ACCOUNT_ID.r2.cloudflarestorage.com"
echo "Backed up $visits visits and $scores scores to $key."
