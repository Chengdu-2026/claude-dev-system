# tasks/test-matrix.md — Test Coverage Overview

> Matrix view of which features are tested across which dimensions.
> Auto-updated by Claude Code when features.md or e2e/ changes.
> Manual edits also welcome.

---

## Legend
- ✅ tested and passing
- ❌ not tested (gap)
- ⚠️ partial coverage
- `-` not applicable
- 🔴 known broken

---

## Feature × Variation Matrix

| Feature ID | Feature Name | Desktop | Mobile | Admin | User | DE | EN | ZH | Coverage |
|---|---|---|---|---|---|---|---|---|---|
| F-001 | (example) Login | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | - | 0% |

<!-- Add rows as features land in features.md. Update when tests are added/removed. -->

---

## Smoke Test Suite

Critical path that must pass before any deploy.

| Test | File | Last Run | Status |
|---|---|---|---|
| Login flow | e2e/smoke/login.spec.ts | - | - |
| Core CRUD | e2e/smoke/core-crud.spec.ts | - | - |
| Payment flow | e2e/smoke/payment.spec.ts | - | - |

Run: `npx playwright test --project=chromium e2e/smoke/`

---

## Coverage Gaps (review monthly)

(Filled by agent during monthly review.)

- [ ] Features without ANY test
- [ ] Features tested only on Desktop (mobile gap)
- [ ] Features tested only with Admin role
- [ ] Variations not exercised
