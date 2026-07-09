// Kilometerbuch PWA — App-Logik.
// Belege (mit Foto) liegen in IndexedDB, Fahrzeug/Aufteilungen in localStorage.
// Reine Rechenlogik kommt aus ./lib/ (identisch mit den getesteten Modulen im Projektwurzel).

import { sachbezug, fuelCost, FUEL_TYPES } from './lib/plausibility.js';
import { reconstruct, ANCHOR_KINDS } from './lib/reconstruct.js';
import { extractReceiptFields } from './lib/ocr-parse.js';

// ---------- Persistenz: IndexedDB für Belege (inkl. Foto-Blob) ----------
const DB_NAME = 'kmbuch';
const STORE = 'anchors';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
const reqP = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
async function objStore(mode) { return (await openDB()).transaction(STORE, mode).objectStore(STORE); }
const dbAll = async () => reqP((await objStore('readonly')).getAll());
const dbPut = async (rec) => reqP((await objStore('readwrite')).put(rec));
const dbDel = async (id) => reqP((await objStore('readwrite')).delete(id));

// ---------- Persistenz: localStorage für Fahrzeug & Segment-Aufteilungen ----------
const lsGet = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const lsSet = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const vehicle = lsGet('kmbuch.vehicle', {
  listPrice: 42000, co2: 130, co2Threshold: 126,
  fuelType: 'diesel', consumption: 6.5, pricePerLiter: FUEL_TYPES.diesel.pricePerLiter,
});
let splits = lsGet('kmbuch.splits', {}); // key "fromDate|toDate" → { business, private }

// ---------- Zustand ----------
let anchors = []; // rohe Datensätze aus IDB
let objectUrls = []; // Foto-URLs zum Aufräumen

const todayISO = () => new Date().toISOString().slice(0, 10);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.round(performance.now()));
const nfInt = (n) => Number(n).toLocaleString('de-AT');
const eur = (n) => Number(n).toLocaleString('de-AT', { style: 'currency', currency: 'EUR' });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function loadAnchors() {
  anchors = (await dbAll()).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// Rohdaten → Form, die reconstruct() erwartet.
const asRawAnchors = () => anchors.map((a) => ({
  date: a.date, odo: a.odo === '' ? undefined : a.odo, location: a.location, kind: a.kind, note: a.note, photoId: a.id,
}));

// ---------- Tabs ----------
const sections = {
  belege: document.getElementById('tab-belege'),
  rekon: document.getElementById('tab-rekon'),
  buch: document.getElementById('tab-buch'),
};
document.querySelectorAll('.tabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
    const tab = btn.dataset.tab;
    Object.entries(sections).forEach(([k, el]) => { el.hidden = k !== tab; });
    if (tab === 'rekon') renderRekon();
    if (tab === 'buch') renderBuch();
  });
});

// ---------- Belege-Tab ----------
const belegList = document.getElementById('belegList');
const fileInput = document.getElementById('fileInput');
document.getElementById('addPhoto').addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', async () => {
  const file = fileInput.files && fileInput.files[0];
  fileInput.value = '';
  if (!file) return;
  const rec = { id: uid(), date: todayISO(), odo: '', location: '', kind: 'service', note: '', photo: file, createdAt: Date.now() };
  await dbPut(rec);
  await loadAnchors();
  renderBelege();
  runOCR(rec.id); // gleich versuchen auszulesen
});

function belegFields(id) {
  const card = belegList.querySelector(`[data-id="${id}"]`);
  return {
    date: card.querySelector('.f-date').value,
    odo: card.querySelector('.f-odo').value,
    location: card.querySelector('.f-location').value,
    kind: card.querySelector('.f-kind').value,
    note: card.querySelector('.f-note').value,
  };
}

async function saveBeleg(id) {
  const rec = anchors.find((a) => a.id === id);
  if (!rec) return;
  Object.assign(rec, belegFields(id));
  await dbPut(rec);
}

