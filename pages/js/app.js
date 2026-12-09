import { load, D, plan, nearStation } from './data.js';
import { Map2D } from './map.js';
import { CATS } from './config.js';
import { buildGraph, route, fmt, PX_PER_MILE } from './route.js';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const map = new Map2D($('#wrap'), $('#cv'), D), S = { from: null, to: null, mode: 'drive', graphs: {} };
const MODES = [['drive', 'Drive', '🚗'], ['transit', 'Transit', '🚇'], ['walk', 'Walk', '🚶'], ['bike', 'Bike', '🚲']];
const sheet = h => { $('#sheet').innerHTML = h; $('#sheet').hidden = !h; };
const pins = () => { map.layers.pins = [S.from && { p: S.from.p, c: '#16A34A' }, S.to && { p: S.to.p, c: '#DC2626' }].filter(Boolean); map.draw(); };
const tmin = m => m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;

load().then(() => { map.fit(D.roads.flatMap(r => r.pts)); }).catch(e => sheet(`<p>Couldn't load the map: ${esc(e.message)}</p>`));
map.onTap = p => { const pl = D.places.find(x => Math.hypot(x.x - p[0], x.y - p[1]) < 12 / map.s); place(pl ? { p: [pl.x, pl.y], name: pl.name, pl } : { p, name: 'Dropped pin' }); };

function place(t) {
  S.to = t; S.from = null; map.layers.route = null; pins();
  const pl = t.pl, cat = pl && (CATS[pl.category] || CATS.other);
  sheet(`<h2>${esc(t.name)}</h2>${pl ? `<p class="sub">${esc(cat[1])}${pl.address ? ' · ' + esc(pl.address) : ''}</p>${pl.hours ? `<p>🕒 ${esc(pl.hours)}</p>` : ''}${pl.phone ? `<p>📞 ${esc(pl.phone)}</p>` : ''}` : ''}
  <button class="go" id="dir">Directions</button><button class="x" id="close">Close</button>`);
  $('#dir').onclick = () => { sheet('<p>Tap the map to choose a starting point.</p><button class="x" id="close">Cancel</button>'); S.picking = true; $('#close').onclick = clear; };
  $('#close').onclick = clear;
  const old = map.onTap; map.onTap = p => { if (S.picking) { S.picking = false; S.from = { p, name: 'Start' }; map.onTap = old; pins(); directions(); } else old(p); };
}
function clear() { S.from = S.to = null; map.layers.route = null; sheet(''); pins(); }
async function directions() {
  const tabs = `<div class="tabs">${MODES.map(m => `<button data-m="${m[0]}" class="${m[0] === S.mode ? 'on' : ''}">${m[2]}<span>${m[1]}</span></button>`).join('')}</div>`;
  sheet(tabs + '<div id="res">Finding route…</div><button class="x" id="close">Close</button>'); $('#close').onclick = clear;
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { S.mode = b.dataset.m; directions(); });
  const res = $('#res');
  if (S.mode === 'transit') return transit(res);
  const g = S.graphs[S.mode] ||= buildGraph(D.roads, S.mode), r = route(g, S.from.p, S.to.p);
  if (!r) { map.layers.route = null; map.draw(); return res.innerHTML = `<p>No ${S.mode} route found. Roads may not be connected here yet.</p>`; }
  const f = fmt(S.mode, r); map.layers.route = { path: r.path, dash: S.mode === 'walk' }; map.fit(r.path, 120);
  res.innerHTML = `<h2>${tmin(f.mins)} <small>${f.mi} mi</small></h2><ol class="steps">${r.merged.map(m => `<li>${esc(m.road)} <i>${(m.len / PX_PER_MILE).toFixed(2)} mi</i></li>`).join('')}</ol>`;
}
async function transit(res) {
  const a = nearStation(D.net, S.from.p), b = nearStation(D.net, S.to.p); if (!a || !b) return res.innerHTML = '<p>Transit data is unavailable.</p>';
  try {
    const d = await plan(a.s.id, b.s.id), r = d.routes && (d.routes.fastest || Object.values(d.routes)[0]);
    if (!r || !r.found) return res.innerHTML = '<p>No transit route between those points.</p>';
    const pts = [S.from.p, [a.s.x, a.s.y]]; r.legs.forEach(l => { const f = D.net.stationsById[l.from?.id ?? l.from], t = D.net.stationsById[l.to?.id ?? l.to]; if (f && t) pts.push([f.x, f.y], [t.x, t.y]); }); pts.push([b.s.x, b.s.y], S.to.p);
    map.layers.route = { path: pts, color: '#111827' }; map.fit(pts, 120);
    res.innerHTML = `<h2>${tmin(Math.round(r.totalSeconds / 60) + Math.round((a.d + b.d) / PX_PER_MILE * 20))}<small>${r.transfers || 0} transfers</small></h2><ol class="steps"><li>Walk to ${esc(a.s.name)}</li>${r.legs.map(l => { const ln = D.net.linesById[l.line_id]; return `<li>${l.type === 'walk' ? 'Walk' : `<b style="background:${esc(ln?.color || '#2563EB')};color:${esc(ln?.text_color || '#fff')}">${esc(ln?.id || '')}</b> ${esc(ln?.name || '')}`} <i>${Math.round(l.seconds / 60)} min</i></li>`; }).join('')}<li>Walk to destination from ${esc(b.s.name)}</li></ol><p class="sub">Times and service come live from City Metro Trip Planner.</p>`;
  } catch (e) { res.innerHTML = `<p>${esc(e.message)}</p>`; }
}
$('#q').oninput = e => { const q = e.target.value.toLowerCase().trim(), box = $('#hits'); if (!q) return box.innerHTML = ''; box.innerHTML = D.places.filter(p => p.name.toLowerCase().includes(q)).slice(0, 6).map(p => `<button data-id="${p.id}"><b style="background:${(CATS[p.category] || CATS.other)[0]}"></b>${esc(p.name)}<i>${esc(p.address)}</i></button>`).join('') || '<p>No results</p>'; box.querySelectorAll('button').forEach(b => b.onclick = () => { const p = D.places.find(x => x.id == b.dataset.id); box.innerHTML = ''; $('#q').value = ''; map.s = 1; map.ox = map.w / 2 - p.x; map.oy = map.h / 2 - p.y - 80; place({ p: [p.x, p.y], name: p.name, pl: p }); }); };
$('#zin').onclick = () => map.zoom(1.4, map.w / 2, map.h / 2); $('#zout').onclick = () => map.zoom(1 / 1.4, map.w / 2, map.h / 2);
$('#layers').onclick = () => { map.layers.net = map.layers.net === false; map.draw(); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
