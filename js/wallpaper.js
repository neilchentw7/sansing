// 農夫卡與紀念桌布
function crown(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-26, 0); c.lineTo(-30, -28); c.lineTo(-13, -14); c.lineTo(0, -36); c.lineTo(13, -14); c.lineTo(30, -28); c.lineTo(26, 0); c.closePath(); fs(c, C.sun, 4.5); ell(c, 0, -10, 4, 4, C.coral); c.restore(); }
function hero(c, x, y, s, tier, i = TIERS.indexOf(tier)) {
  mascot(c, x, y, s, { mood: 'happy', t: .22, coat: tier.coat, item: i ? 'onion' : 'hoe' });
  if (i >= 3) crown(c, x, y - 172 * s, s * (i === 4 ? 1.1 : .85));
}
function fit(c, s, max, size, weight = 900) { c.font = `${weight} ${size}px ${FONT}`; const w = c.measureText(s).width; return w > max ? size * max / w : size; }
function star(c, x, y, r, on) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .5 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); fs(c, on ? C.sun : 'rgba(255,255,255,.55)', r * .18); }

function drawCard(c, W, H, d) {
  const T = d.tier, i = TIERS.indexOf(T), u = W / 600; c.save(); c.scale(u, u); H = H / u; W = 600;
  rr(c, 4, 4, W - 8, H - 8, 46); fs(c, INK); rr(c, 14, 14, W - 28, H - 28, 38); fs(c, T.c1); c.save(); c.clip(); checker(c, 0, 0, W, H, T.c1, 'rgba(255,255,255,.2)', 30);
  if (i === 4) { const g = c.createLinearGradient(0, 0, W, H); ['#ff5a4d', '#ffd726', '#8be04e', '#35c4ea', '#b06cf0'].forEach((k, n) => g.addColorStop(n / 4, k)); c.globalAlpha = .7; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } c.restore();
  c.save(); rr(c, 42, 110, W - 84, 430, 28); c.clip(); c.translate(42, 110); scenery(c, W - 84, 430, i === 4 ? 'festival' : i === 3 ? 'sunset' : i ? 'day' : 'morning', 255); c.restore(); rr(c, 42, 110, W - 84, 430, 28); fs(c, null, 7);
  hero(c, W / 2 - 10, 518, i === 4 ? 1.62 : 1.85, T, i); for (const k of [-1, 1]) { onion(c, W / 2 + k * 208, 522, 210, { lw: 5, w: 20 }); if (i > 1) onion(c, W / 2 + k * 172, 530, 160, { lw: 5, w: 16 }); }
  txt(c, T.rank, W / 2, 65, 46, '#fff', INK, 11);
  rr(c, 42, 566, W - 84, H - 608, 28); fs(c, '#fffef2', 7); txt(c, T.name, W / 2, 616, fit(c, T.name, 470, 56), T.c1, INK, 11);
  txt(c, d.name, W / 2, 684, fit(c, d.name, 450, 38), INK); txt(c, d.total, W / 2 + 6, 752, 74, C.coral, INK, 12, 'right'); txt(c, `/ ${FULL} 分`, W / 2 + 22, 762, 30, INK, INK, 0, 'left');
  c.restore();
}

const PAPERS = { phone: [1080, 2160], desk: [1920, 1080] };
function drawPaper(c, kind, d) {
  const [W, H] = PAPERS[kind], T = d.tier, i = TIERS.indexOf(T), ph = kind === 'phone', sky = i === 4 ? 'festival' : i === 3 ? 'sunset' : i ? 'day' : 'morning';
  scenery(c, W, H, sky, ph ? H * .55 : H * .6);
  const gx = ph ? W / 2 : W * .27, gy = ph ? 1500 : 960;
  for (const k of ph ? [-1, 1] : [-1, 1]) { onion(c, gx + k * 420, gy + 30, ph ? 600 : 560, { lw: 10, w: 52, sway: k * .05 }); onion(c, gx + k * 325, gy + 60, ph ? 440 : 420, { lw: 9, w: 40, sway: -k * .04 }); }
  hero(c, gx, gy, ph ? 3.35 : 3.5, T, i);
  if (ph) {
    // 上方留給手機時鐘，標題放在時鐘下方
    txt(c, '三星蔥的一生', W / 2, 620, 118, '#fff', INK, 26); 
    rr(c, 70, 1545, W - 140, 440, 60); fs(c, '#fffef2', 12); rr(c, W / 2 - 300, 1490, 600, 108, 54); fs(c, T.c1, 12); txt(c, T.name, W / 2, 1545, 68, '#fff', INK, 15);
    txt(c, d.name, W / 2, 1666, fit(c, d.name, 800, 74), INK); txt(c, d.total, W / 2 + 40, 1782, 150, C.coral, INK, 22, 'right'); txt(c, `/ ${FULL} 分`, W / 2 + 70, 1804, 56, INK, INK, 0, 'left');
    d.scores.forEach((s, n) => { const x = 142 + n * 99.5; txt(c, LEVELS[n].verb.slice(0, 2), x, 1890, 32, INK); txt(c, s, x, 1935, 38, C.leafD); });
    txt(c, `${T.rank}　${d.date}`, W / 2, 2055, 42, '#fff', INK, 12);
  } else {
    const x = 1010, w = 830; txt(c, '三星蔥的一生', x + w / 2, 160, 126, '#fff', INK, 28); rr(c, x, 300, w, 640, 60); fs(c, '#fffef2', 12); rr(c, x + w / 2 - 310, 244, 620, 112, 56); fs(c, T.c1, 12); txt(c, T.name, x + w / 2, 302, 70, '#fff', INK, 15);
    txt(c, d.name, x + w / 2, 430, fit(c, d.name, 720, 78), INK); txt(c, d.total, x + w / 2 + 50, 566, 170, C.coral, INK, 24, 'right'); txt(c, `/ ${FULL} 分`, x + w / 2 + 84, 594, 60, INK, INK, 0, 'left');
    d.scores.forEach((s, n) => { const a = n < 5 ? x + 99 + n * 158 : x + 178 + (n - 5) * 158, b = 710 + (n < 5 ? 0 : 110); txt(c, LEVELS[n].verb, a, b, 33, INK); txt(c, s, a, b + 46, 46, C.leafD); }); txt(c, `${T.rank}　${d.date}`, x + w / 2, 992, 40, '#fff', INK, 12);
  }
}
