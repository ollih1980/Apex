'use strict';
// Physikmodell: Bogen -> Pfeilgeschwindigkeit -> Flugbahn -> Abgriff (Gap / Stringwalking). Kein Wind.
(function (root) {
  const GR = 0.06479891;        // g pro grain
  const G = 9.81;               // m/s²
  const LBS_PER_INCH = 2.0;     // Zuggewichtsänderung je Zoll Auszug (Faustregel)
  const AMO_PIVOT_IN = 1.75;    // AMO-Auszug misst bis 1,75" hinter dem Griffdrehpunkt

  // Luftdichte aus Temperatur (°C) und Höhe (m ü. NN), barometrische Höhenformel
  function airDensity(tC, altM) {
    const p = 101325 * Math.pow(1 - 2.25577e-5 * altM, 5.25588);
    return p / (287.05 * (tC + 273.15));
  }

  // Pfeilmasse in kg
  function arrowMass(a) {
    return ((a.gpi * a.len + a.point + a.insert + a.nock + a.wrap) * GR + a.fn * a.fm) / 1000;
  }

  // Front of Center in % (Positionen in m ab Nockkehle, vereinfachte Annahmen)
  function focPct(a) {
    const L = a.len * 0.0254;
    const parts = [
      [a.gpi * a.len * GR, L / 2], [a.insert * GR, L - 0.012], [a.point * GR, L + 0.015],
      [a.nock * GR, -0.005], [a.wrap * GR, 0.05], [a.fn * a.fm, 0.04 + a.fl / 2000]
    ];
    const mass = parts.reduce((s, q) => s + q[0], 0);
    const xcm = parts.reduce((s, q) => s + q[0] * q[1], 0) / mass;
    return (xcm - (L + 0.02) / 2) / (L + 0.04) * 100;
  }

  // Effektive Widerstandsfläche Cd·A (m²): Stirnfläche + Schaftreibung + Befiederung
  function dragArea(a) {
    const d = a.dia / 1000, Ls = a.len * 0.0254;
    const front = 1.0 * Math.PI * d * d / 4;
    const skin = 0.003 * Math.PI * d * Ls;
    const fletchSkin = a.fn * 0.01 * (a.fl / 1000) * (a.fh / 1000);
    const fletchFront = a.fn * 1.0 * (a.fh / 1000) * 0.0007;
    return (front + skin + fletchSkin + fletchFront) * a.dragcal;
  }

  // Energiebilanz: v = sqrt(2·η·E / (m_Pfeil + m_Sehne/3 + m_Wurfarm,eff))
  function launchSpeed(b, m) {
    const W = (b.wmeas > 0 ? b.wmeas : b.w28 + LBS_PER_INCH * (b.dl - 28)) * 4.44822;   // N bei deinem Auszug
    const d = (b.dl - AMO_PIVOT_IN) * 0.0254 - b.bh / 100;                // Beschleunigungsweg in m
    const E = b.fs * W * d;                                               // gespeicherte Energie in J
    const meff = m + b.ms / 3000 + b.ml / 1000;
    const vModel = Math.sqrt(2 * b.eta * E / meff);
    const v = b.vmeas > 0 ? b.vmeas : vModel;
    return { v, vModel, W, d, E, ke: 0.5 * m * v * v };
  }

  // Flugbahn (Midpoint-Verfahren). p: {m, cda, rho, v0, h0}
  function simulate(p, angleDeg, maxX) {
    const a = angleDeg * Math.PI / 180, dt = 0.001;
    const k = 0.5 * p.rho * p.cda / p.m;
    const acc = (vx, vy) => { const v = Math.hypot(vx, vy); return [-k * v * vx, -G - k * v * vy]; };
    let x = 0, y = p.h0, vx = p.v0 * Math.cos(a), vy = p.v0 * Math.sin(a), t = 0;
    const pts = [{ x, y, v: p.v0, t }];
    while (y >= 0 && x <= maxX && t < 30) {
      const [ax1, ay1] = acc(vx, vy);
      const [ax2, ay2] = acc(vx + ax1 * dt / 2, vy + ay1 * dt / 2);
      x += (vx + ax1 * dt / 2) * dt; y += (vy + ay1 * dt / 2) * dt;
      vx += ax2 * dt; vy += ay2 * dt; t += dt;
      pts.push({ x, y, v: Math.hypot(vx, vy), t });
    }
    return pts;
  }

  // Zustand beim Überschreiten von x = dist (null, wenn vorher der Boden erreicht wird)
  function atDistance(pts, dist) {
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].x >= dist) {
        const a = pts[i - 1], b = pts[i], f = (dist - a.x) / (b.x - a.x);
        return { x: dist, y: a.y + f * (b.y - a.y), v: a.v + f * (b.v - a.v), t: a.t + f * (b.t - a.t), i };
      }
    }
    return null;
  }

  // Abschusswinkel (Grad), mit dem der Pfeil bei dist auf Höhe th trifft (Bisektion)
  function solveAngle(p, dist, th) {
    const yAt = ang => { const r = atDistance(simulate(p, ang, dist), dist); return r ? r.y : -Infinity; };
    let lo = -10, hi = 45;
    if (yAt(hi) < th) return null;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (yAt(mid) < th) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  // Höhe der Visierlinie (Auge -> Pfeilspitze) in Entfernung D
  function aimY(angDeg, h0, s, e, Lt, D) {
    const a = angDeg * Math.PI / 180, xt = Lt * Math.cos(a), yt = h0 + Lt * Math.sin(a), ye = h0 + s;
    return ye + (yt - ye) / (xt + e) * (D + e);
  }

  // Senkrechter Abstand Auge–Pfeilachse, damit die Spitze genau auf (D, th) zeigt
  function eyeOffsetNeeded(angDeg, h0, e, Lt, D, th) {
    const a = angDeg * Math.PI / 180, xt = Lt * Math.cos(a), yt = h0 + Lt * Math.sin(a);
    const ye = yt - (th - yt) / (D - xt) * (xt + e);
    return ye - h0;
  }

  // Komplettanalyse für eine Entfernung. P: {m,cda,rho,v0,he,s0,e,Lt,th}
  function analyse(P, D) {
    const base = { m: P.m, cda: P.cda, rho: P.rho, v0: P.v0 };
    // Gap: Finger am Nock (s0), Spitze zeigt über/unter die Zielmitte
    const h0 = P.he - P.s0;
    const alpha = solveAngle({ ...base, h0 }, D, P.th);
    if (alpha === null) return null;
    const pts = simulate({ ...base, h0 }, alpha, D);
    const hit = atDistance(pts, D);
    const gap = P.th - aimY(alpha, h0, P.s0, P.e, P.Lt, D);   // > 0: unterhalb der Mitte anhalten
    // Stringwalking: Spitze auf Zielmitte, Auge-Pfeil-Abstand s so lange anpassen, bis konsistent
    let s = P.s0, aW = alpha;
    for (let i = 0; i < 4; i++) {
      const hh = P.he - s;
      aW = solveAngle({ ...base, h0: hh }, D, P.th);
      s = eyeOffsetNeeded(aW, hh, P.e, P.Lt, D, P.th);
    }
    return { D, alpha, gap, walk: P.s0 - s, alphaWalk: aW, t: hit.t, vD: hit.v, yD: hit.y, h0, pts: pts.slice(0, hit.i).concat([hit]) };
  }

  // Schuss mit gewähltem Abgriff walk (m, nach unten) und Aufpunkt-Versatz gapAim (m, unter der Mitte)
  function shot(P, D, walk, gapAim) {
    const s = P.s0 - walk, h0 = P.he - s, aimH = P.th - gapAim;
    let lo = -10, hi = 45;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (aimY(mid, h0, s, P.e, P.Lt, D) < aimH) lo = mid; else hi = mid; }
    const ang = (lo + hi) / 2;
    const pts = simulate({ m: P.m, cda: P.cda, rho: P.rho, v0: P.v0, h0 }, ang, D);
    const hit = atDistance(pts, D);
    return { ang, h0, hit, path: hit ? pts.slice(0, hit.i).concat([hit]) : pts };
  }

  // Abstand Auge–Pfeilachse s0 (m), bei dem das Modell für Entfernung D genau den Abgriff walk (m) liefert
  function calibrateS0(G, D, walk) {
    const f = s => { const r = analyse({ ...G, s0: s }, D); return r ? r.walk : NaN; };
    let a = 0.04, b = 0.10, fa = f(a), fb = f(b);
    for (let i = 0; i < 5 && Math.abs(fb - walk) > 1e-5; i++) {
      const c = b + (walk - fb) * (b - a) / (fb - fa);
      a = b; fa = fb; b = c; fb = f(b);
    }
    return Number.isFinite(fb) && b > 0.005 && b < 0.3 && Math.abs(fb - walk) < 1e-4 ? b : null;
  }

  const api = { GR, airDensity, arrowMass, focPct, dragArea, launchSpeed, simulate, atDistance, solveAngle, aimY, eyeOffsetNeeded, analyse, shot, calibrateS0 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Physics = api;
})(typeof window !== 'undefined' ? window : globalThis);
