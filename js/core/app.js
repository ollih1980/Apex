'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SLOW = 0.3;                                   // slow-motion factor of the animation
const OPTIONAL = ['wmeas', 'vmeas', 'calw', 'cald', 'eqNockIn'];  // fields that may stay empty
const NOCK_K = 0.5;   // share of the nocking point tilt that shows in the string walk (fitted to two arrows with a known real string walk)
const TABLE_D = [10, 15, 18, 20, 25, 30, 35, 40, 50, 60, 70];
const FLETCH = { vane2: [3, 50, 12, 7], vane15: [3, 38, 9, 5], feder3: [3, 76, 12, 4], feder4: [3, 100, 14, 5.5], feder5: [3, 125, 15, 7] };
const FLETCH_KEYS = [...Object.keys(FLETCH), 'custom'];

const LEN_FIELDS = {
  dl: {
    in: { label: 'Draw length AMO (″)', labelDe: 'Auszugslänge AMO (″)', min: 20, max: 36, step: 0.25, def: 28 },
    mm: { label: 'Draw length AMO (mm)', labelDe: 'Auszugslänge AMO (mm)', min: 500, max: 920, step: 1, def: 711 }
  },
  bhIn: {
    in: { label: 'Brace height (″)', labelDe: 'Standhöhe (″)', min: 6, max: 12, step: 0.05, def: 8.25 },
    mm: { label: 'Brace height (mm)', labelDe: 'Standhöhe (mm)', min: 150, max: 310, step: 1, def: 210 }
  },
  tillerIn: {
    in: { label: 'Tiller (″)', labelDe: 'Tiller (″)', min: -1, max: 1, step: 0.01, def: 0 },
    mm: { label: 'Tiller (mm)', labelDe: 'Tiller (mm)', min: -25, max: 25, step: 0.5, def: 0 }
  },
  len: {
    in: { label: 'Arrow length (″)', labelDe: 'Pfeillänge (″)', min: 20, max: 34, step: 0.25, def: 29 },
    mm: { label: 'Arrow length (mm)', labelDe: 'Pfeillänge (mm)', min: 500, max: 870, step: 1, def: 737 }
  },
  eqNockIn: {
    in: { label: 'Nocking point height (″ above 90°, optional)', labelDe: 'Nockpunkthöhe (″ über 90°, optional)', min: 0, max: 1, step: 0.01, def: '' },
    mm: { label: 'Nocking point height (mm above 90°, optional)', labelDe: 'Nockpunkthöhe (mm über 90°, optional)', min: 0, max: 25, step: 0.5, def: '' }
  },
  spLen: {
    in: { label: 'Arrow length (″)', labelDe: 'Pfeillänge (″)', min: 20, max: 34, step: 0.25, def: 29 },
    mm: { label: 'Arrow length (mm)', labelDe: 'Pfeillänge (mm)', min: 500, max: 870, step: 1, def: 737 }
  },
  focLen: {
    in: { label: 'Arrow length (″)', labelDe: 'Pfeillänge (″)', min: 20, max: 34, step: 0.25, def: 29 },
    mm: { label: 'Arrow length (mm)', labelDe: 'Pfeillänge (mm)', min: 500, max: 870, step: 1, def: 737 }
  },
  focBal: {
    in: { label: 'Balance point from nock groove (″)', labelDe: 'Schwerpunkt ab Nockboden (″)', min: 10, max: 30, step: 0.1, def: '' },
    mm: { label: 'Balance point from nock groove (mm)', labelDe: 'Schwerpunkt ab Nockboden (mm)', min: 250, max: 760, step: 1, def: '' }
  },
  tlTop: {
    in: { label: 'Distance top (″)', labelDe: 'Abstand oben (″)', min: 2, max: 16, step: 0.01, def: '' },
    mm: { label: 'Distance top (mm)', labelDe: 'Abstand oben (mm)', min: 50, max: 400, step: 0.5, def: '' }
  },
  tlBottom: {
    in: { label: 'Distance bottom (″)', labelDe: 'Abstand unten (″)', min: 2, max: 16, step: 0.01, def: '' },
    mm: { label: 'Distance bottom (mm)', labelDe: 'Abstand unten (mm)', min: 50, max: 400, step: 0.5, def: '' }
  },
  tlCur: {
    in: { label: 'Or: tiller already known (″)', labelDe: 'Oder: Tiller bereits bekannt (″)', min: -1, max: 1, step: 0.01, def: 0 },
    mm: { label: 'Or: tiller already known (mm)', labelDe: 'Oder: Tiller bereits bekannt (mm)', min: -25, max: 25, step: 0.5, def: 0 }
  },
  calw: {
    in: { label: 'Calibration: your real string walk (″, optional)', labelDe: 'Kalibrierung: dein realer Abgriff (″, optional)', min: 0, max: 6, step: 0.05, def: '' },
    mm: { label: 'Calibration: your real string walk (mm, optional)', labelDe: 'Kalibrierung: dein realer Abgriff (mm, optional)', min: 0, max: 150, step: 0.5, def: '' }
  },
  grip: {
    in: { label: 'Own string walk (″)', labelDe: 'Eigener Abgriff (″)', min: -1, max: 6, step: 0.05, def: 0 },
    mm: { label: 'Own string walk (mm)', labelDe: 'Eigener Abgriff (mm)', min: -20, max: 150, step: 0.5, def: 0 }
  },
  tlWalk: {
    in: { label: 'String walk (″)', labelDe: 'Abgriff (″)', min: 0, max: 6, step: 0.05, def: 0 },
    mm: { label: 'String walk (mm)', labelDe: 'Abgriff (mm)', min: 0, max: 150, step: 0.5, def: 0 }
  },
  dia: {
    in: { label: 'Shaft outer diameter (″)', labelDe: 'Schaft-Außendurchmesser (″)', min: 0.12, max: 0.5, step: 0.005, def: 0.244 },
    mm: { label: 'Shaft outer diameter (mm)', labelDe: 'Schaft-Außendurchmesser (mm)', min: 3, max: 12, step: 0.05, def: 6.2 }
  },
  fl: {
    in: { label: 'Fletching length (″)', labelDe: 'Befiederungslänge (″)', min: 0.75, max: 6, step: 0.05, def: 1.97 },
    mm: { label: 'Fletching length (mm)', labelDe: 'Befiederungslänge (mm)', min: 20, max: 150, step: 1, def: 50 }
  },
  fh: {
    in: { label: 'Fletching height (″)', labelDe: 'Befiederungshöhe (″)', min: 0.2, max: 1.0, step: 0.02, def: 0.47 },
    mm: { label: 'Fletching height (mm)', labelDe: 'Befiederungshöhe (mm)', min: 5, max: 25, step: 0.5, def: 12 }
  },
  hgt: {
    in: { label: 'Body height (″)', labelDe: 'Körpergröße (″)', min: 55, max: 85, step: 0.5, def: 68.9 },
    mm: { label: 'Body height (cm)', labelDe: 'Körpergröße (cm)', min: 140, max: 210, step: 1, def: 175 }
  },
  gapAim: {
    in: { label: 'Aiming point below center (″, negative = above)', labelDe: 'Zielpunkt unter Zentrum (″, negativ = darüber)', min: -240, max: 120, step: 0.5, def: 0 },
    mm: { label: 'Aiming point below center (cm, negative = above)', labelDe: 'Zielpunkt unter Zentrum (cm, negativ = darüber)', min: -600, max: 300, step: 1, def: 0 }
  }
};

let unitLen = 'in';
try { unitLen = localStorage.getItem('blankbogen.unit.len') || 'in'; } catch (e) {}

const isDe = () => Boolean(window.I18n && window.I18n.lang === 'de');
const tr = (en, de) => isDe() ? de : en;

function setUnitLen(unit, convert = true) {
  const oldUnit = unitLen;
  unitLen = unit;
  try { localStorage.setItem('blankbogen.unit.len', unit); } catch (e) {}
  const uPrefix = isDe() ? 'Einheit: ' : 'Unit: ';
  for (const id of ['unitBtn', 'dlgUnitBtn']) if ($(id)) $(id).textContent = uPrefix + (unit === 'mm' ? 'mm' : '″');
  for (const [id, cfg] of Object.entries(LEN_FIELDS)) {
    const inp = $(id);
    if (!inp) continue;
    const c = cfg[unit];
    inp.min = c.min; inp.max = c.max; inp.step = c.step;
    const span = inp.closest('label')?.querySelector(':scope > span');
    if (span) span.textContent = isDe() && c.labelDe ? c.labelDe : c.label;
    if (convert && oldUnit !== unit) {
      const raw = inp.value.trim();
      if (raw !== '') {
        const val = parseFloat(raw);
        if (Number.isFinite(val)) {
          if (id === 'hgt' || id === 'gapAim') {
            inp.value = unit === 'mm' ? +(val * 2.54).toFixed(0) : +(val / 2.54).toFixed(1);
          } else {
            const dec = (id === 'dia' || id === 'fh') ? 3 : 2;
            inp.value = unit === 'mm' ? +(val * 25.4).toFixed(1) : +(val / 25.4).toFixed(dec);
          }
        }
      }
    }
  }
  STEPS.slice(0, 3).forEach(st => {
    st.fields.forEach(f => {
      if (LEN_FIELDS[f[0]]) {
        const c = LEN_FIELDS[f[0]][unit];
        f[1] = c.label; f[3] = c.min; f[4] = c.max; f[5] = c.step;
      }
    });
  });
  update(false);
  if (typeof spineUpdate === 'function') spineUpdate();
  if (typeof focUpdate === 'function') focUpdate();
  if (typeof tillerUpdate === 'function') tillerUpdate();
}

let toastTimer = null;
function showToast(msg) {
  const t = $('toast');
  if (!t) return;
  t.textContent = msg;
  // Re-open as popover so the toast sits above an open modal dialog (top layer)
  if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); }
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 1800);
}

function convertValue(inp) {
  const raw = inp.value.trim();
  if (raw === '') return;
  const val = parseFloat(raw);
  if (!Number.isFinite(val)) return;
  let converted, fromUnit, toUnit;
  const id = inp.id;
  if (id === 'hgt' || id === 'gapAim') {
    if (val < 100) {
      converted = +(val * 2.54).toFixed(0);
      fromUnit = '″'; toUnit = 'cm';
    } else {
      converted = +(val / 2.54).toFixed(1);
      fromUnit = 'cm'; toUnit = '″';
    }
  } else if (['w28', 'wmeas', 'spW'].includes(id)) {
    if (val < 25) {
      converted = +(val * 2.20462).toFixed(1);
      fromUnit = ' kg'; toUnit = ' lbs';
    } else {
      converted = +(val / 2.20462).toFixed(1);
      fromUnit = ' lbs'; toUnit = ' kg';
    }
  } else if (['point', 'insert', 'nock', 'wrap', 'ms', 'ml', 'fm', 'spPt'].includes(id)) {
    if (val < 20) {
      converted = +(val / Physics.GR).toFixed(0);
      fromUnit = ' g'; toUnit = ' gr';
    } else {
      converted = +(val * Physics.GR).toFixed(1);
      fromUnit = ' gr'; toUnit = ' g';
    }
  } else if (id === 'vmeas') {
    if (val < 120) {
      converted = +(val / 0.3048).toFixed(0);
      fromUnit = ' m/s'; toUnit = ' fps';
    } else {
      converted = +(val * 0.3048).toFixed(1);
      fromUnit = ' fps'; toUnit = ' m/s';
    }
  } else if (['dia', 'fh', 'tillerIn', 'tlCur', 'eqNockIn'].includes(id)) {
    if (Math.abs(val) <= 1.5) {
      converted = +(val * 25.4).toFixed(1);
      fromUnit = '″'; toUnit = 'mm';
    } else {
      converted = +(val / 25.4).toFixed(3);
      fromUnit = 'mm'; toUnit = '″';
    }
  } else if (['dl', 'bhIn', 'len', 'spLen', 'focLen', 'focBal', 'tlTop', 'tlBottom', 'calw', 'grip', 'tlWalk', 'fl'].includes(id)) {
    if (val < 40) {
      converted = +(val * 25.4).toFixed(1);
      fromUnit = '″'; toUnit = 'mm';
    } else {
      converted = +(val / 25.4).toFixed(2);
      fromUnit = 'mm'; toUnit = '″';
    }
  } else {
    return;
  }
  inp.value = converted;
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  inp.classList.add('converted-flash');
  setTimeout(() => inp.classList.remove('converted-flash'), 600);
  if (navigator.vibrate) navigator.vibrate(40);
  showToast(val + fromUnit + ' → ' + converted + toUnit);
}

function bindLongPress(target, inp) {
  if (!target || !inp) return;
  let timer = null, startX = 0, startY = 0;
  const start = e => {
    if (e.button && e.button !== 0) return;
    startX = e.clientX || (e.touches && e.touches[0]?.clientX) || 0;
    startY = e.clientY || (e.touches && e.touches[0]?.clientY) || 0;
    timer = setTimeout(() => {
      timer = null;
      convertValue(inp);
    }, 500);
  };
  const cancel = e => {
    if (e && e.type === 'touchmove') {
      const x = (e.touches && e.touches[0]?.clientX) || 0;
      const y = (e.touches && e.touches[0]?.clientY) || 0;
      if (Math.hypot(x - startX, y - startY) > 10) { clearTimeout(timer); timer = null; }
      return;
    }
    clearTimeout(timer); timer = null;
  };
  target.addEventListener('mousedown', start);
  target.addEventListener('mouseup', cancel);
  target.addEventListener('mouseleave', cancel);
  target.addEventListener('touchstart', start, { passive: true });
  target.addEventListener('touchend', cancel);
  target.addEventListener('touchcancel', cancel);
  target.addEventListener('touchmove', cancel, { passive: true });
}

