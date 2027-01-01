// 十個關卡。每關回傳 { update(dt,t), draw(c,t), down/move/up/key, prog(), pts() }，pts 為 0–100
const G = { W: 390, H: 800, t: 0, combo: 0, maxCombo: 0, pops: [], bits: [], shake: 0, mood: 'idle', moodT: 0, calm: false, keys: {} };

const FX = {
  pop(s, x, y, col = '#fff', size = 34) { G.pops.push({ s, x, y, col, size, a: 0 }); if (G.pops.length > 14) G.pops.shift(); },
  burst(x, y, col, n = 10, sp = 260) { if (G.calm) n = 3; for (let i = 0; i < n && G.bits.length < 160; i++) { const a = rnd(TAU), v = rnd(sp * .4, sp); G.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: rnd(4, 9), col: Array.isArray(col) ? col[i % col.length] : col, a: 0 }); } },
  judge(q, x, y, word) {
    if (q === 'bad') { G.combo = 0; G.mood = 'sad'; Sound.sfx('bad'); FX.pop(word || '哎呀', x, y, '#bcd3ff'); if (!G.calm) G.shake = .22; }
    else { Sound.sfx(q); G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); G.mood = 'happy'; FX.pop(word || (q === 'good' ? '讚！' : '不錯'), x, y, q === 'good' ? C.sun : '#fff'); FX.burst(x, y, q === 'good' ? [C.sun, C.leafL, '#fff'] : ['#fff', C.leafL], q === 'good' ? 12 : 6); if (G.combo % 10 === 0) FX.pop(G.combo + ' 連擊！', G.W / 2, 200, C.coral, 44); }
    G.moodT = .6;
  },
  update(dt) {
    for (const p of G.pops) p.a += dt; G.pops = G.pops.filter(p => p.a < .75);
    for (const b of G.bits) { b.a += dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } G.bits = G.bits.filter(b => b.a < .7);
    G.shake = Math.max(0, G.shake - dt); if ((G.moodT -= dt) < 0) G.mood = 'idle';
  },
  draw(c) {
    for (const b of G.bits) { c.globalAlpha = 1 - b.a / .7; ell(c, b.x, b.y, b.r, b.r, b.col, 2); }
    for (const p of G.pops) { const k = Math.min(1, p.a / .1); c.globalAlpha = clamp((.75 - p.a) * 5); txt(c, p.s, clamp(p.x, 60, G.W - 60), p.y - p.a * 60, p.size * (1.35 - .35 * k), p.col, INK, 9); } c.globalAlpha = 1;
  },
};
// 喊出聲時全體角色跟著做農事動作：0 揮鋤往後仰、1 用力往上拔、2 吹氣、3 左右搓洗
const doAct = w => { G.act = { w, at: performance.now() / 1000 }; };
function partner(c, x, y, s, t, o = {}) {
  const a = G.act ? performance.now() / 1000 - G.act.at : 9, k = Math.max(0, 1 - a / .45), w = G.act ? G.act.w : -1, f = o.flip || 1; c.save(); c.translate(x, y);
  if (k > 0 && w === 0) c.rotate(-.3 * k * f); if (k > 0 && w === 1) c.translate(0, -34 * Math.sin(Math.PI * (1 - k)));
  if (k > 0 && w === 3) { c.translate(Math.sin(a * 34) * 9 * k, 0); c.rotate(Math.sin(a * 34) * .13 * k); }
  mascot(c, 0, 0, s, { t, mood: G.mood, ...o }); c.restore();
  if (w === 2 && a < .7) { c.globalAlpha = clamp(1.4 - a * 2); for (let i = 0; i < 3; i++) ell(c, x + f * s * (34 + a * 90 + i * 15), y - s * (72 + i * 7 * (i % 2 ? 1 : -1)), s * (9 + a * 14), s * (8 + a * 12), '#fff', 3); c.globalAlpha = 1; }
}
// 蔥寶說話的文字方塊：[大字, 小字]，尖角指向 (tx, ty)
function bubble(c, [s, sub], x, y, tx, ty, size = 23) {
  c.font = `900 ${size}px ${FONT}`; let w = c.measureText(s).width; if (sub) { c.font = `900 15px ${FONT}`; w = Math.max(w, c.measureText(sub).width); }
  w += 28; const h = size + (sub ? 36 : 22); x = clamp(x, w / 2 + 8, G.W - w / 2 - 8); const side = Math.abs(tx - x) > w / 2, d = Math.sign(tx - x), q = clamp(tx, x - w / 2 + 24, x + w / 2 - 24), e = ty > y ? y + h / 2 : y - h / 2, a = side ? [[x + d * (w / 2 - 3), y - 9], [x + d * (w / 2 - 3), y + 9]] : [[q - 10, e - Math.sign(ty - y) * 3], [q + 10, e - Math.sign(ty - y) * 3]];
  const tail = () => { c.beginPath(); c.moveTo(...a[0]); c.lineTo(tx, ty); c.lineTo(...a[1]); }; tail(); fs(c, '#fffef2', 5); rr(c, x - w / 2, y - h / 2, w, h, 18); fs(c, '#fffef2', 5); tail(); c.fillStyle = '#fffef2'; c.fill();
  txt(c, s, x, y + (sub ? -9 : 1), size, C.coral); if (sub) txt(c, sub, x, y + 15, 15, INK);
}
// 節奏關的提示：平常喊短音，長條快到時提醒拉長音
const cue = (w, notes, t) => { const n = notes.find(n => n.k === 'R' ? n.end > t : !n.done); return n && n.k === 'R' && n.at - t < 1.2 ? [`喊「${w}——」`, '拉長音不要停'] : [`喊「${w}！」`, '飄到圓圈時']; };
// 給分曲線：80 分以前照舊好拿，最後 20 分要接近完美。x 是完成比例，easy 是原本就給滿分的比例，full 是現在滿分要的比例
const climb = (x, easy, full = 1) => { const k = easy * .8; return x < k ? 80 * x / k : 80 + 20 * clamp((x - k) / (full - k)); };
const hint = (c, s, y) => { txt(c, s, G.W / 2, y, 19, '#fff', INK, 6); };

// ── 節奏關（第一關、第八關共用） ──
function rhythm(o) {
  const beat = 60 / o.bpm, lead = 4 * beat, notes = [];
  o.chart.join('').split('').forEach((ch, i, a) => {
    const at = lead + i * beat / 2;
    if (ch === 'A' || ch === 'B') notes.push({ k: ch, at });
    if (ch === 'R') { let j = i + 1; while (a[j] === '-') j++; notes.push({ k: 'R', at, end: lead + (j - .5) * beat / 2, hits: 0, need: Math.max(4, Math.round((j - i) * .9)) }); }
  });
  // 用喊的時候放寬間隔，嘴巴才跟得上
  if (Voice.on) { let p = -9; for (let i = 0; i < notes.length; i++) { const n = notes[i]; if (n.k !== 'R' && n.at - p < .5) notes.splice(i--, 1); else p = n.at; } }
  const end = lead + o.chart.length * 4 * beat + .6, hitX = () => clamp(G.W * .2, 78, 260), LY = 372, speed = () => Math.max(290, (G.W - hitX()) / 2.3);
  let got = 0, now = 0, humT = 0; const tint = n => n.k === 'A' ? o.colA : o.colB; const press = { A: 0, B: 0 }, music = Music(o.bpm, o.tune, o.root);
  const hit = (k, lag = 0, voice = false) => {
    if (k !== 'A' && k !== 'B') return; const at = now - lag, win = Voice.on ? .34 : .17; press[k] = 1; if (!Voice.on) k === 'A' ? Sound.don(0, .85) : Sound.ka(0, .8);
    const roll = notes.find(n => n.k === 'R' && at > n.at - .1 && at < n.end + .05);
    if (roll && voice) return; if (roll) { if (roll.hits < roll.need) { roll.hits++; got += 1.5 / roll.need; FX.burst(hitX(), LY, [C.sun, C.straw], 5); if (roll.hits === roll.need) FX.judge('good', hitX(), LY - 60, o.rollDone); } return; }
    const n = notes.find(n => !n.done && n.k !== 'R' && Math.abs(n.at - at) < win); if (!n) return;
    n.done = 1; const d = Math.abs(n.at - at);
    if (Voice.on) { doAct(o.act); press.A = 1; if (o.splash) FX.burst(G.W / 2, 500, ['#bff3ff', '#fff', '#48cdf0'], 14, 330); } else if (n.k !== k) { FX.judge('bad', hitX(), LY - 64, '按錯邊'); return; }
    const q = d < (Voice.on ? .2 : .08) ? 'good' : 'ok'; got += d < (Voice.on ? .07 : .04) ? 1 : q === 'good' ? .9 : Voice.on ? .8 : .6; /* 正中拍點才給滿 */ n.hit = 1; n.hitAt = now; FX.judge(q, hitX(), LY - 64, Voice.on ? `${o.word}！` : '');
  };
  const total = notes.reduce((s, n) => s + (n.k === 'R' ? 1.5 : 1), 0);
  return {
    notes, len: end, music,
    update(dt, t) { now = t; for (const n of notes) if (!n.done && n.k !== 'R' && t - n.at > (Voice.on ? .55 : .17)) { n.done = 1; FX.judge('bad', hitX(), LY - 64, '漏掉了'); } press.A = Math.max(0, press.A - dt * 7); press.B = Math.max(0, press.B - dt * 7); },
    draw(c, t) {
      const { W, H } = G, hx = hitX(), prog = clamp((t - lead) / (end - lead)), b = Math.abs(Math.cos((t - lead) / beat * Math.PI));
      backdrop(c, W, H, o.sky, 330); (o.stage || o.scene)(c, t, prog, b, notes, lead, beat);
      // 音符軌道
      c.fillStyle = INK; c.fillRect(0, LY - 58, W, 116); checker(c, 0, LY - 58, W, 9, C.sun, C.leafD, 9); checker(c, 0, LY + 49, W, 9, C.sun, C.leafD, 9);
      c.fillStyle = 'rgba(139,224,78,.18)'; c.fillRect(0, LY - 49, hx + 46, 98);
      ell(c, hx, LY, 38 + b * 3, 38 + b * 3, 'rgba(255,255,255,.16)', 5, '#fff'); ell(c, hx, LY, 26, 26, null, 3, 'rgba(255,255,255,.6)');
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i], x = hx + (n.at - t) * speed(); if (n.done && (n.hit || x < hx - 150)) continue;
        if (n.k === 'R') { const x2 = hx + (n.end - t) * speed(); if (x > W + 60 || x2 < -60) continue; rr(c, x - 32, LY - 32, x2 - x + 64, 64, 32); fs(c, C.straw, 5.5); txt(c, o.rollName, Math.max(x, Math.min(hx, x2)) + 4, LY, 26, '#fff', INK, 7); if (x2 - x > 150) txt(c, Voice.on ? '拉長音！' : '連打！', x + (x2 - x) * .62, LY, 24, INK); continue; }
        if (x > W + 50 || x < -50) continue; const A = n.k === 'A'; c.globalAlpha = n.done ? .35 : 1; ell(c, x, LY, 33, 33, '#fff', 5); ell(c, x, LY, 26, 26, tint(n)); txt(c, Voice.on ? o.word : A ? o.nA : o.nB, x, LY, 27, '#fff', INK, 6); c.globalAlpha = 1;
      }
      const py = 575, pw = Math.min(280, (W - 44) / 2), ph = Math.min(190, H - py - 26);
      if (o.stage) return;
      if (Voice.on) { const n = notes.find(n => !n.done && (n.k !== 'R' || n.end > t)); pad(c, W / 2 - pw - 7, py, pw * 2 + 14, ph, o.colA, o.darkA, !n ? '' : n.k === 'R' ? `${o.word}——` : `${o.word}！`, '對準圓圈，有出聲就算', press.A); }
      else { pad(c, W / 2 - pw - 7, py, pw, ph, o.colA, o.darkA, o.padA, '按 F 鍵', press.A); pad(c, W / 2 + 7, py, pw, ph, o.colB, o.darkB, o.padB, '按 J 鍵', press.B); }
    },
    say(lag) { hit('A', lag, true); },
    hum(on, loud, dt) { const r = on && notes.find(n => n.k === 'R' && now > n.at && now < n.end + .1 && n.hits < n.need); if (!r) return; humT += dt; while (humT > .1 && r.hits < r.need) { humT -= .1; r.hits++; got += 1.5 / r.need; press.A = 1; FX.burst(hitX(), LY, [C.sun, C.straw], 5); if (r.hits === r.need) FX.judge('good', hitX(), LY - 60, o.rollDone); } },
    down(x) { hit(x < G.W / 2 ? 'A' : 'B'); }, key(k) { if ('fdFD'.includes(k) || k === 'ArrowLeft') hit('A'); if ('jkJK'.includes(k) || k === 'ArrowRight') hit('B'); },
    prog: () => now / end, done: () => now > end, pts: () => 100 * got / total,
  };
}

