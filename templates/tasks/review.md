# tasks/review.md — Monthly Audit Log

> 15 min/month per project. Keeps the system from rotting.
> Agent proposes review topics at session start if last review > 30 days.

---

## Review Checklist (run monthly)

### Lessons (`lessons.md`)
- [ ] Total active < 50? If not, archive 10 oldest/least-relevant.
- [ ] Any duplicates? Merge.
- [ ] Any contradictions? Resolve.
- [ ] Any obsolete (stack changed)? Archive with note.

### Bugs (`bugs.md` + `bugs-inbox.md`)
- [ ] Inbox triaged?
- [ ] CRITICAL bugs > 7 days old? Escalate.
- [ ] HIGH bugs > 30 days old? Re-prioritize.

### Features (`features.md` + `features-backlog.md`)
- [ ] Backlog MAYBE items > 60 days? Triage.
- [ ] Features in code but not in `features.md`? Run discovery.
- [ ] Features in `features.md` but not in code? Phantom — investigate.

### Tests (`test-matrix.md`)
- [ ] LIVE features without ANY E2E test?
- [ ] Mobile-coverage gaps?
- [ ] Smoke suite still < 5 min?

### Secrets (`secrets.md`)
- [ ] Any secret rotation overdue?
- [ ] Any leaked credentials in git history (run scanner)?

### Backups (`deploy.md`)
- [ ] Last backup verified by restore test < 30 days?
- [ ] Off-site backup (S3) syncing?

### Recovery (`recovery.md`)
- [ ] Yearly drill scheduled?
- [ ] Phone numbers / contacts current?

---

## Review Log

<!--
TEMPLATE:

### 2026-05-05 — Initial setup
**Conducted by:** Sascha
**Lessons archived:** 0
**Bugs triaged:** 0
**Features discovered:** 0
**Coverage gaps closed:** 0
**Secrets rotated:** 0
**Notes:** baseline established

---
-->