function setupLongPressConversions() {
  document.querySelectorAll('input[type="number"]').forEach(inp => {
    bindLongPress(inp, inp);
    const lab = inp.closest('label');
    if (lab) {
      const span = lab.querySelector(':scope > span');
      if (span) bindLongPress(span, inp);
    }
  });
}

// Field: [id, label, default, min, max, step, hint, infoOnly]
const STEPS = [
  { name: 'Bow', nameDe: 'Bogen', intro: 'From draw weight, draw length and brace height the app calculates the energy stored in the bow and from that the launch speed of the arrow.', introDe: 'Aus Zuggewicht, Auszugslänge und Standhöhe berechnet die App die im Bogen gespeicherte Energie und daraus die Pfeilgeschwindigkeit.', fields: [
    ['w28', 'Draw weight at 28″ (lbs)', 38, 10, 100, 0.5, 'Printed on the limb. Biggest influence on speed.', 0, 'Zuggewicht bei 28″ (lbs)', 'Aufdruck auf dem Wurfarm. Größter Einfluss auf die Geschwindigkeit.'],
    ['wmeas', 'Measured draw weight (lbs, optional)', '', 10, 150, 0.1, 'Measured with a scale at your own draw length, e.g. 43.8. Empty = calculated from the weight at 28″ and your draw length.', 0, 'Gemessenes Zuggewicht (lbs, optional)', 'Mit Bogenwaage bei deinem Auszug gemessen. Leer = wird berechnet.'],
    ['dl', 'Draw length AMO (″)', 28, 20, 36, 0.25, 'Nock groove to grip pivot point + 1¾″. Determines draw weight (+2 lbs per inch) and power stroke.', 0, 'Auszugslänge AMO (″)', 'Nockboden bis tiefster Griffpunkt + 1¾″.'],
    ['bhIn', 'Brace height (″)', 8.25, 6, 12, 0.05, 'Grip pivot point to string. Lower brace height = longer power stroke = more energy.', 0, 'Standhöhe (″)', 'Griffdrehpunkt bis Sehne.'],
    ['fs', 'Force-draw curve factor', 0.58, 0.4, 0.75, 0.01, 'Share of draw weight × power stroke stored as energy. Linear 0.50; recurve 0.55–0.62. Estimate.', 0, 'Weg-Kraft-Kurvenfaktor', 'Anteil von Zuggewicht × Beschleunigungsweg als Energie. Schätzwert.'],
    ['ms', 'String mass (gr)', 140, 50, 400, 5, 'One third is accelerated with the arrow. Typically 100–190 gr.', 0, 'Sehnenmasse (gr)', 'Ein Drittel wird mit dem Pfeil beschleunigt.'],
    ['ml', 'Limb equivalent mass (gr)', 45, 0, 230, 5, 'Accelerated mass of the limb tips. Estimate, typically 30–80 gr.', 0, 'Wurfarm-Ersatzmasse (gr)', 'Beschleunigte Masse der Wurfarm-Tipps.'],
    ['eta', 'Efficiency (0–1)', 0.92, 0.6, 1, 0.01, 'Losses from friction, damping and vibration. Estimate; replaced by a measurement in step 2.', 0, 'Wirkungsgrad (0–1)', 'Reibungs- und Dämpfungsverluste.'],
    ['tillerIn', 'Tiller (″)', 0, -1, 1, 0.01, 'Lower minus upper limb distance to the string (negative = upper distance larger). Important for tuning, but does not change the calculated trajectory.', 1, 'Tiller (″)', 'Abstand unten minus oben zur Sehne.']
  ] },
  { name: 'Arrow', nameDe: 'Pfeil', intro: 'Mass, cross-section and fletching determine speed, drag and therefore the trajectory.', introDe: 'Masse, Querschnitt und Befiederung bestimmen Geschwindigkeit, Luftwiderstand und Trajektorie.', fields: [
    ['len', 'Arrow length (″)', 29, 20, 34, 0.25, 'Nock groove to end of shaft. Affects mass and the geometry for the string walk.', 0, 'Pfeillänge (″)', 'Nockboden bis Schaftende.'],
    ['gpi', 'Shaft weight (gr/″)', 8, 3, 20, 0.1, 'GPI as stated by the manufacturer.', 0, 'Schaftgewicht (gr/″)', 'GPI laut Herstellerangabe.'],
    ['point', 'Point (gr)', 100, 40, 300, 5, 'Heavier point = more FOC, but slower and a steeper drop.', 0, 'Spitze (gr)', 'Schwerere Spitze = mehr FOC, aber langsamerer Flug.'],
    ['insert', 'Insert / pin (gr)', 15, 0, 60, 1, '', 0, 'Insert / Pin (gr)', ''],
    ['nock', 'Nock (gr)', 5, 0, 20, 0.5, '', 0, 'Nocke (gr)', ''],
    ['wrap', 'Wrap / lacquer (gr)', 0, 0, 20, 0.5, '', 0, 'Wrap / Lack (gr)', ''],
    ['dia', 'Shaft outer diameter (mm)', 6.2, 3, 12, 0.05, 'Frontal area and surface determine the drag.', 0, 'Schaft-Außendurchmesser (mm)', 'Bestimmt den Luftwiderstand.'],
    ['@fletch', 'Fletching (preset)', 0, 0, 0, 0, '', 0, 'Befiederung (Vorauswahl)', ''],
    ['fn', 'Number of feathers/vanes', 3, 0, 5, 1, '', 0, 'Anzahl Federn/Vanes', ''],
    ['fl', 'Length (mm)', 50, 20, 150, 1, '', 0, 'Länge (mm)', ''],
    ['fh', 'Height (mm)', 12, 5, 25, 0.5, '', 0, 'Höhe (mm)', ''],
    ['fm', 'Weight per feather/vane (gr)', 7, 2, 25, 0.5, '', 0, 'Gewicht je Feder/Vane (gr)', ''],
    ['dragcal', 'Drag factor', 1, 0.5, 2, 0.05, '1.0 = model estimate. Adjust until the hit height at 50–70 m matches reality.', 0, 'Widerstandsfaktor', '1.0 = Standard-Modellschätzung.'],
    ['vmeas', 'Measured speed (m/s, optional)', '', 0, 120, 0.1, 'Chronograph measurement with exactly this arrow. Replaces the calculation and calibrates the efficiency.', 0, 'Gemessene Geschwindigkeit (m/s, optional)', 'Chronograph-Messung mit genau diesem Pfeil.'],
    ['spine', 'Spine', 600, 100, 2000, 10, 'Affects tuning and grouping, not the calculated trajectory.', 1, 'Spine', 'Beeinflusst Tuning und Gruppierung.'],
    ['eqNockIn', 'Nocking point height (″ above 90°, optional)', '', 0, 1, 0.01, 'Height of the nocking point above a line square (90°) to the string from the arrow rest, for this arrow (pin nocks sit differently). Typically 0.12–0.5″ (3–12 mm). A higher nocking point means less string walk. Leave empty to ignore it.', 0, 'Nockpunkthöhe (″ über 90°, optional)', 'Höhe des Nockpunkts über dem 90°-Winkel zur Sehne.'],
    ['calw', 'Calibration: your real string walk (mm, optional)', '', 0, 150, 0.5, 'The string walk you actually use with this arrow to hit a certain distance. The app uses it to adjust the eye-to-arrow distance.', 0, 'Kalibrierung: dein realer Abgriff (mm, optional)', 'Tatsächlicher Abgriff für eine Distanz zur Kalibrierung.'],
    ['cald', 'Calibration: at distance (m)', '', 5, 100, 1, 'Distance for which the string walk above applies, e.g. 18.', 0, 'Kalibrierung: bei Distanz (m)', 'Distanz für obigen Abgriff (z. B. 18 m).']
  ] },
  { name: 'Archer & environment', nameDe: 'Schütze & Umgebung', intro: 'The geometry between eye and arrow decides how far you have to hold above or below the target, or how far you have to walk the string, at a given distance.', introDe: 'Die Geometrie zwischen Auge und Pfeilachse bestimmt den erforderlichen Abgriff und Haltepunkt.', fields: [
    ['hgt', 'Body height (cm)', 175, 140, 210, 1, 'From this the app estimates eye height and the eye-to-arrow distance (eye height ≈ 93.6 % of body height).', 0, 'Körpergröße (cm)', 'Daraus schätzt die App die Augenhöhe ab.'],
    ['th', 'Target center height (m)', 1.3, 0, 3, 0.01, 'WA standard: 1.30 m.', 0, 'Scheibenzentrum-Höhe (m)', 'WA-Standard: 1,30 m.'],
    ['temp', 'Temperature (°C)', 15, -20, 45, 1, 'Air density, small influence.', 0, 'Temperatur (°C)', 'Luftdichte, geringer Einfluss.'],
    ['alt', 'Altitude above sea level (m)', 100, 0, 3000, 10, '', 0, 'Höhe über dem Meeresspiegel (m)', '']
  ] },
  { name: 'Result', nameDe: 'Ergebnis' }
];
// Bow equipment (saved with the setups): [field id, 'text' | 'num' | allowed values]
const MAKES = ['', 'hoyt', 'ww', 'uukha', 'border', 'samick', 'fivics', 'kinetic', 'sf', 'decut', 'nika', 'other'];
// Common ILF riser and limb models per manufacturer (from the makers' catalogues and shops). "Other" lets the user type any name.
const MODELS = {
  riser: {
    hoyt: ['Xceed 2', 'Xceed', 'Formula Xi', 'Satori', 'GMX', 'RCRV Podium', 'RCRV Comp'],
    ww: ['ATF-DX', 'ATF-X', 'ATF-EX', 'Winex', 'CX7', 'Inno CXT', 'Meta LX', 'Meta DX', 'Radical Pro'],
    uukha: ['Xpro2', 'Xpro', 'Upro'],
    kinetic: ['Elezo 25', 'Elezo 27', 'Sovren 23', 'Sovren 25', 'Sovren 27', 'Invinso V2 25', 'Invinso V2 27', 'Valenz V2', 'Vygo V2', 'Vygo', 'Zivio V2', 'Novius V2', 'Evolium 21', 'Evolium 23', 'Evolium 25', 'Lancer V2', 'Novana V2', 'Ember V2'],
    fivics: ['Skadi-TX', 'Onix Pro', 'Onix', 'Titan-NXT', 'VX'],
    sf: ['Premium Plus', 'Forged Plus', 'Premium', 'Forged'],
    nika: ['ET-9', 'ET-11', 'ET-19 Stars'],
    border: ['Tempest']
  },
  limbs: {
    hoyt: ['Axia', 'Satori', 'Velos', 'RCRV Podium GP', 'RCRV Comp'],
    ww: ['MXT-XT', 'MXT-XP', 'NS-XP', 'NS-G', 'CX7', 'Winex', 'EX-Power'],
    uukha: ['SX+', 'VX+', 'VX1000', 'XX', 'UX100'],
    kinetic: ['Fury X', 'Fury', 'Astonix', 'Invelta+', 'Avantage V2', 'Honoric V2', 'Mentum', 'Vaultage', 'Palmaris V2'],
    fivics: ['Skadi', 'Titan-NX'],
    sf: ['Elite Carbon', 'Axiom Plus', 'Premium Plus Carbon', 'Premium Plus'],
    nika: ['N3 Pro', 'N3', 'S7 Glory', 'S3 Pioneer', 'C1', 'F3'],
    border: ['Hex 7', 'Hex 6', 'Hex 5', 'CX'],
    samick: ['Masters Max']
  }
};
const MODEL_FIELD = { eqRiserMake: ['eqRiser', 'riser'], eqLimbMake: ['eqLimbs', 'limbs'] };
const EQUIP = [
  ['eqRiserMake', MAKES], ['eqRiser', 'text'], ['eqRiserOther', 'text'], ['eqRiserLen', ['23', '25', '27']],
  ['eqLimbMake', MAKES], ['eqLimbs', 'text'], ['eqLimbsOther', 'text'], ['eqLimbLen', ['S', 'M', 'L']], ['eqLimbType', ['fullcarbon', 'carbon', 'carbonwood', 'wood', 'glassfoam', 'solidwood']],
  ['eqStringMat', ['', 'dacron', 'ff', 'bcy8125', 'bcy452x', 'other']], ['eqString', 'text'],
  ['eqRest', ['', 'none', 'shelfpad', 'stickon', 'stickonflip', 'flip', 'magnetic', 'bidrop', 'wrap', 'dropaway', 'capture', 'other']], ['eqShelf', ['', 'yes', 'no']],
  ['eqButton', ['', 'none', 'beiter', 'shibuya', 'cartel', 'hoyt', 'ww', 'other']], ['eqPlunger', 'text'],
  ['eqStab', 'text'], ['eqTab', 'text'], ['eqGrip', ['split', 'three']]
];
// Speed model defaults per limb type [curve factor fs, limb equivalent mass ml (gr), efficiency eta]. Estimates; 'solidwood' has none and keeps the current values.
const LIMB_PRESETS = {
  fullcarbon: [0.59, 35, 0.955],
  carbon: [0.56, 42, 0.94],
  carbonwood: [0.55, 46, 0.925],
  glassfoam: [0.53, 56, 0.90],
  wood: [0.51, 65, 0.885]
};
// Limb type of models with a single known construction ('make:model'). Models that exist in several versions (e.g. wood and foam core) are left out: choose the type yourself.
const LIMB_MODEL_TYPE = {
  'uukha:SX+': 'fullcarbon', 'uukha:VX+': 'fullcarbon', 'uukha:VX1000': 'fullcarbon', 'uukha:XX': 'fullcarbon', 'uukha:UX100': 'fullcarbon',
  'nika:N3 Pro': 'fullcarbon', 'nika:N3': 'carbon',
  'kinetic:Fury X': 'carbon', 'kinetic:Astonix': 'carbon', 'kinetic:Vaultage': 'carbon', 'kinetic:Palmaris V2': 'carbon', 'kinetic:Mentum': 'carbonwood',
  'ww:MXT-XT': 'carbon', 'ww:MXT-XP': 'carbon', 'ww:NS-XP': 'carbon', 'ww:CX7': 'carbon', 'ww:EX-Power': 'carbon'
};
// Selected text of an equipment dropdown ('' if not set)
const eqSel = id => $(id).value ? $(id).selectedOptions[0].textContent : '';
// "Hoyt Formula Xi + Hoyt Velos" style name of riser and limbs
// Model name of the riser / limbs: chosen from the list, or typed in when 'Other' is selected
const modelName = id => $(id).value === 'other' ? $(id + 'Other').value.trim() : $(id).value;
const equipBowName = () => [[eqSel('eqRiserMake'), modelName('eqRiser')], [eqSel('eqLimbMake'), modelName('eqLimbs')]]
  .map(p => p.filter(Boolean).join(' ')).filter(Boolean).join(' + ');
