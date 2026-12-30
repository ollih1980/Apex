'use strict';
// Draw weight and arrow length calculator (dialog). Lengths are entered in inches, mm is shown in the result.
// Uses helpers from app.js ($, el, kv, unitLen) and tools.js (toolVal, toolNote).
const DW_PIVOT_IN = 1.75;   // AMO draw length = nock groove to pivot point + 1.75″
const DW_LBS_PER_IN = 2;    // limb weight changes by about 2 lbs per inch of draw length (reference 28″)
const dwIn = x => x.toFixed(2) + '″ / ' + (x * 25.4).toFixed(0) + ' mm';

function drawlenUpdate() {
  const out = $('dwOut'), w = toolVal('dwW'), dlIn = toolVal('dwDl'), bolt = toolVal('dwBolt'), pivot = toolVal('dwPivot'), target = toolVal('dwTarget');
  if ([w, bolt].some(Number.isNaN) || (Number.isNaN(dlIn) && Number.isNaN(pivot))) { toolNote(out, 'Enter valid values to see the result.'); return; }
  const riser = parseFloat($('dwRiser').value);
  const amo = Number.isNaN(pivot) ? dlIn : pivot + DW_PIVOT_IN;
  const dlCorr = DW_LBS_PER_IN * (amo - 28), riserCorr = 25 - riser;   // +1 lb per inch of riser shorter than 25″
  const sign = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1);
  const rows = [
    ['Draw length AMO', dwIn(amo) + (Number.isNaN(pivot) ? '' : ' (pivot ' + pivot.toFixed(2) + '″ + 1.75″)')],
    ['Marked limb weight (28″, 25″ riser)', w.toFixed(1) + ' lbs'],
    ['Draw length correction', sign(dlCorr) + ' lbs'],
    ['Riser length correction (' + riser + '″ riser)', sign(riserCorr) + ' lbs'],
    ['Limb bolt adjustment', sign(bolt) + ' lbs'],
    ['Expected draw weight', (w + dlCorr + riserCorr + bolt).toFixed(1) + ' lbs']
  ];
  if (!Number.isNaN(target)) rows.push(['Marked limb weight needed for ' + target.toFixed(1) + ' lbs', (target - dlCorr - riserCorr - bolt).toFixed(1) + ' lbs']);
  rows.push(
    ['Recommended arrow length', dwIn(amo + 1) + ' (nock groove to end of shaft)'],
    ['Range', dwIn(amo + 0.5) + ' to ' + dwIn(amo + 1.5)]
  );
  kv(out, rows);
  out.append(el('p', 'note', 'Enter the expected draw weight as "Measured draw weight" in the Bow step to include the riser correction in the flight path. Rather cut the arrow too long than too short: it can always be shortened, and a longer arrow acts weaker (see the Spine calculator). Confirm everything with a scale and a bare shaft test.'));
}

['dwW', 'dwDl', 'dwBolt', 'dwPivot', 'dwTarget', 'dwRiser'].forEach(id => $(id).addEventListener('input', drawlenUpdate));
document.querySelectorAll('[data-open="drawDlg"]').forEach(b => b.addEventListener('click', () => {
  const w = parseFloat($('w28') && $('w28').value), dl = parseFloat($('dl') && $('dl').value), rl = $('eqRiserLen') && $('eqRiserLen').value;
  if (Number.isFinite(w)) $('dwW').value = w;
  if (Number.isFinite(dl)) $('dwDl').value = +(unitLen === 'mm' ? dl / 25.4 : dl).toFixed(2);
  if (rl && [...$('dwRiser').options].some(o => o.value === rl)) $('dwRiser').value = rl;
  drawlenUpdate();
}));