// 拔蔥關的出聲版：每喊準一次「拔！」就整株拔起來，丟進籃子
const pullTrack = () => rhythm({
  word: '拔', act: 1, bpm: 116, tune: 3, root: 392, sky: 'morning', nA: '拔', nB: '拔', colA: C.coral, colB: C.leaf, chart: ['A...B...', 'A...B...', 'A.B.A...', 'A.B.A...', 'A...B...', 'A.B.A.B.', 'A...B...', 'A.B.A...', 'A.B.A.B.', 'A.B.A...'],
  stage(c, t, p, b, notes) {
    const { W, H } = G, cx = W / 2, SY = 640, kept = notes.filter(n => n.hit), last = kept[kept.length - 1], a = last ? t - last.hitAt : 9;
    c.fillStyle = '#7cc84a'; c.fillRect(0, 430, W, SY - 430); for (let x = cx % 74 - 74; x < W + 40; x += 74) if (Math.abs(x - cx) > 50) onion(c, x, SY + 30, 150, { lw: 4, sway: Math.sin(t * 2 + x) * .05, white: .25, w: 13, roots: 0 });
    partner(c, 70, 306, .95, t, { coat: '#7d5be0' }); bubble(c, cue('拔', notes, t), 215, 190, 122, 232);
    const d = Math.min(118, W * .31); partner(c, cx - d, SY + 10, .95, t); partner(c, cx + d, SY + 10, .95, t + .2, { coat: '#2a9fd8', flip: -1 });
    c.fillStyle = C.soil; c.fillRect(0, SY, W, H - SY); c.fillStyle = C.straw; c.fillRect(0, SY - 4, W, 18); for (let k = 0; k * 14 < W + 20; k++) line(c, [[k * 14 - 12, SY + 12 - (k % 3) * 6], [k * 14 + 14, SY - 3 + (k % 4) * 4]], k % 2 ? '#ffe68a' : C.strawD, 4);
    rr(c, cx - 28, SY + 2, 56, 104, 24); fs(c, '#3f1f10', 5); const grow = clamp((a - .22) / .2);
    onion(c, cx, SY + 96 + (1 - grow) * 120, 250, { lw: 5.5, white: .42, w: 30, roots: 18, dirt: .7, sway: Math.sin(t * 9) * .02 }); c.fillStyle = C.soil; c.fillRect(cx - 60, SY + 106, 120, 60); ell(c, cx, SY + 18, 40, 11, '#a9683c', 5);
    if (a < .55) { const up = 1 - (1 - clamp(a / .16)) ** 3, go = clamp((a - .2) / .35); c.save(); c.translate(lerp(cx, W - 62, go), lerp(SY + 96 - up * 110, H - 60, go) - Math.sin(go * Math.PI) * 120); c.rotate(go * 1.4); c.scale(1 - go * .45, 1 - go * .45); onion(c, 0, 0, 250, { lw: 5.5, white: .42, w: 30, roots: 18, dirt: .7 }); c.restore(); }
    for (let k = 0; k < Math.min(kept.length - (a < .55 ? 1 : 0), 7); k++) onion(c, W - 92 + k * 10, H - 40, 92, { lw: 3, w: 10, roots: 0, sway: (k - 3) * .05 }); rr(c, W - 112, H - 66, 100, 54, 14); fs(c, '#d9903d', 5); for (let k = 0; k < 4; k++) line(c, [[W - 104, H - 54 + k * 10], [W - 20, H - 54 + k * 10]], '#a9641f', 3);
    txt(c, `拔起 ${kept.length} 株`, 24, H - 42, 30, C.sun, INK, 9, 'left');
  },
});