// Bow length in inches: riser length + 41 / 43 / 45 for short / medium / long limbs
const equipBowLength = () => (parseInt($('eqRiserLen').value, 10) + { S: 41, M: 43, L: 45 }[$('eqLimbLen').value]) || 68;
// Rebuilds the model list of riser / limbs after the manufacturer changed
function fillModels(makeId) {
  const [id, kind] = MODEL_FIELD[makeId], sel = $(id), keep = sel.value;
  const items = [['', isDe() ? '– nicht gesetzt –' : '– not set –'], ...(MODELS[kind][$(makeId).value] || []).map(m => [m, m]), ['other', isDe() ? 'Anderes (Name eingeben)' : 'Other (enter name)']];
  sel.replaceChildren(...items.map(([v, txt]) => { const o = el('option', '', txt); o.value = v; return o; }));
  sel.value = items.some(i => i[0] === keep) ? keep : '';
  showOtherModel(id);
}
const showOtherModel = id => { $(id + 'Other').closest('label').hidden = $(id).value !== 'other'; };
// Sets a model from a saved value: a listed model, 'other', or free text from earlier versions
function setModel(id, v) {
  const sel = $(id);
  if ([...sel.options].some(o => o.value === v)) sel.value = v;
  else if (v) { sel.value = 'other'; $(id + 'Other').value = v; }
  else sel.value = '';
  showOtherModel(id);
}
const bowLenText = () => equipBowLength() + '″ / ' + Math.round(equipBowLength() * 25.4) + ' mm';
const renderEquip = () => { $('eqBowLen').textContent = 'Bow length: ' + bowLenText() + ' (riser length + limbs)'; };
// Rows for the equipment overview in step 1 · Bow
const equipRows = () => {
  const txt = (...p) => p.map(x => x.trim()).filter(Boolean).join(' · ') || '–';
  return [
    ['Riser / limbs', txt(equipBowName(), bowLenText(), eqSel('eqLimbType') || '')],
    ['String', txt(eqSel('eqStringMat'), $('eqString').value)],
    ['Arrow rest', txt(eqSel('eqRest'), eqSel('eqShelf') ? 'shelf: ' + eqSel('eqShelf') : '')],
    ['Button / plunger', txt(eqSel('eqButton'), $('eqPlunger').value)],
    ['Stabilizer', txt($('eqStab').value)],
    ['Tab / glove', txt($('eqTab').value)]
  ];
};



let step = 0, state = null, tableKey = '', tableRows = [], pointOn = null, lastOpt = '';
let anim = { mode: 'idle', t: 0, t0: 0 };

// ---------- Build ----------
function updatePanelsI18n() {
  STEPS.slice(0, 3).forEach((st, i) => {
    const p = $('p' + i);
    if (!p) return;
    const h2 = p.querySelector('h2');
    if (h2) h2.textContent = (i + 1) + '. ' + (isDe() ? (st.nameDe || st.name) : st.name);
    const intro = p.querySelector('.intro');
    if (intro) intro.textContent = isDe() ? (st.introDe || st.intro) : st.intro;
    st.fields.forEach(f => {
      const inp = $(f[0] === '@fletch' ? 'fletch' : f[0]);
      if (!inp) return;
      const lab = inp.closest('label');
      if (!lab) return;
      const span = lab.querySelector(':scope > span');
      if (span) {
        if (LEN_FIELDS[f[0]]) {
          const c = LEN_FIELDS[f[0]][unitLen];
          span.textContent = isDe() && c.labelDe ? c.labelDe : c.label;
        } else {
          span.textContent = isDe() ? (f[8] || f[1]) : f[1];
        }
      }
      const small = lab.querySelector(':scope > small');
      if (small) small.textContent = isDe() ? (f[9] !== undefined ? f[9] : f[6]) : f[6];
    });
  });
  expertI18n();
  const nav = $('nav');
  if (nav) {
    [...nav.children].forEach((b, i) => {
      const span = b.querySelector('span');
      if (span && STEPS[i]) span.textContent = isDe() ? (STEPS[i].nameDe || STEPS[i].name) : STEPS[i].name;
    });
  }
}

// Expert / calibration area of step 1: measured force-draw curve and two-arrow calibration of the limb mass
const EXPERT_TEXT = [
  ['exSum', 'Expert / calibration', 'Experten- / Kalibrierungs-Bereich'],
  ['fdCurveL', 'Force-draw curve (optional)', 'Kraft-Auszug-Kurve (optional)'],
  ['fdCurveH', 'One point per line: draw length AMO (″ or mm), a space, draw weight (lbs), e.g. “28 38”. Start at brace height + 1¾″ with 0 lbs; at least 2 points. Replaces the curve factor; empty = the curve factor is used.', 'Ein Punkt pro Zeile: Auszugslänge AMO (″ oder mm), Leerzeichen, Zuggewicht (lbs), z. B. „28 38“. Beginne bei Standhöhe + 1¾″ mit 0 lbs; mindestens 2 Punkte. Ersetzt den Kurvenfaktor; leer = der Kurvenfaktor wird verwendet.'],
  ['calH', 'Two-arrow calibration', 'Zwei-Pfeil-Kalibrierung'],
  ['calN', 'Shoot two arrows of different weight over a chronograph with the same bow setup. The limb equivalent mass is calculated and written into the field above. Uses the string mass and assumes the same stored energy for both shots.', 'Schieße zwei unterschiedlich schwere Pfeile mit gleichem Bogen-Setup über den Chronographen. Die Wurfarm-Ersatzmasse wird berechnet und in das Feld oben eingetragen. Verwendet die Sehnenmasse und nimmt für beide Schüsse dieselbe gespeicherte Energie an.'],
  ['calM1L', 'Arrow 1 weight (gr)', 'Pfeil 1 Gewicht (gr)'], ['calV1L', 'Arrow 1 speed (m/s or fps)', 'Pfeil 1 Geschwindigkeit (m/s oder fps)'],
  ['calM2L', 'Arrow 2 weight (gr)', 'Pfeil 2 Gewicht (gr)'], ['calV2L', 'Arrow 2 speed (m/s or fps)', 'Pfeil 2 Geschwindigkeit (m/s oder fps)'],
  ['calLimbBtn', 'Calculate limb mass', 'Wurfarm-Masse berechnen']
];
const expertI18n = () => EXPERT_TEXT.forEach(([id, en, de]) => { $(id).textContent = tr(en, de); });

function buildExpert() {
  const d = el('details', 'expert'), field = (id, tag, attrs) => {
    const lab = el('label'), inp = el(tag), span = el('span'); inp.id = id; span.id = id + 'L'; Object.assign(inp, attrs);
    lab.append(span, inp); return lab;
  };
  const sum = el('summary'); sum.id = 'exSum';
  const curve = field('fdCurve', 'textarea', { rows: 6, placeholder: '10 0\n20 22\n28 38' }), hint = el('small'); hint.id = 'fdCurveH'; curve.append(hint);
  const g1 = el('div', 'grid'), g2 = el('div', 'grid'), h = el('h3'), n = el('p', 'note'), btn = el('button', 'act sec'), msg = el('p', 'note');
  h.id = 'calH'; n.id = 'calN'; btn.id = 'calLimbBtn'; btn.type = 'button'; msg.id = 'calMsg';
  btn.onclick = calibrateLimb;
  g1.append(curve);
  g2.append(...[['calM1', 20, 2000, 5], ['calV1', 20, 400, 0.1], ['calM2', 20, 2000, 5], ['calV2', 20, 400, 0.1]].map(([id, min, max, step]) => field(id, 'input', { type: 'number', min, max, step, value: '' })));
  d.append(sum, g1, h, n, g2, btn, msg);
  return d;
}

// Limb mass from two chronograph shots (writes the result into the limb mass field)
function calibrateLimb() {
  const n = id => parseFloat($(id).value), fps = v => v >= 120 ? v * 0.3048 : v, msg = $('calMsg');
  const g1 = n('calM1'), g2 = n('calM2'), v1 = fps(n('calV1')), v2 = fps(n('calV2')), ms = n('ms') * Physics.GR / 1000;
  if (![g1, g2, v1, v2, ms].every(x => x > 0)) { msg.textContent = tr('Enter weight and speed of both arrows (and a valid string mass).', 'Gib Gewicht und Geschwindigkeit beider Pfeile ein (und eine gültige Sehnenmasse).'); return; }
  const kg = Physics.calibrateLimbMass(g1 * Physics.GR / 1000, v1, g2 * Physics.GR / 1000, v2, ms);
  if (kg === null) { msg.textContent = tr('Not possible with these values: the heavier arrow must be slower, and the speeds must differ.', 'Mit diesen Werten nicht möglich: der schwerere Pfeil muss langsamer sein, und die Geschwindigkeiten müssen sich unterscheiden.'); return; }
  const gr = +(kg * 1000 / Physics.GR).toFixed(1), max = STEPS[0].fields.find(f => f[0] === 'ml')[4];
  if (gr > max) { msg.textContent = tr('Result ' + gr + ' gr is above the allowed maximum of ' + max + ' gr, so it was not entered. Check the measurements.', 'Ergebnis ' + gr + ' gr liegt über dem erlaubten Maximum von ' + max + ' gr und wurde nicht eingetragen. Überprüfe die Messwerte.'); return; }
  $('ml').value = gr;
  $('ml').dispatchEvent(new Event('input', { bubbles: true }));
  msg.textContent = tr('Limb equivalent mass set to ' + gr + ' gr.', 'Wurfarm-Ersatzmasse auf ' + gr + ' gr gesetzt.');
}

// Force-draw curve text: one "draw length force" pair per line (draw length in ″ or mm, force in lbs; a comma is a decimal comma).
// Returns { pts } (null = empty field) or { err }.
function parseCurve(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return { pts: null };
  const pts = [];
  for (const l of lines) {
    const p = l.replace(/,/g, '.').split(/[\s;]+/).map(Number);
    if (p.length !== 2 || !p.every(Number.isFinite)) return { err: tr('Force-draw curve: each line needs a draw length and a draw weight, e.g. “28 38”.', 'Kraft-Auszug-Kurve: jede Zeile braucht Auszugslänge und Zuggewicht, z. B. „28 38“.') };
    pts.push([p[0] >= 100 ? p[0] / 25.4 : p[0], p[1]]);
  }
  const ok = pts.length >= 2 && pts.every(([s, f], i) => s > 0 && s <= 40 && f >= 0 && f <= 150 && (i === 0 || s > pts[i - 1][0]));
  return ok ? { pts } : { err: tr('Force-draw curve: at least 2 points, rising draw lengths (up to 36″ / 920 mm), draw weights from 0 to 150 lbs.', 'Kraft-Auszug-Kurve: mindestens 2 Punkte, aufsteigende Auszugslängen (bis 36″ / 920 mm), Zuggewichte von 0 bis 150 lbs.') };
}

function buildPanels() {
  STEPS.slice(0, 3).forEach((st, i) => {
    const p = el('section', 'panel'); p.id = 'p' + i;
    p.append(el('h2', '', (i + 1) + '. ' + (isDe() ? (st.nameDe || st.name) : st.name)), el('p', 'intro', isDe() ? (st.introDe || st.intro) : st.intro));
    const g = el('div', 'grid');
    for (const f of st.fields) {
      const lab = el('label', f[7] ? 'info' : '');
      const flabel = isDe() ? (f[8] || f[1]) : f[1];
      const fhint = isDe() ? (f[9] !== undefined ? f[9] : f[6]) : f[6];
      if (f[0] === '@fletch') {
        const s = el('select'); s.id = 'fletch';
        [['vane2', 'Vane 2″ (standard)'], ['vane15', 'Vane 1.5″ low profile'], ['feder3', 'Feather 3″'], ['feder4', 'Feather 4″'], ['feder5', 'Feather 5″'], ['custom', 'Custom values']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.append(o); });
        lab.append(el('span', '', flabel), s); g.append(lab); continue;
      }
      const inp = el('input'); inp.id = f[0]; inp.type = 'number'; inp.value = f[2]; inp.min = f[3]; inp.max = f[4]; inp.step = f[5];
      lab.append(el('span', '', flabel), inp);
      if (fhint) lab.append(el('small', '', fhint));
      g.append(lab);
    }
    p.append(g);
    if (i === 0) {
      p.append(buildExpert());
      const eq = el('div', 'eqbox');
      const b = el('button', 'act sec', isDe() ? 'Equipment bearbeiten' : 'Edit equipment'); b.type = 'button'; b.dataset.open = 'equipDlg';
      eq.append(el('h3', '', isDe() ? 'Equipment' : 'Equipment'), el('div', '', ''), b);
      eq.children[1].id = 'eqSum';
      p.append(eq);
    }
    $('panels').append(p);
  });
  expertI18n();
  $('panels').addEventListener('input', e => {
    if (e.target.id === 'fletch') {
      const v = FLETCH[e.target.value];
      if (v) {
        $('fn').value = v[0];
        $('fl').value = unitLen === 'mm' ? v[1] : +(v[1] / 25.4).toFixed(2);
        $('fh').value = unitLen === 'mm' ? v[2] : +(v[2] / 25.4).toFixed(2);
        $('fm').value = v[3];
      }
    } else if (['fn', 'fl', 'fh', 'fm'].includes(e.target.id)) $('fletch').value = 'custom';
    update(false);
  });
  const nav = $('nav');
  STEPS.forEach((st, i) => { const b = el('button'); b.type = 'button'; b.append(el('i', '', String(i + 1)), el('span', '', isDe() ? (st.nameDe || st.name) : st.name)); b.onclick = () => go(i); nav.append(b); });
}

