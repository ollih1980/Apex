'use strict';
// Arrow weight & speed calculator (dialog). Weights come from the Arrow step, the energy from the Bow step.
// Uses read() from app.js, Physics, and toolVal / toolNote from tools.js.
const AR_FPS = 3.28084;
const arSpeedText = v => v.toFixed(1) + ' m/s / ' + (v * AR_FPS).toFixed(0) + ' fps';

function arrowUpdate() {
  const out = $('arOut'), tbl = $('arTable'), S = read();
  if (!S) { toolNote(out, 'Fill in the Bow and Arrow steps in BareboWorks first.'); tbl.replaceChildren(); return; }
  const GR = Physics.GR, a = S.a, b = S.b, drawLbs = S.L.W / 4.44822;
  const m0 = Physics.arrowMass(a);
  // Efficiency: from the speed measured in step 2, from the speed entered here, or the estimate of step 1
  let eta = b.vmeas > 0 ? S.etaEff : b.eta, basis = b.vmeas > 0 ? 'calibrated with the speed measured in step 2' : 'estimate from step 1';
  const raw = toolVal('arMeas');
  let measured = null;
  if (!Number.isNaN(raw)) {
    const v = $('arUnit').value === 'fps' ? raw / AR_FPS : raw;
    if (v >= 20 && v <= 120) {
      measured = v;
      eta = 0.5 * (m0 + b.ms / 3000 + b.ml / 1000) * v * v / S.L.E;
      basis = 'calibrated with the speed entered here';
    } else $('arMeas').classList.add('bad');
  }
  const calc = aa => {
    const m = Physics.arrowMass(aa), v = Physics.launchSpeed({ ...b, eta, vmeas: 0 }, m).v;
    return { m, v, ke: 0.5 * m * v * v, p: m * v, gr: m * 1000 / GR, foc: Physics.focPct(aa) };
  };
  const r = calc(a);

  const parts = [
    ['Shaft (' + a.gpi + ' gr/″ × ' + a.len.toFixed(2) + '″)', a.gpi * a.len], ['Point', a.point], ['Insert / pin', a.insert],
    ['Nock', a.nock], ['Wrap / lacquer', a.wrap], ['Fletching (' + a.fn + ' ×)', a.fn * a.fm / GR]
  ];
  const rows = parts.map(([k, gr]) => [k, gr.toFixed(1) + ' gr / ' + (gr * GR).toFixed(2) + ' g · ' + (gr / r.gr * 100).toFixed(0) + ' %']);
  rows.push(
    ['Total arrow weight', r.gr.toFixed(0) + ' gr / ' + (r.m * 1000).toFixed(1) + ' g'],
    ['Grains per pound of draw weight', (r.gr / drawLbs).toFixed(1) + ' gr/lb (draw weight ' + drawLbs.toFixed(1) + ' lbs)'],
    ['FOC', r.foc.toFixed(1) + ' %'],
    ['Arrow speed', arSpeedText(r.v)],
    ['Kinetic energy', r.ke.toFixed(1) + ' J / ' + (r.ke * 0.737562).toFixed(1) + ' ft·lbf'],
    ['Momentum', r.p.toFixed(3) + ' kg·m/s'],
    ['Efficiency used', eta.toFixed(3) + ' (' + basis + ')']
  );
  if (measured !== null) rows.push(['Model speed without your measurement', arSpeedText(Physics.launchSpeed({ ...b, vmeas: 0 }, m0).v)]);
  kv(out, rows);
  if (eta > 1) out.append(el('p', 'note', 'The efficiency is above 1: check the measured speed, the draw weight and the brace height.'));

  // The same arrow with other point weights
  const base = Math.round(a.point / 5) * 5, pts = [-40, -20, 0, 20, 40, 60, 80].map(d => base + d).filter(p => p >= 40 && p <= 300);
  const t = el('table'), head = el('tr');
  ['Point', 'Weight', 'FOC', 'Speed', 'Energy', 'Momentum'].forEach(h => head.append(el('th', '', h)));
  t.append(head);
  for (const p of pts) {
    const q = calc({ ...a, point: p }), tr = el('tr', p === base ? 'sel' : '');
    [p + ' gr', q.gr.toFixed(0) + ' gr', q.foc.toFixed(1) + ' %', q.v.toFixed(1) + ' m/s / ' + (q.v * AR_FPS).toFixed(0) + ' fps', q.ke.toFixed(1) + ' J', q.p.toFixed(3)].forEach(x => tr.append(el('td', '', x)));
    t.append(tr);
  }
  const wrap = el('div'); wrap.style.overflowX = 'auto'; wrap.append(t);
  tbl.replaceChildren(wrap);
}

['arMeas', 'arUnit'].forEach(id => $(id).addEventListener('input', arrowUpdate));
document.querySelectorAll('[data-open="arrowDlg"]').forEach(b => b.addEventListener('click', arrowUpdate));
