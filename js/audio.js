// 音效用 WebAudio 即時合成；背景音樂是 js/song.js 裡的「三聲長」
const Sound = {
  ctx: null, rang: -9, muted: false, master: null, fx: null, bgm: null, noise: null,
  vol: { music: .5, sfx: 1 }, // 玩家可調，預設音樂 50%、音效 100%
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.fx = this.ctx.createGain(); this.bgm = this.ctx.createGain(); this.fx.connect(this.master); this.bgm.connect(this.master); this.tap = this.ctx.createAnalyser(); this.tap.fftSize = 1024; this.td = new Float32Array(1024); this.speech(this.ctx, this.master).connect(this.tap);
      this.level();
      const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -5; comp.knee.value = 4; comp.ratio.value = 14; comp.attack.value = .002; comp.release.value = .12; // 只防爆音，不改變兩者比例
      this.master.connect(comp); comp.connect(this.ctx.destination);
      const b = this.ctx.createBuffer(1, this.ctx.sampleRate * .5, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      this.ctx.resume().catch(() => {}); Song.decode();
    } catch (e) { this.ctx = null; }
  },
  // 只留人聲和吹氣的主要頻段（130 到 1800Hz）
  speech(c, from) { return [['highpass', 130], ['lowpass', 1800], ['lowpass', 1800]].reduce((n, [type, f]) => { const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; n.connect(q); return q; }, from); },
  setMuted(m) { this.muted = m; this.level(); },
  // 開麥克風時兩者一起轉小，避免喇叭聲被當成玩家的聲音，比例仍是音效比較大聲
  get hush() { return typeof Voice !== 'undefined' && Voice.on; },
  get song() { return this.vol.music * (this.hush ? .6 : 1); },
  level() { if (!this.master) return; this.master.gain.value = this.muted ? 0 : 1; this.fx.gain.value = this.vol.sfx * (this.hush ? .5 : 1); this.bgm.gain.cancelScheduledValues(0); this.bgm.gain.value = this.song; },
  // 音效響起的瞬間把音樂壓低，讓反應聲更突出
  duck(d = .16) { if (!this.ok) return; const g = this.bgm.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(this.song * .45, t, .008); g.setTargetAtTime(this.song, t + d, .06); },
  // 遊戲此刻輸出的音量（dB），給麥克風判斷用
  out() { if (!this.ok) return -120; this.tap.getFloatTimeDomainData(this.td); let s = 0; for (const x of this.td) s += x * x; return 10 * Math.log10(s / 1024 + 1e-12); },
  get ok() { return this.ctx && this.ctx.state === 'running'; },
  tone(type, f0, f1, when, dur, vol, to = this.fx) {
    if (!this.ok) return;
    const c = this.ctx, t = Math.max(when || 0, c.currentTime), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .7);
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + .02);
  },
  hiss(when, dur, vol, freq, type = 'bandpass', to = this.fx) {
    if (!this.ok) return;
    const c = this.ctx, t = Math.max(when || 0, c.currentTime), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(to); s.start(t); s.stop(t + dur);
  },
  don(w, v = .8) { this.duck(); this.tone('sine', 170, 62, w, .28, v); this.hiss(w, .04, v * .35, 500); },
  ka(w, v = .5) { this.duck(); this.tone('square', 900, 620, w, .05, v * .7); this.hiss(w, .05, v * 1.7, 2600); },
  pluck(f, w, v = .14) { this.tone('triangle', f, f, w, .32, v); this.tone('sawtooth', f * 2, f * 2, w, .09, v * .25); },
  // 擊中目標的三角鐵聲：金屬泛音都在 2.6kHz 以上，清脆好認，也避開麥克風聽人聲的範圍
  ting(good) {
    const c = this.ctx, t = c.currentTime; if (t - this.rang < .06) return; this.rang = t; this.duck(.22);
    const f = good ? 3136 : 2637, v = (good ? .5 : .36) * (this.hush ? 2 : 1); // 開麥克風時其他音效會調小，三角鐵補回來
    [[1, 1, .75], [1.003, .5, .9], [1.52, .55, .5], [2.27, .4, .32], [3.05, .25, .18]].forEach(([k, a, d]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + d + .02); });
    this.hiss(t, .025, v * .8, 8000, 'highpass');
  },
  sfx(n) {
    if (!this.ok) return; if (n === 'good' || n === 'ok') return this.ting(n === 'good');
    if (Voice.on) Voice.mask = Math.max(Voice.mask, performance.now() / 1000 + .25); // 自己的音效剛響時先不聽
    this.duck();
    const t = this.ctx.currentTime, p = (a, gap = .07, v = .42) => a.forEach((f, i) => this.pluck(f, t + i * gap, v));
    ({
      bad: () => this.tone('sawtooth', 200, 90, t, .22, .5),
      click: () => this.ka(t, .4), tick: () => this.ka(t, .6), go: () => { this.don(t, .9); p([523, 784, 1047]); },
      swish: () => this.hiss(t, .09, .7, 3800), pop: () => this.tone('sine', 300, 900, t, .13, .5),
      snip: () => { this.ka(t, .5); this.ka(t + .07, .5); }, wind: () => this.hiss(t, .5, .3, 900),
      snap: () => { this.hiss(t, .08, 1, 1800); this.tone('sawtooth', 320, 80, t, .25, .45); },
      end: () => { this.don(t, .9); this.don(t + .16, .9); this.don(t + .32, 1); p([523, 659, 784, 1047], .1); },
      card: () => { p([523, 659, 784, 1047, 1319, 1568], .09, .4); this.don(t + .55, 1); },
    }[n] || (() => {}))();
  },
};

