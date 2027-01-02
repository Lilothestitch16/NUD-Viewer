// Parsers for Smash 4 (Wii U) stage files. Works in the browser and in Node.
(function (G) {
'use strict';
const td = new TextDecoder('latin1');
class R { // big/little endian reader
  constructor(u8, le) { this.b = u8; this.v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); this.p = 0; this.le = !!le; }
  u8() { return this.b[this.p++]; }
  u16() { const x = this.v.getUint16(this.p, this.le); this.p += 2; return x; }
  s16() { const x = this.v.getInt16(this.p, this.le); this.p += 2; return x; }
  u32() { const x = this.v.getUint32(this.p, this.le); this.p += 4; return x; }
  s32() { const x = this.v.getInt32(this.p, this.le); this.p += 4; return x; }
  f32() { const x = this.v.getFloat32(this.p, this.le); this.p += 4; return x; }
  f16() { return half(this.u16()); }
  f(n) { const a = []; while (n--) a.push(this.f32()); return a; }
  str(at, max) { let e = at; const lim = max ? at + max : this.b.length; while (e < lim && this.b[e]) e++; return td.decode(this.b.subarray(at, e)); }
}
function half(h) {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  return e === 0 ? s * m * 2 ** -24 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15);
}
const hex = (x, n = 8) => (x >>> 0).toString(16).toUpperCase().padStart(n, '0');

// ---------------------------------------------------------------- NUD
function parseNUD(u8) {
  const magic = td.decode(u8.subarray(0, 4));
  if (magic !== 'NDP3' && magic !== 'NDWD') throw Error('Not a NUD file (magic ' + magic + ')');
  const r = new R(u8, magic === 'NDWD'); r.p = 4;
  const size = r.u32(), version = r.v.getUint16(8, false); r.p = 10;
  const nMesh = r.u16(), boneStart = r.s16(), boneEnd = r.s16();
  const idx0 = r.u32() + 0x30, idxSize = r.u32(), vtx0 = idx0 + idxSize, vtxSize = r.u32(), add0 = vtx0 + vtxSize, addSize = r.u32(), names = add0 + addSize;
  const nud = { magic, size, version, boneStart, boneEnd, sphere: r.f(4), layout: { idx0, idxSize, vtx0, vtxSize, add0, addSize, names }, meshes: [] };
  for (let i = 0; i < nMesh; i++) {
    const s = r.f(4), centre = r.f(3), sortBias = r.f32();
    const name = r.str(names + r.u32()), unk = r.u16();
    nud.meshes.push({ name, centre, unk, sphere: s, sortBias, boneFlag: r.u16(), bone: r.s16(), nPoly: r.u16(), polyOff: r.u32(), polys: [] });
  }
  for (const m of nud.meshes) for (let i = 0; i < m.nPoly; i++) {
    const h = { ip: r.u32() + idx0, vp: r.u32() + vtx0, ap: r.u32() + add0, nv: r.u16(), vs: r.u8(), us: r.u8(), mats: r.f && [r.u32(), r.u32(), r.u32(), r.u32()], ni: r.u16(), strip: r.u8(), flag: r.u8() };
    const tail = u8.slice(r.p, r.p + 12); r.p += 12; const back = r.p;
    const p = readPoly(r, h, m); p.materials = h.mats.filter(x => x).map(o => readMat(r, o, names));
    p.index = i; p.tail = tail; m.polys.push(p); r.p = back;
  }
  return nud;
}
function readPoly(r, h, m) {
  const n = h.nv, boneT = h.vs & 0xF0, nrmT = h.vs & 0xF, uvN = h.us >> 4, colT = h.us & 0xE, uvF = h.us & 1;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), tan = new Float32Array(n * 4), bit = new Float32Array(n * 4), col = new Float32Array(n * 4).fill(.5); // 0.5 = neutral, stage vertex colours are stored half-range
  const uv = Array.from({ length: uvN }, () => new Float32Array(n * 2)), bi = new Uint16Array(n * 4), bw = new Float32Array(n * 4);
  const uo = [0, 0]; // where the UVs of the first two vertices are, to write edits back
  const rv = i => {
    pos.set(r.f(3), i * 3);
    const g = nrmT >= 6 ? () => r.f16() : () => r.f32();
    if (nrmT === 0) r.f32();
    else if (nrmT <= 3) { r.f32(); nrm.set(r.f(3), i * 3); r.f32(); if (nrmT > 1) { bit.set(r.f(4), i * 4); tan.set(r.f(4), i * 4); } }
    else if (nrmT === 6 || nrmT === 7) { nrm.set([g(), g(), g()], i * 3); g(); if (nrmT === 7) { bit.set([g(), g(), g(), g()], i * 4); tan.set([g(), g(), g(), g()], i * 4); } }
    else throw Error('Unknown NUD normal type ' + nrmT);
    if (boneT === 0x10) { for (let k = 0; k < 4; k++) bi[i * 4 + k] = r.u32(); bw.set(r.f(4), i * 4); }
    else if (boneT === 0x20) { for (let k = 0; k < 4; k++) bi[i * 4 + k] = r.u16(); for (let k = 0; k < 4; k++) bw[i * 4 + k] = r.f16(); }
    else if (boneT === 0x40) { for (let k = 0; k < 4; k++) bi[i * 4 + k] = r.u8(); for (let k = 0; k < 4; k++) bw[i * 4 + k] = r.u8() / 255; }
    else if (boneT) throw Error('Unknown NUD bone type ' + boneT);
  };
  const ru = i => {
    if (colT === 2) col.set([r.u8() / 255, r.u8() / 255, r.u8() / 255, r.u8() / 255], i * 4);
    else if (colT === 4) col.set([r.f16(), r.f16(), r.f16(), r.f16()], i * 4);
    else if (colT) throw Error('Unknown NUD colour type ' + colT);
    if (i < 2) uo[i] = r.p; for (let k = 0; k < uvN; k++) uv[k].set(uvF ? [r.f32(), r.f32()] : [r.f16(), r.f16()], i * 2);
  };
  r.p = h.vp;
  if (boneT) { for (let i = 0; i < n; i++) ru(i); r.p = h.ap; for (let i = 0; i < n; i++) rv(i); }
  else for (let i = 0; i < n; i++) { rv(i); ru(i); if (m.bone >= 0) { bi[i * 4] = m.bone; bw[i * 4] = 1; } }
  const raw = new Uint16Array(h.ni); r.p = h.ip; for (let i = 0; i < h.ni; i++) raw[i] = r.u16();
  let tri = raw;
  if ((h.strip & 0x40) === 0) { // strip with 0xFFFF restarts
    const out = []; let s = 0;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === 0xFFFF) { s = i + 1; continue; }
      if (i - s < 2) continue;
      const a = raw[i - 2], b = raw[i - 1], c = raw[i];
      if (a === b || b === c || a === c) continue;
      (i - s) & 1 ? out.push(b, a, c) : out.push(a, b, c);
    }
    tri = Uint16Array.from(out);
  }
  return { nv: n, pos, nrm, tan, bit, col, uv, bi, bw, idx: tri, hasNrm: nrmT > 0, hasTan: nrmT === 7 || nrmT === 2 || nrmT === 3, hasCol: !!colT, skinned: !!boneT, vertSize: h.vs, uvSize: h.us, strip: h.strip, polyFlag: h.flag, raw: raw.length, uvAt: uo[0], uvStride: uo[1] - uo[0], uvFloat: !!uvF };
}
function toHalf(v) { // nearest half float
  const s = v < 0 || Object.is(v, -0) ? 0x8000 : 0; v = Math.abs(v); if (!(v < 65520)) return s | 0x7BFF; if (v < 2 ** -14) return s | Math.round(v * 2 ** 24);
  let e = Math.floor(Math.log2(v)); if (2 ** e > v) e--; else if (2 ** (e + 1) <= v) e++; const m = Math.round((v / 2 ** e - 1) * 1024); return s | ((e + 15) << 10) + m;
}
function patchUV(u8, nud) { // a copy of the original .nud with the current UVs; every other byte stays the same
  const o = u8.slice(), v = new DataView(o.buffer, o.byteOffset, o.byteLength), le = nud.magic === 'NDWD';
  for (const m of nud.meshes) for (const p of m.polys) { if (!p.uvEdited) continue; const w = p.uvFloat ? 4 : 2; for (let i = 0; i < p.nv; i++) p.uv.forEach((u, k) => { if (!p.uvEdited.has(k)) return; for (let c = 0; c < 2; c++) { const at = p.uvAt + i * p.uvStride + (k * 2 + c) * w, x = u[i * 2 + c]; p.uvFloat ? v.setFloat32(at, x, le) : v.setUint16(at, toHalf(x), le); } }); }
  return o;
}
function writeNUD(nud, src) { // the whole file from the model as it is now. Materials and names are copied from the original, so nothing unknown gets lost
  const le = nud.magic === 'NDWD', S0 = new DataView(src.buffer, src.byteOffset, src.byteLength), L = nud.layout, meshes = nud.meshes, polys = meshes.flatMap(m => m.polys), al = (n, a = 16) => Math.ceil(n / a) * a;
  const old = Array.from(src.subarray(L.names)), nameAt = new Map(), str = n => { if (nameAt.has(n)) return nameAt.get(n); const b = Array.from(n + '\0', c => c.charCodeAt(0) & 255); let at = -1; for (let i = 0; i + b.length <= old.length && at < 0; i++) if ((i === 0 || old[i - 1] === 0) && b.every((v, k) => old[i + k] === v)) at = i; if (at < 0) { while (old.length % 16) old.push(0); at = old.length; old.push(...b); } nameAt.set(n, at); return at; };
  meshes.forEach(m => str(m.name)); const own = [...new Set(polys.flatMap(p => p.materials))].filter(m => m.own); own.forEach(m => Object.keys(m.at).forEach(str)); /* their parameter names */ while (old.length % 16) old.push(0);
  const enc = polys.map(p => encodePoly(p, le)), mats = new Map(); let at = al(0x30 + meshes.length * 0x30 + polys.length * 0x30); for (const p of polys) for (const m of p.materials) if (!mats.has(m)) { mats.set(m, at); at = al(at + m.raw[1] - m.raw[0]); }
  const idx0 = at; let ni = 0, nv = 0, na = 0; for (const e of enc) { e.ip = ni; ni = al(ni + e.idx.length); e.vp = nv; nv = al(nv + e.vtx.length); e.ap = e.add ? na : 0; if (e.add) na = al(na + e.add.length); }
  const vtx0 = idx0 + ni, add0 = vtx0 + nv, names = add0 + na, o = new Uint8Array(names + old.length), v = new DataView(o.buffer), u32 = (p, x) => v.setUint32(p, x >>> 0, le), u16 = (p, x) => v.setUint16(p, x & 0xFFFF, le), f32 = (p, x) => v.setFloat32(p, x, le);
  o.set(src.subarray(0, 0x30)); u32(4, o.length); u16(10, meshes.length); u32(16, idx0 - 0x30); u32(20, ni); u32(24, nv); u32(28, na); nud.sphere.forEach((x, i) => f32(32 + i * 4, x));
  let pi = 0x30 + meshes.length * 0x30, k = 0; meshes.forEach((m, i) => { const h = 0x30 + i * 0x30; m.sphere.forEach((x, c) => f32(h + c * 4, x)); (m.centre || m.sphere).slice(0, 3).forEach((x, c) => f32(h + 16 + c * 4, x)); f32(h + 28, m.sortBias); u32(h + 32, str(m.name)); u16(h + 36, m.unk || 0); u16(h + 38, m.boneFlag); u16(h + 40, m.bone); u16(h + 42, m.polys.length); u32(h + 44, pi);
    for (const p of m.polys) { const e = enc[k++]; u32(pi, e.ip); u32(pi + 4, e.vp); u32(pi + 8, e.ap); u16(pi + 12, p.nv); o[pi + 14] = p.vertSize; o[pi + 15] = p.uvSize; p.materials.forEach((x, c) => u32(pi + 16 + c * 4, mats.get(x))); u16(pi + 32, p.idx.length); o[pi + 34] = p.strip | 0x40; o[pi + 35] = p.polyFlag; o.set(p.tail, pi + 36); pi += 0x30; o.set(e.idx, idx0 + e.ip); o.set(e.vtx, vtx0 + e.vp); if (e.add) o.set(e.add, add0 + e.ap); } });
  for (const [m, to] of mats) { const b = m.own ? m.own.u8 : src, s = m.own ? new DataView(b.buffer, b.byteOffset, b.byteLength) : S0; o.set(b.subarray(m.raw[0], m.raw[1]), to); u16(to + 8, m.src); u16(to + 12, m.dst); if (m.own) { m.textures.forEach((t, i) => u32(to + 32 + i * 24, t.id)); for (const [n, p] of Object.entries(m.at)) u32(to + p - m.raw[0] - 12, str(n)); }
    for (const [n, p] of Object.entries(m.at)) if (n !== 'NU_materialHash') m.params[n].forEach((x, i) => { if (Math.fround(x) !== s.getFloat32(p + i * 4, le)) f32(to + p - m.raw[0] + i * 4, x); }); }
  o.set(old, names); return o;
}
function encodePoly(p, le) { // indices and vertices of one polygon, in the vertex format it says it has
  const n = p.nv, boneT = p.vertSize & 0xF0, nrmT = p.vertSize & 0xF, uvN = p.uvSize >> 4, colT = p.uvSize & 0xE, uvF = p.uvSize & 1, half = nrmT >= 6, nSize = nrmT === 0 ? 4 : half ? (nrmT === 7 ? 24 : 8) : nrmT === 1 ? 20 : 52, A = 12 + nSize + ({ 0x10: 32, 0x20: 16, 0x40: 8 }[boneT] || 0), B = (colT === 2 ? 4 : colT === 4 ? 8 : 0) + uvN * (uvF ? 8 : 4);
  const idx = new Uint8Array(p.idx.length * 2), iv = new DataView(idx.buffer); p.idx.forEach((x, i) => iv.setUint16(i * 2, x, le)); const one = new Uint8Array(n * (boneT ? B : A + B)), two = boneT ? new Uint8Array(n * A) : null, V1 = new DataView(one.buffer), V2 = two ? new DataView(two.buffer) : V1; let q = 0, v = V1;
  const f = x => { v.setFloat32(q, x, le); q += 4; }, h = x => { v.setUint16(q, toHalf(x), le); q += 2; }, b = x => v.setUint8(q++, Math.max(0, Math.min(255, Math.round(x * 255)))), four = (a, i, g) => { for (let c = 0; c < 4; c++) g(a[i * 4 + c]); };
  const geo = i => { for (let c = 0; c < 3; c++) f(p.pos[i * 3 + c]); const g = half ? h : f; if (nrmT === 0) f(1); else { if (!half) f(1); for (let c = 0; c < 3; c++) g(p.nrm[i * 3 + c]); g(1); if (nrmT === 7 || (!half && nrmT > 1)) { four(p.bit, i, g); four(p.tan, i, g); } }
    if (boneT === 0x10) { for (let c = 0; c < 4; c++) { v.setUint32(q, p.bi[i * 4 + c], le); q += 4; } four(p.bw, i, f); } else if (boneT === 0x20) { for (let c = 0; c < 4; c++) { v.setUint16(q, p.bi[i * 4 + c], le); q += 2; } four(p.bw, i, h); } else if (boneT === 0x40) { for (let c = 0; c < 4; c++) v.setUint8(q++, p.bi[i * 4 + c]); four(p.bw, i, b); } };
  const col = i => { if (colT === 2) four(p.col, i, b); else if (colT === 4) four(p.col, i, h); for (let k = 0; k < uvN; k++) for (let c = 0; c < 2; c++) (uvF ? f : h)(p.uv[k] ? p.uv[k][i * 2 + c] : 0); };
  if (boneT) { for (let i = 0; i < n; i++) col(i); q = 0; v = V2; for (let i = 0; i < n; i++) geo(i); } else for (let i = 0; i < n; i++) { geo(i); col(i); } return { idx, vtx: one, add: two };
}
function readMat(r, off, names) {
  r.p = off; const m = { flags: r.u32(), raw: [off, 0], at: {} }; r.u32();
  m.src = r.u16(); const nt = r.u16(); m.dst = r.u16(); m.alphaTest = r.u8(); m.alphaFunc = r.u8(); m.refAlpha = r.u16(); m.cull = r.u16(); r.u32(); m.unk = r.u32(); m.zBias = r.s32();
  m.textures = []; m.params = {};
  for (let i = 0; i < nt; i++) { const t = { id: r.u32() }; r.p += 6; t.mapMode = r.u16(); t.wrapS = r.u8(); t.wrapT = r.u8(); t.min = r.u8(); t.mag = r.u8(); t.mip = r.u8(); t.unk = r.u8(); r.p += 4; t.unk2 = r.s16(); m.textures.push(t); }
  if (r.v.getUint32(r.p, r.le) || r.v.getUint32(r.p + 4, r.le)) for (;;) {
    const at = r.p, next = r.u32(), no = r.u32(); r.p += 3; const n = r.u8(); r.u32();
    if (n) { const k = r.str(names + no); if (k === 'NU_materialHash') m.hash = r.v.getUint32(r.p, r.le); m.at[k] = r.p; m.params[k] = r.f(n); }
    if (!next) break; r.p = at + next;
  } else r.p += 16;
  m.raw[1] = Math.min(r.p, r.b.length);
  assignRoles(m);
  return m;
}
function makeMat(d, le) { // a material built from its values: { flags, src, dst, alphaTest, alphaFunc, refAlpha, cull, unk, zBias, textures, params, hash }. It brings its own bytes (m.own), so writeNUD can copy it like the others
  const P = Object.entries(d.params).filter(([k]) => k !== 'NU_materialHash'); P.push(['NU_materialHash', [0, 0, 0, 0]]); const at0 = 32 + d.textures.length * 24, size = at0 + P.reduce((s, [, v]) => s + 16 + v.length * 4, 0), names = P.map(([k]) => k + '\0').join(''), u = new Uint8Array(size + names.length), v = new DataView(u.buffer), U = (p, x) => v.setUint32(p, x >>> 0, le), H = (p, x) => v.setUint16(p, x & 0xFFFF, le);
  U(0, d.flags); H(8, d.src || 0); H(10, d.textures.length); H(12, d.dst || 0); u[14] = d.alphaTest || 0; u[15] = d.alphaFunc || 0; H(16, d.refAlpha || 0); H(18, d.cull); U(24, d.unk || 0); U(28, d.zBias || 0);
  d.textures.forEach((t, i) => { const p = 32 + i * 24; U(p, t.id); H(p + 10, t.mapMode || 0); u.set([t.wrapS, t.wrapT, t.min ?? 3, t.mag ?? 2, t.mip ?? 6, t.unk || 0], p + 12); H(p + 22, t.unk2 || 0); });
  let p = at0, n = 0; P.forEach(([k, a], i) => { const len = 16 + a.length * 4; U(p, i < P.length - 1 ? len : 0); U(p + 4, n); u[p + 11] = a.length; a.forEach((x, c) => v.setFloat32(p + 16 + c * 4, x, le)); if (k === 'NU_materialHash') U(p + 16, d.hash || 0); p += len; n += k.length + 1; }); for (let i = 0; i < names.length; i++) u[size + i] = names.charCodeAt(i);
  const m = readMat(new R(u, le), 0, size); m.own = { u8: u, le }; return m; }
