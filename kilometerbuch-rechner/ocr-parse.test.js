// Unit tests für die OCR-Text-Heuristik. Run: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractDates, extractOdometers, extractReceiptFields } from './ocr-parse.js';

test('extractDates erkennt ISO und deutsches Format', () => {
  assert.deepEqual(extractDates('Rechnung vom 03.02.2026'), ['2026-02-03']);
  assert.deepEqual(extractDates('Datum 2026-02-03'), ['2026-02-03']);
  assert.deepEqual(extractDates('am 3.2.26'), ['2026-02-03']);
});

test('extractDates verwirft unmögliche Daten', () => {
  assert.deepEqual(extractDates('32.13.2026'), []);
  assert.deepEqual(extractDates('Betrag 12/99/9999'), []);
});

test('extractOdometers bevorzugt Zahlen neben "km"', () => {
  const c = extractOdometers('Kilometerstand: 152.300 km\nBetrag 59,80');
  assert.equal(c[0].value, 152300);
});

test('extractOdometers sortiert Preise und Jahreszahlen aus', () => {
  const c = extractOdometers('Rechnung 2026\nSumme 89,90 EUR\nStand 47110 km');
  assert.equal(c[0].value, 47110);
  assert.ok(!c.some((x) => x.value === 2026)); // Jahr raus
  assert.ok(!c.some((x) => x.value === 89)); // Preis-Vorkommastelle raus
});

test('extractOdometers ignoriert zu kleine/zu große Zahlen', () => {
  const c = extractOdometers('Pos 5 Menge 12 km-Stand 123456 km Gesamt 9999999999');
  assert.equal(c[0].value, 123456);
});

test('extractReceiptFields liefert beste Einzelvorschläge', () => {
  const text = 'AUTOHAUS MEIER\nServicerechnung\nDatum: 08.01.2026\nKilometerstand 15.200 km\nBetrag: 312,40 EUR';
  const f = extractReceiptFields(text);
  assert.equal(f.date, '2026-01-08');
  assert.equal(f.odo, 15200);
});

test('extractReceiptFields robust bei leerem/kaputtem Input', () => {
  const f = extractReceiptFields('');
  assert.equal(f.date, null);
  assert.equal(f.odo, null);
  assert.deepEqual(extractReceiptFields(null).odoCandidates, []);
});
