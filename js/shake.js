// 手機搖晃偵測：用瀏覽器的動作感應，數「搖了幾下」和「多大力」，資料不離開裝置
const Shake = {
  ok: false, cb: null, g: null, peak: 0, up: false, at: -9, seen: false,
  feed(e) {
    const a = e.accelerationIncludingGravity || e.acceleration; if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(a.z)) return;
    Shake.seen = true; const v = [a.x, a.y, a.z]; Shake.g = Shake.g ? Shake.g.map((q, i) => q + (v[i] - q) * .08) : v; // 慢慢跟上的部分當作重力，扣掉後才是搖晃
    const m = Math.hypot(...v.map((q, i) => q - Shake.g[i])), now = performance.now() / 1000;
    if (!Shake.up && m > 9 && now - Shake.at > .11) { Shake.up = true; Shake.at = now; Shake.peak = m; } else if (Shake.up) { Shake.peak = Math.max(Shake.peak, m); if (m < 6 || now - Shake.at > .16) { Shake.up = false; Shake.cb && Shake.cb(clamp((Shake.peak - 9) / 22)); } }
  },
  // 請求權限，再看一秒內是否真的有訊號（不只看權限回答，各家瀏覽器不同）。讀不到就回傳 false，改用連點
  async ask(before) {
    if (Shake.ok) return true; if (typeof DeviceMotionEvent === 'undefined') return false; const wait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
    if (typeof DeviceMotionEvent.requestPermission === 'function' && !(window.claude && window.claude.use)) { await wait(DeviceMotionEvent.requestPermission(), 60000); }
    if (window.claude && window.claude.use) {
      const p = await wait(window.claude.use('permissions'), 4000);
      if (p) { const s = await wait(p.state('motion'), 3000); if (s === 'unavailable' || s === 'denied') return false; if (s !== 'granted') { before && before(); await wait(p.request(['motion']), 60000); } }
      if (typeof DeviceMotionEvent.requestPermission === 'function') await wait(DeviceMotionEvent.requestPermission(), 60000);
    }
    addEventListener('devicemotion', Shake.feed); for (let i = 0; i < 12 && !Shake.seen; i++) await new Promise(r => setTimeout(r, 100));
    if (!Shake.seen) removeEventListener('devicemotion', Shake.feed); return Shake.ok = Shake.seen;
  },
};
