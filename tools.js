'use strict';
// Spine and FOC calculators (dialogs). Uses helpers from app.js ($, el, kv, read) and Physics.
const STD_SPINES = [250, 300, 340, 400, 450, 470, 500, 550, 600, 650, 700, 750, 800, 900, 1000, 1100, 1200];
const SPINE_TOL = 0.08;   // shaft within ±8 % of the ideal spine counts as matching

// Value of a number input if it is within its min/max, otherwise NaN (and the field is marked)
function toolVal(id) {
  const i = $(id);
  if (!i) return NaN;
  const raw = i.value.trim().replace(',', '.');
  const x = parseFloat(raw);
  const min = parseFloat(i.min), max = parseFloat(i.max);
  const ok = Number.isFinite(x) && (Number.isNaN(min) || x >= min) && (Number.isNaN(max) || x <= max);
  i.classList.toggle('bad', !ok && raw !== '');
  return ok ? x : NaN;
}

const toolNote = (box, text) => box.replaceChildren(el('p', 'note', text));

// ---------- Spine ----------
function spineUpdate() {
  const w = toolVal('spW'), len = toolVal('spLen'), pt = toolVal('spPt'), own = toolVal('spSpine'), out = $('spOut');
  if ([w, len, pt].some(Number.isNaN)) { toolNote(out, 'Enter valid values to see the result.'); return; }
  const corr = parseFloat($('spLimbs').value) + parseFloat($('spString').value);
  const lenIn = (typeof unitLen !== 'undefined' && unitLen === 'mm') ? len / 25.4 : len;
  const { weff, ideal } = Physics.spineIdeal(w, lenIn, pt, corr);
  const i = STD_SPINES.findIndex(s => s >= ideal), weaker = STD_SPINES[i], next = i >= 0 ? STD_SPINES[i + 1] : undefined;
  const stiffer = i > 0 ? STD_SPINES[i - 1] : i < 0 ? STD_SPINES[STD_SPINES.length - 1] : undefined;
  const rows = [
    ['Ideal static spine', ideal.toFixed(0)],
    ['Recommended spine (slightly weaker)', weaker ? String(weaker) : 'weaker than ' + STD_SPINES[STD_SPINES.length - 1]],
    ['Other standard spines nearby', [stiffer && stiffer + ' (stiffer)', next && next + ' (weaker)'].filter(Boolean).join(' · ') || '–']
  ];
  if (!Number.isNaN(own)) {
    const d = own / ideal - 1;
    rows.push(['Your spine ' + own.toFixed(0), d < -SPINE_TOL ? 'stiffer than needed' : d > SPINE_TOL ? 'weaker than needed' : 'matches']);
  }
  kv(out, rows);
}

function spineOpen() {
  const S = read();
  if (S) {
    $('spW').value = (S.L.W / 4.44822).toFixed(1); $('spLen').value = S.v.len; $('spSpine').value = S.v.spine;
    $('spPt').value = S.v.point + Math.max(0, S.v.insert - 25);   // inserts above 25 gr count as point weight
  }
  $('spString').value = $('eqStringMat').value === 'dacron' ? '-4' : '0';
  $('spLimbs').value = ['wood', 'glassfoam', 'solidwood'].includes($('eqLimbType').value) ? '-5' : '0';
  spineUpdate();
}
// ---------- FOC ----------
function focUpdate() {
  const len = toolVal('focLen'), bal = toolVal('focBal'), target = toolVal('focTarget');
  const o1 = $('focOut1'), o2 = $('focOut2');
  if (Number.isNaN(len) || Number.isNaN(bal)) toolNote(o1, 'Enter arrow length and balance point to see the FOC.');
  else if (bal <= len / 2) kv(o1, [['FOC', Physics.focFromBalance(len, bal).toFixed(1) + ' % (balance point is not in the front half)']]);
  else kv(o1, [['FOC', Physics.focFromBalance(len, bal).toFixed(1) + ' %']]);

  const S = read();
  if (!S) { toolNote(o2, 'Fill in the Bow and Arrow steps in BareboWorks first.'); return; }
  if (Number.isNaN(target)) { toolNote(o2, 'Enter a target FOC between 0 and 30 %.'); return; }
  const p = Physics.pointForFoc(S.a, target);
  if (p === null) { toolNote(o2, 'This FOC cannot be reached with this arrow.'); return; }
  const m = Physics.arrowMass({ ...S.a, point: p }) * 1000;
  kv(o2, [
    ['FOC of your arrow now', S.foc.toFixed(1) + ' % (point ' + S.a.point.toFixed(0) + ' gr)'],
    ['Point weight for ' + target + ' %', p.toFixed(0) + ' gr'],
    ['Arrow mass with it', (m / Physics.GR).toFixed(0) + ' gr / ' + m.toFixed(1) + ' g']
  ]);
}

function focOpen() {
  const S = read();
  if (S) $('focLen').value = S.v.len;
  focUpdate();
}

