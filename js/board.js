// 排行榜。兩種資料庫擇一：
// 1. 在 claude.ai 上開啟：用頁面內建的資料庫（只有擁有者與同組織成員能寫入）
// 2. 自己架的網站（GitHub Pages）：把 Firebase Realtime Database 網址填在 URL，任何人都能上榜
const Board = {
  URL: 'https://sansing-game-default-rtdb.asia-southeast1.firebasedatabase.app',
  api: null,
  clean(r) { return r && typeof r.name === 'string' && r.name.trim() && Number.isInteger(r.total) && r.total >= 0 && r.total <= FULL ? { name: r.name.trim().slice(0, 10), total: r.total, at: Number(r.at) || 0, me: !!r.me } : null; },
  sort(rows) { return rows.map(Board.clean).filter(Boolean).sort((a, b) => b.total - a.total || a.at - b.at); },
  limit(p, ms = 10000) { return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]); },
  open() { return Board.api ||= Board.connect().then(a => { if (!a) Board.api = null; return a; }, e => { Board.api = null; throw e; }); },
  async connect() {
    if (window.claude && window.claude.use) {
      const [db, user] = await Board.limit(Promise.all([window.claude.use('db'), window.claude.use('user')])); if (!db) return null; const id = user && await user.id(), mine = async () => { const s = await db.doc('scores/' + id).get(), d = s.exists && s.data(); return d && Array.isArray(d.rows) ? d.rows : []; };
      return {
        async list() { const s = await db.collection('scores').limit(500).get(); return s.docs.flatMap(d => { const b = d.data(); return b && Array.isArray(b.rows) ? b.rows.map(r => ({ ...r, me: d.id === id })) : []; }); },
        async add(name, total) { if (!id) throw new Error('no-id'); const rows = (await mine()).filter(r => r && typeof r.name === 'string'), old = rows.find(r => r.name === name); if (old && old.total >= total) return; const keep = rows.filter(r => r !== old); keep.push({ name, total, at: Date.now() }); await db.doc('scores/' + id).set({ rows: keep.sort((a, b) => b.total - a.total).slice(0, 20) }); },
      };
    }
    if (!Board.URL) return null;
    const base = Board.URL.replace(/\/+$/, '') + '/scores', KEY = 'sansing-board'; let ids = {}; try { ids = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} const call = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error('http ' + r.status); return r.json(); };
    return {
      async list() { const d = await call(base + '.json?orderBy=%22total%22&limitToLast=100') || {}, mine = new Set(Object.values(ids).map(v => v.id)); return Object.entries(d).map(([k, r]) => ({ ...r, me: mine.has(k) })); },
      async add(name, total) { const old = ids[name]; if (old && old.total >= total) return; const id = old ? old.id : 'p' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); await call(`${base}/${id}.json`, { method: 'PUT', body: JSON.stringify({ name, total, at: { '.sv': 'timestamp' } }) }); ids[name] = { id, total }; try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch (e) {} },
    };
  },
};
