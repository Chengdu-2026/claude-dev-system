# Kilometerbuch Plausibilitäts-Rechner

Prüft ein **Fahrtenbuch** (mileage logbook) auf Lückenlosigkeit und Konsistenz und berechnet
den österreichischen **Sachbezug** (benefit-in-kind) aus dem Privatanteil.

Komplett **abhängigkeitsfrei**. Kein `npm install`. `index.html` ist ein **single-file
Build** — komplett in sich geschlossen, damit es **ohne Server und am Handy** läuft. Alles
läuft lokal — es verlassen keine Daten das Gerät.

```
kilometerbuch-rechner/
├── plausibility.js        # reine Kernlogik (Parsing, Checks, Aggregation, Sachbezug) — Quelle
├── plausibility.test.js   # Unit-Tests (node --test)
├── index.template.html    # UI-Vorlage mit Platzhalter für die Kernlogik
├── build.js               # fügt plausibility.js in die Vorlage → index.html
├── index.html             # ERZEUGT: eigenständige, handy-taugliche Oberfläche
└── README.md
```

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

Logik wird **nur** in `plausibility.js` gepflegt (das ist die getestete Quelle). Danach die
single-file `index.html` neu erzeugen:

```bash
cd kilometerbuch-rechner
node build.js        # liest plausibility.js + index.template.html → schreibt index.html
```

## Tests

```bash
cd kilometerbuch-rechner
node --test
```

Erwartung: `# pass 16` / `# fail 0`.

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

## Eingabeformat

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
