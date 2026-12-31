// 麥克風出聲偵測：只看「有沒有出聲」和「什麼時候」，不分辨字音。
// 全部在玩家的裝置上計算，不錄音、不上傳
const Voice = {
  on: false, stream: null, an: null, src: null, db: -90, floor: -58, speak: null, active: false, onset: 0, peak: -90, fresh: false, held: 0, hist: [], recent: [], tick: 0, evAt: 0, lastLoud: -9, K: null, ref: -120, outs: [], mask: 0, freeze: false, airAt: -9, heardAt: -9, last: 0,
  LAT: .05, // 手機收音的大約延遲，判定時會扣回來
  // 門檻只看「比現場安靜時大聲多少」，不看絕對音量，所以各種手機的收音大小都適用。
  // 遊戲知道自己正在放多大聲（ref），K 是它漏進麥克風後差多少 dB，兩者相加就是喇叭漏音，
  // 門檻要比漏音高；太久沒聽到人聲就自動放寬
  get leak() { return this.K === null ? -90 : this.K + this.ref; },
  get thr() {
    const v = this.speak ?? this.floor + 24, ease = clamp((this.last - this.evAt - 4) * 1.5, 0, 6), t = this.floor + Math.max(8, clamp((v - this.floor) * .38, 8, 15) - ease);
    return Math.max(t, this.leak + 5 - clamp(this.last - this.evAt - 8, 0, 6)); // 8 秒都沒聽到人聲才慢慢放寬，避免卡住
  },
  get loud() { return clamp((this.db - this.thr) / 16); },
  get live() { return !!(this.stream && this.stream.getAudioTracks().some(t => t.readyState === 'live')); },
  // 有些手機開了麥克風卻只送出全空的訊號，所以準備三種開法輪流試
  MODES: [{ echoCancellation: true, noiseSuppression: false, autoGainControl: false }, { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, true],
  mode: 0, ctx: null, blank: 0, starting: null,
  start(mode = this.mode) {
    Sound.init(); if (this.live && mode === this.mode && this.an) { this.on = true; if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); Sound.level(); return Promise.resolve(true); }
    return this.starting ||= this.open(mode).finally(() => { this.starting = null; });
  },
  async open(mode) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
    this.stop(); const s = await navigator.mediaDevices.getUserMedia({ audio: this.MODES[mode] });
    // 收音用自己的 AudioContext，取得麥克風之後才建立，避免沿用被系統暫停的那一個
    this.stream = s; this.mode = mode; const c = this.ctx = new AC(); if (c.state !== 'running') c.resume().catch(() => {});
    this.src = c.createMediaStreamSource(s); const hp = c.createBiquadFilter(), mute = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 130; mute.gain.value = 0;
    this.an = c.createAnalyser(); this.an.fftSize = 1024; this.src.connect(hp); hp.connect(this.an); this.an.connect(mute); mute.connect(c.destination);
    this.td = new Float32Array(1024); this.active = this.fresh = false; this.blank = 0; this.hist = []; this.recent = []; this.evAt = this.last; this.on = true; Sound.level(); if (Sound.ctx && Sound.ctx.state !== 'running') Sound.ctx.resume().catch(() => {}); return true;
  },
  stop() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); if (this.src) this.src.disconnect(); if (this.ctx) this.ctx.close().catch(() => {}); this.stream = this.src = this.an = this.ctx = null; this.on = false; this.active = false; this.db = -90; Sound.level(); },
  get why() { const t = this.stream && this.stream.getAudioTracks()[0]; return `${this.mode + 1}-${this.ctx ? this.ctx.state : 'none'}-${t ? t.readyState + (t.muted ? '-muted' : '') : 'notrack'}`; },
  // 每一格呼叫一次。玩家開口時回傳 { lag }，lag 是距離真正出聲的秒數
  poll(now) {
    const dt = clamp(now - this.last, 0, .1); this.last = now; if (!this.live || !this.an) { this.blank += dt; return null; }
    this.an.getFloatTimeDomainData(this.td); let s = 0; for (let i = 512; i < 1024; i++) { const x = this.td[i]; if (x === x) s += x * x; } // 略過壞掉的取樣，否則門檻會永遠失效
    this.db = 10 * Math.log10(s / 512 + 1e-9); this.blank = s < 1e-9 ? this.blank + dt : 0; if (this.blank > .4 && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    // 底噪＝最近 2.5 秒裡偏安靜的音量；出聲中先不更新，一直響超過 5 秒才當成環境變吵
    if (!this.freeze && (!this.active || (this.held += dt) > 5)) { this.hist.push(this.db); if (this.hist.length > 150) this.hist.shift(); if (!(this.tick++ % 6) && this.hist.length > 20) { const h = [...this.hist].sort((a, b) => a - b); this.floor += (clamp(h[Math.floor(h.length * .4)], -86, -18) - this.floor) * .5; } }
    if (!Number.isFinite(this.floor)) this.floor = -60; if (!Number.isFinite(this.speak ?? 0)) this.speak = null; if (!Number.isFinite(this.K ?? 0)) this.K = null;
    this.outs.push([now, Sound.out(), this.db]); while (this.outs[0][0] < now - .35) this.outs.shift(); this.ref = Math.max(...this.outs.map(o => o[1])); this.top = Math.max(...this.outs.map(o => o[2]));
    const thr = this.thr, off = Math.max(this.floor + 5, thr - 5); if (this.db > off) this.lastLoud = now; if (this.db > this.floor + 7) this.airAt = now;
    // 比剛才 0.2 秒內的最低點明顯變大聲，就算一次新的出聲，連喊也分得開
    this.recent.push([now, this.db]); while (this.recent[0][0] < now - .2) this.recent.shift(); const low = Math.min(...this.recent.map(r => r[1]));
    if (this.db > thr && now > this.mask && (!this.active || (this.db > low + 8 && now - this.onset > .3))) { this.active = this.fresh = true; this.held = 0; this.onset = now; this.peak = this.db; }
    else if (this.active && now - this.lastLoud > .07) this.active = false;
    this.peak = Math.max(this.peak, this.db);
    if (this.fresh && now - this.onset >= .025) { this.fresh = false; this.heardAt = this.evAt = now; this.speak = this.speak === null ? this.peak : lerp(this.speak, this.peak, .3); return { lag: now - this.onset + this.LAT }; }
    return null;
  },
  // 吹氣比喊叫小聲，門檻放低；吹的時候底噪先固定，才不會越吹越聽不到
  blowing(now) { return this.live && now - this.airAt < .15; },
  humming(now) { return this.live && this.active && now - this.lastLoud < .07; },
};
