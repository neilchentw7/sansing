// 所有角色與場景都是用 Canvas 即時繪製的原創圖案
const INK = '#143a2c', FONT = '"Chiron GoRound TC","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const C = { leaf: '#2fb84a', leafD: '#128a3c', leafL: '#8be04e', white: '#fffef2', sun: '#ffd726', coral: '#ff5a4d', sky: '#35c4ea', soil: '#8a4f2a', soilD: '#66361b', straw: '#ffcf4a', strawD: '#dd9a22', pink: '#ff9fb0' };
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function fs(c, fill, lw = 0, stroke = INK) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = c.lineCap = 'round'; c.stroke(); } }
function ell(c, x, y, a, b, fill, lw = 0, stroke = INK, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot, 0, TAU); fs(c, fill, lw, stroke); }
function txt(c, s, x, y, size, fill = '#fff', stroke = INK, lw = 0, align = 'center', weight = 900) {
  c.font = `${weight} ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.strokeText(s, x, y); }
  c.fillStyle = fill; c.fillText(s, x, y);
}
function line(c, pts, color, lw) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); fs(c, null, lw, color); }

// 一片管狀蔥葉
function leaf(c, x, y, len, ang, w, col = C.leaf, lw = 4) {
  c.save(); c.translate(x, y); c.rotate(ang);
  c.beginPath(); c.moveTo(-w * .45, 0); c.bezierCurveTo(-w * .8, -len * .4, -w * .5, -len * .85, w * .12, -len); c.bezierCurveTo(w * .7, -len * .8, w * .8, -len * .35, w * .45, 0); c.closePath();
  fs(c, col, lw);
  c.beginPath(); c.moveTo(-w * .12, -len * .12); c.quadraticCurveTo(-w * .28, -len * .5, -w * .02, -len * .78); fs(c, null, Math.max(1.5, w * .16), 'rgba(255,255,255,.45)');
  c.restore();
}

function eyes(c, x, y, gap, r, mood, t = 0) {
  const blink = (t % 3.4) < .12;
  for (const s of [-1, 1]) {
    const ex = x + s * gap;
    if (mood === 'happy' || blink) { c.beginPath(); c.arc(ex, y + r * .3, r * .85, Math.PI * 1.1, Math.PI * 1.9); fs(c, null, r * .5); }
    else if (mood === 'sad') { line(c, [[ex - r * .8, y - r * .6 * s * -1 * .6], [ex + r * .8, y + r * .6 * s * -1 * .6]], INK, r * .5); }
    else { ell(c, ex, y, r, r * 1.25, INK); ell(c, ex - r * .3, y - r * .45, r * .42, r * .42, '#fff'); }
  }
}

// 主角：蔥寶。x,y 是腳底中心
function mascot(c, x, y, s, o = {}) {
  const { mood = 'idle', t = 0, coat = C.coral, item = '', flip = 1, bob = 1 } = o, b = Math.sin(t * 7) * bob;
  c.save(); c.translate(x, y); c.scale(s * flip * (1 + b * .025), s * (1 - b * .035)); c.rotate(b * .04);
  ell(c, 0, 2, 46, 9, 'rgba(10,50,30,.25)');
  for (const [i, a] of [-.75, -.36, 0, .36, .75].entries()) leaf(c, a * 24, -122, 72 - Math.abs(a) * 22, a * .95 + b * .07, 21, [C.leafD, C.leaf, C.leafL, C.leaf, C.leafD][i], 4.5);
  for (const k of [-1, 1]) { line(c, [[k * 14, -14], [k * 17, -2], [k * 25, 0]], INK, 13); line(c, [[k * 14, -14], [k * 17, -3], [k * 24, -1]], C.white, 5); }
  // 身體
  c.beginPath(); c.moveTo(-29, -126); c.bezierCurveTo(-44, -94, -48, -40, -37, -18); c.quadraticCurveTo(0, -2, 37, -18); c.bezierCurveTo(48, -40, 44, -94, 29, -126); c.quadraticCurveTo(0, -139, -29, -126); c.closePath();
  const g = c.createLinearGradient(0, -132, 0, -80); g.addColorStop(0, '#b8ec7a'); g.addColorStop(1, C.white); fs(c, g, 5);
  c.save(); c.clip();
  c.fillStyle = 'rgba(30,140,90,.13)'; c.beginPath(); c.ellipse(46, -65, 22, 80, 0, 0, TAU); c.fill();
  // 祭典短褂
  c.fillStyle = coat; c.fillRect(-60, -52, 120, 60); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-13, -54); c.lineTo(13, -54); c.lineTo(3, 0); c.lineTo(-3, 0); c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * 12 - 6, -8); c.lineTo(i * 12, -18); c.lineTo(i * 12 + 6, -8); c.fill(); }
  c.fillStyle = C.sun; c.fillRect(-60, -112, 120, 13); c.fillStyle = C.leafD; for (let i = -4; i < 5; i++) c.fillRect(i * 16 - 3, -112, 6, 13);
  c.restore();
  line(c, [[-38, -52], [38, -52]], INK, 4);
  ell(c, -39, -106, 8, 6, C.sun, 3.5);
  // 臉
  eyes(c, 0, -82, 17, 6.5, mood, t);
  ell(c, -29, -70, 7, 4.5, C.pink); ell(c, 29, -70, 7, 4.5, C.pink);
  if (mood === 'sad') { c.beginPath(); c.arc(0, -60, 6, Math.PI * 1.15, Math.PI * 1.85); fs(c, null, 3.5); }
  else { c.beginPath(); c.arc(0, -74, mood === 'happy' ? 10 : 7, .1, Math.PI - .1); c.closePath(); fs(c, C.coral, 3.5); }
  // 手與道具
  const up = mood === 'happy' ? -30 : b * 9;
  if (item) { c.save(); c.translate(56, -44 + up); c.rotate(.25 + b * .12); tool(c, item); c.restore(); }
  for (const k of [-1, 1]) { const hy = -42 + (k > 0 ? up : up * .9); line(c, [[k * 38, -42], [k * 55, hy]], INK, 17); line(c, [[k * 38, -42], [k * 55, hy]], coat, 8); ell(c, k * 57, hy, 8, 8, C.white, 3.5); }
  c.restore();
}
function tool(c, k) {
  if (k === 'hoe') { line(c, [[0, 34], [0, -66]], INK, 11); line(c, [[0, 34], [0, -66]], '#d9903d', 5); rr(c, -6, -76, 38, 15, 4); fs(c, '#b9d3dc', 4); }
  if (k === 'dibber') { line(c, [[0, 40], [0, -40]], INK, 12); line(c, [[0, 40], [0, -40]], '#d9903d', 6); line(c, [[-20, -42], [20, -42]], INK, 14); line(c, [[-20, -42], [20, -42]], C.coral, 7); }
  if (k === 'onion') { onion(c, 0, 22, 92, { lw: 3.5 }); }
}

// 青蔥（可見蔥白）。x,y 是根部
function onion(c, x, y, h, o = {}) {
  const { lw = 4, sick = false, roots = 8, sway = 0, dirt = 0, white = .42, w = h * .085 } = o, wh = h * white;
  c.save(); c.translate(x, y);
  if (roots) for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(i * w * .25, 0); c.quadraticCurveTo(i * w * .5, roots * .6, i * w * .55 + Math.sin(i * 9) * 3, roots); fs(c, null, Math.max(1.6, lw * .6), '#c79a5a'); }
  const L = sick ? ['#c9b43c', '#a8b83c', '#d8c95a'] : [C.leafD, C.leafL, C.leaf];
  leaf(c, -w * .3, -wh, (h - wh) * .84, -.3 + sway - (sick ? .35 : 0), w * 1.1, L[0], lw);
  leaf(c, w * .3, -wh, (h - wh) * .88, .3 + sway + (sick ? .4 : 0), w * 1.1, L[2], lw);
  leaf(c, 0, -wh, h - wh, sway * .8, w * 1.15, L[1], lw);
  c.beginPath(); c.moveTo(-w * .55, -wh - 2); c.lineTo(-w * .62, -h * .05); c.quadraticCurveTo(0, h * .035, w * .62, -h * .05); c.lineTo(w * .55, -wh - 2); c.closePath();
  const g = c.createLinearGradient(0, -wh, 0, 0); g.addColorStop(0, sick ? '#d8cf80' : '#c6ee90'); g.addColorStop(.45, sick ? '#efe5bd' : C.white); fs(c, g, lw);
  if (sick) for (const [a, b] of [[-.2, .55], [.25, .72], [.1, .3], [-.25, .82]]) ell(c, a * w * 2, -h * b, w * .26, w * .4, '#8b5a2a');
  if (dirt) for (let i = 0; i < 6; i++) ell(c, Math.sin(i * 5) * w * .4, -wh * (.12 + i * .14), w * .3, w * .24, `rgba(110,60,28,${dirt})`);
  c.restore();
}

function caterpillar(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s);
  for (let i = 3; i >= 0; i--) ell(c, 24 - i * -13 - 24, Math.sin(t * 9 + i) * 4, 16, 16, i % 2 ? '#9bd63a' : '#c7ea4c', 4);
  const hy = Math.sin(t * 9) * 4 - 5; ell(c, -10, hy, 21, 20, '#d7f060', 4.5);
  line(c, [[-20, hy - 17], [-25, hy - 29]], INK, 4); line(c, [[-3, hy - 18], [1, hy - 30]], INK, 4); ell(c, -25, hy - 30, 4, 4, C.coral, 2.5); ell(c, 1, hy - 31, 4, 4, C.coral, 2.5);
  ell(c, -18, hy - 2, 4, 5, INK); ell(c, -4, hy - 2, 4, 5, INK); line(c, [[-24, hy - 11], [-15, hy - 7]], INK, 3); line(c, [[2, hy - 11], [-7, hy - 7]], INK, 3);
  c.beginPath(); c.arc(-11, hy + 9, 4, Math.PI, TAU); fs(c, null, 3); c.restore();
}
function moth(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s); const f = .6 + Math.abs(Math.sin(t * 14)) * .5;
  for (const k of [-1, 1]) { ell(c, k * 21 * f, -5, 21 * f, 17, '#c98f55', 4, INK, k * .5); ell(c, k * 21 * f, -5, 7 * f, 7, '#ffe1a0'); ell(c, k * 14 * f, 13, 13 * f, 10, '#a96d38', 4, INK, -k * .5); }
  ell(c, 0, 2, 9, 20, '#f0d3a2', 4); ell(c, -4, -7, 2.6, 3.4, INK); ell(c, 4, -7, 2.6, 3.4, INK); c.restore();
}
function weed(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s); for (const a of [-1, -.5, .5, 1, 0]) leaf(c, 0, 18, 46 - Math.abs(a) * 12, a * .85 + Math.sin(t * 4) * .06, 15, a ? '#6f9c2c' : '#93bd3b', 4);
  ell(c, 0, 12, 17, 14, '#93bd3b', 4); ell(c, -6, 9, 3, 4, INK); ell(c, 6, 9, 3, 4, INK); c.beginPath(); c.arc(0, 21, 4, Math.PI, TAU); fs(c, null, 3); c.restore();
}
function ladybug(c, x, y, s, t) {
  c.save(); c.translate(x, y + Math.sin(t * 6) * 2); c.scale(s, s); ell(c, 0, -14, 14, 11, INK, 3);
  c.beginPath(); c.arc(0, 4, 24, 0, TAU); fs(c, '#ff4538', 4.5); line(c, [[0, -18], [0, 27]], INK, 4);
  for (const [a, b] of [[-12, -4], [12, -4], [-11, 12], [11, 12]]) ell(c, a, b, 4.6, 4.6, INK);
  ell(c, -6, -16, 4, 4.4, '#fff'); ell(c, 6, -16, 4, 4.4, '#fff'); ell(c, -5, -16, 2, 2.4, INK); ell(c, 7, -16, 2, 2.4, INK); c.restore();
}
function frog(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s); ell(c, -20, 18, 12, 8, '#1f9d6c', 4); ell(c, 20, 18, 12, 8, '#1f9d6c', 4);
  ell(c, 0, 6, 27, 21, '#34c98a', 4.5); ell(c, 0, 14, 17, 11, '#d9f7c8');
  for (const k of [-1, 1]) { ell(c, k * 13, -15, 10, 10, '#34c98a', 4.5); ell(c, k * 13, -15, 5, 6, INK); ell(c, k * 13 - 2, -18, 2, 2, '#fff'); ell(c, k * 19, 3, 5, 3, C.pink); }
  c.beginPath(); c.arc(0, -1, 9, .2, Math.PI - .2); fs(c, null, 3.5); c.restore();
}
function drop(c, x, y, r, mood, t) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 5) * .08);
  c.beginPath(); c.moveTo(0, -r * 1.5); c.bezierCurveTo(r * .5, -r * .8, r, -r * .35, r, r * .1); c.arc(0, r * .1, r, 0, Math.PI); c.bezierCurveTo(-r, -r * .35, -r * .5, -r * .8, 0, -r * 1.5); c.closePath(); fs(c, '#4fd0ff', 5);
  ell(c, -r * .45, -r * .35, r * .15, r * .3, 'rgba(255,255,255,.85)', 0, INK, .4); eyes(c, 0, r * .05, r * .36, r * .15, mood, t); ell(c, -r * .62, r * .36, r * .15, r * .1, C.pink); ell(c, r * .62, r * .36, r * .15, r * .1, C.pink);
  c.beginPath(); c.arc(0, r * .3, r * .2, .1, Math.PI - .1); c.closePath(); fs(c, C.coral, 3); c.restore();
}
function bag(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); rr(c, -20, -18, 40, 42, 9); fs(c, '#ffe49a', 4.5); line(c, [[-13, -20], [13, -20]], C.leafD, 8); txt(c, '肥', 0, 5, 22, C.leafD); c.restore(); }
function cloud(c, x, y, s, fill = '#fff') { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.arc(-38, 0, 24, Math.PI * .5, Math.PI * 1.5); c.arc(-12, -20, 28, Math.PI, TAU * .95); c.arc(26, -12, 24, Math.PI * 1.3, Math.PI * .1); c.arc(44, 4, 20, Math.PI * 1.5, Math.PI * .5); c.closePath(); c.fillStyle = fill; c.fill(); c.restore(); }

// 蘭陽平原場景。快取成一張圖，避免每一格重畫
const SKIES = { day: ['#16b6ea', '#b9f3e4', '#fff3a8'], sunset: ['#ff7a5c', '#ffd074', '#fff0a8'], rain: ['#5b9fc0', '#bfe6e0', '#e8f5cf'], morning: ['#35cfe0', '#d9fbd2', '#fff7b0'], festival: ['#0aa66a', '#9beb5a', '#f6ff9e'] };
function scenery(c, W, H, kind = 'day', hy = H * .42) {
  const [a, b, r] = SKIES[kind], g = c.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const sx = W * .5, u = H / 800;
  c.save(); c.beginPath(); c.rect(0, 0, W, hy); c.clip();
  const R = Math.hypot(W, H); c.globalAlpha = kind === 'rain' ? .12 : .38; c.fillStyle = r;
  for (let i = 0; i < 24; i += 2) { const p = i / 24 * TAU, q = (i + 1) / 24 * TAU; c.beginPath(); c.moveTo(sx, hy); c.lineTo(sx + Math.cos(p) * R, hy + Math.sin(p) * R); c.lineTo(sx + Math.cos(q) * R, hy + Math.sin(q) * R); c.fill(); }
  c.globalAlpha = 1;
  if (kind !== 'rain') { ell(c, sx, hy - 18 * u, 108 * u, 108 * u, 'rgba(255,250,180,.55)'); ell(c, sx, hy - 18 * u, 84 * u, 84 * u, C.sun); }
  const R1 = seeded(77); for (let i = 0; i < Math.max(3, W / u / 210); i++) cloud(c, (i + R1() * .6) * 220 * u, hy * (.28 + R1() * .38), (.7 + R1() * .6) * u, `rgba(255,255,255,${kind === 'rain' ? .6 : .9})`);
  for (const [k, col, top, len] of [[3, '#7ed6a4', 128, 300], [8, '#3fbf7c', 84, 220]]) {
    c.beginPath(); c.moveTo(0, hy); const n = W / u / len + 2;
    for (let i = 0; i < n; i++) { const x0 = (i - .5) * len * u, p = top * (.7 + .3 * Math.sin(i * k + k)) * u; c.lineTo(x0, hy - p * .3); c.quadraticCurveTo(x0 + len * u * .3, hy - p * 1.05, x0 + len * u * .5, hy - p); c.quadraticCurveTo(x0 + len * u * .75, hy - p * .55, x0 + len * u, hy - p * .3); }
    c.lineTo(W + 9, hy); c.closePath(); c.fillStyle = col; c.fill();
  }
  c.restore();
  // 放射狀的蔥田田壟
  c.fillStyle = '#4fc93f'; c.fillRect(0, hy, W, H - hy);
  c.save(); c.beginPath(); c.rect(0, hy, W, H - hy); c.clip();
  const n = Math.ceil(W / u / 90) + 4, far = 34 * u, near = 190 * u;
  for (let i = -n; i <= n; i++) { c.beginPath(); c.moveTo(sx + i * far, hy); c.lineTo(sx + (i + .5) * far, hy); c.lineTo(sx + (i + .5) * near, H); c.lineTo(sx + i * near, H); c.closePath(); c.fillStyle = i % 2 ? '#2fae3c' : '#8be04e'; c.fill(); }
  c.fillStyle = 'rgba(255,255,190,.35)'; c.fillRect(0, hy, W, 7 * u); c.restore();
  // 遠方的稻草屋與樹
  for (const [x, s] of [[W * .12, 1], [W * .87, .85]]) { const k = s * u; ell(c, x - 38 * k, hy - 18 * k, 22 * k, 26 * k, '#1c9a4d'); rr(c, x - 24 * k, hy - 24 * k, 52 * k, 32 * k, 3); fs(c, '#fff3cf'); c.beginPath(); c.moveTo(x - 34 * k, hy - 22 * k); c.lineTo(x + 2 * k, hy - 50 * k); c.lineTo(x + 38 * k, hy - 22 * k); c.closePath(); fs(c, C.coral); c.fillStyle = C.soilD; c.fillRect(x - 4 * k, hy - 10 * k, 14 * k, 18 * k); }
}
const sceneCache = {};
function backdrop(c, W, H, kind, hy) {
  const k = kind + Math.round(hy || 0), key = Math.round(W) + 'x' + Math.round(H); let e = sceneCache[k];
  if (!e || e.key !== key) { const cv = document.createElement('canvas'); cv.width = Math.ceil(W * 1.5); cv.height = Math.ceil(H * 1.5); const x = cv.getContext('2d'); x.scale(1.5, 1.5); scenery(x, W, H, kind, hy); for (const q in sceneCache) if (sceneCache[q].key !== key) delete sceneCache[q]; e = sceneCache[k] = { key, cv }; }
  c.drawImage(e.cv, 0, 0, W, H);
}
// 日式祭典感的市松紋／魚鱗紋飾帶
function checker(c, x, y, w, h, a, b, s = 20) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = a; c.fillRect(x, y, w, h); c.fillStyle = b; for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) if ((i + j) % 2) c.fillRect(x + i * s, y + j * s, s, s); c.restore(); }
function pad(c, x, y, w, h, col, dark, label, sub, press = 0) { rr(c, x, y + 10, w, h, 30); fs(c, dark, 6); rr(c, x, y + press * 9, w, h, 30); fs(c, col, 6); rr(c, x + 14, y + 10 + press * 9, w - 28, 12, 6); fs(c, 'rgba(255,255,255,.4)'); txt(c, label, x + w / 2, y + h / 2 - (sub ? 6 : 0) + press * 9, Math.min(46, w / 3.3), '#fff', INK, 9); if (sub) txt(c, sub, x + w / 2, y + h / 2 + 36 + press * 9, 17, '#fff', INK, 4); }