['spW', 'spLen', 'spPt', 'spSpine', 'spLimbs', 'spString'].forEach(id => $(id).addEventListener('input', spineUpdate));
['focLen', 'focBal', 'focTarget'].forEach(id => $(id).addEventListener('input', focUpdate));
document.querySelectorAll('[data-open="spineDlg"]').forEach(b => b.addEventListener('click', spineOpen));
document.querySelectorAll('[data-open="focDlg"]').forEach(b => b.addEventListener('click', focOpen));

// ---------- Tiller ----------
// Tiller = bottom distance minus top distance (string to limb pocket): a larger top distance is negative.
// The string walk is entered in mm; tiller values are shown in inches and mm
const inch2 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2) + '″';
const mm1 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1) + ' mm';

// String walk (mm) from BareboWorks for the target distance in the tiller dialog; 0 if only a gap is possible there
function tillerWalkFromDist() {
  const S = read(), D = toolVal('tlDist');
  if (!S || Number.isNaN(D)) return;
  const r = Physics.analyse(S.G, D);
  $('tlWalk').value = r && r.walk > 0 ? (typeof unitLen !== 'undefined' && unitLen === 'mm' ? (r.walk * 1000).toFixed(0) : (r.walk / 0.0254).toFixed(2)) : '0';
}

function tillerUpdate() {
  const rawWalk = toolVal('tlWalk'), out = $('tlCheck');
  if (Number.isNaN(rawWalk)) { toolNote($('tlOut'), 'Enter your string walk to see the recommendation.'); toolNote(out, ''); return; }
  const isMm = typeof unitLen !== 'undefined' && unitLen === 'mm';
  const walkMm = isMm ? rawWalk : rawWalk * 25.4;
  const r0 = Physics.tillerRec(walkMm);
  const rIn = { rec: r0.rec / 25.4, lo: r0.lo / 25.4, hi: r0.hi / 25.4 };
  kv($('tlOut'), [
    ['String walk used', walkMm.toFixed(0) + ' mm / ' + (walkMm / 25.4).toFixed(2) + '″'],
    ['Recommended tiller', inch2(rIn.rec) + ' / ' + mm1(r0.rec) + ' (range ' + inch2(rIn.lo) + ' to ' + inch2(rIn.hi) + ' / ' + mm1(r0.lo) + ' to ' + mm1(r0.hi) + ')'],
    ['Field / 3D compromise', '−0.12 to −0.20″ / −3.0 to −5.0 mm (changing distances)']
  ]);

  const top = toolVal('tlTop'), bottom = toolVal('tlBottom'), cur = toolVal('tlCur');
  const measured = !Number.isNaN(top) && !Number.isNaN(bottom);
  if (!measured && Number.isNaN(cur)) { toolNote(out, 'Enter the top and bottom distance, or your tiller.'); return; }
  const t = measured ? bottom - top : cur;
  const tIn = isMm ? t / 25.4 : t, tMm = isMm ? t : t * 25.4;
  const dIn = rIn.rec - tIn, dMm = r0.rec - tMm;
  const rows = [[measured ? 'Measured tiller' : 'Your tiller', inch2(tIn) + ' / ' + mm1(tMm)]];
  if (tMm >= r0.lo && tMm <= r0.hi) rows.push(['Result', 'within the recommended range']);
  else {
    const hIn = Math.abs(dIn) / 2, hMm = Math.abs(dMm) / 2;
    rows.push(['Result', tMm > r0.hi ? 'too large' : 'too small']);
    rows.push(['Change', measured
      ? 'top distance ' + (dIn > 0 ? '−' : '+') + hIn.toFixed(2) + '″ (' + hMm.toFixed(1) + ' mm), bottom distance ' + (dIn > 0 ? '+' : '−') + hIn.toFixed(2) + '″ (' + hMm.toFixed(1) + ' mm)'
      : (dIn > 0 ? 'increase' : 'reduce') + ' the tiller by ' + Math.abs(dIn).toFixed(2) + '″ (' + Math.abs(dMm).toFixed(1) + ' mm)']);
  }
  kv(out, rows);
}

function tillerOpen() {
  const S = read();
  if (S) $('tlCur').value = S.v.tillerIn;
  const D = parseFloat($('dist').value);
  if (D >= 5 && D <= 100) $('tlDist').value = D;
  $('tlTop').value = ''; $('tlBottom').value = '';
  tillerWalkFromDist();
  tillerUpdate();
}

$('tlDist').addEventListener('input', () => { tillerWalkFromDist(); tillerUpdate(); });
['tlWalk', 'tlTop', 'tlBottom', 'tlCur'].forEach(id => $(id).addEventListener('input', tillerUpdate));
document.querySelectorAll('[data-open="tillerDlg"]').forEach(b => b.addEventListener('click', tillerOpen));
document.querySelectorAll('[data-open="equipDlg"]').forEach(b => b.addEventListener('click', renderEquip));