{ // UV editor: a pane beside the 3D view. It edits the UV arrays of the selected polygon, so the model and every export follow.
const { UV, el, say, texOf, thumb, saveOut, clean, matOf, ui, st } = NUDV, $ = i => document.getElementById(i), pane = $('uv'), box = $('uvBox'), cv = box.querySelector('canvas'), g = cv.getContext('2d');
let d = null, ch = 0, bg = null, tool = 'select', weld = true, tris = null, group = null, isle = null, sel = new Uint8Array(0), view = { x: 0, y: 0, k: 300 }, dirty = true, fitted = false;
const undo = [], redo = [], uv = () => d.p.uv[ch], first = new WeakMap(); // first: UVs as they were opened
const texs = new Map(), poly = x => `${x.m.name || 'Mesh ' + x.mi}, polygon ${x.pi}`, picked = () => { const o = []; for (let i = 0; i < sel.length; i++) if (sel[i]) o.push(i); return o; };

// ---------- polygon ----------
function analyse() { // group: vertices that share a corner (same place, same UV). isle: connected pieces of the layout
  const p = d.p, u = uv(), n = p.nv, m = new Map(), up = new Int32Array(n).map((_, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; group = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], u[i * 2], u[i * 2 + 1]].map(v => Math.round(v * 4096)).join(); if (!m.has(k)) m.set(k, i); group[i] = m.get(k); up[f(i)] = f(group[i]); }
  for (let i = 0; i < p.idx.length; i += 3) { up[f(p.idx[i])] = f(p.idx[i + 1]); up[f(p.idx[i + 1])] = f(p.idx[i + 2]); } isle = Int32Array.from({ length: n }, (_, i) => f(i));
}
const layers = () => { // textures that can sit behind this UV set, with the scale the material applies
  const m = d.mat, P = m.params, S1 = { diffuse: P.NU_colorSamplerUV, normal: P.NU_normalSamplerAUV || P.NU_colorSamplerUV, blend: P.NU_normalSamplerBUV || P.NU_colorSampler2UV, diffuse2: P.NU_normalSamplerBUV || P.NU_colorSampler2UV };
  return m.textures.map((t, i) => ({ i, role: m.roles[i], t, x: texOf(d.md, t.id), s: S1[m.roles[i]] || [1, 1] })).filter(l => l.x && l.x.faces.length && !l.x.cube);
};
const second = r => r === 'blend' || r === 'diffuse2';
function sync() { // follow the selection in the 3D view
  if (pane.hidden) return; const s = ui.sel && NUDV.draws.includes(ui.sel) ? ui.sel : null; if (s === d && (!d || d.p.uv.length)) { if (!d) bars(); return; }
  d = s; ch = 0; bg = null; group = null; sel = new Uint8Array(d ? d.p.nv : 0); if (d && !d.p.uv.length) d = null; if (d) setSet(0, true); bars(); dirty = true;
}
function setSet(k) { ch = k; sel.fill(0); const u = uv(); if (!first.has(u)) first.set(u, u.slice()); const L = layers(); bg = L.find(l => second(l.role) === k > 0 && l.role !== 'normal') || L[0] || null; analyse(); fit(); bars(); dirty = true; }

