# Claude Dev System

> Wiederverwendbares System für Claude Code in allen Projekten. Einmal aufgebaut, in jedes Repo per `bootstrap.sh` einspielbar.

---

## Was ist das?

Ein Set aus Markdown-Files und einem Bootstrap-Script, das jedem Repo ein **konsistentes, lernfähiges Arbeitssystem** gibt:

- **CLAUDE.md** — Master-Prompt für Claude Code (Identität, Regeln, Workflows)
- **tasks/** — Arbeitsverzeichnis (Plan, Bugs, Lessons, Features, Tests, Secrets, Deploy, Recovery)
- **e2e/** — Playwright-Tests (Bugs + Features + Smoke)
- **bootstrap.sh** — One-Shot-Setup für neue Repos

---

## Die Datei-Struktur pro Repo

```
your-repo/
├── CLAUDE.md                       # Master-Prompt (read first by Claude Code)
├── .gitignore                      # gehärtet gegen Secret-Leaks
├── .env.example                    # Template für ENV-Variablen
└── tasks/
    ├── stack.md                    # Stack-Konventionen (projekt-spezifisch)
    ├── todo.md                     # aktueller Plan
    ├── bugs.md                     # offene Bugs (strukturiert)
    ├── bugs-inbox.md               # Quick-Capture (1-Liner)
    ├── bugs-archive.md             # gefixte Bugs (Historie)
    ├── lessons.md                  # aktive Lessons (max 50)
    ├── lessons-archive.md          # alte Lessons (Historie)
    ├── features.md                 # Feature-Inventory (LIVE/BETA/DEPRECATED)
    ├── features-backlog.md         # Ideen-Pipeline (NEXT/SOON/MAYBE/PARKED/REJECTED)
    ├── features-archive.md         # verworfene Features
    ├── test-matrix.md              # Coverage-Übersicht
    ├── secrets.md                  # was nie committed werden darf
    ├── deploy.md                   # Deploy + Rollback Playbook
    ├── recovery.md                 # Disaster Recovery Playbook
    └── review.md                   # monatlicher Audit-Log
```

---

## Setup für ein neues Projekt

```bash
cd /pfad/zu/deinem-repo
curl -s https://raw.githubusercontent.com/{dein-org}/claude-dev-system/main/bootstrap.sh | bash
```

oder lokal:

```bash
cd /pfad/zu/deinem-repo
bash /pfad/zu/claude-dev-system/bootstrap.sh
```

Das Script:
1. Legt `tasks/`-Struktur an
2. Kopiert alle Templates rein
3. Härtet `.gitignore` gegen Secret-Leaks
4. Erzeugt `.env.example` falls nicht vorhanden
5. Initialisiert Playwright (falls Node-Projekt)
6. Initial-Commit ohne Push

---

## Setup für ein bestehendes Projekt

```bash
cd /pfad/zum/existing-repo
bash /pfad/zu/claude-dev-system/bootstrap.sh --existing
```

Mit `--existing`:
- Bestehende `.gitignore` wird nur ergänzt, nicht überschrieben
- Bestehende Files werden NICHT überschrieben
- Du wirst gefragt, was du tun willst pro Konflikt

Dann manuell:
1. `tasks/stack.md` → Stack-Konventionen für DAS Projekt eintragen
2. Bei Sascha: passendes `stack-overrides/stack-{projekt}.md` reinkopieren
3. Bestehende Features per `features-discover` Befehl in Claude Code automatisch erfassen lassen
4. Bekannte Bugs/Lessons manuell eintragen

---

## Stack-Overrides für Saschas Projekte

In `stack-overrides/`:
- `stack-staffflow.md` — React 19, tRPC, Drizzle, MySQL, Docker, AÜG/ELDA
- `stack-crewflow.md` — JWT, S3, Paddle Connect, White-Label
- `stack-laufflow.md` — PostgreSQL RLS, 5 PWAs, Multi-Tenant, AT/DE Compliance

Bei Bootstrap → passende Datei nach `tasks/stack.md` kopieren.

---

## Wo lebt dieses System?

**Empfehlung: Eigenes Template-Repo auf GitHub**

```
github.com/Chengdu-2026/claude-dev-system
```

→ Public oder Private (deine Wahl). Mit GitHub Template-Funktion: bei jedem neuen Projekt → "Use this template" → fertig.

**Updates am System:**
1. Änderungen in diesem Repo committen
2. Per `git submodule update` oder erneutem `bootstrap.sh --update` in andere Repos ziehen
3. Cherry-pick was du übernehmen willst

---

## Workflow im Alltag

### Session-Start
Claude Code liest automatisch:
1. `CLAUDE.md`
2. `tasks/stack.md`
3. `tasks/lessons.md`
4. `tasks/todo.md` (falls vorhanden)
5. `tasks/bugs.md` + `tasks/bugs-inbox.md`

→ Sofort produktiv ohne Anlauf.

### Während der Arbeit
- Plan vor komplexen Tasks
- Bugs/Ideen mid-task → automatisch in Inbox/Backlog
- Kein Mid-Task-Nachfragen
- Lokale Commits, kein Push ohne OK

### Task-Ende
Strukturierter Report mit:
- Änderungen
- Test-Checkliste mit Links
- Status (Tests, Build, Errors)
- Push-Empfehlung
- Risiken
- Lesson-Kandidaten

### Nach Verifikation
- Du sagst Push → Agent pushed
- Verifizierte Bugs → ins Archive
- Approvte Lessons → in `lessons.md`

### Monatlicher Review (15 Min/Projekt)
- Lessons-Cleanup (Duplikate, Obsolete)
- Backlog-Triage (was rückt nach NEXT?)
- Test-Coverage-Lücken füllen
- Update `review.md`

---

## Remote-Betrieb (Web / Handy / Scheduled)

Claude Code läuft nicht nur im lokalen Terminal, sondern auch über `claude.ai/code`, die Mobile-App, GitHub Actions oder geplante Routines. Dann arbeitet der Agent in einem **Wegwerf-Container**: frischer Clone beim Start, weg nach Inaktivität.

Die Regeln dafür stehen in **CLAUDE.md §13** und gelten *zusätzlich* zu §1–§12 — bei Konflikt gewinnt §13.

### Was sich ändert

| Thema | Lokal | Remote |
|---|---|---|
| Push | nur nach deinem OK | **Pflicht** auf den Session-Branch `claude/<topic>` — sonst ist die Arbeit weg |
| `main` / `develop` | geschützt | geschützt (unverändert, nur mit explizitem OK) |
| Stash | erlaubt | **verboten** — stirbt mit dem Container. Stattdessen `wip:`-Commit + Push |
| Dev-Links | `http://localhost:3000/...` | existiert für dich nicht → `Dev-Link: n/a (remote session)` |
| Deploy / Migration | nach Playbook | **nie** — wird vorbereitet und an dich übergeben |
| Rückfragen | mid-task verboten | erst recht: Antwort kann Stunden dauern, Container evtl. schon tot |
| Session-Ende | commit + push | commit + push + **Handover-Block** im Report |

### Warum Push hier Pflicht ist

Lokal ist Push eine Veröffentlichung — deshalb braucht er dein OK. Remote ist Push das **Speichern**. Ein nicht gepushter Commit im Container ist wie eine ungespeicherte Datei bei Stromausfall. Deshalb: Feature-Branch ist vorab freigegeben, alles andere (main, develop, PR, force-push, merge) weiterhin nicht.

### Interaktive Befehle funktionieren nicht

Alles was auf stdin wartet, hängt sich remote auf — inklusive `bootstrap.sh --existing` (nutzt `read -p`) und `npm init playwright@latest`. Remote also nur den nicht-interaktiven Weg gehen oder die Schritte einzeln mit File-Tools nachbauen.

### Nachweise statt Screenshots

Du siehst kein Terminal und keinen Browser. Der Agent belegt Ergebnisse deshalb mit Command-Output im Report (Tests, Type-Check, Build), verlinkt die Spec-Datei statt eines Trace-Files (Traces sind gitignored und sterben mit dem Container) und prüft CI auf dem gepushten Branch, bevor er „grün" behauptet.

### Geplante Läufe (Routines)

- Prompt startet **ohne** Chat-Historie → muss für sich allein verständlich sein.
- Unbeaufsichtigt erlaubt: Recherche, Tests, Dependency-Checks, Entwürfe nach `tasks/`.
- Unbeaufsichtigt verboten: Deploy, Migration, Push auf `main`.
- Jeder Lauf endet mit Push — sonst hat er nie stattgefunden.

---

## Phase-1-Schutz (immer aktiv)

| Schutz | Wie |
|---|---|
| Secret-Leaks | `.gitignore` gehärtet + Pre-Commit-Scan + `secrets.md` |
| Migration-Disasters | `--force` nur mit User-OK + Backup-Pflicht |
| Production-Broken | `deploy.md` mit Rollback-Command + Smoke-Tests |
| RLS-Lücken | Pflicht-Tests pro Multi-Tenant-Resource |
| VPS-Tot | `recovery.md` mit Playbooks |
| Lost-Work | End-of-Session-Push als Hard-Rule |
| Remote-Session verpufft | Push auf Feature-Branch = Pflicht (§13.3), Handover-Block im Report (§13.8) |

---

## Tools die du installieren musst

- `git` (klar)
- `node` ≥ 22 (für Playwright)
- `npx` (für Playwright)
- Bei Sascha bereits da: NVM, Docker, Hostinger-VPS-Zugang

Nichts extra.

---

## Lizenz / Verwendung

Privat. Pass es an deine Projekte an, fork es, was du willst. Bei Updates am System → ins Template-Repo zurückspielen, damit der Standard wächst.