function updateStepSave() {
  const b = $('stepSave');
  if (!b) return;
  if (step === 0) {
    b.hidden = false;
    b.textContent = active.bow ? (isDe() ? '💾 Bogen „' + active.bow + '“ speichern' : '💾 Save Bow “' + active.bow + '”') : (isDe() ? '💾 Bogen speichern…' : '💾 Save Bow…');
  } else if (step === 1) {
    b.hidden = false;
    b.textContent = active.arrow ? (isDe() ? '💾 Pfeil „' + active.arrow + '“ speichern' : '💾 Save Arrow “' + active.arrow + '”') : (isDe() ? '💾 Pfeil speichern…' : '💾 Save Arrow…');
  } else {
    b.hidden = true;
  }
}

// Opens the flight path dialog at step i (open = false only prepares the step)
function go(i, open = true) {
  step = i;
  if (open && !$('flightDlg').open) $('flightDlg').showModal();
  document.querySelectorAll('.panel').forEach((p, k) => p.classList.toggle('on', k === i));
  [...$('nav').children].forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('done', k < i); });
  $('back').style.visibility = i === 0 ? 'hidden' : 'visible';
  $('next').style.visibility = i === 3 ? 'hidden' : 'visible';
  updateStepSave();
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
    const lenIn = unitLen === 'mm' ? v.len / 25.4 : v.len;
    const dlIn = unitLen === 'mm' ? v.dl / 25.4 : v.dl;
    const bhCm = unitLen === 'mm' ? v.bhIn / 10 : v.bhIn * 2.54;
    const diaMm = unitLen === 'mm' ? v.dia : v.dia * 25.4;
    const flMm = unitLen === 'mm' ? v.fl : v.fl * 25.4;
    const fhMm = unitLen === 'mm' ? v.fh : v.fh * 25.4;
    const hgtCm = unitLen === 'mm' ? v.hgt : v.hgt * 2.54;
    const a = { len: lenIn, gpi: v.gpi, point: v.point, insert: v.insert, nock: v.nock, wrap: v.wrap, fn: v.fn, fm: v.fm * Physics.GR, fl: flMm, fh: fhMm, dia: diaMm, dragcal: v.dragcal };
    const cv = parseCurve($('fdCurve').value);
    v.fdCurve = $('fdCurve').value.trim();
    const b = { w28: v.w28, wmeas: v.wmeas, dl: dlIn, bh: bhCm, fs: v.fs, ms: v.ms * Physics.GR, ml: v.ml * Physics.GR, eta: v.eta, vmeas: v.vmeas, curve: cv.pts };
    const m = Physics.arrowMass(a), L = Physics.launchSpeed(b, m);
    if (cv.err) err = cv.err;
    else if (!(L.d > 0)) err = 'Power stroke is ≤ 0: check draw length and brace height.';
    else if (!(L.E > 0)) err = tr('Force-draw curve: the stored energy is ≤ 0. Check the points and the brace height.', 'Kraft-Auszug-Kurve: die gespeicherte Energie ist ≤ 0. Überprüfe die Punkte und die Standhöhe.');
    else {
      // Nocking point: the arrow axis is tilted by atan(height / nock-to-rest distance) against the string push; NOCK_K of it lifts the axis above the flight direction
      const nockM = (unitLen === 'mm' ? v.eqNockIn : v.eqNockIn * 25.4) / 1000;
      const eps = nockM > 0 ? NOCK_K * Math.atan(nockM / (dlIn * 0.0254 - 0.0445)) * 180 / Math.PI : 0;
      const G = { m, cda: Physics.dragArea(a), rho: Physics.airDensity(v.temp, v.alt), v0: L.v, he: hgtCm / 100 * 0.936, s0: hgtCm / 100 * 0.04, e: hgtCm / 100 * 0.057, Lt: lenIn * 0.0254 + 0.02, th: v.th, eps };
      $('msg').textContent = '';
      let cal = false;
      if (v.calw > 0) {
        const calwM = unitLen === 'mm' ? v.calw / 1000 : v.calw * 0.0254;
        const s = v.cald > 0 ? Physics.calibrateS0(G, v.cald, calwM) : null;
        const calwStr = v.calw + (unitLen === 'mm' ? ' mm' : '″');
        if (s === null) err = v.cald > 0 ? 'Calibration: ' + calwStr + ' at ' + v.cald + ' m cannot be reached with this data.' : 'Calibration: please also enter the distance at which you use a string walk of ' + calwStr + ' (e.g. 18).'; else { G.s0 = s; cal = true; }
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
    [tr('Draw weight at your draw length', 'Zuggewicht bei deinem Auszug'), (L.W / 4.44822).toFixed(1) + ' lbs'],
    [tr('Power stroke', 'Beschleunigungsweg'), (L.d / 0.0254).toFixed(1) + '″ / ' + (L.d * 1000).toFixed(0) + ' mm'],
    [tr('Stored energy', 'Gespeicherte Energie') + (S.b.curve ? tr(' (force-draw curve)', ' (Kraft-Auszug-Kurve)') : ''), L.E.toFixed(1) + ' J'],
    [tr('Arrow mass', 'Pfeilmasse'), (m * 1000 / Physics.GR).toFixed(0) + ' gr / ' + (m * 1000).toFixed(1) + ' g'],
    ['FOC', S.foc.toFixed(1) + ' %'],
    [tr('Speed ', 'Geschwindigkeit ') + (S.b.vmeas > 0 ? tr('(measured)', '(gemessen)') : tr('(calculated)', '(berechnet)')), L.v.toFixed(1) + ' m/s / ' + (L.v / 0.3048).toFixed(0) + ' fps'],
    [tr('Arrow energy', 'Pfeilenergie'), L.ke.toFixed(1) + ' J'],
    [tr('Efficiency', 'Wirkungsgrad') + (S.b.vmeas > 0 ? tr(' (calibrated)', ' (kalibriert)') : ''), S.etaEff.toFixed(3)],
    [tr('Cd·A arrow', 'Cd·A Pfeil'), (G.cda * 1e4).toFixed(2) + ' cm²'],
    [tr('Eye above arrow axis', 'Auge über Pfeilachse') + (S.cal ? tr(' (calibrated)', ' (kalibriert)') : tr(' (estimated)', ' (geschätzt)')), (G.s0 * 1000).toFixed(0) + ' mm / ' + (G.s0 * 100 / 2.54).toFixed(1) + '″'],
    [tr('Bow length', 'Bogenlänge'), bowLenText()],
    ...equipRows()
  ]);
  kv($('eqSum'), equipRows());
  kv($('homeLive'), [
    [tr('Config', 'Profil'), tr('Bow: ', 'Bogen: ') + (active.bow || tr('none', 'keiner')) + ' · ' + tr('Arrow: ', 'Pfeil: ') + (active.arrow || tr('none', 'keiner'))],
    [tr('Bow', 'Bogen'), bowLenText() + ' · ' + (equipBowName() || tr('riser / limbs not set', 'Mittelteil / Wurfarme nicht gesetzt'))],
    [tr('Draw weight at your draw length', 'Zuggewicht bei deinem Auszug'), (L.W / 4.44822).toFixed(1) + ' lbs'],
    [tr('Arrow', 'Pfeil'), (m * 1000 / Physics.GR).toFixed(0) + ' gr · FOC ' + S.foc.toFixed(1) + ' %'],
    [tr('Speed ', 'Geschwindigkeit ') + (S.b.vmeas > 0 ? tr('(measured)', '(gemessen)') : tr('(calculated)', '(berechnet)')), L.v.toFixed(1) + ' m/s / ' + (L.v / 0.3048).toFixed(0) + ' fps']
  ]);
}

const gapText = g => Math.abs(g * 100).toFixed(0) + ' cm / ' + Math.abs(g / 0.0254).toFixed(1) + '″ ' + (g >= 0 ? (isDe() ? 'unter' : 'below') : (isDe() ? 'über' : 'above')) + (isDe() ? ' Zentrum' : ' center');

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
  if (!(D >= 5 && D <= 100)) { $('msg').textContent = isDe() ? 'Zieldistanz: Gib einen Wert zwischen 5 und 100 m ein.' : 'Target distance: enter a value between 5 and 100 m.'; return; }
  if (S.key !== tableKey) { tableKey = S.key; tableRows = TABLE_D.map(d => Physics.analyse(S.G, d)); pointOn = findPointOn(S.G); }
  const r = Physics.analyse(S.G, D);
  if (!r) { $('msg').textContent = isDe() ? 'Das Ziel kann mit diesen Werten nicht erreicht werden.' : 'The target cannot be reached with these values.'; return; }
  const optKey = S.key + '|' + D;
  if (!manual && optKey !== lastOpt) {
    lastOpt = optKey;
    if (r.walk >= 0) {
      $('grip').value = unitLen === 'mm' ? (r.walk * 1000).toFixed(1) : (r.walk / 0.0254).toFixed(2);
      $('gapAim').value = 0;
    }
    else {
      $('grip').value = 0;
      $('gapAim').value = unitLen === 'mm' ? (r.gap * 100).toFixed(0) : (r.gap / 0.0254).toFixed(1);
    }
  }
  const rawGrip = parseFloat($('grip').value) || 0, rawGap = parseFloat($('gapAim').value) || 0;
  const walk = unitLen === 'mm' ? rawGrip / 1000 : rawGrip * 0.0254, gapM = unitLen === 'mm' ? rawGap / 100 : rawGap * 0.0254;
  const sh = Physics.shot(S.G, D, walk, gapM);
  const faceD = parseFloat($('face').value);
  const dev = sh.hit ? (sh.hit.y - S.G.th) * 100 : null;
  state = { S, D, sh, faceD, dev };
  anim = { mode: 'idle', t: 0, t0: 0 };

  const hero = $('hero'); hero.replaceChildren();
  const card = (t, big, small) => { const d = el('div'); d.append(el('em', '', t), el('strong', '', big), el('small', '', small)); hero.append(d); };
  card(tr('String walk', 'Abgriff (Stringwalk)'), r.walk >= 0 ? (r.walk * 1000).toFixed(0) + ' mm / ' + (r.walk / 0.0254).toFixed(2) + '″' : tr('Gap needed', 'Gap nötig'), r.walk >= 0 ? tr('below the reference position, tip on center', 'unter der Nocke, Pfeilspitze im Gold') : tr('Distance is beyond the point-on', 'Distanz liegt jenseits des Nullpunkts'));
  card(tr('Gap (fingers at the nock)', 'Gap (Finger an Nocke)'), gapText(r.gap), tr('Aiming point relative to target center', 'Zielpunkt relativ zum Scheibenzentrum'));
  card(tr('Launch angle', 'Startwinkel'), r.alpha.toFixed(2) + ' °', tr('Arrow axis against horizontal', 'Pfeilachse gegenüber der Waagerechten'));
  card(tr('Point-on', 'Nullpunkt (Point-on)'), pointOn ? '≈ ' + pointOn.toFixed(0) + ' m' : '< 5 m', tr('Beyond this a gap is needed instead of a string walk', 'Jenseits dieser Distanz wird ein Gap nötig'));
  card(tr('Flight time / speed at target', 'Flugzeit / Speed im Ziel'), r.t.toFixed(2) + ' s · ' + r.vD.toFixed(1) + ' m/s', tr('Launch at ', 'Start mit ') + S.L.v.toFixed(1) + ' m/s');
  card(tr('Hit deviation (your string walk)', 'Trefferabweichung (dein Abgriff)'), dev === null ? tr('Ground', 'Boden') : Math.abs(dev * 10).toFixed(0) + ' mm / ' + Math.abs(dev / 2.54).toFixed(2) + '″ ' + (dev >= 0 ? tr('high', 'hoch') : tr('low', 'tief')), dev === null ? tr('Arrow lands short of the target', 'Pfeil erreicht die Scheibe nicht') : tr('with string walk ', 'mit Abgriff ') + (walk * 1000).toFixed(1) + ' mm (' + (walk / 0.0254).toFixed(2) + '″), ' + tr('aiming point ', 'Zielpunkt ') + gapText(gapM));

  const tbl = el('table'), head = el('tr');
  (isDe() ? ['Distanz', 'Winkel', 'Abgriff', 'Gap', 'Flugzeit', 'Speed'] : ['Distance', 'Angle', 'String walk', 'Gap', 'Flight time', 'Speed']).forEach(t => head.append(el('th', '', t)));
  tbl.append(head);
  for (const row of tableRows) {
    if (!row) continue;
    const tr = el('tr', row.D === D ? 'sel' : '');
    [row.D + ' m', row.alpha.toFixed(2) + ' °', row.walk >= 0 ? (row.walk * 1000).toFixed(0) + ' mm / ' + (row.walk / 0.0254).toFixed(2) + '″' : '–', gapText(row.gap), row.t.toFixed(2) + ' s', row.vD.toFixed(1) + ' m/s'].forEach(t => tr.append(el('td', '', t)));
    tbl.append(tr);
  }
  $('table').replaceChildren(tbl);
  drawScene(); drawFace();
}

