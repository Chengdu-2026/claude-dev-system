# tasks/lessons.md — Active Lessons (max 50)

> Patterns learned. Read at every session start.
> When entries > 50: oldest/least-relevant moved to lessons-archive.md.
> NEVER auto-deleted. Lessons require user approval to add.

---

## Conventions

**Categories used:**
`[GIT]` `[DOCKER]` `[DRIZZLE]` `[POSTGRES]` `[MYSQL]` `[AUTH]` `[VALIDATION]`
`[DEPLOY]` `[DSGVO]` `[PADDLE]` `[RLS]` `[PERFORMANCE]` `[I18N]` `[TYPESCRIPT]`
`[PLAYWRIGHT]` `[REACT]` `[TRPC]` `[ELDA]` `[BUAK]` `[SECRETS]`

**Severity:** LOW | MEDIUM | HIGH | CRITICAL

---

## Active Lessons

<!--
TEMPLATE:

## [CATEGORY] Short Title
**Date:** YYYY-MM-DD
**Trigger:** What caused the issue
**Fix:** What works
**Severity:** HIGH
**Status:** ACTIVE
---
-->

## [GIT] End-of-Session Push is mandatory
**Date:** 2026-05-05
**Trigger:** Lost work after VPS restart with uncommitted changes
**Fix:** Always commit and push before ending a session. Stash with description if not push-ready.
**Severity:** HIGH
**Status:** ACTIVE
---

## [SECRETS] Never commit .env files
**Date:** 2026-05-05
**Trigger:** Multiple near-leaks of API keys via .env files
**Fix:** .gitignore must contain `.env*` with `!.env.example` exception. Pre-commit scan for sk-/pk_live_/AIza/ghp_ patterns.
**Severity:** CRITICAL
**Status:** ACTIVE
---

## [DRIZZLE] db:push --force on production = data loss
**Date:** 2026-05-05
**Trigger:** Schema drift handling
**Fix:** Production never uses `--force`. Use versioned migrations via `drizzle-kit migrate`. Always backup before any schema change.
**Severity:** CRITICAL
**Status:** ACTIVE
---

## [DEPLOY] No deploys Friday after 14:00
**Date:** 2026-05-05
**Trigger:** Production breakage with no on-call coverage
**Fix:** Deploy windows: Mon-Thu, before 14:00. Hotfixes only break this rule with explicit user override.
**Severity:** HIGH
**Status:** ACTIVE
---

## [DOCKER] ENV changes need --no-cache rebuild
**Date:** 2026-05-05
**Trigger:** ENV updates not reflected in running container
**Fix:** After `.env` changes: `docker compose build --no-cache && docker compose up -d`. Verify via `docker compose exec app printenv`.
**Severity:** MEDIUM
**Status:** ACTIVE
---

## [I18N] Never literal translation
**Date:** 2026-05-05
**Trigger:** User mandate
**Fix:** All translations must be culturally adapted, idiomatic, native-sounding. Never word-for-word. Verify with native speaker for critical content.
**Severity:** HIGH
**Status:** ACTIVE
---

---

**Active count:** 6 / 50
**Last review:** 2026-05-05 (initial setup)
