# Kilometerbuch Plausibilitäts-Rechner

Prüft ein **Fahrtenbuch** (mileage logbook) auf Lückenlosigkeit und Konsistenz und berechnet
den österreichischen **Sachbezug** (benefit-in-kind) aus dem Privatanteil.

Komplett **abhängigkeitsfrei**: Die Kernlogik ist ein reines ES-Modul, die Oberfläche eine
einzelne HTML-Datei. Kein Build, kein `npm install`. Alles läuft lokal — es verlassen keine
Daten den Browser.

```
kilometerbuch-rechner/
├── plausibility.js        # reine Kernlogik (Parsing, Checks, Aggregation, Sachbezug)
├── plausibility.test.js   # Unit-Tests (node --test)
├── index.html             # eigenständige Oberfläche
└── README.md
```

## Benutzung

**Oberfläche:** `index.html` direkt im Browser öffnen (Doppelklick), oder lokal servieren, damit
der ES-Modul-Import funktioniert:

```bash
cd kilometerbuch-rechner
python3 -m http.server 8000   # dann http://localhost:8000/ öffnen
```

> Hinweis: Bei `file://` blockieren manche Browser ES-Modul-Importe (CORS). Dann den
> lokalen Server nutzen.

**Tests:**

```bash
cd kilometerbuch-rechner
node --test
```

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
