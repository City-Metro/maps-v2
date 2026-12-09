import { load, D, api } from './data.js';
import { Map2D } from './map.js';
import { CLASSES, CATS } from './config.js';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const map = new Map2D($('#wrap'), $('#cv'), D), E = { tool: 'select', draft: [], sel: null, kind: null };
if (!localStorage.getItem('cmm_token')) localStorage.setItem('cmm_token', prompt('Editor token (ADMIN_TOKEN)') || '');
const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 2600); };
const reload = async () => { await load(); if (E.sel && E.kind === 'road') { E.sel = D.roads.find(r => r.id === E.sel.id) || null; map.sel = E.sel; } else if (E.sel) E.sel = D.places.find(r => r.id === E.sel.id) || null; map.draw(); list(); };
reload().then(() => { map.fit(D.roads.flatMap(r => r.pts)); list(); });
api('ping').then(() => toast('Editor connected')).catch(e => toast('Cannot save: ' + e.message + ' — click Token to re-enter it'));
map.noPan = () => E.tool === 'drag';

const snap = p => { let b = null, bd = (14 / map.s) ** 2; for (const r of D.roads) for (const q of r.pts) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; b = q; } } return b ? [...b] : [Math.round(p[0]), Math.round(p[1])]; };
const dseg = (p, a, b) => { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0; return Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1])); };
map.onHover = p => { E.cur = p; if (E.draft.length) map.draw(); };
map.onPaint = (c, sp) => { if (E.tool === 'shape' && E.kind === 'road' && E.sel) E.sel.pts.forEach((p, i) => { const q = sp(p); c.beginPath(); c.arc(q[0], q[1], 7, 0, 7); c.fillStyle = i === E.vi ? '#FF3B30' : '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#0A84FF'; c.stroke(); }); if (!E.draft.length) return; c.strokeStyle = '#2563EB'; c.lineWidth = 3; c.setLineDash([6, 4]); c.beginPath(); [...E.draft, E.cur || E.draft.at(-1)].forEach((p, i) => { const q = sp(p); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); c.setLineDash([]); E.draft.forEach(p => { const q = sp(p); c.fillStyle = '#2563EB'; c.fillRect(q[0] - 3, q[1] - 3, 6, 6); }); };

map.onTap = p => {
  if (E.tool === 'road') { E.draft.push(snap(p)); map.draw(); return; }
  if (E.tool === 'place') { const n = prompt('Business name'); if (!n) return; api('places', 'POST', { name: n, x: Math.round(p[0]), y: Math.round(p[1]), category: 'other' }).then(async r => { await reload(); select('place', D.places.find(x => x.id === r.id)); }).catch(e => toast(e.message)); return; }
  const pl = D.places.find(x => Math.hypot(x.x - p[0], x.y - p[1]) < 14 / map.s); if (pl) return select('place', pl);
  if (E.tool === 'shape' && E.kind === 'road' && E.sel) { const r = E.sel; for (let i = 1; i < r.pts.length; i++) if (dseg(p, r.pts[i - 1], r.pts[i]) < 14 / map.s) { r.pts.splice(i, 0, [Math.round(p[0]), Math.round(p[1])]); E.vi = i; map.draw(); return savePts(); } }
  let best = null, bd = 18 / map.s; for (const r of D.roads) for (let i = 1; i < r.pts.length; i++) { const d = dseg(p, r.pts[i - 1], r.pts[i]); if (d < bd) { bd = d; best = r; } }
  select('road', best);
};
const vtx = p => E.sel && E.kind === 'road' ? E.sel.pts.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 14 / map.s) : -1;
map.onDown = p => { if (E.tool !== 'shape') return false; const i = vtx(p); if (i < 0) return false; E.vi = i; E.drag = true; return true; };
map.onDrag = p => { E.sel.pts[E.vi] = snapEx(p, E.sel); map.draw(); };
map.onDragEnd = () => { E.drag = false; savePts(); };
const snapEx = (p, own) => { let b = null, bd = (14 / map.s) ** 2; for (const r of D.roads) if (r !== own) for (const q of r.pts) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; b = q; } } return b ? [...b] : [Math.round(p[0]), Math.round(p[1])]; };
async function savePts() { try { await api(`roads/${E.sel.id}`, 'PUT', { points_json: E.sel.pts }); E.sel.points_json = JSON.stringify(E.sel.pts); toast('Shape saved'); } catch (e) { toast('Not saved: ' + e.message); } }
function list() { const q = ($('#lq')?.value || '').toLowerCase(), box = $('#items'); if (!box) return; const rows = [...D.roads.map(r => ['road', r, r.name || `Unnamed road #${r.id}`, r.class]), ...D.places.map(p => ['place', p, p.name, p.category])].filter(x => x[2].toLowerCase().includes(q)).slice(0, 150); box.innerHTML = rows.map((x, i) => `<button data-i="${i}"><b>${x[0] === 'road' ? '━' : '●'}</b>${esc(x[2])}<i>${esc(x[3])}</i></button>`).join('') || '<p class="hint">Nothing found</p>'; box.querySelectorAll('button').forEach(b => b.onclick = () => { const x = rows[b.dataset.i]; select(x[0], x[1]); const pts = x[0] === 'road' ? x[1].pts : [[x[1].x, x[1].y]]; map.fit(pts, 160); if (map.s > 2) { map.s = 2; map.draw(); } }); }
function select(kind, o) { E.sel = o; E.kind = kind; map.sel = kind === 'road' ? o : null; map.draw(); form(); }
function field(k, l, v, t = 'text') { return `<label>${l}<input data-k="${k}" type="${t}" value="${esc(v)}"></label>`; }
function form() {
  const o = E.sel, f = $('#form'); if (!o) return f.innerHTML = '<p class="hint">Select a road or business, or pick a tool above.</p>';
  if (E.kind === 'road') f.innerHTML = `<h3>Road #${o.id}</h3>${field('name', 'Name', o.name)}<label>Type<select data-k="class">${Object.entries(CLASSES).map(([k, v]) => `<option value="${k}" ${k === o.class ? 'selected' : ''}>${v.n}</option>`).join('')}</select></label>
  ${field('lanes', 'Lanes', o.lanes, 'number')}${field('speed', 'Speed (mph)', o.speed, 'number')}<label class="chk"><input data-k="one_way" type="checkbox" ${o.one_way ? 'checked' : ''}>One-way (drawn direction)</label>
  <label class="chk"><input data-k="walk" type="checkbox" ${o.walk ? 'checked' : ''}>Walkable</label><label class="chk"><input data-k="bike" type="checkbox" ${o.bike ? 'checked' : ''}>Bikeable</label>
  <h4>Route shield</h4><label>Type<select data-k="shield_type"><option value="">None</option>${['interstate', 'us', 'state', 'county'].map(t => `<option ${o.shield_type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${field('shield_ref', 'Number (e.g. 5, 101)', o.shield_ref)}${field('shield_img', 'Shield image URL (optional)', o.shield_img)}`;
  else f.innerHTML = `<h3>${esc(o.name)}</h3>${field('name', 'Name', o.name)}<label>Category<select data-k="category">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === o.category ? 'selected' : ''}>${v[1]}</option>`).join('')}</select></label>${field('address', 'Address', o.address)}${field('hours', 'Hours', o.hours)}${field('phone', 'Phone', o.phone)}${field('website', 'Website', o.website)}`;
  f.insertAdjacentHTML('beforeend', '<div class="row"><button id="save" class="go">Save</button><button id="del" class="x">Delete</button></div>');
  $('#save').onclick = async () => { const b = {}; f.querySelectorAll('[data-k]').forEach(i => b[i.dataset.k] = i.type === 'checkbox' ? +i.checked : i.type === 'number' ? +i.value : i.value); try { await api(E.kind === 'road' ? `roads/${o.id}` : `places/${o.id}`, 'PUT', b); await reload(); toast('Saved'); } catch (e) { toast(e.message); } };
  $('#del').onclick = async () => { if (!confirm('Delete?')) return; await api(E.kind === 'road' ? `roads/${o.id}` : `places/${o.id}`, 'DELETE'); E.sel = null; map.sel = null; form(); await reload(); };
}
function tool(t) { E.tool = t; E.draft = []; document.querySelectorAll('.tools button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); map.draw(); }
document.querySelectorAll('.tools button[data-t]').forEach(b => b.onclick = () => tool(b.dataset.t));
$('#finish').onclick = async () => { if (E.draft.length < 2) return toast('Add at least 2 points'); const c = $('#newclass').value; try { const r = await api('roads', 'POST', { name: '', class: c, lanes: { freeway: 6, highway: 4, arterial: 6, street4: 4 }[c] || 2, speed: CLASSES[c].s, points_json: E.draft }); E.draft = []; await reload(); select('road', D.roads.find(x => x.id === r.id)); } catch (e) { toast(e.message); } };
$('#undo').onclick = () => { E.draft.pop(); map.draw(); };
$('#import').onclick = async () => { if (!confirm('Import streets and POIs from the trip planner as a base? Run this only once.')) return; try { const r = await api('import', 'POST', {}); toast(`Imported ${r.roads} roads`); await reload(); map.fit(D.roads.flatMap(r => r.pts)); } catch (e) { toast(e.message); } };
$('#token').onclick = () => { localStorage.setItem('cmm_token', prompt('Editor token') || ''); };
$('#newclass').innerHTML = Object.entries(CLASSES).map(([k, v]) => `<option value="${k}" ${k === 'street2' ? 'selected' : ''}>${v.n}</option>`).join('');
$('#delpt').onclick = () => { if (E.kind !== 'road' || E.vi == null || E.sel.pts.length <= 2) return toast('Select a point (Edit shape) — roads need 2+ points'); E.sel.pts.splice(E.vi, 1); E.vi = null; map.draw(); savePts(); };
$('#lq').oninput = list; $('#ltoggle').onclick = () => $('#list').classList.toggle('open');
tool('select'); form();