const DUMMY = { 0x10101000: 'stage cube low', 0x10102000: 'stage cube high', 0x10080000: 'dummy ramp', 0x10040001: 'pokemon stadium', 0x10040000: 'punch-out', 0x10100000: 'shadow map' };
function assignRoles(m) { // low flag byte says which maps exist; the slot order is fixed
  const f = m.flags, lo = f & 0xFF, b3 = f >> 8 & 0xFF, dr = !!(lo & 0x20), sph = !!(lo & 0x10), rc = !!(lo & 4), nrm = !!(lo & 2);
  const d3 = (b3 & 0x91) === 0x91 || (b3 & 0x96) === 0x96 || (b3 & 0x99) === 0x99, o = [];
  if (lo & 1 || (f >>> 28) === 0xB) o.push('diffuse');
  if (sph) o.push('sphere');
  if (rc && !nrm && (dr || d3)) o.push('diffuse2');
  if (d3) o.push('diffuse3');
  if (lo & 8 && dr) o.push('stage');
  if (rc && !dr && !sph) o.push('cube');
  if (lo & 8 && !dr) o.push('blend');
  if (nrm) o.push('normal');
  if (rc && dr) o.push('ramp');
  if (dr) o.push('dummyramp');
  // NU_colorSampler2UV marks layered textures with a UV set each. 0x40 (light shafts) only uses the first: its second one is a placeholder.
  if (m.params.NU_colorSampler2UV && !(lo & 0x0E)) { o.length = 1; if ((f >>> 16 & 0xC0) === 0x80) o.push('layer2', 'layer3'); }
  m.roles = m.textures.map((t, i) => o[i] || 'extra');
  // No diffuse map and not an effect material: these only cast or receive shadows, or are placeholders. The game does not draw their texture.
  m.tint = !(lo & 1) && (f >>> 28) !== 0xB && m.textures.length > 0 && !o.length && m.src > 0 && m.dst === 1; // but one that blends normally is a real surface coloured by its vertices, like the dark water round Delfino Plaza's town (its texture is plain white)
  if (m.tint) m.roles[0] = 'diffuse';
  m.helper = !(lo & 1) && (f >>> 28) !== 0xB && m.textures.length > 0 && !o.length && !m.tint;
  m.times = m.roles.includes('blend') && ((f >>> 16 & 0xC0) === 0 /* a baked light map with a UV layout of its own, as on the walls of Temple */ || (f >>> 16 & 0xFF) === 0x44 || (f >>> 16 & 0xFF) === 0x93); // the second texture multiplies the first (moving light bands), where 0x41 blends by vertex alpha
  m.scrolls = !!(f & 0x800); // NU_*SamplerUV.zw is movement per second. Without this bit it is a fixed offset, often animated by an .mta.
  m.lit = (f >>> 24 & 0xF) >= 4; m.blendOn = !!(m.src || m.dst);
  m.zWrite = !m.blendOn; m.cut = m.alphaTest ? m.refAlpha & 255 : -1; // draw only alpha above this; settle() has the rest m.glow = !!(lo & 0x80);
}

