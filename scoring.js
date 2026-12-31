'use strict';
// Scoring & training log: click arrows on a target face, get the score and group statistics, save sessions and follow the trend.
// Uses helpers from app.js ($, el, kv, showToast, ringColor, active) and tools.js (toolVal, toolNote).
const SC_KEY = 'blankbogen.scores.v1';
const SC_MAX_SESSIONS = 300, SC_MAX_SHOTS = 72, SC_SIZE = 380;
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
    end: s.end === 3 || s.end === 6 ? s.end : undefined, name: String(s.name || '').slice(0, 40), notes: String(s.notes || '').slice(0, 300),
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
const scShort = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString([], { day: '2-digit', month: '2-digit' }); };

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

const scCm = v => Math.abs(v).toFixed(1) + ' cm';
function scOffset(x, y) {
  const parts = [];
  if (Math.abs(x) >= 0.05) parts.push(scCm(x) + (x > 0 ? ' right' : ' left'));
  if (Math.abs(y) >= 0.05) parts.push(scCm(y) + (y > 0 ? ' high' : ' low'));
  return parts.join(', ') || 'on the center';
}

// ---------- Drawing ----------
function scDraw() {
  const ctx = $('scCv').getContext('2d'), c = SC_SIZE / 2, R = scFaceR(scFaceNow()), k = scScale();
  ctx.clearRect(0, 0, SC_SIZE, SC_SIZE);
  for (let v = 1; v <= 10; v++) {
    ctx.fillStyle = ringColor(v); ctx.strokeStyle = 'rgba(120,120,120,.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(c, c, (11 - v) * R / 10 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const at = (x, y) => [c + scClamp(x) * k, c - scClamp(y) * k];
  ctx.fillStyle = '#00c98d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  sc.shots.forEach(s => {
    if (!scPos(s)) return;
    const [px, py] = at(s.x, s.y);
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  const g = scStats(sc.shots, scFaceNow());
  if (g && g.np > 1) {
    const [px, py] = at(g.x, g.y);
    ctx.strokeStyle = '#00c98d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, Math.max(g.r * k, 10), 0, Math.PI * 2); ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function scRenderStats() {
  const g = scStats(sc.shots, scFaceNow()), box = $('scStats');
  if (!g) { toolNote(box, 'Click on the target or press a ring value to add an arrow.'); return; }
  const e = parseInt($('scEnd').value, 10);
  const rows = [
    ['Arrows', String(g.n) + ' of ' + SC_MAX_SHOTS],
    ['Total · average', g.total + ' · ' + g.avg.toFixed(2)],
    ['Hits · 10s · 9s', g.vals.filter(v => v > 0).length + ' · ' + g.vals.filter(v => v === 10).length + ' · ' + g.vals.filter(v => v === 9).length]
  ];
  if (g.np) rows.push(
    ['Group center (MPI)', scOffset(g.x, g.y) + ' · ' + g.mpi.toFixed(1) + ' cm from the center' + (g.np < g.n ? ' (' + g.np + ' arrows with position)' : '')],
    ['Group size (mean radius)', g.r.toFixed(1) + ' cm']
  );
  kv(box, rows);
  // Score sheet: one row per end (labelled with the arrow count so far), one cell per arrow in its target color
  // (a click on it deletes that arrow), the end sum, the running total and a button to delete the whole end
  const tbl = el('table'), head = el('tr');
  ['Arrows', ...Array.from({ length: e }, (_, j) => String(j + 1)), 'Sum', 'Carry', ''].forEach(t => head.append(el('th', '', t)));
  tbl.append(head);
  let carry = 0;
  for (let k = 0; k * e < g.n; k++) {
    const vals = g.vals.slice(k * e, (k + 1) * e), tr = el('tr'), del = el('button', 'act sec', 'Delete'), td = el('td');
    const sum = vals.reduce((a, x) => a + x, 0);
    carry += sum;
    tr.append(el('td', '', String((k + 1) * e)));
    for (let j = 0; j < e; j++) {
      const cell = el('td');
      if (j < vals.length) {
        const i = k * e + j, c = el('button', 'sc-ring', scRingText(vals[j]));
        c.type = 'button'; c.setAttribute('aria-label', 'Delete arrow ' + (i + 1) + ': ' + (vals[j] ? 'ring ' + vals[j] : 'miss'));
        scRingColor(c, vals[j]);
        c.onclick = () => { sc.shots.splice(i, 1); scIns = i; scRender(); };
        cell.append(c);
      }
      tr.append(cell);
    }
    del.type = 'button'; del.setAttribute('aria-label', 'Delete end ' + (k + 1));
    del.onclick = () => {
      if (!window.confirm('Delete end ' + (k + 1) + '?')) return;
      sc.shots.splice(k * e, e); scIns = -1; scAllow = -1; scRender();
    };
    td.append(del);
    tr.append(el('td', '', String(sum)), el('td', '', String(carry)), td);
    tbl.append(tr);
  }
  const wrap = el('div'); wrap.style.overflowX = 'auto'; wrap.append(tbl);
  box.prepend(wrap);
  if (scIns < 0) { box.append(el('p', 'note', 'Click a ring value in the table to delete that arrow, or Delete to remove a whole end.')); return; }
  const edit = el('div', 'sc-edit'), keep = el('button', 'act sec', 'Just delete');
  keep.type = 'button';
  keep.onclick = () => { scIns = -1; scRender(); };
  edit.append(el('p', 'note', 'Arrow ' + (scIns + 1) + ' deleted. To change it, press the new ring value or click the target: it takes the place of the deleted arrow.'), keep);
  box.append(edit);
}

// Line chart of one value over the sessions (oldest first)
// Returns false and hides the chart while there are fewer than two points
function scChart(id, pts, label, digits) {
  const cv = $(id), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, padL = 44, padR = 12, padT = 22, padB = 24;
  cv.style.display = pts.length < 2 ? 'none' : '';
  const col = getComputedStyle(cv).color || '#888';
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.font = '13px sans-serif';
  ctx.fillText(label, padL, 14);
  if (pts.length < 2) return false;
  const ys = pts.map(p => p.v), lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const x = i => padL + (W - padL - padR) * i / (pts.length - 1), y = v => H - padB - (H - padT - padB) * (v - lo) / span;
  ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.textAlign = 'right'; ctx.fillText(hi.toFixed(digits), padL - 5, padT + 4); ctx.fillText(lo.toFixed(digits), padL - 5, H - padB);
  ctx.textAlign = 'left'; ctx.fillText(pts[0].t, padL, H - 6); ctx.textAlign = 'right'; ctx.fillText(pts[pts.length - 1].t, W - padR, H - 6); ctx.textAlign = 'left';
  ctx.strokeStyle = '#00c98d'; ctx.fillStyle = '#00c98d'; ctx.lineWidth = 2;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p.v)) : ctx.moveTo(x(i), y(p.v)))); ctx.stroke();
  pts.forEach((p, i) => { ctx.beginPath(); ctx.arc(x(i), y(p.v), 3.5, 0, Math.PI * 2); ctx.fill(); });
  return true;
}

