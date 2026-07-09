// Kilometerbuch — Anker-basierte Rekonstruktion (reine, abhängigkeitsfreie ES-Module-Logik)
//
// Zweck: Aus wenigen belegten Ankerpunkten ein rückwirkendes Fahrtenbuch stützen.
//   - Service-/Werkstattrechnung → km-Stand + Datum (harter Anker)
//   - Tankbeleg → Datum + Ort (+ evtl. km-Stand)
// Daraus werden die Segmente zwischen den km-Ankern, der geschätzte km-Stand an jedem
// Belegdatum (lineare Interpolation) und Plausibilitäts-Flags berechnet.
//
// Keine DOM-/IO-Abhängigkeit → voll unit-testbar (siehe reconstruct.test.js).

import { round2 } from './plausibility.js';

/** @typedef {'service'|'fuel'|'toll'|'manual'} AnchorKind */
export const ANCHOR_KINDS = {
  service: 'Service / Werkstatt',
  fuel: 'Tankbeleg',
  toll: 'Maut / Vignette',
  manual: 'Manuell',
};

/**
 * @typedef {Object} Anchor
 * @property {string} date      ISO "YYYY-MM-DD"
 * @property {number} [odo]     km-Stand laut Beleg (falls vorhanden)
 * @property {string} [location] Ort (z. B. Tankstelle)
 * @property {AnchorKind} kind
 * @property {string} [note]
 * @property {string} [photoId] Referenz auf ein gespeichertes Foto
 */

const SEVERITY = { ERROR: 'error', WARN: 'warn', INFO: 'info' };

/** Voreinstellungen für die Plausibilitätsbewertung — bewusst konfigurierbar. */
export const DEFAULT_RECON_CFG = {
  // Über einen ganzen Segment-Zeitraum gemittelte km/Tag, ab der es unglaubwürdig wird.
  // (Ein einzelner Tag kann höher sein — hier geht es um den Durchschnitt über viele Tage.)
  maxAvgKmPerDay: 400,
  // Zeitraum zwischen zwei km-Ankern, ab dem die Interpolation als unsicher gilt.
  maxSegmentDays: 180,
};

const isFiniteNumber = (n) => typeof n === 'number' && Number.isFinite(n);
const toUTC = (iso) => new Date(`${iso}T00:00:00Z`);

/** Ganze Tage zwischen zwei ISO-Daten (b - a). Kann negativ sein. */
export function daysBetween(aIso, bIso) {
  return Math.round((toUTC(bIso) - toUTC(aIso)) / 86400000);
}

/**
 * Normalisiert einen rohen Anker (z. B. aus der App) in einen validierten Anchor.
 * @returns {{ anchor: Anchor|null, error: string|null }}
 */
export function parseAnchor(raw, index) {
  const at = `Beleg ${index + 1}`;
  const date = String(raw.date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { anchor: null, error: `${at}: ungültiges Datum "${raw.date}" (erwartet YYYY-MM-DD)` };
  if (Number.isNaN(toUTC(date).getTime())) return { anchor: null, error: `${at}: Datum "${date}" existiert nicht` };

  let odo;
  if (raw.odo !== '' && raw.odo != null) {
    odo = Number(raw.odo);
    if (!isFiniteNumber(odo) || odo < 0) return { anchor: null, error: `${at}: km-Stand "${raw.odo}" ist keine gültige Zahl` };
  }

  const kind = String(raw.kind ?? 'manual').trim();
  if (!ANCHOR_KINDS[kind]) return { anchor: null, error: `${at}: unbekannte Art "${raw.kind}"` };

  const location = String(raw.location ?? '').trim();
  if (odo === undefined && !location) {
    return { anchor: null, error: `${at}: braucht mindestens km-Stand oder Ort` };
  }

  return {
    anchor: {
      date,
      ...(odo !== undefined ? { odo } : {}),
      ...(location ? { location } : {}),
      kind,
      note: String(raw.note ?? '').trim(),
      ...(raw.photoId ? { photoId: String(raw.photoId) } : {}),
    },
    error: null,
  };
}

/** Chronologisch sortieren (Datum, dann km-Stand). Verändert das Original nicht. */
export function sortAnchors(anchors) {
  return anchors.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.odo ?? 0) - (b.odo ?? 0)));
}