// ---------- edits ----------
function commit(before) { const u = uv(); if (before.every((v, i) => v === u[i])) return; undo.push({ d, ch, a: before, b: u.slice() }); if (undo.length > 100) undo.shift(); redo.length = 0; touch(); analyse(); bars(); }
function touch() { (d.p.uvEdited ||= new Set()).add(ch); NUDV.setBuf(d, ch); dirty = true; nums(); }
function step(from, to, key) { const e = from.pop(); if (!e) return; to.push(e); if (!NUDV.draws.includes(e.d)) { const q = NUDV.draws.find(x => x.p === e.d.p); if (!q) return step(from, to, key); e.d = q; } if (!e.d.p.uv[e.ch] || e.d.p.uv[e.ch].length !== e.a.length) return step(from, to, key); /* the mesh was cut since */ if (e.d !== d) { NUDV.select(e.d); sync(); } if (e.ch !== ch) setSet(e.ch); uv().set(e[key]); touch(); analyse(); bars(); }
function edit(fn) { const l = picked(); if (!l.length) return say('Select some UV points first.'); const b = uv().slice(); fn(uv(), l, bounds(l)); commit(b); }
function bounds(l) { const u = uv(), b = [Infinity, Infinity, -Infinity, -Infinity]; for (const i of l) { b[0] = Math.min(b[0], u[i * 2]); b[1] = Math.min(b[1], u[i * 2 + 1]); b[2] = Math.max(b[2], u[i * 2]); b[3] = Math.max(b[3], u[i * 2 + 1]); } return b; }
const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], px = () => bg ? [bg.x.w * bg.s[0], bg.x.h * bg.s[1]] : [256, 256];
function map(u, l, src, fn) { for (const i of l) { const r = fn(src[i * 2], src[i * 2 + 1]); u[i * 2] = r[0]; u[i * 2 + 1] = r[1]; } }
function turn(u, l, src, c, a) { const [w, h] = px(), co = Math.cos(a), s = Math.sin(a); map(u, l, src, (x, y) => { const X = (x - c[0]) * w, Y = (y - c[1]) * h; return [c[0] + (X * co - Y * s) / w, c[1] + (X * s + Y * co) / h]; }); } // turns in pixels, so nothing shears on wide textures
const spread = () => { if (!weld || !group) return; const on = new Set(); for (let i = 0; i < sel.length; i++) if (sel[i]) on.add(group[i]); for (let i = 0; i < sel.length; i++) if (on.has(group[i])) sel[i] = 1; };
function pick(l, e) { if (!e.shiftKey && !e.ctrlKey && !e.metaKey) sel.fill(0); const v = e.ctrlKey || e.metaKey ? 0 : 1; for (const i of l) { sel[i] = v; if (weld) for (let j = 0; !v && j < sel.length; j++) if (group[j] === group[i]) sel[j] = 0; } if (v) spread(); changed(); }
function changed() { dirty = true; bars(); NUDV.redraw(); }