// The texture transform a material asks for. time: seconds, for the ones that scroll by themselves. -> [scale x, scale y, move x, move y]; uv' = scale * (uv + move)
function matUV(m, p, key, over, time = 0) { const v = p[key] || (key === 'NU_normalSamplerAUV' ? p.NU_colorSamplerUV : null) || [1, 1, 0, 0], k = m.scrolls && !(over && over[key]) ? time : 1; if (key !== 'NU_colorSamplerUV' || (m.flags >>> 28) !== 0xB) return [v[0], v[1], v[2] * k, v[3] * k];
  const s = p.NU_effScaleUV || [1, 1], t = p.NU_effTransUV || [0, 0]; return [v[0] * (s[0] || 1), v[1] * (s[1] || 1), v[2] * k + t[0], v[3] * k + t[1]]; }
const matGain = p => { const a = p.NU_finalColorGain, b = p.NU_effColorGain; return a && b ? a.map((v, i) => v * b[i]) : a || b || null; };
const layerUV = p => p.NU_normalSamplerBUV ? 'NU_normalSamplerBUV' : 'NU_colorSampler2UV';
// Plain transparency (1, 1) on a surface that is solid apart from cut-out holes, such as a grid platform, still hides what is behind it. Haze, water and glows do not.
function settle(p, t) { const m = p.materials[0]; if (!m || !m.blendOn || m.src !== 1 || m.dst !== 1 || p.zt === (t || null) && p.zc === p.col) return m; p.zt = t || null; p.zc = p.col;
  if (t && t.soft === undefined) { let n = 0, px = null; try { px = decodeTex(t); } catch (e) { /* unreadable: treat as solid */ } if (px) for (let i = 3; i < px.length; i += 4) if (px[i] > 8 && px[i] < 247) n++; t.soft = px && px.length ? n * 4 / px.length : 0; }
  let solid = !t || t.soft < .12; for (let i = 3; solid && i < p.col.length; i += 4) if (p.col[i] < .49) solid = false; m.zWrite = solid; m.cut = m.alphaTest ? m.refAlpha & 255 : solid ? 0 : -1; return m; } // clear pixels are skipped, so that a hole hides nothing
// Everything else shows its vertex colour doubled. The tint over Delfino Plaza's water does not: measured from game screenshots
const diffuseColor = m => { const c = m.params.NU_diffuseColor || [1, 1, 1, 1]; return m.tint ? [c[0] / 2, c[1] / 2, c[2] / 2, c[3]] : c; };
function opaque(t) { if (t.opaque === undefined) { const px = decodeTex(t); t.opaque = true; for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { t.opaque = false; break; } } return t.opaque; }
// ---------------------------------------------------------------- MTA (material animation)
function parseMTA(u8) {
  if (!u8.length) throw Error('This file is empty'); if (!/^MTA[234]$/.test(td.decode(u8.subarray(0, 4)))) throw Error('Not an MTA file'); const r = new R(u8), U = o => r.v.getUint32(o), H = o => r.v.getUint16(o), F = o => r.v.getFloat32(o);
  const m = { version: U(4), header: U(8), start: U(12), end: U(16), fps: U(20) || 60, mats: [], vis: [] };
  for (let i = 0, n = U(24), at = U(28); i < n; i++) { const e = U(at + i * 4), x = { name: r.str(U(e)), hash: U(e + 4), hash2: U(e + 28), props: [], pat: null }; if (x.name && matHash(x.name) === x.hash) heard.set(x.hash, x.name);
    if (u8[e + 16]) { const q = U(U(e + 20)); if (q) { x.pat = { tex: U(q), frames: U(q + 12) + 1, keys: [] }; for (let k = 0, c = U(q + 4), o = U(q + 8); k < c; k++) x.pat.keys.push({ tex: U(o + k * 8), frame: U(o + k * 8 + 4) }); } }
    for (let k = 0, c = U(e + 8), o = U(e + 12); k < c; k++) { const q = U(o + k * 4), size = U(q + 8), frames = U(q + 12), d = U(q + 20), v = new Float32Array(size * frames); for (let j = 0; j < v.length; j++) v[j] = F(d + j * 4); x.props.push({ name: r.str(U(q)), size, frames, v }); } m.mats.push(x); }
  for (let i = 0, n = U(32), at = U(36); i < n; i++) { const e = U(at + i * 4), d = U(e + 8), x = { name: r.str(U(e)), frames: U(d) + 1, keys: [] }; for (let k = 0, c = H(d + 6), o = U(d + 8); k < c; k++) x.keys.push({ frame: H(o + k * 4), on: u8[o + k * 4 + 2] !== 0 }); m.vis.push(x); }
  // some headers hold nonsense frame counts, so the length comes from the tracks themselves
  m.frames = Math.max(1, ...m.mats.flatMap(x => [x.pat ? x.pat.frames : 1, ...x.props.map(p => p.frames)]), ...m.vis.map(v => Math.max(...v.keys.map(k => k.frame), v.keys.length > 1 ? v.frames - 1 : 0) + 1)); if (m.header > m.frames && m.header <= m.frames * 2) m.frames = m.header; return m;
}
const mtaProp = (p, f) => { const k = (f % p.frames) * p.size; return Array.from(p.v.subarray(k, k + p.size)); };
const mtaPat = (p, f) => { let t = p.tex; f %= p.frames; for (const k of p.keys) { if (f < k.frame) break; t = k.tex; } return t; };
const mtaVis = (v, f) => { let on = true; for (const k of v.keys) { if (f < k.frame) break; on = k.on; } return on; };
// NU_materialHash is the CRC-32/BZIP2 of the material's name: polynomial 04C11DB7, highest bit first, all bits set at the start and inverted at the end
const HT = new Uint32Array(256).map((_, i) => { let c = i << 24; for (let k = 0; k < 8; k++) c = c & 0x80000000 ? 0x04C11DB7 ^ c << 1 : c << 1; return c; });
const matHash = s => { let c = -1; for (let i = 0; i < s.length; i++) c = HT[(c >>> 24 ^ s.charCodeAt(i)) & 255] ^ c << 8; return ~c >>> 0; };
let known = null; const heard = new Map();
function matName(m) { if (!known) { known = new Map(); const l = (G.S4N || (typeof require !== 'undefined' ? require('./names.js') : {})).MATERIALS || {}; for (const end in l) for (const a of l[end].split(' ')) known.set(matHash(a + end), a + end); } const h = m.hash >>> 0; return heard.get(h) || known.get(h) || null; }
const matShort = n => n.replace(/_+S_CUS_0x[0-9a-f]{8}.*$/i, '') || n;
const mtaFor = (mta, m) => mta ? mta.mats.filter(x => x.hash === m.hash || x.hash2 && x.hash2 === m.hash) : [];
function mtaMat(mta, m, f) { // what an .mta changes on one material at a whole frame -> { params, tex } or null
  const l = mtaFor(mta, m); if (!l.length) return null; f = Math.floor(f) % mta.frames; const o = { params: {}, tex: null }; for (const x of l) { for (const p of x.props) if (p.frames) o.params[p.name] = mtaProp(p, f); if (x.pat) o.tex = mtaPat(x.pat, f); } return o;
}
function mtaHidden(mta, nud, vbn, f) { // indices of the meshes an .mta hides at a frame. A track names a mesh, or a bone whose meshes all go
  const out = new Set(); if (!mta) return out; f = Math.floor(f) % mta.frames; for (const v of mta.vis) { if (mtaVis(v, f)) continue; mtaMeshes(v, nud, vbn).forEach(i => out.add(i)); } return out;
}
function mtaMeshes(v, nud, vbn) { const hit = nud.meshes.flatMap((m, i) => m.name === v.name || m.visOf === v.name /* made from that mesh in the editor */ ? [i] : []); if (hit.length || !vbn) return hit; const b = vbn.bones.findIndex(x => x.name === v.name); if (b < 0) return []; const under = i => { for (; i >= 0; i = vbn.bones[i].parent) if (i === b) return true; return false; }; return nud.meshes.flatMap((m, i) => m.bone >= 0 && under(m.bone) ? [i] : []); }
// ---------------------------------------------------------------- NUT (Wii U NTWU, plus linear NTP3)
const FMT = { 0: 'BC1', 1: 'BC2', 2: 'BC3', 14: 'RGBA', 17: 'RGBA', 21: 'BC4', 22: 'BC5' };
function parseNUT(u8) {
  const magic = td.decode(u8.subarray(0, 4)), r = new R(u8, magic === 'NTWD');
  if (!['NTWU', 'NTP3', 'NTWD'].includes(magic)) throw Error('Not a NUT file');
  const n = r.v.getUint16(6, magic === 'NTWD'); let h = 16; const out = [];
  for (let i = 0; i < n; i++) {
    r.p = h; const total = r.u32(); r.u32(); const dataSize = r.u32(), hs = r.u16(); r.u16(); r.u8(); const mips = r.u8(); r.u8(); const type = r.u8();
    const w = r.u16(), hh = r.u16(); r.u32(); const caps = r.u32();
    const data = r.u32() + h, mipData = r.u32() + h, gtx = r.u32() + h; r.u32();
    const cube = (caps & 0x200) !== 0, faces = cube ? 6 : 1; let id = 0;
    for (let q = h + 0x30; q < h + hs; q += 4) if (r.v.getUint32(q, false) === 0x47494458) { id = r.v.getUint32(q + 8, r.le); break; }
    const t = { id, w, h: hh, type, fmt: FMT[type] || 'type ' + type, mips, cube, faces: [], tileMode: 0, total, dataSize }; Object.defineProperty(t, 'raw', { value: { magic, u8, h, hs, data, mip: mipData - h ? mipData : 0, gtx, total } }); // not listed: only writeNUT needs it
    if (magic === 'NTWU') {
      r.p = gtx; const g = {}; for (const k of ['dim', 'width', 'height', 'depth', 'numMips', 'format', 'aa', 'use', 'imageSize', 'imagePtr', 'mipSize', 'mipPtr', 'tileMode', 'swizzle', 'alignment', 'pitch']) g[k] = r.u32();
      t.gtx = g; t.tileMode = g.tileMode; t.swizzle = g.swizzle;
      if (FMT[type]) for (let f = 0; f < faces; f++) t.faces.push(untile(u8.subarray(data, data + g.imageSize), w, hh, t.fmt, g, f));
    } else if (FMT[type]) { const s = levelSize(w, hh, t.fmt); for (let f = 0; f < faces; f++) t.faces.push(u8.slice(data + f * s, data + (f + 1) * s)); }
    out.push(t); h += magic === 'NTP3' ? total : hs;
  }
  return { magic, textures: out };
}
const blk = f => f === 'RGBA' ? 4 : f === '565' || f === 'RG8' ? 2 : f === 'R8' ? 1 : f === 'BC1' || f === 'BC4' ? 8 : 16;
const levelSize = (w, h, f) => f === 'RGBA' ? w * h * 4 : ((w + 3) >> 2) * ((h + 3) >> 2) * blk(f);
function untile(src, w, h, fmt, g, slice, into) { // into: the other way, from plain rows into tiles
  // GX2 (AMD R600) 2D/1D thin tiling, 2 pipes / 4 banks
  const bpe = blk(fmt), bpp = bpe * 8, bc = fmt[0] === 'B', W = bc ? (w + 3) >> 2 : w, H = bc ? (h + 3) >> 2 : h, out = new Uint8Array(W * H * bpe);
  const pitch = g.pitch, sliceBytes = g.imageSize / Math.max(1, g.depth), tm = g.tileMode, pSw = (g.swizzle >> 8) & 1, bSw = (g.swizzle >> 9) & 3;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let px;
    const x0 = x & 1, x1 = x >> 1 & 1, x2 = x >> 2 & 1, y0 = y & 1, y1 = y >> 1 & 1, y2 = y >> 2 & 1;
    if (bpp === 32) px = x0 | x1 << 1 | y0 << 2 | x2 << 3 | y1 << 4 | y2 << 5;
    else if (bpp === 64) px = x0 | y0 << 1 | x1 << 2 | x2 << 3 | y1 << 4 | y2 << 5;
    else if (bpp === 16) px = x0 | x1 << 1 | x2 << 2 | y0 << 3 | y1 << 4 | y2 << 5;
    else if (bpp === 8) px = x0 | x1 << 1 | x2 << 2 | y1 << 3 | y0 << 4 | y2 << 5;
    else px = y0 | x0 << 1 | x1 << 2 | x2 << 3 | y1 << 4 | y2 << 5;
    const el = px * bpe; let a;
    if (tm === 0 || tm === 1) a = (y * pitch + x) * bpe + slice * sliceBytes;
    else if (tm === 2 || tm === 3) a = ((y >> 3) * (pitch >> 3) + (x >> 3)) * 64 * bpe + el + slice * sliceBytes;
    else {
      let pipe = ((y >> 3) ^ (x >> 3)) & 1, bank = (((y >> 5) ^ (x >> 3)) & 1) | 2 * (((y >> 4) ^ (x >> 4)) & 1);
      const bp = ((pipe + 2 * bank) ^ (pSw + 2 * bSw + slice * 2)) & 7; pipe = bp & 1; bank = bp >> 1;
      const macro = ((x >> 5) + (pitch >> 5) * (y >> 4)) * 512 * bpe + slice * sliceBytes, t = el + macro / 8;
      a = (Math.floor(t / 256) * 2048) + (t & 255) + (pipe << 8) + (bank << 9);
    }
    const o = (y * W + x) * bpe; if (into) for (let k = 0; k < bpe; k++) into[a + k] = src[o + k]; else for (let k = 0; k < bpe; k++) out[o + k] = src[a + k];
  }
  return out;
}
// Where the Wii U keeps each level of a 2D texture. The rule gives the same numbers as all the textures of the 28 Brawl stages.
function surface(w, h, fmt, mips) { const b = blk(fmt), bc = fmt !== 'RGBA', up = (n, a) => Math.ceil(n / a) * a, p2 = n => { let k = 1; while (k < n) k *= 2; return k; }, lv = []; let at = 0, tail = 13;
  for (let i = 0; i < mips; i++) { let x = Math.max(1, w >> i), y = Math.max(1, h >> i); if (bc) { x = (x + 3) >> 2; y = (y + 3) >> 2; } if (i) { x = p2(x); y = p2(y); } const thin = tail < 13 || (i ? x < 32 || y < 16 : x <= 4 && y <= 4); if (thin && tail === 13) tail = i; const pitch = up(x, thin ? 8 : 32), size = pitch * up(y, thin ? 8 : 16) * b; lv.push({ at: i ? at : 0, pitch, size, tileMode: thin ? 2 : 4, w: Math.max(1, w >> i), h: Math.max(1, h >> i) }); if (i) at += size; }
  return { lv, tail, image: lv[0].size, mip: at, align: lv[0].tileMode === 2 ? 256 : 512 * b }; }
