import { load, D, plan, nearStation } from './data.js';
import { Map2D } from './map.js';
import { CATS, LINE_IMG } from './config.js';
import { buildGraph, route, fmt, PX_PER_MILE } from './route.js';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const map = new Map2D($('#wrap'), $('#cv'), D), S = { from: null, to: null, mode: 'drive', graphs: {}, lineGraphs: {}, plan: null, i: 0 };
const ic = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const I = { car: ic('M5 11l1.5-4.5A2 2 0 018.4 5h7.2a2 2 0 011.9 1.5L19 11v6h-2v-2H7v2H5zm2.5 1.5a1 1 0 100 2 1 1 0 000-2zm9 0a1 1 0 100 2 1 1 0 000-2z'), train: ic('M6 3h12a2 2 0 012 2v10a3 3 0 01-3 3l1.6 2.2h-2.4L14.9 18H9.1l-1.3 2.2H5.4L7 18a3 3 0 01-3-3V5a2 2 0 012-2zm0 2v5h12V5zm2.5 8.2a1.3 1.3 0 100 2.6 1.3 1.3 0 000-2.6zm7 0a1.3 1.3 0 100 2.6 1.3 1.3 0 000-2.6z'), walk: ic('M13.5 5.5a2 2 0 100-4 2 2 0 000 4zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0019 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6z'), bike: ic('M15.5 5.5a2 2 0 100-4 2 2 0 000 4zM5 12a4 4 0 100 8 4 4 0 000-8zm14 0a4 4 0 100 8 4 4 0 000-8zM5 14a2 2 0 110 4 2 2 0 010-4zm14 0a2 2 0 110 4 2 2 0 010-4zM13 9.5l2 2.5v4h-2v-3l-2-2z'),
  phone: ic('M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.6 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.3.2 2.5.6 3.6a1 1 0 01-.25 1z'), globe: ic('M12 2a10 10 0 100 20 10 10 0 000-20zm6.9 9h-3a15 15 0 00-1.2-5.2A8 8 0 0118.9 11zM12 4c.8 1.1 1.5 3 1.8 7h-3.6C10.5 7 11.2 5.1 12 4zM4 13h3a15 15 0 001.2 5.2A8 8 0 014 13zm3-2H4.1a8 8 0 014.7-5.2A15 15 0 007 11zm5 9c-.8-1.1-1.5-3-1.8-7h3.6c-.3 4-1 5.9-1.8 7zm3.8-1.8A15 15 0 0017 13h3a8 8 0 01-4.2 5.2z'),
  turn: ic('M12.5 2.5l9 9a1.4 1.4 0 010 2l-9 9a1.4 1.4 0 01-2 0l-9-9a1.4 1.4 0 010-2l9-9a1.4 1.4 0 012 0zM9 15h2v-3h3.2l-1.1 1.1 1.4 1.4L17.5 11l-3.9-3.9-1.4 1.4L13.2 10H9z'), x: ic('M6.4 5l12.6 12.6-1.4 1.4L5 6.4zM17.6 5L19 6.4 6.4 19 5 17.6z'), search: ic('M10 3a7 7 0 015.6 11.2l4.6 4.6-1.4 1.4-4.6-4.6A7 7 0 1110 3zm0 2a5 5 0 100 10 5 5 0 000-10z'), pin: ic('M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7zm0 4a3 3 0 100 6 3 3 0 000-6z'), flag: ic('M5 3h2v18H5zm3 1h10l-2 4 2 4H8z'), go: ic('M13 5l7 7-7 7-1.4-1.4L16.2 13H4v-2h12.2l-4.6-4.6z') };
const MODES = [['drive', 'Drive', I.car], ['walk', 'Walk', I.walk], ['transit', 'Transit', I.train], ['bike', 'Bike', I.bike]];
const tmin = m => m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;
const catOf = p => CATS[p?.category] || CATS.other;
const X = '<button class="cbtn" id="close" aria-label="Close">' + I.x + '</button>';
map.insets = () => { const sh = $('#sheet'), mob = innerWidth <= 700; if (S.nav) return { l: 0, t: 130, r: 0, b: 120 }; return mob ? { l: 0, t: 70, r: 0, b: sh.offsetHeight + 16 } : { l: 412, t: 0, r: 70, b: 0 }; };
const badge = (ln, h = 28) => { const id = esc(ln?.id ?? ''); return `<span class="lb"><img src="${esc(LINE_IMG(ln?.id ?? ''))}" alt="${id}" style="height:${h}px" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-block'"><b style="display:none;background:${esc(ln?.color || '#0A84FF')};color:${esc(ln?.text_color || '#fff')}">${id}</b></span>`; };
const card = h => { $('#sheet').innerHTML = h; document.body.classList.toggle('navmode', !!S.nav); $('#sheet').scrollTop = 0; };
const pins = () => { map.layers.pins = [S.from && { p: S.from.p, c: '#30D158' }, S.to && { p: S.to.p, c: '#FF453A' }].filter(Boolean); map.draw(); };
const recents = () => { try { return JSON.parse(localStorage.getItem('cmm_recent') || '[]'); } catch { return []; } };
const addRecent = id => { try { localStorage.setItem('cmm_recent', JSON.stringify([id, ...recents().filter(x => x !== id)].slice(0, 8))); } catch {} };