function renderBelege() {
  objectUrls.forEach(URL.revokeObjectURL);
  objectUrls = [];

  if (anchors.length === 0) {
    belegList.innerHTML = '<div class="empty">Noch keine Belege. Tippe oben auf „Beleg fotografieren".</div>';
    return;
  }

  const kindOpts = (sel) => Object.entries(ANCHOR_KINDS)
    .map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');

  belegList.innerHTML = anchors.map((a) => {
    let thumb = '<div class="thumb">kein<br>Foto</div>';
    if (a.photo) { const url = URL.createObjectURL(a.photo); objectUrls.push(url); thumb = `<img class="thumb" src="${url}" alt="Beleg" />`; }
    return `
      <div class="panel beleg" data-id="${a.id}">
        <div>${thumb}<div class="ocrstatus" id="ocr-${a.id}"></div></div>
        <div>
          <div class="field"><label>Art</label><select class="f-kind">${kindOpts(a.kind)}</select></div>
          <div class="grid2">
            <div class="field"><label>Datum</label><input type="date" class="f-date" value="${esc(a.date)}"></div>
            <div class="field"><label>km-Stand</label><input type="number" inputmode="numeric" class="f-odo" placeholder="z. B. 15200" value="${esc(a.odo)}"></div>
          </div>
          <div class="field"><label>Ort (z. B. Tankstelle)</label><input class="f-location" value="${esc(a.location)}"></div>
          <div class="field"><label>Notiz</label><input class="f-note" value="${esc(a.note)}"></div>
          <div class="row">
            <button class="btn small" data-ocr="${a.id}">🔍 Auslesen (OCR)</button>
            <button class="btn small danger" data-del="${a.id}">Löschen</button>
          </div>
        </div>
      </div>`;
  }).join('');

  belegList.querySelectorAll('[data-id]').forEach((card) => {
    const id = card.dataset.id;
    card.querySelectorAll('input, select').forEach((el) => el.addEventListener('change', () => saveBeleg(id)));
    card.querySelector('[data-del]').addEventListener('click', async () => {
      if (!confirm('Diesen Beleg löschen?')) return;
      await dbDel(id); await loadAnchors(); renderBelege();
    });
    card.querySelector('[data-ocr]').addEventListener('click', () => runOCR(id));
  });
}

// ---------- OCR (Tesseract.js, lazy vom CDN, dann vom Service Worker gecacht) ----------
let _tesseract;
function loadTesseract() {
  if (!_tesseract) _tesseract = import('https://cdn.jsdelivr.net/npm/tesseract.js@5/+esm').then((m) => m.default ?? m);
  return _tesseract;
}

async function runOCR(id) {
  const rec = anchors.find((a) => a.id === id);
  const statusEl = document.getElementById(`ocr-${id}`);
  if (!rec || !rec.photo || !statusEl) return;
  const setStatus = (t) => { statusEl.textContent = t; };
  setStatus('OCR wird geladen …');
  try {
    const T = await loadTesseract();
    const worker = await T.createWorker('deu+eng', 1, {
      logger: (m) => { if (m.status === 'recognizing text') setStatus(`Erkenne … ${Math.round((m.progress || 0) * 100)}%`); },
    });
    let text = '';
    try { text = (await worker.recognize(rec.photo)).data.text || ''; }
    finally { await worker.terminate(); }

    const fields = extractReceiptFields(text);
    const card = belegList.querySelector(`[data-id="${id}"]`);
    let filled = [];
    if (fields.date && card) { card.querySelector('.f-date').value = fields.date; filled.push('Datum'); }
    if (fields.odo != null && card) { card.querySelector('.f-odo').value = String(fields.odo); filled.push('km-Stand'); }
    await saveBeleg(id);
    setStatus(filled.length ? `Erkannt: ${filled.join(' + ')} — bitte prüfen.` : 'Nichts Eindeutiges erkannt — bitte manuell eintragen.');
  } catch (e) {
    setStatus('OCR nicht verfügbar (offline?). Bitte manuell eintragen.');
  }
}

// ---------- Rekonstruktion-Tab ----------
function methodBadge(method) {
  const label = { exact: 'Beleg', interpolated: 'geschätzt', extrapolated: 'hochgerechnet', unknown: '—' }[method] || method;
  return `<span class="badge ${method}">${label}</span>`;
}

