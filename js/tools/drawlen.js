'use strict';
// Draw weight and arrow length calculator (dialog). Lengths are entered in inches, mm is shown in the result.
// Uses helpers from app.js ($, el, kv, unitLen) and tools.js (toolVal, toolNote).
const DW_PIVOT_IN = 1.75;   // AMO draw length = nock groove to pivot point + 1.75″
const DW_LBS_PER_IN = 2;    // limb weight changes by about 2 lbs per inch of draw length (reference 28″)
const dwIn = x => x.toFixed(2) + '″ / ' + (x * 25.4).toFixed(0) + ' mm';

function drawlenUpdate() {
  const out = $('dwOut'), w = toolVal('dwW'), dlIn = toolVal('dwDl'), bolt = toolVal('dwBolt'), pivot = toolVal('dwPivot'), target = toolVal('dwTarget');
  if ([w, bolt].some(Number.isNaN) || (Number.isNaN(dlIn) && Number.isNaN(pivot))) { toolNote(out, tr('Enter valid values to see the result.', 'Gib gültige Werte ein, um das Ergebnis zu sehen.')); return; }
  const riser = parseFloat($('dwRiser').value);
  const amo = Number.isNaN(pivot) ? dlIn : pivot + DW_PIVOT_IN;
  const dlCorr = DW_LBS_PER_IN * (amo - 28), riserCorr = 25 - riser;   // +1 lb per inch of riser shorter than 25″
  const sign = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1);
  const rows = [
    [tr('Draw length AMO', 'Auszugslänge AMO'), dwIn(amo) + (Number.isNaN(pivot) ? '' : ' (' + tr('pivot ', 'Pivot ') + pivot.toFixed(2) + '″ + 1.75″)')],
    [tr('Marked limb weight (28″, 25″ riser)', 'Wurfarm-Nennzuggewicht (28″, 25″ Mittelteil)'), w.toFixed(1) + ' lbs'],
    [tr('Draw length correction', 'Auszugslängen-Korrektur'), sign(dlCorr) + ' lbs'],
    [tr('Riser length correction (' + riser + '″ riser)', 'Mittelteil-Korrektur (' + riser + '″ Mittelteil)'), sign(riserCorr) + ' lbs'],
    [tr('Limb bolt adjustment', 'Tillerbolzen-Einstellung'), sign(bolt) + ' lbs'],
    [tr('Expected draw weight', 'Erwartetes Zuggewicht'), (w + dlCorr + riserCorr + bolt).toFixed(1) + ' lbs']
  ];
  if (!Number.isNaN(target)) rows.push([tr('Marked limb weight needed for ', 'Benötigtes Wurfarm-Nenngewicht für ') + target.toFixed(1) + ' lbs', (target - dlCorr - riserCorr - bolt).toFixed(1) + ' lbs']);
  rows.push(
    [tr('Recommended arrow length', 'Empfohlene Pfeillänge'), dwIn(amo + 1) + ' (' + tr('nock groove to end of shaft', 'Nockboden bis Schaftende') + ')'],
    [tr('Range', 'Bereich'), dwIn(amo + 0.5) + (isDe() ? ' bis ' : ' to ') + dwIn(amo + 1.5)]
  );
  kv(out, rows);
  out.append(el('p', 'note', tr('Enter the expected draw weight as "Measured draw weight" in the Bow step to include the riser correction in the flight path. Rather cut the arrow too long than too short: it can always be shortened, and a longer arrow acts weaker (see the Spine calculator). Confirm everything with a scale and a bare shaft test.', 'Trage das erwartete Zuggewicht als „Gemessenes Zuggewicht“ in Schritt 1 ein, um die Mittelteil-Korrektur in der Flugbahn zu berücksichtigen. Pfeile lieber zu lang als zu kurz ablängen.')));
}

['dwW', 'dwDl', 'dwBolt', 'dwPivot', 'dwTarget', 'dwRiser'].forEach(id => $(id).addEventListener('input', drawlenUpdate));
document.querySelectorAll('[data-open="drawDlg"]').forEach(b => b.addEventListener('click', () => {
  const w = parseFloat($('w28') && $('w28').value), dl = parseFloat($('dl') && $('dl').value), rl = $('eqRiserLen') && $('eqRiserLen').value;
  if (Number.isFinite(w)) $('dwW').value = w;
  if (Number.isFinite(dl)) $('dwDl').value = +(unitLen === 'mm' ? dl / 25.4 : dl).toFixed(2);
  if (rl && [...$('dwRiser').options].some(o => o.value === rl)) $('dwRiser').value = rl;
  drawlenUpdate();
}));