load().then(() => { map.fit(D.roads.flatMap(r => r.pts)); if (!S.to && !S.nav) home(); }).catch(e => card(`<p class="empty">Couldn't load the map: ${esc(e.message)}</p>`));
home();
map.onTap = p => {
  const pl = D.places.find(x => Math.hypot(x.x - p[0], x.y - p[1]) < 16 / map.s), t = pl ? { p: [pl.x, pl.y], name: pl.name, pl } : { p, name: 'Dropped Pin' };
  if (S.picking) return setStart(t);
  if (!S.nav) place(t);
};
function setStart(t) { S.picking = false; S.from = t; pins(); overview(); }
function clear() { Object.assign(S, { from: null, to: null, plan: null, nav: false, picking: false, i: 0 }); map.layers.route = null; pins(); home(); }

// ---------- search sheet (home + choose-start) ----------
function searchUI(ph) { return `<div class="srch">${I.search}<input id="q" placeholder="${ph}" autocomplete="off" enterkeyhint="search"></div><div id="hits"></div>`; }
function rows(list) { return list.length ? `<div class="list">${list.map(p => `<button data-id="${p.id}"><span class="ic" style="background:${catOf(p)[0]}">${I.pin}</span><span><b>${esc(p.name)}</b><small>${esc(p.address || catOf(p)[1])}</small></span></button>`).join('')}</div>` : '<p class="empty">No results</p>'; }
function showHits(list) { const box = $('#hits'); if (!box) return; box.innerHTML = rows(list); box.querySelectorAll('button').forEach(b => b.onclick = () => pick(D.places.find(x => x.id == b.dataset.id))); }
function pick(p) { const t = { p: [p.x, p.y], name: p.name, pl: p }; if (S.picking) return setStart(t); place(t); map.focus(t.p, .8); }
function bindSearch() { const q = $('#q'); if (q) q.oninput = () => { const v = q.value.toLowerCase().trim(); if (!v) return $('#hits').innerHTML = ''; showHits(D.places.filter(p => (p.name + ' ' + (p.address || '')).toLowerCase().includes(v)).slice(0, 8)); }; }
function home() {
  S.nav = false; const cats = [...new Set(D.places.map(p => p.category || 'other'))], rec = recents().map(id => D.places.find(p => p.id === id)).filter(Boolean);
  card(`<div class="grab"></div>${searchUI('City Metro Maps')}<div id="home">${cats.length ? `<h3 class="sec">Places</h3><div class="rowsc">${cats.map(c => `<button class="sc" data-c="${esc(c)}"><span class="dot" style="background:${(CATS[c] || CATS.other)[0]}">${I.pin}</span>${esc((CATS[c] || CATS.other)[1])}<i>${D.places.filter(p => (p.category || 'other') === c).length} nearby</i></button>`).join('')}</div>` : ''}${rec.length ? `<h3 class="sec">Recents</h3>${rows(rec)}` : ''}</div>`);
  bindSearch(); document.querySelectorAll('#home .list button').forEach(b => b.onclick = () => pick(D.places.find(x => x.id == b.dataset.id)));
  document.querySelectorAll('.sc').forEach(b => b.onclick = () => { $('#home').hidden = true; showHits(D.places.filter(p => (p.category || 'other') === b.dataset.c).slice(0, 30)); });
}
function picking() { S.picking = true; card(`<div class="grab"></div><div class="hd"><span></span><div class="ti"><h2>Choose a start</h2><div class="sub">Search or tap the map</div></div>${X}</div>${searchUI('Search for a start')}`); bindSearch(); $('#close').onclick = clear; }

