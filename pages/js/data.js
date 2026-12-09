import { MAPS_API, TRANSIT } from './config.js';
export const D = { roads: [], places: [], net: null };
export async function load() {
  const [m, n] = await Promise.all([fetch(MAPS_API + '/api/maps/data').then(r => r.json()), fetch(TRANSIT + '/api/network').then(r => r.json()).catch(() => null)]);
  D.roads = m.roads.map(r => ({ ...r, pts: JSON.parse(r.points_json || '[]') })); D.places = m.places;
  if (n) { n.linesById = Object.fromEntries(n.lines.map(l => [l.id, l])); n.stationsById = Object.fromEntries(n.stations.map(s => [s.id, s]));
    n.segments.forEach(s => { try { s.pts = JSON.parse(s.points_json); } catch { s.pts = []; } }); D.net = n; }
  return D;
}
export const plan = (a, b) => fetch(`${TRANSIT}/api/plan?from_station=${a}&to_station=${b}`).then(r => r.json());
export const nearStation = (net, p) => net && net.stations.reduce((b, s) => { const d = Math.hypot(s.x - p[0], s.y - p[1]); return !b || d < b.d ? { s, d } : b; }, null);
export function api(path, method = 'GET', body) { return fetch(MAPS_API + '/api/maps/admin/' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('cmm_token') }, body: body && JSON.stringify(body) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; }); }
