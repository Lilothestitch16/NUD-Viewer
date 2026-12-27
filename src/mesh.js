// Mesh editing: pure operations on polygons as parseNUD gives them. Works in the browser and in Node.
(function (G) {
'use strict';
const S = G.S4 || require('./formats.js'), M = S.M, MAX = 65535;
const PER = [['pos', 3], ['nrm', 3], ['tan', 4], ['bit', 4], ['col', 4], ['bi', 4], ['bw', 4]];
const copyMat = m => ({ ...m, params: Object.fromEntries(Object.entries(m.params).map(([k, v]) => [k, v.slice()])), textures: m.textures.map(t => ({ ...t })) });
function take(p, verts, idx) { // a polygon with only these vertices, in this order. idx already counts in the new order
  const o = { ...p, nv: verts.length, idx: Uint16Array.from(idx), uv: p.uv.map(u => { const a = new Float32Array(verts.length * 2); verts.forEach((v, i) => { a[i * 2] = u[v * 2]; a[i * 2 + 1] = u[v * 2 + 1]; }); return a; }) }; delete o.uvEdited;
  for (const [k, n] of PER) { const s = p[k], a = new s.constructor(verts.length * n); verts.forEach((v, i) => { for (let c = 0; c < n; c++) a[i * n + c] = s[v * n + c]; }); o[k] = a; } return o;
}
const clone = p => ({ ...take(p, Array.from({ length: p.nv }, (_, i) => i), p.idx), materials: p.materials.map(copyMat) });
function faces(p, keep) { // only the triangles keep(f) says yes to, without unused vertices
  const map = new Map(), verts = [], idx = []; for (let f = 0; f < p.idx.length / 3; f++) if (keep(f)) for (let k = 0; k < 3; k++) { const v = p.idx[f * 3 + k]; if (!map.has(v)) { map.set(v, verts.length); verts.push(v); } idx.push(map.get(v)); } return take(p, verts, idx);
}
function places(p) { // vertices in the same place share a number: a corner is stored once for every UV or normal it has
  const m = new Map(), g = new Int32Array(p.nv); let r = 1e-9; for (const v of p.pos) r = Math.max(r, Math.abs(v)); const q = 1e6 / r; for (let i = 0; i < p.nv; i++) { const k = Math.round(p.pos[i * 3] * q) + ',' + Math.round(p.pos[i * 3 + 1] * q) + ',' + Math.round(p.pos[i * 3 + 2] * q); if (!m.has(k)) m.set(k, i); g[i] = m.get(k); } return g;
}
function pieces(p, g = places(p)) { // connected parts -> a number for each vertex
  const up = Int32Array.from({ length: p.nv }, (_, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < p.nv; i++) up[f(i)] = f(g[i]); for (let i = 0; i < p.idx.length; i += 3) { up[f(p.idx[i])] = f(p.idx[i + 1]); up[f(p.idx[i + 1])] = f(p.idx[i + 2]); } return Int32Array.from({ length: p.nv }, (_, i) => f(i));
}
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, det3 = m => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
const normalMat = A => { const i = M.inv(A); return [i[0], i[4], i[8], 0, i[1], i[5], i[9], 0, i[2], i[6], i[10], 0, 0, 0, 0, 1]; }; // inverse transpose
function transform(p, matAt, on) { // new positions, normals and tangents. matAt(i): 4x4 matrix in the polygon's own space; on(i): which vertices
  const pos = p.pos.slice(), nrm = p.nrm.slice(), tan = p.tan.slice(), bit = p.bit.slice(); let last = null, N = null;
  for (let i = 0; i < p.nv; i++) { if (on && !on(i)) continue; const A = matAt(i); if (A !== last) { last = A; N = normalMat(A); } pos.set(M.pt(A, pos.subarray(i * 3, i * 3 + 3)), i * 3); const n = nrm.subarray(i * 3, i * 3 + 3); if (n[0] || n[1] || n[2]) nrm.set(unit(M.dir(N, n)), i * 3);
    if (p.hasTan) for (const a of [tan, bit]) { const t = a.subarray(i * 4, i * 4 + 3), l = Math.hypot(...t); if (l) a.set(unit(M.dir(A, t)).map(x => x * l), i * 4); } }
  return { pos, nrm, tan, bit };
}
function flip(p, on = () => true) { // turn triangles round. Vertices shared with triangles that stay get a copy
  const F = p.idx.length / 3, stay = new Set(), idx = Array.from(p.idx), verts = Array.from({ length: p.nv }, (_, i) => i), twin = new Map(); for (let f = 0; f < F; f++) if (!on(f)) for (let k = 0; k < 3; k++) stay.add(p.idx[f * 3 + k]);
  const turned = new Set(); for (let f = 0; f < F; f++) if (on(f)) { const t = [0, 1, 2].map(k => { const v = p.idx[f * 3 + k]; if (!stay.has(v)) { turned.add(v); return v; } if (!twin.has(v)) { twin.set(v, verts.length); turned.add(verts.length); verts.push(v); } return twin.get(v); }); idx[f * 3] = t[0]; idx[f * 3 + 1] = t[2]; idx[f * 3 + 2] = t[1]; }
  if (verts.length > MAX) throw Error('That would need more than 65,535 vertices in one object.'); const o = take(p, verts, idx); for (const v of turned) for (let c = 0; c < 3; c++) o.nrm[v * 3 + c] *= -1; return o;
}
function normals(p, on, g = places(p)) { // normals from the triangles. Corners that were sharp (two normals in one place) stay sharp
  const nrm = p.nrm.slice(), key = i => g[i] + ':' + [0, 1, 2].map(c => Math.round(p.nrm[i * 3 + c] * 50)).join(), keys = Array.from({ length: p.nv }, (_, i) => key(i)), sum = new Map();
  for (let i = 0; i < p.idx.length; i += 3) { const [a, b, c] = [p.idx[i], p.idx[i + 1], p.idx[i + 2]], P = v => p.pos.subarray(v * 3, v * 3 + 3), A = P(a), B = P(b), C = P(c), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; // longer for bigger triangles, so they count for more
    for (const k of new Set([keys[a], keys[b], keys[c]])) { const s = sum.get(k) || [0, 0, 0]; for (let q = 0; q < 3; q++) s[q] += n[q]; sum.set(k, s); } }
  for (let i = 0; i < p.nv; i++) { if (on && !on(i)) continue; const s = sum.get(keys[i]); if (s && Math.hypot(...s) > 1e-12) nrm.set(unit(s), i * 3); } return nrm;
}
function smooth(p, on, g = places(p)) { const q = { ...p, nrm: new Float32Array(p.nv * 3) }, n = normals(q, null, g), o = p.nrm.slice(); for (let i = 0; i < p.nv; i++) if (!on || on(i)) o.set(n.subarray(i * 3, i * 3 + 3), i * 3); return o; }
function weld(p, dist, on) { // pull vertices within dist of each other together, drop triangles that collapse, and store equal vertices once
  const pos = p.pos.slice(), cell = Math.max(dist, 1e-9), grid = new Map(), K = (x, y, z) => x + ',' + y + ',' + z, c = i => [0, 1, 2].map(k => Math.floor(pos[i * 3 + k] / cell)); let moved = 0;
  for (let i = 0; i < p.nv; i++) { if (on && !on(i)) continue; const [x, y, z] = c(i); let hit = -1; for (let a = -1; a < 2 && hit < 0; a++) for (let b = -1; b < 2 && hit < 0; b++) for (let d = -1; d < 2 && hit < 0; d++) for (const j of grid.get(K(x + a, y + b, z + d)) || []) if (Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]) <= dist) { hit = j; break; } if (hit < 0) { const k = K(x, y, z); grid.has(k) ? grid.get(k).push(i) : grid.set(k, [i]); } else if ([0, 1, 2].some(k => pos[i * 3 + k] !== pos[hit * 3 + k])) { moved++; for (let k = 0; k < 3; k++) pos[i * 3 + k] = pos[hit * 3 + k]; } }
  const q = { ...p, pos }, same = new Map(), to = new Int32Array(p.nv); for (let i = 0; i < p.nv; i++) { const k = PER.map(([n, w]) => Array.from(q[n].subarray(i * w, i * w + w)).join()).join('|') + p.uv.map(u => u[i * 2] + ',' + u[i * 2 + 1]).join('|'); if (!same.has(k)) same.set(k, i); to[i] = same.get(k); }
  q.idx = p.idx.map(v => to[v]); const g = places(q), o = faces(q, f => { const [a, b, d] = [0, 1, 2].map(k => g[q.idx[f * 3 + k]]); return a !== b && b !== d && a !== d; }); return { p: o, moved, gone: (p.idx.length - o.idx.length) / 3 };
}
function join(list) { // several polygons into one, with the material of the first. Splits when one object cannot hold them
  const out = []; let run = [], n = 0; const done = () => { if (!run.length) return; const a = run[0], uvN = Math.max(...run.map(p => p.uv.length)), nv = run.reduce((s, p) => s + p.nv, 0), o = { ...a, nv, uv: Array.from({ length: uvN }, () => new Float32Array(nv * 2)), hasTan: run.every(p => p.hasTan), hasNrm: run.some(p => p.hasNrm), hasCol: run.some(p => p.hasCol), materials: a.materials.map(copyMat) }; delete o.uvEdited; for (const [k, w] of PER) o[k] = new a[k].constructor(nv * w); const idx = []; let at = 0;
    for (const p of run) { for (const [k, w] of PER) o[k].set(p[k], at * w); o.uv.forEach((u, k) => { const s = p.uv[k] || p.uv[0]; if (s) u.set(s, at * 2); }); for (const v of p.idx) idx.push(v + at); at += p.nv; } o.idx = Uint16Array.from(idx);
    o.vertSize = o.vertSize & 0xF0 | (o.hasTan ? a.vertSize & 15 : [7].includes(a.vertSize & 15) ? 6 : [2, 3].includes(a.vertSize & 15) ? 1 : o.hasNrm && !(a.vertSize & 15) ? 6 : a.vertSize & 15); o.uvSize = uvN << 4 | (run.find(p => p.uvSize & 14) || a).uvSize & 14 | +run.some(p => p.uvSize & 1); out.push(o); run = []; n = 0; };
  for (const p of list) { if (n + p.nv > MAX || run.reduce((s, q) => s + q.idx.length, p.idx.length) > MAX) done(); run.push(p); n += p.nv; } done(); return out;
}
// Vertex colours are kept as 0 to 1 with 127 of 255 as neutral. w(i): how much of vertex i changes. c: { rgb, a (either may be null), mul: tint what is there instead of replacing it }
function recolour(p, w, c, col = p.col.slice()) { const q = x => Math.round(Math.max(0, Math.min(1, x)) * 255) / 255, one = (i, k, v) => { const o = col[i * 4 + k], t = c.mul ? o * v * 255 / 127 : v; return t; };
  for (let i = 0; i < p.nv; i++) { const f = w(i); if (!f) continue; const go = (k, v) => { const o = col[i * 4 + k], t = Math.max(0, Math.min(1, one(i, k, v))); let n = q(o + (t - o) * f); if (f < 1 && Math.abs(n - o) < 1 / 512 && Math.abs(t - o) > 1 / 512) n = q(o + Math.sign(t - o) / 255); /* a soft brush still gets there */ col[i * 4 + k] = n; }; if (c.rgb) for (let k = 0; k < 3; k++) go(k, c.rgb[k]); if (c.a !== null && c.a !== undefined) go(3, c.a); } return col; }
function detach(p, on) { // points shared by chosen and other triangles are doubled, so that a colour can end at the edge
  const F = p.idx.length / 3, inn = new Uint8Array(p.nv), out = new Uint8Array(p.nv); for (let f = 0; f < F; f++) for (let k = 0; k < 3; k++) (on(f) ? inn : out)[p.idx[f * 3 + k]] = 1; const verts = Array.from({ length: p.nv }, (_, i) => i), to = new Map(); for (let i = 0; i < p.nv; i++) if (inn[i] && out[i]) { to.set(i, verts.length); verts.push(i); } if (!to.size) return p; if (verts.length > MAX) throw Error('This object has too many points for a sharp edge. Split it first, or turn Sharp edge off.');
  return take(p, verts, Array.from(p.idx, (v, i) => on(i / 3 | 0) && to.has(v) ? to.get(v) : v)); }
// Tangents from the UVs, the way the game's own files have them: tan runs along +U, bit against +V
function tangents(p) { const T = new Float64Array(p.nv * 3), B = new Float64Array(p.nv * 3), uv = p.uv[0], at = i => [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]], tan = new Float32Array(p.nv * 4), bit = new Float32Array(p.nv * 4);
  for (let f = 0; f < p.idx.length; f += 3) { const [a, b, c] = [p.idx[f], p.idx[f + 1], p.idx[f + 2]], A = at(a), P = at(b).map((x, k) => x - A[k]), Q = at(c).map((x, k) => x - A[k]), u1 = uv[b * 2] - uv[a * 2], v1 = uv[b * 2 + 1] - uv[a * 2 + 1], u2 = uv[c * 2] - uv[a * 2], v2 = uv[c * 2 + 1] - uv[a * 2 + 1], d = Math.sign(u1 * v2 - u2 * v1); if (!d) continue; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) { T[i * 3 + k] += d * (P[k] * v2 - Q[k] * v1); B[i * 3 + k] -= d * (Q[k] * u1 - P[k] * u2); } }
  for (let i = 0; i < p.nv; i++) { const n = [p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]]; for (const [S, O, e] of [[T, tan, 0], [B, bit, 1]]) { let t = [S[i * 3], S[i * 3 + 1], S[i * 3 + 2]]; const k = t[0] * n[0] + t[1] * n[1] + t[2] * n[2]; t = t.map((x, c) => x - n[c] * k); let l = Math.hypot(...t); if (l < 1e-12) { const x = Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 1, 0], u = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]]; t = e ? [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]] : u; l = Math.hypot(...t) || 1; } O.set([t[0] / l, t[1] / l, t[2] / l, 1], i * 4); } } return { tan, bit }; }
