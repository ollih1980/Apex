'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SLOW = 0.3;                                   // slow-motion factor of the animation
const OPTIONAL = ['wmeas', 'vmeas', 'calw', 'cald'];  // fields that may stay empty
const TABLE_D = [10, 15, 18, 20, 25, 30, 35, 40, 50, 60, 70];
const FLETCH = { vane2: [3, 50, 12, 7], vane15: [3, 38, 9, 5], feder4: [3, 100, 14, 5.5], feder5: [3, 125, 15, 7] };
const FLETCH_KEYS = [...Object.keys(FLETCH), 'custom'];

// Field: [id, label, default, min, max, step, hint, infoOnly]
const STEPS = [
  { name: 'Bow', intro: 'From draw weight, draw length and brace height the app calculates the energy stored in the bow and from that the launch speed of the arrow.', fields: [
    ['w28', 'Draw weight at 28″ (lbs)', 38, 10, 100, 0.5, 'Printed on the limb. Biggest influence on speed.'],
    ['wmeas', 'Measured draw weight at your draw length (lbs, optional)', '', 10, 150, 0.1, 'Measured with a scale at your own draw length, e.g. 43.8. Empty = calculated from the weight at 28″ and your draw length.'],
    ['dl', 'Draw length AMO (″)', 28, 20, 36, 0.25, 'Nock groove to grip pivot point + 1¾″. Determines draw weight (+2 lbs per inch) and power stroke.'],
    ['bh', 'Brace height (cm)', 21, 15, 30, 0.1, 'Grip pivot point to string. Lower brace height = longer power stroke = more energy.'],
    ['fs', 'Force-draw curve factor', 0.58, 0.4, 0.75, 0.01, 'Share of draw weight × power stroke stored as energy. Linear 0.50; recurve 0.55–0.62. Estimate.'],
    ['ms', 'String mass (gr)', 140, 50, 400, 5, 'One third is accelerated with the arrow. Typically 100–190 gr.'],
    ['ml', 'Limb equivalent mass (gr)', 45, 0, 230, 5, 'Accelerated mass of the limb tips. Estimate, typically 30–80 gr.'],
    ['eta', 'Efficiency (0–1)', 0.92, 0.6, 1, 0.01, 'Losses from friction, damping and vibration. Estimate; replaced by a measurement in step 2.'],
    ['tiller', 'Tiller (mm)', 4, -10, 20, 0.5, 'Important for tuning and arrow flight, but does not change the calculated trajectory.', 1]
  ] },
  { name: 'Arrow', intro: 'Mass, cross-section and fletching determine speed, drag and therefore the trajectory.', fields: [
    ['len', 'Arrow length (″)', 29, 20, 34, 0.25, 'Nock groove to end of shaft. Affects mass and the geometry for the string walk.'],
    ['gpi', 'Shaft weight (gr/″)', 8, 3, 20, 0.1, 'GPI as stated by the manufacturer.'],
    ['point', 'Point (gr)', 100, 40, 300, 5, 'Heavier point = more FOC, but slower and a steeper drop.'],
    ['insert', 'Insert / pin (gr)', 15, 0, 60, 1, ''],
    ['nock', 'Nock (gr)', 5, 0, 20, 0.5, ''],
    ['wrap', 'Wrap / lacquer (gr)', 0, 0, 20, 0.5, ''],
    ['dia', 'Shaft outer diameter (mm)', 6.2, 3, 12, 0.05, 'Frontal area and surface determine the drag.'],
    ['@fletch', 'Fletching (preset)'],
    ['fn', 'Number of feathers/vanes', 3, 0, 5, 1, ''],
    ['fl', 'Length (mm)', 50, 20, 150, 1, ''],
    ['fh', 'Height (mm)', 12, 5, 25, 0.5, ''],
    ['fm', 'Weight per feather/vane (gr)', 7, 2, 25, 0.5, ''],
    ['dragcal', 'Drag factor', 1, 0.5, 2, 0.05, '1.0 = model estimate. Adjust until the hit height at 50–70 m matches reality.'],
    ['vmeas', 'Measured speed (m/s, optional)', '', 0, 120, 0.1, 'Chronograph measurement with exactly this arrow. Replaces the calculation and calibrates the efficiency.'],
    ['spine', 'Spine', 600, 100, 2000, 10, 'Affects tuning and grouping, not the calculated trajectory.', 1]
  ] },
  { name: 'Archer & environment', intro: 'The geometry between eye and arrow decides how far you have to hold above or below the target, or how far you have to walk the string, at a given distance.', fields: [
    ['hgt', 'Body height (cm)', 175, 140, 210, 1, 'From this the app estimates eye height and the eye-to-arrow distance (eye height ≈ 93.6 % of body height).'],
    ['th', 'Target center height (m)', 1.3, 0, 3, 0.01, 'WA standard: 1.30 m.'],
    ['temp', 'Temperature (°C)', 15, -20, 45, 1, 'Air density, small influence.'],
    ['alt', 'Altitude above sea level (m)', 100, 0, 3000, 10, ''],
    ['calw', 'Calibration: your real string walk (mm, optional)', '', 0, 150, 0.5, 'The string walk you actually use to hit a certain distance. The app uses it to adjust the eye-to-arrow distance.'],
    ['cald', 'Calibration: at distance (m)', '', 5, 100, 1, 'Distance for which the string walk above applies, e.g. 18.']
  ] },
  { name: 'Result' }
];