function renderRekon() {
  const res = reconstruct(asRawAnchors());
  const el = sections.rekon;

  if (res.parseErrors.length) {
    el.innerHTML = `<div class="panel"><h2>Eingabe prüfen</h2><ul class="issues">${
      res.parseErrors.map((e) => `<li class="issue error"><span class="tag">Eingabe</span><span>${esc(e)}</span></li>`).join('')
    }</ul></div>`;
    return;
  }
  if (anchors.length === 0) { el.innerHTML = '<div class="empty">Erst Belege im Tab „Belege" erfassen.</div>'; return; }

  const rank = { error: 0, warn: 1, info: 2 };
  const issues = res.issues.slice().sort((a, b) => rank[a.severity] - rank[b.severity])
    .map((i) => `<li class="issue ${i.severity}"><span class="tag">${i.severity}</span><span>${esc(i.message)}</span></li>`).join('');

  const segs = res.segments.length ? res.segments.map((s) => `
    <div class="segment">
      <div class="head"><span>${s.fromDate} → ${s.toDate}</span><span>${nfInt(s.km)} km</span></div>
      <div class="kv"><span>Zeitraum</span><span class="v">${s.days} Tage</span></div>
      <div class="kv"><span>Schnitt</span><span class="v">${s.kmPerDay == null ? '—' : nfInt(s.kmPerDay) + ' km/Tag'}</span></div>
      <div class="kv"><span>km-Stand</span><span class="v">${nfInt(s.fromOdo)} → ${nfInt(s.toOdo)}</span></div>
    </div>`).join('') : '<div class="empty">Für Segmente werden mindestens zwei Belege mit km-Stand gebraucht.</div>';

  const located = res.anchors.map((a) => `
    <div class="segment">
      <div class="head"><span>${a.date} · ${ANCHOR_KINDS[a.kind] || a.kind}</span>${methodBadge(a.odoMethod)}</div>
      ${a.location ? `<div class="kv"><span>Ort</span><span class="v">${esc(a.location)}</span></div>` : ''}
      <div class="kv"><span>km-Stand</span><span class="v">${a.estimatedOdo == null ? '—' : '~ ' + nfInt(a.estimatedOdo) + ' km'}</span></div>
      ${a.note ? `<div class="kv"><span>Notiz</span><span class="v">${esc(a.note)}</span></div>` : ''}
    </div>`).join('');

  el.innerHTML = `
    <div class="panel">
      <h2>Überblick</h2>
      <div class="cards">
        <div class="card"><div class="k">Belege</div><div class="v">${anchors.length}</div></div>
        <div class="card"><div class="k">Gesamt-km (Anker)</div><div class="v">${nfInt(res.totalKm)}</div></div>
        <div class="card"><div class="k">Zeitraum</div><div class="v">${res.spanDays} <span style="font-size:13px">Tage</span></div></div>
        <div class="card"><div class="k">Ø km/Tag</div><div class="v">${res.avgKmPerDay == null ? '—' : nfInt(res.avgKmPerDay)}</div></div>
      </div>
    </div>
    <div class="panel"><h2>Segmente zwischen km-Ankern</h2>${segs}</div>
    <div class="panel"><h2>Belege mit (geschätztem) km-Stand</h2>${located}
      <p class="note">„geschätzt" = linear zwischen zwei km-Ankern interpoliert; „hochgerechnet" = über den Schnitt außerhalb der Anker extrapoliert. So siehst du, wann du wo mit welchem km-Stand gewesen sein kannst.</p>
    </div>
    ${issues ? `<div class="panel"><h2>Plausibilität</h2><ul class="issues">${issues}</ul></div>` : ''}`;
}

// ---------- Fahrtenbuch-Tab (Segment-km auf beruflich/privat aufteilen → Sachbezug) ----------
const splitKey = (s) => `${s.fromDate}|${s.toDate}`;

