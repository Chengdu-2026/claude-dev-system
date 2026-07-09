# Kilometerbuch Plausibilitäts-Rechner

Zwei Werkzeuge in einem:

1. **PWA (`pwa/`)** — die installierbare **Handy-App**: Belege fotografieren, km-Stand/Datum
   per **On-Device-OCR** (Tesseract.js) auslesen, und daraus ein Fahrtenbuch **rückwirkend
   rekonstruieren** (Segmente zwischen km-Ankern, geschätzter km-Stand pro Belegdatum,
   Plausibilitäts-Flags, Sachbezug).
2. **Single-file Tool (`index.html`)** — der **Desktop/No-Server-Rechner**: ein Fahrtenbuch
   direkt in einer Tabelle eingeben und prüfen lassen.

Beides ist **abhängigkeitsfrei** und rechnet **komplett lokal** — es verlassen keine Daten
das Gerät. Die Rechenlogik steckt in drei getesteten ES-Modulen (`plausibility.js`,
`reconstruct.js`, `ocr-parse.js`), die beide Oberflächen teilen.

```
kilometerbuch-rechner/
├── plausibility.js        # Prüfungen + Aggregation + Sachbezug (Quelle, getestet)
├── reconstruct.js         # Anker-basierte Rekonstruktion (Quelle, getestet)
├── ocr-parse.js           # OCR-Text → Datum/km-Heuristik (Quelle, getestet)
├── *.test.js              # Unit-Tests (node --test) — 36 Tests
├── index.template.html    # Vorlage für das single-file Tool
├── build.js               # baut index.html + spiegelt Module nach pwa/lib/
├── index.html             # ERZEUGT: single-file Desktop-Tool
├── pwa/                    # die installierbare Handy-App (PWA)
│   ├── index.html         #   App-Shell (3 Tabs: Belege · Rekonstruktion · Fahrtenbuch)
│   ├── app.js             #   Kamera, IndexedDB, OCR, Rendering
│   ├── manifest.webmanifest, sw.js, icon.svg
│   └── lib/               #   ERZEUGT: Kopien der Kernmodule (Offline-Cache)
└── README.md
```

## Die Handy-App (PWA)

Der eigentliche Anwendungsfall: **Fahrtenbuch rückwirkend belegen.** Du hast Ankerpunkte —
eine Servicerechnung zeigt den km-Stand an einem Datum, Tankbelege zeigen Datum + Ort. Die
App fotografiert sie, liest per OCR am Gerät Zahl/Datum aus, und rechnet:

- **Segmente** zwischen zwei km-Ankern (km, Tage, Ø km/Tag)
- **geschätzter km-Stand** an jedem Belegdatum (linear interpoliert) → „am 3.2. in Salzburg,
  ca. 16.400 km"
- **Plausibilitäts-Flags** (sinkender km-Stand, unglaubwürdige km/Tag, große Belege-Lücken)
- **Sachbezug** aus der beruflich/privat-Aufteilung je Segment

**Installieren:** Die App muss über **HTTPS oder localhost** laufen (Service Worker + Kamera).

```bash
# lokal testen:
cd kilometerbuch-rechner && node build.js   # erzeugt pwa/lib/
python3 -m http.server 8000                 # dann http://localhost:8000/pwa/ öffnen
```

Für die echte Handy-Nutzung online stellen (kostenlos): den Ordner `kilometerbuch-rechner/`
auf **GitHub Pages** oder **Netlify Drop** legen, am Handy `…/pwa/` öffnen, dann
**„Zum Home-Bildschirm hinzufügen"** — liegt wie eine echte App am Startbildschirm, läuft
danach offline.

> OCR-Hinweis: Tesseract.js (+ Sprachdaten) wird beim ersten Auslesen vom CDN geladen und
> danach vom Service Worker gecacht. Die Erkennung ist eine Hilfe, kein Orakel — **Datum und
> km-Stand bleiben immer editierbar**, bitte gegen den Beleg prüfen.

## Am Handy benutzen (ohne Server)

`index.html` ist eine einzige Datei mit eingebetteter Logik — sie braucht **keinen Server**:

- **Datei aufs Handy bringen:** per E-Mail/Messenger/Cloud an dich selbst schicken, dann die
  `index.html` mit dem Browser öffnen. Über „Zum Home-Bildschirm hinzufügen" liegt sie wie
  eine App auf dem Startbildschirm.
- **Oder online stellen:** die Datei auf GitHub Pages / Netlify Drop legen und die URL am
  Handy öffnen.

## Am Desktop benutzen

`index.html` einfach doppelklicken — läuft direkt im Browser (kein Server nötig).

## Ändern & neu bauen

Die Logik wird **nur** in den Quell-Modulen im Projektwurzel gepflegt (`plausibility.js`,
`reconstruct.js`, `ocr-parse.js` — das sind die getesteten Quellen). `node build.js` erzeugt
danach die single-file `index.html` **und** spiegelt die Module nach `pwa/lib/` (damit der
Service Worker sie offline cachen kann). Also nach jeder Logik-Änderung einmal:

```bash
cd kilometerbuch-rechner
node build.js        # liest plausibility.js + index.template.html → schreibt index.html
```

## Tests

```bash
cd kilometerbuch-rechner
node --test
```

Erwartung: `# pass 36` / `# fail 0`.

**Programmatisch:**

