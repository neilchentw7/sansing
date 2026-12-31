// 麥克風出聲偵測：只看「有沒有出聲」和「什麼時候」，不分辨字音。
// 全部在玩家的裝置上計算，不錄音、不上傳
const Voice = {
  on: false, stream: null, an: null, src: null, db: -90, floor: -58, base: -75, speak: null, active: false, onset: 0, peak: -90, valley: -90, fresh: false, dip: false, held: 0, lastLoud: -9, leak: -90, mask: 0, freeze: false, airAt: -9, heardAt: -9, last: 0,
  LAT: .05, // 手機收音的大約延遲，判定時會扣回來
  // leak 是喇叭把遊戲音效漏進麥克風的音量，門檻要比它高，遊戲才不會自己觸發自己
  get thr() { const v = this.speak ?? Math.max(this.floor + 28, this.leak + 12), t = this.floor + clamp((v - this.floor) * .4, 7, 18); return Math.max(t, Math.min(this.leak + 4, v - 5)); },
  get loud() { return clamp((this.db - this.thr) / 16); },
  get live() { return !!(this.stream && this.stream.getAudioTracks().some(t => t.readyState === 'live')); },
  async start() {
    Sound.init(); if (this.live) { this.on = true; Sound.level(); return true; }
    if (!Sound.ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    this.stop(); this.stream = s; const c = Sound.ctx; this.src = c.createMediaStreamSource(s); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 130;
    this.an = c.createAnalyser(); this.an.fftSize = 1024; this.src.connect(hp); hp.connect(this.an); this.td = new Float32Array(1024); this.active = this.fresh = this.dip = false; this.on = true; Sound.level(); return true;
  },
  stop() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); if (this.src) this.src.disconnect(); this.stream = this.src = this.an = null; this.on = false; this.active = false; this.db = -90; Sound.level(); },
  // 每一格呼叫一次。玩家開口時回傳 { lag }，lag 是距離真正出聲的秒數
  poll(now) {
    if (!this.live || !this.an) return null; const dt = clamp(now - this.last, 0, .1); this.last = now;
    this.an.getFloatTimeDomainData(this.td); let s = 0; for (let i = 512; i < 1024; i++) s += this.td[i] ** 2; this.db = 10 * Math.log10(s / 512 + 1e-9);
    const thr = this.thr; if (this.db > thr - 4) this.lastLoud = now; if (this.db > this.floor + 7) this.airAt = now;
    if (this.freeze) this.held = 0; else if (!this.active) { this.floor += (this.db - this.floor) * clamp(dt * (this.db > this.floor ? 1.2 : .5)); this.floor = clamp(this.floor, this.base, -20); this.held = 0; }
    else if ((this.held += dt) > 9) this.floor = Math.min(-20, this.floor + dt * 6); // 一直響多半是環境變吵
    const begin = () => { this.active = this.fresh = true; this.dip = false; this.onset = now; this.peak = this.valley = this.db; };
    if (!this.active) { if (this.db > thr && now > this.mask) begin(); }
    else {
      this.peak = Math.max(this.peak, this.db); this.valley = Math.min(this.valley, this.db); if (this.db < this.peak - 9 && !this.dip) { this.dip = true; this.valley = this.db; }
      if (this.dip && this.db > this.valley + 7 && this.db > thr && now - this.onset > .3) begin(); else if (now - this.lastLoud > .07) this.active = this.dip = false;
    }
    if (this.fresh && this.active && now - this.onset >= .03) { this.fresh = false; this.heardAt = now; return { lag: now - this.onset + this.LAT }; }
    if (!this.active) this.fresh = false; return null;
  },
  // 吹氣比喊叫小聲，門檻放低；吹的時候底噪先固定，才不會越吹越聽不到
  blowing(now) { return this.live && now - this.airAt < .15; },
  humming(now) { return this.live && this.active && now - this.lastLoud < .07; },
};
