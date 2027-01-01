'use strict';
// Scoring & training log: click arrows on a target face, get the score and group statistics, save sessions and follow the trend.
// Uses helpers from app.js ($, el, kv, showToast, ringColor, active) and tools.js (toolVal, toolNote).
const SC_KEY = 'blankbogen.scores.v1';
const SC_MAX_SESSIONS = 300, SC_MAX_SHOTS = 120, SC_SIZE = 380;
const SC_ENDS = [5, 10, 20];   // selectable number of ends per session
// Working session. Shots are {x, y} in cm from the target center (x right, y up)
let sc = { id: null, snap: null, shots: [] };
const SC_FACE = { 18: 40, 50: 122 };   // usual target face (cm) at these distances
let scIns = -1;   // after deleting an arrow: its index, where the next arrow is inserted; -1 = append
let scAllow = -1; // arrow count at which the user pressed 'Next end', so that a new end may start

// Valid sessions with known fields only; also used for imported backup files
function scClean(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(s => s && typeof s.id === 'string' && Array.isArray(s.shots)).map(s => ({
    id: s.id.slice(0, 40), date: String(s.date || '').slice(0, 40), dist: Number(s.dist) || 0, face: Number(s.face) || 122,
    end: s.end === 3 || s.end === 6 ? s.end : undefined, ends: SC_ENDS.includes(s.ends) ? s.ends : undefined, name: String(s.name || '').slice(0, 40), notes: String(s.notes || '').slice(0, 300),
    snap: s.snap && typeof s.snap === 'object' && !Array.isArray(s.snap) && JSON.stringify(s.snap).length < 3000 ? s.snap : null,
    shots: s.shots.filter(p => p && ((Number.isFinite(p.x) && Number.isFinite(p.y)) || (Number.isInteger(p.v) && p.v >= 0 && p.v <= 10))).slice(0, SC_MAX_SHOTS)
      .map(p => (Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : { v: p.v }))
  }));
}

function scLoadAll() {
  try { return scClean(JSON.parse(localStorage.getItem(SC_KEY))); } catch (e) { return []; }
}

function scSaveAll(list) {
  try { localStorage.setItem(SC_KEY, JSON.stringify(list)); return true; }
  catch (e) { showToast('Saving in the browser is not possible'); return false; }
}

const scSorted = () => scLoadAll().sort((a, b) => String(b.date).localeCompare(String(a.date)));
const scDate = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '–' : d.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }); };

// ---------- Geometry and statistics ----------
const scPos = s => Number.isFinite(s.x) && Number.isFinite(s.y);   // false for arrows entered by ring value only
const scFaceR = face => (Number(face) || 122) / 2;
const scFaceNow = () => parseFloat($('scFace').value);
const scScale = () => (SC_SIZE / 2 - 8) / scFaceR(scFaceNow());   // pixels per cm
const scClamp = v => Math.max(-scFaceR(scFaceNow()) * 1.04, Math.min(scFaceR(scFaceNow()) * 1.04, v));

// Ring value of an arrow: 10 in the center ring down to 1; 0 = miss
function scRing(s, face) {
  if (!scPos(s)) return s.v;   // ring value entered by hand, no position
  const R = scFaceR(face), r = Math.hypot(s.x, s.y);
  return r >= R ? 0 : 10 - Math.floor(r / (R / 10));
}
const scRingText = v => (v === 0 ? 'M' : String(v));
// Background in the target color of the ring, with a readable text color
function scRingColor(e, v) {
  const bg = ringColor(v);
  e.style.background = bg; e.style.color = bg === '#222' || bg === '#2a8be0' || bg === '#e03a3a' ? '#fff' : '#000';
}

// Score, group center (MPI) and mean group radius of a list of shots
function scStats(shots, face) {
  if (!shots.length) return null;
  const n = shots.length, vals = shots.map(s => scRing(s, face)), total = vals.reduce((a, v) => a + v, 0);
  const g = { n, vals, total, avg: total / n, np: 0 };
  const p = shots.filter(scPos), np = p.length;   // group statistics only from arrows with a position
  if (!np) return g;
  const x = p.reduce((a, s) => a + s.x, 0) / np, y = p.reduce((a, s) => a + s.y, 0) / np;
  return { ...g, np, x, y, mpi: Math.hypot(x, y), r: p.reduce((a, s) => a + Math.hypot(s.x - x, s.y - y), 0) / np };
}

// ---------- Drawing ----------
// Index where the current end starts; a full end counts as current until a new one is started
function scCurStart() {
  const e = parseInt($('scEnd').value, 10), n = sc.shots.length;
  return n - (scEndFull() ? e : n % e);
}

