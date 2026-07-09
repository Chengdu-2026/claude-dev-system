# tasks/todo.md — Current Plan

> Active work plan. Reset/archive between major tasks.

---

## Current Task: Kilometerbuch Plausibilitäts-Rechner

**Started:** 2026-07-09
**Goal:** A self-contained, dependency-free tool that validates a Fahrtenbuch (mileage
logbook) for internal consistency (gapless odometer chain, chronology, distance
sanity) and computes the resulting Austrian Sachbezug (benefit-in-kind) tier and
monthly amount from the private-use share.
**User Approval of Plan:** [x] Proceeding (async task; form chosen: standalone HTML + testable ES-module core)

### Plan
- [x] Step 1: Pure ES-module core (`plausibility.js`) — parsing, checks, aggregation, Sachbezug
- [x] Step 2: Unit tests (`plausibility.test.js`) with `node --test`, no external deps
- [x] Step 3: Standalone HTML UI (`index.html`) — table input, live results, sample data
- [x] Step 4: README documenting checks, Sachbezug rules, and usage
- [x] Step 5: Verify tests pass, commit, push to designated branch

### Progress Notes
- Repo is the `claude-dev-system` template repo (no build system) → chose zero-dependency
  approach so the tool runs via `node --test` and by opening `index.html` directly.
- Austrian Sachbezugswerteverordnung defaults (2% / 1.5% / 0%, CO2 threshold, half-tier at
  ≤ 6.000 private km/yr) made configurable, not hard-coded assumptions.

---

## Review (filled at end of task)

**Completed:** 2026-07-09
**Outcome:** Delivered `kilometerbuch-rechner/` with core logic, tests (all green),
standalone UI, and docs.
**Deviations from plan:** None material.
**Lessons captured:** None proposed.
**Bugs surfaced:** None.
**Next:** Optional — wire CO2-threshold table for older first-registration years; add CSV import.

---

<!-- Append new tasks above. Old completed tasks can be moved to a separate archive file if this gets too long. -->
