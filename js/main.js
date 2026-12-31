// 主程式：畫面切換、輸入、主迴圈、存檔
{
const $ = id => document.getElementById(id), stage = $('stage'), ctx = stage.getContext('2d'), KEY = 'sansing-v1';
const save = { name: '', best: Array(8).fill(null), muted: false, tpl: null, speak: null }; let want = false;
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { save.name = String(s.name || '').slice(0, 10); save.muted = !!s.muted; const okT = s.tpl && 'ABC'.split('').every(k => Array.isArray(s.tpl[k]) && s.tpl[k].length && s.tpl[k].every(v => Array.isArray(v) && v.length === 24 && v.every(Number.isFinite))); if (okT && Number.isFinite(s.speak)) { save.tpl = Voice.tpl = s.tpl; save.speak = Voice.speak = s.speak; } if (Array.isArray(s.best)) save.best = save.best.map((_, i) => Number.isFinite(s.best[i]) ? clamp(Math.round(s.best[i]), 0, 100) : null); } } catch (e) {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
const total = () => save.best.reduce((a, b) => a + (b || 0), 0), cleared = () => save.best.filter(b => b !== null).length, allDone = () => cleared() === 8;
const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
G.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let screen = 'title', idx = 0, lvl = null, mode = 'menu', t = 0, count = 0, ending = 0, bookFrom = 'title', view = 1, pid = null;

// ── 小圖示 ──
function icon(cv, kind, col) {
  const c = cv.getContext('2d'), k = cv.width / 100; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 100, 100); ell(c, 50, 50, 46, 46, col); c.save(); c.beginPath(); c.arc(50, 50, 46, 0, TAU); c.clip(); c.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 12; i += 2) { c.beginPath(); c.moveTo(50, 50); c.arc(50, 50, 60, i * TAU / 12, (i + 1) * TAU / 12); c.fill(); }
  if (kind === 'hoe') { c.fillStyle = C.soilD; c.fillRect(0, 74, 100, 30); c.translate(40, 66); c.rotate(.25); c.scale(.72, .72); tool(c, 'hoe'); }
  if (kind === 'straw') { rr(c, 20, 34, 60, 42, 10); fs(c, C.straw, 5); for (let i = 0; i < 4; i++) line(c, [[26, 43 + i * 8], [74, 41 + i * 8]], C.strawD, 3); line(c, [[38, 35], [38, 75]], C.coral, 6); line(c, [[62, 35], [62, 75]], C.coral, 6); }
  if (kind === 'seed') { onion(c, 33, 84, 66, { lw: 3.5, w: 9 }); onion(c, 52, 88, 74, { lw: 3.5, w: 9 }); onion(c, 71, 84, 60, { lw: 3.5, w: 9, sick: true }); }
  if (kind === 'dibber') { c.fillStyle = C.soilD; c.fillRect(0, 70, 100, 34); c.translate(50, 56); tool(c, 'dibber'); }
  if (kind === 'drop') drop(c, 50, 58, 23, 'idle', 1);
  if (kind === 'bug') caterpillar(c, 49, 58, 1.15, 1);
  if (kind === 'onion') onion(c, 50, 92, 86, { lw: 4, w: 15, white: .45 });
  if (kind === 'wash') { c.fillStyle = '#48cdf0'; c.fillRect(0, 62, 100, 40); onion(c, 40, 78, 66, { lw: 3.5, w: 11 }); onion(c, 58, 80, 70, { lw: 3.5, w: 11 }); for (const [x, y, r] of [[24, 68, 9], [76, 70, 11], [66, 82, 6], [34, 86, 7]]) ell(c, x, y, r, r, 'rgba(255,255,255,.9)', 2.5); }
  c.restore(); ell(c, 50, 50, 46, 46, null, 5);
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const pic = (l, s = 200) => { const cv = el('canvas', { width: s, height: s }); icon(cv, l.icon, l.color); return cv; };

