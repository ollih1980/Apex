'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SLOW = 0.3;                                   // Zeitlupe der Animation
const OPTIONAL = ['wmeas', 'vmeas', 'calw', 'cald'];  // Felder, die leer bleiben dürfen
const TABLE_D = [10, 15, 18, 20, 25, 30, 35, 40, 50, 60, 70];
const FLETCH = { vane2: [3, 50, 12, 7], vane15: [3, 38, 9, 5], feder4: [3, 100, 14, 5.5], feder5: [3, 125, 15, 7] };

// Feld: [id, Label, Standard, min, max, Schritt, Hinweis, nurInfo]
const STEPS = [
  { name: 'Bogen', intro: 'Aus Zuggewicht, Auszug und Standhöhe berechnet die App die im Bogen gespeicherte Energie und daraus die Abschussgeschwindigkeit.', fields: [
    ['w28', 'Zuggewicht bei 28″ (lbs)', 38, 10, 100, 0.5, 'Angabe auf dem Wurfarm. Größter Einfluss auf die Geschwindigkeit.'],
    ['wmeas', 'Gemessenes Zuggewicht bei deinem Auszug (lbs, optional)', '', 10, 150, 0.1, 'Mit der Waage bei deiner Auszugslänge gemessen, z. B. 43,8. Leer = wird aus dem Wert bei 28″ und der Auszugslänge berechnet.'],
    ['dl', 'Auszugslänge AMO (″)', 28, 20, 36, 0.25, 'Nockkehle bis Griffdrehpunkt + 1¾″. Bestimmt Zuggewicht (+2 lbs je Zoll) und Beschleunigungsweg.'],
    ['bh', 'Standhöhe (cm)', 21, 15, 30, 0.1, 'Griffdrehpunkt bis Sehne. Weniger Standhöhe = längerer Weg = mehr Energie.'],
    ['fs', 'Kurvenfaktor Kraft-Weg-Kurve', 0.58, 0.4, 0.75, 0.01, 'Anteil von Zuggewicht × Weg, der als Energie gespeichert wird. Linear 0,50; Recurve 0,55–0,62. Schätzwert.'],
    ['ms', 'Sehnenmasse (gr)', 140, 50, 400, 5, 'Ein Drittel wird mitbeschleunigt. Typisch 100–190 gr.'],
    ['ml', 'Ersatzmasse Wurfarme (gr)', 45, 0, 230, 5, 'Mitbeschleunigte Masse der Wurfarmspitzen. Schätzwert, typisch 30–80 gr.'],
    ['eta', 'Wirkungsgrad (0–1)', 0.92, 0.6, 1, 0.01, 'Verluste durch Reibung, Dämpfung und Schwingung. Schätzwert; wird durch eine Messung in Schritt 2 ersetzt.'],
    ['tiller', 'Tiller (mm)', 4, -10, 20, 0.5, 'Wichtig für Abstimmung und Pfeilflug, ändert die berechnete Flugbahn aber nicht.', 1]
  ] },
  { name: 'Pfeil', intro: 'Masse, Querschnitt und Befiederung bestimmen Geschwindigkeit, Luftwiderstand und damit die Flugbahn.', fields: [
    ['len', 'Pfeillänge (″)', 29, 20, 34, 0.25, 'Nockkehle bis Schaftende. Beeinflusst Masse und die Geometrie beim Abgriff.'],
    ['gpi', 'Schaftgewicht (gr/″)', 8, 3, 20, 0.1, 'GPI laut Hersteller.'],
    ['point', 'Spitze (gr)', 100, 40, 300, 5, 'Schwerere Spitze = mehr FOC, aber langsamer und stärker fallend.'],
    ['insert', 'Insert / Pin (gr)', 15, 0, 60, 1, ''],
    ['nock', 'Nocke (gr)', 5, 0, 20, 0.5, ''],
    ['wrap', 'Wrap / Lack (gr)', 0, 0, 20, 0.5, ''],
    ['dia', 'Schaftdurchmesser außen (mm)', 6.2, 3, 12, 0.05, 'Stirnfläche und Oberfläche bestimmen den Luftwiderstand.'],
    ['@fletch', 'Befiederung (Vorlage)'],
    ['fn', 'Anzahl Federn/Vanes', 3, 0, 5, 1, ''],
    ['fl', 'Länge (mm)', 50, 20, 150, 1, ''],
    ['fh', 'Höhe (mm)', 12, 5, 25, 0.5, ''],
    ['fm', 'Gewicht je Feder/Vane (gr)', 7, 2, 25, 0.5, ''],
    ['dragcal', 'Luftwiderstandsfaktor', 1, 0.5, 2, 0.05, '1,0 = Modellschätzung. Anpassen, bis die Trefferhöhe bei 50–70 m zur Realität passt.'],
    ['vmeas', 'Gemessene Geschwindigkeit (m/s, optional)', '', 0, 120, 0.1, 'Chrony-Messung mit genau diesem Pfeil. Ersetzt die Berechnung und kalibriert den Wirkungsgrad.'],
    ['spine', 'Spine', 600, 100, 2000, 10, 'Beeinflusst Abstimmung und Streuung, nicht die berechnete Flugbahn.', 1]
  ] },
  { name: 'Schütze & Umgebung', intro: 'Die Geometrie zwischen Auge und Pfeil entscheidet, wie weit du bei einer Entfernung unter oder über das Ziel hältst bzw. wie weit du abgreifen musst.', fields: [
    ['hgt', 'Körpergröße (cm)', 175, 140, 210, 1, 'Daraus schätzt die App Augenhöhe und Abstand Auge–Pfeil (Augenhöhe ≈ 93,6 % der Größe).'],
    ['th', 'Höhe Scheibenmitte (m)', 1.3, 0, 3, 0.01, 'WA-Standard: 1,30 m.'],
    ['temp', 'Temperatur (°C)', 15, -20, 45, 1, 'Luftdichte, kleiner Einfluss.'],
    ['alt', 'Höhe über NN (m)', 100, 0, 3000, 10, ''],
    ['calw', 'Kalibrierung: dein echter Abgriff (mm, optional)', '', 0, 150, 0.5, 'Dein tatsächlicher Abgriff, mit dem du eine bestimmte Entfernung triffst. Die App passt damit den Abstand Auge–Pfeil an.'],
    ['cald', 'Kalibrierung: bei Entfernung (m)', '', 5, 100, 1, 'Entfernung, für die der Abgriff oben gilt, z. B. 18.']
  ] },
  { name: 'Ergebnis' }
];

