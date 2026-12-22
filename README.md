# personal-site

Justin Harrison's personal site: Next.js + React + Tailwind, built as a static
site and served by Cloudflare Workers, with a small Python Worker behind
`/api/*` and visits stored in Cloudflare D1. Infrastructure is Terraform;
deploys run on GitHub Actions.

## How it fits together

```
browser ──► Cloudflare Worker ──┬─► static assets      Next.js export (out/), served without running the Worker
     justinharrison.dev         └─► /api/* ─► Python    api/src (Python Worker)
                                               └─► D1    visits (no expiry), Snek-VG scores + Letterboxd cache
```

| Path                | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `/api/visit`        | Records a page view. Called by the site on every page view. At most 120 per client (an IPv4 address or IPv6 /64) and 1,000 overall per hour (429 beyond that). |
| `/api/letterboxd`   | Recent movies from Letterboxd RSS, cached 15 minutes in D1.          |
| `/api/admin/visits` | Visits, newest first, 100 a page, for `/admin/visits#token=...`.     |
| `/api/admin/trends` | Visits per day, top pages, referrers and countries, for the same page. |
| `/api/admin/snek`   | Every Snek-VG score, ranked, for the same page.                     |
| `/api/snek/games`   | POST: a signed one-time token for a new Snek-VG game.               |
| `/api/snek/scores`  | GET: top 10 Snek-VG scores each for keyboard and touch. POST: save one (see api/src/site_api/snek.py). |

Visitor country, region and city come from Cloudflare's `request.cf`, and the
IP from `CF-Connecting-IP`.

Everything in one Worker means one URL per environment and nothing to keep in
sync between a static host and an API host.

## Themes and the home page

The site has two themes, each with light and dark colours that follow the system
setting unless a visitor picks one with the footer's half-circle button. The
default, **Dekalog**, is cream and warm grey with Bodoni Moda and Jost (loaded
by `next/font`). **Classic** is the original white/slate look with the old
fonts. The other footer button switches between the themes and the choice is kept in
`localStorage`. Colours and fonts are CSS variables in `src/app/globals.css`;
components use the token utilities (`bg-page`, `text-ink`, `text-link`, ...).

The home page is the tetromino visualizer in `src/components/TetrominoViz`,
vendored from the `tetromino-viz` project. It reads its cell colours from
`--viz-cell` and `--viz-hover`, so it follows the theme too.

## Local development