function scRenderTrend() {
  const all = scLoadAll(), dists = [...new Set(all.map(s => Number(s.dist)).filter(Number.isFinite))].sort((a, b) => a - b), sel = $('scFilter');
  const cur = sel.value;
  sel.replaceChildren(new Option('All distances', 'all'), ...dists.map(d => new Option(d + ' m', String(d))));
  sel.value = [...sel.options].some(o => o.value === cur) ? cur : 'all';
  const rows = all.filter(s => s.shots.length && (sel.value === 'all' || Number(s.dist) === Number(sel.value)))
    .sort((a, b) => String(a.date).localeCompare(String(b.date))).map(s => ({ t: scShort(s.date), g: scStats(s.shots, s.face) }));
  const pos = rows.filter(r => r.g.np);   // group charts need arrows with a position
  const shown = [
    scChart('scT1', rows.map(r => ({ t: r.t, v: r.g.avg })), 'Average ring', 2),
    scChart('scT2', pos.map(r => ({ t: r.t, v: r.g.r })), 'Group size (cm, lower is better)', 1),
    scChart('scT3', pos.map(r => ({ t: r.t, v: r.g.mpi })), 'MPI deviation from the center (cm, lower is better)', 1)
  ];
  $('scTrendNote').hidden = shown.some(Boolean);
}

function scRenderList() {
  const list = scSorted(), box = $('scList');
  if (!list.length) { toolNote(box, 'No sessions saved yet.'); return; }
  const tbl = el('table'), head = el('tr');
  ['Date', 'Name', 'Distance', 'Arrows', 'Total', 'Average', 'Notes', ''].forEach(t => head.append(el('th', '', t)));
  tbl.append(head);
  for (const s of list) {
    const g = scStats(s.shots, s.face), tr = el('tr', s.id === sc.id ? 'sel' : '');
    [scDate(s.date), s.name || '–', (Number(s.dist) || '–') + ' m', g ? String(g.n) : '0', g ? String(g.total) : '–', g ? g.avg.toFixed(2) : '–', String(s.notes || '–')].forEach(t => tr.append(el('td', '', t)));
    const open = el('button', 'act sec', 'Open'), del = el('button', 'act sec', 'Delete'), td = el('td');
    open.type = del.type = 'button';
    open.onclick = () => scOpenSession(s.id);
    del.onclick = () => scDelete(s.id);
    td.append(open, ' ', del); tr.append(td);
    tbl.append(tr);
  }
  const wrap = el('div'); wrap.style.overflowX = 'auto'; wrap.append(tbl);
  box.replaceChildren(wrap);
}

