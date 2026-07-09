// Kilometerbuch Plausibilitäts-Rechner — core logic (pure, dependency-free ES module)
//
// Validates a Fahrtenbuch (mileage logbook) for internal consistency and derives the
// Austrian Sachbezug (benefit-in-kind) consequences of the private-use share.
//
// Everything here is a pure function of its inputs — no DOM, no I/O — so it is trivially
// unit-testable (see plausibility.test.js) and reusable from the browser UI or Node.

/**
 * @typedef {Object} Entry
 * @property {string} date     ISO date "YYYY-MM-DD"
 * @property {number} odoStart odometer reading at trip start (km)
 * @property {number} odoEnd   odometer reading at trip end (km)
 * @property {'business'|'commute'|'private'} purpose
 * @property {string} [from]
 * @property {string} [to]
 * @property {string} [note]
 * @property {number} [km]     optional recorded distance; cross-checked against odo delta
 */

/** Trip purposes and how they count toward the private share. */
export const PURPOSES = {
  business: { label: 'Beruflich', private: false },
  // Commute (Wohnung–Arbeitsstätte) counts as a private trip for Sachbezug purposes.
  commute: { label: 'Arbeitsweg', private: true },
  private: { label: 'Privat', private: true },
};

/**
 * Austrian Sachbezugswerteverordnung defaults. Values are configurable so the tool stays
 * correct as thresholds change year to year (do not treat these as immutable law).
 */
export const DEFAULT_SACHBEZUG = {
  // Percentage of the vehicle's gross list price charged per month.
  rateHigh: 0.02, // above the CO2 threshold
  rateLow: 0.015, // at/below the CO2 threshold
  rateZero: 0.0, // pure electric (0 g/km)
  capHigh: 960, // €/month cap for the 2% tier
  capLow: 720, // €/month cap for the 1.5% tier
  // CO2 threshold (g/km, WLTP) for the year of first registration. 2025 default.
  co2Threshold: 126,
  // Half-tier: if the average private use stays at/below this, the Sachbezug halves.
  halfTierMaxPrivateKmPerYear: 6000, // = 500 km/month
};

const SEVERITY = { ERROR: 'error', WARN: 'warn', INFO: 'info' };

const isFiniteNumber = (n) => typeof n === 'number' && Number.isFinite(n);

/** Round to 2 decimals without floating-point noise. */
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Normalise a raw entry (e.g. from a form) into a validated Entry, or return a parse error.
 * @returns {{ entry: Entry|null, error: string|null }}
 */