function update(manual) {
  renderEquip();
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
  let txt = isDe() ? 'Pfeil erreicht die Scheibe nicht' : 'Arrow lands short of the target';
  if (dev !== null) {
    const v = 10 - Math.floor(Math.abs(dev) / (R / 10));
    const dy = Math.max(-R * 1.05, Math.min(R * 1.05, dev));
    ctx.fillStyle = '#00e0a0'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c, c - dy * k, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    txt = (v >= 1 ? (isDe() ? 'Ring ' + v : 'Ring ' + v) : (isDe() ? 'Vorbei' : 'Miss')) + ' · ' + Math.abs(dev * 10).toFixed(0) + ' mm / ' + Math.abs(dev / 2.54).toFixed(2) + '″ ' + (dev >= 0 ? (isDe() ? 'hoch' : 'high') : (isDe() ? 'tief' : 'low'));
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

// ---------- Configs (localStorage): bow and arrow configs are stored separately ----------
// Bow config = 1 · Bow, 3 · Archer & environment and My equipment. Arrow config = 2 · Arrow.
// Any bow config can be combined with any arrow config.
const KEYS = { bow: 'blankbogen.bows.v1', arrow: 'blankbogen.arrows.v1' };
const LAST = { bow: 'blankbogen.last.bow', arrow: 'blankbogen.last.arrow' };
const OLD_SETUP_KEY = 'blankbogen.setups.v2';   // combined setups of earlier versions
const KIND_NAME = { bow: 'Bow config', arrow: 'Arrow config' };
const SELECTS = { bow: ['bowList', 'homeBow'], arrow: ['arrowList', 'homeArrow'] };
const MAX_IMPORT_BYTES = 5e6;
const stepIds = i => STEPS[i].fields.map(f => f[0]).filter(id => id[0] !== '@');
const CFG_IDS = { bow: [...stepIds(0), ...stepIds(2), ...EQUIP.map(e => e[0]), 'fdCurve'], arrow: [...stepIds(1), 'fletch'] };
const active = { bow: '', arrow: '' };   // names loaded or saved in this session

// Message in the setups dialog and on the start screen
function setupMsg(t) { $('setupMsg').textContent = t; $('homeMsg').textContent = t; $('eqMsg').textContent = t; }

// Earlier versions stored brace height in cm and tiller / nocking point height in mm; they are inches now
const LEGACY_UNITS = { bh: ['bhIn', 2.54], tiller: ['tillerIn', 25.4], eqNock: ['eqNockIn', 25.4] };
function upgradeValues(values) {
  const out = { ...values };
  for (const [old, [nw, f]] of Object.entries(LEGACY_UNITS)) {
    if (!(old in out)) continue;
    const x = parseFloat(out[old]);
    if (!(nw in out) && Number.isFinite(x)) out[nw] = String(+(x / f).toFixed(3));
    delete out[old];
  }
  return out;
}

function loadList(kind) {
  try {
    const list = JSON.parse(localStorage.getItem(KEYS[kind]));
    return Array.isArray(list) ? list.filter(s => s && typeof s.name === 'string' && s.values && typeof s.values === 'object').map(s => ({ ...s, values: upgradeValues(s.values) })) : [];
  } catch (e) { return []; }
}

function saveList(kind, list) {
  try { localStorage.setItem(KEYS[kind], JSON.stringify(list)); return true; }
  catch (e) { setupMsg('Saving in the browser is not possible.'); return false; }
}

// Splits combined setups of earlier versions into one bow config and one arrow config each
function splitSetups(list) {
  const pick = (v, kind) => Object.fromEntries(CFG_IDS[kind].filter(id => id in v).map(id => [id, v[id]]));
  const out = { bow: [], arrow: [] };
  for (const s of list) {
    if (!s || typeof s.name !== 'string' || !s.values || typeof s.values !== 'object') continue;
    const all = upgradeValues(s.values);
    for (const kind of ['bow', 'arrow']) { const values = pick(all, kind); if (Object.keys(values).length) out[kind].push({ name: s.name, values }); }
  }
  return out;
}

function migrateSetups() {
  try {
    if (localStorage.getItem(KEYS.bow) !== null || localStorage.getItem(KEYS.arrow) !== null) return;
    const old = JSON.parse(localStorage.getItem(OLD_SETUP_KEY));
    const parts = splitSetups(Array.isArray(old) ? old : []);
    saveList('bow', parts.bow); saveList('arrow', parts.arrow);
  } catch (e) { /* nothing to migrate */ }
}

function setActive(kind, name) {
  active[kind] = name;
  try { localStorage.setItem(LAST[kind], name); } catch (e) { /* storage not available */ }
  renderCfgBar();
}

// Shortcuts in the calculator to save changes into the loaded configs
function renderCfgBar() {
  for (const kind of ['bow', 'arrow']) {
    const b = $(kind === 'bow' ? 'cfgSaveBow' : 'cfgSaveArrow');
    b.hidden = !active[kind];
    b.textContent = '💾 ' + tr('Save ', 'Speichern ') + (kind === 'bow' ? tr('Bow', 'Bogen') : tr('Arrow', 'Pfeil')) + ' “' + active[kind] + '”';
  }
  if ($('eqSave')) $('eqSave').textContent = active.bow ? (tr('Save to bow config “', 'In Bogen-Profil “') + active.bow + tr('”', '” speichern')) : tr('Save as new bow config…', 'Als neues Bogen-Profil speichern…');
  if ($('cfgInfo')) $('cfgInfo').textContent = tr('Bow: ', 'Bogen: ') + (active.bow || tr('none', 'keiner')) + ' · ' + tr('Arrow: ', 'Pfeil: ') + (active.arrow || tr('none', 'keiner'));
  updateStepSave();
}

// Loads the selected config and opens the calculator at the step where it is edited
function editConfig(kind, selId) {
  if (!loadConfig(kind, selId)) return;
  if ($('setupsDlg').open) $('setupsDlg').close();
  go(kind === 'bow' ? 0 : 1);
}

// selected: {bow?: name, arrow?: name}; otherwise the config used last is preselected
function refreshSetups(selected = {}) {
  for (const kind of ['bow', 'arrow']) {
    const list = loadList(kind), def = getDefault(kind);
    let last = '';
    try { last = localStorage.getItem(LAST[kind]) || ''; } catch (e) { /* storage not available */ }
    const want = selected[kind] || last;
    for (const id of SELECTS[kind]) {
      const sel = $(id);
      if (!sel) continue;
      sel.replaceChildren();
      if (!list.length) { const o = el('option', '', tr('– none saved –', '– keine gespeichert –')); o.value = ''; sel.append(o); continue; }
      list.forEach(s => { const o = el('option', '', (s.name === def ? '★ ' : '') + s.name); o.value = s.name; sel.append(o); });
      if (list.some(s => s.name === want)) sel.value = want;
    }
  }
  renderStars();
}

// Star = default config: it is loaded at start. One per kind (bow, arrow).
const DEFAULT_KEYS = { bow: 'blankbogen.default.bow', arrow: 'blankbogen.default.arrow' };
const STARS = { bow: [['bowList', 'bowStar'], ['homeBow', 'homeBowStar']], arrow: [['arrowList', 'arrowStar'], ['homeArrow', 'homeArrowStar']] };
function getDefault(kind) {
  try { return localStorage.getItem(DEFAULT_KEYS[kind]) || ''; } catch (e) { return ''; }
}
function setDefault(kind, name) {
  try { if (name) localStorage.setItem(DEFAULT_KEYS[kind], name); else localStorage.removeItem(DEFAULT_KEYS[kind]); } catch (e) { /* storage not available */ }
}
// Star button of the selected config: filled when it is the default
function renderStars() {
  for (const kind of ['bow', 'arrow']) {
    for (const [selId, btnId] of STARS[kind]) {
      const name = $(selId).value, b = $(btnId), on = !!name && name === getDefault(kind);
      b.disabled = !name; b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? '★' : '☆';
      b.title = on ? 'Default (click to remove)' : 'Set as default'; b.setAttribute('aria-label', b.title);
    }
  }
}
const cfgKindLabel = kind => isDe() ? (kind === 'bow' ? 'Bogen-Profil' : 'Pfeil-Profil') : KIND_NAME[kind];

function toggleDefault(kind, selId) {
  const name = $(selId).value;
  if (!name) { setupMsg(tr('No ' + KIND_NAME[kind].toLowerCase() + ' selected.', 'Kein ' + cfgKindLabel(kind) + ' ausgewählt.')); return; }
  const remove = getDefault(kind) === name;
  setDefault(kind, remove ? '' : name);
  refreshSetups({ [kind]: name });
  setupMsg(remove ? (cfgKindLabel(kind) + ' “' + name + '” ' + tr('is no longer the default.', 'ist nicht mehr als Standard gesetzt.')) : ('★ ' + cfgKindLabel(kind) + ' “' + name + '” ' + tr('is the default and is loaded at start.', 'ist Standard und wird beim Start geladen.')));
}

function saveConfig(kind) {
  const name = $(kind + 'Name').value.trim();
  if (!name) { setupMsg(tr('Please enter a name for the ' + KIND_NAME[kind].toLowerCase() + '.', 'Bitte gib einen Namen für das ' + cfgKindLabel(kind) + ' ein.')); return false; }
  const values = {};
  CFG_IDS[kind].forEach(id => {
    let val = $(id).value;
    if (unitLen === 'mm' && LEN_FIELDS[id] && val !== '') {
      const num = parseFloat(val);
      if (Number.isFinite(num)) {
        if (id === 'hgt' || id === 'gapAim') val = String(+(num / 2.54).toFixed(2));
        else val = String(+(num / 25.4).toFixed(3));
      }
    }
    values[id] = val;
  });
  const list = loadList(kind), i = list.findIndex(s => s.name === name);
  if (i >= 0) list[i] = { name, values, t: Date.now() }; else list.push({ name, values, t: Date.now() });
  if (!saveList(kind, list)) return false;
  refreshSetups({ [kind]: name });
  setActive(kind, name);
  setupMsg(cfgKindLabel(kind) + ' “' + name + '” ' + tr('saved.', 'gespeichert.'));
  showToast('💾 ' + cfgKindLabel(kind) + ' “' + name + '” ' + tr('saved', 'gespeichert'));
  update(false);
  return true;
}

function loadConfig(kind, selId) {
  const s = loadList(kind).find(x => x.name === $(selId).value);
  if (!s) { setupMsg(tr('No ' + KIND_NAME[kind].toLowerCase() + ' selected.', 'Kein ' + cfgKindLabel(kind) + ' ausgewählt.')); return false; }
  CFG_IDS[kind].forEach(id => {
    if (!(id in s.values) && (id === 'calw' || id === 'cald' || id === 'eqNockIn' || id === 'fdCurve')) { $(id).value = ''; return; }   // arrow configs from earlier versions have no calibration and nocking point
    if (!(id in s.values) || (id === 'fletch' && !FLETCH_KEYS.includes(s.values.fletch))) return;
    if (id === 'eqRiser' || id === 'eqLimbs') { setModel(id, String(s.values[id])); return; }
    let val = String(s.values[id]);
    if (val !== '' && Number.isFinite(parseFloat(val))) {
      const num = parseFloat(val);
      if (unitLen === 'mm') {
        if (id === 'dl' || id === 'len') { if (num < 45) val = String(+(num * 25.4).toFixed(1)); }
        else if (id === 'bhIn') { if (num < 20) val = String(+(num * 25.4).toFixed(1)); }
        else if (id === 'tillerIn' || id === 'eqNockIn') { if (Math.abs(num) <= 1.5) val = String(+(num * 25.4).toFixed(1)); }
        else if (id === 'dia' || id === 'fh') { if (num < 1.5) val = String(+(num * 25.4).toFixed(2)); }
        else if (id === 'fl') { if (num < 10) val = String(+(num * 25.4).toFixed(1)); }
        else if (id === 'hgt') { if (num < 100) val = String(+(num * 2.54).toFixed(0)); }
        else if (id === 'calw') { if (num < 10) val = String(+(num * 25.4).toFixed(1)); }
        else if (id === 'gapAim') { if (Math.abs(num) < 10) val = String(+(num * 2.54).toFixed(0)); }
      } else {
        if (id === 'dl' || id === 'len') { if (num > 45) val = String(+(num / 25.4).toFixed(2)); }
        else if (id === 'bhIn') { if (num > 20) val = String(+(num / 25.4).toFixed(2)); }
        else if (id === 'tillerIn' || id === 'eqNockIn') { if (Math.abs(num) > 1.5) val = String(+(num / 25.4).toFixed(2)); }
        else if (id === 'dia' || id === 'fh') { if (num >= 1.5) val = String(+(num / 25.4).toFixed(3)); }
        else if (id === 'fl') { if (num >= 10) val = String(+(num / 25.4).toFixed(2)); }
        else if (id === 'hgt') { if (num >= 100) val = String(+(num / 2.54).toFixed(1)); }
        else if (id === 'calw') { if (num >= 10) val = String(+(num / 25.4).toFixed(2)); }
        else if (id === 'gapAim') { if (Math.abs(num) >= 10) val = String(+(num / 2.54).toFixed(1)); }
      }
    }
    $(id).value = val;
    if (MODEL_FIELD[id]) fillModels(id);
  });
  $(kind + 'Name').value = s.name;
  setActive(kind, s.name);
  setupMsg(cfgKindLabel(kind) + ' “' + s.name + '” ' + tr('loaded.', 'geladen.'));
  update(false);
  return true;
}

function deleteConfig(kind, selId) {
  const name = $(selId).value;
  if (!name) { setupMsg(isDe() ? ('Kein ' + cfgKindLabel(kind) + ' ausgewählt.') : ('No ' + KIND_NAME[kind].toLowerCase() + ' selected.')); return; }
  if (!window.confirm(isDe() ? (cfgKindLabel(kind) + ' „' + name + '“ löschen?') : ('Delete ' + KIND_NAME[kind].toLowerCase() + ' “' + name + '”?'))) return;
  if (!saveList(kind, loadList(kind).filter(s => s.name !== name))) return;
  if (getDefault(kind) === name) setDefault(kind, '');
  refreshSetups();
  if (name === active[kind]) setActive(kind, '');
  setupMsg(cfgKindLabel(kind) + ' “' + name + '” ' + tr('deleted.', 'gelöscht.'));
  update(false);
}

function renameConfig(kind, selId) {
  const name = $(selId).value;
  if (!name) { setupMsg(isDe() ? ('Kein ' + cfgKindLabel(kind) + ' ausgewählt.') : ('No ' + KIND_NAME[kind].toLowerCase() + ' selected.')); return; }
  const input = window.prompt(isDe() ? ('Neuer Name für ' + cfgKindLabel(kind) + ' „' + name + '“:') : ('New name for ' + KIND_NAME[kind].toLowerCase() + ' “' + name + '”:'), name);
  const newName = input === null ? '' : input.trim().slice(0, 40);
  if (!newName || newName === name) return;
  const list = loadList(kind);
  if (list.some(s => s.name === newName)) { setupMsg(isDe() ? ('Ein ' + cfgKindLabel(kind) + ' namens „' + newName + '“ existiert bereits.') : ('A ' + KIND_NAME[kind].toLowerCase() + ' named “' + newName + '” already exists.')); return; }
  const renamed = list.find(s => s.name === name);
  renamed.name = newName; renamed.t = Date.now();
  if (!saveList(kind, list)) return;
  if (getDefault(kind) === name) setDefault(kind, newName);
  refreshSetups({ [kind]: newName });
  if (name === active[kind]) setActive(kind, newName);
  else { try { if (localStorage.getItem(LAST[kind]) === name) localStorage.setItem(LAST[kind], newName); } catch (e) { /* storage not available */ } }
  setupMsg(cfgKindLabel(kind) + ' ' + tr('renamed to “', 'umbenannt in „') + newName + '“.');
}

function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), a = el('a');
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportSetups() {
  const bows = loadList('bow'), arrows = loadList('arrow');
  if (!bows.length && !arrows.length) { setupMsg(tr('Nothing to export.', 'Nichts zu exportieren.')); return; }
  downloadJson({ app: 'apex', version: 2, bows, arrows }, 'apex-setups.json');
  setupMsg(isDe() ? (bows.length + ' Bogen- und ' + arrows.length + ' Pfeil-Profil(e) exportiert.') : (bows.length + ' bow and ' + arrows.length + ' arrow config(s) exported.'));
}

// Full backup: configs, defaults (stars), tuning log and scoring log in one file
function buildBackup() {
  return { app: 'apex', version: 3, backup: true, bows: loadList('bow'), arrows: loadList('arrow'), defaults: { bow: getDefault('bow'), arrow: getDefault('arrow') }, tuning: tuneLoadAll(), scores: scLoadAll() };
}
function exportBackup() {
  const b = buildBackup();
  if (!(b.bows.length + b.arrows.length + b.tuning.length + b.scores.length)) { setupMsg(tr('Nothing to back up.', 'Nichts zu sichern.')); return; }
  downloadJson(b, 'apex-backup-' + new Date().toISOString().slice(0, 10) + '.json');
  setupMsg(isDe()
    ? ('Backup gespeichert: ' + b.bows.length + ' Bogen- und ' + b.arrows.length + ' Pfeil-Profil(e), ' + b.tuning.length + ' Tuning- und ' + b.scores.length + ' Scoring-Session(s).')
    : ('Backup saved: ' + b.bows.length + ' bow and ' + b.arrows.length + ' arrow config(s), ' + b.tuning.length + ' tuning and ' + b.scores.length + ' scoring session(s).'));
}

// Accepts only known fields of the given kind with valid values; everything else in an imported file is ignored.
function sanitizeList(list, kind) {
  const ids = new Set(CFG_IDS[kind]), out = [];
  for (const s of list) {
    if (!s || typeof s.name !== 'string' || !s.values || typeof s.values !== 'object') continue;
    const name = s.name.trim().slice(0, 40);
    if (!name) continue;
    const values = {};
    for (const [k, val] of Object.entries(upgradeValues(s.values))) {
      if (!ids.has(k)) continue;
      const eq = EQUIP.find(e => e[0] === k);
      if (eq) {
        if (eq[1] === 'text') { if (typeof val === 'string') values[k] = val.slice(0, 60); }
        else if (Array.isArray(eq[1])) { if (eq[1].includes(val)) values[k] = val; }
        else if (val === '') values[k] = '';
        else if (Number.isFinite(parseFloat(val))) values[k] = String(parseFloat(val));
      }
      else if (k === 'fletch') { if (FLETCH_KEYS.includes(val)) values[k] = val; }
      else if (k === 'fdCurve') { if (typeof val === 'string') values[k] = val.replace(/[^0-9.,;\s-]/g, '').slice(0, 1000); }
      else if (val === '') values[k] = '';
      else if (Number.isFinite(parseFloat(val))) values[k] = String(parseFloat(val));
    }
    if (Object.keys(values).length) out.push({ name, values, t: Number.isFinite(s.t) ? s.t : 0 });
  }
  return out;
}

// Understands the current file format (bows + arrows) and the combined setups of earlier versions
function sanitizeImport(data) {
  if (data && (Array.isArray(data.bows) || Array.isArray(data.arrows))) {
    return { bow: sanitizeList(Array.isArray(data.bows) ? data.bows : [], 'bow'), arrow: sanitizeList(Array.isArray(data.arrows) ? data.arrows : [], 'arrow') };
  }
  const old = Array.isArray(data) ? data : data && Array.isArray(data.setups) ? data.setups : null;
  return old ? { bow: sanitizeList(old, 'bow'), arrow: sanitizeList(old, 'arrow') } : null;
}

// Adds the incoming sessions to the saved ones; a session with the same id is replaced
function mergeSessions(saved, incoming, max) {
  const out = [...saved];
  for (const s of incoming) {
    const i = out.findIndex(x => x.id === s.id);
    if (i >= 0) out[i] = s; else out.push(s);
  }
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, max);
}

