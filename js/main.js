// 主程式：畫面切換、輸入、主迴圈、存檔
{
const $ = id => document.getElementById(id), stage = $('stage'), ctx = stage.getContext('2d'), KEY = 'sansing-v1';
const save = { name: '', best: Array(LEVELS.length).fill(null), muted: false, v: 3, music: 50, sfx: 100 }; let want = false;
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { save.name = String(s.name || '').slice(0, 10); save.muted = !!s.muted; for (const k of ['music', 'sfx']) if (Number.isFinite(s[k])) save[k] = clamp(Math.round(s[k]), 0, 100); if (Array.isArray(s.best)) save.best = save.best.map((_, i) => Number.isFinite(s.best[i]) ? clamp(Math.round(s.best[i]), 0, 100) : null); if (s.old) save.old = s.old; if (!(s.v >= 3)) { save.old = save.best; save.best = save.best.map(() => null); } /* 2027-01-01 難度調高、排行榜重新起跑，舊版分數只留底 */ } } catch (e) {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
const total = () => save.best.reduce((a, b) => a + (b || 0), 0), cleared = () => save.best.filter(b => b !== null).length, allDone = () => cleared() === LEVELS.length;
const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
G.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let screen = 'title', idx = 0, lvl = null, mode = 'menu', t = 0, count = 0, ending = 0, bookFrom = 'title', view = 1, ui = 1, pid = null;

// ── 小圖示 ──
function icon(cv, kind, col) {
  const c = cv.getContext('2d'), k = cv.width / 100; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 100, 100); ell(c, 50, 50, 46, 46, col); c.save(); c.beginPath(); c.arc(50, 50, 46, 0, TAU); c.clip(); c.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 12; i += 2) { c.beginPath(); c.moveTo(50, 50); c.arc(50, 50, 60, i * TAU / 12, (i + 1) * TAU / 12); c.fill(); }
  if (kind === 'hoe') { c.fillStyle = C.soilD; c.fillRect(0, 74, 100, 30); c.translate(40, 66); c.rotate(.25); c.scale(.72, .72); tool(c, 'hoe'); }
  if (kind === 'straw') { rr(c, 20, 34, 60, 42, 10); fs(c, C.straw, 5); for (let i = 0; i < 4; i++) line(c, [[26, 43 + i * 8], [74, 41 + i * 8]], C.strawD, 3); line(c, [[38, 35], [38, 75]], C.coral, 6); line(c, [[62, 35], [62, 75]], C.coral, 6); }
  if (kind === 'seed') { onion(c, 33, 84, 66, { lw: 3.5, w: 9 }); onion(c, 52, 88, 74, { lw: 3.5, w: 9 }); onion(c, 71, 84, 60, { lw: 3.5, w: 9, sick: true }); }
  if (kind === 'dibber') { c.fillStyle = C.soilD; c.fillRect(0, 70, 100, 34); c.translate(50, 56); tool(c, 'dibber'); }
  if (kind === 'drop') drop(c, 50, 58, 23, 'idle', 1);
  if (kind === 'bug') caterpillar(c, 49, 58, 1.15, 1);
  if (kind === 'fan') { line(c, [[50, 50], [50, 96]], INK, 11); line(c, [[50, 50], [50, 96]], '#fff', 5); ell(c, 50, 44, 29, 29, '#eafcff', 4.5); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4; ell(c, 50 + Math.cos(a) * 14, 44 + Math.sin(a) * 14, 12, 6.5, '#8be04e', 2.5, INK, a + .4); } ell(c, 50, 44, 6, 6, C.sun, 3); }
  if (kind === 'box') { for (const q of [-1, 0, 1]) onion(c, 50 + q * 14, 62, 50, { lw: 3.5, w: 10, roots: 0, white: .2, sway: q * .08 }); rr(c, 24, 46, 52, 38, 5); fs(c, '#e2ab6a', 4.5); for (const p of [[[24, 60], [76, 60]], [[50, 46], [50, 84]]]) { line(c, p, INK, 7); line(c, p, '#ffe08a', 3.5); } }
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
  if (s === 'title' || s === 'final') Voice.stop(); if (s === 'map') drawMap(); if (s === 'final') drawFinal(); if (s === 'board') drawBoard(); if (s === 'title') crowd();
}
// 遊玩人數：資料庫沒開放或連不上就不顯示
async function crowd() { try { const s = await Board.stats(); if (!s || !(s.players > 0)) return; $('crowd').textContent = `已有 ${s.players.toLocaleString()} 人下田，一起玩了 ${Math.max(s.plays || 0, s.players).toLocaleString()} 回`; $('crowd').hidden = false; } catch (e) {} }
const nextStage = () => { const n = save.best.findIndex(b => b === null); return n < 0 ? 0 : n; };
function drawMap() {
  const n = allDone() ? -1 : nextStage(); $('map-total').textContent = `${save.name || '小蔥農'}　目前 ${total()} / ${FULL} 分`;
  $('stages').replaceChildren(...LEVELS.map((l, i) => { const b = el('button', { disabled: save.best[i] === null && i !== n, className: i === n ? 'now' : '' }, pic(l), l.name, el('small', { textContent: save.best[i] !== null ? `${save.best[i]} 分` : i === n ? '挑戰這關' : '未解鎖' })); b.style.setProperty('--c', l.color); b.onclick = () => { Sound.sfx('click'); intro(i); }; return el('li', {}, b); }));
  $('map-voice').textContent = want ? '重新試麥克風' : '開麥克風玩';
  $('map-next').textContent = allDone() ? '領取農夫卡' : `前往第 ${n + 1} 關`;
}
function intro(i) {
  idx = i; const l = LEVELS[i]; show('intro'); icon($('intro-pic'), l.icon, l.color); $('intro-no').textContent = `第 ${i + 1} 關　${l.verb}`; $('intro-no').style.setProperty('--c', l.color); $('intro-name').textContent = l.name; $('intro-goal').textContent = l.goal; $('intro-how').replaceChildren(...((l.shake ? matchMedia('(pointer: coarse)').matches : want) ? l.say : l.how).map(s => el('li', { textContent: s })));
}
let busy = false; const GO = 'sansing-go';
async function play() {
  if (busy) return; busy = true;
  try { if (LEVELS[idx].shake) { Voice.stop(); Sound.init(); await Shake.ask(() => { try { localStorage.setItem(GO, Date.now()); } catch (e) {} }); try { localStorage.removeItem(GO); } catch (e) {} } else if (!(await ensureMic())) return; } finally { busy = false; }
  Sound.init(); lvl = LEVELS[idx].make(); t = 0; count = 2; ending = 0; G.combo = G.maxCombo = 0; G.pops = []; G.bits = []; G.keys = {}; G.moodT = 0; G.act = null; pid = null; mode = 'count'; show('play'); Sound.sfx('tick'); Board.visit();
}
Shake.cb = s => { if (live() && lvl.shake) lvl.shake(s); };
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