// ---------- place card ----------
function place(t) {
  S.to = t; S.from = null; S.nav = false; map.layers.route = null; pins(); const pl = t.pl; if (pl) addRecent(pl.id);
  const link = u => /^https?:\/\//i.test(u) ? u : 'https://' + u;
  card(`<div class="grab"></div><div class="hd"><span></span><div class="ti"><h2>${esc(t.name)}</h2><div class="sub">${esc(pl ? catOf(pl)[1] : 'Marked location')}</div></div>${X}</div>
  <div class="acts"><button class="act main" id="dir">${I.turn}Directions</button>${pl?.phone ? `<a class="act" style="text-decoration:none" href="tel:${esc(pl.phone)}">${I.phone}Call</a>` : ''}${pl?.website ? `<a class="act" style="text-decoration:none" target="_blank" rel="noopener" href="${esc(link(pl.website))}">${I.globe}Website</a>` : ''}</div>
  ${pl && (pl.hours || pl.address) ? `<div class="facts">${pl.hours ? `<div><small>Hours</small><b>${esc(pl.hours)}</b></div>` : ''}${pl.address ? `<div><small>Address</small><b>${esc(pl.address)}</b></div>` : ''}</div>` : ''}`);
  $('#close').onclick = clear; $('#dir').onclick = picking;
}