function renderBuch() {
  const res = reconstruct(asRawAnchors());
  const el = sections.buch;

  const fuelOpts = Object.entries(FUEL_TYPES)
    .map(([k, v]) => `<option value="${k}" ${k === vehicle.fuelType ? 'selected' : ''}>${v.label}</option>`).join('');
  const vehiclePanel = `
    <div class="panel">
      <h2>Fahrzeug (für Sachbezug)</h2>
      <div class="grid3">
        <div class="field"><label>Bruttolistenpreis €</label><input type="number" inputmode="numeric" id="v-price" value="${vehicle.listPrice}"></div>
        <div class="field"><label>CO₂ g/km</label><input type="number" inputmode="numeric" id="v-co2" value="${vehicle.co2}"></div>
        <div class="field"><label>CO₂-Grenzwert</label><input type="number" inputmode="numeric" id="v-thr" value="${vehicle.co2Threshold}"></div>
      </div>
    </div>
    <div class="panel">
      <h2>Treibstoff (für Kostenrechnung)</h2>
      <div class="grid3">
        <div class="field"><label>Kraftstoff</label><select id="v-fuel">${fuelOpts}</select></div>
        <div class="field"><label>Ø Verbrauch l/100km</label><input type="number" inputmode="decimal" step="0.1" id="v-cons" value="${vehicle.consumption}"></div>
        <div class="field"><label>Preis €/Liter</label><input type="number" inputmode="decimal" step="0.01" id="v-lprice" value="${vehicle.pricePerLiter}"></div>
      </div>
    </div>`;

  if (!res.segments.length) {
    el.innerHTML = vehiclePanel + '<div class="empty">Mindestens zwei Belege mit km-Stand nötig, um Segmente aufzuteilen.</div>';
    bindVehicle();
    return;
  }

  const segRows = res.segments.map((s) => {
    const k = splitKey(s);
    const sp = splits[k] || {};
    return `
    <div class="segment" data-seg="${k}" data-total="${s.km}">
      <div class="head"><span>${s.fromDate} → ${s.toDate}</span><span>${nfInt(s.km)} km</span></div>
      <div class="grid2">
        <div class="field"><label>beruflich (km)</label><input type="number" inputmode="numeric" class="s-biz" value="${sp.business ?? ''}"></div>
        <div class="field"><label>privat + Arbeitsweg (km)</label><input type="number" inputmode="numeric" class="s-priv" value="${sp.private ?? ''}"></div>
      </div>
      <div class="kv"><span>Rest zu verteilen</span><span class="v s-rest">—</span></div>
    </div>`;
  }).join('');

  el.innerHTML = vehiclePanel
    + `<div class="panel"><h2>Aufteilung je Segment</h2>${segRows}
        <p class="note">Teile die Gesamt-km jedes Segments auf berufliche und private Fahrten auf (privat inkl. Arbeitsweg). Der „Rest" zeigt, ob die Summe zum belegten km-Stand passt.</p>
       </div>`
    + '<div class="panel"><h2>Ergebnis &amp; Sachbezug</h2><div id="buch-result"></div></div>';

  bindVehicle();
  el.querySelectorAll('[data-seg]').forEach((seg) => {
    seg.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => { saveSplit(seg); recomputeBuch(res); }));
  });
  recomputeBuch(res);
}

function bindVehicle() {
  const recompute = () => { lsSet('kmbuch.vehicle', vehicle); const r = reconstruct(asRawAnchors()); if (r.segments.length) recomputeBuch(r); };
  const bindNum = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => { vehicle[key] = Number(el.value); recompute(); });
  };
  bindNum('v-price', 'listPrice'); bindNum('v-co2', 'co2'); bindNum('v-thr', 'co2Threshold');
  bindNum('v-cons', 'consumption'); bindNum('v-lprice', 'pricePerLiter');

  const fuelSel = document.getElementById('v-fuel');
  if (fuelSel) fuelSel.addEventListener('change', () => {
    vehicle.fuelType = fuelSel.value;
    // Beim Wechsel den Richtpreis vorschlagen (bleibt editierbar).
    const def = FUEL_TYPES[fuelSel.value]?.pricePerLiter;
    if (def != null) { vehicle.pricePerLiter = def; const lp = document.getElementById('v-lprice'); if (lp) lp.value = String(def); }
    recompute();
  });
}

function saveSplit(segEl) {
  const k = segEl.dataset.seg;
  const business = Number(segEl.querySelector('.s-biz').value) || 0;
  const priv = Number(segEl.querySelector('.s-priv').value) || 0;
  splits[k] = { business, private: priv };
  lsSet('kmbuch.splits', splits);
}