// ---------- drawing ----------
const X = u => view.x + u * view.k, Y = v => view.y + v * view.k * asp(), asp = () => { const [w, h] = px(); return Math.max(.05, Math.min(20, Math.abs(h / w) || 1)); }, U = x => (x - view.x) / view.k, V = y => (y - view.y) / view.k / asp();
function fit() { const w = box.clientWidth, h = box.clientHeight; if (!d || !w || !h) { fitted = false; return; } const l = picked(), b = bounds(l.length ? l : Array.from({ length: d.p.nv }, (_, i) => i)); if (!l.length) { b[0] = Math.min(b[0], 0); b[1] = Math.min(b[1], 0); b[2] = Math.max(b[2], 1); b[3] = Math.max(b[3], 1); } const a = asp(), W = Math.max(.02, b[2] - b[0]), H = Math.max(.02, b[3] - b[1]); view.k = Math.min((w - 48) / W, (h - 48) / H / a); view.x = w / 2 - (b[0] + b[2]) / 2 * view.k; view.y = h / 2 - (b[1] + b[3]) / 2 * view.k * a; fitted = true; dirty = true; }
function tile() { // one repeat of the texture; twice as large where it is mirrored
  const t = d.mat.textures[bg.i], k = bg.x.id + ':' + t.wrapS + t.wrapT; if (texs.has(bg.x) && texs.get(bg.x).k === k) return texs.get(bg.x).c; const s = thumb(bg.x), mx = t.wrapS === 2 ? 2 : 1, my = t.wrapT === 2 ? 2 : 1, c = el('canvas', { width: s.width * mx, height: s.height * my }), q = c.getContext('2d');
  for (let y = 0; y < my; y++) for (let x = 0; x < mx; x++) { q.setTransform(x ? -1 : 1, 0, 0, y ? -1 : 1, x ? c.width : 0, y ? c.height : 0); q.drawImage(s, 0, 0); } texs.set(bg.x, { k, c }); return c;
}
function draw() {
  const r = Math.min(2, devicePixelRatio || 1), w = box.clientWidth, h = box.clientHeight; if (cv.width !== (w * r | 0) || cv.height !== (h * r | 0)) { cv.width = w * r | 0; cv.height = h * r | 0; } g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = '#20282e'; g.fillRect(0, 0, w, h); $('uvNone').hidden = !!d; $('uvNone').textContent = d ? '' : ui.sel ? 'This polygon has no UVs.' : 'Click a surface in the 3D view to edit its UVs.'; $('uvInfo').textContent = ''; if (!d) return; if (!fitted) fit();
  if (bg) { const t = tile(), sx = view.k / bg.s[0] / bg.x.w, sy = view.k * asp() / bg.s[1] / bg.x.h, p = g.createPattern(t, 'repeat'); if (isFinite(sx) && isFinite(sy) && sx && sy) { p.setTransform(new DOMMatrix([sx, 0, 0, sy, view.x, view.y])); g.imageSmoothingEnabled = sx < 3; g.fillStyle = p; g.globalAlpha = .4; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.fillRect(X(0), Y(0), view.k / Math.abs(bg.s[0]), view.k * asp() / Math.abs(bg.s[1])); g.fillStyle = '#0004'; g.fillRect(0, 0, w, h); } }
  g.strokeStyle = '#fff6'; g.lineWidth = 1; g.beginPath(); if (view.k > 40) { for (let i = Math.floor(U(0)); i <= U(w); i++) { g.moveTo(X(i), 0); g.lineTo(X(i), h); } } if (view.k * asp() > 40) for (let i = Math.floor(V(0)); i <= V(h); i++) { g.moveTo(0, Y(i)); g.lineTo(w, Y(i)); } g.stroke();
  const u = uv(), ix = d.p.idx, a = new Path2D(), b = new Path2D(); for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) { const p = ix[i + k], q = ix[i + (k + 1) % 3], z = sel[p] && sel[q] ? b : a; z.moveTo(X(u[p * 2]), Y(u[p * 2 + 1])); z.lineTo(X(u[q * 2]), Y(u[q * 2 + 1])); }
  g.lineWidth = 2.5; g.strokeStyle = '#0009'; g.stroke(a); g.lineWidth = 1; g.strokeStyle = '#e8f6ff'; g.stroke(a); g.lineWidth = 2; g.strokeStyle = '#ff8c1a'; g.stroke(b);
  const dots = (on, s, c) => { g.fillStyle = c; for (let i = 0; i < d.p.nv; i++) if (sel[i] === on) { const x = X(u[i * 2]), y = Y(u[i * 2 + 1]); if (x > -9 && y > -9 && x < w + 9 && y < h + 9) g.fillRect(x - s / 2, y - s / 2, s, s); } }; let e = 0, m = 0; for (let i = 0; i < ix.length; i += 3 * Math.ceil(ix.length / 900)) { e += Math.hypot(X(u[ix[i] * 2]) - X(u[ix[i + 1] * 2]), Y(u[ix[i] * 2 + 1]) - Y(u[ix[i + 1] * 2 + 1])); m++; }
  const size = Math.max(0, Math.min(6, e / Math.max(1, m) / 6)); if (size > 1.6) dots(0, size, '#fff'); dots(1, Math.max(3, size + 1.5), '#ff8c1a'); // points shrink away when they would hide the lines
  if (drag && drag.box) { g.fillStyle = '#4fb9dc33'; g.strokeStyle = '#4fb9dc'; g.lineWidth = 1; const q = drag.box; g.fillRect(q[0], q[1], q[2] - q[0], q[3] - q[1]); g.strokeRect(q[0], q[1], q[2] - q[0], q[3] - q[1]); }
  const n = sel.reduce((s, v) => s + v, 0); $('uvInfo').textContent = drag && drag.note || (n ? `${n.toLocaleString()} of ${d.p.nv.toLocaleString()} points selected` : `${d.p.nv.toLocaleString()} points`);
}
(function loop() { if (!pane.hidden && (dirty || box.clientWidth !== loop.w || box.clientHeight !== loop.h)) { if (box.clientWidth !== loop.w || box.clientHeight !== loop.h) { if (!loop.w) fitted = false; loop.w = box.clientWidth; loop.h = box.clientHeight; } dirty = false; draw(); } requestAnimationFrame(loop); })();

