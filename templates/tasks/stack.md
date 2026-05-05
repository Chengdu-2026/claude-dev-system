# tasks/stack.md — Project Stack Conventions

> Single source of truth for stack decisions. Read by Claude Code at every session start.
> Replace this file with your project-specific stack file (see `stack-overrides/` in claude-dev-system).

---

## Project Identity
**Name:** [project-name]
**Repo:** github.com/[org]/[repo]
**Live URL:** https://[domain]
**Staging URL:** https://staging.[domain]
**Owner:** Sascha Morocutti

---

## Tech Stack

### Frontend
- Framework: [React 19 / Vue 3 / SvelteKit / ...]
- Language: TypeScript
- Styling: [Tailwind / CSS Modules / ...]
- State: [Zustand / Redux / Context]
- Build: [Vite / Next.js / ...]

### Backend
- Runtime: Node.js [version]
- API: [tRPC / REST / GraphQL]
- ORM: [Drizzle / Prisma / TypeORM]
- DB: [PostgreSQL / MySQL / SQLite] [version]
- Auth: [JWT custom / NextAuth / Clerk / ...]

### Infrastructure
- Hosting: Hostinger VPS (4 vCPU / 8GB RAM, Germany)
- Container: Docker + Docker Compose
- CI: GitHub Actions (if applicable)
- Storage: [S3 / Local / ...]

---

## Directory Conventions

```
src/
├── components/      # UI components
├── routes/          # routes/pages
├── api/             # backend handlers
├── lib/             # shared utilities
├── db/              # schema + migrations
└── types/           # shared TypeScript types
```

---

## Naming Conventions

- Components: `PascalCase.tsx`
- Hooks: `useCamelCase.ts`
- Utilities: `camelCase.ts`
- DB tables: `snake_case`
- API routes: `kebab-case`
- Branches: `feature/short-name` / `fix/short-name` / `hotfix/critical`

---

## Coding Standards

- TypeScript strict mode ON.
- No `any` without comment justifying it.
- No console.log in committed code (use logger).
- Errors must be typed and handled — no swallowed exceptions.
- New components must have at least one test (unit or E2E).

---

## Compliance Requirements

- [ ] DSGVO/GDPR
- [ ] [Industry-specific, e.g. AÜG, ELDA, BUAK]
- [ ] [Country-specific, e.g. Austrian e-invoicing]
- [ ] [Data retention, e.g. 7-year archive]

---

## Performance Baselines

- Page load (LCP): < 2.5s
- API response (p95): < 500ms
- DB query (p95): < 100ms
- Bundle size (initial): < 250kb gzipped

---

## Forbidden Patterns

- No hardcoded credentials (ever).
- No raw SQL with user input (use parameterized queries / ORM).
- No `dangerouslySetInnerHTML` without sanitization.
- No commented-out code in commits.
- No new dependencies without checking license + maintenance status.

---

## External Services

| Service | Purpose | Key Location | Rotation Policy |
|---|---|---|---|
| Anthropic API | LLM | .env | quarterly |
| Paddle | Payment | .env + dashboard | on team change |
| [Other] | [Purpose] | | |