// ── 排行榜 ──
let asked = 0;
async function drawBoard(note = '', sent = '') {
  const my = ++asked, say = s => { $('board-note').textContent = s; }, list = $('ranks'); say(note || '讀取中…');
  try {
    const api = await Board.open(); if (my !== asked) return; if (!api) { list.replaceChildren(); say(window.claude && window.claude.use ? '這裡連不到排行榜。請用瀏覽器開啟並登入 Claude 再試。' : '排行榜還沒接上資料庫，很快就會開張。'); return; }
    const rows = Board.sort(await Board.limit(api.list())), name = sent || save.name, own = rows.filter(r => r.me).sort((a, b) => (b.name === name) - (a.name === name))[0];
    let my1 = null; try { my1 = api.mine ? await Board.limit(api.mine(name)) : own ? { name: own.name, total: own.total, rank: rows.filter(r => r.total > own.total).length + 1 } : null; } catch (e) {} if (my !== asked) return;
    const row = (r, rank) => el('li', { className: (r.me ? 'me ' : '') + (rank < 4 ? 'top' + rank : '') }, el('b', { textContent: rank }), el('span', { textContent: r.name }), el('small', { textContent: tierOf(r.total).name }), el('strong', { textContent: r.total })), top = rows.slice(0, Board.TOP); let rank = 0, prev = -1;
    list.replaceChildren(...top.map((r, i) => { if (r.total !== prev) { rank = i + 1; prev = r.total; } return row(r, rank); }));
    if (my1 && !top.some(r => r.me && r.name === my1.name)) list.append(el('li', { className: 'gap', textContent: '你的名次' }), row({ ...my1, me: true }, my1.rank));
    if (sent) note = my1 ? `${my1.name}，你是第 ${my1.rank} 名！` : '成績送出了！';
    say(note || (rows.length ? rows.length >= Board.TOP ? `前 ${Board.TOP} 名蔥農` : `共 ${rows.length} 位蔥農上榜` : '還沒有人上榜，快來當第一名！'));
  } catch (e) { if (my === asked) say('排行榜讀取失敗，請稍後再試一次。'); }
}
$('post').onclick = async () => {
  const b = $('post'), note = $('post-note'), name = (save.name || '').trim(); if (!allDone()) return; if (!name) { note.textContent = '先在下面填好姓名，再送出。'; $('name2').focus(); return; }
  b.disabled = true; note.textContent = '送出中…';
  try { const api = await Board.open(); if (!api) { note.textContent = window.claude && window.claude.use ? '這裡連不到排行榜。請用瀏覽器開啟並登入 Claude 再試。' : '排行榜還沒接上資料庫，很快就會開張。'; return; } await Board.limit(api.add(name, total())); note.textContent = ''; bookFrom = 'final'; show('board'); drawBoard('', name); }
  catch (e) { note.textContent = e && e.code === 'invalid_argument' ? '這個帳號只能看排行榜，不能上榜。' : '沒有送出成功，請再按一次。'; } finally { b.disabled = false; }
};

