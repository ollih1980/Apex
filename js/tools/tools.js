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
  if ([w, len, pt].some(Number.isNaN)) { toolNote(out, tr('Enter valid values to see the result.', 'Gib gültige Werte ein, um das Ergebnis zu sehen.')); return; }
  const corr = parseFloat($('spLimbs').value) + parseFloat($('spString').value);
  const lenIn = (typeof unitLen !== 'undefined' && unitLen === 'mm') ? len / 25.4 : len;
  const { weff, ideal } = Physics.spineIdeal(w, lenIn, pt, corr);
  const i = STD_SPINES.findIndex(s => s >= ideal), weaker = STD_SPINES[i], next = i >= 0 ? STD_SPINES[i + 1] : undefined;
  const stiffer = i > 0 ? STD_SPINES[i - 1] : i < 0 ? STD_SPINES[STD_SPINES.length - 1] : undefined;
  const rows = [
    [tr('Ideal static spine', 'Idealer statischer Spine'), ideal.toFixed(0)],
    [tr('Recommended spine (slightly weaker)', 'Empfohlener Spine (etwas weicher)'), weaker ? String(weaker) : (isDe() ? 'weicher als ' : 'weaker than ') + STD_SPINES[STD_SPINES.length - 1]],
    [tr('Other standard spines nearby', 'Weitere Standard-Spines in der Nähe'), [stiffer && stiffer + (isDe() ? ' (steifer)' : ' (stiffer)'), next && next + (isDe() ? ' (weicher)' : ' (weaker)')].filter(Boolean).join(' · ') || '–']
  ];
  if (!Number.isNaN(own)) {
    const d = own / ideal - 1;
    rows.push([tr('Your spine ', 'Dein Spine ') + own.toFixed(0), d < -SPINE_TOL ? tr('stiffer than needed', 'steifer als nötig') : d > SPINE_TOL ? tr('weaker than needed', 'weicher als nötig') : tr('matches', 'passt')]);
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
  if (Number.isNaN(len) || Number.isNaN(bal)) toolNote(o1, tr('Enter arrow length and balance point to see the FOC.', 'Gib Pfeillänge und Schwerpunkt ein, um den FOC zu sehen.'));
  else if (bal <= len / 2) kv(o1, [['FOC', Physics.focFromBalance(len, bal).toFixed(1) + ' %' + tr(' (balance point is not in the front half)', ' (Schwerpunkt liegt nicht in der vorderen Hälfte)')]]);
  else kv(o1, [['FOC', Physics.focFromBalance(len, bal).toFixed(1) + ' %']]);

  const S = read();
  if (!S) { toolNote(o2, tr('Fill in the Bow and Arrow steps in BareboWorks first.', 'Fülle zuerst die Schritte Bogen und Pfeil in BareboWorks aus.')); return; }
  if (Number.isNaN(target)) { toolNote(o2, tr('Enter a target FOC between 0 and 30 %.', 'Gib einen Ziel-FOC zwischen 0 und 30 % ein.')); return; }
  const p = Physics.pointForFoc(S.a, target);
  if (p === null) { toolNote(o2, tr('This FOC cannot be reached with this arrow.', 'Dieser FOC kann mit diesem Pfeil nicht erreicht werden.')); return; }
  const m = Physics.arrowMass({ ...S.a, point: p }) * 1000;
  kv(o2, [
    [tr('FOC of your arrow now', 'Aktueller FOC deines Pfeils'), S.foc.toFixed(1) + ' % (' + tr('point ', 'Spitze ') + S.a.point.toFixed(0) + ' gr)'],
    [tr('Point weight for ', 'Spitzengewicht für ') + target + ' %', p.toFixed(0) + ' gr'],
    [tr('Arrow mass with it', 'Pfeilmasse damit'), (m / Physics.GR).toFixed(0) + ' gr / ' + m.toFixed(1) + ' g']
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
  if (Number.isNaN(rawWalk)) { toolNote($('tlOut'), tr('Enter your string walk to see the recommendation.', 'Gib deinen Abgriff ein, um die Empfehlung zu sehen.')); toolNote(out, ''); return; }
  const isMm = typeof unitLen !== 'undefined' && unitLen === 'mm';
  const walkMm = isMm ? rawWalk : rawWalk * 25.4;
  const r0 = Physics.tillerRec(walkMm);
  const rIn = { rec: r0.rec / 25.4, lo: r0.lo / 25.4, hi: r0.hi / 25.4 };
  kv($('tlOut'), [
    [tr('String walk used', 'Verwendeter Abgriff'), walkMm.toFixed(0) + ' mm / ' + (walkMm / 25.4).toFixed(2) + '″'],
    [tr('Recommended tiller', 'Empfohlener Tiller'), inch2(rIn.rec) + ' / ' + mm1(r0.rec) + ' (' + tr('range ', 'Bereich ') + inch2(rIn.lo) + (isDe() ? ' bis ' : ' to ') + inch2(rIn.hi) + ' / ' + mm1(r0.lo) + (isDe() ? ' bis ' : ' to ') + mm1(r0.hi) + ')'],
    [tr('Field / 3D compromise', 'Feld / 3D Kompromiss'), '−0.12 to −0.20″ / −3.0 to −5.0 mm (' + tr('changing distances', 'wechselnde Distanzen') + ')']
  ]);

  const top = toolVal('tlTop'), bottom = toolVal('tlBottom'), cur = toolVal('tlCur');
  const measured = !Number.isNaN(top) && !Number.isNaN(bottom);
  if (!measured && Number.isNaN(cur)) { toolNote(out, tr('Enter the top and bottom distance, or your tiller.', 'Gib oberen und unteren Abstand oder deinen Tiller ein.')); return; }
  const t = measured ? bottom - top : cur;
  const tIn = isMm ? t / 25.4 : t, tMm = isMm ? t : t * 25.4;
  const dIn = rIn.rec - tIn, dMm = r0.rec - tMm;
  const rows = [[measured ? tr('Measured tiller', 'Gemessener Tiller') : tr('Your tiller', 'Dein Tiller'), inch2(tIn) + ' / ' + mm1(tMm)]];
  if (tMm >= r0.lo && tMm <= r0.hi) rows.push([tr('Result', 'Ergebnis'), tr('within the recommended range', 'im empfohlenen Bereich')]);
  else {
    const hIn = Math.abs(dIn) / 2, hMm = Math.abs(dMm) / 2;
    rows.push([tr('Result', 'Ergebnis'), tMm > r0.hi ? tr('too large', 'zu groß') : tr('too small', 'zu klein')]);
    rows.push([tr('Change', 'Anpassung'), measured
      ? (isDe() ? 'Abstand oben ' : 'top distance ') + (dIn > 0 ? '−' : '+') + hIn.toFixed(2) + '″ (' + hMm.toFixed(1) + ' mm), ' + (isDe() ? 'Abstand unten ' : 'bottom distance ') + (dIn > 0 ? '+' : '−') + hIn.toFixed(2) + '″ (' + hMm.toFixed(1) + ' mm)'
      : (dIn > 0 ? tr('increase', 'erhöhen') : tr('reduce', 'verringern')) + tr(' the tiller by ', ' um ') + Math.abs(dIn).toFixed(2) + '″ (' + Math.abs(dMm).toFixed(1) + ' mm)']);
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

// ---------- Feedback ----------
function getFeedbackData() {
  const cat = $('fbCategory') ? $('fbCategory').value : 'general';
  const catText = $('fbCategory') && $('fbCategory').selectedOptions[0] ? $('fbCategory').selectedOptions[0].textContent : cat;
  const rating = $('fbRating') ? $('fbRating').value : '';
  const subject = $('fbSubject') ? $('fbSubject').value.trim() : '';
  const message = $('fbMessage') ? $('fbMessage').value.trim() : '';
  const includeDiag = $('fbIncludeDiag') ? $('fbIncludeDiag').checked : true;

  let diagText = '';
  if (includeDiag) {
    const theme = document.documentElement.dataset.theme || 'auto';
    const lang = (window.I18n && window.I18n.lang) ? window.I18n.lang : 'en';
    const unit = localStorage.getItem('blankbogen.unit') || 'inch';
    diagText = `\n\n--- Diagnostics ---\nApp: BareboWorks 1.8.0\nUser Agent: ${navigator.userAgent}\nViewport: ${window.innerWidth}x${window.innerHeight} (Screen ${screen.width}x${screen.height})\nTheme: ${theme}\nLanguage: ${lang}\nUnit: ${unit}`;
  }

  const fullSubject = subject ? `[BareboWorks] ${subject}` : `[Feedback - ${catText}] BareboWorks`;
  let fullBody = `Category: ${catText}\n`;
  if (rating) fullBody += `Rating: ${rating}/5\n`;
  fullBody += `\n${message}`;
  if (diagText) fullBody += diagText;

  return { cat, catText, rating, subject: fullSubject, message, fullBody };
}

function feedbackSendEmail() {
  const data = getFeedbackData();
  if (!data.message) {
    if (typeof showToast === 'function') showToast(I18n.t('fbPleaseEnterMessage'));
    return;
  }
  const mailto = `mailto:oliver.hoffmann@gmail.com?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(data.fullBody)}`;
  window.location.href = mailto;
}

function feedbackOpenGithub() {
  const data = getFeedbackData();
  const title = encodeURIComponent(data.subject);
  const body = encodeURIComponent(data.fullBody || 'Feedback details:');
  const url = `https://github.com/ollih1980/BareboWorks/issues/new?title=${title}&body=${body}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function feedbackCopy() {
  const data = getFeedbackData();
  if (!data.message) {
    if (typeof showToast === 'function') showToast(I18n.t('fbPleaseEnterMessage'));
    return;
  }
  const fullText = `Subject: ${data.subject}\n\n${data.fullBody}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(fullText).then(() => {
      if (typeof showToast === 'function') showToast(I18n.t('fbCopied'));
    }).catch(() => fallbackCopy(fullText));
  } else {
    fallbackCopy(fullText);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    if (typeof showToast === 'function') showToast(I18n.t('fbCopied'));
  } catch (e) {}
  document.body.removeChild(ta);
}

if ($('fbMailBtn')) $('fbMailBtn').addEventListener('click', feedbackSendEmail);
if ($('fbGithubBtn')) $('fbGithubBtn').addEventListener('click', feedbackOpenGithub);
if ($('fbCopyBtn')) $('fbCopyBtn').addEventListener('click', feedbackCopy);