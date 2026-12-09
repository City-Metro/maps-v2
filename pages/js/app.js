import { load, D, plan, nearStation } from './data.js';
import { Map2D } from './map.js';
import { CATS, LINE_IMG } from './config.js';
import { buildGraph, route, fmt, PX_PER_MILE } from './route.js';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const map = new Map2D($('#wrap'), $('#cv'), D), S = { from: null, to: null, mode: 'drive', graphs: {}, lineGraphs: {}, plan: null, i: 0 };
const MODES = [['drive', 'Drive', '<svg viewBox="0 0 24 24"><path d="M5 11l1.5-4.5A2 2 0 018.4 5h7.2a2 2 0 011.9 1.5L19 11v6h-2v-2H7v2H5zm2.5 1.5a1 1 0 100 2 1 1 0 000-2zm9 0a1 1 0 100 2 1 1 0 000-2z"/></svg>'], ['transit', 'Transit', '<svg viewBox="0 0 24 24"><path d="M6 4h12a2 2 0 012 2v9a3 3 0 01-3 3l1.5 2h-2.2l-1.3-2H9.99l-1.3 2H6.5L8 18a3 3 0 01-3-3V6a2 2 0 011-2zm0 2v4h12V6zm2.5 7.5a1 1 0 100 2 1 1 0 000-2zm7 0a1 1 0 100 2 1 1 0 000-2z"/></svg>'], ['walk', 'Walk', '<svg viewBox="0 0 24 24"><path d="M13.5 5.5a2 2 0 100-4 2 2 0 000 4zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0019 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6z"/></svg>'], ['bike', 'Bike', '<svg viewBox="0 0 24 24"><path d="M15.5 5.5a2 2 0 100-4 2 2 0 000 4zM5 12a4 4 0 100 8 4 4 0 000-8zm14 0a4 4 0 100 8 4 4 0 000-8zm-7.8-1.5L14 8l-3-1-3.5 3.5L9 12v-1.5zM5 14a2 2 0 110 4 2 2 0 010-4zm14 0a2 2 0 110 4 2 2 0 010-4zM13 9.5l2 2.5v4h-2v-3l-2-2z"/></svg>']];
const tmin = m => m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`, mi = p => (p / PX_PER_MILE).toFixed(1);
map.insets = () => { const sh = $('#sheet'), mob = innerWidth <= 700; if (S.nav) return { l: 0, t: 120, r: 0, b: 110 }; if (sh.hidden) return { l: 0, t: 0, r: 0, b: 0 }; return mob ? { l: 0, t: 70, r: 0, b: sh.offsetHeight + 16 } : { l: 404, t: 0, r: 60, b: 0 }; };
const badge = (ln, h = 28) => { const id = esc(ln?.id ?? ''); return `<span class="lb"><img src="${esc(LINE_IMG(ln?.id ?? ''))}" alt="${id}" style="height:${h}px" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-block'"><b style="display:none;background:${esc(ln?.color || '#0A84FF')};color:${esc(ln?.text_color || '#fff')}">${id}</b></span>`; };
const card = h => { $('#sheet').innerHTML = h; $('#sheet').hidden = !h; document.body.classList.toggle('navmode', !!S.nav); };
const pins = () => { map.layers.pins = [S.from && { p: S.from.p, c: '#34C759' }, S.to && { p: S.to.p, c: '#FF3B30' }].filter(Boolean); map.draw(); };
const X = '<button class="xbtn" id="close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6.4 5l12.6 12.6-1.4 1.4L5 6.4z M17.6 5L19 6.4 6.4 19 5 17.6z"/></svg></button>';