// ── 麥克風與發音練習 ──
async function openMic() {
  $('mic-err').hidden = true;
  try { await Voice.start(); want = true; return true; } catch (e) {
    want = false; const n = e && e.name; $('mic-err').textContent = n === 'NotFoundError' ? '找不到麥克風，可以先用按的玩。' : n === 'NotAllowedError' || n === 'SecurityError' ? '麥克風沒有開啟。如果剛按了允許，請再按一次。在 App 裡面打不開時，請改用 Chrome 瀏覽器開啟這個遊戲。' : '這個瀏覽器不能用麥克風，請改用 Chrome，或先用按的玩。';
    show('title'); $('mic-err').hidden = false; return false;
  }
}
const ensureMic = async () => !want || (await openMic());
let tr = null; const say = (w, p) => { $('v-word').textContent = w; $('v-tip').textContent = p; };
const goBtn = (text, tap) => { $('v-go').hidden = false; $('v-go').textContent = text; $('v-go').dataset.tap = tap ? 1 : ''; $('v-skip').hidden = !!tap; };
// 先安靜聽一下現場（含遊戲音樂）有多吵，再請玩家喊一聲，就能開始
function train() {
  show('voice'); tr = { ready: false, a: 0, wait: 0, tries: 0, q: [], beeps: ['good', 'pop'], k: [] }; Voice.speak = null; Voice.K = null; Voice.floor = -45; Voice.hist = []; Voice.blank = 0; Voice.evAt = Voice.last;
  goBtn('跳過測試，直接開始'); $('v-code').textContent = ''; say('噓～', '先安靜一下，遊戲會自己叮咚幾聲來校正');
}
function teach(ev, dt) {
  const m = $('v-meter'), pct = d => clamp((d - Voice.floor + 8) / 45) * 100 + '%'; m.style.setProperty('--v', pct(Voice.db)); m.style.setProperty('--t', pct(Voice.thr)); if (!tr || Voice.starting) return;
  // 訊號全空：換下一種開法；三種都不行就說清楚，讓玩家改用按的
  if (Voice.blank > 1.2 && !tr.dead) {
    if (tr.tries < Voice.MODES.length - 1) { tr.tries++; tr.a = 0; tr.ready = false; tr.q = []; tr.beeps = ['good', 'pop']; tr.k = []; Voice.K = null; say('接麥克風中…', `手機沒有送聲音進來，換個方式再試（${tr.tries}/${Voice.MODES.length - 1}）`); Voice.start((Voice.mode + 1) % Voice.MODES.length).catch(() => { if (tr) tr.tries = 9; }); return; }
    tr.dead = true; say('收不到聲音', '麥克風開了，但手機沒有送出聲音。請關掉通話、錄音等正在用麥克風的 App，檢查手機的麥克風權限，再按「重新聽一次」。'); $('v-code').textContent = `檢查碼 ${Voice.why}`; goBtn('先用按的玩', true); return;
  }
  if (tr.dead) { if (Voice.live && Voice.db > -70) train(); return; }
  tr.a += dt;
  if (!tr.ready) {
    if (tr.a > .4 && tr.a < 1.4) tr.q.push(Voice.db);
    if (tr.a > 1.4) { if (Voice.ref > -50) tr.k.push(Voice.top - Voice.ref); if (tr.beeps.length && tr.a > 1.45 + (2 - tr.beeps.length) * .8) Sound.sfx(tr.beeps.shift()); }
    if (tr.a > 2.9) { tr.q.sort((a, b) => a - b); Voice.floor = clamp(tr.q[Math.floor(tr.q.length * .92)] ?? -55, -75, -20); tr.k.sort((a, b) => a - b); Voice.K = tr.k.length > 10 ? Math.min(6, tr.k[Math.floor(tr.k.length * .85)]) : null; tr.ready = true; Voice.active = Voice.fresh = false; Voice.evAt = Voice.last; say('「拔！」', '現在喊一聲試試看，什麼字都可以'); }
    return;
  }
  // 過關條件放很寬：有偵測到出聲，或音量條明顯比安靜時高，都算聽到
  if (!tr.heard && (ev || Voice.db > Math.max(Voice.floor + 10, Voice.leak + 2))) { tr.heard = true; tr.wait = 0; Voice.speak ??= Voice.db; say('聽到了！', '麥克風沒問題，馬上下田'); goBtn('下田去！'); Sound.sfx('ok'); return; }
  if (tr.heard) { if ((tr.wait += dt) > 1.8) { tr = null; begin(); } return; }
  if ((tr.wait += dt) > 4) { tr.wait = 0; if (Voice.K !== null) Voice.K -= 5; say('再喊一聲看看', '我把靈敏度調高了，靠近手機下方喊喊看。也可以直接開始，按畫面一樣能玩'); }
}