const LEVELS = [
{
  name: '翻土起畦', verb: '整地', icon: 'hoe', color: '#e8653a', goal: '跟著節奏翻土、撒肥、起高畦',
  how: ['「翻」飄到圓圈時，按左邊的鼓翻土', '「肥」飄到圓圈時，按右邊的鼓撒基肥', '遇到長長的「畦」，兩邊一起連打！'],
  say: ["「翻」飄到圓圈時，喊「翻！」", "不用咬字清楚，時機對、有出聲就算", "遇到長長的「畦」，拉長音喊「翻——」不要停"],
  fact: '種蔥前先把堆肥、基肥撒上田，用耕耘機拌進土裡，再作出高畦。蔥怕泡水，低窪的田畦要做得更高。同一塊地連種三次就該換地，也有農友和水稻、萬壽菊輪作來養地。',
  make: () => rhythm({
    word: '翻', act: 0, bpm: 138, tune: 0, root: 392, sky: 'morning', nA: '翻', nB: '肥', rollName: '畦', rollDone: '高畦完成！', padA: '翻土', padB: '撒肥', colA: '#f2643c', darkA: '#a63418', colB: '#36b84f', darkB: '#14733a',
    chart: ['A...A...', 'A...B...', 'A.A.B...', 'A.A.B.B.', 'A.B.A.B.', 'R-----..', 'A.A.B.A.', 'AA..B...', 'A.B.BB..', 'A.A.B.B.', 'R-----..', 'A.AAB...', 'B.B.A.A.', 'AA.BA.B.', 'R-------'],
    scene(c, t, p, b, notes) {
      const W = G.W; c.fillStyle = '#a7683c'; c.fillRect(0, 430, W, G.H); const n = Math.ceil(W / 64);
      for (let i = 0; i < n; i++) { const ready = i / n < p, x = i * 64; c.beginPath(); c.moveTo(x, 545); if (ready) { c.quadraticCurveTo(x + 6, 472, x + 20, 470); c.lineTo(x + 44, 470); c.quadraticCurveTo(x + 58, 472, x + 64, 545); } else c.quadraticCurveTo(x + 32, 520, x + 64, 545); c.lineTo(x + 64, 566); c.lineTo(x, 566); fs(c, ready ? C.soilD : '#94592f', ready ? 4 : 0); if (ready) for (let k = 0; k < 7; k++) ell(c, x + 14 + (k * 23) % 38, 486 + k * 10, 3.5, 3, k % 2 ? C.straw : C.leafL); }
      partner(c, clamp(W * p, 60, W - 60), 306, 1.1, t, { item: 'hoe' }); if (W > 620) { partner(c, W * .3, 306, .8, t + .3, { coat: '#2a9fd8' }); partner(c, W * .7, 306, .8, t + .6, { coat: '#7d5be0' }); }
      const mx = clamp(W * p, 60, W - 60), d = mx < W / 2 ? 1 : -1; bubble(c, Voice.on ? cue('翻', notes, t) : ['跟著節奏打鼓！', '飄到圓圈時'], mx + d * 158, 134, mx + d * 56, 178);
    },
  }),
},
{
  name: '稻草蓋被被', verb: '鋪草', icon: 'straw', color: '#e6a21c', goal: '用手指把稻草鋪滿整條畦，要鋪兩層',
  how: ['在土畦上來回滑動，把稻草鋪上去', '每一格要鋪滿兩層，變成金黃色才算完成', '起風會把稻草吹走，趕快補回來！', '鋪滿得 80 分，越快鋪滿加越多分'],
  say: ["拉長音喊「鋪——」，稻草就會自己鋪出去", "越大聲鋪得越快，換氣時會停下來", "起風會把稻草吹走，繼續喊就會補回來", "鋪滿得 80 分，越快鋪滿加越多分"],
  fact: '畦面鋪上稻草，可以抑制雜草、減少水分流失和雨水沖刷；冬天保溫、夏天降低土溫。它是蔥田的四季棉被。',
  make() {
    const N = 9, cell = Array.from({ length: N * N }, () => 0), jit = Array.from({ length: N * N * 5 }, () => rnd(-1, 1)), T = 24; let time = 0, last = null, cur = -1, wind = 0, nextWind = 6.5, wy = 0, warned = 0, done = 0, blow = 0, fast = 0; const flying = [];
    const box = () => { const w = Math.min(G.W - 32, 600); return { x: (G.W - w) / 2, y: 268, w, h: 478 }; };
    const cover = () => cell.reduce((a, b) => a + b, 0) / (N * N * 2);
    const lay = i => { if (cell[i] >= 2) return; cell[i]++; const b = box(); if (cell[i] === 2) FX.burst(b.x + (i % N + .5) * b.w / N, b.y + ((i / N | 0) + .5) * b.h / N, [C.straw, C.sun], 3, 130); if (Math.random() < .35) Sound.sfx('swish'); if (cell.every(v => v === 2) && !done) { done = 1; const best = Voice.on ? 13.5 : 8; fast = Math.round(20 * clamp((T - time) / (T - best))); FX.judge('good', G.W / 2, 440, `鋪滿！快手 +${fast}`); } };
    const brush = (x, y) => { const b = box(), cx = Math.floor((x - b.x) / b.w * N), cy = Math.floor((y - b.y) / b.h * N); if (cx < 0 || cy < 0 || cx >= N || cy >= N) { cur = -1; return; } const i = cy * N + cx; if (i !== cur) { cur = i; lay(i); if (cx + 1 < N && Math.abs(x - b.x - (cx + 1) * b.w / N) < 9) lay(i + 1); } };
    return {
      len: T, music: Music(148, 1, 440), cell, box,
      update(dt, t) {
        time = t; if (done) done += dt; const k = G.keys; if (k.ArrowLeft || k.ArrowRight || k.ArrowUp || k.ArrowDown) { const b = box(); last = last || { x: G.W / 2, y: 500 }; last.x = clamp(last.x + ((k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0)) * 620 * dt, b.x + 5, b.x + b.w - 5); last.y = clamp(last.y + ((k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0)) * 620 * dt, b.y + 5, b.y + b.h - 5); brush(last.x, last.y); }
        if (!warned && t > nextWind - 1.1 && nextWind < T - 2) { warned = 1; wy = Math.floor(rnd(0, N - 1)); FX.pop('起風了！', G.W / 2, 330, '#d8fbff', 38); }
        if (warned && t > nextWind) { warned = 0; nextWind += 6; wind = .8; Sound.sfx('wind'); const b = box(); for (let r = wy; r < wy + 2; r++) for (let q = 0; q < N; q++) if (cell[r * N + q] && Math.random() < .55) { cell[r * N + q]--; flying.push({ x: b.x + (q + .5) * b.w / N, y: b.y + (r + .5) * b.h / N, a: 0, v: rnd(300, 620) }); } }
        wind = Math.max(0, wind - dt); for (const f of flying) { f.a += dt; f.x += f.v * dt; f.y -= 90 * dt; }
      },
      draw(c, t) {
        const { W, H } = G, b = box(), cw = b.w / N, ch = b.h / N; backdrop(c, W, H, 'day', 215);
        partner(c, W / 2 - Math.min(W * .3, 230), 250, .8, t); const pc = Math.floor(cover() * 100); txt(c, `鋪好 ${pc}%`, W / 2 + 62, 213, 32, C.sun, INK, 8); { const mx = W / 2 - Math.min(W * .3, 230); bubble(c, Voice.on ? ['喊「鋪！」', '拉長音鋪更快'] : ['手指來回滑！', '每格鋪兩層'], mx + 146, 138, mx + 46, 176); }
        rr(c, b.x - 9, b.y - 9, b.w + 18, b.h + 24, 26); fs(c, C.soilD, 6); rr(c, b.x, b.y, b.w, b.h, 18); fs(c, C.soil);
        c.save(); c.clip();
        for (let i = 0; i < N * N; i++) {
          const x = b.x + (i % N) * cw, y = b.y + (i / N | 0) * ch;
          if (!cell[i]) { ell(c, x + cw * .3, y + ch * .4, 4, 3, C.soilD); ell(c, x + cw * .75, y + ch * .7, 5, 3, '#a96a3e'); continue; }
          if (cell[i] === 2) { c.fillStyle = '#f3b52c'; c.fillRect(x - .5, y - .5, cw + 1, ch + 1); }
          for (let j = 0; j < (cell[i] === 2 ? 5 : 3); j++) { const q = jit[i * 5 + j], yy = y + ch * (.16 + j * .17); line(c, [[x - 2, yy + q * 7], [x + cw + 2, yy - q * 9]], cell[i] === 2 ? (j % 2 ? '#ffe27a' : C.strawD) : '#e2b04a', cell[i] === 2 ? 4.5 : 3.5); }
        }
        if (warned) { c.globalAlpha = .3 + .25 * Math.sin(t * 18); c.fillStyle = '#e4fdff'; c.fillRect(b.x, b.y + wy * ch, b.w, ch * 2); c.globalAlpha = 1; } c.restore();
        for (const f of flying) if (f.a < 1.2) line(c, [[f.x - 16, f.y + 4], [f.x + 16, f.y - 4 + Math.sin(f.a * 20) * 8]], C.straw, 5);
        if (wind) for (let i = 0; i < 6; i++) line(c, [[(1 - wind) * W * 1.6 - 200 + i * 60, b.y + (wy + i / 3) * ch], [(1 - wind) * W * 1.6 - 60 + i * 60, b.y + (wy + i / 3) * ch]], 'rgba(255,255,255,.85)', 5);
        if (last) { c.save(); c.translate(last.x, last.y); rr(c, -26, -18, 52, 36, 9); fs(c, C.straw, 5); line(c, [[-10, -17], [-10, 17]], C.coral, 6); line(c, [[10, -17], [10, 17]], C.coral, 6); c.restore(); }
      },
      hum(on, loud, dt) { if (!on || done) return; blow += dt * (9 + 5 * loud); const b = box(); while (blow > 1 && !done) { blow--; let i = -1; for (const lv of [0, 1]) if (i < 0) for (let r = 0; r < N && i < 0; r++) for (let q = 0; q < N; q++) { const j = r * N + (r % 2 ? N - 1 - q : q); if (cell[j] === lv) { i = j; break; } } if (i < 0) break; lay(i); last = { x: b.x + (i % N + .5) * b.w / N, y: b.y + ((i / N | 0) + .5) * b.h / N }; } },
      down(x, y) { last = { x, y }; cur = -1; brush(x, y); },
      move(x, y) { if (!last) return; const n = Math.ceil(Math.hypot(x - last.x, y - last.y) / 14) || 1, a = last; for (let i = 1; i <= n; i++) brush(lerp(a.x, x, i / n), lerp(a.y, y, i / n)); last = { x, y }; },
      up() { cur = -1; }, prog: () => time / T, done: () => time > T || done > 1.8, pts: () => 80 * (done ? 1 : cover()) + fast, // 鋪滿 80 分，越快鋪滿加越多，最多 20 分
    };
  },
},
{
  name: '分株挑苗', verb: '分株', icon: 'seed', color: '#2f9e8f', goal: '蔥苗排隊經過，只挑健康的留下來種',
  how: ['蔥苗會一支一支經過圓圈', '翠綠、笑咪咪的好苗：進圓圈時按一下，挑起來', '發黃、有斑點的病苗：不要按，讓它走過去'],
  say: ['蔥苗會一支一支經過圓圈', '翠綠、笑咪咪的好苗：進圓圈時喊「挑！」', '發黃、有斑點的病苗：噓～忍住別出聲'],
  fact: '三星蔥多用分株繁殖：把一叢蔥拆開，挑無病蟲害、強健的苗。蔥葉不切，根毛要修短，每穴種 2 到 3 支。分株苗約 70 到 90 天就能收成，用種子種則要約 270 天。',
  make() {
    const T = 31, SP = 160, WIN = Voice.on ? .36 : .27, items = []; let time = 0, got = 0, bonus = 0, press = 0, prev = 0, at = 2.2, row = 0;
    // 病苗約四成，同一種最多連續三支
    while (at < T - 1) { let ok = Math.random() < .6; row = ok === prev ? row + 1 : 1; if (row > 3 || !items.length) { ok = items.length ? !prev : true; row = 1; } prev = ok; items.push({ ok, at }); at += lerp(Voice.on ? 1.12 : 1, Voice.on ? .92 : .76, at / T); }
    const good = items.filter(q => q.ok).length, near = x => items.filter(q => !q.hit && Math.abs(q.at - x) < WIN).sort((a, b) => Math.abs(a.at - x) - Math.abs(b.at - x));
    const pick = (lag = 0) => {
      press = 1; const list = near(time - lag), q = list.find(q => q.ok) || list[0]; if (!q) { FX.pop('等它進圓圈', G.W / 2, 330, '#d8fbff', 26); return; }
      q.hit = time; doAct(1); if (q.ok) { got++; Sound.sfx('good'); FX.judge(Math.abs(q.at - time + lag) < WIN * .6 ? 'good' : 'ok', G.W / 2, 320, '挑！'); } else { bonus -= .5; FX.judge('bad', G.W / 2, 320, '這支生病了'); }
    };
    const seedling = (c, q, x, y, h, t) => { onion(c, x, y, h, { sick: !q.ok, lw: h * .02, w: h * .15, white: .44, roots: h * .05, sway: Math.sin(t * 7 + q.at * 3) * .06 }); const k = h / 210; c.save(); c.translate(x, y - h * .2); c.scale(k, k); if (!q.ok) ell(c, 0, 3, 17, 17, '#efe5bd'); eyes(c, 0, 0, 8, 3.6, q.ok ? 'happy' : 'sad', t); if (q.ok) { ell(c, -12, 7, 3.5, 2.4, C.pink); ell(c, 12, 7, 3.5, 2.4, C.pink); } c.beginPath(); if (q.ok) c.arc(0, 5, 5, .1, Math.PI - .1); else c.arc(0, 13, 4.5, Math.PI * 1.1, Math.PI * 1.9); fs(c, null, 2.6); c.restore(); };
    return {
      len: T, music: Music(150, 2, 392), items, info: () => ({ now: near(time)[0] }),
      update(dt, t) { time = t; press = Math.max(0, press - dt * 6); for (const q of items) if (q.ok && !q.hit && !q.lost && t - q.at > WIN + .3) { q.lost = 1; G.combo = 0; } },
      draw(c, t) {
        const { W, H } = G, cx = W / 2, Y = 570, cur = near(t)[0], tone = !cur ? '#fff' : cur.ok ? C.leafL : '#9fb4d8'; backdrop(c, W, H, 'day', 330);
        txt(c, got, cx - 6, 150, 66, C.sun, INK, 11, 'right'); txt(c, '支好苗', cx + 8, 162, 28, '#fff', INK, 7, 'left');
        partner(c, cx - Math.min(134, W * .35), Y - 4, .8, t); partner(c, cx + Math.min(134, W * .35), Y - 4, .8, t + .3, { coat: '#2a9fd8', flip: -1 });
        const sick = cur && !cur.ok; bubble(c, sick ? ['噓～別出聲', '病苗讓它走'] : [Voice.on ? '喊「挑！」' : '按一下挑苗！', '好苗進圓圈時'], cx - Math.min(134, W * .35), 262, cx - Math.min(128, W * .34), 330);
        ell(c, cx, Y - 108, 72, 132, 'rgba(255,255,255,.35)', 13, INK); ell(c, cx, Y - 108, 72, 132, null, 7, tone);
        rr(c, -20, Y - 6, W + 40, 50, 0); fs(c, '#c98544', 6); for (let x = -((t * SP) % 74); x < W + 74; x += 74) line(c, [[x, Y - 3], [x, Y + 40]], '#9a5d28', 4);
        for (const q of items) { const x = cx + (q.at - t) * SP; if (q.hit) { const u = (t - q.hit) / .45; if (u < 1) { const e = u * u, x0 = cx + (q.at - q.hit) * SP; if (q.ok) seedling(c, q, lerp(x0, cx, e), lerp(Y, 700, e) - Math.sin(u * Math.PI) * 130, lerp(210, 70, e), t); else { c.globalAlpha = 1 - u; seedling(c, q, x0, Y - u * 30, 210, t); c.globalAlpha = 1; } } } else if (x > -70 && x < W + 70) seedling(c, q, x, Y, 210, t); }
        // 苗籃與提示
        const bw = Math.min(W - 24, 360), n = Math.min(got, 12); for (let k = 0; k < n; k++) onion(c, cx - bw / 2 + 28 + k * (bw - 56) / 11, 700, 76, { lw: 3, w: 9, roots: 0, white: .4, sway: (k % 3 - 1) * .08 });
        rr(c, cx - bw / 2, 678 + press * 5, bw, 96, 26); fs(c, !cur ? '#c98544' : cur.ok ? '#2fae5a' : '#7389ad', 6); txt(c, !cur ? '好苗才挑' : cur.ok ? (Voice.on ? '喊「挑！」' : '按！挑起來') : '噓～ 讓它走', cx, 727 + press * 5, 36, '#fff', INK, 9);
      },
      say: pick, down() { pick(); }, key(k) { if (k === ' ' || k === 'Enter' || /^Arrow|^[fj]$/i.test(k)) pick(); },
      prog: () => time / T, done: () => time > T, pts: () => climb((got + bonus) / good, Voice.on ? .8 : .9),
    };
  },
},
{
  name: '插蔥好準', verb: '插蔥', icon: 'dibber', color: '#8a5fd6', goal: '控制植蔥器，挖出剛剛好的洞',
  how: ['按住畫面：植蔥器往下挖', '停在發亮的綠色區就放開', '夏天淺一點 15 公分，秋冬深一點 20 公分'],
  say: ["植蔥器會自己上下移動", "尖端碰到發亮的黃線時，喊「插！」", "夏天淺一點 15 公分，秋冬深一點 20 公分"],
  fact: '農友用 T 型植蔥器打洞，深度約等於蔥白長度：夏天約 15 公分，秋冬可到 20 公分，株距約 15 公分。種深一點，蔥白不見光，才會又長又白。放苗後不必壓實土壤，最好選陰天種。',
  make() {
    const MAX = 10, T = 42, list = Array.from({ length: MAX }, (_, i) => ({ cold: [0, 1, 0, 0, 1, 1, 0, 1, 0, 1][i] })), res = []; let time = 0, i = 0, d = 0, hold = false, dir = 1, past = [], stage = 0, a = 0, fail = 0, vis = 0;
    const target = () => list[Math.min(i, MAX - 1)].cold ? 20 : 15, SY = 390, PX = 13.2;
    const release = () => { if (!hold || stage) return; hold = false; const e = Math.abs(d - target()); fail = e > (Voice.on ? 4 : 2.6); const q = fail ? 'bad' : e <= (Voice.on ? 2.2 : 1.1) ? 'good' : 'ok'; res.push(q === 'good' ? e <= (Voice.on ? 1.2 : .6) ? 10 : 9 : q === 'ok' ? 6 : 1.5); FX.judge(q, G.W / 2, 300, fail ? (d < target() ? '太淺了' : '太深了') : q === 'good' ? '剛剛好！' : '還不錯'); if (!fail) Sound.sfx(q === 'good' ? 'good' : 'ok'); stage = 1; a = 0; };
    return {
      len: T, music: Music(140, 3, 349), info: () => ({ d, target: target(), stage, hold }),
      update(dt, t) { time = t; if (Voice.on && !stage && i < MAX) { past.push([time, d]); if (past.length > 30) past.shift(); d += dir * 13 * dt; if (d > 25) dir = -1; if (d <= 0) { d = 0; dir = 1; } } else if (hold && !stage) { d += (13 + i * 1.5 + d * .35) * dt; if (d >= 26) { d = 26; release(); } } if (stage) { a += dt; if (a > .75) { stage = 0; i++; d = 0; dir = 1; past = []; vis = 1; } } vis = Math.max(0, vis - dt * 4); },
      draw(c, t) {
        const { W, H } = G, cx = W / 2, cold = list[Math.min(i, MAX - 1)].cold, tg = target(); backdrop(c, W, H, cold ? 'rain' : 'day', 330);
        const s1 = c.createLinearGradient(0, SY, 0, H); s1.addColorStop(0, '#9a5a30'); s1.addColorStop(1, '#5a2e18'); c.fillStyle = s1; c.fillRect(0, SY, W, H - SY);
        const R = seeded(9); for (let k = 0; k < 46; k++) ell(c, R() * W, SY + 30 + R() * (H - SY), 4 + R() * 7, 3 + R() * 4, k % 3 ? '#743f22' : '#b9763f');
        c.fillStyle = C.straw; c.fillRect(0, SY - 16, W, 24); for (let k = 0; k * 13 < W + 20; k++) line(c, [[k * 13 - 12, SY + 7 - (k % 3) * 7], [k * 13 + 14, SY - 13 + (k % 4) * 5]], k % 2 ? '#ffe68a' : C.strawD, 4);
        // 目標深度帶
        const g0 = SY + (tg - 2.6) * PX, g1 = SY + (tg + 2.6) * PX; c.globalAlpha = .55 + .2 * Math.sin(t * 8); rr(c, cx - 125, g0, 250, g1 - g0, 12); fs(c, C.leafL); c.globalAlpha = 1; rr(c, cx - 125, SY + (tg - 1.1) * PX, 250, 2.2 * PX, 8); fs(c, C.sun); 
        for (let m = 0; m <= 25; m += 5) { line(c, [[cx - 142, SY + m * PX], [cx - 125, SY + m * PX]], '#fff', 4); txt(c, m, cx - 162, SY + m * PX, 19, '#fff', INK, 5); }
        line(c, [[cx - 142, SY], [cx - 142, SY + 25 * PX]], '#fff', 4);
        // 已種好的蔥往左移
        const off = vis * 92; for (let k = Math.max(0, i - 6); k < i; k++) { const x = cx - (i - k) * 92 + off; if (x < cx - 40 || true) { c.globalAlpha = .96; onion(c, x, SY + (res[k] < 5 ? 40 : 190), 330, { sick: res[k] < 5, lw: 4.5, white: .52, sway: Math.sin(t * 2 + k) * .04, w: 24 }); c.globalAlpha = 1; } }
        const dep = d * PX; if (dep > 1) { rr(c, cx - 17, SY - 8, 34, dep + 8, 15); fs(c, '#35180b', 4); }
        if (stage) { const k = clamp(a / .28); onion(c, cx, lerp(SY - 170, SY + dep - 5, k * k), 330, { sick: fail && k >= 1, lw: 4.5, white: .52, w: 24 }); }
        else { const top = SY + dep; line(c, [[cx, top - 8], [cx, top - 260]], INK, 30); line(c, [[cx, top - 8], [cx, top - 260]], '#e49a48', 18); line(c, [[cx - 50, top - 260], [cx + 50, top - 260]], INK, 32); line(c, [[cx - 50, top - 260], [cx + 50, top - 260]], C.coral, 19); c.beginPath(); c.moveTo(cx - 14, top - 44); c.lineTo(cx + 14, top - 44); c.lineTo(cx, top); c.closePath(); fs(c, '#c9dde3', 5); }
        partner(c, cx + Math.min(W * .36, 210), SY - 12, .8, t, { flip: -1 }); bubble(c, Voice.on ? ['喊「插！」', '碰到黃線時'] : ['按住往下挖！', '到綠色就放開'], cx + Math.min(W * .36, 210), 200, cx + Math.min(W * .36, 210), 244);
        rr(c, cx - 170, 106, 176, 60, 24); fs(c, cold ? '#3b8fd0' : '#ff8a2a', 5); txt(c, cold ? '秋冬 20 公分' : '夏天 15 公分', cx - 82, 137, 23, '#fff', INK, 6); txt(c, `${Math.min(i + 1, MAX)} / ${MAX} 株`, cx + 90, 137, 28, '#fff', INK, 8);
        if (!hold && !stage) { txt(c, Voice.on ? '碰到黃線時喊「插！」' : i ? '按住挖洞' : '按住畫面挖洞，到綠色放開', cx, H - 34, 23, '#fff', INK, 7); }
      },
      // 用喊的時候：植蔥器自己上下移動，喊「插！」就插下去，並扣掉收音延遲
      say(lag) { if (stage || i >= MAX || d < 3) return; const p = [...past].reverse().find(p => p[0] <= time - lag); if (p) d = p[1]; hold = true; doAct(1); release(); },
      down() { if (Voice.on) this.say(0); else if (!stage && i < MAX) hold = true; }, up: release, key(k, dn) { if (k === ' ') dn ? this.down() : release(); }, prog: () => Math.max(time / T, i / MAX), done: () => time > T || i >= MAX, pts: () => res.reduce((a, b) => a + b, 0),
    };
  },
},
{
  name: '水水剛剛好', verb: '顧水追肥', icon: 'drop', color: '#1b9bd1', goal: '讓水滴寶留在濕潤帶，順路吃肥料',
  how: ['按住：開水門灌溉，水滴寶往上', '放開：打開排水溝，水滴寶往下', '留在綠色濕潤帶，沿路收 4 包追肥'],
  say: ["拉長音喊「澆——」：開水門，水滴寶往上", "安靜：打開排水溝，水滴寶往下", "留在綠色濕潤帶，沿路收 4 包追肥"],
  fact: '蔥田要保持濕潤，但根部最怕泡水，豪雨時一定要顧排水，不然容易發育不良甚至腐爛。定植後約每 20 天追肥一次，總共約 4 次。18 到 24 度是蔥最舒服的溫度。',
  make() {
    const T = 31, ph = rnd(TAU); let time = 0, m = .5, v = 0, hold = false, inT = 0, midT = 0, take = 0, streak = 0, vh = false, ask = true; const TOP = 268, BOT = 585;
    const centre = t => .5 + clamp(t / 4) * (.21 * Math.sin(t * .85 + ph) + .09 * Math.sin(t * 1.9)), half = t => lerp(.21, .15, t / T) * (Voice.on ? 1.25 : 1), wx = t => t % 14 < 7 ? 'sun' : 'rain';
    const bags = [6, 13, 20, 27].map(at => ({ at, got: 0 })), px = () => clamp(G.W * .27, 95, 330), sp = 150, Y = q => lerp(BOT, TOP, q);
    return {
      len: T, music: Music(142, 1, 392), info: () => ({ m, v, c: centre(time) }),
      update(dt, t) {
        time = t; const w = wx(t) === 'rain' ? .55 : -.3; v += ((hold || vh ? 2.6 : -2.3) + w) * dt; v *= Math.exp(-1.7 * dt); m += v * dt; if (m < 0) { m = 0; v = Math.max(0, v); } if (m > 1) { m = 1; v = Math.min(0, v); }
        const ok = Math.abs(m - centre(t)) < half(t); if (Math.abs(m - centre(t)) < half(t) * .35) midT += dt; if (ok) { inT += dt; streak += dt; if (streak > 2.5) { streak = 0; FX.judge('good', px(), Y(m) - 60, '好濕潤！'); Sound.sfx('ok'); } } else streak = 0;
        for (const b of bags) if (!b.got && Math.abs(t - b.at) < .22 && Math.abs(m - centre(b.at)) < .15) { b.got = 1; take++; Sound.sfx('good'); FX.judge('good', px(), Y(m) - 60, `追肥 ${take}`); }
      },
      draw(c, t) {
        const { W, H } = G, X = px(), rain = wx(t) === 'rain', at = x => t + (x - X) / sp; backdrop(c, W, H, rain ? 'rain' : 'day', 330);
        const g = c.createLinearGradient(0, TOP - 40, 0, BOT + 30); g.addColorStop(0, '#1577c9'); g.addColorStop(.5, '#5fc3d8'); g.addColorStop(1, '#c77a3a'); c.fillStyle = g; c.fillRect(0, TOP - 40, W, BOT - TOP + 70);
        c.beginPath(); for (let x = -10; x <= W + 12; x += 12) c.lineTo(x, Y(centre(Math.max(0, at(x))) + half(at(x)))); for (let x = W + 12; x >= -10; x -= 12) c.lineTo(x, Y(centre(Math.max(0, at(x))) - half(at(x)))); c.closePath(); fs(c, '#a6ee5c', 5, '#fff');
        txt(c, '太濕，根會爛', W / 2, TOP - 16, 19, '#fff', INK, 5); txt(c, '太乾，長不大', W / 2, BOT + 8, 19, '#fff', INK, 5);
        for (const b of bags) { const x = X + (b.at - t) * sp; if (!b.got && x > -40 && x < W + 40) bag(c, x, Y(centre(b.at)) + Math.sin(t * 5) * 4, 1.05); }
        const ok = Math.abs(m - centre(t)) < half(t); drop(c, X, Y(m), 28, ok ? 'happy' : 'sad', t);
        checker(c, 0, TOP - 52, W, 12, C.sun, C.leafD, 12); checker(c, 0, BOT + 28, W, 12, C.sun, C.leafD, 12);
        c.fillStyle = C.soilD; c.fillRect(0, 740, W, H); const h = lerp(46, 126, t / T); for (let x = 24; x < W; x += 46) onion(c, x, 752, h, { lw: 4, sick: !ok, roots: 0, sway: Math.sin(t * 3 + x) * .07, white: .3, w: 11 });
        // 太低就喊，太高就安靜，留一點緩衝免得提示一直跳
        if (m < centre(t) - .05) ask = true; else if (m > centre(t) + .05) ask = false;
        partner(c, 58, 792, .8, t, { coat: '#2a9fd8' }); bubble(c, Voice.on ? ask ? ['喊「澆——」', '水滴寶往上'] : ['噓～先安靜', '水滴寶往下'] : ask ? ['按住！', '水滴寶往上'] : ['放開！', '水滴寶往下'], 190, 672, 102, 694);
        if (rain) { for (let i = 0; i < W / 14; i++) { const x = (i * 53 + t * 80) % (W + 40), y = 100 + (i * 97 + t * 900) % 640; line(c, [[x, y], [x - 5, y + 22]], 'rgba(255,255,255,.65)', 3); } }
        rr(c, W / 2 - 168, 106, 156, 54, 24); fs(c, rain ? '#3b8fd0' : '#ff8a2a', 5); txt(c, rain ? '下雨，變濕' : '出太陽，變乾', W / 2 - 90, 134, 21, '#fff', INK, 6); txt(c, `第 ${Math.floor(clamp(t / T) * 80)} 天`, W / 2 + 48, 134, 27, '#fff', INK, 8); for (let i = 0; i < 4; i++) { c.globalAlpha = i < take ? 1 : .35; bag(c, W / 2 + 118 + i * 17, 134, .55); } c.globalAlpha = 1;
      },
      hum(on) { vh = on; },
      down() { hold = true; }, up() { hold = false; }, key(k, dn) { if (k === ' ' || k === 'ArrowUp') hold = dn; }, prog: () => time / T, done: () => time > T, pts: () => Math.min(68, 68 * inT / (T * .94)) + Math.min(12, 12 * midT / (T * .9)) + take * 5, // 待在綠帶 68、貼近正中央 12、追肥 20
    };
  },
},
{
  name: '蔥田保衛戰', verb: '除蟲除草', icon: 'bug', color: '#e4475b', goal: '抓害蟲、拔雜草，別打到好朋友',
  how: ['點擊夜蛾、毛毛蟲和雜草，把牠們趕走', '瓢蟲和青蛙是益蟲好朋友，不要打！', '越後面越快，眼睛睜大'],
  say: ["黃圈圈框住害蟲或雜草：喊「抓！」", "框住瓢蟲或青蛙：噓～忍住別出聲", "等牠們離開，黃圈圈就會換下一個"],
  fact: '甜菜夜蛾幼蟲又叫「管蟲」，會躲進蔥管裡啃食，5 到 8 月最猖獗。農友會掛性費洛蒙誘蟲盒、清除卵塊和受害葉，並輪用不同藥劑、遵守安全採收期。',
  make() {
    const T = 31, cells = Array.from({ length: 9 }, () => ({ k: null, a: 0, life: 1, hurt: 0, bye: 0 })); let time = 0, next = .4, got = 0, foe = 0;
    const box = () => { const w = Math.min(G.W - 24, 560); return { x: (G.W - w) / 2, y: 250, cw: w / 3, ch: 172 }; }, FOE = ['worm', 'moth', 'weed'];
    const hit = i => { const q = cells[i], b = box(), x = b.x + (i % 3 + .5) * b.cw, y = b.y + ((i / 3 | 0) + .6) * b.ch; if (!q.k || q.bye) return; if (FOE.includes(q.k)) { got++; Sound.sfx('pop'); FX.judge('good', x, y - 40, q.k === 'weed' ? '拔！' : '抓到！'); } else { got = Math.max(0, got - (Voice.on ? .5 : 1.5)); FX.judge('bad', x, y - 40, '是朋友啦'); } q.bye = .001; };
    // 用喊的時候：黃圈鎖定一個目標，直到牠離開才換下一個
    let lock = -1, since = 0; const aim = () => lock, retarget = () => { if (lock >= 0 && cells[lock].k && !cells[lock].bye) return; lock = -1; let m = -1; cells.forEach((q, i) => { if (q.k && !q.bye && q.a / q.life > m) { m = q.a / q.life; lock = i; } }); since = time; };
    return {
      aim, len: T, music: Music(164, 2, 440), cells, box,
      update(dt, t) {
        time = t; next -= dt; const free = cells.filter(q => !q.k);
        if (next < 0 && t < T - 1.4 && free.length > 2) { const q = free[Math.floor(rnd(free.length))]; q.k = Math.random() < .24 ? (Math.random() < .5 ? 'bug' : 'frog') : FOE[Math.floor(rnd(3))]; q.a = 0; q.bye = 0; q.life = lerp(1.6, 1.02, t / T) * (Voice.on ? FOE.includes(q.k) ? lerp(1.7, 1.15, t / T) : .8 : 1); if (FOE.includes(q.k)) foe++; next = lerp(.8, .46, t / T); }
        for (const q of cells) { q.hurt = Math.max(0, q.hurt - dt * .4); if (!q.k) continue; q.a += dt; if (q.bye) { q.bye += dt; if (q.bye > .16) q.k = null; } else if (q.a > q.life) { if (FOE.includes(q.k)) { q.hurt = 1; G.combo = 0; } q.k = null; } }
        if (Voice.on) retarget();
      },
      draw(c, t) {
        const { W, H } = G, b = box(); backdrop(c, W, H, 'sunset', 330); partner(c, W / 2 - Math.min(120, W * .3), 236, .72, t, { coat: '#2a9fd8' }); txt(c, `趕走 ${Math.floor(got)} 隻`, W / 2 + 62, 204, 30, C.sun, INK, 8); { const q = Voice.on && lock >= 0 && cells[lock], pal = q && q.k && !FOE.includes(q.k), mx = W / 2 - Math.min(120, W * .3); bubble(c, pal ? ['噓～別出聲', '牠是好朋友'] : Voice.on ? ['喊「抓！」', '黃圈框住害蟲時'] : ['點害蟲和雜草！', '別點瓢蟲青蛙'], mx + 146, 138, mx + 44, 172); }
        for (let r = 0; r < 3; r++) { const y = b.y + r * b.ch; rr(c, b.x - 5, y + 92, b.cw * 3 + 10, 74, 28); fs(c, C.soilD, 6); rr(c, b.x + 3, y + 96, b.cw * 3 - 6, 22, 11); fs(c, C.straw);
          for (let q = 0; q < 3; q++) { const i = r * 3 + q, e = cells[i], x = b.x + (q + .5) * b.cw, hy = y + 112; for (const k of [-1, 0, 1]) onion(c, x + k * 30, hy + 4, 118 - Math.abs(k) * 12, { roots: 0, lw: 4, sick: e.hurt > 0, sway: Math.sin(t * 3 + i + k) * .05 + k * .05, white: .25, w: 11 });
            if (e.k) { const s = Math.min(1, e.a / .12) * (e.bye ? 1 - e.bye / .16 : 1) * 1.12 * Math.min(1.15, b.cw / 118), f = { worm: caterpillar, moth, weed, bug: ladybug, frog }[e.k], yy = hy - 24 + (e.k === 'moth' ? -16 + Math.sin(t * 6) * 6 : 0); if (s > .02) { if (Voice.on && aim() === i) { const z = 60 + Math.sin(t * 12) * 4; ell(c, x, yy, z, z, null, 9, INK); ell(c, x, yy, z, z, null, 5, C.sun); const bad = FOE.includes(e.k); rr(c, x - 30, yy - 92, 60, 32, 14); fs(c, bad ? C.coral : '#28a9e0', 4); txt(c, bad ? '抓！' : '噓～', x, yy - 75, 20); } ell(c, x, yy, 45 * s, 42 * s, FOE.includes(e.k) ? 'rgba(255,240,150,.85)' : 'rgba(200,255,240,.9)', 3.5 * s, '#fff'); f(c, x, yy, s, t); } }
          } }
      },
      say(lag) { const i = aim(); if (i < 0 || time - since < (FOE.includes(cells[i].k) ? .22 : .4) + lag) return; doAct(1); hit(i); },
      down(x, y) { const b = box(), q = Math.floor((x - b.x) / b.cw), r = Math.floor((y - b.y) / b.ch); if (q >= 0 && q < 3 && r >= 0 && r < 3) hit(r * 3 + q); }, key(k) { const i = 'qweasdzxc'.indexOf(k.toLowerCase()); if (i >= 0 && k.length === 1) hit(i); }, prog: () => time / T, done: () => time > T, pts: () => foe ? Voice.on ? climb(got / Math.max(foe, 29), .55, .97) : climb(got / Math.max(foe, 30), .95) : 0,
    };
  },
},
{
  name: '搖搖拔蔥樂', verb: '拔蔥', icon: 'onion', color: '#24a148', goal: '左右搖鬆，抓準時機一口氣拔起來',
  how: ['左右輪流點，把土搖鬆', '搖鬆後，指針到綠色區時點一下，用力拔！', '硬拔會斷，蔥白完整才有高分'],
  say: ["「拔」飄到圓圈時，喊「拔！」", "喊準了就整株拔起來，丟進籃子", "不用咬字清楚，時機對、有出聲就算"],
  fact: '三星蔥種得深，不像一般蔥隨手一拔就起來。要避開烈日，手伸進土裡握住蔥白，先鬆動土壤再施力，才不會折斷。蔥白長 15 公分以上才算一級品。',
  make() {
    if (Voice.on) return pullTrack();
    const T = 34, MAX = 10; let time = 0, n = 0, loose = 0, side = 0, tilt = 0, stage = 0, g = 0, a = 0, q = '', sum = 0; const NEED = 6, crate = [];
    const zone = () => .13 - n * .004, pos = (lag = 0) => .5 + .5 * Math.sin(Math.max(0, g - lag) * (4.2 + n * .22) - Math.PI / 2);
    const rock = s => { if (s === side) { FX.pop('換另一邊', G.W / 2, 330, '#fff', 25); return; } side = s; tilt = s * .2; loose++; Sound.ka(0, .5); FX.burst(G.W / 2, 520, [C.soil, C.straw], 5); if (loose >= NEED) { stage = 1; g = 0; Sound.sfx('ok'); } };
    const pull = (lag = 0) => { const e = Math.abs(pos(lag) - .5); q = e < zone() * .55 ? 'good' : e < zone() * 1.35 ? 'ok' : 'bad'; const p = q === 'good' ? 10 : q === 'ok' ? 7 : 1; sum += p; crate.push(q); stage = 2; a = 0; if (q === 'bad') Sound.sfx('snap'); else { Sound.sfx('good'); Sound.don(0, .8); } FX.judge(q, G.W / 2, 300, { good: '完美蔥白！', ok: '拔起來了', bad: '啪！斷掉了' }[q]); };
    const act = s => { if (n >= MAX) return; if (stage === 0) rock(s); else if (stage === 1) pull(); };
    return {
      len: T, music: Music(156, 3, 392), info: () => ({ stage, pos: pos(), side }),
      update(dt, t) { time = t; tilt *= Math.exp(-7 * dt); if (stage === 1) g += dt; if (stage === 2 && (a += dt) > .62) { stage = 0; loose = 0; side = 0; n++; } },
      draw(c, t) {
        const { W, H } = G, cx = W / 2, SY = 500; backdrop(c, W, H, 'morning', 330); c.fillStyle = '#8a4f2a'; c.fillRect(0, SY, W, H);
        for (let x = cx % 78 - 78; x < W + 40; x += 78) if (Math.abs(x - cx) > 40 && Math.abs(x - cx) < W) onion(c, x, SY + 50, 200, { lw: 4, sway: Math.sin(t * 2 + x) * .05, white: .3, w: 17, roots: 0 });
        partner(c, cx - Math.min(128, W * .33), SY + 6, 1, t); partner(c, cx + Math.min(128, W * .33), SY + 6, 1, t + .2, { coat: '#2a9fd8', flip: -1 });
        c.fillStyle = C.soil; c.fillRect(0, SY, W, H - SY); c.fillStyle = C.straw; c.fillRect(0, SY - 4, W, 20); for (let k = 0; k * 14 < W + 20; k++) line(c, [[k * 14 - 12, SY + 14 - (k % 3) * 7], [k * 14 + 14, SY - 3 + (k % 4) * 4]], k % 2 ? '#ffe68a' : C.strawD, 4);
        if (n < MAX) { const up = stage === 2 ? 1 - (1 - clamp(a / .22)) ** 3 : 0, hgt = 370, y = SY + 128 - up * 210;
          rr(c, cx - 28 - loose * 2, SY + 2, 56 + loose * 4, 136, 26); fs(c, '#3f1f10', 5);
          c.save(); c.translate(cx, y); c.rotate(tilt); if (stage === 2 && q === 'bad') { c.save(); c.beginPath(); c.rect(-200, -500, 400, 500 - 100); c.clip(); onion(c, 0, 0, hgt, { lw: 6, white: .42, w: 40 }); c.restore(); line(c, [[-20, -100], [-9, -110], [0, -96], [10, -110], [20, -99]], INK, 6); } else onion(c, 0, 0, hgt, { lw: 6, white: .42, w: 40, roots: 24, dirt: .7, sway: -tilt * .6 }); c.restore();
          if (!up) { c.fillStyle = C.soil; c.beginPath(); c.ellipse(cx, SY + 24, 44 + loose * 3, 13, 0, 0, TAU); fs(c, '#a9683c', 5); } }
        { const mx = cx - Math.min(128, W * .33); bubble(c, stage === 1 ? ['點一下拔起來！', '指針到綠色時'] : ['左右輪流點！', '把土搖鬆'], mx, 250, mx, 322); }
        const by = 668; if (stage === 1) { const w = Math.min(W - 48, 420), x = cx - w / 2, z = zone(); rr(c, x, by, w, 54, 27); fs(c, C.coral, 6); c.save(); c.clip(); c.fillStyle = C.leafL; c.fillRect(cx - w * z * 1.35, by, w * z * 2.7, 54); c.fillStyle = C.sun; c.fillRect(cx - w * z * .55, by, w * z * 1.1, 54); c.restore(); rr(c, x, by, w, 54, 27); fs(c, null, 6); const mx = x + 14 + pos() * (w - 28); rr(c, mx - 8, by - 13, 16, 80, 8); fs(c, '#fff', 5); txt(c, '就是現在，拔！', cx, by + 98, 27, C.sun, INK, 8); }
        else { const w = Math.min(190, W / 2 - 20), nx = side >= 0 ? -1 : 1, on = Math.sin(t * 10) > 0 && stage === 0; pad(c, cx - w - 6, by - 22, w, 112, nx < 0 ? C.leaf : '#7fae85', C.leafD, '← 搖', '', nx < 0 && on ? .8 : 0); pad(c, cx + 6, by - 22, w, 112, nx > 0 || side === 0 ? C.leaf : '#7fae85', C.leafD, '搖 →', '', nx > 0 && on ? .8 : 0); }
        for (let i = 0; i < MAX; i++) { const x = cx - 162 + i * 36; ell(c, x, 128, 15, 15, crate[i] ? { good: C.sun, ok: C.leafL, bad: '#8fa3c7' }[crate[i]] : 'rgba(255,255,255,.55)', 4); if (crate[i]) txt(c, { good: '優', ok: '可', bad: '斷' }[crate[i]], x, 129, 16, INK); }
        if (stage === 0) for (let i = 0; i < NEED; i++) ell(c, cx - 50 + i * 20, 178, 7, 7, i < loose ? C.coral : '#fff', 3.5);
      },
      down(x) { act(x < G.W / 2 ? -1 : 1); }, key(k) { if (k === 'ArrowLeft') act(-1); if (k === 'ArrowRight') act(1); if (k === ' ' && stage === 1) pull(); }, prog: () => Math.max(time / T, n / MAX), done: () => time > T || n >= MAX, pts: () => sum,
    };
  },
},
{
  name: '洗蔥祭典', verb: '洗蔥', icon: 'wash', color: '#00a4b8', goal: '沖水、剝膜、綁束，把泥巴洗乾淨',
  how: ['「沖」飄到圓圈時，按左邊的鼓沖掉泥土', '「剝」飄到圓圈時，按右邊的鼓剝掉老葉', '遇到長長的「束」，兩邊一起連打！'],
  say: ["「洗」飄到圓圈時，喊「洗！」", "喊準了就沖水搓一搓，泥巴越來越少", "遇到長長的「束」，拉長音喊「洗——」不要停"],
  fact: '採收期蔥農清晨四點就開工，坐在水池邊一根一根沖泥、剝掉老葉與蔥膜，一天可能洗超過十小時。三星蔥長又嫩，機器洗效果不好，全靠雙手。洗好後冰水預冷，保持翠綠鮮嫩。',
  make: () => rhythm({
    word: '洗', act: 3, splash: 1, bpm: 154, tune: 1, root: 440, sky: 'festival', nA: '沖', nB: '剝', rollName: '束', rollDone: '綁好一把！', padA: '沖水', padB: '剝膜', colA: '#1fa8e8', darkA: '#0d5e96', colB: '#ff9a1f', darkB: '#b05308',
    chart: ['A...A...', 'B...B...', 'A.A.B.A.', 'A.B.A.B.', 'AA..B.B.', 'R-----..', 'A.B.AA..', 'B.A.BB..', 'A.AAB.B.', 'AABBA...', 'R-----..', 'A.BBA.A.', 'B.AAB.B.', 'AA.BB.A.', 'A.A.B.B.', 'AABBA.B.', 'R-------'],
    scene(c, t, p, b, notes) {
      const W = G.W; for (let i = 0; i < W / 76; i++) { const x = 38 + i * 76, y = 116 + Math.sin(i * 1.3) * 7; if (i) line(c, [[x - 76, y - 24], [x, y - 24]], INK, 3); ell(c, x, y, 17, 21, i % 2 ? C.coral : C.sun, 4); txt(c, '三星蔥'[i % 3], x, y + 1, 17, i % 2 ? '#fff' : INK); }
      const n = W > 620 ? 4 : 3; for (let i = 0; i < n - 1; i++) partner(c, W * (i + .5) / n, 292, .85, t + i * .25, { coat: [C.coral, '#2a9fd8', '#7d5be0', '#ff9a1f'][i], item: i % 2 ? '' : 'onion' });
      bubble(c, Voice.on ? cue('洗', notes, t) : ['打鼓洗蔥！', '飄到圓圈時'], Math.min(W * (n - .5) / n, W * (n - 1.5) / n + 150), 176, W * (n - 1.5) / n + 44, 206, 21);
      c.fillStyle = '#93a9b5'; c.fillRect(0, 430, W, 28); c.fillStyle = '#48cdf0'; c.fillRect(0, 446, W, 120); c.fillStyle = 'rgba(255,255,255,.6)'; for (let x = -(t * 60 % 90); x < W; x += 90) { rr(c, x, 466, 46, 7, 4); c.fill(); rr(c, x + 40, 540, 34, 6, 3); c.fill(); }
      for (let i = 0; i < W / 120 + 1; i++) { const x = ((i * 120 - t * 60) % (W + 120) + W + 120) % (W + 120) - 40, cl = clamp(p * 1.3); c.save(); c.translate(x, 508 + Math.sin(t * 4 + i) * 4); c.rotate(Math.PI / 2); onion(c, 0, 0, 122, { lw: 4, dirt: 1 - cl, sick: false, w: 21 }); c.restore(); ell(c, x + 22, 526, 8, 8, 'rgba(255,255,255,.8)'); ell(c, x + 38, 518, 5, 5, 'rgba(255,255,255,.8)'); }
      checker(c, 0, 556, W, 10, '#fff', '#1fa8e8', 10);
    },
  }),
},
{
  name: '電扇吹乾乾', verb: '吹乾', icon: 'fan', color: '#3f8ef0', goal: '藍色長條來了就一直吹，空檔要停下來',
  how: ['藍色長條碰到風扇線時，按住畫面不放', '長條走完就放開，不然會把斗笠吹飛', '一共四條、15 秒，最後一條最長，中途別斷', '起步和收尾越準，分數越高'],
  say: ['藍色長條碰到風扇線時，對著手機持續吹氣「呼——」', '長條走完就停下來換氣，不然會把斗笠吹飛', '一共四條、15 秒，最後一條最長，中途別斷氣。頭暈就先休息', '起吹和收氣越準，分數越高'],
  fact: '洗好的蔥濕濕地出貨很容易壞、賣相也差，所以要先把水氣弄乾。農友會用晾蔥架和風乾機降低含水量，遊戲裡就用電風扇來代替。蔥乾爽了再低溫保存，到市場還是翠綠鮮嫩。',
  make() {
    const lens = Math.random() < .5 ? [2, 3, 4, 6] : [3, 2, 4, 6], NEED = 15, segs = []; let at = 2; for (const L of lens) { segs.push({ a: at, b: at + L, L, got: 0, off: 0, cut: false, on: null, off2: null }); at += L + 2; }
    const T = at - 1; let time = 0, sum = 0, run = 0, best = 0, bad = 0, wrong = 0, touch = false, mic = false, spin = 0, ang = 0, hat = 9, was = false; const near1 = e => e === null ? 0 : clamp((.7 - e) / .55), sharp = () => segs.reduce((n, q) => n + near1(q.on) + near1(q.off2), 0) / 8, drops = [], steady = () => segs.reduce((n, q) => n + (q.done && !q.cut ? q.L : 0), 0);
    return {
      blow: true, len: T, music: Music(126, 0, 349), segs, info: () => ({ sum, best, bad }),
      hum(on) { mic = on; },
      update(dt, t) {
        time = t; const on = touch || mic, q = segs.find(q => t >= q.a && t < q.b), near = segs.some(q => t > q.a - .35 && t < q.b + .4); spin += ((on ? 1 : 0) - spin) * clamp(dt * 6); ang += (1.2 + spin * 30) * dt; hat += dt;
        if (on) { run += dt; best = Math.max(best, run); } else run = 0;
        if (q) { if (on) { q.got += dt; q.off = 0; sum += dt; G.mood = 'happy'; G.moodT = .2; if (Math.random() < dt * 24 && !G.calm) drops.push({ x: rnd(.36, .95), y: rnd(470, 640), a: 0 }); } else if (t - q.a > .5 && t < q.b - .3 && (q.off += dt) > .3) q.cut = true; }
        // 空檔還在吹：扣分，斗笠飛走
        if (on && !near) { bad += dt; if ((wrong += dt) > .12 && hat > 1.5) { hat = 0; Sound.sfx('bad'); FX.judge('bad', G.W * .6, 440, '先停！'); } } else wrong = 0;
        // 起吹和收氣有多準：差 0.15 秒內滿分，差 0.7 秒以上沒分
        if (on !== was) { was = on; const s = segs.find(s => t > s.a - .7 && t < s.b + .7); if (s && on && s.on === null) s.on = Math.abs(t - s.a); if (s && !on && Math.abs(t - s.b) < .7) s.off2 = Math.abs(t - s.b); }
        for (const s of segs) if (!s.done && t >= s.b) { s.done = true; const k = s.got / s.L; if (k < .6) s.cut = true; Sound.sfx(s.cut ? 'ok' : 'good'); FX.judge(s.cut ? k > .5 ? 'ok' : 'bad' : 'good', G.W * .6, 440, s.cut ? k > .5 ? '中途斷氣了' : '還濕濕的' : s === segs[3] ? '一口氣吹乾！' : '吹得穩！'); }
        for (const d of drops) d.a += dt; while (drops.length && drops[0].a > .8) drops.shift();
      },
      draw(c, t) {
        const { W, H } = G, cx = W / 2, w = Math.min(W, 760), x0 = cx - w / 2, q = segs.find(q => t >= q.a && t < q.b), nxt = segs.find(q => q.a > t), on = touch || mic; backdrop(c, W, H, 'sunset', 330); c.fillStyle = '#e9c48d'; c.fillRect(0, 690, W, H); checker(c, 0, 684, W, 14, C.sun, C.leafD, 14);
        rr(c, cx - 140, 100, 280, 92, 30); fs(c, '#fffef2', 6); txt(c, sum.toFixed(1), cx + 24, 148, 68, C.coral, INK, 11, 'right'); txt(c, `/ ${NEED} 秒`, cx + 40, 158, 28, INK, INK, 0, 'left');
        txt(c, q ? on ? `吹！還有 ${(q.b - t).toFixed(1)} 秒` : Voice.on ? '快吹氣「呼——」' : '快按住！' : nxt ? on ? '停！先換氣' : `準備，${Math.ceil(nxt.a - t)}` : '辛苦了！', cx, 220, 26, q ? C.sun : '#fff', INK, 8);
        // 時間軌道：藍條＝要吹，斗笠＝要停
        const mx = x0 + w * .17, SP = Math.min(92, w * .2), ty = 270; rr(c, x0 + 8, ty - 25, w - 16, 50, 25); fs(c, 'rgba(20,58,44,.85)', 5); c.save(); rr(c, x0 + 12, ty - 21, w - 24, 42, 21); c.clip();
        for (const s of segs) { const a = mx + (s.a - t) * SP, b = mx + (s.b - t) * SP; if (b < x0 || a > x0 + w) continue; rr(c, a, ty - 16, b - a, 32, 16); fs(c, s === q && on ? C.leafL : '#48cdf0', 4); if (b - a > 70) txt(c, `呼—— ${s.L} 秒`, clamp((a + b) / 2, a + 60, Math.max(a + 60, b - 60)), ty + 1, 20, '#fff', INK, 6); if (s !== segs[3]) txt(c, '停', b + SP, ty + 1, 20, '#ffd59a', INK, 5); }
        c.restore(); line(c, [[mx, ty - 32], [mx, ty + 32]], INK, 11); line(c, [[mx, ty - 31], [mx, ty + 31]], C.coral, 5);
        // 竹竿與四把蔥，蔥根朝上倒掛，一條乾一把
        const px = x0 + w * .34, pw = w * .63; line(c, [[px, 690], [px, 340]], INK, 15); line(c, [[px, 690], [px, 340]], '#c98544', 8); line(c, [[px + pw, 690], [px + pw, 340]], INK, 15); line(c, [[px + pw, 690], [px + pw, 340]], '#c98544', 8); line(c, [[px - 8, 350], [px + pw + 8, 350]], INK, 17); line(c, [[px - 8, 350], [px + pw + 8, 350]], '#e0a45c', 9);
        for (let k = 0; k < 4; k++) { const s = segs[k], dry = clamp(s.got / s.L / .9), x = px + pw * (k + .5) / 4, sw = spin * (.2 + .06 * Math.sin(t * 17 + k * 2)); c.save(); c.translate(x, 352); c.rotate(-sw); c.scale(.8, -.95); for (const z of [-1, 1, 0]) onion(c, z * 12, -4, 262, { lw: 4.5, w: 16, white: .42, roots: 12, sway: z * .05 }); c.scale(1, -1); rr(c, -27, 62, 54, 17, 7); fs(c, C.coral, 4);
          if (dry < 1) for (let j = 0; j < 7 * (1 - dry); j++) ell(c, Math.sin(j * 5) * 24, 90 + (j * 47 + t * 40) % 165, 5, 7.5, '#7fe0ff', 2.5); else for (const [a, b] of [[-26, 100], [28, 150], [-20, 205]]) star(c, a, b, 9 + Math.sin(t * 6 + a) * 2, true); c.restore(); }
        const fx = mx, fy = 470, R = Math.min(62, w * .155); line(c, [[fx, fy], [fx, 690]], INK, 20); line(c, [[fx, fy], [fx, 690]], '#fff', 11); rr(c, fx - 42, 680, 84, 24, 12); fs(c, '#3f8ef0', 5); ell(c, fx, fy, R, R, 'rgba(230,250,255,.75)', 6);
        c.save(); c.translate(fx, fy); c.rotate(ang); for (let k = 0; k < 4; k++) { c.rotate(TAU / 4); ell(c, R * .45, 0, R * .4, R * .2, spin > .5 ? 'rgba(63,142,240,.55)' : '#3f8ef0', 3, INK, .35); } c.restore(); for (let k = 1; k < 3; k++) ell(c, fx, fy, R * k / 3, R * k / 3, null, 2, 'rgba(20,58,44,.45)'); ell(c, fx, fy, 11, 11, C.sun, 4);
        if (spin > .1) for (let k = 0; k < 7; k++) { const u = (t * 1.7 + k * .37) % 1, y = fy - 105 + k * 36; c.globalAlpha = spin * Math.sin(u * Math.PI) * .9; line(c, [[fx + R + u * w * .6, y], [fx + R + 46 + u * w * .6, y + Math.sin(u * 9) * 8]], '#fff', 6); } c.globalAlpha = 1;
        for (const d of drops) ell(c, x0 + d.x * w + d.a * 190, d.y + d.a * d.a * 120, 5, 6, '#7fe0ff', 2.5);
        const bx = cx + Math.min(60, w * .15); partner(c, bx, 776, .72, t); bubble(c, q ? [Voice.on ? '吹氣「呼——」' : '按住不放！', '藍條走完才停'] : nxt ? ['停！先換氣', '等下一條藍條'] : ['辛苦了！'], bx - 158, 742, bx - 52, 736); const u = hat < 1.4 ? hat : 0; c.save(); c.translate(bx + u * 200, 672 - Math.sin(Math.min(1, u) * Math.PI) * 90 - u * 40); c.rotate(u * 7); c.beginPath(); c.moveTo(-46, 8); c.quadraticCurveTo(-8, -40, 0, -40); c.quadraticCurveTo(8, -40, 46, 8); c.closePath(); fs(c, C.straw, 5); c.restore();
      },
      down() { touch = true; }, up() { touch = false; }, key(k, dn) { if (k === ' ') touch = dn; }, prog: () => time / T, done: () => time > T,
      // 吹到的秒數 65 分、每條一口氣吹完 20 分、起吹和收氣準時 15 分；空檔亂吹每秒扣 9 分
      pts: () => clamp(65 * Math.min(1, sum / NEED / .985) + 20 * steady() / NEED + 15 * sharp() - bad * 9, 0, 100),
    };
  },
},
{
  name: '裝箱綁好繩', verb: '裝箱', icon: 'box', color: '#c9772f', shake: true, goal: '搖手機把繩子拉緊，綁到剛剛好就停',
  how: ['連續按畫面（或空白鍵），把繩子越拉越緊', '指針進到綠色區就停手，停一下會自動打結', '太鬆會散開，太緊會壓傷蔥。36 秒內綁好 5 箱'],
  say: ['手機抓牢，上下搖一搖，繩子就會越拉越緊', '聽到「叮」一聲就快停手，停一下會自動打結', '太鬆會散開，太緊會壓傷蔥。36 秒內綁好 5 箱'],
  fact: '挑好、洗淨、瀝乾之後就要秤重分裝。有三星農友會把蔥一斤一綑綁好，再送到農會；包裝要防止蔥在路上撞傷或悶壞。遊戲裡的紙箱和綁繩力道是玩法設計。',
  make() {
    const T = 36, N = 5, MAX = 112, boxes = []; let time = 0, score = 0, k = 0, v = 0, show = 0, still = 0, aim = rnd(70, 90), slide = 1, ding = false, jolt = 0, last = null;
    const pull = s => { if (last || slide > .25 || k >= N) return; v = Math.min(MAX, v + lerp(4, 7.5, s)); still = 0; jolt = 1; Sound.tone('triangle', 200 + v * 5, 160 + v * 4.4, Sound.ctx ? Sound.ctx.currentTime : 0, .07, .42); if (!ding && v >= aim - 6) { ding = true; Sound.sfx('good'); try { navigator.vibrate && navigator.vibrate(60); } catch (e) {} } };
    const tie = () => { const d = Math.abs(v - aim), p = clamp(1 - Math.max(0, d - 2) / 16) * 100 / N; score += p; boxes.push(p); last = { a: 0, p, over: v > aim }; const good = d <= 6; if (d > 10) G.combo = 0; doAct(1); Sound.sfx(good ? 'good' : 'bad'); FX.judge(d <= 2.5 ? 'good' : good ? 'ok' : 'bad', G.W / 2, 300, d <= 2.5 ? '剛剛好！' : v > aim ? good ? '有點緊' : '太緊，壓到蔥了' : good ? '有點鬆' : '太鬆，散開了'); };
    return {
      len: T, music: Music(150, 2, 392), info: () => ({ v, aim, k, ready: !last && slide <= .25 && k < N }), shake: pull, down() { pull(rnd(.1, .6)); }, key(q, dn) { if (dn && (q === ' ' || q === 'Enter')) pull(rnd(.1, .6)); },
      update(dt, t) {
        time = t; show += (v - show) * clamp(dt * 18); jolt = Math.max(0, jolt - dt * 7); slide = Math.max(0, slide - dt * 3.2);
        if (last) { if ((last.a += dt) > .75) { last = null; k++; v = show = 0; aim = rnd(70, 90); slide = 1; ding = false; still = 0; } } else if (k < N && (v >= MAX || (v > 20 && (still += dt) > .8))) tie(); // 拉到底就直接算太緊
      },
      draw(c, t) {
        const { W, H } = G, cx = W / 2, w = Math.min(W, 620); backdrop(c, W, H, 'day', 330); c.fillStyle = '#b87a45'; c.fillRect(0, 640, W, H); c.fillStyle = '#d99b5f'; c.fillRect(0, 640, W, 22); line(c, [[0, 640], [W, 640]], INK, 5);
        // 緊度表
        const gw = w - 48, gx = cx - gw / 2, X = q => gx + gw * clamp(q / MAX); txt(c, `第 ${Math.min(k + 1, N)} / ${N} 箱`, cx, 124, 32, '#fff', INK, 9); rr(c, gx, 156, gw, 44, 22); fs(c, '#fffef2', 6); c.save(); rr(c, gx + 3, 159, gw - 6, 38, 19); c.clip(); c.fillStyle = '#9fdcff'; c.fillRect(gx, 150, X(show) - gx, 60); c.fillStyle = '#ff9d8c'; c.fillRect(X(aim + 10), 150, gw, 60); c.fillStyle = 'rgba(139,224,78,.9)'; c.fillRect(X(aim - 6), 150, X(aim + 6) - X(aim - 6), 60); c.fillStyle = C.leafD; c.fillRect(X(aim - 2), 150, X(aim + 2) - X(aim - 2), 60); c.restore(); rr(c, gx, 156, gw, 44, 22); fs(c, null, 6);
        const ix = X(show); c.beginPath(); c.moveTo(ix, 194); c.lineTo(ix - 15, 222); c.lineTo(ix + 15, 222); c.closePath(); fs(c, C.coral, 5); txt(c, '鬆', gx + 14, 238, 20, '#fff', INK, 6); txt(c, '緊', gx + gw - 14, 238, 20, '#fff', INK, 6);
        partner(c, cx - Math.min(150, w * .39), 640, .8, t); partner(c, cx + Math.min(150, w * .39), 640, .8, t + .3, { coat: '#2a9fd8', flip: -1 });
        { const mx = cx - Math.min(150, w * .39), go = !last && v < aim - 6; bubble(c, last ? ['打結！', '下一箱'] : go ? [Shake.ok ? '搖手機！' : '連續按！', '把繩子拉緊'] : ['停！別動', '等它打結'], mx, 306, mx, 400); }
        // 紙箱、蔥與繩子
        const out = last ? clamp((last.a - .45) / .3) : 0, bw = Math.min(210, W * .52), sq = clamp(show / MAX), over = clamp((show - aim - 4) / 20), bx = cx + (slide * slide - out * out) * W, jy = Math.sin(t * 60) * jolt * 5; c.save(); c.translate(bx, 716 + jy);
        for (let i = 0; i < 7; i++) onion(c, (i - 3) * bw * .125, -96, 230 - Math.abs(i - 3) * 10, { lw: 4, w: 17, roots: 0, white: .3, sway: (i - 3) * lerp(.075, .02, sq) + Math.sin(t * 5 + i) * .015, sick: over > .6 && i % 3 === 1 });
        rr(c, -bw / 2, -160, bw, 160, 12); fs(c, '#e2ab6a', 7); c.fillStyle = '#c98a4a'; c.fillRect(-bw / 2 + 4, -156, bw - 8, 16); rr(c, -58, -92, 116, 56, 10); fs(c, '#fffef2', 4); txt(c, '三星蔥', 0, -63, 30, C.leafD);
        const sag = (1 - sq) * 34, rope = pts => { line(c, pts, INK, 13); line(c, pts, '#ffe08a', 7); }; for (const y of [-122, -20]) { const ps = []; for (let i = 0; i <= 12; i++) { const u = i / 12; ps.push([(u - .5) * (bw + 14 - over * 22), y + Math.sin(u * Math.PI) * sag * (.6 + .4 * Math.sin(t * 30) * jolt)]); } rope(ps); }
        if (last) { const y = -122 + sag; ell(c, -15, y - 8, 17, 11, '#ffe08a', 5, INK, .5); ell(c, 15, y - 8, 17, 11, '#ffe08a', 5, INK, -.5); ell(c, 0, y - 2, 8, 8, C.coral, 4); } c.restore();
        const s = Shake.ok; txt(c, slide > .25 || last ? '下一箱來了' : v < 1 ? s ? '搖手機！' : '連續按畫面！' : v < aim - 6 ? '再拉緊一點' : v <= aim + 6 ? '停！別動' : '太緊了！', cx, 756, 36, v >= aim - 6 && v <= aim + 6 ? C.sun : '#fff', INK, 10);
        boxes.forEach((p, i) => star(c, cx + (i - 2) * 46, 270, 18, p > 12)); 
      },
      prog: () => Math.max(time / T, k / N), done: () => time > T || k >= N, pts: () => score,
    };
  },
},
];

