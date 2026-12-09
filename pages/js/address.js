// House-number addresses, ported from the trip planner: a number is placed along a road's first→last number range.
const AB = { street: 'st', avenue: 'ave', boulevard: 'blvd', drive: 'dr', road: 'rd', lane: 'ln', court: 'ct', place: 'pl' };
export const clean = t => String(t || '').toLowerCase().replace(/[.,]/g, '').replace(/\b(street|avenue|boulevard|drive|road|lane|court|place)\b/g, w => AB[w]).replace(/\s+/g, ' ').trim();
const lens = pts => pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
export function findAddresses(roads, q) {
  const m = q.trim().match(/^(\d+)(?:\s+(.*))?$/); if (!m) return [];
  const n = Number(m[1]), typed = clean(m[2] || ''), out = [], seen = new Set();
  for (const r of roads) {
    const a = r.num_start, b = r.num_end;
    if (a == null || b == null || !r.name || r.pts.length < 2 || n < Math.min(a, b) || n > Math.max(a, b)) continue;
    if (typed && !clean(r.name).startsWith(typed)) continue;
    const L = lens(r.pts); let left = (a === b ? 0 : (n - a) / (b - a)) * L.reduce((x, y) => x + y, 0), i = 0;
    while (i < L.length - 1 && left > L[i]) left -= L[i++];
    const t = L[i] ? Math.min(1, left / L[i]) : 0, [p, s] = [r.pts[i], r.pts[i + 1]], key = n + r.name;
    if (!seen.has(key)) { seen.add(key); out.push({ addr: true, name: `${n} ${r.name}`, p: [p[0] + (s[0] - p[0]) * t, p[1] + (s[1] - p[1]) * t] }); }
  }
  return out.slice(0, 8);
}
export function addressHelp(roads, q) {
  const m = q.trim().match(/^(\d+)\s+(.+)$/); if (!m) return 'No results. For an address, type the number and street, like 100 Union Station Way.';
  const hits = roads.filter(r => r.name && clean(r.name).startsWith(clean(m[2]))); if (!hits.length) return 'No street by that name.';
  const rg = hits.filter(r => r.num_start != null && r.num_end != null); if (!rg.length) return `${hits[0].name} has no address numbers yet.`;
  return `Numbers on ${rg[0].name} run ${Math.min(rg[0].num_start, rg[0].num_end)} to ${Math.max(rg[0].num_start, rg[0].num_end)}.`;
}
// Nearest address for a dropped pin (e.g. "104 Main St"), or null if no numbered road is close.
export function reverse(roads, p, maxDist = 60) {
  let best = null;
  for (const r of roads) {
    if (r.num_start == null || r.num_end == null || !r.name || r.pts.length < 2) continue;
    const L = lens(r.pts), tot = L.reduce((x, y) => x + y, 0) || 1; let acc = 0;
    for (let i = 0; i < L.length; i++) {
      const a = r.pts[i], b = r.pts[i + 1], l2 = L[i] ** 2, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2)) : 0;
      const d = Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1]));
      if (d < maxDist && (!best || d < best.d)) best = { d, r, f: (acc + t * L[i]) / tot };
      acc += L[i];
    }
  }
  return best ? `${Math.round(best.r.num_start + (best.r.num_end - best.r.num_start) * best.f)} ${best.r.name}` : null;
}
