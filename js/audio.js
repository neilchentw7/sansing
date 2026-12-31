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
  get song() { return this.vol.music * (this.hush ? .35 : 1); },
  level() { if (!this.master) return; this.master.gain.value = this.muted ? 0 : 1; this.fx.gain.value = this.vol.sfx * (this.hush ? .5 : 1); this.bgm.gain.cancelScheduledValues(0); this.bgm.gain.value = this.song; },
  // 音效響起的瞬間把音樂壓低，讓反應聲更突出
  duck(d = .16) { if (!this.ok) return; const g = this.bgm.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(this.song * .45, t, .008); g.setTargetAtTime(this.song, t + d, .06); },
  // 遊戲此刻輸出的音量（dB），給麥克風判斷用
  out() { if (!this.ok) return -120; this.tap.getFloatTimeDomainData(this.td); let s = 0; for (const x of this.td) s += x * x; return 10 * Math.log10(s / 1024 + 1e-12); },
  get ok() { return this.ctx && this.ctx.state === 'running'; },
  tone(type, f0, f1, when, dur, vol) {
    if (!this.ok) return;
    const c = this.ctx, t = Math.max(when || 0, c.currentTime), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .7);
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + dur + .02);
  },
  hiss(when, dur, vol, freq, type = 'bandpass') {
    if (!this.ok) return;
    const c = this.ctx, t = Math.max(when || 0, c.currentTime), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.fx); s.start(t); s.stop(t + dur);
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

// 背景音樂：跟著遊戲時間播放，暫停時停下，落差太大就重新對齊
const BEATS = [0.168,0.644,1.120,1.595,2.070,2.545,3.020,3.495,3.970,4.446,4.920,5.395,5.869,6.343,6.818,7.292,7.766,8.239,8.712,9.185,9.656,10.128,10.601,11.072,11.544,12.014,12.484,12.954,13.423,13.892,14.362,14.831,15.301,15.770,16.238,16.706,17.174,17.642,18.108,18.574,19.041,19.508,19.975,20.442,20.910,21.377,21.845,22.312,22.780,23.247,23.715,24.185,24.653,25.122,25.590,26.057,26.524,26.992,27.459,27.926,28.393,28.859,29.326,29.794,30.263,30.730,31.198,31.667,32.135,32.603,33.070,33.537,34.005,34.472,34.940,35.405,35.871,36.338,36.805,37.270,37.736,38.203,38.670,39.137,39.603,40.070,40.537,41.004,41.472,41.938,42.405,42.870,43.335,43.801,44.267,44.732,45.198,45.664,46.130,46.595,47.062,47.527,47.992,48.457,48.923,49.388,49.853,50.319,50.783,51.249,51.713,52.178,52.642,53.106,53.571,54.036,54.501,54.966,55.429,55.893,56.358,56.821,57.285,57.750,58.215,58.680,59.144,59.609]; // 歌曲每一拍的秒數（第 0 拍是小節開頭）
const beatAt = i => { const n = BEATS.length - 1, k = Math.min(n - 1, Math.floor(i)); return BEATS[k] + (BEATS[k + 1] - BEATS[k]) * (i - k); };
const Song = {
  raw: null, buf: null, src: null, gain: null, t0: 0, fed: false, A: BEATS[0], B: BEATS[124], // 循環範圍剛好 31 小節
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
