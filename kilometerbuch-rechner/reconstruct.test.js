// Unit tests für die Rekonstruktions-Engine. Run: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAnchor,
  sortAnchors,
  segments,
  interpolateOdoAt,
  locate,
  checkAnchors,
  reconstruct,
  daysBetween,
} from './reconstruct.js';

const has = (issues, code) => issues.some((i) => i.code === code);

test('daysBetween zählt ganze Tage', () => {
  assert.equal(daysBetween('2026-01-01', '2026-01-11'), 10);
  assert.equal(daysBetween('2026-01-11', '2026-01-01'), -10);
  assert.equal(daysBetween('2026-01-01', '2026-01-01'), 0);
});

test('parseAnchor: Datum Pflicht, km oder Ort Pflicht', () => {
  assert.equal(parseAnchor({ date: '01.01.2026', odo: 100, kind: 'service' }, 0).anchor, null);
  assert.equal(parseAnchor({ date: '2026-01-01', kind: 'fuel' }, 0).anchor, null); // weder odo noch Ort
  assert.equal(parseAnchor({ date: '2026-01-01', odo: -5, kind: 'service' }, 0).anchor, null);
  const ok = parseAnchor({ date: '2026-01-01', odo: 15200, kind: 'service' }, 0);
  assert.equal(ok.error, null);
  assert.equal(ok.anchor.odo, 15200);
  // Nur Ort (Tankbeleg ohne km) ist gültig.
  assert.equal(parseAnchor({ date: '2026-02-01', location: 'Salzburg', kind: 'fuel' }, 0).error, null);
});

test('sortAnchors sortiert chronologisch ohne das Original zu ändern', () => {
  const input = [
    { date: '2026-03-01', odo: 300, kind: 'service' },
    { date: '2026-01-01', odo: 100, kind: 'service' },
  ];
  const sorted = sortAnchors(input);
  assert.equal(sorted[0].date, '2026-01-01');
  assert.equal(input[0].date, '2026-03-01'); // Original unverändert
});

test('segments berechnet km, Tage und km/Tag', () => {
  const sorted = sortAnchors([
    { date: '2026-01-01', odo: 15000, kind: 'service' },
    { date: '2026-01-11', odo: 16000, kind: 'service' },
  ]);
  const segs = segments(sorted);
  assert.equal(segs.length, 1);
  assert.equal(segs[0].km, 1000);
  assert.equal(segs[0].days, 10);
  assert.equal(segs[0].kmPerDay, 100);
});

test('interpolateOdoAt: exakt, interpoliert, extrapoliert, unbekannt', () => {
  const sorted = sortAnchors([
    { date: '2026-01-01', odo: 10000, kind: 'service' },
    { date: '2026-01-11', odo: 11000, kind: 'service' }, // 100 km/Tag
  ]);
  assert.deepEqual(interpolateOdoAt(sorted, '2026-01-01'), { odo: 10000, method: 'exact' });
  // Tag 5 → 10000 + 500
  assert.deepEqual(interpolateOdoAt(sorted, '2026-01-06'), { odo: 10500, method: 'interpolated' });
  // 2 Tage vor dem ersten Anker → 10000 - 200
  assert.deepEqual(interpolateOdoAt(sorted, '2025-12-30'), { odo: 9800, method: 'extrapolated' });
  // 5 Tage nach dem letzten → 11000 + 500
  assert.deepEqual(interpolateOdoAt(sorted, '2026-01-16'), { odo: 11500, method: 'extrapolated' });
  // Ohne km-Anker → unbekannt
  assert.deepEqual(interpolateOdoAt([{ date: '2026-01-01', location: 'X', kind: 'fuel' }], '2026-01-05'), { odo: null, method: 'unknown' });
});

test('interpolateOdoAt: Extrapolation kann nicht unter 0 fallen', () => {
  const sorted = sortAnchors([
    { date: '2026-01-01', odo: 50, kind: 'service' },
    { date: '2026-01-11', odo: 1050, kind: 'service' }, // 100 km/Tag
  ]);
  const r = interpolateOdoAt(sorted, '2025-01-01'); // weit davor
  assert.equal(r.odo, 0);
  assert.equal(r.method, 'extrapolated');
});

test('locate: Tankbeleg ohne km bekommt geschätzten km-Stand', () => {
  const sorted = sortAnchors([
    { date: '2026-01-01', odo: 10000, kind: 'service' },
    { date: '2026-01-06', location: 'Salzburg', kind: 'fuel' }, // dazwischen, kein km
    { date: '2026-01-11', odo: 11000, kind: 'service' },
  ]);
  const located = locate(sorted);
  const fuel = located.find((a) => a.location === 'Salzburg');
  assert.equal(fuel.estimatedOdo, 10500); // linear interpoliert
  assert.equal(fuel.odoMethod, 'interpolated');
});

test('checkAnchors: sinkender km-Stand ist ein Fehler', () => {
  const sorted = sortAnchors([
    { date: '2026-01-01', odo: 20000, kind: 'service' },
    { date: '2026-02-01', odo: 19000, kind: 'service' },
  ]);
  assert.ok(has(checkAnchors(sorted), 'ODO_DECREASE'));
});

test('checkAnchors: unglaubwürdige km/Tag werden gewarnt', () => {
  const sorted = sortAnchors([
    { date: '2026-01-01', odo: 10000, kind: 'service' },
    { date: '2026-01-02', odo: 10600, kind: 'service' }, // 600 km/Tag > 400
  ]);
  assert.ok(has(checkAnchors(sorted), 'IMPLAUSIBLE_RATE'));
});

test('checkAnchors: große Lücke ohne km-Anker wird gewarnt', () => {
  const sorted = sortAnchors([
    { date: '2026-01-01', odo: 10000, kind: 'service' },
    { date: '2026-09-01', odo: 18000, kind: 'service' }, // > 180 Tage
  ]);
  assert.ok(has(checkAnchors(sorted), 'LARGE_GAP'));
});

test('checkAnchors: kein / nur ein km-Anker → Info', () => {
  assert.ok(has(checkAnchors(sortAnchors([{ date: '2026-01-01', location: 'X', kind: 'fuel' }])), 'NO_ODO_ANCHOR'));
  assert.ok(has(checkAnchors(sortAnchors([{ date: '2026-01-01', odo: 100, kind: 'service' }])), 'ONE_ODO_ANCHOR'));
});

test('reconstruct: end-to-end mit Service- und Tankankern', () => {
  const raw = [
    { date: '2026-01-08', odo: 15200, kind: 'service', note: 'Ölwechsel' },
    { date: '2026-02-03', location: 'Salzburg', kind: 'fuel' },
    { date: '2026-03-15', odo: 18200, kind: 'service' },
  ];
  const res = reconstruct(raw);
  assert.equal(res.ok, true);
  assert.equal(res.totalKm, 3000); // 18200 - 15200
  assert.equal(res.spanDays, daysBetween('2026-01-08', '2026-03-15'));
  assert.equal(res.segments.length, 1); // zwischen den beiden km-Ankern
  const salzburg = res.anchors.find((a) => a.location === 'Salzburg');
  assert.equal(salzburg.odoMethod, 'interpolated');
  assert.ok(salzburg.estimatedOdo > 15200 && salzburg.estimatedOdo < 18200);
});

test('reconstruct: Parse-Fehler setzen ok=false und überspringen die Analyse', () => {
  const res = reconstruct([{ date: 'schlecht', odo: 1, kind: 'service' }]);
  assert.equal(res.ok, false);
  assert.equal(res.parseErrors.length, 1);
  assert.equal(res.segments.length, 0);
});