let step = 0, state = null, tableKey = '', tableRows = [], pointOn = null, lastOpt = '';
let anim = { mode: 'idle', t: 0, t0: 0 };

// ---------- Aufbau ----------
function buildPanels() {
  STEPS.slice(0, 3).forEach((st, i) => {
    const p = el('section', 'panel'); p.id = 'p' + i;
    p.append(el('h2', '', (i + 1) + '. ' + st.name), el('p', 'intro', st.intro));
    const g = el('div', 'grid');
    for (const f of st.fields) {
      const lab = el('label', f[7] ? 'info' : '');
      if (f[0] === '@fletch') {
        const s = el('select'); s.id = 'fletch';
        [['vane2', 'Vane 2″ (Standard)'], ['vane15', 'Vane 1,5″ flach'], ['feder4', 'Feder 4″'], ['feder5', 'Feder 5″'], ['custom', 'Eigene Werte']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.append(o); });
        lab.append(el('span', '', f[1]), s); g.append(lab); continue;
      }
      const inp = el('input'); inp.id = f[0]; inp.type = 'number'; inp.value = f[2]; inp.min = f[3]; inp.max = f[4]; inp.step = f[5];
      lab.append(el('span', '', f[1]), inp);
      if (f[6]) lab.append(el('small', '', f[6]));
      g.append(lab);
    }
    p.append(g); $('panels').append(p);
  });
  $('panels').addEventListener('input', e => {
    if (e.target.id === 'fletch') {
      const v = FLETCH[e.target.value];
      if (v) ['fn', 'fl', 'fh', 'fm'].forEach((id, k) => { $(id).value = v[k]; });
    } else if (['fn', 'fl', 'fh', 'fm'].includes(e.target.id)) $('fletch').value = 'custom';
    update(false);
  });
  const nav = $('nav');
  STEPS.forEach((st, i) => { const b = el('button', '', (i + 1) + ' · ' + st.name); b.type = 'button'; b.onclick = () => go(i); nav.append(b); });
}