const matKey = m => JSON.stringify([m.flags, m.src, m.dst, m.alphaTest, m.alphaFunc, m.refAlpha, m.cull, m.zBias, m.textures.map(t => [t.id, t.wrapS, t.wrapT]), Object.entries(m.params).filter(([k]) => k !== 'NU_materialHash')]);
function toSkin(p, bone, rest) { // a part that hangs on one bone, as a weighted part that moves exactly the same
  const t = transform(p, () => rest), o = { ...p, ...t, skinned: true, bi: new Uint16Array(p.nv * 4), bw: new Float32Array(p.nv * 4), vertSize: p.vertSize & 15 | 0x40 }; for (let i = 0; i < p.nv; i++) { o.bi[i * 4] = bone; o.bw[i * 4] = 1; } return o;
}
function sphere(m) { const lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0]; for (const p of m.polys) for (let i = 0; i < p.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p.pos[i]); hi[i % 3] = Math.max(hi[i % 3], p.pos[i]); } if (!(lo[0] <= hi[0])) return; const c = lo.map((v, k) => (v + hi[k]) / 2); let r = 0; for (const p of m.polys) for (let i = 0; i < p.pos.length; i += 3) r = Math.max(r, Math.hypot(p.pos[i] - c[0], p.pos[i + 1] - c[1], p.pos[i + 2] - c[2])); m.sphere = [...c, r]; m.centre = c; }
const API = { MAX, clone, copyMat, take, faces, places, pieces, transform, flip, normals, smooth, weld, join, matKey, tangents, recolour, detach, toSkin, sphere, det3 };
if (typeof module !== 'undefined') module.exports = API; G.S4M = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
