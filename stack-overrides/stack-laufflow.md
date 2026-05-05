# tasks/stack.md — LaufFlow / BadGirlFlow

> Adult-entertainment business management SaaS (Austria/Germany).
> Replaces tasks/stack.md when bootstrapping the LaufFlow repo.

---

## Project Identity
**Name:** LaufFlow / BadGirlFlow
**Repo:** TBD (github.com/Chengdu-2026/laufflow ?)
**Live URL:** TBD
**Owner:** Sascha Morocutti
**Entity:** LaufFlow Software OÜ (Estonia)
**Dev entity:** HAINAN Salzburg Consulting Co., Ltd.
**Hard deadline:** 1–2 paying customers live by **2026-05-14**

---

## Tech Stack

### Frontend
- 5 PWAs (no app stores)
- Two apps disguised as weather-app (operational security)
- TypeScript

### Backend
- Node.js
- PostgreSQL with multi-tenant RLS (Row-Level Security)
- 3-status availability system
- 10% deposit booking protection

### Infrastructure
- Hostinger VPS, Docker
- Working dir: `/home/claude/laufflow/` (during dev)
- Output: `/mnt/user-data/outputs/`
- LLM gateway: OpenClaw/Nexos with model `anthropic.claude-sonnet-4-6@default`, gateway auth: `none`
- Local AI: Ollama in Docker (`kimi-k2.5:cloud` requires Moonshot key, `qwen2.5:7b`)
- AI features: **fully optional**, never blocking

---

## Architecture Decisions (locked)

- **Multi-tenant:** YES from day 1, via PostgreSQL RLS
- **PWAs:** 5 separate, role-specific (operator, worker, customer, etc.)
- **No app stores:** policy compliance reasons + control
- **Weather-app disguise:** two apps must look like weather apps when home-screen-installed
- **Booking deposit:** 10% upfront, non-refundable beyond 24h
- **AI features:** optional, behind feature flags, no required dependency

---

## Pricing Model

White-label licensing: **500–5,000 €/month** per operator.

---

## Compliance Requirements 🔴

Austrian compliance is non-negotiable:

- ✅ Meldezettel (registration of housed persons)
- ✅ Kommunalabgabe (city tax)
- ✅ 7-year archiving (immutable, hash-chained recommended)
- ✅ DSGVO with extra care (sensitive industry)
- ✅ Right to be forgotten — implementation must preserve 7y archive while removing PII (pseudonymization)
- ✅ German compliance for cross-border operation

---

## Multi-Tenant RLS — MANDATORY TESTING

For every table with `tenant_id`:
- ✅ Owner CAN read own data
- ❌ Other tenant CANNOT read (must return empty, not error)
- ❌ Other tenant CANNOT write
- ❌ Anonymous CANNOT access
- ❌ Cross-tenant join CANNOT leak data
- ❌ Search CANNOT return cross-tenant matches

Test files: `e2e/features/F-RLS-*.spec.ts` — these are **gating** for production.

---

## Payment Processing

| Phase | Provider | Why |
|---|---|---|
| Interim (Q2 2026) | Paddle / Lemon Squeezy | MoR, no Estonian Stripe yet |
| Cheaper alt | Creem.io (3% + $0.30) | if margins matter |
| Long-term | Stripe via Estonian OÜ | direct integration |

---

## Coding Standards

- TypeScript strict
- All DB queries respect tenant context (RLS enforced + app-layer check)
- AI calls behind feature flags
- Sensitive PII: encrypted at rest (column-level)
- Audit log: append-only, hash-chained for 7y archive

---

## External Services

| Service | Purpose | Notes |
|---|---|---|
| Paddle | Payments (interim) | MoR |
| OpenClaw/Nexos | LLM gateway | model: `anthropic.claude-sonnet-4-6@default` |
| Ollama (local) | offline LLM | optional |
| S3 | object storage | encrypted bucket |

---

## Forbidden Patterns

- Cross-tenant data access (RLS bypass)
- Logging customer PII (worker names, customer IDs)
- Direct DB connection without tenant context
- Hardcoded operator-specific strings (white-label!)
- Hard-deletes on records < 7 years old
- Disabling AI features without graceful fallback (must work without AI entirely)

---

## Disguise App Discipline

Two PWAs must pass casual inspection as weather apps:
- App icon: weather-themed
- Home-screen name: weather term
- First-launch screen: weather UI shown until correct gesture/code
- Real UI activates after gesture + auth

Tests: `e2e/features/F-DISGUISE-*.spec.ts`