const texCopy = (t, id) => { const o = { ...t, id }; for (const k of ['raw', 'tex0']) if (t[k]) Object.defineProperty(o, k, { value: t[k] }); return o; };
function writeNUT(list) { // [texture] -> .nut (NTWU). Textures that came from such a file are copied as they are; others are stored from t.levels (or their full-size picture)
  const up = (n, a) => Math.ceil(n / a) * a, HX = { BC1: [0, 0x31], BC2: [1, 0x32], BC3: [2, 0x33], RGBA: [14, 0x1A], BC4: [21, 0x34], BC5: [22, 0x35] }, E = list.map(t => { const q = t.raw;
    if (q && q.magic === 'NTWU') { const v = new DataView(q.u8.buffer, q.u8.byteOffset, q.u8.byteLength), head = q.u8.slice(q.h, q.h + q.hs), G = q.u8.slice(q.gtx, q.gtx + 0x80); return { t, head, G, img: q.u8.subarray(q.data, q.data + v.getUint32(q.gtx + 32)), mip: q.mip ? q.u8.subarray(q.mip, q.mip + v.getUint32(q.gtx + 40)) : null, align: v.getUint32(q.gtx + 56) || 256 }; }
    if (!HX[t.fmt] || t.cube || !(t.levels || t.faces[0])) throw Error('The texture ' + hex(t.id) + ' cannot be saved in a .nut.'); const L = t.levels || [t.faces[0]], n = L.length, s = surface(t.w, t.h, t.fmt, n), hs = 0x30 + (n > 1 ? up(n * 4, 16) : 0) + 0x20, head = new Uint8Array(hs), G = new Uint8Array(0x80), H = new DataView(head.buffer), g = new DataView(G.buffer), img = new Uint8Array(s.image), mip = n > 1 ? new Uint8Array(s.mip) : null;
    s.lv.forEach((l, i) => untile(L[i], l.w, l.h, t.fmt, { pitch: l.pitch, imageSize: l.size, depth: 1, tileMode: l.tileMode, swizzle: 0 }, 0, i ? mip.subarray(l.at) : img));
    H.setUint32(0, s.image + s.mip + hs); H.setUint32(8, s.image + s.mip); H.setUint16(12, hs); head[17] = n; head[19] = HX[t.fmt][0]; H.setUint16(20, t.w); H.setUint16(22, t.h); H.setUint32(24, 1); if (n > 1) { H.setUint32(0x30, s.image); H.setUint32(0x34, s.mip); } head.set([0x65, 0x58, 0x74, 0, 0, 0, 0, 0x20, 0, 0, 0, 0x10], hs - 32); head.set([0x47, 0x49, 0x44, 0x58, 0, 0, 0, 0x10], hs - 16);
    [1, t.w, t.h, 1, n, HX[t.fmt][1], 0, 1, s.image, 0, s.mip, 0, s.lv[0].tileMode, s.tail << 16, s.align, s.lv[0].pitch].forEach((x, i) => g.setUint32(i * 4, x)); for (let i = 1; i < n; i++) g.setUint32(64 + (i - 1) * 4, i === 1 ? s.image : s.lv[i].at); return { t, head, G, img, mip, align: s.align }; });
  let at = 16; for (const e of E) { e.h = at; at += e.head.length; } for (const e of E) { e.d = at = up(at, e.align); at += e.img.length; if (e.mip) { e.m = at = up(at, e.align); at += e.mip.length; } } at = up(at, 16); for (const e of E) { e.g = at; at += 0x80; }
  const o = new Uint8Array(at), v = new DataView(o.buffer), src = (list.find(t => t.raw && t.raw.magic === 'NTWU') || {}).raw; o.set([0x4E, 0x54, 0x57, 0x55, 2, 0x0E]); if (src) o.set(src.u8.subarray(4, 6), 4); v.setUint16(6, list.length);
  for (const e of E) { o.set(e.head, e.h); v.setUint32(e.h + 32, e.d - e.h); v.setUint32(e.h + 36, e.mip ? e.m - e.h : 0); v.setUint32(e.h + 40, e.g - e.h); for (let q = e.h + 0x30; q < e.h + e.head.length; q += 4) if (v.getUint32(q) === 0x47494458) { v.setUint32(q + 8, e.t.id); break; } o.set(e.img, e.d); if (e.mip) o.set(e.mip, e.m); o.set(e.G, e.g); }
  return o; }