// ── 按鈕 ──
$('facts').append(...LEVELS.map(l => el('li', {}, pic(l), el('div', {}, el('h3', { textContent: l.verb }), el('p', { textContent: l.fact })))));
const para = a => a.map(s => /[！？。]$/.test(s) ? s : s + '。').join('');
$('manual').append(...LEVELS.map((l, i) => el('li', {}, pic(l), el('div', {}, el('h4', { textContent: `第 ${i + 1} 關　${l.name}` }), el('p', { textContent: l.goal }), el('p', {}, el('b', { textContent: l.shake ? '搖手機：' : '用麥克風：' }), para(l.say)), el('p', {}, el('b', { textContent: '用按的：' }), para(l.how))))));
$('manual-tiers').append(...TIERS.map(x => el('li', {}, el('span', { textContent: `${x.rank}　${x.name}` }), el('span', { textContent: `${x.min} 分起` }))));
$('name').value = save.name; $('name').oninput = e => { save.name = e.target.value.trim().slice(0, 10); store(); };
const begin = () => { Sound.init(); Sound.sfx('go'); cleared() ? show('map') : intro(0); };
$('start').onsubmit = async e => { e.preventDefault(); document.activeElement.blur(); if (!(await openMic())) return; train(); };
$('tap-only').onclick = $('v-skip').onclick = () => { want = false; Voice.stop(); begin(); };
$('v-redo').onclick = async () => { Voice.stop(); if (await openMic()) train(); }; $('v-go').onclick = () => { tr = null; if ($('v-go').dataset.tap) { want = false; Voice.stop(); } begin(); };
$('map-voice').onclick = async () => { if (await openMic()) train('map'); };
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (!g) return; Sound.init(); Sound.sfx('click'); if (['book', 'board', 'help'].includes(g.dataset.go)) bookFrom = screen; if (g.dataset.go === 'title') $('name').value = save.name; show(g.dataset.go); });
$('book-back').onclick = $('board-back').onclick = $('help-back').onclick = () => show(bookFrom); $('map-next').onclick = () => { Sound.init(); onward(); }; $('intro-go').onclick = play; $('res-next').onclick = onward; $('res-again').onclick = play; $('retry').onclick = play; $('quit').onclick = () => show('map'); $('pause').onclick = pause;
$('resume').onclick = async () => { if (!LEVELS[idx].shake && !(await ensureMic())) return; Sound.init(); mode = G.was; show('play'); };
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`; $('pause').innerHTML = svg('<path d="M8 5v14M16 5v14"/>');
const muteUI = () => { $('mute').innerHTML = svg('<path d="M4 9v6h4l5 4V5L8 9z"/>' + (save.muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14"/>')); $('mute').setAttribute('aria-label', save.muted ? '開啟聲音' : '關閉聲音'); };
$('mute').onclick = () => { save.muted = !save.muted; Sound.setMuted(save.muted); Sound.init(); store(); muteUI(); }; Sound.setMuted(save.muted); muteUI();

// ── 音量 ──
const vols = [...document.querySelectorAll('.vol input')], setVol = () => { Sound.vol.music = save.music / 100; Sound.vol.sfx = save.sfx / 100; Sound.level(); for (const e of vols) { e.value = save[e.dataset.vol]; e.nextElementSibling.textContent = save[e.dataset.vol] + '%'; } };
for (const e of vols) { e.oninput = () => { save[e.dataset.vol] = +e.value; setVol(); }; e.onchange = () => { store(); Sound.init(); if (e.dataset.vol === 'sfx') Sound.sfx('good'); }; } setVol();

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
// 手機瀏覽器有時會用電腦版寬度（約 980px）縮小顯示，而且右邊會被切掉一點。
// 看到「很寬又非常瘦長」的畫面就把按鈕和文字放大，並讓出右側
function resize() { const full = innerWidth, h = innerHeight, squeezed = full > 600 && h / full > 1.6, w = squeezed ? Math.floor(full * .935) : full, k = ui = squeezed ? w / 390 : 1, d = Math.min(devicePixelRatio || 1, 2); view = Math.min(h / 800, w / 368); G.W = w / view; G.H = h / view; const rs = document.documentElement; rs.style.setProperty('--k', k); rs.style.setProperty('--vw', w / k / 100 + 'px'); rs.style.setProperty('--vh', h / k / 100 + 'px'); rs.style.setProperty('--cut', (full - w) / k + 'px'); rs.classList.toggle('roomy', w / k >= 860); rs.classList.toggle('low', h <= 520 && w > h); stage.style.width = w + 'px'; stage.width = Math.round(w * d); stage.height = Math.round(h * d); G.px = view * d; }
addEventListener('resize', resize); resize();
function hud(c) {
  const W = G.W, right = W - 122 * ui / view - 6; rr(c, 10, 12, Math.max(150, right - 12), 52, 26); fs(c, 'rgba(20,58,44,.9)'); txt(c, LEVELS[idx].name, 30, 38, W < 480 ? 18 : 23, '#fff', INK, 0, 'left'); txt(c, `${Math.round(clamp(lvl.pts(), 0, 100))} 分`, right - 14, 38, 24, C.sun, INK, 0, 'right');
  const bw = W - (Voice.on ? 98 : 20); rr(c, 10, 72, bw, 15, 8); fs(c, 'rgba(255,255,255,.8)', 3.5); const p = clamp(lvl.prog()); if (p > .01) { rr(c, 12, 74, (bw - 4) * p, 11, 6); fs(c, p > .8 ? C.coral : C.leaf); } 
  if (Voice.on) { const x = W - 43, y = 80, n = performance.now() / 1000; rr(c, x - 33, y - 14, 66, 28, 14); fs(c, Voice.db > Voice.thr ? C.coral : 'rgba(20,58,44,.85)', 3.5); if (n - Voice.heardAt < .3) txt(c, '有！', x, y + 1, 18); else for (let i = 0; i < 5; i++) { const h = 4 + clamp((Voice.db - Voice.floor) / 30) * 18 * [.5, .8, 1, .8, .5][i]; rr(c, x - 21 + i * 9, y - h / 2, 6, h, 3); fs(c, '#fff'); } }
  if (G.combo > 2) { txt(c, G.combo, W - 44, 232, 44, C.sun, INK, 9); txt(c, '連擊', W - 44, 264, 17, '#fff', INK, 5); }
}
function menuScene(c, tt) {
  const { W, H } = G, plain = screen !== 'title'; backdrop(c, W, H, 'festival', H * .58); if (plain) { c.fillStyle = 'rgba(10,110,66,.35)'; c.fillRect(0, 0, W, H); return; }
  const y = H * .6, s = Math.min(1.75, W / 250); for (const k of [-1, 1]) { onion(c, W / 2 + k * (W > 700 ? 330 : W * .45), y + 40, 330, { lw: 6, w: 32, sway: Math.sin(tt * 2 + k) * .05 }); if (W > 700) onion(c, W / 2 + k * 450, y + 70, 260, { lw: 6, w: 26, sway: Math.sin(tt * 2.2 + k) * .05 }); }
  mascot(c, W / 2 - 92 * s * .78, y + 6, s * .72, { t: tt + .4, coat: '#2a9fd8', item: 'hoe', flip: -1 }); mascot(c, W / 2 + 92 * s * .78, y + 6, s * .72, { t: tt + .8, coat: '#7d5be0', item: 'dibber' }); mascot(c, W / 2, y + 34, s, { t: tt, mood: Math.floor(tt / 2) % 2 ? 'happy' : 'idle' });
}
let lastT = performance.now(), menuT = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = clamp((now - lastT) / 1000, 0, .1); lastT = now; G.t += dt; const c = ctx;
  Voice.freeze = !!(lvl && lvl.blow); const now1 = now / 1000, ev = Voice.on ? Voice.poll(now1) : null; if (screen === 'voice') teach(ev, dt);
  if (mode === 'count') { const b = Math.ceil(count); count -= dt; if (Math.ceil(count) !== b && count > 0) Sound.sfx('tick'); if (count <= 0) { mode = 'play'; Sound.sfx('go'); Voice.mask = now1 + .45; } }
  if (mode === 'play') { if (!ending) { t += dt; if (!(Voice.on && lvl.blow)) lvl.music.run(t); if (Voice.on) { if (ev && lvl.say) lvl.say(ev.lag); if (lvl.hum) lvl.hum(lvl.blow ? Voice.blowing(now1) : Voice.humming(now1), Voice.loud, dt); } lvl.update(dt, t); if (lvl.done()) { ending = .001; if (lvl.up) lvl.up(0, 0); Sound.sfx('end'); } } else if ((ending += dt) > 1.3) { finish(); } }
  if (mode === 'menu' && !document.hidden) { menuT += dt; Song.run(menuT); }
  Song.tick(); if (mode !== 'pause') FX.update(dt);
  c.setTransform(G.px, 0, 0, G.px, 0, 0);
  if (!lvl) { menuScene(c, G.calm ? .3 : G.t); return; }
  if (G.shake > 0) c.translate(Math.sin(now * .09) * G.shake * 26, 0);
  lvl.draw(c, t); FX.draw(c); hud(c);
  if (mode === 'count') { c.fillStyle = 'rgba(10,60,40,.35)'; c.fillRect(-20, 0, G.W + 40, G.H); txt(c, count > 1 ? '預備' : '開始！', G.W / 2, G.H * .46, 92 + (count % 1) * 26, C.sun, INK, 22); }
  if (ending) { const k = 1 + Math.max(0, .2 - ending) * 5; txt(c, '完成！', G.W / 2, G.H * .46, 100 * k, C.sun, INK, 24); }
}
show('title'); requestAnimationFrame(frame);
// 允許動作感應後頁面會重新載入，直接回到裝箱關
try { const g = Number(localStorage.getItem(GO)); localStorage.removeItem(GO); if (Date.now() - g < 180000 && save.best[8] !== null) intro(9); } catch (e) {}
const words = LEVELS.map(l => JSON.stringify([l.name, l.verb, l.make.toString().match(/[\u4e00-\u9fff，！。、]/g).join('')])).join('') + JSON.stringify(TIERS) + '三星蔥的一生預備開始完成連擊分起風了讚不錯哎呀按鍵漏掉錯邊小蔥農0123456789' + save.name;
try { document.fonts.load(`900 30px "Chiron GoRound TC"`, words).catch(() => {}); } catch (e) {}
// 測試用唯讀入口
window.sansing = { get state() { return { screen, mode, idx, t }; }, get lvl() { return lvl; }, get view() { return view; } };
}
