// 排行榜。兩種資料庫擇一：
// 1. 在 claude.ai 上開啟：用頁面內建的資料庫（只有擁有者與同組織成員能寫入）
// 2. 自己架的網站（GitHub Pages）：把 Firebase Realtime Database 網址填在 URL，任何人都能上榜
const Board = {
  URL: 'https://sansing-game-default-rtdb.asia-southeast1.firebasedatabase.app',
  api: null, TOP: 50, // 名單只列前 50 名，其他人只看得到自己的名次
  clean(r) { return r && typeof r.name === 'string' && r.name.trim() && Number.isInteger(r.total) && r.total >= 0 && r.total <= FULL ? { name: r.name.trim().slice(0, 10), total: r.total, at: Number(r.at) || 0, me: !!r.me } : null; },
  sort(rows) { return rows.map(Board.clean).filter(Boolean).sort((a, b) => b.total - a.total || a.at - b.at); },
  limit(p, ms = 10000) { return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]); },
  open() { return Board.api ||= Board.connect().then(a => { if (!a) Board.api = null; return a; }, e => { Board.api = null; throw e; }); },
  // 遊玩人數：一台裝置算一人，每次打開網頁開始玩算一回。只送出「加一」，不含任何個人資料
  counts: /\.github\.io$/.test(location.hostname), visited: false,
  async stats() { if (!Board.URL || (window.claude && window.claude.use)) return null; const r = await Board.limit(fetch(Board.URL + '/stats.json')); return r.ok ? r.json() : null; },
  async visit() {
    if (Board.visited || !Board.counts || !Board.URL || (window.claude && window.claude.use)) return; Board.visited = true;
    const KEY = 'sansing-seen', one = { '.sv': { increment: 1 } }; let seen = true; try { seen = !!localStorage.getItem(KEY); if (!seen) localStorage.setItem(KEY, '1'); } catch (e) {}
    try { const r = await fetch(Board.URL + '/stats.json', { method: 'PATCH', body: JSON.stringify(seen ? { plays: one } : { plays: one, players: one }) }); if (!r.ok) throw 0; } catch (e) { if (!seen) try { localStorage.removeItem(KEY); } catch (x) {} }
  },
  async connect() {
    if (window.claude && window.claude.use) {
      const [db, user] = await Board.limit(Promise.all([window.claude.use('db'), window.claude.use('user')])); if (!db) return null; const id = user && await user.id(), mine = async () => { const s = await db.doc('scores/' + id).get(), d = s.exists && s.data(); return d && Array.isArray(d.rows) ? d.rows : []; };
      return {
        async list() { const s = await db.collection('scores').limit(500).get(); return s.docs.flatMap(d => { const b = d.data(); return b && Array.isArray(b.rows) ? b.rows.map(r => ({ ...r, me: d.id === id })) : []; }); },
        async add(name, total) { if (!id) throw new Error('no-id'); const rows = (await mine()).filter(r => r && typeof r.name === 'string'), old = rows.find(r => r.name === name); if (old && old.total >= total) return; const keep = rows.filter(r => r !== old); keep.push({ name, total, at: Date.now() }); await db.doc('scores/' + id).set({ rows: keep.sort((a, b) => b.total - a.total).slice(0, 20) }); },
      };
    }
    if (!Board.URL) return null;
    const base = Board.URL.replace(/\/+$/, '') + '/scores', KEY = 'sansing-board-2'; let ids = {}; try { ids = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} const call = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error('http ' + r.status); return r.json(); };
    return {
      async list() { const d = await call(base + '.json?orderBy=%22total%22&limitToLast=' + Board.TOP) || {}, mine = new Set(Object.values(ids).map(v => v.id)); return Object.entries(d).map(([k, r]) => ({ ...r, me: mine.has(k) })); },
      // 自己的名次：數一數有幾個人分數比我高
      async mine(name) { const own = Object.entries(ids).map(([n, v]) => ({ name: n, total: v.total })).sort((a, b) => (b.name === name) - (a.name === name) || b.total - a.total)[0]; if (!own) return null; const up = await call(`${base}.json?orderBy=%22total%22&startAt=${own.total + 1}`) || {}; return { ...own, rank: Object.keys(up).length + 1 }; },
      async add(name, total) { const old = ids[name]; if (old && old.total >= total) return; const id = old ? old.id : 'p' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); await call(`${base}/${id}.json`, { method: 'PUT', body: JSON.stringify({ name, total, at: { '.sv': 'timestamp' } }) }); ids[name] = { id, total }; try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch (e) {} },
    };
  },
};