function decodeTex(t, face = 0) { // -> RGBA8
  if (t['_rgba' + face]) return t['_rgba' + face];
  const { w, h, fmt } = t, s = t.faces[face], o = new Uint8Array(w * h * 4); if (!s) return o.fill(255);
  if (fmt === 'RGBA') o.set(s.subarray(0, o.length)); // GX2 R8G8B8A8
  else { const bs = blk(fmt), W = (w + 3) >> 2; for (let i = 0; i < s.length / bs; i++) decodeBlock(s, i * bs, fmt, o, (i % W) * 4, Math.floor(i / W) * 4, w, h); }
  return t['_rgba' + face] = o;
}
function decodeBlock(s, p, fmt, o, X, Y, w, h) {
  const px = new Uint8Array(64);
  const colour = (q, four) => {
    const a = s[q] | s[q + 1] << 8, b = s[q + 2] | s[q + 3] << 8, e = v => [(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31], c = [e(a), e(b)];
    if (a > b || four) { c.push(c[0].map((v, i) => (2 * v + c[1][i]) / 3), c[0].map((v, i) => (v + 2 * c[1][i]) / 3)); } else c.push(c[0].map((v, i) => (v + c[1][i]) / 2), [0, 0, 0, 0]);
    for (let i = 0; i < 16; i++) { const k = s[q + 4 + (i >> 2)] >> (i & 3) * 2 & 3, v = c[k]; px[i * 4] = v[0] + .5; px[i * 4 + 1] = v[1] + .5; px[i * 4 + 2] = v[2] + .5; px[i * 4 + 3] = v.length === 4 ? 0 : 255; }
  };
  const alpha = (q, ch) => {
    const a = s[q], b = s[q + 1], t = [a, b]; if (a > b) for (let i = 1; i < 7; i++) t.push(((7 - i) * a + i * b) / 7); else { for (let i = 1; i < 5; i++) t.push(((5 - i) * a + i * b) / 5); t.push(0, 255); }
    for (let i = 0; i < 16; i++) { const bit = i * 3, by = q + 2 + (bit >> 3), v = (s[by] | (by + 1 < q + 8 ? s[by + 1] << 8 : 0)) >> (bit & 7) & 7; px[i * 4 + ch] = t[v] + .5; }
  };
  if (fmt === 'BC1') colour(p); else if (fmt === 'BC2') { colour(p + 8, 1); for (let i = 0; i < 16; i++) px[i * 4 + 3] = (s[p + (i >> 1)] >> (i & 1) * 4 & 15) * 17; }
  else if (fmt === 'BC3') { colour(p + 8, 1); alpha(p, 3); }
  else if (fmt === 'BC4') { alpha(p, 0); for (let i = 0; i < 16; i++) { px[i * 4 + 1] = px[i * 4 + 2] = px[i * 4]; px[i * 4 + 3] = 255; } }
  else { alpha(p, 0); alpha(p + 8, 1); for (let i = 0; i < 16; i++) { const a = px[i * 4] / 127.5 - 1, b = px[i * 4 + 1] / 127.5 - 1; px[i * 4 + 2] = (Math.sqrt(Math.max(0, 1 - a * a - b * b)) + 1) * 127.5; px[i * 4 + 3] = 255; } }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (X + i < w && Y + j < h) o.set(px.subarray((j * 4 + i) * 4, (j * 4 + i) * 4 + 4), ((Y + j) * w + X + i) * 4);
}

// ---------------------------------------------------------------- VBN
function parseVBN(u8) {
  const le = td.decode(u8.subarray(0, 4)) === ' NBV', r = new R(u8, le); r.p = 4; const v = [r.u16(), r.u16()], n = r.u32(), types = [r.u32(), r.u32(), r.u32(), r.u32()], bones = [];
  for (let i = 0; i < n; i++) { const name = r.str(r.p, 64); r.p += 64; const type = r.u32(), parent = r.s32(), hash = r.u32(); bones.push({ name, type, parent: parent < 0 || parent >= n ? -1 : parent, hash, index: i }); }
  for (const b of bones) { b.t = r.f(3); b.r = r.f(3); b.s = r.f(3); b.q = b.r.every(x => x === 1) ? [0, 0, 0, 1] : eulerQ(b.r); if (b.t.every(x => x === 1)) { b.t0 = b.t; b.t = [0, 0, 0]; } /* (1, 1, 1) is a placeholder: the animation always gives such a bone its real position and rotation. Without one the model would sit one unit off, and the bells and the Shine Sprite would be turned by 57 degrees around every axis. b.t0 and b.r keep the stored numbers */ }
  for (const b of bones) b.t = b.t.map(x => Number.isFinite(x) ? x : 0); /* two models of Smashville store bones of size 0 infinitely far away */ const vbn = { version: v, types, bones, sum: true }; vbn.rest = worldMats(poseAt(vbn, null, 0)); vbn.inv = vbn.rest.map(M.inv); return vbn;
}

// ---------------------------------------------------------------- OMO
function parseOMO(u8) {
  const r = new R(u8); if (td.decode(u8.subarray(0, 4)) !== 'OMO ') throw Error('Not an OMO file');
  r.p = 4; const ver = [r.u16(), r.u16()], flags = r.u32(); r.u16(); const n = r.u16(), frames = r.u16(), stride = r.u16(), no = r.u32(), io = r.u32(), ko = r.u32();
  const nodes = [];
  for (let i = 0; i < n; i++) {
    r.p = no + i * 16; const f = r.u32(), o = { flags: f, hash: r.u32(), inter: r.u32(), key: r.u32(), hasT: !!(f >>> 24 & 1), hasR: !!(f >>> 24 & 2), hasS: !!(f >>> 24 & 4) };
    r.p = io + o.inter; const tf = f >> 16 & 0xFF, rf = f >> 8 & 0xF0, sf = f & 0xFF, sc = f >> 8 & 0xF; let k = 0;
    if (o.hasT) { if (tf & 0x20) { o.tm = 'const'; o.t0 = r.f(3); } else if (tf & 0x08) { o.tm = 'lerp16'; o.t0 = r.f(3); o.t1 = r.f(3); o.tk = k; k += 6; } else { o.tm = 'float'; o.tk = k; k += tf & 0x04 ? 12 : 16; /* without 0x04 a fourth value, 1.0, follows */ } }
    if (o.hasR) {
      if (rf === 0x70) { o.rm = 'const xyz'; o.r0 = r.f(3); } else if (rf === 0x60) { o.rm = 'lerp16 z'; o.r0 = r.f(3); o.r1 = r.f32(); o.rk = k; k += 2; } /* turns about one axis: only z moves */ else if (rf === 0x50) { o.rm = 'lerp16'; o.r0 = r.f(3); o.r1 = r.f(3); o.rk = k; k += 6; }
      else if (rf === 0xA0) { o.rm = 'packed16'; o.rk = k; k += 8; } else if (rf === 0x30 || rf === 0x40 || rf === 0x90) { o.rm = rf === 0x30 ? 'three float' : rf === 0x40 ? 'three10' : 'three16'; o.rk = k; k += rf === 0x30 ? 13 : rf === 0x40 ? 4 : 7; } /* three of the four numbers and which one, the largest, was left out */ else { o.rm = 'float quat'; o.rk = k; k += 16; }
    }
    if (o.hasS) { if (sc === 2 || sc === 3) { o.sm = 'const'; o.s0 = r.f(3); } else { o.sm = 'lerp16'; o.s0 = r.f(3); o.s1 = r.f(3); o.sk = k; k += 6; } }
    o.bytes = k; nodes.push(o);
  }
  const V = r.v, g16 = (a, i) => V.getUint16(a + i * 2) / 65535, g32 = (a, i) => V.getFloat32(a + i * 4), W = (x, y, z) => Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z));
  const lastOf = o => { const n = Math.floor((u8.length - ko - o.key - o.bytes) / stride); return o.bytes && stride ? Math.max(0, n) : Infinity; }; /* some files end before their last frame */
  const sample = (o, fr) => {
    fr = Math.min(fr, o.last ??= lastOf(o));
    const a = ko + stride * fr + o.key, out = {};
    if (o.hasT) out.t = o.tm === 'const' ? o.t0.slice() : o.tm === 'lerp16' ? [0, 1, 2].map(i => o.t0[i] + o.t1[i] * g16(a + o.tk, i)) : [0, 1, 2].map(i => g32(a + o.tk, i));
    if (o.hasR) { if (o.rm === 'lerp16 z') { const q = [o.r0[0], o.r0[1], o.r0[2] + o.r1 * g16(a + o.rk, 0)]; out.q = [...q, W(...q)]; } else if (o.rm === 'float quat') out.q = [0, 1, 2, 3].map(i => g32(a + o.rk, i)); else if (o.rm[0] === 't') { const p = a + o.rk, R = Math.SQRT1_2, n = o.rm === 'three10' ? V.getUint32(p) : 0, q = o.rm === 'three float' ? [0, 1, 2].map(i => g32(p, i)) : o.rm === 'three16' ? [0, 1, 2].map(i => (g16(p, i) * 2 - 1) * R) : [n >>> 22, n >>> 12 & 1023, n >>> 2 & 1023].map(x => (x / 1023 * 2 - 1) * R); q.splice(o.rm === 'three10' ? n & 3 : V.getUint8(p + (o.rm === 'three16' ? 6 : 12)) & 3, 0, W(...q)); out.q = q; } else if (o.rm === 'packed16') out.q = [0, 1, 2, 3].map(i => g16(a + o.rk, i) * 2 - 1); else { const q = o.rm === 'const xyz' ? o.r0.slice() : [0, 1, 2].map(i => o.r0[i] + o.r1[i] * g16(a + o.rk, i)); out.q = [...q, W(...q)]; } }
    if (o.hasS) out.s = o.sm === 'const' ? o.s0.slice() : [0, 1, 2].map(i => o.s0[i] + o.s1[i] * g16(a + o.sk, i));
    return out;
  };
  return { version: ver, flags, frames, stride, nodes, sample, sum: true };
}
// Smash 4 stores the size a bone has in the end, its parents' included: 0.35 on every bone of a guest in Smashville, 1.5 and then 4.5 on an Arwing. Here that becomes each bone's own size, as the math, BRRES and the other formats need it. mine(i): does bone i hold such a total
function ownSizes(bones, mine) { const one = s => Math.abs(s[0] - 1) < 1e-6 && Math.abs(s[1] - 1) < 1e-6 && Math.abs(s[2] - 1) < 1e-6; if (bones.every(b => one(b.s))) return bones; const W = [], f = i => { if (W[i]) return W[i]; const b = bones[i]; if (b.parent < 0) return W[i] = M.trs([0, 0, 0], b.q, b.s); const P = f(b.parent); if (mine(i)) { const R = M.mul(P, M.trs([0, 0, 0], b.q, [1, 1, 1])), L = [0, 4, 8].map(k => Math.hypot(R[k], R[k + 1], R[k + 2])); if (L.some(x => Math.abs(x - 1) > 1e-6)) b.s = b.s.map((x, c) => L[c] > 1e-9 ? x / L[c] : 1); } return W[i] = M.mul(P, M.trs([0, 0, 0], b.q, b.s)); }; bones.forEach((_, i) => f(i)); return bones; }
// The bones below a flight path at the top of the skeleton, the path itself included (the seagulls of Delfino Plaza); null when there is none
const onPath = vbn => { const B = vbn.bones, path = i => /PathMotion/.test(B[i].name) && (B[i].parent < 0 || B[B[i].parent].hash === -1), l = B.map((_, i) => { for (let k = i, n = 0; k >= 0 && n++ < 999; k = B[k].parent) if (path(k)) return true; return false; }); return l.includes(true) ? l : null; };
const totalSizes = pose => worldMats(pose).map(m => [0, 4, 8].map(k => Math.hypot(m[k], m[k + 1], m[k + 2])));
function ownOmo(vbn, omo) { // the same animation with each bone's own size
  if (!omo || !omo.sum || !vbn) return omo; const at = new Map(vbn.bones.map((b, i) => [b.hash, i])); if (!omo.nodes.some(n => n.hasS && at.has(n.hash) && !(n.s0 && !n.s1 && n.s0.every(x => x === 1)))) return { ...omo, sum: false }; const memo = new Map(), pose = f => { if (!memo.has(f)) { if (memo.size > 64) memo.clear(); memo.set(f, poseAt(vbn, omo, f)); } return memo.get(f); };
  return { ...omo, sum: false, sample: (n, f) => { const v = omo.sample(n, f), i = at.get(n.hash); return v.s && i !== undefined ? { ...v, s: pose(Math.max(0, Math.min(omo.frames - 1, f)))[i].s.slice() } : v; } }; }
