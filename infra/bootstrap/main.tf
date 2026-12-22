# Once per Cloudflare account: the R2 buckets for the environments' Terraform
# state and for database backups, and the API tokens GitHub Actions uses.
#
# Uses local state; keep terraform.tfstate somewhere safe.

terraform {
  required_version = ">= 1.10"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.14"
    }
  }
}

provider "cloudflare" {
  # Reads CLOUDFLARE_API_TOKEN from the environment.
}

variable "account_id" {
  description = "Cloudflare account id (dashboard → Workers & Pages → Account details)."
  type        = string
}

variable "domain" {
  description = "Zone the site is served from (prod on the apex, staging on staging.<domain>)."
  type        = string
  default     = "justinharrison.dev"
}

data "cloudflare_zone" "site" {
  filter = {
    name = var.domain
  }
}

resource "cloudflare_r2_bucket" "tfstate" {
  account_id = var.account_id
  name       = "personal-site-tfstate"
  location   = "enam"
}

# Weekly exports of the production database (.github/workflows/backup.yml).
# Private, and never expired: a year of them is a few MB.
resource "cloudflare_r2_bucket" "backups" {
  account_id = var.account_id
  name       = "personal-site-backups"
  location   = "enam"

  lifecycle {
    prevent_destroy = true
  }
}

data "cloudflare_account_api_token_permission_groups_list" "all" {
  account_id = var.account_id
}

locals {
  # Some names (e.g. "Logs Read") exist once per scope, so look them up by scope.
  account_permission_groups = {
    for group in data.cloudflare_account_api_token_permission_groups_list.all.result :
    group.name => group.id if contains(group.scopes, "com.cloudflare.api.account")
  }
  zone_permission_groups = {
    for group in data.cloudflare_account_api_token_permission_groups_list.all.result :
    group.name => group.id if contains(group.scopes, "com.cloudflare.api.account.zone")
  }
  bucket_permission_groups = {
    for group in data.cloudflare_account_api_token_permission_groups_list.all.result :
    group.name => group.id if contains(group.scopes, "com.cloudflare.edge.r2.bucket")
  }

  # What `wrangler deploy` and `wrangler d1 migrations apply` need, and nothing else.
  deploy_permissions = ["Workers Scripts Write", "D1 Write", "Account Settings Read"]
  # Attaching the Workers to their custom domains, on this one zone only.
  domain_permissions = ["Zone Read", "Workers Routes Write", "DNS Write"]
}

# One per GitHub environment, so production's is only handed to approved jobs.
# Cloudflare can't limit D1 or Workers permissions to one database or Worker, so
# each token could still reach the other environment.
resource "cloudflare_account_token" "github_deploy" {
  for_each = {
    production = "personal-site GitHub Actions deploy"
    staging    = "personal-site GitHub Actions deploy (staging)"
  }

  account_id = var.account_id
  name       = each.value

  policies = [
    {
      effect            = "allow"
      permission_groups = [for name in local.deploy_permissions : { id = local.account_permission_groups[name] }]
      resources         = jsonencode({ "com.cloudflare.api.account.${var.account_id}" = "*" })
    },
    {
      effect            = "allow"
      permission_groups = [for name in local.domain_permissions : { id = local.zone_permission_groups[name] }]
      resources         = jsonencode({ "com.cloudflare.api.account.zone.${data.cloudflare_zone.site.id}" = "*" })
    },
  ]

  lifecycle {
    precondition {
      condition = alltrue(concat(
        [for name in local.deploy_permissions : contains(keys(local.account_permission_groups), name)],
        [for name in local.domain_permissions : contains(keys(local.zone_permission_groups), name)],
      ))
      error_message = "A deploy permission group was not found. Account: ${join(", ", sort(keys(local.account_permission_groups)))}. Zone: ${join(", ", sort(keys(local.zone_permission_groups)))}"
    }
  }
}

# The one token there used to be is now production's.
moved {
  from = cloudflare_account_token.github_deploy
  to   = cloudflare_account_token.github_deploy["production"]
}

# For the scheduled jobs, which run without an approval: bot patterns (reads and
# writes D1) and the backup (reads D1).
resource "cloudflare_account_token" "github_data" {
  account_id = var.account_id
  name       = "personal-site GitHub Actions scheduled jobs"

  policies = [{
    effect = "allow"
    permission_groups = [
      for name in ["D1 Write", "Account Settings Read"] : { id = local.account_permission_groups[name] }
    ]
    resources = jsonencode({ "com.cloudflare.api.account.${var.account_id}" = "*" })
  }]
}

# Reads and writes objects in the backup bucket and nothing else. R2's S3 API
# takes the token's id as the access key and its value's SHA-256 as the secret.
resource "cloudflare_account_token" "backup_writer" {
  account_id = var.account_id
  name       = "personal-site GitHub Actions backups"

  policies = [{
    effect            = "allow"
    permission_groups = [{ id = local.bucket_permission_groups["Workers R2 Storage Bucket Item Write"] }]
    resources = jsonencode({
      "com.cloudflare.edge.r2.bucket.${var.account_id}_default_${cloudflare_r2_bucket.backups.name}" = "*"
    })
  }]
}

output "state_bucket" {
  value = cloudflare_r2_bucket.tfstate.name
}

output "production_deploy_token" {
  description = "Secret CLOUDFLARE_API_TOKEN on the production environment."
  value       = cloudflare_account_token.github_deploy["production"].value
  sensitive   = true
}

output "staging_deploy_token" {
  description = "Secret CLOUDFLARE_API_TOKEN on the staging environment."
  value       = cloudflare_account_token.github_deploy["staging"].value
  sensitive   = true
}

output "data_token" {
  description = "Repository secret CLOUDFLARE_DATA_TOKEN."
  value       = cloudflare_account_token.github_data.value
  sensitive   = true
}

output "backup_access_key_id" {
  description = "Repository secret BACKUP_ACCESS_KEY_ID."
  value       = cloudflare_account_token.backup_writer.id
  sensitive   = true
}

output "backup_secret_access_key" {
  description = "Repository secret BACKUP_SECRET_ACCESS_KEY."
  value       = sha256(cloudflare_account_token.backup_writer.value)
  sensitive   = true
}