load().then(() => map.fit(D.roads.flatMap(r => r.pts))).catch(e => card(`<p>Couldn't load the map: ${esc(e.message)}</p>`));
map.onTap = p => {
  const pl = D.places.find(x => Math.hypot(x.x - p[0], x.y - p[1]) < 14 / map.s), t = pl ? { p: [pl.x, pl.y], name: pl.name, pl } : { p, name: 'Dropped Pin' };
  if (S.picking) { S.picking = false; S.from = { ...t, name: t.pl ? t.name : 'Start' }; pins(); return overview(); }
  if (!S.nav) place(t);
};
function clear() { Object.assign(S, { from: null, to: null, plan: null, nav: false, picking: false, i: 0 }); map.layers.route = null; card(''); pins(); }
function place(t) {
  S.to = t; S.from = null; S.nav = false; map.layers.route = null; pins(); const pl = t.pl, cat = pl && (CATS[pl.category] || CATS.other);
  card(`<div class="grab"></div><div class="hd"><div><h2>${esc(t.name)}</h2><p class="sub">${pl ? esc(cat[1]) + (pl.address ? ' · ' + esc(pl.address) : '') : 'Tap Directions to route here'}</p></div>${X}</div>
  <button class="pill" id="dir"><svg viewBox="0 0 24 24"><path d="M12.5 2.5l9 9a1.4 1.4 0 010 2l-9 9a1.4 1.4 0 01-2 0l-9-9a1.4 1.4 0 010-2l9-9a1.4 1.4 0 012 0zM9 15h2v-3h3.2l-1.1 1.1 1.4 1.4L17.5 11l-3.9-3.9-1.4 1.4L13.2 10H9z"/></svg>Directions</button>
  ${pl && (pl.hours || pl.phone || pl.website) ? `<div class="info">${pl.hours ? `<div><b>Hours</b>${esc(pl.hours)}</div>` : ''}${pl.phone ? `<div><b>Phone</b>${esc(pl.phone)}</div>` : ''}${pl.website ? `<div><b>Website</b>${esc(pl.website)}</div>` : ''}</div>` : ''}`);
  $('#close').onclick = clear;
  $('#dir').onclick = () => { S.picking = true; card(`<div class="grab"></div><div class="hd"><div><h2>Choose a start</h2><p class="sub">Tap the map or search for a place</p></div>${X}</div>`); $('#close').onclick = clear; };
}
async function overview() {
  S.nav = false; S.i = 0;
  card(`<div class="grab"></div><div class="hd"><div class="seg">${MODES.map(m => `<button data-m="${m[0]}" class="${m[0] === S.mode ? 'on' : ''}" aria-label="${m[1]}">${m[2]}</button>`).join('')}</div>${X}</div><div id="res" class="res">Finding route…</div>`);
  $('#close').onclick = clear; document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { S.mode = b.dataset.m; overview(); });
  S.plan = S.mode === 'transit' ? await transitPlan() : roadPlan(); const P = S.plan, res = $('#res'); if (!res) return;
  if (!P || P.error) { map.layers.route = null; map.draw(); return res.innerHTML = `<p class="sub">${esc(P?.error || 'No route found. Roads may not be connected here yet.')}</p>`; }
  map.layers.route = P.layers; map.fit(P.layers.flatMap(l => l.path), 150);
  res.innerHTML = `<div class="eta"><div><span class="big">${tmin(P.mins)}</span><span class="sub"> · ${P.miles} mi${P.note ? ' · ' + esc(P.note) : ''}</span></div><button class="start" id="start">Start</button></div>${P.chips || ''}`;
  $('#start').onclick = () => nav(0);
}
const turn = (a, b) => { const v = (p, q) => [q[0] - p[0], q[1] - p[1]], u = v(a.pts.at(-2), a.pts.at(-1)), w = v(b.pts[0], b.pts[1]), d = Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]) * 180 / Math.PI; return Math.abs(d) < 25 ? ['↑', 'Continue onto'] : d > 0 ? [d > 120 ? '↩' : '↱', d > 120 ? 'Make a U-turn onto' : 'Turn right onto'] : [d < -120 ? '↪' : '↰', d < -120 ? 'Make a U-turn onto' : 'Turn left onto']; };
function roadPlan() {
  const g = S.graphs[S.mode] ||= buildGraph(D.roads, S.mode), r = route(g, S.from.p, S.to.p); if (!r) return null; const f = fmt(S.mode, r), verb = { drive: 'Drive', walk: 'Walk', bike: 'Cycle' }[S.mode];
  const steps = r.merged.map((m, i) => { const [ic, tx] = i ? turn(r.merged[i - 1], m) : ['↑', `${verb} on`]; return { ic, text: `${tx} ${m.road}`, sub: `${(m.len / PX_PER_MILE).toFixed(2)} mi`, pts: m.pts, cls: m.cls }; });
  steps.push({ ic: '⚑', text: `Arrive at ${S.to.name}`, sub: '', pts: [r.path.at(-2), S.to.p] });
  return { mins: f.mins, miles: f.mi, layers: [{ path: r.path, dash: S.mode === 'walk' }], steps };
}
function lineRoute(lineId, a, b) { // follow the real line geometry between two stations
  const k = lineId; if (!S.lineGraphs[k]) S.lineGraphs[k] = buildGraph(D.net.segments.filter(s => s.line_id === lineId && s.pts.length > 1).map(s => ({ pts: s.pts, walk: 1, bike: 1, class: 'service' })), 'walk', 10);
  const r = route(S.lineGraphs[k], [a.x, a.y], [b.x, b.y]); return r ? r.path : [[a.x, a.y], [b.x, b.y]];
}
const walkPath = (a, b) => { const g = S.graphs.walk ||= buildGraph(D.roads, 'walk'), r = route(g, a, b); return r ? { path: r.path, mins: fmt('walk', r).mins, mi: r.len / PX_PER_MILE } : { path: [a, b], mins: Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / PX_PER_MILE * 20)), mi: Math.hypot(b[0] - a[0], b[1] - a[1]) / PX_PER_MILE }; };
async function transitPlan() {
  const a = nearStation(D.net, S.from.p), b = nearStation(D.net, S.to.p); if (!a || !b) return { error: 'Transit data is unavailable.' };
  let d; try { d = await plan(a.s.id, b.s.id); } catch (e) { return { error: e.message }; }
  const r = d.routes && (d.routes.fastest || Object.values(d.routes)[0]); if (!r || !r.found) return { error: 'No transit route between those points.' };
  const st = x => D.net.stationsById[x?.id ?? x], layers = [], steps = []; let mins = Math.round(r.totalSeconds / 60), miles = 0;
  const w1 = walkPath(S.from.p, [a.s.x, a.s.y]), w2 = walkPath([b.s.x, b.s.y], S.to.p); mins += w1.mins + w2.mins; miles += w1.mi + w2.mi;
  layers.push({ path: w1.path, dash: true, color: '#6B7280' }); steps.push({ ic: '🚶', text: `Walk to ${a.s.name}`, sub: `${w1.mins} min`, pts: w1.path });
  for (const l of r.legs) {
    const f = st(l.from), t = st(l.to); if (!f || !t) continue;
    if (l.type === 'walk') { const w = walkPath([f.x, f.y], [t.x, t.y]); layers.push({ path: w.path, dash: true, color: '#6B7280' }); steps.push({ ic: '🚶', text: `Walk to ${t.name}`, sub: `${Math.round(l.seconds / 60)} min`, pts: w.path }); miles += w.mi; continue; }
    const ln = D.net.linesById[l.line_id] || {}, path = lineRoute(l.line_id, f, t); layers.push({ path, color: ln.color || '#0A84FF' });
    miles += path.reduce((s, p, i) => i ? s + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0, 0) / PX_PER_MILE;
    steps.push({ ic: ln.type === 'rail' ? '🚆' : '🚌', badge: ln, text: `Board ${ln.name || l.line_id} at ${f.name}`, sub: `Ride to ${t.name} · ${Math.round(l.seconds / 60)} min`, pts: path });
    steps.push({ ic: '⬇', text: `Get off at ${t.name}`, sub: '', pts: path.slice(-2) });
  }
  layers.push({ path: w2.path, dash: true, color: '#6B7280' }); steps.push({ ic: '🚶', text: `Walk to ${S.to.name}`, sub: `${w2.mins} min`, pts: w2.path }); steps.push({ ic: '⚑', text: `Arrive at ${S.to.name}`, sub: '', pts: w2.path.slice(-2) });
  const chips = `<div class="chips">${r.legs.filter(l => l.type !== 'walk').map(l => { const ln = D.net.linesById[l.line_id] || {}; return badge(ln, 30); }).join('')}</div>`;
  return { mins, miles: miles.toFixed(1), layers, steps, chips, note: r.transfers ? `${r.transfers} transfer${r.transfers > 1 ? 's' : ''}` : '' };
}
function nav(i) { // one instruction at a time
  S.nav = true; S.i = i; const P = S.plan, s = P.steps[i], last = i === P.steps.length - 1;
  card(`<div class="banner"><div class="ic">${s.badge ? badge(s.badge, 44) : esc(s.ic)}</div><div class="tx"><div class="t1">${esc(s.text)}</div><div class="t2">${esc(s.sub)}</div></div></div>
  <div class="foot"><button class="nb" id="prev" ${i ? '' : 'disabled'} aria-label="Previous">‹</button><div class="fc"><b>${tmin(P.mins)}</b><span>${P.miles} mi · step ${i + 1} of ${P.steps.length}</span></div><button class="nb" id="next" ${last ? 'disabled' : ''} aria-label="Next">›</button><button class="end" id="end" aria-label="End route"><svg viewBox="0 0 24 24"><path d="M6.4 5l12.6 12.6-1.4 1.4L5 6.4z M17.6 5L19 6.4 6.4 19 5 17.6z"/></svg></button></div>`);
  map.fit(s.pts.length > 1 ? s.pts : P.layers.flatMap(l => l.path), 170, 2);
  $('#prev').onclick = () => nav(i - 1); $('#next').onclick = () => nav(i + 1); $('#end').onclick = clear;
}
$('#q').oninput = e => { const q = e.target.value.toLowerCase().trim(), box = $('#hits'); if (!q) return box.innerHTML = ''; box.innerHTML = D.places.filter(p => p.name.toLowerCase().includes(q)).slice(0, 6).map(p => `<button data-id="${p.id}"><b style="background:${(CATS[p.category] || CATS.other)[0]}"></b><span>${esc(p.name)}<i>${esc(p.address || (CATS[p.category] || CATS.other)[1])}</i></span></button>`).join('') || '<p class="sub" style="padding:12px 16px">No results</p>';
  box.querySelectorAll('button').forEach(b => b.onclick = () => { const p = D.places.find(x => x.id == b.dataset.id), t = { p: [p.x, p.y], name: p.name, pl: p }; box.innerHTML = ''; $('#q').value = ''; if (S.picking) { S.picking = false; S.from = t; pins(); overview(); } else { place(t); map.focus([p.x, p.y], .8); } }); };
$('#zin').onclick = () => map.zoom(1.4, map.w / 2, map.h / 2); $('#zout').onclick = () => map.zoom(1 / 1.4, map.w / 2, map.h / 2);
$('#layers').onclick = e => { map.layers.net = map.layers.net === false; e.currentTarget.classList.toggle('off', map.layers.net === false); map.draw(); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