function poseAt(vbn, omo, frame) { // local TRS per bone, interpolated between whole frames
  const bones = vbn.bones.map(b => ({ parent: b.parent, t: b.t, q: b.q, s: b.s })); if (vbn.sum) ownSizes(bones, () => true); const sized = new Set();
  if (omo) {
    const n = omo.frames; let f = ((frame % n) + n) % n; const a = Math.floor(f), k = f - a, b = Math.min(a + 1, n - 1);
    for (const o of omo.nodes) { const i = vbn.bones.findIndex(x => x.hash === o.hash); if (i < 0) continue; const A = omo.sample(o, a), B = k ? omo.sample(o, b) : A, mix = (x, y) => x.map((v, j) => v + (y[j] - v) * k);
      if (A.t) bones[i].t = mix(A.t, B.t); if (A.s) { bones[i].s = mix(A.s, B.s); sized.add(i); }
      if (A.q) { let q = B.q; if (A.q.reduce((s, v, j) => s + v * q[j], 0) < 0) q = q.map(v => -v); q = mix(A.q, q); const l = Math.hypot(...q) || 1; bones[i].q = q.map(v => v / l); } }
    if (omo.sum && sized.size) ownSizes(bones, i => sized.has(i));
  }
  return bones;
}

// ---------------------------------------------------------------- light.bin
const LIGHT_SETS = ['Fighter', ...Array.from({ length: 16 }, (_, i) => 'Stage ' + i)];
function parseLIGH(u8) {
  const r = new R(u8); if (td.decode(u8.subarray(0, 4)) !== 'LIGH') throw Error('Not a light.bin file');
  r.p = 4; const version = r.u32(), count = r.u32(), step = version < 5 ? 1 /* Pilotwings' older file has no such number */ : Math.max(1, r.u32()), start = r.u32(), stride = (u8.length - start) / count;
  const V = r.v;
  const sample = (fr, set, li) => { const a = start + stride * fr + (set * 29 + li * 7) * 4; return { on: V.getInt32(a), dir: [V.getFloat32(a + 4), V.getFloat32(a + 8), V.getFloat32(a + 12)], hsv: [V.getFloat32(a + 16), V.getFloat32(a + 20), V.getFloat32(a + 24)], at: a }; };
  const mask = (fr, set) => V.getUint32(start + stride * fr + (set * 29 + 28) * 4);
  const tail = fr => { const o = []; for (let i = 17 * 29 * 4; i < stride; i += 4) o.push(V.getUint32(start + stride * fr + i)); return o; };
  // Camera-move files keep the lights still after the move. That tail is not animation, so it is left out.
  const diff = (a, b) => { let m = 0; for (let s = 0; s < 17; s++) for (let k = 0; k < 4; k++) { const A = sample(a, s, k), B = sample(b, s, k); if (A.on !== B.on) return 9; if (A.on >= 0) for (let c = 0; c < 3; c++) m = Math.max(m, A.on ? Math.abs(A.dir[c] - B.dir[c]) : 0, Math.abs(A.hsv[c] - B.hsv[c]) * (c ? 1 : 1 / 360)); } return m; };
  let end = count - 1, jump = 0; while (end > 0 && diff(end - 1, count - 1) < 1e-4) end--; for (let i = 1; i <= end; i++) jump = Math.max(jump, diff(i - 1, i));
  const frames = end + 1, loops = frames === count && diff(end, 0) <= jump * 2 + 1e-4, L = { version, frames, count, step, header: step, start, stride, loops, sample, mask, tail, cap: 0, pair: false /* cap is the length of the .omo this file belongs to, so the lights last exactly as long */, get used() { return L.pair ? Math.min(count, Math.ceil((L.cap - 1) / L.step) + 1) : loops || !L.cap ? frames : Math.min(frames, Math.ceil((L.cap - 1) / L.step) + 1); }, get length() { return L.pair ? L.cap : loops ? frames * L.step : Math.min((frames - 1) * L.step + 1, L.cap || Infinity); } };
  L.at = (frame, set) => { if (L.pair) frame %= L.cap; let f = frame / L.step; f = loops ? ((f % frames) + frames) % frames : Math.max(0, Math.min(frames - 1, f)); const a = Math.floor(f), b = loops ? (a + 1) % frames : Math.min(frames - 1, a + 1), k = f - a; return [0, 1, 2, 3].map(i => { const A = sample(a, set, i), B = sample(b, set, i); if (A.on === 1 && B.on === 1) { const d = A.dir.map((v, j) => v + (B.dir[j] - v) * k), l = Math.hypot(...d) || 1; A.dir = d.map(v => v / l); A.hsv = A.hsv.map((v, j) => j ? v + (B.hsv[j] - v) * k : v); } return A; }); };
  return L;
}
// One light sample lasts as many animation frames as the header says: checked against all 16 camera moves of XDolpic, where only that spacing keeps
// the lights still relative to the terrain. A camera-move file lasts as long as its .omo (961, 1081 or 1200 frames there). The samples after that are padding.
function parseLIGH2(u8) { // light2.bin (version 0): two directional lights, each a direction and a hue, saturation, value
  const r = new R(u8); r.p = 8; const n = r.u32(), out = []; for (let i = 0; i < n * 2 && r.p + 24 <= u8.length; i++) out.push({ on: 1, dir: r.f(3), hsv: r.f(3) }); return out;
}
// The other light.bin (Castle Siege, Palutena's Temple): a param file with one group of three fixed lights, each the direction it travels (three floats), then as whole numbers hue in degrees, saturation and value in percent
const isFixedLights = g => { const x = g[g.length - 1]; return !!x && x.entries > 0 && x.entries < 16 && x.values.length >= x.entries * 6 && x.values.slice(0, x.entries * 6).every((v, i) => v.t === (i % 6 < 3 ? 'f32' : 's32')); };
function fixedLights(g) { const x = g[g.length - 1], v = x.values.slice(0, x.entries * 6).map(x => x.v), o = []; /* three more zeros follow, meaning unknown */ for (let i = 0; i < v.length; i += 6) { const dir = v.slice(i, i + 3), hsv = [v[i + 3], v[i + 4] / 100, v[i + 5] / 100]; o.push({ on: hsv[2] || dir.some(d => d !== 1) ? 1 : -1 /* a slot that is not used: direction (1, 1, 1), black */, dir, hsv }); } return o; }
// Which of several files goes with an animation: "lightCam1_2.bin" and "..._Cam1_2.mta" with "..._Cam1_2.omo"
const animTag = n => n.replace(/\.\w+$/, '').replace(/^light_?/i, '').toLowerCase();
function bestMatch(name, list) { const a = animTag(name); let best = -1, bs = 0; list.forEach((n, i) => { const b = animTag(n), s = a === b ? 1e3 : b && a.endsWith('_' + b) ? b.length : (() => { let k = 0; while (k < Math.min(a.length, b.length) && a[a.length - 1 - k] === b[b.length - 1 - k]) k++; return k >= 3 && /[_]/.test(a.slice(-k - 1)) ? k * .5 : 0; })(); if (s > bs) { bs = s; best = i; } }); return best; }
// ---------------------------------------------------------------- texture names
// A .nut has no names. Each texture only has the number in its GIDX block, and in a stage that is 0x20000000 plus a running index, not a hash of a name. These names are made from what the model does with a texture: <object or model>_<use>_<index>.
const FIXED_TEX = { 0x10101000: 'StageMapLow', 0x10102000: 'StageMapHigh', 0x10040000: 'PunchOut', 0x10040001: 'PokemonStadium', 0x10080000: 'DummyRamp', 0x10100000: 'ShadowMap' }, // shared by the game, as Smash Forge names them
  TEX_USE = { diffuse: 'col', blend: 'col2', layer2: 'col2', layer3: 'col3', diffuse2: 'col2', diffuse3: 'col3', normal: 'nrm', cube: 'env', stage: 'env', sphere: 'env', ramp: 'ramp', dummyramp: 'ramp', ao: 'ao' };