// ── 畫面 ──
function show(s) {
  screen = s; document.querySelectorAll('.screen').forEach(e => e.hidden = e.id !== 'screen-' + s); $('pause').hidden = s !== 'play';
  const e = $('screen-' + s); if (e) e.scrollTop = 0; if (s !== 'play' && s !== 'pause') { mode = 'menu'; lvl = null; }
  if (s === 'title' || s === 'final') Voice.stop(); if (s === 'map') drawMap(); if (s === 'final') drawFinal();
}
const nextStage = () => { const n = save.best.findIndex(b => b === null); return n < 0 ? 0 : n; };
function drawMap() {
  const n = allDone() ? -1 : nextStage(); $('map-total').textContent = `${save.name || '小蔥農'}　目前 ${total()} / 800 分`;
  $('stages').replaceChildren(...LEVELS.map((l, i) => { const b = el('button', { disabled: save.best[i] === null && i !== n, className: i === n ? 'now' : '' }, pic(l), l.name, el('small', { textContent: save.best[i] !== null ? `${l.verb}　${save.best[i]} 分` : i === n ? '挑戰這一關' : '尚未解鎖' })); b.style.setProperty('--c', l.color); b.onclick = () => { Sound.sfx('click'); intro(i); }; return el('li', {}, b); }));
  $('map-voice').textContent = want ? '重新練發音' : '開麥克風玩';
  $('map-next').textContent = allDone() ? '領取農夫卡' : `前往第 ${n + 1} 關`;
}
function intro(i) {
  idx = i; const l = LEVELS[i]; show('intro'); icon($('intro-pic'), l.icon, l.color); $('intro-no').textContent = `第 ${i + 1} 關　${l.verb}`; $('intro-no').style.setProperty('--c', l.color); $('intro-name').textContent = l.name; $('intro-goal').textContent = l.goal; $('intro-how').replaceChildren(...(want ? l.say : l.how).map(s => el('li', { textContent: s })));
}
async function play() { if (!(await ensureMic())) return; Sound.init(); lvl = LEVELS[idx].make(); t = 0; count = 2; ending = 0; G.combo = G.maxCombo = 0; G.pops = []; G.bits = []; G.keys = {}; G.moodT = 0; pid = null; mode = 'count'; show('play'); Sound.sfx('tick'); }
function pause() { if (mode !== 'play' && mode !== 'count') return; if (lvl && lvl.up) lvl.up(0, 0); pid = null; G.keys = {}; G.was = mode; mode = 'pause'; show('pause'); }
function finish() {
  const l = LEVELS[idx], s = Math.round(clamp(lvl.pts(), 0, 100)), old = save.best[idx], first = old === null; save.best[idx] = Math.max(s, old || 0); store(); const mc = G.maxCombo; show('result');
  $('res-name').textContent = `第 ${idx + 1} 關　${l.name}`; $('res-name').style.setProperty('--c', l.color); $('res-fact').textContent = l.fact;
  $('res-say').textContent = s >= 85 ? '太厲害了，田裡的青蛙都在鼓掌！' : s >= 65 ? '做得好，阿公點頭說讚！' : s >= 40 ? '有進步空間，再練一下更穩。' : '蔥苗有點委屈，再試一次吧！';
  $('res-combo').textContent = `最高 ${mc} 連擊${!first && s > old ? '，刷新紀錄！' : first ? '' : `，最佳 ${save.best[idx]} 分`}`;
  const c = $('res-stars').getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 240, 75); [40, 65, 85].forEach((m, i) => star(c, 54 + i * 66, 42 - (i === 1 ? 4 : 0), 29, s >= m));
  $('res-next').textContent = allDone() ? '領取農夫卡' : `前往第 ${nextStage() + 1} 關`; Sound.sfx('end');
  if (G.calm) $('res-score').textContent = s; else { const t0 = performance.now(), f = () => { const k = clamp((performance.now() - t0) / 700); $('res-score').textContent = Math.round(s * k); if (k < 1 && screen === 'result') requestAnimationFrame(f); }; f(); }
}
const onward = () => allDone() ? show('final') : intro(nextStage());

