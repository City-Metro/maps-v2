import { CLASSES, CATS, DARK } from './config.js';
const MQ = matchMedia('(prefers-color-scheme: dark)');
export class Map2D {
  constructor(wrap, canvas, d) {
    Object.assign(this, { wrap, canvas, d, ctx: canvas.getContext('2d'), s: 0.3, ox: 0, oy: 0, ptr: new Map(), layers: { route: null, net: null, sel: null }, pending: [] });
    canvas.style.touchAction = 'none';
    canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); this.moved = false; this.dragging = !!(this.onDown && this.ptr.size === 1 && this.onDown(this.world(e))); };
    canvas.onpointermove = e => {
      const p = this.ptr.get(e.pointerId); if (!p) return this.onHover && this.onHover(this.world(e)); if (this.dragging) { this.moved = true; this.onDrag(this.world(e)); return; }
      if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()], o = Math.hypot(a.x - b.x, a.y - b.y); p.x = e.clientX; p.y = e.clientY; const n = Math.hypot(a.x - b.x, a.y - b.y); this.zoom(n / o, (a.x + b.x) / 2, (a.y + b.y) / 2); this.moved = true; return; }
      if (this.noPan && this.noPan()) { p.x = e.clientX; p.y = e.clientY; return; }
      this.ox += e.clientX - p.x; this.oy += e.clientY - p.y; if (Math.abs(e.clientX - p.sx) + Math.abs(e.clientY - p.sy) > 5) this.moved = true; p.x = e.clientX; p.y = e.clientY; this.draw();
    };
    canvas.onpointerup = e => { this.ptr.delete(e.pointerId); if (this.dragging) { this.dragging = false; this.onDragEnd && this.onDragEnd(); return; } if (!this.moved && this.onTap) this.onTap(this.world(e), e); };
    canvas.onwheel = e => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); };
    new ResizeObserver(() => this.resize()).observe(wrap); MQ.addEventListener('change', () => this.draw()); this.resize();
  }
  resize() { const r = this.wrap.getBoundingClientRect(), k = devicePixelRatio || 1; this.w = r.width; this.h = r.height; this.canvas.width = r.width * k; this.canvas.height = r.height * k; this.canvas.style.width = r.width + 'px'; this.canvas.style.height = r.height + 'px'; this.k = k; this.draw(); }
  world(e) { const r = this.canvas.getBoundingClientRect(); return [(e.clientX - r.left - this.ox) / this.s, (e.clientY - r.top - this.oy) / this.s]; }
  zoom(f, cx, cy) { const r = this.canvas.getBoundingClientRect(), s = Math.min(4, Math.max(0.05, this.s * f)); f = s / this.s; cx -= r.left; cy -= r.top; this.ox = cx - (cx - this.ox) * f; this.oy = cy - (cy - this.oy) * f; this.s = s; this.draw(); }
  fit(pts, pad = 80, max = 4) {
    if (!pts.length) return; const I = this.insets ? this.insets() : { l: 0, t: 0, r: 0, b: 0 }, aw = Math.max(80, this.w - I.l - I.r), ah = Math.max(80, this.h - I.t - I.b);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    const p2 = Math.min(pad, aw / 4, ah / 4); this.s = Math.min(max, (aw - p2 * 2) / Math.max(1, x1 - x0), (ah - p2 * 2) / Math.max(1, y1 - y0));
    this.ox = I.l + aw / 2 - (x0 + x1) / 2 * this.s; this.oy = I.t + ah / 2 - (y0 + y1) / 2 * this.s; this.draw();
  }
  focus(p, zoom = 1) { const I = this.insets ? this.insets() : { l: 0, t: 0, r: 0, b: 0 }; this.s = Math.max(this.s, zoom); this.ox = I.l + (this.w - I.l - I.r) / 2 - p[0] * this.s; this.oy = I.t + (this.h - I.t - I.b) / 2 - p[1] * this.s; this.draw(); }
  draw() {
    if (this._f) return; this._f = requestAnimationFrame(() => { this._f = 0; this.paint(); });
  }
  paint() {
    const c = this.ctx, s = this.s, { roads, places, net } = this.d; c.setTransform(this.k, 0, 0, this.k, 0, 0);
    const dk = MQ.matches, PAL = dk ? DARK : CLASSES; c.fillStyle = dk ? '#1B2331' : '#F2EFE9'; c.fillRect(0, 0, this.w, this.h); c.save(); c.translate(this.ox, this.oy); c.scale(s, s); c.lineCap = c.lineJoin = 'round';
    const z = Math.pow(s, 0.55), order = ['path', 'service', 'street2', 'street4', 'arterial', 'highway', 'freeway'];
    const path = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
    const vis = roads.filter(r => r.pts && r.pts.length > 1 && (s > 0.12 || !['path', 'service'].includes(r.class)));
    for (const pass of [0, 1]) for (const cl of order) for (const r of vis) {
      if (r.class !== cl) continue; const K = PAL[cl] || PAL.street2, w = (K.w * z + 0.5) / s;
      if (pass === 0) { c.strokeStyle = K.e; c.lineWidth = w + 2.4 / s; path(r.pts); c.stroke(); }
      else {
        c.strokeStyle = K.c; c.lineWidth = w; path(r.pts); c.stroke();
        if (r.lanes >= 4 && s > 0.35) { c.strokeStyle = dk ? '#ffffff22' : cl === 'freeway' ? '#fff8' : '#D9B84F'; c.lineWidth = 1 / s; c.setLineDash([]); path(r.pts); c.stroke(); }
        if (r.lanes >= 3 && s > 0.6) { c.strokeStyle = dk ? '#ffffff1c' : '#C8CCD3'; c.lineWidth = 0.8 / s; c.setLineDash([6 / s, 6 / s]); path(r.pts); c.stroke(); c.setLineDash([]); }
      }
    }
    if (this.sel && this.sel.pts) { c.strokeStyle = 'rgba(10,132,255,.45)'; c.lineWidth = 18 / s; path(this.sel.pts); c.stroke(); }
    if (net && this.layers.net !== false) { // transit overlay (live data from the trip planner)
      for (const seg of net.segments || []) { const l = net.linesById[seg.line_id]; if (!l || !seg.pts || seg.pts.length < 2) continue; c.globalAlpha = .85; c.strokeStyle = l.color || '#2563EB'; c.lineWidth = 3.5 / Math.pow(s, .6) / 1.2 + 1 / s; path(seg.pts); c.stroke(); } c.globalAlpha = 1;
      if (s > 0.25) for (const st of net.stations) { c.beginPath(); c.arc(st.x, st.y, (st.type === 'stop' ? 3 : 5) / Math.pow(s, .8), 0, 7); c.fillStyle = dk ? '#111827' : '#fff'; c.fill(); c.lineWidth = 1.6 / s; c.strokeStyle = dk ? '#fff' : '#111'; c.stroke(); }
    }
    const RL = [].concat(this.layers.route || []); for (const R of RL) { c.strokeStyle = dk ? '#0B2A52' : '#fff'; c.lineWidth = (R.dash ? 7 : 9) / s; path(R.path); c.stroke(); } for (const R of RL) { c.strokeStyle = R.color || '#0A84FF'; c.lineWidth = (R.dash ? 4 : 6) / s; if (R.dash) c.setLineDash([0.1 / s, 8 / s]); path(R.path); c.stroke(); c.setLineDash([]); }
    c.restore();
    c.font = '600 11px Helvetica,Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const sp = p => [p[0] * s + this.ox, p[1] * s + this.oy];
    if (s > 0.45) for (const r of vis) { // street names along the road + route shields
      const i = r.pts.length >> 1, a = sp(r.pts[i - 1]), b = sp(r.pts[i]), len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 50 || !r.name) continue;
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]); if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
      c.save(); c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.rotate(ang); c.fillStyle = dk ? '#AEB8CC' : '#4B5563'; c.strokeStyle = dk ? '#1B2331dd' : '#fffd'; c.lineWidth = 3; c.strokeText(r.name, 0, 0); c.fillText(r.name, 0, 0); c.restore();
    }
    for (const r of vis) if (r.shield_ref && s > 0.18) { const m = sp(r.pts[Math.min(r.pts.length - 1, (r.pts.length >> 1) + 0)]); this.shield(c, m[0], m[1], r); }
    if (s > 0.3) for (const p of places) { const [x, y] = sp([p.x, p.y]), col = (CATS[p.category] || CATS.other)[0]; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); if (s > 0.8) { c.fillStyle = dk ? '#fff' : '#111'; c.strokeStyle = dk ? '#1B2331' : '#fff'; c.lineWidth = 3; c.textAlign = 'left'; c.strokeText(p.name, x + 11, y); c.fillText(p.name, x + 11, y); c.textAlign = 'center'; } }
    for (const m of this.layers.pins || []) { const [x, y] = sp(m.p); c.beginPath(); c.arc(x, y, 9, 0, 7); c.fillStyle = m.c; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
    this.onPaint && this.onPaint(c, sp);
  }
  shield(c, x, y, r) {
    const img = r.shield_img && this.img(r.shield_img);
    if (img && img.complete && img.naturalWidth) { c.drawImage(img, x - 14, y - 14, 28, 28); c.fillStyle = '#111'; c.font = '700 10px Helvetica'; c.fillText(r.shield_ref, x, y + 1); return; }
    c.fillStyle = r.class === 'freeway' ? '#1D4ED8' : '#fff'; c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x - 13, y - 10, 26, 20, 6); c.fill(); c.stroke();
    c.fillStyle = r.class === 'freeway' ? '#fff' : '#111'; c.font = '700 11px Helvetica'; c.fillText(r.shield_ref, x, y + 1); c.font = '600 11px Helvetica,Arial,sans-serif';
  }
  img(u) { const C = (this._imgs ||= {}); if (!C[u]) { const i = C[u] = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => this.draw(); i.src = u; } return C[u]; }
}
