// OCR-Text → strukturierte Beleg-Felder (reine, testbare Logik).
//
// Tesseract liefert rohen Text; hier ziehen wir daraus Vorschläge für Datum und
// km-Stand. Bewusst als reine Funktion gehalten, damit die Heuristik unit-getestet ist —
// die Bild-Erkennung selbst passiert im Browser und ist hier nicht testbar.

const clampYear = (y) => {
  const n = Number(y);
  if (n >= 100) return n; // schon vierstellig
  return n <= 69 ? 2000 + n : 1900 + n; // zweistellig: 00–69 → 20xx, 70–99 → 19xx
};

const pad = (n) => String(n).padStart(2, '0');
const isValidYmd = (y, m, d) => y >= 2000 && y <= 2099 && m >= 1 && m <= 12 && d >= 1 && d <= 31;

/** Alle plausiblen ISO-Datumsangaben aus dem Text (Reihenfolge = Textreihenfolge). */
export function extractDates(text) {
  const out = [];
  const seen = new Set();
  const add = (y, m, d) => {
    if (!isValidYmd(y, m, d)) return;
    const iso = `${y}-${pad(m)}-${pad(d)}`;
    if (!seen.has(iso)) { seen.add(iso); out.push(iso); }
  };

  // ISO: 2026-02-03
  for (const m of text.matchAll(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g)) add(+m[1], +m[2], +m[3]);
  // DE: 03.02.2026 / 3.2.26 / 03/02/2026
  for (const m of text.matchAll(/\b(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})\b/g)) add(clampYear(m[3]), +m[2], +m[1]);

  return out;
}

/**
 * km-Stand-Kandidaten aus dem Text, jeweils {value, score}. Höherer Score = wahrscheinlicher.
 * Heuristik:
 *  - Zahlen direkt neben "km" / "Kilometerstand" / "Stand" / "Tacho" bekommen Bonus.
 *  - Reine Jahreszahlen (2000–2099) und offensichtliche Preise (mit Nachkommastelle) raus.
 *  - Plausibler Wertebereich 100 … 2.000.000 km.
 */
export function extractOdometers(text) {
  const candidates = new Map(); // value → score
  const bump = (value, score) => candidates.set(value, Math.max(candidates.get(value) ?? 0, score));

  const cleanInt = (s) => Number(s.replace(/[.\s]/g, ''));
  const inRange = (n) => Number.isFinite(n) && n >= 100 && n <= 2_000_000;

  // Zahlen mit Tausender-Trennung/Leerzeichen, ohne Nachkommastelle direkt danach (keine Preise).
  const numRe = /\b(\d{1,3}(?:[.\s]\d{3})+|\d{3,7})\b(?!\s*[.,]\d)/g;
  for (const m of text.matchAll(numRe)) {
    const n = cleanInt(m[1]);
    if (!inRange(n)) continue;
    // Jahreszahlen aussortieren.
    if (n >= 2000 && n <= 2099 && !/[.\s]/.test(m[1])) continue;

    // Kontext: steht "km"/Schlagwort in der Nähe?
    const start = Math.max(0, m.index - 24);
    const around = text.slice(start, m.index + m[1].length + 8).toLowerCase();
    let score = 1;
    if (/\bkm\b/.test(around)) score += 5;
    if (/(kilometerstand|km-stand|km\s*stand|laufleistung|tacho|stand)/.test(around)) score += 6;
    // Größere Werte sind als km-Stand tendenziell wahrscheinlicher als kleine.
    score += Math.min(3, Math.floor(String(n).length - 3));
    bump(n, score);
  }

  return [...candidates.entries()]
    .map(([value, score]) => ({ value, score }))
    .sort((a, b) => b.score - a.score || b.value - a.value);
}

/**
 * Beste Vorschläge für ein Beleg-Feldset.
 * @returns {{ date: string|null, odo: number|null, dateCandidates: string[], odoCandidates: {value,score}[] }}
 */
export function extractReceiptFields(text) {
  const dateCandidates = extractDates(String(text ?? ''));
  const odoCandidates = extractOdometers(String(text ?? ''));
  return {
    date: dateCandidates[0] ?? null,
    odo: odoCandidates[0]?.value ?? null,
    dateCandidates,
    odoCandidates,
  };
}