async function importSetups(file) {
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) { setupMsg('File is too large.'); return; }
  let data = null;
  try { data = JSON.parse(await file.text()); } catch (e) { /* not JSON: applyImport reports it */ }
  applyImport(data, ' imported. Configs and sessions with the same name or id were replaced.');
}

// Merges parsed backup data into the saved data; returns false when nothing valid was found or saving failed.
// newest = true (Google Drive sync): a config with the same name is only replaced when the incoming one was changed later.
function applyImport(data, doneText, newest = false) {
  let incoming;
  try { incoming = sanitizeImport(data) || { bow: [], arrow: [] }; } catch (e) { incoming = null; }
  const part = key => (data && typeof data === 'object' && !Array.isArray(data) ? data[key] : null);
  const tuning = incoming ? tuneClean(part('tuning')) : [], scores = incoming ? scClean(part('scores')) : [];
  if (!incoming || !(incoming.bow.length + incoming.arrow.length + tuning.length + scores.length)) { setupMsg('No valid data found in this file.'); return false; }
  for (const kind of ['bow', 'arrow']) {
    const list = loadList(kind);
    for (const s of incoming[kind]) {
      const i = list.findIndex(x => x.name === s.name);
      if (i < 0) list.push(s);
      else if (!newest || (s.t || 0) > (list[i].t || 0)) list[i] = s;
    }
    if (!saveList(kind, list)) return false;
    const d = part('defaults') && part('defaults')[kind];   // default (star) of a full backup
    const keep = newest && list.some(s => s.name === getDefault(kind));   // sync: a valid local star wins
    if (!keep && typeof d === 'string' && list.some(s => s.name === d)) setDefault(kind, d);
  }
  if (tuning.length && !tuneSaveAll(mergeSessions(tuneLoadAll(), tuning, TUNE_MAX_SESSIONS))) return false;
  if (scores.length && !scSaveAll(mergeSessions(scLoadAll(), scores, SC_MAX_SESSIONS))) return false;
  refreshSetups(newest ? {} : { bow: incoming.bow[0] && incoming.bow[0].name, arrow: incoming.arrow[0] && incoming.arrow[0].name });
  setupMsg(isDe()
    ? (incoming.bow.length + ' Bogen- und ' + incoming.arrow.length + ' Pfeil-Profil(e)'
      + (tuning.length || scores.length ? ', ' + tuning.length + ' Tuning- und ' + scores.length + ' Scoring-Session(s)' : '')
      + doneText)
    : (incoming.bow.length + ' bow and ' + incoming.arrow.length + ' arrow config(s)'
      + (tuning.length || scores.length ? ', ' + tuning.length + ' tuning and ' + scores.length + ' scoring session(s)' : '')
      + doneText));
  return true;
}

// ---------- Menu and dialogs ----------
function setupMenu() {
  // A tool that needs a bow and / or arrow config is not started without it
  const configMissing = b => {
    const missing = (b.dataset.needs || '').split(' ').filter(k => k && !active[k]);
    if (!missing.length) return false;
    const what = isDe() ? ('Kein aktives ' + missing.map(cfgKindLabel).join(' und ') + ' geladen') : ('No active ' + missing.join(' and ') + ' config');
    window.scrollTo(0, 0);
    setupMsg(isDe() ? (what + '. Lade eines unter „Aktive Equipment-Profile“ oder nutze den Assistenten.') : (what + '. Load one under “Active Equipment Profiles” or use the setup wizard.'));
    showToast(what);
    return true;
  };
  const updateNavActive = activeTarget => {
    document.querySelectorAll('.bnav-btn').forEach(b => {
      const isHome = activeTarget === 'home' && b.hasAttribute('data-home');
      const isDlg = b.dataset.open && b.dataset.open === activeTarget;
      const isGo = b.dataset.go && activeTarget === 'flight';
      b.classList.toggle('on', !!(isHome || isDlg || isGo));
    });
  };
  updateNavActive('home');
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    if (configMissing(b)) return;
    updateNavActive('flight');
    go(parseInt(b.dataset.go, 10));
  }));
  document.querySelectorAll('[data-home]').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    updateNavActive('home');
    window.scrollTo(0, 0);
  }));
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
    if (configMissing(b)) return;
    const dlg = $(b.dataset.open);
    if (b.dataset.open === 'wizardDlg') wizOpen();
    if (!dlg.open) dlg.showModal();
    updateNavActive(b.dataset.open);
    if (b.dataset.target) $(b.dataset.target).scrollIntoView();
  }));
  document.querySelectorAll('dialog').forEach(dlg => {
    dlg.addEventListener('close', () => {
      const anyOpen = document.querySelector('dialog[open]');
      if (!anyOpen) updateNavActive('home');
    });
    dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlg.close()));
  });
}