const TIERS = [
  { min: 0, id: 'sprout', name: '菜鳥蔥苗', rank: '見習卡', pass: false, line: '蔥還沒長大，你也是。再下田練練，土地會教你。', c1: '#c98544', c2: '#ffe0a8', coat: '#c98544' },
  { min: 400, id: 'bronze', name: '認真小蔥農', rank: '銅蔥卡', pass: false, line: '手勢有模有樣，再細心一點，就能獨當一面。', c1: '#f07a3c', c2: '#ffd59a', coat: '#f07a3c' },
  { min: 600, id: 'silver', name: '稱職蔥農', rank: '銀蔥卡', pass: true, line: '整地到裝箱都難不倒你，鄉親認證的稱職農夫！', c1: '#1b9bd1', c2: '#c4f3ff', coat: '#1b9bd1' },
  { min: 750, id: 'gold', name: '三星蔥達人', rank: '金蔥卡', pass: true, line: '蔥白又長又白，隔壁田的阿伯都來偷學。', c1: '#f5a800', c2: '#fff09a', coat: C.coral },
  { min: 890, id: 'jade', name: '傳說蔥王', rank: '翡翠蔥王卡', pass: true, line: '天選之蔥！蘭陽平原的風，都為你吹。', c1: '#00a86b', c2: '#c9ff8a', coat: '#7d5be0' },
];
const FULL = LEVELS.length * 100;
const tierOf = s => [...TIERS].reverse().find(t => s >= t.min);
