# tasks/recovery.md — Disaster Recovery Playbooks 🔴 CRITICAL

> Read in disaster. Practiced yearly.
> Goal: < 1h recovery for any single failure mode.

---

## Inventory: What Could Break

| Component | Failure Mode | Impact | Recovery Plan |
|---|---|---|---|
| Hostinger VPS | Hardware/network down | Production tot | Playbook A |
| Database | Corruption/loss | Data loss | Playbook B |
| GitHub account | Compromise | Code + secrets at risk | Playbook C |
| Domain/DNS | Lost/expired | Customers can't reach | Playbook D |
| Single secret | Leaked | Credential abuse | Playbook E |
| Local machine | Stolen/lost | Dev env, possible secrets | Playbook F |

---

## Playbook A: VPS Down

**Symptoms:** customer reports site down, health-check fails, SSH timeout.

**Steps:**
1. **Verify outage:** ping VPS IP, check Hostinger status page, check from second location.
2. **If VPS hardware:** wait + escalate to Hostinger support.
3. **If extended (> 30 min):** activate backup VPS:
   - Provision new VPS (Hostinger or alternative provider on file)
   - Pull code from GitHub
   - Restore latest DB backup from S3
   - Update DNS A-record to new IP (TTL 300 = 5 min propagation)
   - Bring up via `docker compose up -d --build`
   - Verify health
4. **Customer comms:** status page update, email if > 1h.

**Pre-staged:** Backup VPS provider account, S3 backup access, DNS API token.

---

## Playbook B: Database Corruption / Loss

**Symptoms:** queries fail, integrity errors, data missing.

**Steps:**
1. **Stop writes immediately:** put app in maintenance mode.
2. **Snapshot current state** (even corrupt — for forensics).
3. **Identify last known good backup** in `/backups/` and `s3://[bucket]/backups/`.
4. **Restore to staging first** — verify integrity.
5. **Restore to production** with maintenance mode still on.
6. **Run integrity checks:** row counts vs. expected, foreign keys, sample queries.
7. **Lift maintenance mode.**
8. **Notify users** if data loss occurred (DSGVO Article 33: 72h breach notification).

---

## Playbook C: GitHub Account Compromised

**Symptoms:** unexpected commits, force-pushes, unknown SSH keys, account locked out.

**Steps:**
1. **Lock down:** change GitHub password from clean device, enable/reset 2FA, revoke all PATs and OAuth apps.
2. **Audit:** review SSH keys, deploy keys, third-party app access.
3. **Revoke deploy keys** that connect to VPS. Generate new ones.
4. **Rotate ALL secrets** that were ever in any repo (assume compromise of CI secrets too).
5. **Force-push clean history** if malicious commits exist (only if necessary; coordinate with collaborators).
6. **Notify Anthropic, Paddle, Hostinger** if their keys were in repos (even briefly).
7. **Document in this file → Past Incidents.**

**2FA Backup Codes Location:** [encrypted vault — name vault but not contents]

---

## Playbook D: Domain Lost / DNS Failure

**Symptoms:** customers report wrong site, MX bounces, DNS NXDOMAIN.

**Steps:**
1. **Check registrar:** is domain still owned, paid, not transferred?
2. **Check DNS provider:** zone intact? records correct?
3. **Verify nameservers** at registrar match DNS provider.
4. **If domain lost:** legal escalation; alternate domain on standby (`backup-domain`).
5. **If just DNS:** restore zone from backup (export zone monthly to local file).

---

## Playbook E: Secret Leaked

See `tasks/secrets.md` → "Leak Response Plan".

---

## Playbook F: Local Machine Stolen / Lost

**Steps:**
1. **Lock the device remotely** (Find My / equivalent).
2. **Revoke SSH keys** the device used: GitHub, Hostinger VPS authorized_keys.
3. **Rotate credentials** that were stored locally (password manager assumed safe IF master password strong + 2FA on vault).
4. **Wipe if recoverable** via remote.
5. **Reset all sessions** in critical services (GitHub, Anthropic, Paddle, Hostinger).
6. **Check git config** on new device: ensure correct identity, no leftover commits.

---

## Yearly Drill

Pick a date once a year:
- Restore latest DB backup to staging.
- Provision a fresh VPS from scratch using bootstrap.
- Time the recovery.
- Update playbooks based on what was missing/slow.

**Last drill:** never
**Next drill:** schedule for [DATE]

---

## Past Incidents

<!--
TEMPLATE:

### 2026-05-05 — Brief description
**Detected:** how and when
**Impact:** scope
**Resolution:** what was done
**Recovery time:** X hours
**Lesson learned:** added to lessons.md as [CATEGORY] ...

-->
