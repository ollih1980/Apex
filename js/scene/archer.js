'use strict';
// Right-handed barebow archer at full draw, seen from the side of the shooting line (target to the right).
// The body is drawn in a 1.75 m reference figure (metres, y up) and scaled to the entered body height.
// Bow arm: nearly straight, almost horizontal. Draw arm: elbow behind the head, hand under the jaw at the anchor.
function drawArcher(ctx, o) {
  const { u, sy, xb, hb, he, rel, gy } = o;
  const H = he / 0.936, k = H / 1.75, s = k * u;           // s = pixels per metre of the reference figure
  const yG = hb - 0.05;                                      // grip height (m)
  const armL = 0.66 * k, dy = yG - 1.45 * k;
  const reach = Math.sqrt(Math.max(0.01, armL * armL - dy * dy));
  const cx = xb - (0.195 * k + reach) * u;                   // body center line (px)
  const F = (x, y) => [cx + x * s, gy - y * s];              // reference figure -> pixels
  const hbf = hb / k;                                        // arrow height in reference metres

  const SKIN = '#e6b995', SKIN_D = '#c58d68', SHIRT = '#2f6db5', SHIRT_L = '#4b8bd3', PANTS = '#2c3444', LEATHER = '#6b4a2f';
  const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const disc = (c, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, Math.PI * 2); ctx.fill(); };
  const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); };
  const line = (a, b, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
  // tapered limb with light from the upper right
  const limb = (a, b, w1, w2, col) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    if (ny - nx < 0) { nx = -nx; ny = -ny; }
    const m = lp(a, b, 0.5), w = Math.max(w1, w2);
    const g = ctx.createLinearGradient(m[0] - nx * w / 2, m[1] - ny * w / 2, m[0] + nx * w / 2, m[1] + ny * w / 2);
    g.addColorStop(0, 'rgba(255,255,255,.20)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.32)');
    for (const fill of [col, g]) {     // one path (body + round ends) per fill, so the shading has no seams
      ctx.fillStyle = fill; ctx.beginPath();
      ctx.moveTo(a[0] + nx * w1 / 2, a[1] + ny * w1 / 2); ctx.lineTo(b[0] + nx * w2 / 2, b[1] + ny * w2 / 2);
      ctx.lineTo(b[0] - nx * w2 / 2, b[1] - ny * w2 / 2); ctx.lineTo(a[0] - nx * w1 / 2, a[1] - ny * w1 / 2); ctx.closePath();
      ctx.moveTo(a[0] + w1 / 2, a[1]); ctx.arc(a[0], a[1], w1 / 2, 0, Math.PI * 2);
      ctx.moveTo(b[0] + w2 / 2, b[1]); ctx.arc(b[0], b[1], w2 / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  // closed bezier outline from reference-figure points: [x, y] then triples [c1, c2, p]
  const shape = (start, segs, col, shadeX) => {
    const path = () => { ctx.beginPath(); ctx.moveTo(...F(...start)); for (const sg of segs) { if (sg.length === 2) ctx.quadraticCurveTo(...F(...sg[0]), ...F(...sg[1])); else if (sg.length === 3) ctx.bezierCurveTo(...F(...sg[0]), ...F(...sg[1]), ...F(...sg[2])); else ctx.lineTo(...F(...sg[0])); } ctx.closePath(); };
    ctx.fillStyle = col; path(); ctx.fill();
    if (shadeX) { const g = ctx.createLinearGradient(F(shadeX[0], 0)[0], 0, F(shadeX[1], 0)[0], 0); g.addColorStop(0, 'rgba(0,0,0,.30)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,.16)'); ctx.fillStyle = g; path(); ctx.fill(); }
  };

  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,.30)'; ctx.beginPath(); ctx.ellipse(cx, gy + 3, 0.32 * s, 0.02 * s + 3, 0, 0, Math.PI * 2); ctx.fill();

  // shoes, trousers (feet straddle the shooting line, so they are spread along the target direction)
  for (const sg of [-1, 1]) {
    const f = F(sg * 0.15, 0.045), sole = F(sg * 0.15, 0.012);
    ctx.fillStyle = '#eceff3'; ctx.beginPath(); ctx.ellipse(f[0], f[1], 0.07 * s, 0.046 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(f[0] - 0.012 * s, f[1] + 0.01 * s, 0.05 * s, 0.03 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#23262c'; ctx.beginPath(); ctx.ellipse(sole[0], sole[1], 0.066 * s, 0.015 * s, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) line(F(sg * 0.15 - 0.022, 0.06 + i * 0.012), F(sg * 0.15 + 0.022, 0.06 + i * 0.012), 'rgba(60,70,90,.55)', Math.max(1, 0.004 * s));
  }
  for (const sg of [-1, 1]) {
    const col = sg < 0 ? '#252c3a' : PANTS;
    limb(F(sg * 0.085, 0.86), F(sg * 0.118, 0.47), 0.205 * s, 0.15 * s, col);
    limb(F(sg * 0.118, 0.47), F(sg * 0.148, 0.095), 0.15 * s, 0.115 * s, col);
    line(F(sg * 0.148 - 0.05, 0.09), F(sg * 0.148 + 0.05, 0.09), 'rgba(0,0,0,.35)', Math.max(1, 0.006 * s));
  }
  shape([-0.175, 0.95], [[[0.175, 0.95]], [[0.175, 0.80]], [[0.0, 0.76]], [[-0.175, 0.80]]], PANTS, [-0.18, 0.18]);

  // neck
  limb(F(0.0, 1.45), F(0.008, 1.56), 0.10 * s, 0.095 * s, SKIN_D);
  // polo shirt (untucked), shoulders slightly sloped, chest wider than the waist
  shape([-0.055, 1.50], [
    [[-0.12, 1.50], [-0.17, 1.48], [-0.205, 1.445]],
    [[-0.225, 1.38], [-0.195, 1.30], [-0.185, 1.20]],
    [[-0.172, 1.10], [-0.185, 1.00], [-0.18, 0.90]],
    [[0.0, 0.885], [0.0, 0.885], [0.18, 0.90]],
    [[0.185, 1.00], [0.172, 1.10], [0.185, 1.20]],
    [[0.195, 1.30], [0.225, 1.38], [0.205, 1.445]],
    [[0.17, 1.48], [0.12, 1.50], [0.055, 1.50]]], SHIRT, [-0.2, 0.2]);
  line(F(-0.17, 0.915), F(0.17, 0.915), 'rgba(0,0,0,.22)', Math.max(1, 0.006 * s));
  line(F(0, 1.46), F(0, 1.33), 'rgba(0,0,0,.28)', Math.max(1, 0.005 * s));
  for (const y of [1.43, 1.37]) disc(F(0.012, y), Math.max(1, 0.007 * s), '#dfe7f1');
  poly([F(-0.065, 1.50), F(-0.02, 1.455), F(0.0, 1.47), F(-0.03, 1.512)], SHIRT_L);
  poly([F(0.065, 1.50), F(0.02, 1.455), F(0.0, 1.47), F(0.03, 1.512)], SHIRT_L);

  // hip quiver on the right side (screen left) with arrows
  const q0 = F(-0.205, 0.83), q1 = F(-0.255, 1.04);
  for (const [dx, col] of [[-0.02, '#e63946'], [0.0, '#f4d35e'], [0.02, '#2a9d8f']]) {
    const t = F(-0.255 + dx * 1.4, 1.04), top = F(-0.285 + dx * 2.4, 1.17);
    line(t, top, '#3a3f47', Math.max(1.2, 0.007 * s)); line(lp(t, top, 0.62), top, col, Math.max(2.5, 0.016 * s));
  }
  limb(q0, q1, 0.075 * s, 0.08 * s, LEATHER);

  // bow arm: from the shoulder nearly straight to the grip
  const shB = F(0.195, 1.45), grip = [xb, sy(yG)];
  const wristB = [xb - 0.045 * u, sy(yG + 0.004)];
  const elbB = lp(shB, wristB, 0.52); elbB[1] += 0.008 * s;
  limb(shB, lp(shB, elbB, 0.62), 0.098 * s, 0.088 * s, SHIRT);
  limb(lp(shB, elbB, 0.55), elbB, 0.075 * s, 0.066 * s, SKIN);
  limb(elbB, wristB, 0.066 * s, 0.05 * s, SKIN);
  limb(lp(elbB, wristB, 0.22), lp(elbB, wristB, 0.74), 0.07 * s, 0.058 * s, '#22262e');             // arm guard
  line(lp(elbB, wristB, 0.34), lp(elbB, wristB, 0.34), '#fff', 1);
  for (const t of [0.34, 0.5, 0.66]) { const p = lp(elbB, wristB, t); disc(p, Math.max(1.2, 0.008 * s), 'rgba(255,255,255,.35)'); }

  // head in profile, looking at the target
  const Hd = (x, y) => F(0.015 + x, 1.632 + y);
  const hs = (start, segs, col) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(...Hd(...start));
    for (const sg of segs) { if (sg.length === 2) ctx.quadraticCurveTo(...Hd(...sg[0]), ...Hd(...sg[1])); else if (sg.length === 3) ctx.bezierCurveTo(...Hd(...sg[0]), ...Hd(...sg[1]), ...Hd(...sg[2])); else ctx.lineTo(...Hd(...sg[0])); }
    ctx.closePath(); ctx.fill();
  };
  hs([-0.07, -0.10], [[[-0.112, -0.04], [-0.112, 0.07], [-0.05, 0.112]], [[0.015, 0.135], [0.085, 0.10], [0.098, 0.045]], [[0.101, 0.032], [0.103, 0.022], [0.105, 0.014]],
    [[0.109, 0.002], [0.131, -0.022]], [[0.102, -0.032]], [[0.110, -0.046], [0.100, -0.054]], [[0.104, -0.064], [0.094, -0.068]], [[0.099, -0.088], [0.080, -0.100]],
    [[0.035, -0.110], [-0.005, -0.088]], [[-0.045, -0.112]]], SKIN);
  { const g = ctx.createLinearGradient(...Hd(-0.1, 0), ...Hd(0.12, 0)); g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,.12)');
    hs([-0.07, -0.10], [[[-0.112, -0.04], [-0.112, 0.07], [-0.05, 0.112]], [[0.015, 0.135], [0.085, 0.10], [0.098, 0.045]], [[0.101, 0.032], [0.103, 0.022], [0.105, 0.014]],
      [[0.109, 0.002], [0.131, -0.022]], [[0.102, -0.032]], [[0.110, -0.046], [0.100, -0.054]], [[0.104, -0.064], [0.094, -0.068]], [[0.099, -0.088], [0.080, -0.100]],
      [[0.035, -0.110], [-0.005, -0.088]], [[-0.045, -0.112]]], g); }
  hs([-0.108, 0.022], [[[-0.122, -0.04], [-0.10, -0.08], [-0.07, -0.10]], [[-0.045, -0.075]], [[-0.03, -0.02]], [[-0.02, 0.03]]], '#3b2a20');      // hair at the back
  { const e = Hd(-0.012, -0.012); ctx.fillStyle = SKIN_D; ctx.beginPath(); ctx.ellipse(e[0], e[1], 0.017 * s, 0.03 * s, 0, 0, Math.PI * 2); ctx.fill(); }
  line(Hd(0.095, -0.056), Hd(0.085, -0.054), 'rgba(120,60,50,.8)', Math.max(1, 0.004 * s));
  line(Hd(0.058, 0.034), Hd(0.100, 0.037), '#3b2a20', Math.max(1.2, 0.006 * s));                                                                  // eyebrow
  { const e = Hd(0.074, 0.011); ctx.fillStyle = '#1c1512'; ctx.beginPath(); ctx.ellipse(e[0], e[1], 0.01 * s, 0.007 * s, 0, 0, Math.PI * 2); ctx.fill(); }
  line(Hd(-0.004, 0.016), Hd(0.05, 0.014), '#1b2230', Math.max(1.2, 0.005 * s));                                                                 // glasses: temple and tinted lens
  { const c = Hd(0.078, 0.008); const g = ctx.createLinearGradient(c[0], c[1] - 0.02 * s, c[0], c[1] + 0.02 * s); g.addColorStop(0, 'rgba(90,150,200,.65)'); g.addColorStop(1, 'rgba(20,50,80,.65)');
    ctx.fillStyle = g; ctx.strokeStyle = '#1b2230'; ctx.lineWidth = Math.max(1, 0.005 * s); ctx.beginPath(); ctx.ellipse(c[0], c[1], 0.027 * s, 0.02 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    line([c[0] - 0.012 * s, c[1] - 0.008 * s], [c[0] - 0.002 * s, c[1] - 0.013 * s], 'rgba(255,255,255,.6)', Math.max(1, 0.004 * s)); }
  hs([-0.108, 0.018], [[[-0.12, 0.115], [-0.02, 0.152], [0.05, 0.14]], [[0.095, 0.13], [0.108, 0.08], [0.102, 0.042]], [[0.0, 0.052], [-0.108, 0.018]]], '#1f3b63');            // cap
  hs([0.09, 0.052], [[[0.175, 0.034]], [[0.172, 0.020]], [[0.095, 0.034]]], '#15294a');

  // bow (recurve): limbs bend towards the archer, tips curve forward; relaxed after the release
  const kk = rel ? 0.35 : 1, B = (dx, dyy) => [xb + dx * u, sy(yG + dyy)];
  const tipT = B(-0.15 * kk, 0.885), tipB = B(-0.15 * kk, -0.885);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // stabilizer (short rod with weight) pointing to the target
  line(B(0.03, -0.005), B(0.30, -0.005), '#1a1d23', Math.max(1.5, 0.012 * u)); line(B(0.30, -0.005), B(0.36, -0.005), '#5a6270', Math.max(3, 0.03 * u));
  for (const sg of [1, -1]) {
    const p0 = B(0.02, sg * 0.19), c1 = B(0.02, sg * 0.45), c2 = B(-0.10 * kk, sg * 0.70), p3 = B(-0.17 * kk, sg * 0.84), tip = B(-0.15 * kk, sg * 0.885);
    for (const [col, wd] of [['#14171c', 0.034 * u], ['#c99a3f', Math.max(1, 0.006 * u)]]) {
      ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]);
      ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p3[0], p3[1]); ctx.quadraticCurveTo(p3[0] - 0.01 * u, tip[1] - sg * 0.01 * u, tip[0], tip[1]); ctx.stroke();
    }
  }
  const r0 = B(0.02, 0.20), r1 = B(0.02, -0.20);
  line(r0, r1, '#14171c', 0.052 * u); line([r0[0] + 0.013 * u, r0[1]], [r1[0] + 0.013 * u, r1[1]], '#4a5566', Math.max(1, 0.009 * u));
  line(B(0.02, 0.075), B(0.02, -0.075), '#c94f4f', 0.056 * u);
  const nockX = cx + 0.115 * s, nockY = sy(hb);
  ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = Math.max(1, 1.2); ctx.beginPath(); ctx.moveTo(tipT[0], tipT[1]); if (!rel) ctx.lineTo(nockX, nockY); ctx.lineTo(tipB[0], tipB[1]); ctx.stroke();
  if (!rel) { ctx.fillStyle = '#ff8a3d'; ctx.fillRect(nockX - 0.004 * s, nockY - 0.018 * s, 0.014 * s, 0.036 * s); }
  if (!rel) drawArrow(ctx, xb + 0.06 * u, nockY, 1, 0, xb + 0.06 * u - nockX);

  // bow hand: palm on the grip, fingers wrapped around the front of the riser
  limb([xb - 0.03 * u, sy(yG + 0.03)], [xb - 0.03 * u, sy(yG - 0.045)], 0.062 * s, 0.056 * s, SKIN);
  for (let i = 0; i < 4; i++) limb([xb + 0.0 * u, sy(yG - 0.045 + i * 0.026)], [xb + 0.033 * u, sy(yG - 0.045 + i * 0.026)], 0.024 * s, 0.021 * s, SKIN);
  limb([xb - 0.02 * u, sy(yG + 0.045)], [xb + 0.022 * u, sy(yG + 0.075)], 0.026 * s, 0.02 * s, SKIN_D);

  // draw arm: sleeve, elbow behind the head, forearm to the hand under the jaw; after release it swings back
  const bk = rel ? 0.13 : 0;
  const shD = F(-0.195, 1.455), elbD = F(-0.285 - bk * 0.5, hbf + 0.035 - (rel ? 0.02 : 0)), wrD = F(-0.015 - bk, hbf - 0.06 + (rel ? 0.02 : 0));
  limb(shD, lp(shD, elbD, 0.72), 0.098 * s, 0.09 * s, SHIRT);
  limb(lp(shD, elbD, 0.65), elbD, 0.076 * s, 0.066 * s, SKIN);
  limb(elbD, wrD, 0.066 * s, 0.05 * s, SKIN);
  const kn = F(0.06 - bk, hbf - 0.045 + (rel ? 0.03 : 0)), fing = F(0.105 - bk, hbf - 0.02 + (rel ? 0.03 : 0));
  limb(wrD, kn, 0.055 * s, 0.052 * s, SKIN);
  for (const dyy of [0.016, 0.0, -0.016]) limb([kn[0] + 0.01 * s, kn[1] - (0.012 - dyy) * s], [fing[0], fing[1] - (0.0 - dyy) * s], 0.02 * s, 0.017 * s, dyy === 0 ? SKIN : SKIN_D);
}