function go(i) {
  if (i > step && !read()) return;
  step = i;
  document.querySelectorAll('.panel').forEach((p, k) => p.classList.toggle('on', k === i));
  [...$('nav').children].forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('done', k < i); });
  $('back').style.visibility = i === 0 ? 'hidden' : 'visible';
  $('next').style.visibility = i === 3 ? 'hidden' : 'visible';
  update(false);
}

// ---------- Eingabe ----------
function read() {
  const v = {}; let err = '';
  for (const st of STEPS.slice(0, 3)) for (const f of st.fields) {
    if (f[0][0] === '@') continue;
    const inp = $(f[0]), raw = inp.value.trim();
    const blank = raw === '' && OPTIONAL.includes(f[0]);
    const x = blank ? 0 : parseFloat(raw);
    const bad = !blank && (!Number.isFinite(x) || x < f[3] || x > f[4]);
    inp.classList.toggle('bad', bad);
    if (bad && !err) err = f[1] + ': Wert zwischen ' + f[3] + ' und ' + f[4] + ' eingeben.';
    v[f[0]] = x;
  }
  if (!err) {
    const a = { len: v.len, gpi: v.gpi, point: v.point, insert: v.insert, nock: v.nock, wrap: v.wrap, fn: v.fn, fm: v.fm * Physics.GR, fl: v.fl, fh: v.fh, dia: v.dia, dragcal: v.dragcal };
    const b = { w28: v.w28, wmeas: v.wmeas, dl: v.dl, bh: v.bh, fs: v.fs, ms: v.ms * Physics.GR, ml: v.ml * Physics.GR, eta: v.eta, vmeas: v.vmeas };
    const m = Physics.arrowMass(a), L = Physics.launchSpeed(b, m);
    if (!(L.d > 0)) err = 'Beschleunigungsweg ist ≤ 0: Auszugslänge oder Standhöhe prüfen.';
    else {
      const G = { m, cda: Physics.dragArea(a), rho: Physics.airDensity(v.temp, v.alt), v0: L.v, he: v.hgt / 100 * 0.936, s0: v.hgt / 100 * 0.04, e: v.hgt / 100 * 0.057, Lt: v.len * 0.0254 + 0.02, th: v.th };
      $('msg').textContent = '';
      let cal = false;
      if (v.calw > 0) {
        const s = v.cald > 0 ? Physics.calibrateS0(G, v.cald, v.calw / 1000) : null;
        if (s === null) err = v.cald > 0 ? 'Kalibrierung: ' + v.calw + ' mm bei ' + v.cald + ' m sind mit diesen Daten nicht erreichbar.' : 'Kalibrierung: Bitte noch die Entfernung eintragen, bei der du ' + v.calw + ' mm abgreifst (z. B. 18).'; else { G.s0 = s; cal = true; }
      }
      if (!err) return { cal, v, a, b, m, L, G, foc: Physics.focPct(a), etaEff: 0.5 * (m + b.ms / 3000 + b.ml / 1000) * L.v * L.v / L.E, key: JSON.stringify(v) };
    }
  }
  $('msg').textContent = err;
  return null;
}

// ---------- Anzeige ----------
function kv(container, rows) {
  container.replaceChildren();
  for (const [k, val] of rows) { const d = el('div', 'kv'); d.append(el('span', '', k), el('b', '', val)); container.append(d); }
}

