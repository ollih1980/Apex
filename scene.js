'use strict';
// Scene: landscape, archer, target, trajectory. Uses the globals state/anim/ringColor from app.js.

function drawArrow(ctx, x, y, dx, dy, len) {
  const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
  const tx = x - dx * len, ty = y - dy * len, px = -dy, py = dx;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1d1f24'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
  ctx.strokeStyle = '#9aa3af'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
  ctx.fillStyle = '#dfe5ec'; ctx.beginPath();
  ctx.moveTo(x + dx * 8, y + dy * 8); ctx.lineTo(x - dx * 1 + px * 2.6, y - dy * 1 + py * 2.6); ctx.lineTo(x - dx * 1 - px * 2.6, y - dy * 1 - py * 2.6); ctx.fill();
  ctx.fillStyle = '#ff5a36';
  for (const sgn of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(tx + dx * 2, ty + dy * 2); ctx.lineTo(tx + dx * 11, ty + dy * 11);
    ctx.lineTo(tx + dx * 11 + px * 4.5 * sgn, ty + dy * 11 + py * 4.5 * sgn); ctx.lineTo(tx + dx * 2 + px * 5.5 * sgn, ty + dy * 2 + py * 5.5 * sgn);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(tx, ty, 1.8, 0, Math.PI * 2); ctx.fill();
}

function cloud(ctx, x, y, s) {
  for (const [dx, dy, r] of [[0, 0, 22], [26, -9, 28], [54, 0, 23], [28, 7, 27]]) {
    const g = ctx.createRadialGradient(x + dx * s, y + dy * s, 1, x + dx * s, y + dy * s, r * s);
    g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
  }
}

function hills(ctx, w, gy, base, amp, freq, phase, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, gy);
  for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, gy - base - amp * (0.6 + 0.4 * Math.sin(x * freq + phase)) - amp * 0.35 * Math.sin(x * freq * 2.3 + phase * 1.7));
  ctx.lineTo(w, gy); ctx.closePath(); ctx.fill();
}

function tree(ctx, x, y, h, c) {
  ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x - 2, y - h * 0.35, 4, h * 0.35);
  ctx.fillStyle = c;
  for (const [dx, dy, r] of [[0, 0.62, 0.3], [-0.15, 0.48, 0.22], [0.16, 0.48, 0.22]]) { ctx.beginPath(); ctx.arc(x + dx * h, y - dy * h, r * h, 0, Math.PI * 2); ctx.fill(); }
}

function chip(ctx, text, x, y) {
  ctx.font = '12px "Segoe UI", sans-serif';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(8,14,24,.55)'; ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, 24, 12); else ctx.rect(x, y, w, 24);
  ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(text, x + 8, y + 16);
}