export function parseEntry(raw, index) {
  const at = `Zeile ${index + 1}`;
  const date = String(raw.date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { entry: null, error: `${at}: ungültiges Datum "${raw.date}" (erwartet YYYY-MM-DD)` };
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return { entry: null, error: `${at}: Datum "${date}" existiert nicht` };

  const odoStart = Number(raw.odoStart);
  const odoEnd = Number(raw.odoEnd);
  if (!isFiniteNumber(odoStart) || !isFiniteNumber(odoEnd)) return { entry: null, error: `${at}: Kilometerstände müssen Zahlen sein` };
  if (odoStart < 0 || odoEnd < 0) return { entry: null, error: `${at}: Kilometerstände dürfen nicht negativ sein` };

  const purpose = String(raw.purpose ?? '').trim();
  if (!PURPOSES[purpose]) return { entry: null, error: `${at}: unbekannter Zweck "${raw.purpose}" (business | commute | private)` };

  const km = raw.km === '' || raw.km == null ? undefined : Number(raw.km);
  if (km !== undefined && !isFiniteNumber(km)) return { entry: null, error: `${at}: Distanz "${raw.km}" ist keine Zahl` };

  return {
    entry: {
      date,
      odoStart,
      odoEnd,
      purpose,
      from: String(raw.from ?? '').trim(),
      to: String(raw.to ?? '').trim(),
      note: String(raw.note ?? '').trim(),
      ...(km !== undefined ? { km } : {}),
    },
    error: null,
  };
}

const distanceOf = (e) => e.odoEnd - e.odoStart;
const monthKey = (isoDate) => isoDate.slice(0, 7); // "YYYY-MM"

/**
 * Run all plausibility checks against a chronologically-intended list of entries.
 * Entries are evaluated in the given order (chronological order is itself a check).
 * @param {Entry[]} entries
 * @returns {{ severity: string, code: string, message: string, index: number|null }[]}
 */
export function checkPlausibility(entries) {
  const issues = [];
  const push = (severity, code, message, index = null) => issues.push({ severity, code, message, index });

  entries.forEach((e, i) => {
    const dist = distanceOf(e);
    const label = `Zeile ${i + 1} (${e.date})`;

    // Per-trip distance sanity.
    if (dist < 0) push(SEVERITY.ERROR, 'NEGATIVE_DISTANCE', `${label}: Endstand (${e.odoEnd}) liegt vor Startstand (${e.odoStart}).`, i);
    else if (dist === 0) push(SEVERITY.WARN, 'ZERO_DISTANCE', `${label}: Fahrt mit 0 km — bitte prüfen.`, i);
    else if (dist > 1500) push(SEVERITY.WARN, 'IMPLAUSIBLE_DISTANCE', `${label}: ${dist} km an einem Tag ist ungewöhnlich hoch.`, i);

    // Recorded distance must match the odometer delta.
    if (e.km !== undefined && Math.abs(e.km - dist) > 0.001) {
      push(SEVERITY.ERROR, 'DISTANCE_MISMATCH', `${label}: eingetragene Distanz ${e.km} km ≠ Kilometerstand-Differenz ${dist} km.`, i);
    }

    // Missing route info weakens evidentiary value for the tax office.
    if (PURPOSES[e.purpose] && !PURPOSES[e.purpose].private && (!e.from || !e.to)) {
      push(SEVERITY.INFO, 'MISSING_ROUTE', `${label}: berufliche Fahrt ohne "von/nach" — für das Finanzamt empfohlen.`, i);
    }

    if (i > 0) {
      const prev = entries[i - 1];
      // Chronology.
      if (e.date < prev.date) push(SEVERITY.ERROR, 'DATE_ORDER', `${label}: Datum liegt vor der Vorzeile (${prev.date}).`, i);
      // Gapless odometer chain: this trip must start where the last one ended.
      const gap = e.odoStart - prev.odoEnd;
      if (gap > 0) push(SEVERITY.ERROR, 'ODO_GAP', `${label}: Lücke von ${gap} km — Startstand ${e.odoStart} ≠ vorheriger Endstand ${prev.odoEnd}. Fahrtenbuch muss lückenlos sein.`, i);
      else if (gap < 0) push(SEVERITY.ERROR, 'ODO_OVERLAP', `${label}: Überlappung — Startstand ${e.odoStart} < vorheriger Endstand ${prev.odoEnd}. Kilometerstand kann nicht sinken.`, i);
    }
  });

  // Heuristic: a log where every trip is a round multiple of 10 is a red flag for the
  // tax office (looks estimated, not measured). Only meaningful with enough data.
  const positive = entries.filter((e) => distanceOf(e) > 0);
  if (positive.length >= 5 && positive.every((e) => distanceOf(e) % 10 === 0)) {
    push(SEVERITY.WARN, 'ALL_ROUND_NUMBERS', `Alle ${positive.length} Fahrten sind glatte 10er-Werte — wirkt geschätzt statt gemessen.`);
  }

  return issues;
}

/**
 * Aggregate totals and the monthly private breakdown.
 * @param {Entry[]} entries
 */
export function summarize(entries) {
  const totals = { total: 0, business: 0, commute: 0, private: 0, privateShare: 0 };
  const byMonth = new Map();

  for (const e of entries) {
    const dist = Math.max(0, distanceOf(e));
    totals.total += dist;
    totals[e.purpose] += dist;
    if (PURPOSES[e.purpose].private) {
      totals.privateShare += dist;
      const k = monthKey(e.date);
      byMonth.set(k, (byMonth.get(k) ?? 0) + dist);
    }
  }

  const months = byMonth.size || 1;
  const privateSharePct = totals.total > 0 ? (totals.privateShare / totals.total) * 100 : 0;

  return {
    total: round2(totals.total),
    business: round2(totals.business),
    commute: round2(totals.commute),
    private: round2(totals.private),
    privateShare: round2(totals.privateShare), // commute + private
    privateSharePct: round2(privateSharePct),
    monthsCovered: byMonth.size,
    privateKmPerMonth: round2(totals.privateShare / months),
    byMonth: Object.fromEntries([...byMonth.entries()].sort().map(([k, v]) => [k, round2(v)])),
  };
}

/**
 * Determine the Sachbezug tier and monthly amount.
 * @param {number} listPrice   gross list price of the vehicle (€)
 * @param {number} co2         CO2 emissions (g/km, WLTP); 0 = electric
 * @param {number} privateKmPerYear projected annual private+commute km
 * @param {object} [cfg]        overrides for DEFAULT_SACHBEZUG
 */
export function sachbezug(listPrice, co2, privateKmPerYear, cfg = {}) {
  const c = { ...DEFAULT_SACHBEZUG, ...cfg };

  let rate, cap, tier;
  if (co2 <= 0) {
    rate = c.rateZero; cap = 0; tier = 'electric';
  } else if (co2 <= c.co2Threshold) {
    rate = c.rateLow; cap = c.capLow; tier = 'low';
  } else {
    rate = c.rateHigh; cap = c.capHigh; tier = 'high';
  }

  const full = tier === 'electric' ? 0 : Math.min(listPrice * rate, cap);
  const halfEligible = tier !== 'electric' && privateKmPerYear <= c.halfTierMaxPrivateKmPerYear;
  const monthly = halfEligible ? full / 2 : full;

  return {
    tier, // 'electric' | 'low' | 'high'
    rate,
    cap,
    co2Threshold: c.co2Threshold,
    fullMonthly: round2(full),
    halfEligible,
    halfTierMaxPrivateKmPerYear: c.halfTierMaxPrivateKmPerYear,
    monthly: round2(monthly),
    yearly: round2(monthly * 12),
  };
}

/** Kraftstoffart und grobe Durchschnittspreise (€/Liter, AT-Richtwerte 2025) — editierbar. */
export const FUEL_TYPES = {
  diesel: { label: 'Diesel', pricePerLiter: 1.6 },
  petrol: { label: 'Benzin', pricePerLiter: 1.75 },
};

/**
 * Treibstoffkosten aus gefahrenen km, Durchschnittsverbrauch und Literpreis.
 * @param {number} km             gefahrene Kilometer
 * @param {number} litersPer100km Durchschnittsverbrauch (l/100 km)
 * @param {number} pricePerLiter  Preis pro Liter (€)
 * @returns {{ liters: number, cost: number }}
 */
export function fuelCost(km, litersPer100km, pricePerLiter) {
  const safe = (n) => (isFiniteNumber(n) && n > 0 ? n : 0);
  const liters = (safe(km) / 100) * safe(litersPer100km);
  return { liters: round2(liters), cost: round2(liters * safe(pricePerLiter)) };
}

/**
 * End-to-end: parse raw rows, run checks, summarize, and (if vehicle data given) compute
 * Sachbezug. Projects the observed private km to a full year based on months covered.
 * @param {object[]} rawEntries
 * @param {{ listPrice?: number, co2?: number, sachbezugCfg?: object }} [vehicle]
 */
export function analyze(rawEntries, vehicle = {}) {
  const parseErrors = [];
  const entries = [];
  rawEntries.forEach((raw, i) => {
    const { entry, error } = parseEntry(raw, i);
    if (error) parseErrors.push(error);
    else entries.push(entry);
  });

  const issues = parseErrors.length ? [] : checkPlausibility(entries);
  const summary = summarize(entries);

  // Project to a full year: if only N months are logged, scale the private km up.
  const months = summary.monthsCovered || 0;
  const projectedPrivateKmPerYear = months > 0 ? (summary.privateShare / months) * 12 : summary.privateShare;

  let sb = null;
  if (isFiniteNumber(vehicle.listPrice) && vehicle.listPrice > 0) {
    sb = sachbezug(vehicle.listPrice, Number(vehicle.co2 ?? 0), projectedPrivateKmPerYear, vehicle.sachbezugCfg);
  }

  // Treibstoffkosten (optional): Gesamt + Aufteilung nach beruflich/privat.
  let fuel = null;
  const consumption = Number(vehicle.consumption);
  const pricePerLiter = Number(vehicle.pricePerLiter);
  if (isFiniteNumber(consumption) && consumption > 0 && isFiniteNumber(pricePerLiter) && pricePerLiter > 0) {
    fuel = {
      fuelType: vehicle.fuelType ?? 'diesel',
      consumption,
      pricePerLiter,
      total: fuelCost(summary.total, consumption, pricePerLiter),
      business: fuelCost(summary.business, consumption, pricePerLiter),
      private: fuelCost(summary.privateShare, consumption, pricePerLiter),
    };
  }

  const hasErrors = parseErrors.length > 0 || issues.some((i) => i.severity === SEVERITY.ERROR);

  return {
    ok: !hasErrors,
    parseErrors,
    issues,
    summary,
    projectedPrivateKmPerYear: round2(projectedPrivateKmPerYear),
    sachbezug: sb,
    fuel,
  };
}

export { SEVERITY };