// ── 結算、卡片、桌布 ──
let kind = innerWidth > innerHeight ? 'desk' : 'phone', blob = null, url = '', job = 0;
const data = () => ({ name: save.name || '小蔥農', total: total(), scores: save.best.map(b => b || 0), tier: tierOf(total()), date: today() });
function paintCard() { const cv = $('card'), c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); drawCard(c, cv.width, cv.height, data()); }
async function makeImage() {
  const my = ++job; try { await Promise.race([document.fonts.load(`900 40px "Chiron GoRound TC"`, data().name), new Promise(r => setTimeout(r, 2500))]); } catch (e) {} if (my !== job) return;
  paintCard(); const cv = document.createElement('canvas'), c = cv.getContext('2d'); if (kind === 'card') { cv.width = 1200; cv.height = 1680; drawCard(c, 1200, 1680, data()); } else { [cv.width, cv.height] = PAPERS[kind]; drawPaper(c, kind, data()); }
  cv.toBlob(b => { if (my !== job || !b) return; blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); $('preview').src = url; }, 'image/png');
}
function drawFinal() {
  const d = data(), T = d.tier; $('fin-title').textContent = T.pass ? '恭喜！你是稱職的農夫' : '再加把勁，農夫之路不遠'; $('fin-line').textContent = T.line; $('name2').value = save.name;
  $('tally').replaceChildren(...LEVELS.map((l, i) => { const bar = el('i'); bar.style.setProperty('--w', d.scores[i] + '%'); bar.style.setProperty('--c', l.color); return el('li', {}, el('span', { textContent: l.name }), bar, el('b', { textContent: d.scores[i] })); }));
  $('ladder').replaceChildren(...TIERS.map(x => el('li', { className: x === T ? 'me' : '' }, el('span', { textContent: `${x.rank}　${x.name}` }), el('span', { textContent: `${x.min} 分起` })))); marks(); makeImage(); Sound.sfx('card');
}
const marks = () => document.querySelectorAll('#kinds button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === kind));
$('kinds').onclick = e => { const k = e.target.dataset.kind; if (!k) return; kind = k; marks(); makeImage(); };
let deb; $('name2').oninput = e => { save.name = e.target.value.trim().slice(0, 10); store(); clearTimeout(deb); deb = setTimeout(makeImage, 250); };
const wait = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
const capability = window.claude && window.claude.use ? window.claude.use('downloads').catch(() => null) : null;
$('save').onclick = async () => {
  if (!blob) return; const filename = `三星蔥的一生_${data().name.replace(/[\\/:*?"<>|]/g, '')}_${total()}分.png`, note = $('save-note');
  if (capability) { const d = await wait(capability, 4000); if (!d) { note.textContent = '這裡不能直接下載，請長按圖片（電腦按右鍵）儲存。'; return; } try { await d.save({ filename, data: blob }); note.textContent = '圖片已儲存，快換上新桌布！'; } catch (e) { note.textContent = '沒有存成功，可以再按一次，或長按圖片儲存。'; } return; }
  const a = el('a', { href: url, download: filename }); document.body.append(a); a.click(); a.remove(); note.textContent = '開始下載了。沒有反應的話，請長按圖片儲存。';
};
$('reset').onclick = e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = '再按一次，清除成績'; setTimeout(() => { delete $('reset').dataset.sure; $('reset').textContent = '全部重新挑戰'; }, 3500); return; } save.best.fill(null); store(); show('map'); };