const texKey = t => { if (t.key) return t.key; let c = -1; const d = t.faces[0]; if (!d) return ''; for (let i = 0; i < d.length; i++) { c ^= d[i]; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return t.key = hex((c ^ -1) >>> 0) + '_' + t.w + 'x' + t.h; };
function textureNames(nud, model, tex = new Map(), mta = null) {
  const ids = [...tex.keys()], known = (G.S4N || (typeof require !== 'undefined' ? require('./names.js') : {})).TEXTURES || {};
  const tidy = s => String(s || '').replace(/_O_.*$/, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40), own = tidy(model).replace(/^(dyr|stc|dys)_/i, '').replace(/_set$/i, '') || 'model', use = new Map(), out = new Map(), plain = /(^|_)(trans(?![a-z])|compress|group\d*$|null|polySurface|pCube|pPlane|pCylinder|A__|root)/;
  for (const g of nud.meshes) for (const p of g.polys) p.materials.forEach(m => m.textures.forEach((t, i) => { if (!use.has(t.id)) use.set(t.id, { o: new Set(), r: {} }); const u = use.get(t.id), r = TEX_USE[m.roles[i]] || 'tex'; u.o.add(tidy(g.name)); u.r[r] = (u.r[r] || 0) + (m.helper ? .01 : 1); }));
  const swaps = new Set(); if (mta) for (const x of mta.mats) if (x.pat) for (let f = 0; f < mta.frames; f++) swaps.add(mtaPat(x.pat, f));
  for (const id of new Set([...use.keys(), ...swaps, ...ids])) { if (FIXED_TEX[id]) { out.set(id, FIXED_TEX[id]); continue; } const seen = tex.get(id) && known[texKey(tex.get(id))]; if (seen) { out.set(id, seen); continue; } const u = use.get(id), o = u && u.o.size === 1 ? [...u.o][0].replace(/^(dyr|stc|dys)_/i, '') : '', base = o.length > 2 && !plain.test([...u.o][0]) && !own.toLowerCase().endsWith(o.toLowerCase()) ? o : own, r = u ? Object.entries(u.r).sort((a, b) => b[1] - a[1])[0][0] : swaps.has(id) ? 'col' : 'tex'; out.set(id, `${base}_${r}_${id >>> 24 === 0x20 ? (id & 0xFFFFFF).toString(16).toUpperCase().padStart(2, '0') : hex(id)}`); }
  return out;
}
// ---------------------------------------------------------------- param .bin
function parseParam(u8) {
  const r = new R(u8), T = { 1: 'u8', 2: 's8', 3: 'u16', 4: 's16', 5: 'u32', 6: 's32', 7: 'f32', 8: 'string' }, groups = []; let cur = null; r.p = 8;
  if (r.v.getUint32(0) !== 0xFFFF0000) throw Error('Not a param file');
  while (r.p < u8.length) {
    const t = r.u8(), at = r.p;
    if (t === 0x20) { cur = { entries: r.u32(), values: [] }; groups.push(cur); continue; }
    let v; if (t === 1) v = r.u8(); else if (t === 2) v = r.v.getInt8(r.p++); else if (t === 3) v = r.u16(); else if (t === 4) v = r.s16(); else if (t === 5) v = r.u32(); else if (t === 6) v = r.s32(); else if (t === 7) v = r.f32(); else if (t === 8) { const n = r.u32(); v = r.str(r.p, n); r.p += n; } else throw Error('Unknown param type 0x' + t.toString(16));
    if (!cur) { cur = { entries: 0, values: [] }; groups.push(cur); } cur.values.push({ t: T[t], v, at });
  }
  for (const g of groups) g.stride = g.entries ? g.values.length / g.entries : g.values.length;
  return groups;
}
// ---- names for the values of render_param.bin and light_set_param.bin. Most come from the param_labels of Smash Forge; the glow was checked with a picture of Castle Siege, whose sun stands where render_param.bin says
const PN = {
  render_param: { groups: ['Shadows', 'Group 2', 'Reflections', 'Glow', 'Screen layers'], 0: { 3: ['Shadows', '0 off, 1 on'], 6: ['Shadow map bias'] },
    2: { 16: ['Cube map'], 17: ['Screen reflection', '0 off, 1 on'], 20: ['Screen reflection strength'], 23: ['Reflection red', '', 'rgb'], 24: ['Reflection green'], 25: ['Reflection blue'], 26: ['Reflection strength'], 27: ['Glow shown', '0 off, 1 on. The glow only appears when this and “Glow” are both on'] },
    3: { 0: ['Glow', '0 off, 1 on'], 1: ['Glow strength', 'On what is behind the glow'], 2: ['Glow strength in front', 'On what stands in front of the glow'], 3: ['Glow outer size'], 4: ['Glow inner size'], 5: ['Glow X'], 6: ['Glow Y'], 7: ['Glow Z'], 8: ['Glow red', '', 'rgb'], 9: ['Glow green'], 10: ['Glow blue'], 46: ['Effects width'], 47: ['Effects height'] }, 4: { 64: ['2D characters', '0 off, 1 on'] } },
  light_set_param: { groups: ['General', 'Lights', 'Fog'], 0: { 0: ['Use these lights', '0: the game uses light.bin'], 4: ['Shadows'], 7: ['Fresnel light'], 8: ['Fresnel sky hue', '', 'hsv'], 9: ['Fresnel sky saturation'], 10: ['Fresnel sky intensity'], 11: ['Fresnel ground hue', '', 'hsv'], 12: ['Fresnel ground saturation'], 13: ['Fresnel ground intensity'], 14: ['Fresnel sky angle'], 15: ['Fresnel ground angle'], 17: ['Fighter shadow hue', '', 'hsv'], 18: ['Fighter shadow saturation'], 19: ['Fighter shadow intensity'], 20: ['Stage casts shadows'], 21: ['Shadow hue', '', 'hsv'], 22: ['Shadow saturation'], 23: ['Shadow intensity'], 27: ['Fighter spotlight strength (unsure)'], 28: ['Fighter diffuse colour'], 29: ['Diffuse hue', '', 'hsv'], 30: ['Diffuse saturation'], 31: ['Diffuse intensity'], 32: ['Fighter ambient colour'], 33: ['Ambient hue', '', 'hsv'], 34: ['Ambient saturation'], 35: ['Ambient intensity'], 47: ['Specular, zoomed in'], 53: ['Diffuse, zoomed in (unsure)'], 56: ['Diffuse, zoomed in (unsure), 2'], 59: ['Specular, zoomed out'], 65: ['Diffuse, zoomed out'] } } };
const paramBase = n => n.replace(/^.*[\\/]/, '').replace(/\.bin$/i, '').replace(/_\d+$/, '').toLowerCase();
function paramRows(name, groups) { // -> [{ title, rows: [{ name, note, col, v, t, known }] }], in the same order for every file of one kind
  const b = paramBase(name), N = PN[b] || {}, L8 = ['', 'on', 'hue', 'saturation', 'intensity', 'X angle', 'Y angle', 'Z angle'], F3 = ['hue', 'saturation', 'intensity'];
  return groups.map((g, i) => ({ title: N.groups && N.groups[i] || (g.entries ? `Group ${i + 1}, ${g.entries} entries` : `Group ${i + 1}`), rows: g.values.map((x, k) => { const row = (name, known, note = '', col = '') => ({ name, note, col, known, v: x.v, t: x.t });
    if (b === 'light_set_param' && i === 1) { const e = k >> 3, w = L8[k & 7], who = e < 4 ? 'Fighters' : `Light set ${(e >> 2) - 1}`; return row(`${who}, light ${(e & 3) + 1}${w ? ' ' + w : ', value 1'}`, !!w, (k & 7) === 1 ? '-1 or 0: off' : '', (k & 7) === 2 ? 'hsv' : ''); }
    if (b === 'light_set_param' && i === 2 && k < g.entries * 3) { const e = k / 3 | 0; return row(`${e ? 'Fog set ' + (e - 1) : 'Fighter fog'} ${F3[k % 3]}`, true, '', k % 3 ? '' : 'hsv'); }
    const q = N[i] && N[i][k]; if (q) return row(...[q[0], true, q[1], q[2]]); const w = Math.round(g.stride); return row(g.entries > 1 && w === g.stride ? `Entry ${(k / w | 0) + 1}, value ${k % w + 1}` : `Value ${k + 1}`, false); }) })); }
function renderParam(groups) { // what the viewer draws of a render_param.bin: the glow, usually round the sun
  const v = groups[3] && groups[3].values.map(x => x.v), sw = groups[2].values[27]; /* the glow has two switches. In the game Delfino Plaza has none although the one next to its settings is on; both are on only for Castle Siege's first area, the two Battlefields and the Umbra Clock Tower */ if (!v || v.length < 11 || !v.slice(1, 11).every(x => typeof x === 'number')) return null; return { glow: { on: v[0] === 1 && (!sw || sw.v === 1), back: v[1], front: v[2], outer: v[3], inner: v[4], pos: v.slice(5, 8), col: v.slice(8, 11) } }; }
function lightDirFromEuler(rx, ry, rz) { // same convention light.bin bakes: returned vector points TOWARD the light
  const d = Math.PI / 180, [a, b, c] = [rx * d, ry * d, rz * d]; let x = 0, y = -Math.sin(a), z = Math.cos(a);
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)]; [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)]; return [x, y, z];
}
function lightSet(groups) {
  const g = i => groups[i].values.map(x => x.v), s = g(0), L = g(1), F = g(2), sg = v => v > 0x7FFFFFFF ? v - 2 ** 32 : v;
  return { useParam: s[0], fresnel: { on: s[7], sky: s.slice(8, 11), ground: s.slice(11, 14), skyAngle: s[14], groundAngle: s[15] }, diffuse: s.slice(29, 32), ambient: s.slice(33, 36), sets: Array.from({ length: groups[1].entries / 4 }, (_, i) => [0, 1, 2, 3].map(k => { const v = L.slice((i * 4 + k) * 8, (i * 4 + k) * 8 + 8); return { on: sg(v[1]), hsv: v.slice(2, 5), rot: v.slice(5, 8), dir: lightDirFromEuler(...v.slice(5, 8)).map(x => -x) }; })), fog: Array.from({ length: groups[2].entries }, (_, i) => F.slice(i * 3, i * 3 + 3)) };
}

// ---------------------------------------------------------------- XMB
function parseXMB(u8) {
  const r = new R(u8); r.p = 4; const [nn, nv, np, nm, so, no, po, mo, st, vt] = Array.from({ length: 10 }, () => r.u32());
  const nodes = [], S = o => r.str(st + o);
  for (let i = 0; i < nn; i++) { r.p = no + i * 16; const name = S(r.u32()), pc = r.u16(), cc = r.u16(), fp = r.u16(), unk = r.u16(), parent = r.s16(), mapped = r.s16(), props = []; for (let k = 0; k < pc; k++) { r.p = po + (fp + k) * 8; const a = r.u32(), b = r.u32(); props.push([S(a), r.str(vt + b)]); } nodes.push({ name, props, parent, children: cc, mapped, unk }); }
  return nodes;
}

