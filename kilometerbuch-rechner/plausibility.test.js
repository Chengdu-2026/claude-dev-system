// Unit tests for the Kilometerbuch Plausibilitäts-Rechner core.
// Run: node --test   (no external dependencies)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseEntry,
  checkPlausibility,
  summarize,
  sachbezug,
  fuelCost,
  analyze,
  round2,
  DEFAULT_SACHBEZUG,
} from './plausibility.js';

const has = (issues, code) => issues.some((i) => i.code === code);
const codes = (issues) => issues.map((i) => i.code);

test('parseEntry rejects bad dates and numbers', () => {
  assert.equal(parseEntry({ date: '09.07.2026', odoStart: 0, odoEnd: 1, purpose: 'business' }, 0).entry, null);
  assert.equal(parseEntry({ date: '2026-13-01', odoStart: 0, odoEnd: 1, purpose: 'business' }, 0).entry, null);
  assert.equal(parseEntry({ date: '2026-07-09', odoStart: 'x', odoEnd: 1, purpose: 'business' }, 0).entry, null);
  assert.equal(parseEntry({ date: '2026-07-09', odoStart: 0, odoEnd: 1, purpose: 'nope' }, 0).entry, null);
});

test('parseEntry accepts a valid row', () => {
  const { entry, error } = parseEntry(
    { date: '2026-07-09', odoStart: 1000, odoEnd: 1050, purpose: 'business', from: 'Wien', to: 'Graz' },
    0,
  );
  assert.equal(error, null);
  assert.equal(entry.odoEnd, 1050);
  assert.equal(entry.purpose, 'business');
});

test('checkPlausibility flags an odometer gap', () => {
  const entries = [
    { date: '2026-07-01', odoStart: 1000, odoEnd: 1100, purpose: 'business', from: 'A', to: 'B' },
    { date: '2026-07-02', odoStart: 1200, odoEnd: 1250, purpose: 'private' }, // gap: 1200 != 1100
  ];
  assert.ok(has(checkPlausibility(entries), 'ODO_GAP'));
});

test('checkPlausibility flags an overlap (odometer going backwards)', () => {
  const entries = [
    { date: '2026-07-01', odoStart: 1000, odoEnd: 1100, purpose: 'business', from: 'A', to: 'B' },
    { date: '2026-07-02', odoStart: 1050, odoEnd: 1150, purpose: 'private' },
  ];
  assert.ok(has(checkPlausibility(entries), 'ODO_OVERLAP'));
});

test('checkPlausibility flags negative distance and date order', () => {
  const entries = [
    { date: '2026-07-05', odoStart: 1000, odoEnd: 1100, purpose: 'business', from: 'A', to: 'B' },
    { date: '2026-07-02', odoStart: 1100, odoEnd: 1050, purpose: 'private' }, // earlier date + negative
  ];
  const c = codes(checkPlausibility(entries));
  assert.ok(c.includes('NEGATIVE_DISTANCE'));
  assert.ok(c.includes('DATE_ORDER'));
});

test('checkPlausibility flags a recorded-distance mismatch', () => {
  const entries = [
    { date: '2026-07-01', odoStart: 1000, odoEnd: 1100, purpose: 'business', from: 'A', to: 'B', km: 90 },
  ];
  assert.ok(has(checkPlausibility(entries), 'DISTANCE_MISMATCH'));
});

test('checkPlausibility warns when every trip is a round 10', () => {
  const entries = Array.from({ length: 6 }, (_, i) => ({
    date: `2026-07-0${i + 1}`,
    odoStart: 1000 + i * 100,
    odoEnd: 1000 + i * 100 + 50,
    purpose: 'business',
    from: 'A',
    to: 'B',
  }));
  assert.ok(has(checkPlausibility(entries), 'ALL_ROUND_NUMBERS'));
});

test('a clean gapless log produces no error-severity issues', () => {
  const entries = [
    { date: '2026-07-01', odoStart: 1000, odoEnd: 1057, purpose: 'business', from: 'Wien', to: 'Linz' },
    { date: '2026-07-01', odoStart: 1057, odoEnd: 1071, purpose: 'private' },
    { date: '2026-07-02', odoStart: 1071, odoEnd: 1123, purpose: 'commute', from: 'Home', to: 'Office' },
  ];
  const errs = checkPlausibility(entries).filter((i) => i.severity === 'error');
  assert.equal(errs.length, 0);
});

test('summarize splits business vs private and counts commute as private', () => {
  const entries = [
    { date: '2026-07-01', odoStart: 0, odoEnd: 100, purpose: 'business' },
    { date: '2026-07-01', odoStart: 100, odoEnd: 130, purpose: 'private' },
    { date: '2026-08-01', odoStart: 130, odoEnd: 150, purpose: 'commute' },
  ];
  const s = summarize(entries);
  assert.equal(s.total, 150);
  assert.equal(s.business, 100);
  assert.equal(s.privateShare, 50); // 30 private + 20 commute
  assert.equal(s.monthsCovered, 2); // July + August had private km
  assert.equal(s.privateSharePct, round2((50 / 150) * 100));
});