// 主題曲：只在選單和地圖播放，進關卡就淡出
const Song = {
  raw: null, buf: null, src: null, gain: null, t0: 0, fed: false, A: 0.168, B: 58.215, // 循環範圍剛好 31 小節
  load(b64) { this.raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer; this.decode(); },
  decode() { if (!this.raw || !Sound.ctx || this.buf) return; const r = this.raw; this.raw = null; Sound.ctx.decodeAudioData(r).then(b => { this.buf = b; }, () => {}); },
  stop() { if (!this.src) return; const t = Sound.ctx.currentTime; this.gain.gain.setTargetAtTime(0, t, .05); try { this.src.stop(t + .3); } catch (e) {} this.src = null; },
  run(t) {
    this.fed = true; if (!Sound.ok || !this.buf) return; const c = Sound.ctx, want = t + Math.min(.15, c.outputLatency || 0);
    if (this.src && Math.abs(c.currentTime - this.t0 - want) < .06) return;
    this.stop(); const s = this.src = c.createBufferSource(), g = this.gain = c.createGain(); s.buffer = this.buf; s.loop = true; s.loopStart = this.A; s.loopEnd = this.B; g.gain.setValueAtTime(0, c.currentTime); g.gain.setTargetAtTime(1, c.currentTime, .015); s.connect(g); g.connect(Sound.bgm);
    this.t0 = c.currentTime - want; s.start(0, want < this.B ? want : this.A + (want - this.A) % (this.B - this.A));
  },
  tick() { if (!this.fed) this.stop(); this.fed = false; }, // 這一格沒有人要音樂就淡出
};

// 關卡裡的背景音樂：很淡的五聲音階小調，只幫忙打拍子，不搶操作音效
const TUNES = [
  '0.2.3.2.4.3.2...3.4.5.4.3.2.0...', '4.4.5.4.3...2.3.4.3.2.0.1.2.....', '0.0.3.4.5...4.3.2.3.4.2.0.......', '5.4.3.4.5.6.5...4.3.2.3.2.1.0...',
];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
function Music(bpm, tune = 0, root = 392) {
  let next = 0; const len = 30 / bpm, mel = TUNES[tune % 4], mel2 = TUNES[(tune + 1) % 4], to = () => Sound.bgm;
  return {
    bpm,
    run(t) {
      if (!Sound.ok) { next = Math.max(next, Math.ceil(t / len)); return; }
      const lat = Math.min(.12, Sound.ctx.outputLatency || 0);
      while (next * len < t + .22) {
        const i = next++, at = i * len; if (at < t - .03) continue;
        const w = Sound.ctx.currentTime + Math.max(0, at - t - lat), ch = ((i >> 5) % 2 ? mel2 : mel)[i % 32];
        if (ch !== '.') Sound.tone('triangle', root * 2 ** (PENTA[+ch] / 12), root * 2 ** (PENTA[+ch] / 12), w, .3, .08, to());
        if (i % 2 === 0) { const f = root / 2 * 2 ** ([0, 0, 7, 5][(i >> 3) % 4] / 12); Sound.tone('sine', f, f, w, .16, i % 8 ? .07 : .11, to()); } // 每拍一聲輕輕的低音
        else Sound.hiss(w, .03, .045, 7000, 'bandpass', to());
      }
    },
  };
}
