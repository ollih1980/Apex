'use strict';
// Tuning log: arrow positions (fletched and bare shaft) on a target face, saved per session in the browser.
// Uses helpers from app.js ($, el, kv, read, showToast, ringColor, active, unitLen) and tools.js (toolVal, toolNote, inch2, mm1).
const TUNE_KEY = 'blankbogen.tuning.v1';
const TUNE_MAX_SESSIONS = 200, TUNE_MAX_SHOTS = 60, TUNE_SIZE = 380;
const TUNE_COLOR = { f: '#00c98d', b: '#ff3d9a' };
// Working session. Shots are {x, y, t} in cm from the target center (x right, y up); t = 'f' fletched, 'b' bare shaft
let tune = { id: null, snap: null, shots: [] };
let tuneType = 'f';

// Valid sessions with known fields only; also used for imported backup files
function tuneClean(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(s => s && typeof s.id === 'string' && Array.isArray(s.shots)).map(s => ({
    id: s.id.slice(0, 40), date: String(s.date || '').slice(0, 40), dist: Number(s.dist) || 0, face: Number(s.face) || 122, left: s.left === true,
    change: String(s.change || '').slice(0, 120), notes: String(s.notes || '').slice(0, 300),
    snap: s.snap && typeof s.snap === 'object' && !Array.isArray(s.snap) && JSON.stringify(s.snap).length < 3000 ? s.snap : null,
    shots: s.shots.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.t === 'f' || p.t === 'b')).slice(0, TUNE_MAX_SHOTS)
      .map(p => ({ x: p.x, y: p.y, t: p.t, ...(p.o ? { o: true } : {}) }))
  }));
}

function tuneLoadAll() {
  try { return tuneClean(JSON.parse(localStorage.getItem(TUNE_KEY))); } catch (e) { return []; }
}

function tuneSaveAll(list) {
  try { localStorage.setItem(TUNE_KEY, JSON.stringify(list)); return true; }
  catch (e) { showToast('Saving in the browser is not possible'); return false; }
}

const tuneSorted = () => tuneLoadAll().sort((a, b) => String(b.date).localeCompare(String(a.date)));
const tuneDate = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '–' : d.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }); };

// ---------- Geometry and statistics ----------
const tuneFaceR = () => parseFloat($('tuneFace').value) / 2;
const tuneScale = () => (TUNE_SIZE / 2 - 8) / tuneFaceR();   // pixels per cm
const tuneClamp = v => Math.max(-tuneFaceR() * 1.04, Math.min(tuneFaceR() * 1.04, v));

// Center and mean radius of the arrows of one type ('f' or 'b'); null if there are none
function tuneStats(shots, t) {
  const p = shots.filter(s => s.t === t && !s.o);   // arrows marked as outliers are ignored
  if (!p.length) return null;
  const x = p.reduce((a, s) => a + s.x, 0) / p.length, y = p.reduce((a, s) => a + s.y, 0) / p.length;
  return { n: p.length, x, y, r: p.reduce((a, s) => a + Math.hypot(s.x - x, s.y - y), 0) / p.length };
}

const tuneCm = v => Math.abs(v).toFixed(1) + ' cm / ' + (Math.abs(v) / 2.54).toFixed(2) + '″';
function tuneOffset(x, y) {
  const parts = [];
  if (Math.abs(x) >= 0.05) parts.push(tuneCm(x) + (x > 0 ? (isDe() ? ' rechts' : ' right') : (isDe() ? ' links' : ' left')));
  if (Math.abs(y) >= 0.05) parts.push(tuneCm(y) + (y > 0 ? (isDe() ? ' hoch' : ' high') : (isDe() ? ' tief' : ' low')));
  return parts.join(', ') || tr('on the reference point', 'auf Referenzpunkt');
}