let step = 0, state = null, tableKey = '', tableRows = [], pointOn = null, lastOpt = '';
let anim = { mode: 'idle', t: 0, t0: 0 };

// ---------- Build ----------
function buildPanels() {
  STEPS.slice(0, 3).forEach((st, i) => {
    const p = el('section', 'panel'); p.id = 'p' + i;
    p.append(el('h2', '', (i + 1) + '. ' + st.name), el('p', 'intro', st.intro));
    const g = el('div', 'grid');
    for (const f of st.fields) {
      const lab = el('label', f[7] ? 'info' : '');
      if (f[0] === '@fletch') {
        const s = el('select'); s.id = 'fletch';
        [['vane2', 'Vane 2″ (standard)'], ['vane15', 'Vane 1.5″ low profile'], ['feder4', 'Feather 4″'], ['feder5', 'Feather 5″'], ['custom', 'Custom values']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.append(o); });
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
  STEPS.forEach((st, i) => { const b = el('button'); b.type = 'button'; b.append(el('i', '', String(i + 1)), el('span', '', st.name)); b.onclick = () => go(i); nav.append(b); });
}

function go(i) {
  if (i > step && !read()) return;
  step = i; $('crumb').textContent = STEPS[i].name;
  document.querySelectorAll('.panel').forEach((p, k) => p.classList.toggle('on', k === i));
  [...$('nav').children].forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('done', k < i); });
  $('back').style.visibility = i === 0 ? 'hidden' : 'visible';
  $('next').style.visibility = i === 3 ? 'hidden' : 'visible';
  update(false);
}

// ---------- Input ----------
function read() {
  const v = {}; let err = '';
  for (const st of STEPS.slice(0, 3)) for (const f of st.fields) {
    if (f[0][0] === '@') continue;
    const inp = $(f[0]), raw = inp.value.trim();
    const blank = raw === '' && OPTIONAL.includes(f[0]);
    const x = blank ? 0 : parseFloat(raw);
    const bad = !blank && (!Number.isFinite(x) || x < f[3] || x > f[4]);
    inp.classList.toggle('bad', bad);
    if (bad && !err) err = f[1] + ': enter a value between ' + f[3] + ' and ' + f[4] + '.';
    v[f[0]] = x;
  }
  if (!err) {
    const a = { len: v.len, gpi: v.gpi, point: v.point, insert: v.insert, nock: v.nock, wrap: v.wrap, fn: v.fn, fm: v.fm * Physics.GR, fl: v.fl, fh: v.fh, dia: v.dia, dragcal: v.dragcal };
    const b = { w28: v.w28, wmeas: v.wmeas, dl: v.dl, bh: v.bh, fs: v.fs, ms: v.ms * Physics.GR, ml: v.ml * Physics.GR, eta: v.eta, vmeas: v.vmeas };
    const m = Physics.arrowMass(a), L = Physics.launchSpeed(b, m);
    if (!(L.d > 0)) err = 'Power stroke is ≤ 0: check draw length and brace height.';
    else {
      const G = { m, cda: Physics.dragArea(a), rho: Physics.airDensity(v.temp, v.alt), v0: L.v, he: v.hgt / 100 * 0.936, s0: v.hgt / 100 * 0.04, e: v.hgt / 100 * 0.057, Lt: v.len * 0.0254 + 0.02, th: v.th };
      $('msg').textContent = '';
      let cal = false;
      if (v.calw > 0) {
        const s = v.cald > 0 ? Physics.calibrateS0(G, v.cald, v.calw / 1000) : null;
        if (s === null) err = v.cald > 0 ? 'Calibration: ' + v.calw + ' mm at ' + v.cald + ' m cannot be reached with this data.' : 'Calibration: please also enter the distance at which you use a string walk of ' + v.calw + ' mm (e.g. 18).'; else { G.s0 = s; cal = true; }
      }
      if (!err) return { cal, v, a, b, m, L, G, foc: Physics.focPct(a), etaEff: 0.5 * (m + b.ms / 3000 + b.ml / 1000) * L.v * L.v / L.E, key: JSON.stringify(v) };
    }
  }
  $('msg').textContent = err;
  return null;
}

// ---------- Display ----------
function kv(container, rows) {
  container.replaceChildren();
  for (const [k, val] of rows) { const d = el('div', 'kv'); d.append(el('span', '', k), el('b', '', val)); container.append(d); }
}

function renderLive(S) {
  const { L, m, G } = S;
  kv($('live'), [
    ['Draw weight at your draw length', (L.W / 4.44822).toFixed(1) + ' lbs'],
    ['Power stroke', (L.d * 100).toFixed(1) + ' cm'],
    ['Stored energy', L.E.toFixed(1) + ' J'],
    ['Arrow mass', (m * 1000 / Physics.GR).toFixed(0) + ' gr / ' + (m * 1000).toFixed(1) + ' g'],
    ['FOC', S.foc.toFixed(1) + ' %'],
    ['Speed ' + (S.b.vmeas > 0 ? '(measured)' : '(calculated)'), L.v.toFixed(1) + ' m/s / ' + (L.v / 0.3048).toFixed(0) + ' fps'],
    ['Arrow energy', L.ke.toFixed(1) + ' J'],
    ['Efficiency' + (S.b.vmeas > 0 ? ' (calibrated)' : ''), S.etaEff.toFixed(3)],
    ['Cd·A arrow', (G.cda * 1e4).toFixed(2) + ' cm²'],
    ['Eye above arrow axis' + (S.cal ? ' (calibrated)' : ' (estimated)'), (G.s0 * 100).toFixed(1) + ' cm']
  ]);
}

const gapText = g => Math.abs(g * 100).toFixed(0) + ' cm ' + (g >= 0 ? 'below' : 'above') + ' center';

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
  if (!(D >= 5 && D <= 100)) { $('msg').textContent = 'Target distance: enter a value between 5 and 100 m.'; return; }
  if (S.key !== tableKey) { tableKey = S.key; tableRows = TABLE_D.map(d => Physics.analyse(S.G, d)); pointOn = findPointOn(S.G); }
  const r = Physics.analyse(S.G, D);
  if (!r) { $('msg').textContent = 'The target cannot be reached with these values.'; return; }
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
  card('String walk', r.walk >= 0 ? (r.walk * 1000).toFixed(0) + ' mm' : 'Gap needed', r.walk >= 0 ? 'below the reference position, tip on center' : 'Distance is beyond the point-on');
  card('Gap (fingers at the nock)', gapText(r.gap), 'Aiming point relative to target center');
  card('Launch angle', r.alpha.toFixed(2) + ' °', 'Arrow axis against horizontal');
  card('Point-on', pointOn ? '≈ ' + pointOn.toFixed(0) + ' m' : '< 5 m', 'Beyond this a gap is needed instead of a string walk');
  card('Flight time / speed at target', r.t.toFixed(2) + ' s · ' + r.vD.toFixed(1) + ' m/s', 'Launch at ' + S.L.v.toFixed(1) + ' m/s');
  card('Hit deviation (your string walk)', dev === null ? 'Ground' : Math.abs(dev).toFixed(1) + ' cm ' + (dev >= 0 ? 'high' : 'low'), dev === null ? 'Arrow lands short of the target' : 'with string walk ' + (walk * 1000).toFixed(1) + ' mm, aiming point ' + gapText(gapM));

  const tbl = el('table'), head = el('tr');
  ['Distance', 'Angle', 'String walk', 'Gap', 'Flight time', 'Speed'].forEach(t => head.append(el('th', '', t)));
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

// ---------- Drawing ----------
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
  let txt = 'Arrow lands short of the target';
  if (dev !== null) {
    const v = 10 - Math.floor(Math.abs(dev) / (R / 10));
    const dy = Math.max(-R * 1.05, Math.min(R * 1.05, dev));
    ctx.fillStyle = '#00e0a0'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c, c - dy * k, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    txt = (v >= 1 ? 'Ring ' + v : 'Miss') + ' · ' + Math.abs(dev).toFixed(1) + ' cm ' + (dev >= 0 ? 'high' : 'low');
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
const MAX_IMPORT_BYTES = 1e6;
const fieldIds = () => STEPS.slice(0, 3).flatMap(st => st.fields.map(f => f[0]).filter(id => id[0] !== '@'));

function loadSetups() {
  try {
    const list = JSON.parse(localStorage.getItem(SETUP_KEY));
    return Array.isArray(list) ? list.filter(s => s && typeof s.name === 'string' && s.values && typeof s.values === 'object') : [];
  } catch (e) { return []; }
}

function saveSetups(list) {
  try { localStorage.setItem(SETUP_KEY, JSON.stringify(list)); return true; }
  catch (e) { $('setupMsg').textContent = 'Saving in the browser is not possible.'; return false; }
}

function refreshSetups(selected) {
  const sel = $('setupList'); sel.replaceChildren();
  const list = loadSetups();
  if (!list.length) { const o = el('option', '', '– none saved –'); o.value = ''; sel.append(o); return; }
  list.forEach(s => { const o = el('option', '', s.name); o.value = s.name; sel.append(o); });
  if (selected) sel.value = selected;
}

function saveSetup() {
  const name = $('setupName').value.trim();
  if (!name) { $('setupMsg').textContent = 'Please enter a name.'; return; }
  const values = {};
  fieldIds().forEach(id => { values[id] = $(id).value; });
  values.fletch = $('fletch').value;
  const list = loadSetups(), i = list.findIndex(s => s.name === name);
  if (i >= 0) list[i] = { name, values }; else list.push({ name, values });
  if (!saveSetups(list)) return;
  refreshSetups(name);
  $('setupMsg').textContent = '“' + name + '” saved.';
}

function loadSetup() {
  const s = loadSetups().find(x => x.name === $('setupList').value);
  if (!s) { $('setupMsg').textContent = 'No setup selected.'; return; }
  fieldIds().forEach(id => { if (id in s.values) $(id).value = String(s.values[id]); });
  if (FLETCH_KEYS.includes(s.values.fletch)) $('fletch').value = s.values.fletch;
  $('setupName').value = s.name;
  $('setupMsg').textContent = '“' + s.name + '” loaded.';
  update(false);
}

function deleteSetup() {
  const name = $('setupList').value;
  if (!name) { $('setupMsg').textContent = 'No setup selected.'; return; }
  if (!saveSetups(loadSetups().filter(s => s.name !== name))) return;
  refreshSetups();
  $('setupMsg').textContent = '“' + name + '” deleted.';
}

function exportSetups() {
  const list = loadSetups();
  if (!list.length) { $('setupMsg').textContent = 'No saved setups to export.'; return; }
  const blob = new Blob([JSON.stringify({ app: 'apex', version: 1, setups: list }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), a = el('a');
  a.href = url; a.download = 'apex-setups.json';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('setupMsg').textContent = list.length + ' setup(s) exported.';
}

// Accepts only known fields with numeric values; everything else in an imported file is ignored.
function sanitizeSetups(data) {
  const list = Array.isArray(data) ? data : data && Array.isArray(data.setups) ? data.setups : null;
  if (!list) return null;
  const ids = new Set([...fieldIds(), 'fletch']), out = [];
  for (const s of list) {
    if (!s || typeof s.name !== 'string' || !s.values || typeof s.values !== 'object') continue;
    const name = s.name.trim().slice(0, 40);
    if (!name) continue;
    const values = {};
    for (const [k, val] of Object.entries(s.values)) {
      if (!ids.has(k)) continue;
      if (k === 'fletch') { if (FLETCH_KEYS.includes(val)) values[k] = val; }
      else if (val === '') values[k] = '';
      else if (Number.isFinite(parseFloat(val))) values[k] = String(parseFloat(val));
    }
    out.push({ name, values });
  }
  return out;
}

async function importSetups(file) {
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) { $('setupMsg').textContent = 'File is too large.'; return; }
  let incoming;
  try { incoming = sanitizeSetups(JSON.parse(await file.text())); } catch (e) { incoming = null; }
  if (!incoming || !incoming.length) { $('setupMsg').textContent = 'No valid setups found in this file.'; return; }
  const list = loadSetups();
  for (const s of incoming) {
    const i = list.findIndex(x => x.name === s.name);
    if (i >= 0) list[i] = s; else list.push(s);
  }
  if (!saveSetups(list)) return;
  refreshSetups(incoming[0].name);
  $('setupMsg').textContent = incoming.length + ' setup(s) imported. Setups with the same name were replaced.';
}

// ---------- Menu and dialogs ----------
function setupMenu() {
  const drawer = $('drawer'), scrim = $('scrim'), btn = $('menuBtn');
  const toggle = on => {
    drawer.classList.toggle('on', on); scrim.classList.toggle('on', on);
    drawer.setAttribute('aria-hidden', String(!on)); btn.setAttribute('aria-expanded', String(on));
  };
  btn.onclick = () => toggle(!drawer.classList.contains('on'));
  scrim.onclick = () => toggle(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { toggle(false); go(parseInt(b.dataset.go, 10)); }));
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
    toggle(false);
    const dlg = $(b.dataset.open);
    if (!dlg.open) dlg.showModal();
    if (b.dataset.target) $(b.dataset.target).scrollIntoView();
  }));
  document.querySelectorAll('dialog').forEach(dlg => {
    dlg.addEventListener('click', e => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
    dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlg.close()));
  });
}


// ---------- Start ----------
buildPanels();
refreshSetups();
$('setupSave').onclick = saveSetup;
$('setupLoad').onclick = loadSetup;
$('setupDel').onclick = deleteSetup;
$('setupExport').onclick = exportSetups;
$('setupImport').onclick = () => $('setupFile').click();
$('setupFile').onchange = e => { importSetups(e.target.files[0]); e.target.value = ''; };
setupMenu();
$('back').onclick = () => go(step - 1);

$('next').onclick = () => go(step + 1);
['dist', 'face'].forEach(id => $(id).addEventListener('input', () => update(false)));
['grip', 'gapAim'].forEach(id => $(id).addEventListener('input', () => update(true)));
$('opt').onclick = () => { lastOpt = ''; update(false); };
$('fire').onclick = () => { if (!state) return; anim = { mode: 'run', t: 0, t0: performance.now() }; requestAnimationFrame(tickAnim); };
window.addEventListener('resize', () => { drawScene(); drawFace(); });
const startStep = parseInt(location.hash.slice(1), 10);
go(startStep >= 1 && startStep <= 4 ? startStep - 1 : 0);