// ── 麥克風與發音練習 ──
async function openMic() {
  $('mic-err').hidden = true;
  try { await Voice.start(); want = true; return true; } catch (e) {
    want = false; const n = e && e.name; $('mic-err').textContent = n === 'NotFoundError' ? '找不到麥克風，可以先用按的玩。' : n === 'NotAllowedError' || n === 'SecurityError' ? '麥克風沒有開啟。如果剛按了允許，請再按一次。在 App 裡面打不開時，請改用 Chrome 瀏覽器開啟這個遊戲。' : '這個瀏覽器不能用麥克風，請改用 Chrome，或先用按的玩。';
    show('title'); $('mic-err').hidden = false; return false;
  }
}
const ensureMic = async () => !want || (await openMic());
const T3 = 3; let tr = null;
function train() { show('voice'); tr = { step: -1, a: 0, q: [], got: { A: [], B: [], C: [] }, dbs: [], hot: -90 }; Voice.tpl = null; Voice.speak = null; Voice.floor = -50; $('v-go').hidden = true; label('安靜一下', '先聽聽你家有多吵，兩秒就好'); }
function label(w, s) { $('v-word').textContent = w; $('v-tip').textContent = s; const k = 'ABC'[tr.step]; $('v-dots').replaceChildren(...(k ? [0, 1, 2].map(i => el('i', { className: tr.got[k][i] ? 'on' : '' })) : [])); }
const ask = s => label(`「${SOUNDS['ABC'[tr.step]]}！」`, s || ['短短地喊三次，像打大鼓', '短短地喊三次，像敲鼓邊', '短短地喊三次，像在打招呼'][tr.step]);
function teach(ev, dt, now) {
  const m = $('v-meter'); m.style.setProperty('--v', clamp((Voice.db + 70) / 60) * 100 + '%'); m.style.setProperty('--t', clamp((Voice.thr + 70) / 60) * 100 + '%'); if (!tr) return; tr.a += dt;
  if (tr.step < 0) { if (tr.a > .5) tr.q.push(Voice.db); if (tr.a > 2.2) { tr.q.sort((a, b) => a - b); Voice.floor = clamp(tr.q[Math.floor(tr.q.length * .85)] || -55, -75, -22); tr.step = 0; tr.a = 0; ask(); } return; }
  if (tr.step > 2) { if (ev && ev.k) { $('v-word').textContent = `「${SOUNDS[ev.k]}」`; $('v-tip').textContent = '聽到了！三種都試試看，會分對就可以下田'; } return; }
  tr.hot = Math.max(Voice.db, tr.hot - dt * 60); if (!ev || !ev.first || tr.a < .35) return; // 只收每次開口的第一個音，尾音不算
  const k = 'ABC'[tr.step]; tr.got[k].push(ev.v.map(x => Math.round(x * 10) / 10)); tr.dbs.push(tr.hot); tr.a = 0; Sound.sfx('ok'); ask('很好，再一次');
  if (tr.got[k].length < T3) return; tr.step++;
  if (tr.step < 3) { ask(); return; }
  // 每個練習音拿去和其他練習音比，確認三種發音分得開
  const bad = 'ABC'.split('').filter(k => tr.got[k].some((v, i) => { const o = {}; for (const q of 'ABC') o[q] = tr.got[q].filter((_, j) => q !== k || j !== i); return Voice.match(v, o) !== k; }));
  if (bad.length && (tr.fail = (tr.fail || 0) + 1) < 3) { const s = bad.map(k => `「${SOUNDS[k]}」`).join(''); for (const k of 'ABC') tr.got[k] = []; tr.step = 0; tr.a = -.8; ask(`${s}聽起來太像別的音，咬字清楚一點再來一次`); return; }
  Voice.tpl = save.tpl = tr.got; Voice.speak = save.speak = tr.dbs.sort((a, b) => a - b)[4]; store(); label('學會了！', bad.length ? '有些音很像，玩的時候咬字誇張一點喔' : '隨便喊一個「咚」「恰」「咿」試試看'); $('v-go').hidden = false;
}