/** Nur die Anker mit bekanntem km-Stand, chronologisch. */
const odoAnchors = (sorted) => sorted.filter((a) => isFiniteNumber(a.odo));

/**
 * Segmente zwischen aufeinanderfolgenden km-Ankern.
 * @returns {{ fromDate, toDate, fromOdo, toOdo, km, days, kmPerDay }[]}
 */
export function segments(sorted, cfg = {}) {
  const oa = odoAnchors(sorted);
  const out = [];
  for (let i = 1; i < oa.length; i++) {
    const a = oa[i - 1], b = oa[i];
    const km = b.odo - a.odo;
    const days = daysBetween(a.date, b.date);
    out.push({
      fromDate: a.date, toDate: b.date,
      fromOdo: a.odo, toOdo: b.odo,
      km: round2(km),
      days,
      kmPerDay: days > 0 ? round2(km / days) : null,
    });
  }
  return out;
}

/**
 * Geschätzter km-Stand an einem Datum.
 * @returns {{ odo: number|null, method: 'exact'|'interpolated'|'extrapolated'|'unknown' }}
 */
export function interpolateOdoAt(sorted, date) {
  const oa = odoAnchors(sorted);
  if (oa.length === 0) return { odo: null, method: 'unknown' };

  const exact = oa.find((a) => a.date === date);
  if (exact) return { odo: round2(exact.odo), method: 'exact' };

  // Zwischen zwei km-Ankern → linear nach Tagen.
  for (let i = 1; i < oa.length; i++) {
    const a = oa[i - 1], b = oa[i];
    if (date > a.date && date < b.date) {
      const span = daysBetween(a.date, b.date);
      const pos = daysBetween(a.date, date);
      const odo = span > 0 ? a.odo + ((b.odo - a.odo) * pos) / span : a.odo;
      return { odo: round2(odo), method: 'interpolated' };
    }
  }

  // Vor dem ersten / nach dem letzten km-Anker → mit der nächstgelegenen Rate extrapolieren.
  const rate = overallKmPerDay(oa);
  if (rate == null) {
    // Nur ein einziger km-Anker, keine Rate ableitbar → dessen Wert als grobe Näherung.
    return { odo: round2(oa[0].odo), method: 'extrapolated' };
  }
  if (date < oa[0].date) {
    const back = daysBetween(date, oa[0].date);
    return { odo: round2(Math.max(0, oa[0].odo - rate * back)), method: 'extrapolated' };
  }
  const last = oa[oa.length - 1];
  const fwd = daysBetween(last.date, date);
  return { odo: round2(last.odo + rate * fwd), method: 'extrapolated' };
}

/** Mittlere km/Tag über alle km-Anker (Gesamtspanne). null, wenn nicht ableitbar. */
function overallKmPerDay(oa) {
  if (oa.length < 2) return null;
  const first = oa[0], last = oa[oa.length - 1];
  const days = daysBetween(first.date, last.date);
  if (days <= 0) return null;
  return (last.odo - first.odo) / days;
}

/**
 * Ordnet jedem Anker einen (geschätzten) km-Stand zu — exakt bei km-Ankern, sonst interpoliert.
 * @returns {(Anchor & { estimatedOdo: number|null, odoMethod: string })[]}
 */
export function locate(sorted) {
  return sorted.map((a) => {
    if (isFiniteNumber(a.odo)) return { ...a, estimatedOdo: round2(a.odo), odoMethod: 'exact' };
    const { odo, method } = interpolateOdoAt(sorted, a.date);
    return { ...a, estimatedOdo: odo, odoMethod: method };
  });
}