// Reading of the bare shaft against the fletched group. Vertical = nocking point, horizontal = spine (right-handed; mirrored for left-handed).
function tuneHints(f, b, left) {
  const tol = Math.max(1.5, f.r * 0.5);
  const dx = (b.x - f.x) * (left ? -1 : 1), dy = b.y - f.y, out = [];
  const stiff = left ? (isDe() ? 'rechts' : 'right') : (isDe() ? 'links' : 'left');
  const weak = left ? (isDe() ? 'links' : 'left') : (isDe() ? 'rechts' : 'right');
  if (dy > tol) out.push(tr('Bare shaft high: the nocking point is probably too low. Raise it in steps of about 1 mm.', 'Blankschaft hoch: Nockpunkt vermutlich zu tief. In Schritten von ca. 1 mm erhöhen.'));
  else if (dy < -tol) out.push(tr('Bare shaft low: the nocking point is probably too high. Lower it in steps of about 1 mm.', 'Blankschaft tief: Nockpunkt vermutlich zu hoch. In Schritten von ca. 1 mm absenken.'));
  if (dx < -tol) out.push(tr('Bare shaft ' + stiff + ' of the group: the arrow behaves too stiff. Add point weight, lengthen the arrow or lower the draw weight, or choose a weaker spine.', 'Blankschaft ' + stiff + ' der Gruppe: Pfeil reagiert zu steif. Spitzengewicht erhöhen, Pfeil verlängern oder weicheren Spine wählen.'));
  else if (dx > tol) out.push(tr('Bare shaft ' + weak + ' of the group: the arrow behaves too weak. Reduce the point weight, shorten the arrow or raise the draw weight, or choose a stiffer spine.', 'Blankschaft ' + weak + ' der Gruppe: Pfeil reagiert zu weich. Spitzengewicht verringern, Pfeil kürzen oder steiferen Spine wählen.'));
  return { ok: !out.length, tol, lines: out };
}

// ---------- Setup recorded with a session ----------
function tuneSnapshot() {
  const num = id => { const x = parseFloat($(id).value); return Number.isFinite(x) ? x : null; };
  const inch = id => { const x = num(id); return x === null ? null : unitLen === 'mm' ? x / 25.4 : x; };
  const S = read();
  return { bow: active.bow, arrow: active.arrow, w: S ? S.L.W / 4.44822 : null, bh: inch('bhIn'), tiller: inch('tillerIn'), nock: inch('eqNockIn'),
    plunger: $('eqPlunger').value.trim(), point: num('point'), spine: num('spine') };
}

function tuneRenderSnap() {
  const s = tune.snap || tuneSnapshot(), has = x => typeof x === 'number' && Number.isFinite(x);
  const inMm = x => has(x) ? x.toFixed(2) + '″ / ' + (x * 25.4).toFixed(1) + ' mm' : '–';
  kv($('tuneSnap'), [
    [tr('Bow config · arrow config', 'Bogen-Profil · Pfeil-Profil'), (s.bow || tr('none', 'keiner')) + ' · ' + (s.arrow || tr('none', 'keiner'))],
    [tr('Draw weight', 'Zuggewicht'), has(s.w) ? s.w.toFixed(1) + ' lbs' : '–'],
    [tr('Brace height', 'Standhöhe'), inMm(s.bh)],
    ['Tiller', has(s.tiller) ? inch2(s.tiller) + ' / ' + mm1(s.tiller * 25.4) : '–'],
    [tr('Nocking point height', 'Nockpunkthöhe'), inMm(s.nock)],
    [tr('Button / plunger', 'Button / Plunger'), s.plunger || '–'],
    [tr('Point weight · spine', 'Spitzengewicht · Spine'), (has(s.point) ? s.point + ' gr' : '–') + ' · ' + (has(s.spine) ? s.spine : '–')]
  ]);
}