// ---------- Setup wizard ----------
// [field id, title, explanation (\n = new paragraph)]
const WIZ = [
  ['eqRiserMake', 'Riser manufacturer', 'Choose the maker of your riser (the handle section of the bow). Choose “Other” if it is not listed.'],
  ['eqRiser', 'Riser model', 'Choose your riser model from the list of the manufacturer. The name is printed on the riser. Choose Other if it is not listed; the next step then asks for the name.'],
  ['eqRiserOther', 'Riser name', 'Enter the model name of your riser, e.g. Formula Xi.'],
  ['eqRiserLen', 'Riser length', 'The length of the riser in inches: 23″, 25″ or 27″. It is stamped on the riser or listed in its data sheet. Together with the limb length it gives the bow length.'],
  ['eqLimbMake', 'Limb manufacturer', 'Choose the maker of your limbs. Choose “Other” if it is not listed.'],
  ['eqLimbs', 'Limb model', 'Choose your limb model from the list of the manufacturer. The name is printed on the limbs. Choose Other if it is not listed; the next step then asks for the name. The limb weight comes in a later step.'],
  ['eqLimbsOther', 'Limb name', 'Enter the model name of your limbs, e.g. Velos.'],
  ['eqLimbLen', 'Limb length', 'Short, medium or long, as printed on the limbs. Riser length plus limb length gives the bow length, e.g. a 25″ riser with medium limbs is a 68″ bow.'],
  ['eqLimbType', 'Limb type', 'Full carbon, carbon with foam or wood core, wood core with glass fibre, foam core with glass fibre, or solid wood. Carbon limbs are stiff and quick; glass and wood limbs (typical beginner limbs) are softer. The spine calculator takes this into account.'],
  ['w28', 'Limb draw weight (at 28″)', 'The draw weight printed on your limbs, e.g. 38#. It is always stated for a draw length of 28″.\nLook for the sticker on the lower side of each limb. Enter the value in lbs. This is the most important input for arrow speed.'],
  ['wmeas', 'Measured draw weight', 'Optional. If you have measured your bow with a scale at your own draw length, enter that value in lbs.\nIf you leave it empty, BareboWorks calculates it: weight at 28″ plus about 2 lbs for every additional inch of draw length.'],
  ['dl', 'Draw length (AMO)', 'Measure the distance from the nock groove to the pivot point of the grip (the deepest point of the grip) at full draw, and add 1¾″. A marked arrow or your bow shop can help.\nTypical values are 26–30″.'],
  ['bhIn', 'Brace height', 'The distance from the pivot point of the grip to the string, in inches. Measure it with a ruler or bracing gauge with the bow strung.\nTypical values are 8–9″. A lower brace height means a longer power stroke and more speed.'],
  ['fs', 'Force-draw curve factor', 'Estimate. It describes how much of “draw weight × power stroke” is stored as energy. A linear bow would be 0.50, recurve bows are 0.55–0.62.\nLeave the default unless you have better data.'],
  ['ms', 'String mass', 'Estimate. The mass of your string including serving and nocking point, in grain. Typical strings weigh 100–190 gr. One third of it is accelerated with the arrow.\nLeave the default if you do not know it.'],
  ['ml', 'Limb equivalent mass', 'Estimate. The part of the limb mass that is accelerated together with the arrow, in grain. Typically 30–80 gr.\nLeave the default if you do not know it.'],
  ['eta', 'Efficiency', 'Estimate. The share of the stored energy that reaches the arrow; the rest is lost to friction and vibration. 0.92 is a good starting value.\nIf you enter a chronograph speed later, this value is calibrated automatically.'],
  ['tillerIn', 'Tiller', 'Information only, it does not change the calculation. Lower limb distance minus upper limb distance to the string, in inches. Negative means the upper distance is larger. The Tiller calculator gives the recommended value for your string walk.'],
  ['eqStringMat', 'String material', 'The material of your string. Dacron stretches more and is slower; modern Dyneema-type materials (Fast Flight, BCY 8125 / 8190, 452X) are faster. Choose the closest match.'],
  ['eqString', 'String details', 'Optional. Maker, number of strands and serving, e.g. “16 strands, 0.014 serving”.'],
  ['eqRest', 'Arrow rest', 'What your arrow lies on. Without a rest it lies on the shelf, often with a pad of felt, leather or hair. Stick-on rests are glued to the riser window; flipper rests have a spring or magnetic arm that gets out of the way when the arrow is released and are mounted either with adhesive or under the plunger; wrap-around rests are held by the plunger; a Bi-Drop (e.g. Zniper) is a passive magnetic flipper whose finger folds both down and inward when the arrow is released and snaps back by magnet. Drop-away rests (mostly compound) fall away on release, capture and brush rests surround the arrow. Pick the closest match.'],
  ['eqShelf', 'Shoot over the shelf?', 'Yes: the arrow lies on or directly above the shelf of the riser.\nNo: the rest holds the arrow clear of the shelf.'],
  ['eqButton', 'Button / plunger', 'The spring-loaded plunger (button) in the riser that cushions the arrow. Choose the maker, or “None” if you shoot without one.'],
  ['eqPlunger', 'Button model / spring', 'Optional. The model and spring setting of your button, e.g. “Ultima RC, medium spring”.'],
  ['eqStab', 'Stabilizer / weights', 'Optional. Your stabilizer and weights. Enter “none” if you shoot without a stabilizer.'],
  ['eqTab', 'Tab / glove', 'Optional. The finger protection you use, e.g. a tab and its model.'],
  ['eqGrip', 'String hand', 'How you hold the string: split fingers (one finger above the arrow, two below) or three under (all fingers below the arrow). Information only.'],
  ['len', 'Arrow length', 'Measure from the bottom of the nock groove to the end of the shaft (without the point), in inches.\nThe length affects the arrow mass and the geometry for the string walk.'],
  ['gpi', 'Shaft weight (GPI)', 'Grains per inch of your bare shaft. You find it on the manufacturer’s data sheet or on the shaft box, e.g. 8.0.'],
  ['point', 'Point weight', 'The weight of the point in grain, e.g. 100. It is printed on the packaging or you can weigh it.\nA heavier point increases the FOC, but makes the arrow slower.'],
  ['insert', 'Insert / pin weight', 'The weight of the insert or pin in the front of the shaft, in grain. Enter 0 if there is none.'],
  ['nock', 'Nock weight', 'The weight of the nock in grain, typically 3–10 gr.'],
  ['wrap', 'Wrap / lacquer weight', 'Extra weight from wraps, lacquer or paint, in grain. Enter 0 if there is none.'],
  ['dia', 'Shaft outer diameter', 'The outer diameter of the shaft in mm, from the data sheet or measured with a caliper. Typical values are 5.7–6.5 mm.\nThe frontal area and surface of the shaft determine the air drag.'],
  ['fletch', 'Fletching', 'Choose the fletching you shoot. The preset fills in number, length, height and weight. Choose “Custom values” if yours differs; the wizard then asks for each value.'],
  ['fn', 'Number of feathers / vanes', 'How many feathers or vanes are on your arrow. Usually 3.'],
  ['fl', 'Fletching length', 'The length of one feather or vane in mm, e.g. 50 mm for a 2″ vane.'],
  ['fh', 'Fletching height', 'The height of one feather or vane in mm, typically 8–15 mm.'],
  ['fm', 'Weight per feather / vane', 'The weight of one feather or vane in grain, typically 3–9 gr. Weigh a few and take the average.'],
  ['dragcal', 'Drag factor', 'Leave it at 1.0 for now, this is the model estimate.\nLater, if your arrows hit lower than calculated at 50–70 m, raise it; if they hit higher, lower it.'],
  ['vmeas', 'Measured speed', 'Optional. If you have measured the speed of exactly this arrow with a chronograph, enter it in m/s. It replaces the calculated speed and calibrates the efficiency.\nLeave it empty if you do not have one.'],
  ['spine', 'Spine', 'Information only, it does not change the calculation. The stiffness value of your shaft.'],
  ['eqNockIn', 'Nocking point height', 'Optional. The height of the nocking point above a line square (90°) to the string from the arrow rest, for this arrow. You can measure it with a nock-point square. Typical values are 0.12–0.5″ (3–12 mm). A higher nocking point means less string walk. It is saved with the arrow config.\nLeave it empty to ignore it.'],
  ['calw', 'Your real string walk', 'Optional but very useful. If you already know the string walk you really use with this arrow for a certain distance, enter it in mm. BareboWorks adjusts the eye-to-arrow distance so the model matches your real value. It is saved with the arrow config.\nLeave it empty if you do not know it yet.'],
  ['cald', 'Distance of your string walk', 'The distance in metres at which the string walk from the previous step applies, e.g. 18. Leave it empty if you left the previous value empty.'],
  ['hgt', 'Body height', 'Your body height in cm. From it BareboWorks estimates your eye height and the distance between your eye and the arrow.'],
  ['th', 'Target center height', 'The height of the target center above the ground in metres. For WA targets it is 1.30 m. Change it only if your target is set up differently.'],
  ['temp', 'Temperature', 'The air temperature at the range in °C. It only changes the air density slightly.'],
  ['alt', 'Altitude', 'The altitude of the range above sea level in metres. It only changes the air density slightly.'],
  ['dist', 'Target distance', 'The distance to the target in metres. BareboWorks then shows the string walk and the aiming point that put the arrow in the center.'],
  ['face', 'Target face', 'The diameter of the target face. It only matters for showing which ring you hit.'],
  ['bowName', 'Save your bow config', 'Optional. Give your bow config a name, e.g. “My bow 38 lbs”. It saves your bow, archer and equipment values. Leave it empty to skip saving.'],
  ['arrowName', 'Save your arrow config', 'Optional. Give your arrow config a name, e.g. “Carbon 470 · 120 gr”. It saves your arrow values, so you can combine it with any bow config later. Leave it empty to skip saving.\nThen you see your result.']
];
const WIZ_CUSTOM = ['fn', 'fl', 'fh', 'fm'];
let wz = 0;

const wizList = () => WIZ.filter(w => ($('fletch').value === 'custom' || !WIZ_CUSTOM.includes(w[0]))
  && (w[0] !== 'eqRiserOther' || $('eqRiser').value === 'other') && (w[0] !== 'eqLimbsOther' || $('eqLimbs').value === 'other'));

const WIZ_DE = {
  eqRiserMake: ['Mittelteil-Hersteller', 'Wähle den Hersteller deines Mittelteils. Wähle „Anderes“, wenn er nicht gelistet ist.'],
  eqRiser: ['Mittelteil-Modell', 'Wähle dein Modell aus der Liste des Herstellers. Der Name steht auf dem Mittelteil.'],
  eqRiserOther: ['Mittelteil-Name', 'Gib den Modellnamen deines Mittelteils ein.'],
  eqRiserLen: ['Mittelteil-Länge', 'Länge des Mittelteils in Zoll (23″, 25″ oder 27″). Zusammen mit der Wurfarmlänge ergibt sich die Bogenlänge.'],
  eqLimbMake: ['Wurfarm-Hersteller', 'Wähle den Hersteller deiner Wurfarme.'],
  eqLimbs: ['Wurfarm-Modell', 'Wähle dein Wurfarm-Modell aus der Liste des Herstellers.'],
  eqLimbsOther: ['Wurfarm-Name', 'Gib den Modellnamen deiner Wurfarme ein.'],
  eqLimbLen: ['Wurfarm-Länge', 'Kurz (S), Mittel (M) oder Lang (L). Mittelteil + Wurfarme = Bogenlänge (z. B. 25″ + Medium = 68″).'],
  eqLimbType: ['Wurfarm-Typ', 'Material und Kernaufbau deiner Wurfarme (Carbon, Schaum, Holz).'],
  w28: ['Wurfarm-Zuggewicht (bei 28″)', 'Aufgedrucktes Zuggewicht bei 28″ Auszug in lbs. Größter Einfluss auf die Pfeilgeschwindigkeit.'],
  wmeas: ['Gemessenes Zuggewicht', 'Optional. Zuggewicht mit einer Bogenwaage bei deinem realen Auszug gemessen.'],
  dl: ['Auszugslänge (AMO)', 'Abstand Nockboden bis tiefster Griffpunkt bei vollem Auszug plus 1¾ Zoll.'],
  bhIn: ['Standhöhe', 'Abstand von der tiefsten Griffstelle zur Sehne.'],
  fs: ['Weg-Kraft-Kurvenfaktor', 'Beschreibt die gespeicherte Energie bezogen auf Zuggewicht × Beschleunigungsweg (Recurve ca. 0.55–0.62).'],
  ms: ['Sehnenmasse', 'Masse deiner Sehne inkl. Mittenwicklung und Nockpunkt in Grain (typisch 100–190 gr).'],
  ml: ['Wurfarm-Ersatzmasse', 'Beschleunigte Masse der Wurfarm-Enden in Grain (typisch 30–80 gr).'],
  eta: ['Wirkungsgrad', 'Anteil der gespeicherten Energie, der den Pfeil erreicht (Standard ca. 0.92).'],
  tillerIn: ['Tiller', 'Differenz unterer minus oberer Sehnenabstand zum Wurfarm.'],
  eqStringMat: ['Sehnenmaterial', 'Material deiner Sehne (Dacron, Fast Flight, BCY).'],
  eqString: ['Sehnendetails', 'Strangzahl, Garn und Wicklungsdetails.'],
  eqRest: ['Pfeilauflage', 'Art deiner Pfeilauflage oder Shelf-Pad.'],
  eqShelf: ['Über das Shelf schießen?', 'Liegt der Pfeil direkt auf dem Shelf auf?'],
  eqButton: ['Button / Plunger', 'Der gefederte Button im Bogenfenster.'],
  eqPlunger: ['Button-Modell / Feder', 'Modell und Federeinstellung deines Buttons.'],
  eqStab: ['Stabilisator / Gewichte', 'Zusatzgewichte und Dämpfer am Mittelteil.'],
  eqTab: ['Tab / Handschuh', 'Dein Fingerschutz.'],
  eqGrip: ['Zughand / Griff', 'Mediterraner Griff (Split) oder Three-Under (Untergriff).'],
  len: ['Pfeillänge', 'Gemessen vom tiefsten Punkt des Nockbodens bis Schaftende (ohne Spitze) in Zoll.'],
  gpi: ['Schaftgewicht (GPI)', 'Grains per Inch deines Rohschafts laut Hersteller.'],
  point: ['Spitzengewicht', 'Gewicht der Pfeilspitze in Grain.'],
  insert: ['Insert / Pin-Gewicht', 'Gewicht des Inserts oder Pins im Schaft in Grain (0 falls keine vorhanden).'],
  nock: ['Nockgewicht', 'Gewicht der Nocke in Grain (typisch 3–10 gr).'],
  wrap: ['Wrap / Lackierungsgewicht', 'Zusatzgewicht durch Wraps oder Lack in Grain.'],
  dia: ['Schaft-Außendurchmesser', 'Außendurchmesser des Schafts in mm.'],
  fletch: ['Befiederung', 'Wähle deinen Befiederungstyp.'],
  fn: ['Anzahl Federn / Vanes', 'Anzahl der Federn auf dem Pfeil (meist 3).'],
  fl: ['Befiederungslänge', 'Länge einer Feder in mm.'],
  fh: ['Befiederungshöhe', 'Höhe einer Feder in mm.'],
  fm: ['Gewicht je Feder / Vane', 'Gewicht einer einzelnen Feder in Grain.'],
  dragcal: ['Widerstandsfaktor', 'Standard 1.0 (Modellschätzung für den Luftwiderstand).'],
  vmeas: ['Gemessene Geschwindigkeit', 'Optional. Mit Chronograph gemessene Pfeilgeschwindigkeit in m/s.'],
  spine: ['Spine', 'Steifigkeitswert deines Schafts.'],
  eqNockIn: ['Nockpunkthöhe', 'Höhe des Nockpunkts über dem 90°-Winkel zur Sehne.'],
  calw: ['Dein realer Abgriff', 'Optional. Dein tatsächlicher Stringwalk-Abgriff für eine bekannte Distanz zur Feinjustierung.'],
  cald: ['Distanz für realen Abgriff', 'Zieldistanz in Metern für deinen realen Abgriff.'],
  hgt: ['Körpergröße', 'Deine Körpergröße in cm zur Bestimmung der Augenhöhe.'],
  th: ['Scheibenzentrum-Höhe', 'Höhe des Scheibenzentrums über dem Boden (WA-Standard: 1,30 m).'],
  temp: ['Temperatur', 'Lufttemperatur am Schießstand in °C.'],
  alt: ['Höhe über Meer', 'Höhe des Schießstands über dem Meeresspiegel in Metern.'],
  dist: ['Zieldistanz', 'Distanz zur Scheibe in Metern.'],
  face: ['Auflage', 'Durchmesser der Zielscheibenauflage in cm.'],
  bowName: ['Bogen-Profil speichern', 'Optional. Vergib einen Namen für dein Bogen-Profil (z. B. „Mein Bogen 38 lbs“).'],
  arrowName: ['Pfeil-Profil speichern', 'Optional. Vergib einen Namen für dein Pfeil-Profil (z. B. „Carbon 470 · 120 gr“).']
};