/**
 * Plausibilitäts-Flags für die Ankerkette.
 * @returns {{ severity, code, message }[]}
 */
export function checkAnchors(sorted, cfg = {}) {
  const c = { ...DEFAULT_RECON_CFG, ...cfg };
  const issues = [];
  const push = (severity, code, message) => issues.push({ severity, code, message });

  const oa = odoAnchors(sorted);
  if (oa.length === 0) {
    push(SEVERITY.INFO, 'NO_ODO_ANCHOR', 'Kein einziger Beleg mit km-Stand — ohne mindestens einen km-Anker lässt sich nichts rekonstruieren.');
    return issues;
  }
  if (oa.length === 1) {
    push(SEVERITY.INFO, 'ONE_ODO_ANCHOR', 'Nur ein Beleg mit km-Stand — für Segmente/Interpolation werden mindestens zwei benötigt.');
  }

  for (let i = 1; i < oa.length; i++) {
    const a = oa[i - 1], b = oa[i];
    // km-Stand darf über die Zeit nicht sinken.
    if (b.odo < a.odo) {
      push(SEVERITY.ERROR, 'ODO_DECREASE', `km-Stand sinkt: ${a.date} = ${a.odo} km → ${b.date} = ${b.odo} km. km-Stand kann nicht kleiner werden.`);
      continue;
    }
    const days = daysBetween(a.date, b.date);
    if (days === 0 && b.odo !== a.odo) {
      push(SEVERITY.WARN, 'SAME_DAY_ODO', `Zwei km-Stände am selben Tag (${a.date}): ${a.odo} und ${b.odo} km — bitte prüfen.`);
    }
    if (days > 0) {
      const rate = (b.odo - a.odo) / days;
      if (rate > c.maxAvgKmPerDay) {
        push(SEVERITY.WARN, 'IMPLAUSIBLE_RATE', `${a.date}–${b.date}: ${round2(rate)} km/Tag im Schnitt über ${days} Tage — ungewöhnlich hoch (Grenze ${c.maxAvgKmPerDay}).`);
      }
    }
    if (days > c.maxSegmentDays) {
      push(SEVERITY.WARN, 'LARGE_GAP', `${a.date}–${b.date}: ${days} Tage ohne km-Anker — Interpolation dazwischen ist unsicher. Mehr Belege einbauen.`);
    }
  }
  return issues;
}

/**
 * End-to-end: rohe Anker parsen, sortieren, prüfen, Segmente & geschätzte km-Stände liefern.
 * @param {object[]} rawAnchors
 * @param {object} [cfg] Overrides für DEFAULT_RECON_CFG
 */
export function reconstruct(rawAnchors, cfg = {}) {
  const parseErrors = [];
  const anchors = [];
  rawAnchors.forEach((raw, i) => {
    const { anchor, error } = parseAnchor(raw, i);
    if (error) parseErrors.push(error);
    else anchors.push(anchor);
  });

  const sorted = sortAnchors(anchors);
  const located = parseErrors.length ? [] : locate(sorted);
  const segs = parseErrors.length ? [] : segments(sorted, cfg);
  const issues = parseErrors.length ? [] : checkAnchors(sorted, cfg);

  const oa = odoAnchors(sorted);
  const totalKm = oa.length >= 2 ? round2(oa[oa.length - 1].odo - oa[0].odo) : 0;
  const spanDays = oa.length >= 2 ? daysBetween(oa[0].date, oa[oa.length - 1].date) : 0;
  const avgKmPerDay = spanDays > 0 ? round2(totalKm / spanDays) : null;

  const hasErrors = parseErrors.length > 0 || issues.some((i) => i.severity === SEVERITY.ERROR);

  return {
    ok: !hasErrors,
    parseErrors,
    anchors: located,
    segments: segs,
    issues,
    totalKm,
    spanDays,
    avgKmPerDay,
  };
}

export { SEVERITY };