// ---------- Drawing and display ----------
function tuneDraw() {
  const ctx = $('tuneCv').getContext('2d'), c = TUNE_SIZE / 2, R = tuneFaceR(), k = tuneScale();
  ctx.clearRect(0, 0, TUNE_SIZE, TUNE_SIZE);
  for (let v = 1; v <= 10; v++) {
    ctx.fillStyle = ringColor(v); ctx.strokeStyle = 'rgba(120,120,120,.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(c, c, (11 - v) * R / 10 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,120,120,.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(c - 6, c); ctx.lineTo(c + 6, c); ctx.moveTo(c, c - 6); ctx.lineTo(c, c + 6); ctx.stroke();
  const at = (x, y) => [c + tuneClamp(x) * k, c - tuneClamp(y) * k];
  for (const s of tune.shots) {
    const [px, py] = at(s.x, s.y);
    ctx.globalAlpha = s.o ? 0.45 : 1;
    ctx.fillStyle = TUNE_COLOR[s.t]; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (s.t === 'f') ctx.arc(px, py, 6, 0, Math.PI * 2);
    else { ctx.moveTo(px, py - 8); ctx.lineTo(px + 8, py); ctx.lineTo(px, py + 8); ctx.lineTo(px - 8, py); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
    if (s.o) {   // outlier: crossed out
      ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px - 9, py - 9); ctx.lineTo(px + 9, py + 9); ctx.moveTo(px + 9, py - 9); ctx.lineTo(px - 9, py + 9); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  for (const t of ['f', 'b']) {
    const g = tuneStats(tune.shots, t);
    if (!g) continue;
    const [px, py] = at(g.x, g.y);
    ctx.strokeStyle = TUNE_COLOR[t]; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, Math.max(g.r * k, 10), 0, Math.PI * 2); ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function tuneRenderStats() {
  const f = tuneStats(tune.shots, 'f'), b = tuneStats(tune.shots, 'b'), rows = [], hint = $('tuneHint');
  hint.replaceChildren();
  if (!f && !b) { toolNote($('tuneStats'), isDe() ? 'Klicke auf die Auflage, um einen Pfeil zu platzieren.' : 'Click on the target to place an arrow.'); return; }
  const line = (name, g) => g && rows.push([name + ' (' + g.n + ')', (isDe() ? 'Zentrum ' : 'center ') + tuneOffset(g.x, g.y) + (isDe() ? ' · Streuung ' : ' · spread ') + tuneCm(g.r)]);
  line(isDe() ? 'Befiederte Pfeile' : 'Fletched arrows', f); line(isDe() ? 'Blankschäfte' : 'Bare shafts', b);
  const outliers = tune.shots.filter(s => s.o).length;
  if (outliers) rows.push([isDe() ? 'Ausreißer (ignoriert)' : 'Outliers (ignored)', String(outliers)]);
  if (f && b) {
    const v = tuneHints(f, b, $('tuneHand').value === 'left');
    rows.push([isDe() ? 'Blankschaft vs. Gruppe' : 'Bare shaft vs. fletched group', tuneOffset(b.x - f.x, b.y - f.y) + (isDe() ? ' (Toleranz ±' : ' (tolerance ±') + v.tol.toFixed(1) + ' cm)']);
    const box = el('div', 'tune-verdict ' + (v.ok ? 'ok' : 'bad'));
    box.append(el('b', '', v.ok
      ? (isDe() ? '✔ Passt: Blankschaft liegt in der befiederten Gruppe' : '✔ Fits: the bare shaft is in line with the fletched group')
      : (isDe() ? '✖ Passt noch nicht: Blankschaft weicht ab' : '✖ Does not fit: the bare shaft is off the fletched group')));
    if (v.ok) box.append(el('p', '', isDe() ? ('Auf diese Distanz gut abgestimmt (Abweichung innerhalb ±' + v.tol.toFixed(1) + ' cm).') : ('Well tuned at this distance (offset within ±' + v.tol.toFixed(1) + ' cm).')));
    v.lines.forEach(t => box.append(el('p', '', t)));
    hint.append(box);
    if (f.n < 3 || b.n < 3) hint.append(el('p', 'note', isDe() ? 'Wenig Pfeile: Schieße mindestens 3 befiederte Pfeile und 3 Blankschäfte für ein verlässliches Bild.' : 'Few arrows: shoot at least 3 fletched arrows and 3 bare shafts for a reliable reading.'));
  } else hint.append(el('p', 'note', isDe() ? 'Setze befiederte Pfeile und Blankschäfte, um sie zu vergleichen.' : 'Place fletched arrows and bare shafts to compare them.'));
  kv($('tuneStats'), rows);
}

function tuneRenderList() {
  const list = tuneSorted(), box = $('tuneList');
  if (!list.length) { toolNote(box, isDe() ? 'Noch keine Sessions gespeichert.' : 'No sessions saved yet.'); return; }
  const tbl = el('table'), head = el('tr');
  (isDe() ? ['Datum', 'Distanz', 'Was geändert', 'Blankschaft vs. Gruppe', ''] : ['Date', 'Distance', 'What changed', 'Bare shaft vs. fletched', '']).forEach(t => head.append(el('th', '', t)));
  tbl.append(head);
  for (const s of list) {
    const f = tuneStats(s.shots, 'f'), b = tuneStats(s.shots, 'b'), tr = el('tr', s.id === tune.id ? 'sel' : '');
    [tuneDate(s.date), (Number(s.dist) || '–') + ' m', String(s.change || '–'), f && b ? tuneOffset(b.x - f.x, b.y - f.y) : '–'].forEach(t => tr.append(el('td', '', t)));
    const open = el('button', 'act sec', isDe() ? 'Öffnen' : 'Open'), del = el('button', 'act sec', isDe() ? 'Löschen' : 'Delete'), td = el('td');
    open.type = del.type = 'button';
    open.onclick = () => tuneOpenSession(s.id);
    del.onclick = () => tuneDelete(s.id);
    td.append(open, ' ', del); tr.append(td);
    tbl.append(tr);
  }
  const wrap = el('div'); wrap.style.overflowX = 'auto'; wrap.append(tbl);
  box.replaceChildren(wrap);
}

function tuneRender() {
  $('tuneInfo').textContent = tune.id
    ? (isDe() ? 'Gespeicherte Session vom ' : 'Saved session from ') + tuneDate((tuneLoadAll().find(s => s.id === tune.id) || {}).date)
    : (isDe() ? 'Neue Session (noch nicht gespeichert)' : 'New session (not saved yet)');
  [['tuneTypeF', 'f'], ['tuneTypeB', 'b'], ['tuneTypeO', 'o']].forEach(([id, t]) => { $(id).classList.toggle('sec', tuneType !== t); $(id).setAttribute('aria-pressed', String(tuneType === t)); });
  tuneDraw(); tuneRenderStats(); tuneRenderSnap();
}

// ---------- Sessions ----------
function tuneFill(s) {
  $('tuneDist').value = s.dist;
  $('tuneFace').value = [122, 80, 40].includes(Number(s.face)) ? String(Number(s.face)) : '122';
  $('tuneChange').value = s.change || '';
  $('tuneNotes').value = s.notes || '';
}

function tuneNew() {
  tune = { id: null, snap: null, shots: [] };
  const D = parseFloat($('dist').value), last = tuneSorted()[0];
  tuneFill({ dist: D >= 5 && D <= 100 ? D : 18, face: $('face').value });
  if (last) $('tuneHand').value = last.left ? 'left' : 'right';
  tuneRender(); tuneRenderList();
}

function tuneOpenSession(id) {
  const s = tuneLoadAll().find(x => x.id === id);
  if (!s) return;
  tune = { id: s.id, snap: s.snap && typeof s.snap === 'object' ? s.snap : null, shots: s.shots.map(p => ({ ...p })) };
  tuneFill(s);
  $('tuneHand').value = s.left ? 'left' : 'right';
  tuneRender(); tuneRenderList();
  $('tuneCv').scrollIntoView({ block: 'center' });
}

function tuneSave() {
  if (!tune.shots.length) { showToast(isDe() ? 'Klicke zuerst auf die Scheibe, um Pfeile zu setzen' : 'Click on the target to place arrows first'); return; }
  const dist = toolVal('tuneDist');
  if (Number.isNaN(dist)) { showToast(isDe() ? 'Gib eine Distanz zwischen 5 und 100 m ein' : 'Enter a distance between 5 and 100 m'); return; }
  const list = tuneLoadAll(), old = tune.id ? list.find(s => s.id === tune.id) : null;
  const s = {
    id: old ? old.id : Date.now().toString(36), date: old ? old.date : new Date().toISOString(), dist, face: parseFloat($('tuneFace').value),
    left: $('tuneHand').value === 'left', change: $('tuneChange').value.trim().slice(0, 120), notes: $('tuneNotes').value.trim().slice(0, 300),
    snap: old && old.snap ? old.snap : tuneSnapshot(), shots: tune.shots.map(p => ({ x: p.x, y: p.y, t: p.t, ...(p.o ? { o: true } : {}) }))
  };
  if (old) list[list.indexOf(old)] = s; else list.unshift(s);
  if (!tuneSaveAll(list.slice(0, TUNE_MAX_SESSIONS))) return;
  tune.id = s.id; tune.snap = s.snap;
  tuneRender(); tuneRenderList();
  showToast(isDe() ? '💾 Tuning-Session gespeichert' : '💾 Tuning session saved');
}

function tuneDelete(id) {
  if (!window.confirm(isDe() ? 'Diese Tuning-Session löschen?' : 'Delete this tuning session?')) return;
  if (!tuneSaveAll(tuneLoadAll().filter(s => s.id !== id))) return;
  if (tune.id === id) tuneNew(); else tuneRenderList();
}

// ---------- Events ----------
$('tuneCv').addEventListener('click', e => {
  const r = e.currentTarget.getBoundingClientRect(), f = TUNE_SIZE / r.width, c = TUNE_SIZE / 2, k = tuneScale();
  const x = tuneClamp(((e.clientX - r.left) * f - c) / k), y = tuneClamp((c - (e.clientY - r.top) * f) / k);
  if (tuneType === 'o') {   // outlier mode: toggle the arrow nearest to the click (within 14 px)
    let best = null, bd = 14 / k;
    for (const s of tune.shots) { const d = Math.hypot(s.x - x, s.y - y); if (d <= bd) { best = s; bd = d; } }
    if (!best) { showToast(isDe() ? 'Klicke auf einen Pfeil, um ihn als Ausreißer zu markieren' : 'Click on an arrow to mark or unmark it as an outlier'); return; }
    if (best.o) delete best.o; else best.o = true;
    tuneRender();
    return;
  }
  if (tune.shots.length >= TUNE_MAX_SHOTS) { showToast(isDe() ? ('Maximal ' + TUNE_MAX_SHOTS + ' Pfeile pro Session') : ('Maximum ' + TUNE_MAX_SHOTS + ' arrows per session')); return; }
  tune.shots.push({ x: +x.toFixed(2), y: +y.toFixed(2), t: tuneType });
  tuneRender();
});
$('tuneTypeF').onclick = () => { tuneType = 'f'; tuneRender(); };
$('tuneTypeB').onclick = () => { tuneType = 'b'; tuneRender(); };
$('tuneTypeO').onclick = () => { tuneType = 'o'; tuneRender(); };
$('tuneUndo').onclick = () => { tune.shots.pop(); tuneRender(); };
$('tuneClear').onclick = () => { if (tune.shots.length && window.confirm(isDe() ? 'Alle Pfeile von der Scheibe entfernen?' : 'Remove all arrows from the target?')) { tune.shots = []; tuneRender(); } };
$('tuneSave').onclick = tuneSave;
$('tuneNew').onclick = tuneNew;
['tuneFace', 'tuneHand'].forEach(id => $(id).addEventListener('input', tuneRender));
document.querySelectorAll('[data-open="tuneDlg"]').forEach(b => b.addEventListener('click', () => {
  if (!tune.id && !tune.shots.length) tuneNew(); else { tuneRender(); tuneRenderList(); }
}));