```js
import { analyze } from './plausibility.js';

const res = analyze(
  [
    { date: '2026-01-08', odoStart: 15200, odoEnd: 15423, purpose: 'business', from: 'Wien', to: 'Linz' },
    { date: '2026-01-08', odoStart: 15423, odoEnd: 15437, purpose: 'private' },
  ],
  { listPrice: 42000, co2: 130 },
);

res.ok;                       // true, wenn keine harten Fehler
res.summary.privateSharePct;  // Privatanteil in %
res.sachbezug.monthly;        // Sachbezug €/Monat
```

## Was geprüft wird (Plausibilität)

| Code | Schwere | Bedeutung |
|---|---|---|
| `NEGATIVE_DISTANCE` | error | Endstand liegt vor Startstand |
| `DISTANCE_MISMATCH` | error | eingetragene Distanz ≠ Kilometerstand-Differenz |
| `DATE_ORDER` | error | Datum nicht chronologisch |
| `ODO_GAP` | error | Lücke — Startstand ≠ vorheriger Endstand (Fahrtenbuch muss lückenlos sein) |
| `ODO_OVERLAP` | error | Kilometerstand sinkt zwischen zwei Fahrten |
| `ZERO_DISTANCE` | warn | Fahrt mit 0 km |
| `IMPLAUSIBLE_DISTANCE` | warn | > 1 500 km an einem Tag |
| `ALL_ROUND_NUMBERS` | warn | alle Fahrten glatte 10er-Werte → wirkt geschätzt |
| `MISSING_ROUTE` | info | berufliche Fahrt ohne „von/nach“ |

Ein Fahrtenbuch gilt hier als **plausibel** (`ok: true`), wenn keine `error`-Beanstandung
auftritt. Warnungen und Hinweise sind nicht blockierend, aber für das Finanzamt relevant.

## Sachbezug-Logik (Österreich)

Grundlage: Sachbezugswerteverordnung. Die Werte sind **konfigurierbar**
(`DEFAULT_SACHBEZUG`), da sich Grenzwerte jährlich ändern — nicht als feste Rechtsauskunft
verstehen.

- **2 %** des Bruttolistenpreises, max. **960 €/Monat** — CO₂ über dem Grenzwert.
- **1,5 %**, max. **720 €/Monat** — CO₂ am/unter dem Grenzwert.
- **0 %** — reine Elektrofahrzeuge (0 g/km).
- **Halber Sachbezug**, wenn der Privatanteil **≤ 6 000 km/Jahr** (Ø 500 km/Monat) beträgt —
  genau dafür dient der lückenlose Fahrtenbuch-Nachweis.

Der Privatanteil zählt **Privatfahrten + Arbeitsweg** (Wohnung–Arbeitsstätte gilt steuerlich
als Privatnutzung). Aus einem Teiljahr-Fahrtenbuch wird der Jahres-Privatanteil hochgerechnet
(erfasste Monate → 12), um die Half-Tier-Grenze zu beurteilen.

Der CO₂-Grenzwert richtet sich nach dem **Erstzulassungsjahr** (Standard 126 g/km für 2025);
in der Oberfläche anpassbar.

## Rekonstruktion aus Belegen (`reconstruct.js`)

Für den rückwirkenden Fall: aus Ankerpunkten ein Fahrtenbuch stützen.

**Anker** = ein Beleg mit Datum und mindestens km-Stand **oder** Ort:

```js
import { reconstruct } from './reconstruct.js';

const res = reconstruct([
  { date: '2026-01-08', odo: 15200, kind: 'service' },       // km-Anker
  { date: '2026-02-03', location: 'Salzburg', kind: 'fuel' },// nur Ort → km wird geschätzt
  { date: '2026-03-15', odo: 18200, kind: 'service' },       // km-Anker
]);

res.totalKm;    // 3000
res.segments;   // [{ fromDate, toDate, km, days, kmPerDay }]
res.anchors;    // jeder Beleg mit estimatedOdo + odoMethod ('exact'|'interpolated'|'extrapolated')
res.issues;     // Plausibilitäts-Flags
```

| Code | Schwere | Bedeutung |
|---|---|---|
| `ODO_DECREASE` | error | km-Stand sinkt über die Zeit |
| `IMPLAUSIBLE_RATE` | warn | Ø km/Tag über ein Segment zu hoch (Standard-Grenze 400) |
| `LARGE_GAP` | warn | > 180 Tage ohne km-Anker → Interpolation unsicher |
| `SAME_DAY_ODO` | warn | zwei verschiedene km-Stände am selben Tag |
| `NO_ODO_ANCHOR` / `ONE_ODO_ANCHOR` | info | zu wenige km-Anker für Segmente |

Der km-Stand an einem Belegdatum wird **linear zwischen den umgebenden km-Ankern**
interpoliert; außerhalb der Anker über die mittlere km/Tag-Rate extrapoliert. So lässt sich
sagen, **wann man mit welchem km-Stand wo** gewesen sein kann.

## Eingabeformat (Fahrtenbuch-Tool)

Jede Zeile:

```js
{
  date: 'YYYY-MM-DD',
  odoStart: 15200,          // Kilometerstand Fahrtbeginn
  odoEnd: 15423,            // Kilometerstand Fahrtende
  purpose: 'business',      // 'business' | 'commute' | 'private'
  from: 'Wien', to: 'Linz', // optional, empfohlen bei beruflichen Fahrten
  note: '',                 // optional
  km: 223,                  // optional; wird gegen die Kilometerstand-Differenz geprüft
}
```
