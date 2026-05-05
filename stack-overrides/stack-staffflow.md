# tasks/stack.md — StaffFlow

> Personnel-ERP for Austrian temporary staffing (AKÜ/Arbeitskräfteüberlassung).
> Replaces this when bootstrapping the StaffFlow repo.

---

## Project Identity
**Name:** StaffFlow
**Repo:** https://github.com/Chengdu-2026/Staffflow
**Live URL:** TBD
**Staging URL:** TBD
**Owner:** Sascha Morocutti
**Entity:** LaufFlow Software OÜ (Estonia)
**Origin:** 30-year-old Access database (StaffSupply.accdb)

---

## Tech Stack

### Frontend
- React 19
- TypeScript (strict)
- tRPC client
- [Styling: TBD — Tailwind or other]

### Backend
- Node.js (via NVM, v22)
- tRPC server
- Drizzle ORM
- MySQL
- Custom JWT auth (no NextAuth/Clerk dependency)

### Infrastructure
- Hostinger VPS (4 vCPU / 8GB RAM, Germany)
- Docker + Docker Compose
- GitHub for source
- Manus decoupling: ✅ COMPLETE (verified by code review)

---

## Modules (origin in Access DB)

| Module | Status | Code Path |
|---|---|---|
| Mitarbeiter | TBD | src/modules/staff |
| Zeiterfassung | TBD | src/modules/time |
| Kunden | TBD | src/modules/customers |
| SV-Meldungen | TBD | src/modules/elda |
| Kalkulation | TBD | src/modules/calc |
| Quartierverwaltung | → migrated to CrewFlow | - |

---

## 🔴 Critical Compliance Gaps (MUST close before production)

These are **legally mandatory in Austria** for AKÜ — flagged in WorkExpert competitive analysis:

1. **ELDA SV-Meldungen** — mandatory employer reporting
2. **AÜG §13 Statistik Austria export** — quarterly statistics
3. **Kommunalsteuer** — municipal tax calculation + reporting
4. **BUAK** — Bauarbeiter-Urlaubs- und Abfertigungskasse
5. **E-Rechnung** with digital signature — Austrian e-invoicing standard

Code references and test cases for each: see `tasks/features.md` IDs F-COMP-*.

---

## Known Open Issues

- 132 TypeScript errors in existing files (carried over from Manus migration)
- Manus decoupling complete — no rollback expected
- Migration to Hostinger VPS via Docker: in progress

---

## Database

**MySQL** via Drizzle ORM.
- Migrations: `npm run db:generate` then `npm run db:migrate`
- **NEVER `--force` on production**
- Schema: `src/db/schema.ts`
- Seeds: `src/db/seeds/`

---

## Coding Standards

- TypeScript strict — fix the 132 errors before adding features
- No `any` without `// FIXME(any): reason`
- All DB queries through Drizzle (no raw SQL with user input)
- All API endpoints typed via tRPC
- Forms validate via Zod schemas matching Drizzle schemas

---

## Performance Baselines

- ELDA report generation: < 30s for 1000 employees
- Time-tracking submit: < 200ms
- Customer search: < 100ms

---

## Compliance Requirements

- ✅ DSGVO/GDPR
- ✅ AÜG (Arbeitskräfteüberlassungsgesetz)
- ✅ ELDA (Sozialversicherungsmeldungen)
- ✅ BUAK
- ✅ Statistik Austria quarterly export
- ✅ Austrian e-invoicing (E-Rechnung) with digital signature
- ✅ Data retention: 7 years (Austrian tax law)

---

## External Services

| Service | Purpose | Notes |
|---|---|---|
| ELDA Web | SV-Meldungen | Test access via Sozialversicherung portal |
| Statistik Austria | AÜG §13 quarterly | XML export |
| BUAK API | Bauarbeiter-Kasse | TBD |
| Banking | E-Rechnung | format: ebInterface 6.x |

---

## Forbidden Patterns

- Storing SV-Nummer unencrypted at rest (DSGVO sensitive)
- Logging Mitarbeiter PII to stdout
- Committing test data with real Austrian SV-Nummern
- Auto-deleting employee records (must be soft-deleted with audit trail for 7 years)