function renderLive(S) {
  const { L, m, G } = S;
  kv($('live'), [
    ['Zuggewicht bei Auszug', (L.W / 4.44822).toFixed(1) + ' lbs'],
    ['Beschleunigungsweg', (L.d * 100).toFixed(1) + ' cm'],
    ['Gespeicherte Energie', L.E.toFixed(1) + ' J'],
    ['Pfeilmasse', (m * 1000 / Physics.GR).toFixed(0) + ' gr / ' + (m * 1000).toFixed(1) + ' g'],
    ['FOC', S.foc.toFixed(1) + ' %'],
    ['Geschwindigkeit ' + (S.b.vmeas > 0 ? '(gemessen)' : '(berechnet)'), L.v.toFixed(1) + ' m/s / ' + (L.v / 0.3048).toFixed(0) + ' fps'],
    ['Pfeilenergie', L.ke.toFixed(1) + ' J'],
    ['Wirkungsgrad' + (S.b.vmeas > 0 ? ' (kalibriert)' : ''), S.etaEff.toFixed(3)],
    ['Cd·A Pfeil', (G.cda * 1e4).toFixed(2) + ' cm²'],
    ['Auge über Pfeilachse' + (S.cal ? ' (kalibriert)' : ' (geschätzt)'), (G.s0 * 100).toFixed(1) + ' cm']
  ]);
}

const gapText = g => Math.abs(g * 100).toFixed(0) + ' cm ' + (g >= 0 ? 'unter' : 'über') + ' Mitte';

function findPointOn(G) {
  const w = d => { const r = Physics.analyse(G, d); return r ? r.walk : -1; };
  let lo = 5, hi = 100;
  if (w(lo) < 0) return null;
  if (w(hi) >= 0) return hi;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (w(mid) >= 0) lo = mid; else hi = mid; }
  return lo;
}

function renderResult(S, manual) {
  const D = parseFloat($('dist').value);
  if (!(D >= 5 && D <= 100)) { $('msg').textContent = 'Zielentfernung: Wert zwischen 5 und 100 m eingeben.'; return; }
  if (S.key !== tableKey) { tableKey = S.key; tableRows = TABLE_D.map(d => Physics.analyse(S.G, d)); pointOn = findPointOn(S.G); }
  const r = Physics.analyse(S.G, D);
  if (!r) { $('msg').textContent = 'Das Ziel ist mit diesen Werten nicht erreichbar.'; return; }
  const optKey = S.key + '|' + D;
  if (!manual && optKey !== lastOpt) {
    lastOpt = optKey;
    if (r.walk >= 0) { $('grip').value = (r.walk * 1000).toFixed(1); $('gapAim').value = 0; }
    else { $('grip').value = 0; $('gapAim').value = (r.gap * 100).toFixed(0); }
  }
  const walk = (parseFloat($('grip').value) || 0) / 1000, gapM = (parseFloat($('gapAim').value) || 0) / 100;
  const sh = Physics.shot(S.G, D, walk, gapM);
  const faceD = parseFloat($('face').value);
  const dev = sh.hit ? (sh.hit.y - S.G.th) * 100 : null;
  state = { S, D, sh, faceD, dev };
  anim = { mode: 'idle', t: 0, t0: 0 };

  const hero = $('hero'); hero.replaceChildren();
  const card = (t, big, small) => { const d = el('div'); d.append(el('em', '', t), el('strong', '', big), el('small', '', small)); hero.append(d); };
  card('Abgriff (Stringwalking)', r.walk >= 0 ? (r.walk * 1000).toFixed(0) + ' mm' : 'Gap nötig', r.walk >= 0 ? 'unter der Ausgangsposition, Spitze auf Mitte' : 'Entfernung liegt über dem Point-on');
  card('Gap (Finger am Nock)', gapText(r.gap), 'Aufpunkt relativ zur Zielmitte');
  card('Abschusswinkel', r.alpha.toFixed(2) + ' °', 'Pfeilachse gegen Horizontale');
  card('Point-on', pointOn ? '≈ ' + pointOn.toFixed(0) + ' m' : '< 5 m', 'Darüber ist Gap statt Abgriff nötig');
  card('Flugzeit / Tempo am Ziel', r.t.toFixed(2) + ' s · ' + r.vD.toFixed(1) + ' m/s', 'Abschuss mit ' + S.L.v.toFixed(1) + ' m/s');
  card('Trefferabweichung (dein Abgriff)', dev === null ? 'Boden' : Math.abs(dev).toFixed(1) + ' cm ' + (dev >= 0 ? 'hoch' : 'tief'), dev === null ? 'Pfeil landet vor dem Ziel' : 'bei Abgriff ' + (walk * 1000).toFixed(1) + ' mm, Aufpunkt ' + gapText(gapM));

  const tbl = el('table'), head = el('tr');
  ['Entfernung', 'Winkel', 'Abgriff', 'Gap', 'Flugzeit', 'Tempo'].forEach(t => head.append(el('th', '', t)));
  tbl.append(head);
  for (const row of tableRows) {
    if (!row) continue;
    const tr = el('tr', row.D === D ? 'sel' : '');
    [row.D + ' m', row.alpha.toFixed(2) + ' °', row.walk >= 0 ? (row.walk * 1000).toFixed(0) + ' mm' : '–', gapText(row.gap), row.t.toFixed(2) + ' s', row.vD.toFixed(1) + ' m/s'].forEach(t => tr.append(el('td', '', t)));
    tbl.append(tr);
  }
  $('table').replaceChildren(tbl);
  drawScene(); drawFace();
}

