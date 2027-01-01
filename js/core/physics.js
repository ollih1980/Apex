'use strict';
// Physics model: bow -> arrow speed -> flight path -> anchor offset (gap / string walking). No wind.
(function (root) {
  const GR = 0.06479891;        // g per grain
  const G = 9.81;               // m/s²
  const LBS_PER_INCH = 2.0;     // draw-weight change per inch of draw length (rule of thumb)
  const AMO_PIVOT_IN = 1.75;    // AMO draw length is measured to 1.75" behind the grip pivot

  // Air density from temperature (°C) and altitude (m a.s.l.), barometric formula
  function airDensity(tC, altM) {
    const p = 101325 * Math.pow(1 - 2.25577e-5 * altM, 5.25588);
    return p / (287.05 * (tC + 273.15));
  }

  // Arrow mass in kg
  function arrowMass(a) {
    return ((a.gpi * a.len + a.point + a.insert + a.nock + a.wrap) * GR + a.fn * a.fm) / 1000;
  }

  // Front of Center in % (positions in m from the nock groove, simplified assumptions)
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

  // Effective drag area Cd·A (m²): frontal area + shaft friction + fletching
  function dragArea(a) {
    const d = a.dia / 1000, Ls = a.len * 0.0254;
    const front = 1.0 * Math.PI * d * d / 4;
    const skin = 0.003 * Math.PI * d * Ls;
    const fletchSkin = a.fn * 0.01 * (a.fl / 1000) * (a.fh / 1000);
    const fletchFront = a.fn * 1.0 * (a.fh / 1000) * 0.0007;
    return (front + skin + fletchSkin + fletchFront) * a.dragcal;
  }

  // Stored energy (J) from a measured force-draw curve by the trapezoidal rule.
  // curve: [[draw length in, force lbs], ...] ascending; bhCm: brace height in cm. Draw lengths are AMO like the rest of the model.
  function curveEnergy(curve, bhCm) {
    const s = curve.map(([dl]) => (dl - AMO_PIVOT_IN) * 0.0254 - bhCm / 100);
    let E = 0;
    for (let i = 0; i < curve.length - 1; i++) E += (curve[i][1] + curve[i + 1][1]) / 2 * 4.44822 * (s[i + 1] - s[i]);
    return E;
  }

  // Energy balance: v = sqrt(2·η·E / (m_Pfeil + m_Sehne/3 + m_Wurfarm,eff)), η = 1 − hysteresis loss.
  // E = integral of the force-draw curve b.curve (≥ 2 points) if given, otherwise fs·W·d.
  function launchSpeed(b, m) {
    const W = (b.wmeas > 0 ? b.wmeas : b.w28 + LBS_PER_INCH * (b.dl - 28)) * 4.44822;   // N at the archer's draw length
    const d = (b.dl - AMO_PIVOT_IN) * 0.0254 - b.bh / 100;                // power stroke in m
    const E = b.curve && b.curve.length >= 2 ? curveEnergy(b.curve, b.bh) : b.fs * W * d;   // stored energy in J
    const meff = m + b.ms / 3000 + b.ml / 1000;
    const vModel = Math.sqrt(2 * b.eta * E / meff);
    const v = b.vmeas > 0 ? b.vmeas : vModel;
    const ke = 0.5 * m * v * v;
    return { v, vModel, W, d, E, ke, fps: v / 0.3048, kmh: v * 3.6, p: m * v, etaArrow: ke / E };
  }

  // Limb virtual mass (kg) from two chronograph speeds with arrow masses m1, m2 (kg), string mass msKg (kg).
  // Same stored energy for both shots: (m1 + M)·v1² = (m2 + M)·v2², M = m_limb + m_string/3. Null if the result is not physical.
  function calibrateLimbMass(m1, v1, m2, v2, msKg) {
    const ml = (m2 * v2 * v2 - m1 * v1 * v1) / (v1 * v1 - v2 * v2) - msKg / 3;
    return Number.isFinite(ml) && ml >= 0 ? ml : null;
  }

  // Flight path (midpoint method). p: {m, cda, rho, v0, h0}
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

  // State when crossing x = dist (null if the ground is hit first)
  function atDistance(pts, dist) {
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].x >= dist) {
        const a = pts[i - 1], b = pts[i], f = (dist - a.x) / (b.x - a.x);
        return { x: dist, y: a.y + f * (b.y - a.y), v: a.v + f * (b.v - a.v), t: a.t + f * (b.t - a.t), i };
      }
    }
    return null;
  }

  // Launch angle (degrees) at which the arrow reaches height th at dist (bisection)
  function solveAngle(p, dist, th) {
    const yAt = ang => { const r = atDistance(simulate(p, ang, dist), dist); return r ? r.y : -Infinity; };
    let lo = -10, hi = 45;
    if (yAt(hi) < th) return null;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (yAt(mid) < th) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  // Height of the sight line (eye -> arrow tip) at distance D. eps (deg): the arrow axis points this much above the flight direction (nocking point)
  function aimY(angDeg, h0, s, e, Lt, D, eps) {
    const a = (angDeg + (eps || 0)) * Math.PI / 180, xt = Lt * Math.cos(a), yt = h0 + Lt * Math.sin(a), ye = h0 + s;
    return ye + (yt - ye) / (xt + e) * (D + e);
  }

  // Vertical distance eye–arrow axis so that the tip points exactly at (D, th)
  function eyeOffsetNeeded(angDeg, h0, e, Lt, D, th, eps) {
    const a = (angDeg + (eps || 0)) * Math.PI / 180, xt = Lt * Math.cos(a), yt = h0 + Lt * Math.sin(a);
    const ye = yt - (th - yt) / (D - xt) * (xt + e);
    return ye - h0;
  }

  // Full analysis for one distance. P: {m,cda,rho,v0,he,s0,e,Lt,th,eps}
  function analyse(P, D) {
    const base = { m: P.m, cda: P.cda, rho: P.rho, v0: P.v0 };
    // Gap: fingers at the nock (s0), tip points above/below the target centre
    const h0 = P.he - P.s0;
    const alpha = solveAngle({ ...base, h0 }, D, P.th);
    if (alpha === null) return null;
    const pts = simulate({ ...base, h0 }, alpha, D);
    const hit = atDistance(pts, D);
    const gap = P.th - aimY(alpha, h0, P.s0, P.e, P.Lt, D, P.eps);   // > 0: aim below the centre
    // String walking: tip on target centre, adjust eye–arrow distance s until consistent
    let s = P.s0, aW = alpha;
    for (let i = 0; i < 4; i++) {
      const hh = P.he - s;
      aW = solveAngle({ ...base, h0: hh }, D, P.th);
      s = eyeOffsetNeeded(aW, hh, P.e, P.Lt, D, P.th, P.eps);
    }
    return { D, alpha, gap, walk: P.s0 - s, alphaWalk: aW, t: hit.t, vD: hit.v, yD: hit.y, h0, pts: pts.slice(0, hit.i).concat([hit]) };
  }

  // Shot with chosen walk (m, downwards) and aim-point offset gapAim (m, below the centre)
  function shot(P, D, walk, gapAim) {
    const s = P.s0 - walk, h0 = P.he - s, aimH = P.th - gapAim;
    let lo = -10, hi = 45;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (aimY(mid, h0, s, P.e, P.Lt, D, P.eps) < aimH) lo = mid; else hi = mid; }
    const ang = (lo + hi) / 2;
    const pts = simulate({ m: P.m, cda: P.cda, rho: P.rho, v0: P.v0, h0 }, ang, D);
    const hit = atDistance(pts, D);
    return { ang, h0, hit, path: hit ? pts.slice(0, hit.i).concat([hit]) : pts };
  }

  // Eye–arrow-axis distance s0 (m) at which the model yields exactly the walk (m) for distance D
  function calibrateS0(G, D, walk) {
    const f = s => { const r = analyse({ ...G, s0: s }, D); return r ? r.walk : NaN; };
    let a = 0.04, b = 0.10, fa = f(a), fb = f(b);
    for (let i = 0; i < 5 && Math.abs(fb - walk) > 1e-5; i++) {
      const c = b + (walk - fb) * (b - a) / (fb - fa);
      a = b; fa = fb; b = c; fb = f(b);
    }
    return Number.isFinite(fb) && b > 0.005 && b < 0.3 && Math.abs(fb - walk) < 1e-4 ? b : null;
  }

  // FOC in % from a measured balance point: L = nock groove to end of shaft, B = nock groove to balance point (same unit)
  function focFromBalance(L, B) {
    return (B - L / 2) / L * 100;
  }

  // Point weight (gr) at which arrow a reaches the FOC target (%); null if not reachable with 0–1000 gr
  function pointForFoc(a, target) {
    const f = p => focPct({ ...a, point: p });
    if (target < f(0) || target > f(1000)) return null;
    let lo = 0, hi = 1000;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (f(mid) < target) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  // Target tiller (mm; bottom distance minus top distance, so a larger top distance is negative) for barebow string walking.
  // In practice, string walking is tuned with neutral to moderately negative tiller (0 to −6 mm / 0 to −0.24″).
  // Extreme negative tillers (> −6 mm) cause bow instability and noise across changing distances.
  function tillerRec(walkMm) {
    if (!(walkMm >= 1)) return { rec: 1, lo: 0, hi: 2 };
    const rec = Math.max(-5.0, -(walkMm <= 20 ? walkMm * 0.1 : 2.0 + (walkMm - 20) * 0.08));
    const lo = Math.max(-6.0, rec - 1.2);
    const hi = Math.min(0, rec + 1.2);
    return { rec, lo, hi };
  }

  // Static spine (deflection in 1/1000″, 28″ span, 880 g) after the Easton conversion rules.
  // Effective draw weight = real + 5 lbs per inch arrow length over 28″ + 3 lbs per 25 gr point weight over 100 gr + bow/string correction (lbs);
  // spine ≈ 24500 / Weff^1.05.
  function spineIdeal(w, len, point, corr) {
    const weff = Math.max(5, w + (len - 28) * 5 + (point - 100) / 25 * 3 + (corr || 0));
    return { weff, ideal: 24500 / Math.pow(weff, 1.05) };
  }

  const api = { GR, airDensity, arrowMass, focPct, focFromBalance, pointForFoc, spineIdeal, tillerRec, dragArea, curveEnergy, launchSpeed, calibrateLimbMass, simulate, atDistance, solveAngle, aimY, eyeOffsetNeeded, analyse, shot, calibrateS0 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Physics = api;
})(typeof window !== 'undefined' ? window : globalThis);