function wizGroup(id) {
  if (EQUIP.some(e => e[0] === id)) return isDe() ? 'Equipment' : 'Equipment';
  if (id === 'bowName' || id === 'arrowName') return isDe() ? 'Speichern' : 'Save';
  const i = STEPS.slice(0, 3).findIndex(st => st.fields.some(f => f[0] === id || f[0] === '@' + id));
  return i < 0 ? (isDe() ? '4 · Ergebnis' : '4 · Result') : (i + 1) + ' · ' + (isDe() ? (STEPS[i].nameDe || STEPS[i].name) : STEPS[i].name);
}

function wizValid(id, inp) {
  if (inp.tagName === 'SELECT' || inp.type === 'text') return '';
  const raw = inp.value.trim();
  if (raw === '' && OPTIONAL.includes(id)) return '';
  const x = parseFloat(raw), min = parseFloat(inp.min), max = parseFloat(inp.max);
  return Number.isFinite(x) && x >= min && x <= max ? '' : (isDe() ? 'Gib einen Wert zwischen ' + min + ' und ' + max + ' ein.' : 'Enter a value between ' + min + ' and ' + max + '.');
}

function wizRender() {
  const list = wizList();
  wz = Math.max(0, Math.min(wz, list.length - 1));
  const [id, enTitle, enText] = list[wz], real = $(id);
  const de = isDe() && WIZ_DE[id];
  const title = de ? de[0] : enTitle;
  const text = de ? de[1] : enText;
  $('wzProg').textContent = (isDe() ? 'Schritt ' : 'Step ') + (wz + 1) + (isDe() ? ' von ' : ' of ') + list.length + ' · ' + wizGroup(id);
  $('wzBar').style.width = ((wz + 1) / list.length * 100) + '%';
  $('wzTitle').textContent = title;
  $('wzText').replaceChildren(...text.split('\n').map(t => el('p', '', t)));
  const lab = el('label'), inp = real.tagName === 'SELECT' ? el('select') : el('input');
  if (real.tagName === 'SELECT') [...real.options].forEach(o => { const n = el('option', '', o.textContent); n.value = o.value; inp.append(n); });
  else if (real.type === 'text') { inp.type = 'text'; inp.maxLength = real.maxLength; inp.placeholder = real.placeholder; }
  else { inp.type = 'number'; inp.min = real.min; inp.max = real.max; inp.step = real.step; }
  inp.value = real.value;
  inp.addEventListener('input', () => {
    real.value = inp.value;
    real.dispatchEvent(new Event('input', { bubbles: true }));
    const err = wizValid(id, inp);
    inp.classList.toggle('bad', !!err); $('wzErr').textContent = err;
  });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') wizNext(); });
  const spanEl = el('span', '', real.closest('label').firstElementChild.textContent);
  lab.append(spanEl, inp);
  if (LEN_FIELDS[id]) { bindLongPress(inp, inp); bindLongPress(spanEl, inp); }
  if (OPTIONAL.includes(id) || inp.type === 'text') lab.append(el('small', '', isDe() ? 'Optional – kann leer bleiben.' : 'Optional – may stay empty.'));
  $('wzField').replaceChildren(lab);
  $('wzErr').textContent = '';
  $('wzBack').style.visibility = wz === 0 ? 'hidden' : 'visible';
  $('wzNext').textContent = wz === list.length - 1 ? (isDe() ? 'Ergebnis anzeigen' : 'Show result') : (isDe() ? 'Weiter' : 'Next');
}

function wizNext() {
  const list = wizList(), inp = $('wzField').querySelector('input, select');
  const err = wizValid(list[wz][0], inp);
  if (err) { inp.classList.add('bad'); $('wzErr').textContent = err; return; }
  if (wz === list.length - 1) {
    if ($('bowName').value.trim()) saveConfig('bow');
    if ($('arrowName').value.trim()) saveConfig('arrow');
    $('wizardDlg').close(); go(3); return;
  }
  wz++; wizRender();
}

function wizOpen() { wz = 0; wizRender(); }

// ---------- Start ----------
buildPanels();
migrateSetups();
refreshSetups();
Object.keys(MODEL_FIELD).forEach(fillModels);
renderCfgBar();
['bow', 'arrow'].forEach(kind => {
  const K = kind[0].toUpperCase() + kind.slice(1);
  $(kind + 'Save').onclick = () => saveConfig(kind);
  $(kind + 'Star').onclick = () => toggleDefault(kind, kind + 'List');
  $('home' + K + 'Star').onclick = () => toggleDefault(kind, 'home' + K);
  SELECTS[kind].forEach(id => $(id).addEventListener('change', renderStars));
  $(kind + 'Load').onclick = () => loadConfig(kind, kind + 'List');
  $(kind + 'Del').onclick = () => deleteConfig(kind, kind + 'List');
  $(kind + 'Edit').onclick = () => editConfig(kind, kind + 'List');
  $(kind + 'Rename').onclick = () => renameConfig(kind, kind + 'List');
  $('home' + K + 'Rename').onclick = () => renameConfig(kind, 'home' + K);
  $('home' + K + 'Edit').onclick = () => editConfig(kind, 'home' + K);
  $(kind === 'bow' ? 'cfgSaveBow' : 'cfgSaveArrow').onclick = () => { $(kind + 'Name').value = active[kind]; saveConfig(kind); };
  $('home' + K + 'Load').onclick = () => loadConfig(kind, 'home' + K);
  $('home' + K + 'Del').onclick = () => deleteConfig(kind, 'home' + K);
});
// Equipment dialog: save into the loaded bow config, or under a new name
const askBowName = () => (window.prompt(isDe() ? 'Name für das Bogen-Profil:' : 'Name for the bow config:', '') || '').trim().slice(0, 40);
const saveBowAs = name => { if (!name) return; $('bowName').value = name; saveConfig('bow'); };
$('eqSave').onclick = () => saveBowAs(active.bow || askBowName());
$('eqSaveAs').onclick = () => saveBowAs(askBowName());
$('setupExport').onclick = exportSetups;
$('setupBackup').onclick = exportBackup;
$('setupImport').onclick = () => $('setupFile').click();
$('setupFile').onchange = e => { importSetups(e.target.files[0]); e.target.value = ''; };
$('homeImport').onclick = () => $('setupFile').click();
setupMenu();
// Language initialization via i18n.js
if (window.I18n) {
  window.I18n.onChange = () => {
    applyTheme();
    setUnitLen(unitLen, false);
    updatePanelsI18n();
    renderCfgBar();
    refreshSetups({ bow: active.bow, arrow: active.arrow });
    renderStars();
    update(false);
    if (typeof scRender === 'function') { scRender(); scRenderList(); }
    if (typeof tuneRender === 'function') { tuneRender(); tuneRenderList(); }
    if (typeof spineUpdate === 'function') spineUpdate();
    if (typeof focUpdate === 'function') focUpdate();
    if (typeof tillerUpdate === 'function') tillerUpdate();
    if (typeof arrowUpdate === 'function') arrowUpdate();
    if (typeof drawlenUpdate === 'function') drawlenUpdate();
  };
  if ($('langBtn')) $('langBtn').onclick = () => window.I18n.toggle();
  window.I18n.init();
}
const toggleUnit = () => setUnitLen(unitLen === 'in' ? 'mm' : 'in', true);
$('unitBtn').onclick = toggleUnit;
$('dlgUnitBtn').onclick = toggleUnit;
setUnitLen(unitLen, false);
// The configs marked with a star are loaded at start
for (const kind of ['bow', 'arrow']) {
  let d = getDefault(kind);
  if (!d) {
    try { d = localStorage.getItem(LAST[kind]) || ''; } catch (e) {}
  }
  if (!d && loadList(kind).length) d = loadList(kind)[0].name;
  if (d && loadList(kind).some(s => s.name === d)) {
    refreshSetups({ [kind]: d });
    loadConfig(kind, kind === 'bow' ? 'homeBow' : 'homeArrow');
  }
}
refreshSetups({ bow: active.bow, arrow: active.arrow });

// Themes: auto follows the system light/dark setting
const THEMES = [['auto', 'Auto'], ['dark', 'Dark'], ['light', 'Light'], ['black', 'Black'], ['forest', 'Forest']];
const THEME_NAMES_DE = { auto: 'Auto', dark: 'Dunkel', light: 'Hell', black: 'Schwarz', forest: 'Wald' };
const systemLight = matchMedia('(prefers-color-scheme: light)');
let themePref = 'auto';
try { themePref = localStorage.getItem('blankbogen.theme') || 'auto'; } catch (e) {}
if (!THEMES.some(t => t[0] === themePref)) themePref = 'auto';
function applyTheme() {
  const theme = themePref === 'auto' ? (systemLight.matches ? 'light' : 'dark') : themePref;
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.body).backgroundColor;
  const isDe = window.I18n && window.I18n.lang === 'de';
  const prefix = isDe ? 'Design: ' : 'Theme: ';
  const name = isDe ? (THEME_NAMES_DE[themePref] || themePref) : THEMES.find(t => t[0] === themePref)[1];
  if ($('themeBtn')) $('themeBtn').textContent = prefix + name;
}
const cycleTheme = () => {
  themePref = THEMES[(THEMES.findIndex(t => t[0] === themePref) + 1) % THEMES.length][0];
  try { localStorage.setItem('blankbogen.theme', themePref); } catch (e) {}
  applyTheme();
};
$('themeBtn').onclick = cycleTheme;
systemLight.addEventListener('change', () => { if (themePref === 'auto') applyTheme(); });
applyTheme();
setupLongPressConversions();
$('wzBack').onclick = () => { wz--; wizRender(); };
$('wzNext').onclick = wizNext;
$('welcomeStart').onclick = () => { $('welcomeDlg').close(); wizOpen(); $('wizardDlg').showModal(); };
$('back').onclick = () => go(step - 1);
$('next').onclick = () => go(step + 1);
if ($('stepSave')) {
  $('stepSave').onclick = () => {
    if (step === 0) {
      const name = active.bow || askBowName();
      if (name) { $('bowName').value = name; saveConfig('bow'); }
    } else if (step === 1) {
      const name = active.arrow || (window.prompt(isDe() ? 'Name für das Pfeil-Profil:' : 'Name for the arrow config:', '') || '').trim().slice(0, 40);
      if (name) { $('arrowName').value = name; saveConfig('arrow'); }
    }
  };
}
['dist', 'face'].forEach(id => $(id).addEventListener('input', () => update(false)));
Object.keys(MODEL_FIELD).forEach(id => $(id).addEventListener('input', () => fillModels(id)));
['eqRiser', 'eqLimbs'].forEach(id => $(id).addEventListener('input', () => showOtherModel(id)));
$('eqLimbs').addEventListener('input', () => {
  const t = LIMB_MODEL_TYPE[$('eqLimbMake').value + ':' + $('eqLimbs').value];
  if (t) { $('eqLimbType').value = t; $('eqLimbType').dispatchEvent(new Event('input')); }
});
$('eqLimbType').addEventListener('input', () => {
  const p = LIMB_PRESETS[$('eqLimbType').value];
  if (p) [$('fs').value, $('ml').value, $('eta').value] = p;
});
EQUIP.forEach(e => $(e[0]).addEventListener('input', () => update(false)));
['grip', 'gapAim'].forEach(id => $(id).addEventListener('input', () => update(true)));
$('opt').onclick = () => { lastOpt = ''; update(false); };
$('fire').onclick = () => { if (!state) return; anim = { mode: 'run', t: 0, t0: performance.now() }; requestAnimationFrame(tickAnim); };
window.addEventListener('resize', () => { drawScene(); drawFace(); });
const startStep = parseInt(location.hash.slice(1), 10);
const hashStep = startStep >= 1 && startStep <= 4;
go(hashStep ? startStep - 1 : 0, hashStep);   // a #1…#4 link opens the flight path dialog at that step
if (!hashStep) {
  if (!loadList('bow').length && !loadList('arrow').length) $('welcomeDlg').showModal();   // no config yet: offer the setup wizard
}
