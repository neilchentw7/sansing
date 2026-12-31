// 麥克風發音辨識：全部在玩家的裝置上計算，不錄音、不上傳
// 練習時記住玩家「咚／恰／咿」的聲音形狀，遊戲中找最接近的一個
const SOUNDS = { A: '咚', B: '恰', C: '咿' };
const Voice = {
  on: false, stream: null, an: null, src: null, db: -90, floor: -62, speak: null, tpl: null, active: false, onset: 0, valley: -90, peak: -90, frames: null, lastLoud: -9, heard: '', heardAt: -9, last: 0, quiet: [],
  LAT: .05,
  get thr() { const v = this.speak ?? this.floor + 30; return this.floor + clamp((v - this.floor) * .42, 7, 20); },
  get loud() { return clamp((this.db - this.thr) / 16); },
  get live() { return !!(this.stream && this.stream.getAudioTracks().some(t => t.readyState === 'live')); },
  async start() {
    Sound.init(); if (this.live) { this.on = true; Sound.level(); return true; }
    if (!Sound.ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    this.stop(); this.stream = s; const c = Sound.ctx; this.src = c.createMediaStreamSource(s); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 130; this.an = c.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = 0; this.src.connect(hp); hp.connect(this.an);
    this.td = new Float32Array(1024); this.fd = new Float32Array(512); const n = 12, lo = 150, hi = 8000; this.bands = Array.from({ length: n }, (_, i) => [lo * (hi / lo) ** (i / n), lo * (hi / lo) ** ((i + 1) / n)].map(f => f / c.sampleRate * 1024));
    this.active = false; this.frames = null; this.on = true; Sound.level(); return true;
  },
  stop() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); if (this.src) this.src.disconnect(); this.stream = this.src = this.an = null; this.on = false; this.active = false; this.db = -90; Sound.level(); },
  spectrum() { this.an.getFloatFrequencyData(this.fd); return this.bands.map(([a, b]) => { let s = 0, i = Math.max(1, Math.floor(a)); const e = Math.max(i + 1, Math.ceil(b)); for (let k = i; k < e; k++) s += 10 ** (Math.max(-120, this.fd[k] || -120) / 10); return s; }); },
  // 把起音 45ms 與後段分開記，才能分辨「恰」的摩擦音和「咿」
  shape(fr) { const seg = f => { const p = this.bands.map((_, i) => f.reduce((s, x) => s + x.p[i], 1e-12)), v = p.map(x => 10 * Math.log10(x)), top = Math.max(...v); return v.map(x => Math.max(-36, x - top)); }, a = fr.filter(f => f.t < .055), b = fr.filter(f => f.t >= .055); return [...seg(a.length ? a : fr), ...seg(b.length ? b : fr)]; },
  dist(a, b) { return Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / a.length); },
  match(v, tpl = this.tpl) { const r = Object.keys(tpl).map(q => [Math.min(...tpl[q].map(x => this.dist(v, x))), q]).sort((a, b) => a[0] - b[0]); this.near = r[0][0]; this.sure = r[1][0] > r[0][0] * 1.1; return r[0][1]; },
  // 練習音彼此的差異越大，容許範圍就越寬；差太多的聲音（音樂、碰撞）直接忽略
  limit() { let w = 0; for (const q in this.tpl) for (const a of this.tpl[q]) for (const b of this.tpl[q]) w = Math.max(w, this.dist(a, b)); return clamp(w * 1.5, 10, 14); },
  // 每一格呼叫一次。回傳 null 或 { k, lag, v, db }
  poll(now) {
    if (!this.live || !this.an) return null; const dt = clamp(now - this.last, 0, .1); this.last = now;
    this.an.getFloatTimeDomainData(this.td); let s = 0; for (let i = 512; i < 1024; i++) s += this.td[i] ** 2; this.db = 10 * Math.log10(s / 512 + 1e-9);
    const thr = this.thr; let out = null; const gap = now - this.lastLoud; if (this.db > thr - 4) { if (gap > .25) this.phrase = now; this.lastLoud = now; }
    if (!this.active) { this.floor += (this.db - this.floor) * clamp(dt * (this.db > this.floor ? 1.2 : .5)); this.floor = clamp(this.floor, -75, -22); }
    // 一直響超過 9 秒多半是環境變吵，慢慢把底噪往上調
    if (this.active) { if ((this.held = (this.held || 0) + dt) > 9) this.floor = Math.min(-22, this.floor + dt * 6); } else this.held = 0;
    const begin = () => { this.active = true; this.onset = now; this.peak = this.valley = this.db; this.frames = []; };
    if (!this.active) { if (this.db > thr) begin(); }
    else { this.peak = Math.max(this.peak, this.db); if (this.db < this.valley) this.valley = this.db; if (this.db < this.peak - 10 && !this.frames) this.dip = true; if (this.dip && this.db > this.valley + 7 && this.db > thr && now - this.onset > .34) { this.dip = false; begin(); } if (now - this.lastLoud > .07) { this.active = false; this.dip = false; } }
    if (this.frames) { this.frames.push({ t: now - this.onset, p: this.spectrum() }); const full = now - this.onset >= .125, ended = !this.active; if (full || ended) { const f = this.frames; this.frames = null; this.valley = this.peak = this.db; if (f.length > 1 && now - this.onset > .1) { const v = this.shape(f); out = { v, first: this.onset - this.phrase < .12, k: this.tpl ? this.match(v) : null, lag: now - this.onset + this.LAT }; if (out.k && (this.near > this.limit() || !this.sure)) out.k = null; if (out.k) { this.heard = SOUNDS[out.k]; this.heardAt = now; } } } }
    return out;
  },
  humming(now) { return this.live && now - this.lastLoud < .07 && this.db > -88 && this.active; },
};
