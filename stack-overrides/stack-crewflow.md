# tasks/stack.md — CrewFlow

> Accommodation/room management SaaS (white-label).
> Origin: Quartierverwaltung module from StaffSupply.accdb.
> Replaces tasks/stack.md when bootstrapping the CrewFlow repo.

---

## Project Identity
**Name:** CrewFlow (formerly monteur-zentrale-web)
**Repo:** TBD (github.com/Chengdu-2026/crewflow ?)
**Live URL:** TBD
**Owner:** Sascha Morocutti
**Entity:** LaufFlow Software OÜ (Estonia)

---

## Tech Stack

### Frontend
- TBD (to be confirmed during migration)
- TypeScript

### Backend
- Node.js
- Custom JWT auth (Manus OAuth replaced ✅)
- LLM provider abstraction (Manus Forge replaced ✅)
- File storage abstraction (S3 / local provider pattern)

### Infrastructure
- Hostinger VPS via Docker
- Multi-tenancy: **deferred to Phase 2** (single-tenant initially)

---

## White-Label Architecture

CrewFlow is sold as a white-label product. Configurable terminology labels:
- "Monteur" → "Mitarbeiter" / "Worker" / "Crew member" (per tenant)
- "Quartier" → "Zimmer" / "Room" / "Accommodation" (per tenant)
- Branding (logo, colors, domain) per tenant

Labels live in: `src/i18n/tenant-overrides/`
**Never hardcode terminology in components.**

---

## Auth & Access

- **Super-Admin:** Sascha's email only, configured via ENV
- **2FA:** TOTP mandatory for super-admin
- **Backup codes:** generated, printed, stored offline
- **SSH recovery:** server-side break-glass procedure documented in `tasks/recovery.md`
- Regular users: standard JWT login

ENV variables:
```
SUPER_ADMIN_EMAIL=
SUPER_ADMIN_PASSWORD_HASH=
SUPER_ADMIN_TOTP_SECRET=
```

---

## Open To-Do (Critical Path)

🔴 **Paddle Connect Marketplace integration**
- Guest pays via Paddle → automatic payout to host
- Platform fee deducted by CrewFlow
- Owner: Sascha
- Reference: see Paddle Connect docs

---

## Database

- ORM: TBD (Drizzle preferred, consistent with StaffFlow)
- Multi-tenancy plan: tenant_id column on all tables, RLS in Phase 2
- Soft-delete with audit trail

---

## Coding Standards

- TypeScript strict
- All terminology via i18n keys (no hardcoded "Monteur" / "Quartier")
- All admin actions logged to audit_log table
- Payment operations idempotent (Paddle webhook retries)

---

## Compliance Requirements

- ✅ DSGVO/GDPR
- ✅ Austrian Meldezettel (when guest is housed)
- ✅ Kommunalabgabe (Ortstaxe / city tax)
- ✅ 7-year data retention (Austrian tax law)
- ✅ PCI-DSS-relevant: payment via Paddle (Paddle is MoR, reduces our scope)

---

## External Services

| Service | Purpose | Notes |
|---|---|---|
| Paddle | Payments + Connect Marketplace | API key + webhook secret in .env |
| S3 (or compatible) | Object storage | for receipts, documents |
| LLM provider | optional AI features | abstracted, swappable |

---

## Forbidden Patterns

- Hardcoded "Monteur" / "Quartier" — always use i18n keys
- Trusting client-side tenant_id — always re-validate from JWT
- Direct DB queries cross-tenant in Phase 2 — must use tenant context
- Storing payment card data — Paddle handles, we never see it