// ---------- directions overview (one route) ----------
async function overview() {
  S.nav = false; S.i = 0;
  card(`<div class="grab"></div><div class="hd"><span></span><div class="ti"><h2>Directions</h2></div>${X}</div>
  <div class="mode">${MODES.map(m => `<button data-m="${m[0]}" class="${m[0] === S.mode ? 'on' : ''}" aria-label="${m[1]}">${m[2]}</button>`).join('')}</div>
  <div class="stops"><div class="stop"><span class="pin" style="background:#30D158">${I.pin}</span><span>${esc(S.from.name)}</span></div><div class="stop"><span class="pin" style="background:#FF453A">${I.flag}</span><span>${esc(S.to.name)}</span></div></div><div id="res"></div>`);
  $('#close').onclick = clear; document.querySelectorAll('.mode button').forEach(b => b.onclick = () => { S.mode = b.dataset.m; overview(); });
  const res = $('#res'); res.innerHTML = '<div class="rc"><div><div class="big">…</div><small>Finding route</small></div></div>';
  const mine = S.mode; const P = S.plan = mine === 'transit' ? await transitPlan() : roadPlan(); if (mine !== S.mode || !$('#res')) return;
  if (!P || P.error) { map.layers.route = null; map.draw(); return res.innerHTML = `<div class="rc"><div><div class="big">No route</div><small>${esc(P?.error || 'Roads may not be connected here yet.')}</small></div></div>`; }
  map.layers.route = P.layers; map.fit(P.layers.flatMap(l => l.path), 150);
  res.innerHTML = `<div class="rc"><div><div class="big">${tmin(P.mins)}</div><small>${P.miles} mi${P.note ? ' · ' + esc(P.note) : ''}</small>${P.chips || ''}</div><button class="go" id="start">${I.go}Start</button></div>`;
  $('#start').onclick = () => nav(0);
}
const turn = (a, b) => { const v = (p, q) => [q[0] - p[0], q[1] - p[1]], u = v(a.pts.at(-2), a.pts.at(-1)), w = v(b.pts[0], b.pts[1]), d = Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]) * 180 / Math.PI; return Math.abs(d) < 25 ? ['↑', 'Continue onto'] : d > 0 ? [d > 120 ? '↩' : '↱', d > 120 ? 'Make a U-turn onto' : 'Turn right onto'] : [d < -120 ? '↪' : '↰', d < -120 ? 'Make a U-turn onto' : 'Turn left onto']; };
function roadPlan() {
  const g = S.graphs[S.mode] ||= buildGraph(D.roads, S.mode), r = route(g, S.from.p, S.to.p); if (!r) return null; const f = fmt(S.mode, r), verb = { drive: 'Drive', walk: 'Walk', bike: 'Cycle' }[S.mode];
  const steps = r.merged.map((m, i) => { const [a, tx] = i ? turn(r.merged[i - 1], m) : ['↑', `${verb} on`]; return { ic: a, text: `${tx} ${m.road}`, sub: `${(m.len / PX_PER_MILE).toFixed(2)} mi`, pts: m.pts, cls: m.cls }; });
  steps.push({ ic: '⚑', text: `Arrive at ${S.to.name}`, sub: '', pts: [r.path.at(-2), S.to.p] });
  return { mins: f.mins, miles: f.mi, layers: [{ path: r.path, dash: S.mode === 'walk' }], steps };
}
function lineRoute(lineId, a, b) { // follow the real line geometry between two stations
  if (!S.lineGraphs[lineId]) S.lineGraphs[lineId] = buildGraph(D.net.segments.filter(s => s.line_id === lineId && s.pts.length > 1).map(s => ({ pts: s.pts, walk: 1, bike: 1, class: 'service' })), 'walk', 10);
  const r = route(S.lineGraphs[lineId], [a.x, a.y], [b.x, b.y]); return r ? r.path : [[a.x, a.y], [b.x, b.y]];
}
const walkPath = (a, b) => { const g = S.graphs.walk ||= buildGraph(D.roads, 'walk'), r = route(g, a, b); return r ? { path: r.path, mins: fmt('walk', r).mins, mi: r.len / PX_PER_MILE } : { path: [a, b], mins: Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / PX_PER_MILE * 20)), mi: Math.hypot(b[0] - a[0], b[1] - a[1]) / PX_PER_MILE }; };
async function transitPlan() {
  const a = nearStation(D.net, S.from.p), b = nearStation(D.net, S.to.p); if (!a || !b) return { error: 'Transit data is unavailable.' };
  let d; try { d = await plan(a.s.id, b.s.id); } catch (e) { return { error: e.message }; }
  const r = d.routes && (d.routes.fastest || Object.values(d.routes)[0]); if (!r || !r.found) return { error: 'No transit route between those points.' };
  const st = x => D.net.stationsById[x?.id ?? x], layers = [], steps = []; let mins = Math.round(r.totalSeconds / 60), miles = 0;
  const w1 = walkPath(S.from.p, [a.s.x, a.s.y]), w2 = walkPath([b.s.x, b.s.y], S.to.p); mins += w1.mins + w2.mins; miles += w1.mi + w2.mi;
  layers.push({ path: w1.path, dash: true, color: '#8E95A5' }); steps.push({ ic: '🚶', text: `Walk to ${a.s.name}`, sub: `${w1.mins} min`, pts: w1.path });
  for (const l of r.legs) {
    const f = st(l.from), t = st(l.to); if (!f || !t) continue;
    if (l.type === 'walk') { const w = walkPath([f.x, f.y], [t.x, t.y]); layers.push({ path: w.path, dash: true, color: '#8E95A5' }); steps.push({ ic: '🚶', text: `Walk to ${t.name}`, sub: `${Math.round(l.seconds / 60)} min`, pts: w.path }); miles += w.mi; continue; }
    const ln = D.net.linesById[l.line_id] || {}, path = lineRoute(l.line_id, f, t); layers.push({ path, color: ln.color || '#0A84FF' });
    miles += path.reduce((s, p, i) => i ? s + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0, 0) / PX_PER_MILE;
    steps.push({ ic: ln.type === 'rail' ? '🚆' : '🚌', badge: ln, text: `Board ${ln.name || l.line_id} at ${f.name}`, sub: `Ride to ${t.name} · ${Math.round(l.seconds / 60)} min`, pts: path });
    steps.push({ ic: '⬇', text: `Get off at ${t.name}`, sub: '', pts: path.slice(-2) });
  }
  layers.push({ path: w2.path, dash: true, color: '#8E95A5' }); steps.push({ ic: '🚶', text: `Walk to ${S.to.name}`, sub: `${w2.mins} min`, pts: w2.path }); steps.push({ ic: '⚑', text: `Arrive at ${S.to.name}`, sub: '', pts: w2.path.slice(-2) });
  const chips = `<div class="chips">${r.legs.filter(l => l.type !== 'walk').map(l => badge(D.net.linesById[l.line_id] || {}, 30)).join('')}</div>`;
  return { mins, miles: miles.toFixed(1), layers, steps, chips, note: r.transfers ? `${r.transfers} transfer${r.transfers > 1 ? 's' : ''}` : '' };
}
function nav(i) { // one instruction at a time
  S.nav = true; S.i = i; const P = S.plan, s = P.steps[i], last = i === P.steps.length - 1;
  card(`<div class="banner"><div class="ic">${s.badge ? badge(s.badge, 44) : esc(s.ic)}</div><div><div class="t1">${esc(s.text)}</div><div class="t2">${esc(s.sub)}</div></div></div>
  <div class="foot"><button class="nb" id="prev" ${i ? '' : 'disabled'} aria-label="Previous">‹</button><div class="fc"><b>${tmin(P.mins)}</b><span>${P.miles} mi · step ${i + 1} of ${P.steps.length}</span></div><button class="nb" id="next" ${last ? 'disabled' : ''} aria-label="Next">›</button><button class="end" id="end" aria-label="End route">${I.x}</button></div>`);
  map.fit(s.pts.length > 1 ? s.pts : P.layers.flatMap(l => l.path), 170, 2);
  $('#prev').onclick = () => nav(i - 1); $('#next').onclick = () => nav(i + 1); $('#end').onclick = clear;
}
$('#zin').onclick = () => map.zoom(1.4, map.w / 2, map.h / 2); $('#zout').onclick = () => map.zoom(1 / 1.4, map.w / 2, map.h / 2);
$('#layers').onclick = e => { map.layers.net = map.layers.net === false; e.currentTarget.classList.toggle('off', map.layers.net === false); map.draw(); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