function drawScene() {
  if (!state) return;
  const { S, D, sh } = state, G = S.G, th = G.th, R = state.faceD / 200;
  const cv = $('scene'), ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const path = sh.path;
  let apex = 0; for (const q of path) if (q.y > apex) apex = q.y;
  const maxY = Math.max(2.6, apex * 1.15, G.he + 0.9, th + R + 0.2);
  const gy = h - 46, sc = Math.min((gy - 12) / maxY, 0.4 * w / 1.3);   // the archer needs about 1.3 m of width
  const mL = 1.3 * sc, xs = (w - mL - 60) / D;
  const sx = x => mL + x * xs, sy = y => gy - y * sc;
  const rel = anim.mode !== 'idle';

  // Sky, sun, clouds
  let g = ctx.createLinearGradient(0, 0, 0, gy);
  g.addColorStop(0, '#12306a'); g.addColorStop(0.55, '#4f86c6'); g.addColorStop(1, '#c4dff0');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, gy);
  g = ctx.createRadialGradient(w - 90, 55, 4, w - 90, 55, 90);
  g.addColorStop(0, 'rgba(255,244,200,1)'); g.addColorStop(0.25, 'rgba(255,236,170,.65)'); g.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = g; ctx.fillRect(w - 190, 0, 190, 160);
  cloud(ctx, w * 0.22, 70, 1); cloud(ctx, w * 0.52, 46, 1.3); cloud(ctx, w * 0.78, 110, 0.8);

  // Hills and trees
  hills(ctx, w, gy, 26, 26, 0.012, 1, '#7fa2bf');
  hills(ctx, w, gy, 6, 22, 0.02, 3, '#4f8157');
  [[0.06, 78], [0.11, 56], [0.34, 64], [0.47, 48], [0.63, 70], [0.74, 52], [0.92, 84], [0.97, 60]].forEach(([f, hh], i) => tree(ctx, w * f, gy - 2, hh, i % 2 ? '#2f6b3a' : '#255a31'));

  // Lawn with mowing stripes
  g = ctx.createLinearGradient(0, gy, 0, h); g.addColorStop(0, '#46913f'); g.addColorStop(1, '#1d4a21');
  ctx.fillStyle = g; ctx.fillRect(0, gy, w, h - gy);
  const tick = D <= 20 ? 2 : D <= 50 ? 5 : 10;
  for (let d = 0, k = 0; d < D + tick; d += tick, k++) if (k % 2) { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(sx(d), gy, sx(d + tick) - sx(d), h - gy); }
  ctx.font = '11px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e4f1e2'; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
  for (let d = 0; d <= D; d += tick) { ctx.beginPath(); ctx.moveTo(sx(d), gy); ctx.lineTo(sx(d), gy + 6); ctx.stroke(); ctx.fillText(d + ' m', sx(d), gy + 20); }

  // Target: straw boss, stand, face (side view)
  const xt = sx(D), tb = Math.max(0, th - R - 0.15), tt = th + R + 0.15;
  ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(xt + 8, sy(tb) + 4); ctx.lineTo(xt - 6, gy + 8); ctx.moveTo(xt + 16, sy(tb) + 4); ctx.lineTo(xt + 30, gy + 8); ctx.stroke();
  ctx.fillStyle = '#c9a45a'; ctx.fillRect(xt + 4, sy(tt), 16, sy(tb) - sy(tt));
  ctx.strokeStyle = 'rgba(120,85,30,.55)'; ctx.lineWidth = 1;
  for (let y = sy(tt) + 4; y < sy(tb); y += 5) { ctx.beginPath(); ctx.moveTo(xt + 4, y); ctx.lineTo(xt + 20, y + 2); ctx.stroke(); }
  for (let v = 1; v <= 10; v++) {
    const rin = (10 - v) * R / 10, rout = (11 - v) * R / 10;
    ctx.fillStyle = ringColor(v);
    ctx.fillRect(xt - 3, sy(th + rout), 7, sy(th + rin) - sy(th + rout));
    ctx.fillRect(xt - 3, sy(th - rin), 7, sy(th - rout) - sy(th - rin));
  }
  ctx.fillStyle = '#fff'; ctx.font = '12px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(D + ' m', xt + 10, sy(tt) - 8);

  // Archer
  const stroke = (pts, col, wd) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
  const disc = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  drawArcher(ctx, { u: sc, sy, xb: sx(0), hb: sh.h0, he: G.he, rel, gy });

  // Trajectory
  const P = path.map(q => [sx(q.x), sy(q.y)]);
  let n = P.length - 1;
  if (anim.mode === 'run') { n = 0; while (n < path.length - 1 && path[n + 1].t <= anim.t) n++; }
  if (!rel) {
    ctx.setLineDash([7, 7]); stroke(P, 'rgba(255,214,120,.75)', 2.5); ctx.setLineDash([]);
  } else if (anim.mode === 'run') {
    const stride = 4;
    for (let i = stride; i <= n; i += stride) {
      const a = Math.pow(i / n, 1.6);
      ctx.strokeStyle = 'rgba(255,214,120,' + (0.08 + 0.85 * a).toFixed(2) + ')'; ctx.lineWidth = 1 + 2.4 * a;
      ctx.beginPath(); ctx.moveTo(P[i - stride][0], P[i - stride][1]); ctx.lineTo(P[i][0], P[i][1]); ctx.stroke();
    }
  } else {
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 10; stroke(P, '#ffd166', 2.6); ctx.shadowBlur = 0;
  }
  // Time marks
  const total = path[path.length - 1].t, dtm = total < 0.8 ? 0.1 : total < 2 ? 0.25 : 0.5;
  ctx.font = '10px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
  for (let tk = dtm, i = 0; tk < total - dtm / 2; tk += dtm) {
    while (i < path.length - 1 && path[i].t < tk) i++;
    if (rel && anim.mode === 'run' && i > n) break;
    disc(P[i][0], P[i][1], 2.6, '#fff');
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(tk.toFixed(2).replace(/0$/, '') + ' s', P[i][0], P[i][1] - 8);
  }
  if (rel) {
    const a = P[Math.max(0, n - 1)], b = P[Math.min(P.length - 1, Math.max(n, 1))];
    drawArrow(ctx, P[n][0], P[n][1], b[0] - a[0], b[1] - a[1], 38);
    if (anim.mode === 'done' && state.dev !== null) {
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5;
      for (const r of [7, 13]) { ctx.beginPath(); ctx.arc(P[n][0], P[n][1], r, 0, Math.PI * 2); ctx.stroke(); }
    }
  }
  chip(ctx, 'Launch ' + sh.ang.toFixed(2) + '° · Apex ' + apex.toFixed(2) + ' m · Heights exaggerated', 10, 10);
}