// ---------- mouse, touch and keys ----------
let drag = null, space = false; const ptr = new Map(), xy = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
const hit = ([x, y]) => { const u = uv(); let best = -1, bd = 100; for (let i = 0; i < d.p.nv; i++) { const q = (X(u[i * 2]) - x) ** 2 + (Y(u[i * 2 + 1]) - y) ** 2 - (sel[i] ? 4 : 0); if (q < bd) { bd = q; best = i; } } return best; };
const inside = ([x, y]) => { const u = uv(), ix = d.p.idx, a = U(x), b = V(y); for (let i = 0; i < ix.length; i += 3) { const p = [0, 1, 2].map(k => [u[ix[i + k] * 2], u[ix[i + k] * 2 + 1]]), s = [0, 1, 2].map(k => { const A = p[k], B = p[(k + 1) % 3]; return (B[0] - A[0]) * (b - A[1]) - (B[1] - A[1]) * (a - A[0]); }); if (s.every(v => v >= 0) || s.every(v => v <= 0)) return ix[i]; } return -1; };
function zoom([x, y], k) { const u = U(x), v = V(y); view.k = Math.max(4, Math.min(200000, view.k * k)); view.x = x - u * view.k; view.y = y - v * view.k * asp(); dirty = true; }
cv.addEventListener('pointerdown', e => {
  if (!d) return; cv.setPointerCapture(e.pointerId); cv.focus({ preventScroll: true }); const p = xy(e); ptr.set(e.pointerId, p); if (ptr.size > 1) { if (drag && drag.src) { uv().set(drag.src); touch(); } drag = { pan: 1, pinch: 0 }; return; }
  if (e.button || space) { drag = { pan: 1 }; return; } const h = hit(p), mod = e.shiftKey || e.ctrlKey || e.metaKey, l = picked();
  if (tool === 'select' && !(h >= 0 && sel[h] && !mod)) { drag = { p, h, from: p }; return; }
  if (tool !== 'select' && !l.length) { if (h < 0) { drag = { p, h, from: p }; return; } pick([h], e); }
  drag = { p, h, from: p, src: uv().slice(), l: picked(), act: tool === 'select' ? 'move' : tool }; drag.c = mid(bounds(drag.l)); drag.b = bounds(drag.l);
});
cv.addEventListener('pointermove', e => {
  if (!drag || !ptr.has(e.pointerId)) return; const p = xy(e), o = ptr.get(e.pointerId); ptr.set(e.pointerId, p);
  if (drag.pan) { const n = ptr.size; if (n > 1) { const [a, b] = [...ptr.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.pinch) zoom([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q / drag.pinch); drag.pinch = q; } view.x += (p[0] - o[0]) / n; view.y += (p[1] - o[1]) / n; dirty = true; return; }
  if (!drag.on && Math.hypot(p[0] - drag.p[0], p[1] - drag.p[1]) < 4) return; drag.on = true; dirty = true;
  if (!drag.act) { drag.box = [Math.min(p[0], drag.p[0]), Math.min(p[1], drag.p[1]), Math.max(p[0], drag.p[0]), Math.max(p[1], drag.p[1])]; return; }
  const u = uv(), { src, l, c } = drag, [W, H] = px(), snap = e.ctrlKey || e.metaKey;
  if (drag.act === 'move') { let x = U(p[0]) - U(drag.p[0]), y = V(p[1]) - V(drag.p[1]); if (e.shiftKey) Math.abs(p[0] - drag.p[0]) > Math.abs(p[1] - drag.p[1]) ? y = 0 : x = 0; if (snap) { x = Math.round(x * W) / W; y = Math.round(y * H) / H; } map(u, l, src, (a, b) => [a + x, b + y]); drag.note = `Move U ${x.toFixed(4)}, V ${y.toFixed(4)} (${(x * W).toFixed(1)}, ${(y * H).toFixed(1)} px)`; }
  else if (drag.act === 'rotate') { const at = q => Math.atan2(q[1] - Y(c[1]), q[0] - X(c[0])); let a = at(p) - at(drag.p); if (snap || e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); turn(u, l, src, c, a); drag.note = `Rotate ${(((a * 180 / Math.PI) % 360 + 540) % 360 - 180).toFixed(1)}°`; }
  else { const s = [0, 1].map(k => { const o0 = k ? drag.p[1] - Y(c[1]) : drag.p[0] - X(c[0]), o1 = k ? p[1] - Y(c[1]) : p[0] - X(c[0]); return Math.abs(o0) < 6 ? 1 : o1 / o0; }), r = Math.max(8, Math.hypot(drag.p[0] - X(c[0]), drag.p[1] - Y(c[1]))); let f = e.shiftKey ? s : Array(2).fill(Math.max(0, 1 + ((p[0] - drag.p[0]) * (drag.p[0] >= X(c[0]) ? 1 : -1) + (p[1] - drag.p[1]) * (drag.p[1] >= Y(c[1]) ? 1 : -1)) / r)); if (snap) f = f.map(v => Math.round(v * 10) / 10); map(u, l, src, (a, b) => [c[0] + (a - c[0]) * f[0], c[1] + (b - c[1]) * f[1]]); drag.note = `Scale ${f[0].toFixed(3)}${f[0] === f[1] ? '' : ' × ' + f[1].toFixed(3)}`; }
  touch();
});
const up = e => {
  if (!ptr.delete(e.pointerId) || !drag) return; const q = drag; if (q.pan) { if (!ptr.size) drag = null; else q.pinch = 0; return; } drag = null; dirty = true; if (e.type === 'pointercancel') { if (q.src) { uv().set(q.src); touch(); } return; }
  if (q.act && q.on) return commit(q.src); if (q.box) { const u = uv(), l = []; for (let i = 0; i < d.p.nv; i++) { const x = X(u[i * 2]), y = Y(u[i * 2 + 1]); if (x >= q.box[0] && x <= q.box[2] && y >= q.box[1] && y <= q.box[3]) l.push(i); } return pick(l, e); }
  pick(q.h >= 0 ? [q.h] : [], e);
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('dblclick', e => { if (!d) return; const h = hit(xy(e)), i = h >= 0 ? h : inside(xy(e)); if (i >= 0) pick(Array.from(isle.keys()).filter(j => isle[j] === isle[i]), e); });
cv.addEventListener('wheel', e => { e.preventDefault(); if (d) zoom(xy(e), Math.exp(-e.deltaY * .0014)); }, { passive: false });
const all = () => { sel.fill(1); changed(); }, none = () => { sel.fill(0); changed(); }, island = () => { const on = new Set(picked().map(i => isle[i])); if (!on.size) return say('Select a point first.'); for (let i = 0; i < sel.length; i++) sel[i] = +on.has(isle[i]); changed(); };
cv.addEventListener('keydown', e => {
  if (!d) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, t = { b: 'select', g: 'move', r: 'rotate', s: 'scale' }[k]; let ok = true;
  if (c && k === 'z') e.shiftKey ? step(redo, undo, 'b') : step(undo, redo, 'a'); else if (c && k === 'y') step(redo, undo, 'b'); else if (k === 'a' && (c || !e.altKey)) all(); else if (c) ok = false; else if (t) { tool = t; bars(); } else if (k === 'l') island(); else if (k === 'f') fit(); else if (k === ' ') space = true;
  else if (k === 'escape') { if (drag && drag.src) { uv().set(drag.src); drag = null; touch(); } else none(); }
  else if (k.startsWith('arrow')) { const [W, H] = px(), n = e.shiftKey ? 10 : 1, v = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (picked().length) edit((u, l) => map(u, l, u, (a, b) => [a + v[0] * n / W, b + v[1] * n / H])); } else ok = false;
  if (ok) { e.preventDefault(); e.stopPropagation(); }
});
cv.addEventListener('keyup', e => { if (e.key === ' ') space = false; }); cv.addEventListener('blur', () => space = false);

// ---------- controls ----------
const btn = (t, title, fn, p = {}) => el('button', { textContent: t, title, onclick: () => { fn(); cv.focus({ preventScroll: true }); }, ...p }), NUM = {};
function nums() { if (!d || !NUM.u) return; const l = picked(), b = l.length ? bounds(l) : null, v = b && { u: mid(b)[0], v: mid(b)[1], w: b[2] - b[0], h: b[3] - b[1] }; for (const k of 'uvwh') { NUM[k].disabled = !b; if (document.activeElement !== NUM[k]) NUM[k].value = b ? +v[k].toFixed(4) : ''; } }
function setNum(k, s) { const x = parseFloat(s); if (!Number.isFinite(x)) return nums(); edit((u, l, b) => { const c = mid(b); if (k === 'u' || k === 'v') { const i = +(k === 'v'); map(u, l, u, (a, q) => i ? [a, q + x - c[1]] : [a + x - c[0], q]); } else { const i = +(k === 'h'), o = b[2 + i] - b[i]; if (o < 1e-9) return say('These points are in line, so they cannot be stretched.'); map(u, l, u, (a, q) => i ? [a, c[1] + (q - c[1]) * x / o] : [c[0] + (a - c[0]) * x / o, q]); } }); }
function bars() {
  const top = [el('h2', { textContent: d ? poly(d) : 'UV editor', title: d ? poly(d) : '' })], L = d ? layers() : [], names = { diffuse: 'Diffuse', normal: 'Normal map', blend: 'Second layer', diffuse2: 'Diffuse 2' };
  if (d && d.p.uv.length > 1) top.push(el('select', { 'aria-label': 'UV set', onchange: e => setSet(+e.target.value) }, ...d.p.uv.map((_, i) => el('option', { value: i, textContent: 'UV set ' + (i + 1), selected: i === ch }))));
  if (L.length) top.push(el('select', { 'aria-label': 'Texture behind the UVs', onchange: e => { bg = L[+e.target.value] || null; fit(); dirty = true; } }, ...L.map((l, i) => el('option', { value: i, textContent: `${names[l.role] || l.role} ${S4.hex(l.t.id)}`, selected: bg && bg.i === l.i })), el('option', { value: -1, textContent: 'No texture', selected: !bg })));
  top.push(btn('Close', 'Close the UV editor', () => open(false)));
  if (d) { top.push(el('span', { className: 'grow' })); for (const [k, t, h] of [['select', 'Select', 'Click a point or drag a box (B). Shift adds, Ctrl removes. Double-click takes a whole piece.'], ['move', 'Move', 'Drag to move the selection (G). Shift keeps one direction, Ctrl snaps to pixels.'], ['rotate', 'Rotate', 'Drag around the centre (R). Ctrl snaps to 15°.'], ['scale', 'Scale', 'Drag away from the centre (S). Shift stretches each direction separately.']]) top.push(btn(t, h, () => { tool = k; bars(); }, { 'aria-pressed': String(tool === k) })); top.push(btn('Undo', 'Ctrl+Z', () => step(undo, redo, 'a'), { disabled: !undo.length }), btn('Redo', 'Ctrl+Y', () => step(redo, undo, 'b'), { disabled: !redo.length })); }
  $('uvTop').replaceChildren(...top); const b = $('uvBot'); if (!d) { b.replaceChildren(); NUM.u = null; return; }
  const n = sel.some(v => v), q = { disabled: !n }, f = (k, t, h) => el('label', { title: h }, t, NUM[k] = el('input', { type: 'number', step: .01, onchange: e => setNum(k, e.target.value) }));
  const kids = [btn('All', 'Select every point (A)', all), btn('Piece', 'Grow the selection to whole connected pieces (L)', island, q), btn('Fit view', 'Show the selection, or everything (F)', fit), el('label', { title: 'Points that share a corner on the model move together' }, el('input', { type: 'checkbox', checked: weld, onchange: e => { weld = e.target.checked; spread(); changed(); } }), 'Keep corners joined'), el('span', { className: 'grow' }),
    f('u', 'U', 'Centre of the selection, left to right'), f('v', 'V', 'Centre of the selection, top to bottom'), f('w', 'W', 'Width of the selection'), f('h', 'H', 'Height of the selection'), el('span', { className: 'grow' }),
    btn('↺ 90°', 'Turn left', () => edit((u, l, b) => turn(u, l, u.slice(), mid(b), -Math.PI / 2)), { ...q, 'aria-label': 'Turn left 90 degrees' }), btn('↻ 90°', 'Turn right', () => edit((u, l, b) => turn(u, l, u.slice(), mid(b), Math.PI / 2)), { ...q, 'aria-label': 'Turn right 90 degrees' }), btn('Flip U', 'Mirror left to right', () => edit((u, l, b) => map(u, l, u, (x, y) => [b[0] + b[2] - x, y])), q), btn('Flip V', 'Mirror top to bottom', () => edit((u, l, b) => map(u, l, u, (x, y) => [x, b[1] + b[3] - y])), q),
    btn('Fit to texture', 'Stretch the selection over one whole texture', () => edit((u, l, b) => { const w = 1 / (bg ? bg.s[0] : 1), h = 1 / (bg ? bg.s[1] : 1); if (b[2] - b[0] < 1e-9 || b[3] - b[1] < 1e-9) return say('These points are in line, so they cannot be stretched.'); map(u, l, u, (x, y) => [(x - b[0]) / (b[2] - b[0]) * w, (y - b[1]) / (b[3] - b[1]) * h]); }), q), btn('Snap to pixels', 'Round each point to the nearest texture pixel', () => edit((u, l) => { const [W, H] = px(); map(u, l, u, (x, y) => [Math.round(x * W) / W, Math.round(y * H) / H]); }), q),
    btn('Reset', 'Put this UV set back as it was in the file', () => { const u = uv(), o = first.get(u), b = u.slice(); u.set(o); commit(b); }, { disabled: uv().every((v, i) => v === first.get(uv())[i]) }), btn('Save .nud', 'Save this model’s .nud with the new UVs. Your original file is not changed.', saveNud), btn('Save layout PNG', 'Save the UV lines as a PNG to paint over', savePic)];
  b.replaceChildren(...kids); nums();
}
async function save(folder, files) { try { say(await saveOut(folder, files)); } catch (x) { say('Could not save: ' + (x && x.message || x), 0); } }
function saveNud() { const md = d.md; return save(clean(md.name) + '_nud', [{ name: clean(md.stem) + '.nud', data: NUDV.nudOf(md) }]); }
async function savePic() { const k = bg ? Math.max(1, Math.ceil(1024 / Math.max(bg.x.w, bg.x.h))) : 4, w = (bg ? bg.x.w : 256) * k, h = (bg ? bg.x.h : 256) * k, s = bg ? bg.s : [1, 1], c = el('canvas', { width: w, height: h }), q = c.getContext('2d'), u = uv(), ix = d.p.idx; q.beginPath(); // repeats are folded back onto the one texture you paint
  for (let i = 0; i < ix.length; i += 3) { const t = [0, 1, 2].map(j => [u[ix[i + j] * 2] * s[0], u[ix[i + j] * 2 + 1] * s[1]]), lo = [0, 1].map(k => Math.floor(Math.min(...t.map(p => p[k])) + 1e-4)), hi = [0, 1].map(k => Math.min(lo[k] + 12, Math.ceil(Math.max(...t.map(p => p[k])) - 1e-4) - 1)); for (let y = lo[1]; y <= Math.max(lo[1], hi[1]); y++) for (let x = lo[0]; x <= Math.max(lo[0], hi[0]); x++) { t.forEach((p, n) => q[n ? 'lineTo' : 'moveTo']((p[0] - x) * w, (p[1] - y) * h)); q.closePath(); } }
  q.lineJoin = 'round'; q.strokeStyle = '#000'; q.lineWidth = Math.max(3, w / 400); q.stroke(); q.strokeStyle = '#fff'; q.lineWidth = Math.max(1, w / 1024); q.stroke(); const b = await new Promise(r => c.toBlob(r, 'image/png')); return save(clean(d.md.name) + '_uv', [{ name: clean(`${d.m.name || 'mesh' + d.mi}_${d.pi}_uv${ch + 1}`) + '.png', data: new Uint8Array(await b.arrayBuffer()) }]); }
function open(on = pane.hidden) { pane.hidden = !on; pane.parentElement.classList.toggle('split', on); $('uvOn').checked = on; if (on) { d = null; fitted = false; bars(); sync(); } NUDV.redraw(); dirty = true; }
$('uvOn').onchange = e => open(e.target.checked);
Object.assign(UV, { open, sync, marks: () => { if (pane.hidden || !d || d.p.skinned) return []; const W = matOf(d), o = [], l = picked(); if (l.length > 3000 || l.length === d.p.nv) return []; for (const i of l) o.push(S4.M.pt(W, [d.p.pos[i * 3], d.p.pos[i * 3 + 1], d.p.pos[i * 3 + 2]])); return o; }, state: () => ({ d, ch, tool, n: picked().length, sel, view, bg, undo: undo.length, X, Y }), run: { all, none, island, pick: l => pick(l, {}), edit, turn, setNum } });
}
