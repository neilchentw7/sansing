// 音樂與音效：全部用 WebAudio 即時合成，不需要任何音檔
const Sound = {
  ctx: null, muted: false, master: null, noise: null,
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.level();
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(this.ctx.destination);
      const b = this.ctx.createBuffer(1, this.ctx.sampleRate * .5, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      this.ctx.resume().catch(() => {});
    } catch (e) { this.ctx = null; }
  },
  setMuted(m) { this.muted = m; this.level(); },
  // 開麥克風時把音樂轉小，避免喇叭聲被當成玩家的聲音
  level() { if (this.master) this.master.gain.value = this.muted ? 0 : typeof Voice !== 'undefined' && Voice.on ? .16 : .7; },
  get ok() { return this.ctx && this.ctx.state === 'running'; },
  tone(type, f0, f1, when, dur, vol) {
    if (!this.ok) return;
    const c = this.ctx, t = Math.max(when || 0, c.currentTime), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .7);
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .02);
  },
  hiss(when, dur, vol, freq, type = 'bandpass') {
    if (!this.ok) return;
    const c = this.ctx, t = Math.max(when || 0, c.currentTime), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur);
  },
  don(w, v = .8) { this.tone('sine', 170, 62, w, .28, v); this.hiss(w, .04, v * .35, 500); },
  ka(w, v = .5) { this.tone('square', 900, 620, w, .05, v * .3); this.hiss(w, .05, v, 2600); },
  pluck(f, w, v = .14) { this.tone('triangle', f, f, w, .32, v); this.tone('sawtooth', f * 2, f * 2, w, .09, v * .25); },
  sfx(n) {
    if (!this.ok) return;
    if (Voice.on) Voice.mask = Math.max(Voice.mask, performance.now() / 1000 + .15); // 自己的音效剛響時先不聽
    const t = this.ctx.currentTime, p = (a, gap = .07, v = .16) => a.forEach((f, i) => this.pluck(f, t + i * gap, v));
    ({
      good: () => p([784, 1047], .05), ok: () => p([659], 0), bad: () => this.tone('sawtooth', 200, 90, t, .22, .16),
      click: () => this.ka(t, .4), tick: () => this.ka(t, .6), go: () => { this.don(t, .9); p([523, 784, 1047]); },
      swish: () => this.hiss(t, .09, .12, 3800), pop: () => this.tone('sine', 300, 900, t, .13, .3),
      snip: () => { this.ka(t, .5); this.ka(t + .07, .5); }, wind: () => this.hiss(t, .5, .3, 900),
      snap: () => { this.hiss(t, .08, .6, 1800); this.tone('sawtooth', 320, 80, t, .25, .2); },
      end: () => { this.don(t, .9); this.don(t + .16, .9); this.don(t + .32, 1); p([523, 659, 784, 1047], .1); },
      card: () => { p([523, 659, 784, 1047, 1319, 1568], .09, .2); this.don(t + .55, 1); },
    }[n] || (() => {}))();
  },
};

// 背景音樂：五聲音階祭典小調，依遊戲時間排程，暫停時會自然停下
const TUNES = [
  '0.2.3.2.4.3.2...3.4.5.4.3.2.0...', '4.4.5.4.3...2.3.4.3.2.0.1.2.....', '0.0.3.4.5...4.3.2.3.4.2.0.......', '5.4.3.4.5.6.5...4.3.2.3.2.1.0...',
];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
function Music(bpm, tune = 0, root = 392, drumVol = .28) {
  let next = 0; const len = 30 / bpm, mel = TUNES[tune % 4], mel2 = TUNES[(tune + 1) % 4];
  return {
    bpm,
    run(t) {
      if (!Sound.ok) { next = Math.max(next, Math.ceil(t / len)); return; }
      const lat = Math.min(.12, Sound.ctx.outputLatency || 0);
      while (next * len < t + .22) {
        const i = next++, at = i * len; if (at < t - .03) continue;
        const w = Sound.ctx.currentTime + Math.max(0, at - t - lat), m = (i >> 5) % 2 ? mel2 : mel, ch = m[i % 32];
        if (ch !== '.') { const f = root * 2 ** (PENTA[+ch] / 12); Sound.pluck(f, w, .13); if ((i >> 5) % 2) Sound.tone('sine', f * 2, f * 2, w, .25, .05); }
        if (i % 4 === 0) Sound.tone('triangle', root / 4 * 2 ** ([0, 0, 7, 5][(i >> 3) % 4] / 12), root / 4 * 2 ** ([0, 0, 7, 5][(i >> 3) % 4] / 12), w, .3, .26);
        const dv = typeof Voice !== 'undefined' && Voice.on ? drumVol * .35 : drumVol; // 鼓聲最容易被誤認成出聲
        if (i % 4 === 0) Sound.don(w, dv); if (i % 4 === 2) Sound.ka(w, dv * .45);
        // 反拍的和聲與搖鈴，讓曲子更輕快
        if (i % 2) { Sound.hiss(w, .035, dv * .16, 6500); if (i % 4 === 1) Sound.pluck(root * 2 ** ([4, 7, 2, 0][(i >> 3) % 4] / 12), w, .05); }
        if (i % 16 === 14) Sound.don(w, dv * .55);
        if (i % 16 === 15) Sound.don(w, dv * .7);
      }
    },
  };
}
