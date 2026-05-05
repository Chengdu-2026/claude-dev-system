# tasks/secrets.md — Secrets Discipline 🔴 CRITICAL

> Single source of truth for what NEVER gets committed. Agent reads this every session.

---

## Hard Rules

1. **Never commit `.env*` files** (except `.env.example`).
2. **Never paste real credentials** into chat, code comments, or commits.
3. **Never log credentials** in stdout/stderr in production builds.
4. **Always use environment variables** for secrets, never hardcoded.
5. **Rotate immediately** if a secret might be exposed.

---

## Forbidden Patterns (auto-scan before commit)

```
# API key prefixes
sk-ant-              # Anthropic
sk-                  # OpenAI / generic
pk_live_             # Paddle / Stripe public-but-prod
sk_live_             # Stripe secret
AIza                 # Google
ghp_                 # GitHub Personal Access Token
ghs_                 # GitHub server
gho_                 # GitHub OAuth
xoxb-                # Slack bot
xoxp-                # Slack user
AKIA                 # AWS Access Key
ASIA                 # AWS Session

# Generic
PRIVATE KEY
BEGIN RSA
BEGIN OPENSSH
password=
PASSWORD=
```

If any of these appear in `git diff --staged`: **abort commit, alert user**.

---

## Files That Must Be Gitignored

```
.env
.env.*
!.env.example
*.pem
*.key
*.pfx
*.p12
secrets/
credentials.json
service-account*.json
```

(Already in `.gitignore` via bootstrap.)

---

## Active Secrets (DO NOT WRITE VALUES HERE)

> Just list which keys exist, where, who has rotation responsibility.

| Key Name | Lives In | Rotation Owner | Last Rotated |
|---|---|---|---|
| ANTHROPIC_API_KEY | Hostinger VPS .env, GH Actions | Sascha | YYYY-MM-DD |
| PADDLE_API_KEY | Hostinger VPS .env | Sascha | YYYY-MM-DD |
| DATABASE_URL | Hostinger VPS .env | Sascha | YYYY-MM-DD |
| JWT_SECRET | Hostinger VPS .env | Sascha | YYYY-MM-DD |

---

## Rotation Policy

- **Quarterly:** all third-party API keys (set calendar reminder).
- **Immediate:** on any team change, suspected leak, lost laptop, compromised device.
- **Ad-hoc:** when a developer leaves a project.

---

## Leak Response Plan

If a secret is leaked (committed, logged, screenshotted, etc.):

1. **STOP** — do not push if not already pushed.
2. If already pushed:
   a. Rotate the credential immediately at the provider (revoke old key first).
   b. Force-push history rewrite OR accept the leak (prefer rotate; rewriting public git history is messy).
   c. Search for any service that uses the leaked credential.
   d. Check provider audit logs for unauthorized usage.
   e. Notify affected customers if their data was exposed.
3. Document incident in `tasks/recovery.md` → "Past Incidents".
4. Add lesson to `lessons.md` with category `[SECRETS]`.

---

## How Agent Verifies Pre-Commit

```bash
# Agent should run this conceptually before every commit:
git diff --staged | grep -E "(sk-ant-|sk_live_|pk_live_|AIza|ghp_|xoxb-|AKIA|PRIVATE KEY|password=|PASSWORD=)" && echo "ABORT: secret detected" || echo "OK"
```

Agent NEVER pushes if any match. Agent reports the matched line to user (sanitized).