// ── 按鈕 ──
$('facts').append(...LEVELS.map(l => el('li', {}, pic(l), el('div', {}, el('h3', { textContent: l.verb }), el('p', { textContent: l.fact })))));
$('name').value = save.name; $('name').oninput = e => { save.name = e.target.value.trim().slice(0, 10); store(); };
const begin = () => { Sound.init(); Sound.sfx('go'); cleared() ? show('map') : intro(0); };
$('start').onsubmit = async e => { e.preventDefault(); document.activeElement.blur(); if (!(await openMic())) return; save.tpl ? begin() : train(); };
$('tap-only').onclick = $('v-skip').onclick = () => { want = false; Voice.stop(); begin(); };
$('v-redo').onclick = () => train(); $('v-go').onclick = begin;
$('map-voice').onclick = async () => { if (await openMic()) train(); };
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (!g) return; Sound.init(); Sound.sfx('click'); if (g.dataset.go === 'book') bookFrom = screen; if (g.dataset.go === 'title') $('name').value = save.name; show(g.dataset.go); });
$('book-back').onclick = () => show(bookFrom); $('map-next').onclick = () => { Sound.init(); onward(); }; $('intro-go').onclick = play; $('res-next').onclick = onward; $('res-again').onclick = play; $('retry').onclick = play; $('quit').onclick = () => show('map'); $('pause').onclick = pause;
$('resume').onclick = async () => { if (!(await ensureMic())) return; Sound.init(); mode = G.was; show('play'); };
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`; $('pause').innerHTML = svg('<path d="M8 5v14M16 5v14"/>');
const muteUI = () => { $('mute').innerHTML = svg('<path d="M4 9v6h4l5 4V5L8 9z"/>' + (save.muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14"/>')); $('mute').setAttribute('aria-label', save.muted ? '開啟聲音' : '關閉聲音'); };
$('mute').onclick = () => { save.muted = !save.muted; Sound.setMuted(save.muted); Sound.init(); store(); muteUI(); }; Sound.setMuted(save.muted); muteUI();

// ── 輸入 ──
const at = e => [e.clientX / view, e.clientY / view], live = () => mode === 'play' && lvl && !ending;
stage.addEventListener('pointerdown', e => { Sound.init(); if (!live()) return; e.preventDefault(); if (lvl.move || lvl.up) { if (pid !== null) return; pid = e.pointerId; try { stage.setPointerCapture(pid); } catch (x) {} } lvl.down && lvl.down(...at(e)); });
stage.addEventListener('pointermove', e => { if (live() && e.pointerId === pid && lvl.move) lvl.move(...at(e)); });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if (e.pointerId !== pid) return; pid = null; if (mode === 'play' && lvl && lvl.up) lvl.up(...at(e)); });
addEventListener('contextmenu', e => { if (e.target === stage) e.preventDefault(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { if (mode === 'play' || mode === 'count') pause(); return; } if (mode !== 'play' && mode !== 'count') return; if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|\s$)/.test(e.key)) e.preventDefault(); if (e.repeat) return; G.keys[e.key] = true; if (live() && lvl.key) lvl.key(e.key, true); });
addEventListener('keyup', e => { delete G.keys[e.key]; if (live() && lvl.key && lvl.key.length > 1) lvl.key(e.key, false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Voice.stop(); if (screen === 'voice') show('title'); if (Sound.ctx) Sound.ctx.suspend().catch(() => {}); } else if (Sound.ctx) Sound.ctx.resume().catch(() => {}); }); addEventListener('blur', () => { if (mode === 'play') pause(); });

// ── 主迴圈 ──
function resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); view = Math.min(h / 800, w / 368); G.W = w / view; G.H = h / view; stage.width = Math.round(w * d); stage.height = Math.round(h * d); G.px = view * d; }
addEventListener('resize', resize); resize();
function hud(c) {
  const W = G.W, right = W - 122 / view - 6; rr(c, 10, 12, Math.max(150, right - 12), 52, 26); fs(c, 'rgba(20,58,44,.9)'); txt(c, LEVELS[idx].name, 30, 38, W < 480 ? 18 : 23, '#fff', INK, 0, 'left'); txt(c, `${Math.round(clamp(lvl.pts(), 0, 100))} 分`, right - 14, 38, 24, C.sun, INK, 0, 'right');
  const bw = W - (Voice.on ? 98 : 20); rr(c, 10, 72, bw, 15, 8); fs(c, 'rgba(255,255,255,.8)', 3.5); const p = clamp(lvl.prog()); if (p > .01) { rr(c, 12, 74, (bw - 4) * p, 11, 6); fs(c, p > .8 ? C.coral : C.leaf); } 
  if (Voice.on) { const x = W - 43, y = 80, n = performance.now() / 1000; rr(c, x - 33, y - 14, 66, 28, 14); fs(c, Voice.db > Voice.thr ? C.coral : 'rgba(20,58,44,.85)', 3.5); if (n - Voice.heardAt < .6) txt(c, Voice.heard, x, y + 1, 20); else for (let i = 0; i < 5; i++) { const h = 4 + clamp((Voice.db - Voice.floor) / 30) * 18 * [.5, .8, 1, .8, .5][i]; rr(c, x - 21 + i * 9, y - h / 2, 6, h, 3); fs(c, '#fff'); } }
  if (G.combo > 2) { txt(c, G.combo, W - 44, 232, 44, C.sun, INK, 9); txt(c, '連擊', W - 44, 264, 17, '#fff', INK, 5); }
}
function menuScene(c, tt) {
  const { W, H } = G, plain = screen !== 'title'; backdrop(c, W, H, 'festival', H * .58); if (plain) { c.fillStyle = 'rgba(10,110,66,.35)'; c.fillRect(0, 0, W, H); return; }
  const y = H * .6, s = Math.min(1.75, W / 250); for (const k of [-1, 1]) { onion(c, W / 2 + k * (W > 700 ? 330 : W * .45), y + 40, 330, { lw: 6, w: 32, sway: Math.sin(tt * 2 + k) * .05 }); if (W > 700) onion(c, W / 2 + k * 450, y + 70, 260, { lw: 6, w: 26, sway: Math.sin(tt * 2.2 + k) * .05 }); }
  mascot(c, W / 2 - 92 * s * .78, y + 6, s * .72, { t: tt + .4, coat: '#2a9fd8', item: 'hoe', flip: -1 }); mascot(c, W / 2 + 92 * s * .78, y + 6, s * .72, { t: tt + .8, coat: '#7d5be0', item: 'dibber' }); mascot(c, W / 2, y + 34, s, { t: tt, mood: Math.floor(tt / 2) % 2 ? 'happy' : 'idle' });
}
let lastT = performance.now(), menuT = 0; const menuTune = Music(116, 0, 392, .22);
function frame(now) {
  requestAnimationFrame(frame); const dt = clamp((now - lastT) / 1000, 0, .1); lastT = now; G.t += dt; const c = ctx;
  const now1 = now / 1000, ev = Voice.on ? Voice.poll(now1) : null; if (screen === 'voice') teach(ev, dt, now1);
  if (mode === 'count') { const b = Math.ceil(count); count -= dt; if (Math.ceil(count) !== b && count > 0) Sound.sfx('tick'); if (count <= 0) { mode = 'play'; Sound.sfx('go'); } }
  if (mode === 'play') { if (!ending) { t += dt; lvl.music.run(t); if (Voice.on) { if (ev && (ev.k || lvl.any) && lvl.say) lvl.say(ev.k, ev.lag); if (lvl.hum) lvl.hum(Voice.humming(now1), Voice.loud, dt); } lvl.update(dt, t); if (lvl.done()) { ending = .001; if (lvl.up) lvl.up(0, 0); Sound.sfx('end'); } } else if ((ending += dt) > 1.3) { finish(); } }
  if (mode === 'menu' && !document.hidden) { menuT += dt; menuTune.run(menuT); }
  if (mode !== 'pause') FX.update(dt);
  c.setTransform(G.px, 0, 0, G.px, 0, 0);
  if (!lvl) { menuScene(c, G.calm ? .3 : G.t); return; }
  if (G.shake > 0) c.translate(Math.sin(now * .09) * G.shake * 26, 0);
  lvl.draw(c, t); FX.draw(c); hud(c);
  if (mode === 'count') { c.fillStyle = 'rgba(10,60,40,.35)'; c.fillRect(-20, 0, G.W + 40, G.H); txt(c, count > 1 ? '預備' : '開始！', G.W / 2, G.H * .46, 92 + (count % 1) * 26, C.sun, INK, 22); }
  if (ending) { const k = 1 + Math.max(0, .2 - ending) * 5; txt(c, '完成！', G.W / 2, G.H * .46, 100 * k, C.sun, INK, 24); }
}
show('title'); requestAnimationFrame(frame);
const words = LEVELS.map(l => JSON.stringify([l.name, l.verb, l.make.toString().match(/[\u4e00-\u9fff，！。、]/g).join('')])).join('') + JSON.stringify(TIERS) + '三星蔥的一生預備開始完成連擊分起風了讚不錯哎呀按鍵漏掉錯邊小蔥農0123456789' + save.name;
try { document.fonts.load(`900 30px "Chiron GoRound TC"`, words).catch(() => {}); } catch (e) {}
// 測試用唯讀入口
window.sansing = { get state() { return { screen, mode, idx, t }; }, get lvl() { return lvl; }, get view() { return view; } };
}
