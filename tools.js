'use strict';
// Spine and FOC calculators (dialogs). Uses helpers from app.js ($, el, kv, read) and Physics.
const STD_SPINES = [250, 300, 340, 400, 450, 500, 550, 600, 650, 700, 750, 800, 900, 1000, 1100, 1200];
const SPINE_TOL = 0.08;   // shaft within ±8 % of the ideal spine counts as matching

// Value of a number input if it is within its min/max, otherwise NaN (and the field is marked)
function toolVal(id) {
  const i = $(id), raw = i.value.trim(), x = parseFloat(raw);
  const ok = Number.isFinite(x) && x >= parseFloat(i.min) && x <= parseFloat(i.max);
  i.classList.toggle('bad', !ok && raw !== '');
  return ok ? x : NaN;
}

const toolNote = (box, text) => box.replaceChildren(el('p', 'note', text));

// ---------- Spine ----------
function spineUpdate() {
  const w = toolVal('spW'), len = toolVal('spLen'), pt = toolVal('spPt'), own = toolVal('spSpine'), out = $('spOut');
  if ([w, len, pt].some(Number.isNaN)) { toolNote(out, 'Enter valid values to see the result.'); return; }
  const { weff, ideal } = Physics.spineIdeal(w, len, pt);
  const stiffer = STD_SPINES.filter(s => s <= ideal).pop(), weaker = STD_SPINES.find(s => s >= ideal);
  const rows = [
    ['Effective draw weight', weff.toFixed(1) + ' lbs'],
    ['Ideal static spine', ideal.toFixed(0)],
    ['Nearest standard spines', [stiffer, weaker].filter(Boolean).filter((s, k, a) => a.indexOf(s) === k).join(' / ')]
  ];
  if (!Number.isNaN(own)) {
    const d = own / ideal - 1;
    rows.push(['Your spine ' + own.toFixed(0), d < -SPINE_TOL ? 'stiffer than needed' : d > SPINE_TOL ? 'weaker than needed' : 'matches']);
  }
  kv(out, rows);
}

function spineOpen() {
  const S = read();
  if (S) { $('spW').value = (S.L.W / 4.44822).toFixed(1); $('spLen').value = S.v.len; $('spPt').value = S.v.point; $('spSpine').value = S.v.spine; }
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
  if (!S) { toolNote(o2, 'Fill in the Bow and Arrow steps in Apex first.'); return; }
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

['spW', 'spLen', 'spPt', 'spSpine'].forEach(id => $(id).addEventListener('input', spineUpdate));
['focLen', 'focBal', 'focTarget'].forEach(id => $(id).addEventListener('input', focUpdate));
document.querySelector('[data-open="spineDlg"]').addEventListener('click', spineOpen);
document.querySelector('[data-open="focDlg"]').addEventListener('click', focOpen);

// ---------- Tiller ----------
const mm1 = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1) + ' mm';

function tillerUpdate() {
  const grip = $('eqGrip').value, nockRaw = toolVal('eqNock'), nock = Number.isNaN(nockRaw) ? 8 : nockRaw, bl = equipBowLength();
  const r = Physics.tillerRec(grip, nock, bl);
  kv($('tlOut'), [
    ['String hand', grip === 'three' ? 'Three under' : 'Split fingers'],
    ['Nocking point height', nock + ' mm'],
    ['Bow length', bl + '″'],
    ['Recommended tiller', mm1(r.rec) + ' (range ' + mm1(r.lo) + ' to ' + mm1(r.hi) + ')']
  ]);

  const top = toolVal('tlTop'), bottom = toolVal('tlBottom'), cur = toolVal('tlCur'), out = $('tlCheck');
  const measured = !Number.isNaN(top) && !Number.isNaN(bottom);
  if (!measured && Number.isNaN(cur)) { toolNote(out, 'Enter the top and bottom distance, or your tiller.'); return; }
  const t = measured ? top - bottom : cur, d = r.rec - t;
  const rows = [[measured ? 'Measured tiller' : 'Your tiller', mm1(t)]];
  if (t >= r.lo && t <= r.hi) rows.push(['Result', 'within the recommended range']);
  else {
    const h = Math.abs(d) / 2;
    rows.push(['Result', t > r.hi ? 'too large' : 'too small']);
    rows.push(['Change', measured
      ? 'top distance ' + (d > 0 ? '+' : '−') + h.toFixed(1) + ' mm, bottom distance ' + (d > 0 ? '−' : '+') + h.toFixed(1) + ' mm'
      : (d > 0 ? 'increase' : 'reduce') + ' the tiller by ' + Math.abs(d).toFixed(1) + ' mm']);
  }
  kv(out, rows);
}

function tillerOpen() {
  const S = read();
  if (S) $('tlCur').value = S.v.tiller;
  $('tlTop').value = ''; $('tlBottom').value = '';
  tillerUpdate();
}

['tlTop', 'tlBottom', 'tlCur'].forEach(id => $(id).addEventListener('input', tillerUpdate));
['eqGrip', 'eqNock', 'eqRiserLen', 'eqLimbLen'].forEach(id => $(id).addEventListener('input', tillerUpdate));
document.querySelector('[data-open="tillerDlg"]').addEventListener('click', tillerOpen);
document.querySelector('[data-open="equipDlg"]').addEventListener('click', renderEquip);