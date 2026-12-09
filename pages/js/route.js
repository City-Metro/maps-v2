// Road-graph routing for drive / walk / bike. Roads connect where their points coincide (editor snaps to make joins).
let G = 3; const K = p => Math.round(p[0] / G) + ',' + Math.round(p[1] / G);
const SPEED = { drive: r => r.speed || 25, walk: () => 3, bike: () => 10 };
const allowed = { drive: r => r.class !== 'path', walk: r => r.walk && !['freeway'].includes(r.class), bike: r => r.bike && !['freeway', 'highway'].includes(r.class) };
export function buildGraph(roads, mode, grid = 3) {
  G = grid; const nodes = new Map(), adj = new Map();
  const node = p => { const k = K(p); if (!nodes.has(k)) { nodes.set(k, p); adj.set(k, []); } return k; };
  for (const r of roads) {
    if (!allowed[mode](r) || r.pts.length < 2) continue;
    const pen = mode === 'drive' ? 1 : (mode === 'walk' && r.class === 'arterial' ? 1.2 : 1);
    for (let i = 1; i < r.pts.length; i++) {
      const a = node(r.pts[i - 1]), b = node(r.pts[i]); if (a === b) continue;
      const d = Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]), t = d / SPEED[mode](r) * pen;
      adj.get(a).push([b, t, d, r]);
      if (!(mode === 'drive' && r.one_way)) adj.get(b).push([a, t, d, r]);
    }
  }
  return { nodes, adj };
}
export function nearest(g, p) { let b = null, bd = 1e12; for (const [k, q] of g.nodes) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; b = k; } } return b; }
export function route(g, from, to) {
  const s = nearest(g, from), e = nearest(g, to); if (!s || !e) return null;
  const dist = new Map([[s, 0]]), prev = new Map(), h = [[0, s]], done = new Set();
  const push = x => { h.push(x); let i = h.length - 1; while (i && h[(i - 1) >> 1][0] > h[i][0]) { [h[i], h[(i - 1) >> 1]] = [h[(i - 1) >> 1], h[i]]; i = (i - 1) >> 1; } };
  const pop = () => { const t = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { let m = i, a = 2 * i + 1, b = a + 1; if (a < h.length && h[a][0] < h[m][0]) m = a; if (b < h.length && h[b][0] < h[m][0]) m = b; if (m === i) break; [h[i], h[m]] = [h[m], h[i]]; i = m; } } return t; };
  while (h.length) {
    const [d, u] = pop(); if (done.has(u)) continue; done.add(u); if (u === e) break;
    for (const [v, t, len, r] of g.adj.get(u)) { const nd = d + t; if (nd < (dist.get(v) ?? 1e18)) { dist.set(v, nd); prev.set(v, [u, len, r]); push([nd, v]); } }
  }
  if (!dist.has(e)) return null;
  const path = [], steps = []; let c = e, len = 0;
  while (c !== s) { const [u, l, r] = prev.get(c); path.push(g.nodes.get(c)); len += l; steps.push({ road: r.name || 'Unnamed road', len: l, cls: r.class, pts: [g.nodes.get(u), g.nodes.get(c)] }); c = u; }
  path.push(g.nodes.get(s)); path.reverse(); steps.reverse();
  const merged = []; for (const st of steps) { const m = merged[merged.length - 1]; if (m && m.road === st.road) { m.len += st.len; m.pts.push(st.pts[1]); } else merged.push({ ...st, pts: [...st.pts] }); }
  return { path: [from, ...path, to], len, merged, hours: dist.get(e) };
}
// 1 map px ≈ 1 ft is assumed for display; adjust PX_PER_MILE to your world scale.
export const PX_PER_MILE = 5280;
export const fmt = (mode, r) => { const mi = r.len / PX_PER_MILE, mph = SPEED[mode]({ speed: 25 }); const mins = Math.max(1, Math.round(r.hours / PX_PER_MILE * 60)); return { mi: mi.toFixed(1), mins }; };