test('sachbezug: high-emission tier hits the 2% rate and cap', () => {
  const sb = sachbezug(50000, 150, 8000); // above threshold, > 6000 private km
  assert.equal(sb.tier, 'high');
  assert.equal(sb.halfEligible, false);
  assert.equal(sb.monthly, Math.min(50000 * 0.02, 960)); // 960 cap
  assert.equal(sb.monthly, 960);
});

test('sachbezug: low-emission tier uses 1.5% and half-tier when private km are low', () => {
  const sb = sachbezug(30000, 100, 4000); // at/below threshold, <= 6000 km
  assert.equal(sb.tier, 'low');
  assert.equal(sb.fullMonthly, Math.min(30000 * 0.015, 720)); // 450
  assert.equal(sb.halfEligible, true);
  assert.equal(sb.monthly, 225); // half of 450
});

test('sachbezug: electric is always zero', () => {
  const sb = sachbezug(60000, 0, 20000);
  assert.equal(sb.tier, 'electric');
  assert.equal(sb.monthly, 0);
  assert.equal(sb.yearly, 0);
});

test('sachbezug: half-tier boundary is inclusive at 6000 km/year', () => {
  const cfg = DEFAULT_SACHBEZUG;
  assert.equal(sachbezug(30000, 100, cfg.halfTierMaxPrivateKmPerYear).halfEligible, true);
  assert.equal(sachbezug(30000, 100, cfg.halfTierMaxPrivateKmPerYear + 1).halfEligible, false);
});

test('analyze: end-to-end on a clean 3-month partial log projects to a full year', () => {
  const raw = [
    { date: '2026-01-10', odoStart: 0, odoEnd: 500, purpose: 'business', from: 'A', to: 'B' },
    { date: '2026-01-20', odoStart: 500, odoEnd: 600, purpose: 'private' },
    { date: '2026-02-15', odoStart: 600, odoEnd: 700, purpose: 'private' },
    { date: '2026-03-15', odoStart: 700, odoEnd: 800, purpose: 'private' },
  ];
  const res = analyze(raw, { listPrice: 40000, co2: 130 });
  assert.equal(res.ok, true);
  assert.equal(res.summary.privateShare, 300); // 100 + 100 + 100
  assert.equal(res.summary.monthsCovered, 3);
  // 300 km over 3 months => 100/month => 1200/year projected.
  assert.equal(res.projectedPrivateKmPerYear, 1200);
  assert.equal(res.sachbezug.tier, 'high'); // 130 > 126 default threshold
  assert.equal(res.sachbezug.halfEligible, true); // 1200 <= 6000
});

test('analyze: parse errors short-circuit and mark result not ok', () => {
  const res = analyze([{ date: 'bad', odoStart: 0, odoEnd: 1, purpose: 'business' }]);
  assert.equal(res.ok, false);
  assert.equal(res.parseErrors.length, 1);
  assert.equal(res.issues.length, 0); // checks skipped when parsing failed
});

test('fuelCost rechnet Liter und Kosten korrekt', () => {
  // 1000 km, 6.5 l/100km, 1.60 €/l → 65 l → 104 €
  assert.deepEqual(fuelCost(1000, 6.5, 1.6), { liters: 65, cost: 104 });
  // 0 km → 0
  assert.deepEqual(fuelCost(0, 6.5, 1.6), { liters: 0, cost: 0 });
});

test('fuelCost ist robust gegen ungültige/negative Werte', () => {
  assert.deepEqual(fuelCost(-100, 6, 1.6), { liters: 0, cost: 0 });
  assert.deepEqual(fuelCost(500, 'x', 1.6), { liters: 0, cost: 0 });
  assert.deepEqual(fuelCost(500, 6, null), { liters: 30, cost: 0 });
});

test('analyze liefert Treibstoffkosten inkl. beruflich/privat-Aufteilung', () => {
  const raw = [
    { date: '2026-01-01', odoStart: 0, odoEnd: 800, purpose: 'business' },
    { date: '2026-01-02', odoStart: 800, odoEnd: 1000, purpose: 'private' },
  ];
  const res = analyze(raw, { consumption: 5, pricePerLiter: 1.5, fuelType: 'diesel' });
  assert.equal(res.fuel.total.cost, round2((1000 / 100) * 5 * 1.5)); // 75
  assert.equal(res.fuel.business.cost, round2((800 / 100) * 5 * 1.5)); // 60
  assert.equal(res.fuel.private.cost, round2((200 / 100) * 5 * 1.5)); // 15
});

test('analyze: ohne Verbrauch/Preis bleibt fuel null', () => {
  const res = analyze([{ date: '2026-01-01', odoStart: 0, odoEnd: 100, purpose: 'business' }]);
  assert.equal(res.fuel, null);
});

test('round2 avoids floating point noise', () => {
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(1.005), 1.01);
});