// The current end has all its arrows (3 or 6) and no new end was started yet
const scEndFull = () => sc.shots.length > 0 && sc.shots.length % parseInt($('scEnd').value, 10) === 0 && sc.shots.length !== scAllow;

function scRender() {
  if (scIns >= sc.shots.length) scIns = -1;   // the deleted arrow was the last one: the next is appended anyway
  $('scNext').disabled = !scEndFull() || sc.shots.length >= SC_MAX_SHOTS;
  scDraw(); scRenderStats(); scPersist();
  $('scInfo').textContent = sc.id ? 'Session from ' + scDate((scLoadAll().find(s => s.id === sc.id) || {}).date) + ' · saved automatically' : 'New session · saved with the first arrow';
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
}

function scNew() {
  sc = { id: null, snap: null, shots: [] };
  scIns = -1; scAllow = -1;
  const m = new Date().getMonth();   // outdoor season 1 April to 30 September: 50 m, otherwise indoor 18 m
  const dist = m >= 3 && m <= 8 ? 50 : 18;
  scFill({ dist, face: SC_FACE[dist] });
  scRender(); scRenderList(); scRenderTrend();
}

function scOpenSession(id, scroll = true) {
  const s = scLoadAll().find(x => x.id === id);
  if (!s) return;
  sc = { id: s.id, snap: s.snap && typeof s.snap === 'object' ? s.snap : null, shots: s.shots.map(p => ({ ...p })) };
  scIns = -1; scAllow = -1;
  scFill(s);
  scRender(); scRenderList();
  if (scroll) $('scCv').scrollIntoView({ block: 'center' });
}

// Every change is stored in the current session right away; a session without arrows is not kept
function scPersist() {
  const list = scLoadAll(), old = sc.id ? list.find(s => s.id === sc.id) : null;
  if (!sc.shots.length) {
    if (old && scSaveAll(list.filter(s => s !== old))) { sc.id = null; scRenderList(); scRenderTrend(); }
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
  scRenderList(); scRenderTrend();
}

function scDelete(id) {
  if (!window.confirm('Delete this training session?')) return;
  if (!scSaveAll(scLoadAll().filter(s => s.id !== id))) return;
  if (sc.id === id) scNew(); else { scRenderList(); scRenderTrend(); }
}

// ---------- Events ----------
// After an arrow was deleted (scIns), the next one takes its place instead of being appended
function scPut(shot) {
  if (scIns >= 0) { sc.shots.splice(scIns, 0, shot); scIns = -1; }
  else if (sc.shots.length >= SC_MAX_SHOTS) { showToast('Maximum ' + SC_MAX_SHOTS + ' arrows per session'); return; }
  else if (scEndFull()) { showToast('End complete: press Next end for a new end'); return; }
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
  b.type = 'button'; b.setAttribute('aria-label', v ? 'Ring ' + v : 'Miss');
  b.onclick = () => scPut({ v });
  $('scRings').append(b);
}
$('scNext').onclick = () => {
  scAllow = sc.shots.length; scRender();
  showToast('End ' + (scAllow / parseInt($('scEnd').value, 10) + 1) + ': place the next arrow');
};
$('scUndo').onclick = () => { sc.shots.pop(); scIns = -1; scRender(); };
$('scClear').onclick = () => { if (sc.shots.length && window.confirm('Remove all arrows of this session?')) { sc.shots = []; scRender(); } };
$('scNew').onclick = scNew;
$('scDelCur').onclick = () => { if (sc.id) scDelete(sc.id); else showToast('Nothing to delete: no arrows yet'); };
$('scName').addEventListener('input', scPersist);
$('scNotes').addEventListener('input', scPersist);
$('scFace').addEventListener('input', scRender);
$('scDist').addEventListener('input', () => {   // 18 m: 40 cm face, 50 m: 122 cm face
  const f = SC_FACE[$('scDist').value];
  if (f) $('scFace').value = String(f);
  scRender();
});
$('scEnd').addEventListener('input', scRender);
$('scFilter').addEventListener('input', scRenderTrend);
// The first time the dialog opens it continues the latest session; a new one is only started with 'New session'
let scStarted = false;
document.querySelectorAll('[data-open="scoreDlg"]').forEach(b => b.addEventListener('click', () => {
  if (!scStarted) {
    scStarted = true;
    const last = scSorted()[0];
    if (last) { scOpenSession(last.id, false); scRenderTrend(); } else scNew();
  } else { scRender(); scRenderList(); scRenderTrend(); }
}));