function update(manual) {
  const S = read();
  if (!S) return;
  renderLive(S);
  if (step === 3) renderResult(S, manual);
}

// ---------- Zeichnen ----------
const ringColor = v => v <= 2 ? '#f4f4f4' : v <= 4 ? '#222' : v <= 6 ? '#2a8be0' : v <= 8 ? '#e03a3a' : '#f5c623';

function drawFace() {
  if (!state) return;
  const cv = $('faceCv'), ctx = cv.getContext('2d'), size = 190, c = size / 2, R = state.faceD / 2, k = (c - 8) / R;
  ctx.clearRect(0, 0, size, size);
  for (let v = 1; v <= 10; v++) {
    ctx.fillStyle = ringColor(v); ctx.strokeStyle = 'rgba(120,120,120,.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(c, c, (11 - v) * R / 10 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const dev = state.dev;
  let txt = 'Pfeil landet vor dem Ziel';
  if (dev !== null) {
    const v = 10 - Math.floor(Math.abs(dev) / (R / 10));
    const dy = Math.max(-R * 1.05, Math.min(R * 1.05, dev));
    ctx.fillStyle = '#00e0a0'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c, c - dy * k, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    txt = (v >= 1 ? 'Ring ' + v : 'Fehlschuss') + ' · ' + Math.abs(dev).toFixed(1) + ' cm ' + (dev >= 0 ? 'hoch' : 'tief');
  }
  $('faceTxt').textContent = txt;
}

function tickAnim(now) {
  if (anim.mode !== 'run') return;
  const end = state.sh.path[state.sh.path.length - 1].t;
  anim.t = (now - anim.t0) / 1000 * SLOW;
  if (anim.t >= end) { anim.t = end; anim.mode = 'done'; }
  drawScene();
  if (anim.mode === 'run') requestAnimationFrame(tickAnim);
}

// ---------- Setups (localStorage) ----------
const SETUP_KEY = 'blankbogen.setups.v2';
const fieldIds = () => STEPS.slice(0, 3).flatMap(st => st.fields.map(f => f[0]).filter(id => id[0] !== '@'));

function loadSetups() {
  try {
    const list = JSON.parse(localStorage.getItem(SETUP_KEY));
    return Array.isArray(list) ? list.filter(s => s && typeof s.name === 'string' && s.values && typeof s.values === 'object') : [];
  } catch (e) { return []; }
}

function saveSetups(list) {
  try { localStorage.setItem(SETUP_KEY, JSON.stringify(list)); return true; }
  catch (e) { $('setupMsg').textContent = 'Speichern im Browser nicht möglich.'; return false; }
}

function refreshSetups(selected) {
  const sel = $('setupList'); sel.replaceChildren();
  const list = loadSetups();
  if (!list.length) { const o = el('option', '', '– keine gespeichert –'); o.value = ''; sel.append(o); return; }
  list.forEach(s => { const o = el('option', '', s.name); o.value = s.name; sel.append(o); });
  if (selected) sel.value = selected;
}

function saveSetup() {
  const name = $('setupName').value.trim();
  if (!name) { $('setupMsg').textContent = 'Bitte einen Namen eingeben.'; return; }
  const values = {};
  fieldIds().forEach(id => { values[id] = $(id).value; });
  values.fletch = $('fletch').value;
  const list = loadSetups(), i = list.findIndex(s => s.name === name);
  if (i >= 0) list[i] = { name, values }; else list.push({ name, values });
  if (!saveSetups(list)) return;
  refreshSetups(name);
  $('setupMsg').textContent = '„' + name + '“ gespeichert.';
}

function loadSetup() {
  const s = loadSetups().find(x => x.name === $('setupList').value);
  if (!s) { $('setupMsg').textContent = 'Kein Setup ausgewählt.'; return; }
  fieldIds().forEach(id => { if (id in s.values) $(id).value = String(s.values[id]); });
  if (['vane2', 'vane15', 'feder4', 'feder5', 'custom'].includes(s.values.fletch)) $('fletch').value = s.values.fletch;
  $('setupName').value = s.name;
  $('setupMsg').textContent = '„' + s.name + '“ geladen.';
  update(false);
}

function deleteSetup() {
  const name = $('setupList').value;
  if (!name) { $('setupMsg').textContent = 'Kein Setup ausgewählt.'; return; }
  if (!saveSetups(loadSetups().filter(s => s.name !== name))) return;
  refreshSetups();
  $('setupMsg').textContent = '„' + name + '“ gelöscht.';
}


// Einmalige Übernahme alter Setups (Gramm-Werte, Augenhöhe) in das aktuelle Format
function migrateSetups() {
  const MIG = 'blankbogen.migrated';
  try {
    if (localStorage.getItem(MIG)) return;
    const old = JSON.parse(localStorage.getItem('blankbogen.setups'));
    if (Array.isArray(old)) {
      const list = loadSetups();
      for (const s of old) {
        if (!s || typeof s.name !== 'string' || !s.values || list.some(x => x.name === s.name)) continue;
        const o = s.values, n = { ...o }, f = k => parseFloat(o[k]);
        ['ms', 'ml'].forEach(k => { if (Number.isFinite(f(k))) n[k] = String(Math.round(f(k) / Physics.GR)); });
        if (Number.isFinite(f('fm'))) n.fm = (f('fm') / Physics.GR).toFixed(1);
        if (Number.isFinite(f('he'))) n.hgt = String(Math.round(f('he') / 0.936 * 100));
        if (Number.isFinite(f('wcorr')) && Number.isFinite(f('w28'))) n.w28 = String(f('w28') + f('wcorr'));
        if (f('wmeas') > 0 && Number.isFinite(f('dl'))) n.wmeas = String(+(f('wmeas') + 2 * (f('dl') - 28)).toFixed(1));
        ['he', 's0', 'e', 'wcorr'].forEach(k => { delete n[k]; });
        list.push({ name: s.name, values: n });
      }
      saveSetups(list);
    }
    localStorage.setItem(MIG, '1');
  } catch (e) { /* kein Zugriff auf localStorage */ }
}


// ---------- Start ----------
buildPanels();
migrateSetups(); refreshSetups();
$('setupSave').onclick = saveSetup;
$('setupLoad').onclick = loadSetup;
$('setupDel').onclick = deleteSetup;
$('back').onclick = () => go(step - 1);
$('next').onclick = () => go(step + 1);
['dist', 'face'].forEach(id => $(id).addEventListener('input', () => update(false)));
['grip', 'gapAim'].forEach(id => $(id).addEventListener('input', () => update(true)));
$('opt').onclick = () => { lastOpt = ''; update(false); };
$('fire').onclick = () => { if (!state) return; anim = { mode: 'run', t: 0, t0: performance.now() }; requestAnimationFrame(tickAnim); };
window.addEventListener('resize', () => { drawScene(); drawFace(); });
const startStep = parseInt(location.hash.slice(1), 10);
go(startStep >= 1 && startStep <= 4 ? startStep - 1 : 0);