function recomputeBuch(res) {
  let biz = 0, priv = 0;
  res.segments.forEach((s) => {
    const segEl = document.querySelector(`[data-seg="${CSS.escape(splitKey(s))}"]`);
    const sp = splits[splitKey(s)] || { business: 0, private: 0 };
    biz += sp.business || 0; priv += sp.private || 0;
    if (segEl) {
      const rest = s.km - (sp.business || 0) - (sp.private || 0);
      const restEl = segEl.querySelector('.s-rest');
      restEl.textContent = `${nfInt(rest)} km`;
      restEl.style.color = rest === 0 ? 'var(--ok)' : (Math.abs(rest) <= 5 ? 'var(--warn)' : 'var(--error)');
    }
  });

  const totalPrivate = priv;
  const projectedYear = res.spanDays > 0 ? (totalPrivate / res.spanDays) * 365 : totalPrivate;
  const sb = vehicle.listPrice > 0
    ? sachbezug(vehicle.listPrice, Number(vehicle.co2) || 0, projectedYear, { co2Threshold: Number(vehicle.co2Threshold) || 126 })
    : null;
  const totalAllocated = biz + priv;
  const sharePct = totalAllocated > 0 ? Math.round((priv / totalAllocated) * 100) : 0;
  const tierLabel = { electric: 'Elektro (0 %)', low: '1,5 %-Stufe', high: '2 %-Stufe' };

  // Treibstoffkosten aus Verbrauch × Preis.
  const cons = Number(vehicle.consumption), lprice = Number(vehicle.pricePerLiter);
  const hasFuel = cons > 0 && lprice > 0;
  const fTotal = fuelCost(totalAllocated, cons, lprice);
  const fBiz = fuelCost(biz, cons, lprice);
  const fPriv = fuelCost(priv, cons, lprice);

  document.getElementById('buch-result').innerHTML = `
    <div class="cards" style="margin-bottom:12px">
      <div class="card"><div class="k">beruflich</div><div class="v">${nfInt(biz)} km</div></div>
      <div class="card"><div class="k">privat + Arbeitsweg</div><div class="v">${nfInt(priv)} km <span style="font-size:13px;color:var(--muted)">${sharePct}%</span></div></div>
    </div>
    ${hasFuel ? `
      <div class="sb-line"><span>Treibstoff gesamt</span><span class="val">${nfInt(Math.round(fTotal.liters))} l · ${eur(fTotal.cost)}</span></div>
      <div class="sb-line"><span>davon beruflich</span><span class="val">${eur(fBiz.cost)}</span></div>
      <div class="sb-line"><span>davon privat + Arbeitsweg</span><span class="val">${eur(fPriv.cost)}</span></div>
      <p class="note">${FUEL_TYPES[vehicle.fuelType]?.label || 'Treibstoff'} · ${cons} l/100 km · ${eur(lprice)}/l. Der berufliche Anteil ist typischerweise als Betriebsausgabe/Werbungskosten relevant.</p>
    ` : ''}
    ${sb ? `
      <div class="sb-line"><span>Stufe</span><span class="val">${tierLabel[sb.tier]}</span></div>
      <div class="sb-line"><span>Voller Sachbezug</span><span class="val">${eur(sb.fullMonthly)} / Monat</span></div>
      <div class="sb-line"><span>Halber Sachbezug (≤ ${nfInt(sb.halfTierMaxPrivateKmPerYear)} km/Jahr)</span><span class="val">${sb.halfEligible ? 'anwendbar' : 'nicht anwendbar'}</span></div>
      <div class="sb-line"><span><strong>Sachbezug effektiv</strong></span><span class="val">${eur(sb.monthly)} / Monat · ${eur(sb.yearly)} / Jahr</span></div>
      <p class="note">Hochgerechneter Privatanteil: ${nfInt(Math.round(projectedYear))} km/Jahr (aus ${res.spanDays} Tagen belegtem Zeitraum). Richtwerte laut Sachbezugswerteverordnung — im Zweifel Steuerberatung.</p>
    ` : '<p class="note">Bruttolistenpreis eingeben, um den Sachbezug zu berechnen.</p>'}`;
}

// ---------- Start ----------
(async function init() {
  await loadAnchors();
  renderBelege();
})();