// ---------------------------------------------------------------- LVD
function parseLVD(u8) {
  const r = new R(u8); r.p = 11; const L = { collisions: [], spawns: [], respawns: [], camera: [], blast: [], damage: [], items: [], shapes: [], points: [], counts: [] };
  const base = () => { const iv = u8[r.p], ver = u8[r.p + 1]; r.p += 13; const o = { name: r.str(r.p, 0x38) }; r.p += 0x39; o.sub = r.str(r.p, 0x40); r.p += 0x41; o.start = r.f(3); if (ver < 3) { /* an older entry, as in Metroid's Pyrosphere25B_00.lvd */ o.useStart = 0; o.unk1 = 0; o.unk2 = [0, 0, 0]; o.unk3 = 0; o.bone = ''; o.old = iv < 3; return o; } o.useStart = r.u8(); r.p++; o.unk1 = r.s32(); r.p++; o.unk2 = r.f(3); o.unk3 = r.s32(); r.p++; o.bone = r.str(r.p, 0x40); r.p += 0x40; return o; };
  const shape = () => { r.p++; const s = { type: r.u32(), v: r.f(4), pts: [] }; r.p += 2; for (let n = r.u32(); n--;) { r.p++; s.pts.push(r.f(2)); } return s; };
  const sec = (list, fn) => { r.p; const n = r.u32(); L.counts.push(n); for (let i = 0; i < n; i++) { const o = base(); fn(o); list.push(o); } r.p++; };
  const vecs = () => { r.p++; const a = []; for (let n = r.u32(); n--;) { r.p++; a.push(r.f(2)); } return a; };
  sec(L.collisions, o => { o.flags = [r.u8(), r.u8(), r.u8(), r.u8()]; o.verts = vecs(); o.normals = vecs(); r.p++; o.cliffs = []; for (let n = r.u32(); n--;) { const c = base(); r.p++; c.pos = r.f(2); c.angle = r.f32(); if (c.old) { delete c.old; c.line = 0; let bd = Infinity; o.verts.slice(1).forEach((v, i) => o.verts.slice(i, i + 2).forEach(w => { const d = Math.hypot(w[0] - c.pos[0] + o.start[0], w[1] - c.pos[1] + o.start[1]); if (d < bd) { bd = d; c.line = i; } })); } else c.line = r.s32(); o.cliffs.push(c); } o.mats = []; if (o.old) { delete o.old; o.mats = o.normals.map(() => ({ type: 0, flags: 0 })); return; } r.p++; for (let n = r.u32(); n--;) { r.p++; const m = u8.slice(r.p, r.p + 12); r.p += 12; o.mats.push({ type: m[3], flags: m[10] }); } });
  const pt = o => { r.p++; o.pos = r.f(2); }, bd = o => { r.p++; [o.left, o.right, o.top, o.bottom] = r.f(4); };
  sec(L.spawns, pt); sec(L.respawns, pt); sec(L.camera, bd); sec(L.blast, bd);
  for (const l of [L.spawns, L.respawns, L.camera, L.blast]) l.forEach(o => { delete o.old; }); L.enemies = []; if (u8[4] < 5) { L.end = r.p; return L; } // the older kind has no more than this
  try { for (let i = 6; i < 12; i++) { const n = r.u32(); L.counts.push(n); if (n && i === 6) { /* enemy generators (the fortress of Final Destination): each entry starts with its name and place, and shapes of different length follow */ for (let k = 0, q = r.p; k < n && q < u8.length - 0xC0; q++) if (u8[q + 4] === 0x77 && u8[q + 5] === 0x35 && u8[q + 6] === 0xBB && u8[q + 7] === 0x75) { r.p = q; L.enemies.push(base()); q = r.p; k++; } return L; } if (n) return L; r.p++; }
    sec(L.damage, o => { r.p++; o.type = r.u32(); o.v = r.f(7); r.p += 5; });
    sec(L.items, o => { r.p++; o.id = r.u32(); r.p += 2; o.sections = []; for (let n = r.u32(); n--;) { r.p++; o.sections.push(shape()); } });
    sec(L.shapes, o => { r.p++; o.id = r.u32(); o.shape = shape(); });
    sec(L.points, o => { r.p++; o.id = r.u32(); r.p++; o.type = r.u32(); o.pos = r.f(3); r.p += 16; }); L.end = r.p;
  } catch (e) { L.error = String(e); }
  return L;
}
const COLL_MAT = ['Basic', 'Rock', 'Grass', 'Soil', 'Wood', 'Iron', 'Heavy metal', 'Carpet', 'Alien', 'Creature', 'Shallow water', 'Soft', 'Slippery', 'Snow', 'Ice', 'Game & Watch', 'Oil', 'Cardboard', 'Spikes', 'Hazard 2', 'Hazard 3', 'Electroplankton', 'Cloud', 'Subspace', 'Brick', 'Unknown 19', '8-bit', 'Grate', 'Sand', 'Home-run', 'Water', 'Hurt', 'Unknown 20'];

// ---------------------------------------------------------------- maths (column-major 4x4)
const M = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  trs(t, q, s) { const [x, y, z, w] = q; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; },
  inv(m) { const a = m, d = [a[0], a[1], a[2], a[4], a[5], a[6], a[8], a[9], a[10]], det = d[0] * (d[4] * d[8] - d[5] * d[7]) - d[3] * (d[1] * d[8] - d[2] * d[7]) + d[6] * (d[1] * d[5] - d[2] * d[4]), k = 1 / det; if (!det) return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]; /* a bone of size 0: what hangs on it shrinks to a point */
    const i = [(d[4] * d[8] - d[5] * d[7]) * k, (d[2] * d[7] - d[1] * d[8]) * k, (d[1] * d[5] - d[2] * d[4]) * k, (d[5] * d[6] - d[3] * d[8]) * k, (d[0] * d[8] - d[2] * d[6]) * k, (d[2] * d[3] - d[0] * d[5]) * k, (d[3] * d[7] - d[4] * d[6]) * k, (d[1] * d[6] - d[0] * d[7]) * k, (d[0] * d[4] - d[1] * d[3]) * k];
    const [x, y, z] = [a[12], a[13], a[14]]; return [i[0], i[1], i[2], 0, i[3], i[4], i[5], 0, i[6], i[7], i[8], 0, -(i[0] * x + i[3] * y + i[6] * z), -(i[1] * x + i[4] * y + i[7] * z), -(i[2] * x + i[5] * y + i[8] * z), 1]; },
  pt: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]],
  dir: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]],
};
function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
function eulerQ(e) { const h = (v, i) => { const q = [0, 0, 0, Math.cos(v / 2)]; q[i] = Math.sin(v / 2); return q; }; return qmul(qmul(h(e[2], 2), h(e[1], 1)), h(e[0], 0)); } // Rz*Ry*Rx
// The skeleton exactly as the .vbn stores it, placeholders included, like Smash Forge draws it. Only for showing bones and for the rest pose of a .brres: the meshes stand on the clean one
const storedT = b => b.t0 && b.t.every(x => !x) ? b.t0 : b.t;
const storedPose = vbn => { const l = vbn.bones.map(b => ({ parent: b.parent, t: storedT(b).slice(), q: b.r ? eulerQ(b.r) : b.q, s: b.s })); return vbn.sum ? ownSizes(l, () => true) : l; };
function quatE(q) { const [x, y, z, w] = q, s = 2 * (w * y - z * x); return Math.abs(s) > .9999999 ? [Math.atan2(2 * (x * w - y * z), 1 - 2 * (x * x + z * z)) , Math.sign(s) * Math.PI / 2, 0] : [Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)), Math.atan2(s, Math.hypot(1 - 2 * (y * y + z * z), 2 * (w * z + x * y))), Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z))]; }
function worldMats(bones) { const o = []; const f = i => o[i] || (o[i] = bones[i].parent < 0 ? M.trs(bones[i].t, bones[i].q, bones[i].s) : M.mul(f(bones[i].parent), M.trs(bones[i].t, bones[i].q, bones[i].s))); bones.forEach((_, i) => f(i)); return o; }
// How strongly NU_reflectionParams.x adds the cube map, measured from game screenshots: 0.4 on the Shine Sprite and bells (A6081005), 0.1 on the white parts of the moving platforms (A6091005), 0.85 on the roofs and stones of Castle Siege (A6111045, A6111005)
const reflStrength = m => ({ 9: .1, 17: .85 })[m.flags >>> 16 & 255] || .4;
function hsv(h, s, v) { h = ((h % 360) + 360) % 360 / 60; const c = v * s, x = c * (1 - Math.abs(h % 2 - 1)), m = v - c, a = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h)]; return a.map(k => k + m); }

function detect(name, u8) {
  const m = td.decode(u8.subarray(0, 4)), n = name.toLowerCase();
  if (m === 'NDP3' || m === 'NDWD') return 'nud'; if (['NTWU', 'NTP3', 'NTWD'].includes(m)) return n.includes('cube') ? 'cube' : 'nut'; if (m === 'VBN ' || m === ' NBV') return 'vbn'; if (m === 'OMO ') return 'omo'; if (m === 'LIGH') return u8.length >= 8 && !u8[7] && !u8[6] ? 'light2' : 'light'; if (m === 'XMB ') return 'xmb'; if (/^MTA[234]$/.test(m)) return 'mta';
  if (td.decode(u8.subarray(6, 10)) === 'LVD1' || n.endsWith('.lvd')) return 'lvd'; if (u8[0] === 255 && u8[1] === 255 && !u8[2] && !u8[3]) { if (n.includes('light_set')) return 'lightset'; if (/^render_param/.test(n.replace(/^.*[\\/]/, ''))) return 'render'; try { if (/light/.test(n) && isFixedLights(parseParam(u8))) return 'lightfix'; } catch (e) { /* some other param file */ } return 'param'; } return null;
}
// How far the normal map moves the diffuse texture. Shader E2 with plain transparency (dst 1) is a pane of glass: the game shows its texture undistorted there. On water (dst 2) it ripples.
const bendOf = m => { const n = (m.params || {}).NU_normalParams; return !n || m.flags >>> 24 === 0xE2 && m.dst === 1 ? 0 : n[0] * n[2] || 0; };
const API = { hear: (h, n) => heard.set(h >>> 0, n), paramRows, paramBase, renderParam, storedT, storedPose, R, bendOf, parseNUD, parseNUT, writeNUT, texCopy, makeMat, untile, surface, decodeTex, parseVBN, parseOMO, poseAt, onPath, ownSizes, totalSizes, ownOmo, parseLIGH, parseLIGH2, fixedLights, bestMatch, parseMTA, mtaProp, mtaPat, textureNames, matHash, matName, matShort, texKey, mtaVis, mtaFor, mtaMat, mtaHidden, mtaMeshes, matUV, matGain, layerUV, opaque, settle, diffuseColor, reflStrength, assignRoles, patchUV, writeNUD, parseParam, lightSet, lightDirFromEuler, parseXMB, parseLVD, detect, M, qmul, eulerQ, quatE, worldMats, hsv, hex, LIGHT_SETS, COLL_MAT, DUMMY, half };
if (typeof module !== 'undefined') module.exports = API; G.S4 = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