Needs Node 22+, [uv](https://docs.astral.sh/uv/) and Python 3.13.

```sh
npm install
uv sync --project api
cp .dev.vars.example .dev.vars   # optional, sets the local admin token
npm run dev                      # http://localhost:3000
```

`npm run dev` runs `next dev` and `wrangler dev` together; Next proxies `/api/*`
to the Python Worker on port 8787. The Worker uses a local D1 database (SQLite
under `.wrangler/`), created and migrated on startup, so visits persist between
runs. Wrangler downloads the Python runtime the first time.

The admin page is at http://localhost:3000/admin/visits#token=dev-token.

To check the production build the way Cloudflare serves it (static assets and
the Worker together, on one port):

```sh
npm run preview   # http://localhost:3000
```

`npm run check` runs ESLint, ruff, the TypeScript check, pytest, the Snek-VG engine's
tests, the build, and a dry-run bundle of the Worker. `npm run test:e2e` runs the
browser tests in `e2e/` against the last build.

## Environments

There are two copies of the infrastructure, built from one Terraform module
(`infra/modules/site`):

| Environment | URL                                  | Terraform            | Worker                  | GitHub environment | Deploys                                 |
| ----------- | ------------------------------------ | -------------------- | ----------------------- | ------------------ | --------------------------------------- |
| staging     | https://staging.justinharrison.dev   | `infra/envs/staging` | `personal-site-staging` | `staging`          | every merge to `master`, or run by hand |
| prod        | https://justinharrison.dev           | `infra/envs/prod`    | `personal-site`         | `production`       | after staging, once approved            |

Each has its own D1 database and admin token. The domains are Workers custom
domains (`routes` in `wrangler.jsonc`): Cloudflare creates their DNS records and
certificates on deploy. Staging also keeps its `workers.dev` URL; prod's is off.

`www.justinharrison.dev` 301-redirects to `https://justinharrison.dev` (path
and query string kept), from a Single Redirect rule and a placeholder DNS
record in `infra/envs/prod/www.tf`. If a `www` record already exists in the
dashboard, delete it before applying, or the apply fails on the duplicate name.

Terraform owns the D1 databases, the www redirect, the admin tokens, the R2 buckets and the
deploy tokens. GitHub Actions deploys the Worker code and static files with
wrangler (from `wrangler.jsonc`) and applies D1 migrations, so code changes
never need a Terraform run.

## First-time Cloudflare setup

You need the Cloudflare account that holds the `justinharrison.dev` zone, with a
`workers.dev` subdomain (Workers & Pages in the dashboard picks one the first
time you open it), and Terraform 1.10+.

If `justinharrison.dev` or `staging.justinharrison.dev` already has a DNS record
(an A/CNAME pointing somewhere else), delete it first: the first deploy can't
attach a Worker to a hostname that already has one.

1. **Make a token for Terraform** (My Profile → API Tokens → Create Custom
   Token) with these account permissions: *Account API Tokens: Edit*, *D1: Edit*,
   *Workers R2 Storage: Edit*, plus *Zone: Read*, *DNS: Edit* and *Single
   Redirect: Edit* on `justinharrison.dev` (the last two are for the www
   redirect in prod). Then:

   ```sh
   export CLOUDFLARE_API_TOKEN=...
   export TF_VAR_account_id=...      # Workers & Pages → Account details
   ```

2. **Bootstrap** (once per account): creates the R2 bucket for Terraform state,
   a private bucket for database backups, and the tokens GitHub Actions uses: one
   to deploy each environment (Workers and D1 on the account, plus custom domains
   on the `justinharrison.dev` zone only), one for the scheduled jobs (D1 only)
   and one that only reaches the backup bucket.

   ```sh
   cd infra/bootstrap
   terraform init && terraform apply
   ```

   This folder uses local state. Keep its `terraform.tfstate` somewhere safe.
   R2 is free at this size, but Cloudflare asks for a payment method before the
   first bucket.

3. **Make an R2 token for the state bucket** (R2 → Manage API tokens → Object
   Read & Write, limited to `personal-site-tfstate`), then:

   ```sh
   export AWS_ACCESS_KEY_ID=...        # the R2 token's access key id
   export AWS_SECRET_ACCESS_KEY=...    # and secret
   export AWS_ENDPOINT_URL_S3=https://$TF_VAR_account_id.r2.cloudflarestorage.com
   ```

   (These are the names Terraform's S3 backend reads; R2 speaks the S3 API.)

4. **Create each environment**:

   ```sh
   cd infra/envs/staging      # then repeat for infra/envs/prod
   terraform init && terraform apply
   terraform output database_id
   terraform output -raw admin_token
   ```

   Commit the generated `.terraform.lock.hcl` files.

5. **Point wrangler at the databases**: put each `database_id` into
   `env.staging` and `env.production` in `wrangler.jsonc` and commit it. (IDs
   aren't secret.)

6. **Configure GitHub** (Settings → Secrets and variables → Actions):

   | Where                                | Name                    | Value                                    |
   | ------------------------------------ | ----------------------- | ---------------------------------------- |
   | Repository secret                    | `CLOUDFLARE_DATA_TOKEN` | bootstrap `data_token`                   |
   | Repository secret                    | `BACKUP_ACCESS_KEY_ID`  | bootstrap `backup_access_key_id`         |
   | Repository secret                    | `BACKUP_SECRET_ACCESS_KEY` | bootstrap `backup_secret_access_key`  |
   | Repository variable                  | `CLOUDFLARE_ACCOUNT_ID` | your account id                          |
   | `staging` environment secret         | `CLOUDFLARE_API_TOKEN`  | bootstrap `staging_deploy_token`         |
   | `staging` environment secret         | `ADMIN_TOKEN`           | staging `admin_token`                    |
   | `production` environment secret      | `CLOUDFLARE_API_TOKEN`  | bootstrap `production_deploy_token`      |
   | `production` environment secret      | `ADMIN_TOKEN`           | prod `admin_token`                       |

   On `production`, add yourself as a required reviewer and limit deployments to
   the `master` branch. That's the approval step before prod.

7. **Deploy**: Actions → Deploy → Run workflow → `staging` deploys any branch
   to staging. After a merge to `master`, staging deploys on its own and prod
   waits for your approval.

## Backups

Every Monday `.github/workflows/backup.yml` exports the production database,
checks that the export loads, and saves it to the private R2 bucket
`personal-site-backups` as `production/YYYY-MM-DD.sql.gz`. Nothing deletes old
ones. For anything in the last 7 days, D1's own history is quicker:
`npx wrangler d1 time-travel restore DB --env production --timestamp=...`.

To restore a backup, load it into a new, empty database first and look at it:

```sh
npx wrangler r2 object get personal-site-backups/production/2027-01-04.sql.gz --remote --file backup.sql.gz
gunzip backup.sql.gz
npx wrangler d1 create personal-site-restored
npx wrangler d1 execute personal-site-restored --remote --file backup.sql
```

Then point `env.production` in `wrangler.jsonc` at its `database_id` and deploy.

## Cost

$0 at current traffic, on the Workers free plan:

- Static asset requests are free and unlimited.
- Worker requests (`/api/*` only): 100,000 a day free.
- D1: 5 GB storage, 5 million rows read and 100,000 rows written a day free.
  Each visit is one row written.
- R2 (Terraform state and weekly backups): 10 GB free.

If traffic ever outgrows that, the Workers paid plan is $5/month and covers all
of it with lots of room.
