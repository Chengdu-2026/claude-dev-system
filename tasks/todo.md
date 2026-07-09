# tasks/todo.md — Current Plan

> Active work plan. Reset/archive between major tasks.

---

## Current Task: Kilometerbuch — PWA mit Beleg-OCR & Rekonstruktion

**Started:** 2026-07-09
**Goal:** Eine installierbare Handy-App (PWA), mit der man Belege (Servicerechnung mit
km-Stand, Tankbelege mit Ort/Datum) fotografiert, per On-Device-OCR (Tesseract.js) Zahl/
Datum/Ort ausliest, und daraus rückwirkend ein plausibles Fahrtenbuch rekonstruiert:
Segmente zwischen km-Ankern, geschätzter km-Stand pro Belegdatum, Plausibilitäts-Flags,
und der resultierende Sachbezug.
**User Approval of Plan:** [x] Entscheidungen geklärt — Form: PWA; OCR: On-Device (Tesseract.js)

### Plan
- [x] Step 1: `reconstruct.js` — Anker-basierte Rekonstruktions-Engine (rein, testbar)
- [x] Step 2: `reconstruct.test.js` + `ocr-parse.js`/`.test.js` — Unit-Tests via `node --test`
- [x] Step 3: PWA-Grundgerüst: manifest, sw.js (Offline-Cache), icon.svg, index.html
- [x] Step 4: `pwa/app.js` — 3 Tabs (Belege+Kamera+OCR / Rekonstruktion / Fahrtenbuch+Sachbezug)
- [x] Step 5: `build.js` erweitert: Kernmodule → `pwa/lib/`
- [x] Step 6: README/Doku, Syntax-Checks, Tests grün, PWA-Smoke in Chromium, commit, push

### Progress Notes
- PWA wird über HTTPS/localhost ausgeliefert (Service Worker nötig) → ES-Module-Importe ok.
  Kernmodule werden nach `pwa/lib/` kopiert, damit der SW sie im eigenen Scope offline cachen kann.
- Tesseract.js + WASM + traineddata werden vom CDN geladen und nach Erstnutzung vom SW
  gecacht (Telefon hat beim Fotografieren ohnehin Netz). Ehrlich: OCR-Genauigkeit auf echten
  Belegen ist nur am Gerät final beurteilbar — Felder bleiben immer editierbar.
- Single-file `index.html` (Desktop/No-Server-Tool) bleibt als Fallback erhalten.

### Was hier NICHT verifizierbar ist (Headless-Umgebung)
- Kamera-Capture, echte OCR-Genauigkeit, Install-Prompt, Offline-Verhalten am Gerät.
  → Wird per Syntax-Check + Logik-Tests abgesichert; End-to-End braucht ein echtes Handy.

---

## Review (filled at end of task)

**Completed:** 2026-07-09
**Outcome:** PWA (`pwa/`) mit Beleg-Erfassung (Kamera + IndexedDB), On-Device-OCR (Tesseract.js)
inkl. getesteter Text-Heuristik, Rekonstruktions-Engine und Sachbezug. 36 Unit-Tests grün;
End-to-End-Smoke im echten Chromium bestanden (Boot, Belege, Rekonstruktion, Sachbezug, keine
Konsolenfehler).
**Deviations from plan:** OCR-Text-Extraktion als eigenes Modul `ocr-parse.js` ausgelagert,
damit die Heuristik unit-testbar ist (die Bild-OCR selbst bleibt geräteabhängig).
**Lessons captured:** Keine vorgeschlagen.
**Bugs surfaced:** Keine.
**Next:** PNG-App-Icons (statt SVG) für iOS-Feinschliff; optional CSV/Foto-Export;
CO₂-Grenzwert-Tabelle je Erstzulassungsjahr; echte Geräte-Tests für OCR-Genauigkeit.

---

<!-- Append new tasks above. Old completed tasks can be moved to a separate archive file if this gets too long. -->
