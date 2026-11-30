-- Bot tagging for /admin/visits (see api/src/site_api/bots.py).
--
-- network: the network a visit came from (Cloudflare's request.cf.asOrganization).
-- Visits logged before this have ''.
ALTER TABLE visits ADD COLUMN network TEXT NOT NULL DEFAULT '';

-- bot: a short label if the visit looks automated ("Googlebot", "AWS",
-- "no UA"), else ''. Set when a visit is logged; scripts/bot_patterns.py
-- re-tags old visits whenever the patterns change.
ALTER TABLE visits ADD COLUMN bot TEXT NOT NULL DEFAULT '';
CREATE INDEX visits_people ON visits (bot, ts DESC, id DESC);

-- Until the first pattern refresh, at least tag visits with no user agent.
UPDATE visits SET bot = 'no UA' WHERE lower(trim(user_agent)) IN ('', 'undefined', 'null');
