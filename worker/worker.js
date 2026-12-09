// City Metro Maps API. Own D1 database. Transit data is only ever READ from the trip planner API. 
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...h } });
const CLASSES = { freeway: [10, 65], highway: [8, 55], arterial: [7, 40], street4: [6, 35], street2: [4, 25], service: [3, 15], path: [2, 5] };
const guessClass = w => (w >= 16 ? 'freeway' : w >= 12 ? 'arterial' : w >= 8 ? 'street4' : w >= 5 ? 'street2' : 'service');

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, origin = req.headers.get('Origin') || '';
    const ok = (env.ALLOWED_ORIGINS || '').split(',').includes(origin);
    const cors = { 'Access-Control-Allow-Origin': ok ? origin : '', 'Access-Control-Allow-Headers': 'Content-Type,Authorization', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', Vary: 'Origin' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const out = async f => { try { const r = await f(); return r instanceof Response ? r : J(r, 200, cors); } catch (e) { return J({ error: e.message }, 500, cors); } };
    const admin = req.headers.get('Authorization') === `Bearer ${env.ADMIN_TOKEN}` && !!env.ADMIN_TOKEN;

    return out(async () => {
      if (p === '/api/maps/data') {
        const [r, pl] = await Promise.all([env.DB.prepare('SELECT * FROM roads').all(), env.DB.prepare('SELECT * FROM places').all()]);
        return J({ roads: r.results, places: pl.results }, 200, { ...cors, 'Cache-Control': 'public,max-age=30' });
      }
      // Read-only proxy to the existing trip planner (nothing there is changed).
      if (p.startsWith('/api/maps/transit/')) {
        const sub = p.replace('/api/maps/transit', '');
        if (!['/api/network', '/api/plan', '/api/live', '/api/alerts'].includes(sub)) return J({ error: 'Not allowed' }, 403, cors);
        const r = await fetch(env.TRIP_API + sub + url.search);
        return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', ...cors } });
      }
      if (!p.startsWith('/api/maps/admin')) return J({ error: 'Not found' }, 404, cors);
      if (!admin) return J({ error: 'Unauthorized' }, 401, cors);
      const t = p.split('/'), table = t[4], id = t[5], b = ['POST', 'PUT'].includes(req.method) ? await req.json() : {};

      if (table === 'import') { // one-time base import of the planner's streets
        const net = await (await fetch(env.TRIP_API + '/api/network')).json();
        const st = (net.streets || []).filter(s => s.points_json && s.points_json !== '[]');
        await env.DB.batch(st.map(s => {
          const c = guessClass(s.width || 6);
          return env.DB.prepare('INSERT INTO roads(name,class,lanes,speed,points_json) VALUES(?,?,?,?,?)')
            .bind(s.name || '', c, { freeway: 6, highway: 4, arterial: 4, street4: 4 }[c] || 2, CLASSES[c][1], s.points_json);
        }));
        const pois = await (await fetch(env.TRIP_API + '/api/pois')).json().catch(() => []);
        await env.DB.batch((pois || []).filter(x => x.name && x.x != null).map(x => env.DB.prepare('INSERT INTO places(name,x,y) VALUES(?,?,?)').bind(x.name, x.x, x.y)));
        return { roads: st.length, places: (pois || []).length };
      }
      if (table === 'roads') {
        const f = ['name', 'class', 'lanes', 'one_way', 'speed', 'shield_type', 'shield_ref', 'shield_img', 'bike', 'walk', 'points_json'];
        if (b.points_json && typeof b.points_json !== 'string') b.points_json = JSON.stringify(b.points_json);
        if (req.method === 'POST') { const k = f.filter(x => b[x] !== undefined); const r = await env.DB.prepare(`INSERT INTO roads(${k}) VALUES(${k.map(() => '?')})`).bind(...k.map(x => b[x])).run(); return { id: r.meta.last_row_id }; }
        if (req.method === 'PUT') { const k = f.filter(x => b[x] !== undefined); await env.DB.prepare(`UPDATE roads SET ${k.map(x => x + '=?')} WHERE id=?`).bind(...k.map(x => b[x]), id).run(); return { ok: 1 }; }
        if (req.method === 'DELETE') { await env.DB.prepare('DELETE FROM roads WHERE id=?').bind(id).run(); return { ok: 1 }; }
      }
      if (table === 'places') {
        const f = ['name', 'category', 'x', 'y', 'address', 'hours', 'phone', 'website'];
        if (req.method === 'POST') { const k = f.filter(x => b[x] !== undefined); const r = await env.DB.prepare(`INSERT INTO places(${k}) VALUES(${k.map(() => '?')})`).bind(...k.map(x => b[x])).run(); return { id: r.meta.last_row_id }; }
        if (req.method === 'PUT') { const k = f.filter(x => b[x] !== undefined); await env.DB.prepare(`UPDATE places SET ${k.map(x => x + '=?')} WHERE id=?`).bind(...k.map(x => b[x]), id).run(); return { ok: 1 }; }
        if (req.method === 'DELETE') { await env.DB.prepare('DELETE FROM places WHERE id=?').bind(id).run(); return { ok: 1 }; }
      }
      return J({ error: 'Bad request' }, 400, cors);
    });
  }
};
