# tasks/deploy.md — Deploy + Rollback Playbook 🔴 CRITICAL

> Single command to deploy. Single command to rollback. < 5 min recovery.
> Read by Claude Code when user says "deploy" or "rollback".

---

## Pre-Deploy Checklist

- [ ] All tests green locally
- [ ] Smoke suite green (`npx playwright test e2e/smoke/`)
- [ ] No staged secrets (auto-scan)
- [ ] DB backup confirmed < 24h
- [ ] Not Friday after 14:00 (or hotfix override)
- [ ] CHANGELOG / release notes updated (if customer-facing)
- [ ] Migrations reviewed (if schema changes)

---

## Environments

| Env | URL | Branch | Auto-Deploy |
|---|---|---|---|
| Local | http://localhost:3000 | feature/* | - |
| Staging | https://staging.[domain] | develop | yes (on push) |
| Production | https://[domain] | main | manual only |

---

## Deploy Commands

### Staging (auto on push to develop)
```bash
# Triggered automatically. Manual fallback:
ssh [user]@[vps-ip] "cd /apps/[project]-staging && git pull && docker compose up -d --build"
```

### Production (manual)
```bash
# Step 1: SSH
ssh [user]@[vps-ip]

# Step 2: Backup DB FIRST
cd /apps/[project]
./scripts/backup-db.sh

# Step 3: Deploy
git pull origin main
docker compose pull
docker compose up -d --build

# Step 4: Migrate (if schema changes)
docker compose exec app npm run db:migrate

# Step 5: Health check
curl -f https://[domain]/health || echo "HEALTH CHECK FAILED"

# Step 6: Smoke test from local machine
BASE_URL=https://[domain] npx playwright test e2e/smoke/
```

---

## Rollback Commands

### Application Rollback (revert to previous Docker image)
```bash
ssh [user]@[vps-ip]
cd /apps/[project]
docker compose down
git reset --hard HEAD~1   # or specific commit hash
docker compose up -d --build
curl -f https://[domain]/health
```

### Database Rollback (from backup)
```bash
# CAUTION: destructive. Verify backup file first.
ssh [user]@[vps-ip]
cd /apps/[project]
docker compose exec db psql -U [user] -d [dbname] < /backups/[file].sql
```

---

## Post-Deploy Verification

Run after every production deploy:

```bash
# 1. Health endpoint
curl -fsSL https://[domain]/health

# 2. Smoke suite
BASE_URL=https://[domain] npx playwright test e2e/smoke/ --reporter=list

# 3. Manual spot-checks (5 min)
# - Login as test user
# - Create one record
# - Delete one record
# - Check logs: ssh + docker compose logs --tail=200
```

If any fail → rollback within 5 min → debug in dev.

---

## Backup Strategy

### Database
- **Frequency:** every 6h via cron on VPS
- **Retention:** 30 days local + 90 days S3 offsite
- **Location:** `/backups/` on VPS + `s3://[bucket]/backups/`
- **Restore test:** monthly to staging

```bash
# Cron entry on VPS
0 */6 * * * /apps/[project]/scripts/backup-db.sh >> /var/log/backup.log 2>&1
```

### Code
- GitHub is the source of truth.
- Personal mirror: `~/code-mirror/` on local Mac (git remote).

---

## Deploy History

<!--
Append after each production deploy:

### 2026-05-05 14:30 — feat(staff): bulk import
- Commit: abc1234
- Migrations: 1 (add staff.bulk_import_id column)
- Smoke: green
- Rollback ready: yes (backup #1234)
- Notes: ...

-->