// The target shows only the arrows of the current end
function scDraw() {
  const ctx = $('scCv').getContext('2d'), c = SC_SIZE / 2, R = scFaceR(scFaceNow()), k = scScale();
  ctx.clearRect(0, 0, SC_SIZE, SC_SIZE);
  for (let v = 1; v <= 10; v++) {
    ctx.fillStyle = ringColor(v); ctx.strokeStyle = 'rgba(120,120,120,.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(c, c, (11 - v) * R / 10 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const at = (x, y) => [c + scClamp(x) * k, c - scClamp(y) * k];
  ctx.fillStyle = '#00c98d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  const cur = sc.shots.slice(scCurStart());
  cur.forEach(s => {
    if (!scPos(s)) return;
    const [px, py] = at(s.x, s.y);
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  const g = scStats(cur, scFaceNow());
  if (g && g.np > 1) {
    const [px, py] = at(g.x, g.y);
    ctx.strokeStyle = '#00c98d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, Math.max(g.r * k, 10), 0, Math.PI * 2); ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function scRenderStats() {
  const g = scStats(sc.shots, scFaceNow()), box = $('scStats');
  if (!g) {
    toolNote(box, isDe() ? 'Tippe unten auf +, um direkt loszulegen. Die Session startet automatisch mit dem ersten Pfeil.' : 'Press + below to start right away. The session begins automatically with the first arrow.');
    Object.assign(box.firstChild.style, { color: 'var(--acc)', fontWeight: '600', textAlign: 'center' });
    return;
  }
  const e = parseInt($('scEnd').value, 10);
  const rows = [
    [isDe() ? 'Pfeile' : 'Arrows', String(g.n) + (isDe() ? ' von ' : ' of ') + scLimit()],
    [isDe() ? 'Gesamt · Schnitt' : 'Total · average', g.total + ' · ' + g.avg.toFixed(2)],
    [isDe() ? 'Treffer · 10er · 9er' : 'Hits · 10s · 9s', g.vals.filter(v => v > 0).length + ' · ' + g.vals.filter(v => v === 10).length + ' · ' + g.vals.filter(v => v === 9).length]
  ];
  kv(box, rows);
  // Score sheet: one row per end with its arrows in target colors (a tap deletes that arrow), the end sum,
  // the running total and a button to delete the whole end. Rows wrap, so nothing scrolls sideways on phones.
  const sheet = el('div');
  let carry = 0;
  for (let k = 0; k * e < g.n; k++) {
    const vals = g.vals.slice(k * e, (k + 1) * e), row = el('div', 'sc-end'), chips = el('span', 'sc-chips'), del = el('button', 'act sec', '✕');
    const sum = vals.reduce((a, x) => a + x, 0), total = el('span', 'sc-sum', String(sum));
    carry += sum;
    vals.forEach((v, j) => chips.append(scChip(k * e + j, v)));
    total.append(el('small', '', ' · Σ ' + carry));
    del.type = 'button'; del.setAttribute('aria-label', isDe() ? ('Passe ' + (k + 1) + ' löschen') : ('Delete end ' + (k + 1)));
    del.onclick = () => {
      if (!window.confirm(isDe() ? ('Passe ' + (k + 1) + ' löschen?') : ('Delete end ' + (k + 1) + '?'))) return;
      sc.shots.splice(k * e, e); scIns = -1; scAllow = -1; scRender();
    };
    row.append(el('span', 'sc-endn', (isDe() ? 'Passe ' : 'End ') + (k + 1)), chips, total, del);
    sheet.append(row);
  }
  box.prepend(sheet);
  box.append(scEditNote());
}

// A ring value in its target color; a tap deletes that arrow and the next one takes its place
function scChip(i, v) {
  const c = el('button', 'sc-ring', scRingText(v));
  c.type = 'button'; c.setAttribute('aria-label', isDe() ? ('Pfeil ' + (i + 1) + ' löschen: ' + (v ? 'Ring ' + v : 'Vorbei')) : ('Delete arrow ' + (i + 1) + ': ' + (v ? 'ring ' + v : 'miss')));
  scRingColor(c, v);
  c.onclick = () => { sc.shots.splice(i, 1); scIns = i; scRender(); };
  return c;
}

// Hint below the score sheet; after an arrow was deleted it explains how to replace it
function scEditNote() {
  if (scIns < 0) return el('p', 'note', isDe() ? 'Tippe auf einen Ringwert zum Löschen, oder auf ✕ für die ganze Passe.' : 'Tap a ring value to delete that arrow, or ✕ to remove a whole end.');
  const edit = el('div', 'sc-edit'), keep = el('button', 'act sec', isDe() ? 'Nur löschen' : 'Just delete');
  keep.type = 'button';
  keep.onclick = () => { scIns = -1; scRender(); };
  edit.append(el('p', 'note', isDe() ? ('Pfeil ' + (scIns + 1) + ' gelöscht. Drücke den neuen Ringwert oder klicke auf die Scheibe, um den Pfeil zu ersetzen.') : ('Arrow ' + (scIns + 1) + ' deleted. To change it, press the new ring value or click the target: it takes the place of the deleted arrow.')), keep);
  return edit;
}

// Entry panel: session total, the arrows of the current end and (after a deletion) the replace hint
function scRenderEntry() {
  const e = parseInt($('scEnd').value, 10), n = sc.shots.length, g = scStats(sc.shots, scFaceNow()), box = $('scEndInfo');
  const cur = scCurStart(), top = el('div', 'sc-top');
  top.append(el('span', '', (isDe() ? 'Gesamt: ' : 'Total: ') + (g ? g.total : 0)), el('span', '', 'Ø ' + (g ? g.avg.toFixed(2) : '0.00')));
  const sub = el('div', 'sc-sub', (n - cur) + '/' + e + (isDe() ? ' Pfeile · ' : ' arrows · ') + $('scDist').value + ' m'), chips = el('div', 'sc-chips');
  sc.shots.slice(cur).forEach((s, j) => chips.append(scChip(cur + j, scRing(s, scFaceNow()))));
  if (!chips.children.length) chips.append(el('span', 'note', isDe() ? 'keine Pfeile vorhanden' : 'no arrows yet'));
  box.replaceChildren(top, sub, chips);
  if (scIns >= 0) box.append(scEditNote());
}

function scRenderList() {
  const list = scSorted(), box = $('scList');
  if (!list.length) { toolNote(box, isDe() ? 'Noch keine Sessions gespeichert.' : 'No sessions saved yet.'); return; }
  const tbl = el('table'), head = el('tr');
  (isDe() ? ['Datum', 'Name', 'Distanz', 'Pfeile', 'Gesamt', 'Schnitt', 'Notizen', ''] : ['Date', 'Name', 'Distance', 'Arrows', 'Total', 'Average', 'Notes', '']).forEach(t => head.append(el('th', '', t)));
  tbl.append(head);
  for (const s of list) {
    const g = scStats(s.shots, s.face), tr = el('tr', s.id === sc.id ? 'sel' : '');
    [scDate(s.date), s.name || '–', (Number(s.dist) || '–') + ' m', g ? String(g.n) : '0', g ? String(g.total) : '–', g ? g.avg.toFixed(2) : '–', String(s.notes || '–')].forEach(t => tr.append(el('td', '', t)));
    const open = el('button', 'act sec', isDe() ? 'Öffnen' : 'Open'), del = el('button', 'act sec', isDe() ? 'Löschen' : 'Delete'), td = el('td');
    open.type = del.type = 'button';
    open.onclick = () => scOpenSession(s.id);
    del.onclick = () => scDelete(s.id);
    td.append(open, ' ', del); tr.append(td);
    tbl.append(tr);
  }
  const wrap = el('div'); wrap.style.overflowX = 'auto'; wrap.append(tbl);
  box.replaceChildren(wrap);
}

// Maximum number of arrows of the session: chosen number of ends times arrows per end
const scLimit = () => parseInt($('scEnds').value, 10) * parseInt($('scEnd').value, 10);

// The current end has all its arrows (3 or 6) and no new end was started yet
const scEndFull = () => sc.shots.length > 0 && sc.shots.length % parseInt($('scEnd').value, 10) === 0 && sc.shots.length !== scAllow;

function scRender() {
  if (scIns >= sc.shots.length) scIns = -1;   // the deleted arrow was the last one: the next is appended anyway
  scDraw(); scRenderStats(); scRenderEntry(); scPersist();
  $('scInfo').textContent = sc.id
    ? (isDe() ? 'Session vom ' : 'Session from ') + scDate((scLoadAll().find(s => s.id === sc.id) || {}).date) + (isDe() ? ' · automatisch gespeichert' : ' · saved automatically')
    : (isDe() ? 'Bereit · wird mit dem ersten Pfeil automatisch gespeichert' : 'Ready · saved automatically with the first arrow');
}

// ---------- Sessions ----------
function scFill(s) {
  const sel = $('scDist');
  if (![...sel.options].some(o => o.value === String(s.dist))) sel.add(new Option(s.dist + ' m', String(s.dist)));   // distance of an older session that is not in the list
  sel.value = String(s.dist);
  $('scFace').value = [122, 80, 40].includes(Number(s.face)) ? String(Number(s.face)) : '122';
  $('scName').value = s.name || '';
  $('scNotes').value = s.notes || '';
  if (s.end === 3 || s.end === 6) $('scEnd').value = String(s.end);   // otherwise keep the current choice
  // older sessions without a saved number of ends: the smallest choice that holds all their ends
  if (SC_ENDS.includes(s.ends)) $('scEnds').value = String(s.ends);
  else if (s.shots) $('scEnds').value = String(SC_ENDS.find(n => n * parseInt($('scEnd').value, 10) >= s.shots.length) || 20);
  else $('scEnds').value = '10';   // new session: default
}

function scNew() {
  sc = { id: null, snap: null, shots: [] };
  scIns = -1; scAllow = -1;
  const m = new Date().getMonth();   // outdoor season 1 April to 30 September: 50 m, otherwise indoor 18 m
  const dist = m >= 3 && m <= 8 ? 50 : 18;
  scFill({ dist, face: SC_FACE[dist] });
  scRender(); scRenderList();
}

function scOpenSession(id, scroll = true) {
  const s = scLoadAll().find(x => x.id === id);
  if (!s) return;
  sc = { id: s.id, snap: s.snap && typeof s.snap === 'object' ? s.snap : null, shots: s.shots.map(p => ({ ...p })) };
  scIns = -1; scAllow = -1;
  scFill(s);
  scRender(); scRenderList();
  if (scroll) $('scStats').scrollIntoView({ block: 'center' });
}

// Every change is stored in the current session right away; a session without arrows is not kept
function scPersist() {
  const list = scLoadAll(), old = sc.id ? list.find(s => s.id === sc.id) : null;
  if (!sc.shots.length) {
    if (old && scSaveAll(list.filter(s => s !== old))) { sc.id = null; scRenderList(); }
    return;
  }
  const dist = parseFloat($('scDist').value);
  const s = {
    id: old ? old.id : Date.now().toString(36), date: old ? old.date : new Date().toISOString(), dist, face: parseFloat($('scFace').value),
    end: parseInt($('scEnd').value, 10), name: $('scName').value.trim().slice(0, 40), notes: $('scNotes').value.trim().slice(0, 300), snap: old && old.snap ? old.snap : { bow: active.bow, arrow: active.arrow },
    shots: sc.shots.map(p => (scPos(p) ? { x: p.x, y: p.y } : { v: p.v }))
  };
  if (old) list[list.indexOf(old)] = s; else list.unshift(s);
  if (!scSaveAll(list.slice(0, SC_MAX_SESSIONS))) return;
  sc.id = s.id; sc.snap = s.snap;
  scRenderList();
}

function scDelete(id) {
  if (!window.confirm(isDe() ? 'Diese Trainings-Session löschen?' : 'Delete this training session?')) return;
  if (!scSaveAll(scLoadAll().filter(s => s.id !== id))) return;
  if (sc.id === id) scNew(); else { scRenderList(); }
}

// ---------- Events ----------
// After an arrow was deleted (scIns), the next one takes its place instead of being appended
function scPut(shot) {
  if (scIns >= 0) { sc.shots.splice(scIns, 0, shot); scIns = -1; }
  else if (sc.shots.length >= scLimit()) { showToast(isDe() ? ('Maximal ' + scLimit() + ' Pfeile pro Session') : ('Maximum ' + scLimit() + ' arrows per session')); return; }
  else if (scEndFull()) { showToast(isDe() ? 'Passe voll: Schließe das Fenster und tippe auf +' : 'End complete: close this panel and press +'); return; }
  else sc.shots.push(shot);
  scRender();
}
$('scCv').addEventListener('click', e => {
  const r = e.currentTarget.getBoundingClientRect(), f = SC_SIZE / r.width, c = SC_SIZE / 2, k = scScale();
  scPut({ x: +scClamp(((e.clientX - r.left) * f - c) / k).toFixed(2), y: +scClamp((c - (e.clientY - r.top) * f) / k).toFixed(2) });
});
for (let v = 10; v >= 0; v--) {   // ring buttons: add an arrow by ring value, without a position
  const b = el('button', 'act sec sc-ring', scRingText(v));
  scRingColor(b, v);
  b.type = 'button'; b.setAttribute('aria-label', v ? (isDe() ? 'Ring ' + v : 'Ring ' + v) : (isDe() ? 'Vorbei' : 'Miss'));
  b.onclick = () => scPut({ v });
  $('scRings').append(b);
}
// Round + opens the entry panel (target or ring pad); a full end is followed by a new one
function scEntryMode(mode) {
  $('scEntry').dataset.mode = mode;
  // Symbol of the input you switch to: number grid (ring values) or picture (target face)
  $('scMode').innerHTML = mode === 'target'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h.01M12 5h.01M19 5h.01M5 10h.01M12 10h.01M19 10h.01M5 15h.01M12 15h.01M19 15h.01M5 20h.01M12 20h.01M19 20h.01" stroke-width="3"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M3 17l5-4 4 3 3-2 6 4"/></svg>';
  $('scMode').setAttribute('aria-label', mode === 'target' ? (isDe() ? 'Ringwerte eingeben' : 'Enter ring values') : (isDe() ? 'Scheibe anzeigen' : 'Show target'));
}
function scEntryShow(show) {
  $('scEntry').hidden = !show;
  $('scoreDlg').classList.toggle('sc-entering', show);
}
$('scAdd').onclick = () => {
  if (scEndFull()) {
    if (sc.shots.length >= scLimit()) { showToast(isDe() ? ('Alle ' + $('scEnds').value + ' Passen erfasst') : ('All ' + $('scEnds').value + ' ends recorded')); return; }
    scAllow = sc.shots.length;
  }
  scEntryMode($('scEntry').dataset.mode); scRender(); scEntryShow(true);
};
// ✓ completes the end (missing arrows count as misses) and closes the panel, so + starts a new end; ✕ discards the arrows of the current end
$('scEntryDone').onclick = () => {
  const e = parseInt($('scEnd').value, 10), m = sc.shots.length % e;
  if (m) {
    if (!window.confirm(isDe() ? ((e - m) + ' fehlende Pfeile als Fehlschuss (M) werten?') : ('Count the ' + (e - m) + ' missing arrows as misses (M)?'))) return;
    while (sc.shots.length % e) sc.shots.push({ v: 0 });
    scIns = -1; scRender();
  }
  scEntryShow(false);
};
$('scEntryClose').onclick = () => {
  const n = sc.shots.length, cur = scCurStart();
  if (n > cur) {
    if (!window.confirm(isDe() ? 'Pfeile dieser Passe verwerfen?' : 'Discard the arrows of this end?')) return;
    sc.shots.splice(cur); scIns = -1; scRender();
  }
  scEntryShow(false);
};
$('scMode').onclick = () => scEntryMode($('scEntry').dataset.mode === 'target' ? 'pad' : 'target');
$('scoreDlg').addEventListener('close', () => scEntryShow(false));
$('scUndo').onclick = () => { sc.shots.pop(); scIns = -1; scRender(); };
$('scClear').onclick = () => { if (sc.shots.length && window.confirm(isDe() ? 'Alle Pfeile dieser Session entfernen?' : 'Remove all arrows of this session?')) { sc.shots = []; scRender(); } };
$('scNew').onclick = () => {   // ask for a session name; left empty, the session is identified by its date
  const name = window.prompt(isDe() ? 'Name der neuen Session (leer lassen = nur Datum):' : 'Name of the new session (leave empty to use the date only):', '');
  if (name === null) return;
  scNew();
  $('scName').value = name.trim().slice(0, 40);
};
$('scDelCur').onclick = () => { if (sc.id) scDelete(sc.id); else showToast(isDe() ? 'Nichts zu löschen: noch keine Pfeile' : 'Nothing to delete: no arrows yet'); };
$('scName').addEventListener('input', scPersist);
$('scNotes').addEventListener('input', scPersist);
$('scFace').addEventListener('input', scRender);
$('scDist').addEventListener('input', () => {   // 18 m: 40 cm face, 50 m: 122 cm face
  const f = SC_FACE[$('scDist').value];
  if (f) $('scFace').value = String(f);
  scRender();
});
$('scEnd').addEventListener('input', scRender);
$('scEnds').addEventListener('input', scRender);
// The first time the dialog opens it continues the latest session; a new one is only started with 'New session'
let scStarted = false;
document.querySelectorAll('[data-open="scoreDlg"]').forEach(b => b.addEventListener('click', () => {
  if (!scStarted) {
    scStarted = true;
    const last = scSorted()[0];
    if (last) { scOpenSession(last.id, false); } else scNew();
  } else { scRender(); scRenderList(); }
}));
