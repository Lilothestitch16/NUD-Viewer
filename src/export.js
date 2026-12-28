// Exporters: SCN0, glTF/GLB, FBX 7.4 binary, COLLADA, Valve SMD, Wii BRRES (MDL0 v9 + TEX0 v1 + CHR0 v4).
(function (G) {
'use strict';
const S = G.S4 || require('./formats.js'), SH = G.S4SH || require('./shadow.js'), KY = G.S4K || require('./keys.js'), B4 = G.S4B || require('./bones.js'), M = S.M, te = new TextEncoder(), D = 180 / Math.PI;
const idT = [0, 0, 0], idQ = [0, 0, 0, 1], idS = [1, 1, 1], n6 = x => +x.toFixed(6) || 0;
let names = new Map(); const useNames = m => { names = m || new Map(); }, texName = id => names.get(id) || 'tex_' + S.hex(id), tag = (id, t) => { const n = texName(id); return new RegExp('_' + t + '(_|$)').test(n) ? n : n + '_' + t; }, safe = s => s.replace(/[^\w.-]/g, '_');

class W { // growable big/little endian writer
  constructor(le) { this.b = new Uint8Array(1 << 16); this.v = new DataView(this.b.buffer); this.p = 0; this.le = !!le; }
  need(n) { if (this.p + n > this.b.length) { const b = new Uint8Array(Math.max(this.b.length * 2, this.p + n)); b.set(this.b); this.b = b; this.v = new DataView(b.buffer); } }
  u8(x) { this.need(1); this.b[this.p++] = x; return this; }
  u16(x) { this.need(2); this.v.setUint16(this.p, x, this.le); this.p += 2; return this; }
  u32(x) { this.need(4); this.v.setUint32(this.p, x, this.le); this.p += 4; return this; }
  // 32-bit BrawlBox damages some numbers just by reading them: bytes that look like a signalling NaN when swapped (xx 80-BF 7F/FF, 1 in 512) come out with another bit set, which moves a
  // vertex by up to 2 units. Big-endian files here never hold such a number: the last bit is dropped instead.
  f32(x) { this.need(4); this.v.setFloat32(this.p, x, this.le); if (!this.le && (this.b[this.p + 3] & 127) === 127 && this.b[this.p + 2] >> 6 === 2) this.b[this.p + 3]--; this.p += 4; return this; }
  f64(x) { this.need(8); this.v.setFloat64(this.p, x, this.le); this.p += 8; return this; }
  i64(x) { this.need(8); this.v.setBigInt64(this.p, BigInt(x), this.le); this.p += 8; return this; }
  fs(a) { for (const x of a) this.f32(x); return this; }
  bytes(a) { this.need(a.length); this.b.set(a, this.p); this.p += a.length; return this; }
  str(s) { return this.bytes(te.encode(s)); }
  zero(n) { this.need(n); this.b.fill(0, this.p, this.p + n); this.p += n; return this; }
  align(n, f = 0) { while (this.p % n) this.u8(f); return this; }
  at(p, x) { this.v.setInt32(p, x, this.le); return this; }
  done() { return this.b.slice(0, this.p); }
}
async function pipe(data, fmt) { const cs = new CompressionStream(fmt), w = cs.writable.getWriter(); w.write(data); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c; } return t; })();
const crc = (d, c = ~0) => { for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
async function png(rgba, w, h) {
  const raw = new Uint8Array((w * 4 + 1) * h); for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  const o = new W(); o.bytes([137, 80, 78, 71, 13, 10, 26, 10]);
  const ch = (t, d) => { const b = new Uint8Array(4 + d.length); b.set(te.encode(t)); b.set(d, 4); o.u32(d.length).bytes(b).u32(crc(b)); };
  ch('IHDR', new W().u32(w).u32(h).bytes([8, 6, 0, 0, 0]).done()); ch('IDAT', await pipe(raw, 'deflate')); ch('IEND', new Uint8Array()); return o.done();
}
async function zip(files) { // [{name,data}]
  const o = new W(true), cd = new W(true);
  for (const f of files) {
    const d = typeof f.data === 'string' ? te.encode(f.data) : f.data, z = await pipe(d, 'deflate-raw'), st = z.length >= d.length, b = st ? d : z, c = crc(d), n = te.encode(f.name), at = o.p;
    const h = x => x.u16(20).u16(0x800).u16(st ? 0 : 8).u16(0).u16(0x5C21).u32(c).u32(b.length).u32(d.length).u16(n.length).u16(0);
    h(o.u32(0x04034B50)).bytes(n).bytes(b); h(cd.u32(0x02014B50).u16(20)).u16(0).u16(0).u16(0).u32(0).u32(at).bytes(n);
  }
  const s = o.p, l = cd.p; return o.bytes(cd.done()).u32(0x06054B50).u16(0).u16(0).u16(files.length).u16(files.length).u32(l).u32(s).u16(0).done();
}

// ---------------------------------------------------------------- shared scene
const REF = m => { const i = m.roles.indexOf('cube'); return i < 0 ? 0 : (m.params.NU_reflectionParams || [1])[0]; };
function lightAt(n, lights) { const L = [0, 0, 0]; for (const l of lights) { if (l.on < 0 || l.off) continue; const c = S.hsv(...l.hsv), k = l.on === 0 ? 1 : Math.max(0, -(n[0] * l.dir[0] + n[1] * l.dir[1] + n[2] * l.dir[2])); for (let i = 0; i < 3; i++) L[i] += c[i] * k; } return L; }
function matKey(m) { return JSON.stringify([m.hash, m.flags, m.src, m.dst, m.alphaTest, m.alphaFunc, m.refAlpha, m.cull, m.textures.map(t => [t.id, t.wrapS, t.wrapT]), ...['diffuseColor', 'reflectionParams', 'colorSamplerUV', 'normalSamplerAUV', 'normalSamplerBUV', 'finalColorGain', 'normalParams', 'fogParams', 'colorSampler2UV', 'effColorGain', 'effTransUV', 'effScaleUV'].map(k => m.params['NU_' + k])]); }
function rooted(st) { // Platforms keep loose bones (one per propeller) plus meshes tied to none. Exports need one tree, so a still root goes on top.
  const { nud, vbn } = st, loose = vbn && nud.meshes.some(m => (m.bone < 0 || m.bone >= vbn.bones.length) && m.polys.some(p => !p.skinned)); if (!vbn || (!loose && vbn.bones.filter(b => b.parent < 0).length < 2)) return st;
  let name = 'Root'; while (vbn.bones.some(b => b.name === name)) name += '_'; const N = vbn.bones.length;
  return { ...st, vbn: { ...vbn, bones: [{ name, index: 0, parent: -1, hash: -1, t: idT, q: idQ, s: idS }, ...vbn.bones.map(b => ({ ...b, index: b.index + 1, parent: b.parent < 0 ? 0 : b.parent + 1 }))], inv: [M.id(), ...vbn.inv] }, nud: { ...nud, meshes: nud.meshes.map(m => ({ ...m, bone: m.bone < 0 || m.bone >= N ? 0 : m.bone + 1, polys: m.polys.map(p => p.skinned && p.bi ? { ...p, bi: p.bi.map(i => i + 1) } : p) })) } };
}
function buildScene(st, o = {}) {
  st = rooted(st);
  const { nud, vbn, omo, tex } = st, frame = o.frame || 0, scale = o.scale || 1;
  const lights = o.lights || [], bones = vbn ? vbn.bones : [{ name: 'root', index: 0, parent: -1, hash: 0, t: idT, q: idQ, s: idS }];
  let pose = vbn ? S.poseAt(vbn, o.tpose ? null : omo, frame) : [{ parent: -1, t: idT, q: idQ, s: idS }]; const world1 = S.worldMats(pose);
  pose = pose.map(p => ({ ...p, t: p.t.map(x => x * scale) })); const world = S.worldMats(pose);
  const mats = [], mk = new Map(), meshes = [], used = new Map();
  nud.meshes.forEach((m, mi) => m.polys.forEach((p, pi) => {
    if (o.visible && !o.visible(mi, pi)) return; let src = p.materials[0]; const shadow = !!(src && o.shadows && src.helper && src.dst === 4); if (!src || src.helper && !o.helpers && !shadow) return;
    if (src.textures[0]) S.settle(p, tex.get(src.textures[0].id)); const key = shadow ? 'shadow' + src.cull : matKey(src) + src.zWrite; let k = mk.get(key);
    if (k === undefined) { k = mats.length; mk.set(key, k); const live = (o.keepMats ? st.mtas || (st.mta ? [{ name: 'model', mta: st.mta }] : []) : [{ mta: st.mta }]).flatMap(x => S.mtaFor(x.mta, src)), at = live.length && !o.keepMats ? S.mtaMat(st.mta, src, o.mtaFrame || 0) : null; if (at) src = { ...src, params: { ...src.params, ...at.params }, textures: at.tex !== null && tex.get(at.tex) ? src.textures.map((t, i) => src.roles[i] === 'diffuse' ? { ...t, id: at.tex } : t) : src.textures }; const slot = r => { const i = src.roles.indexOf(r); return i < 0 ? null : src.textures[i]; }; const d = shadow ? null : slot('diffuse') || src.textures[0];
      const real = o.matNames && o.matNames !== 'id' ? S.matName(src) : null; let nm = real ? safe(o.matNames === 'short' ? S.matShort(real) : real) : 'mat_' + S.hex(src.flags) + '_' + (d ? S.hex(d.id).slice(-2) : 'none'); { const b = nm; let c = 0; while (used.has(nm)) nm = b + '_' + ++c; if (!shadow) used.set(nm, 1); } if (shadow) { const q = (used.get('MShadow') || 0) + 1; used.set('MShadow', q); nm = 'MShadow' + q; }
      mats.push({ name: nm, src, shadow, diffuse: d, blend2: slot('blend') || slot('diffuse2') || slot('layer2'), lay: slot('layer2') ? S.opaque(tex.get(slot('diffuse').id) || { opaque: true }) ? 2 : 1 : src.times ? 3 : 0, live, cube: slot('cube'), normal: slot('normal'), refl: REF(src) }); }
    const n = p.nv, dc = S.diffuseColor(src), skinned = p.skinned && vbn, bone = skinned ? -1 : m.bone >= 0 && m.bone < bones.length ? m.bone : 0;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 4), light = new Float32Array(n * 4), Wn = bone >= 0 ? world1[bone] : null;
    const bumpy = o.bump !== false && src.lit && p.hasTan && src.roles.includes('normal') && lights.length > 0, tilt = bumpy ? new Float32Array(n * 2) : null; const sk = skinned ? world1.map((w, i) => M.mul(w, vbn.inv[i])) : null;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) pos[i * 3 + c] = p.pos[i * 3 + c] * scale;
      const v = [p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]], l = Math.hypot(...v) || 1; nrm.set(l > 1e-6 && p.hasNrm ? v.map(x => x / l) : [0, 1, 0], i * 3);
      const vc = [0, 1, 2, 3].map(c => Math.min(2, p.col[i * 4 + c] * 2));
      light.set([vc[0], vc[1], vc[2], Math.min(1, vc[3])], i * 4);
      if (o.bake) { const rot = v => { const r = M.dir(Wn || sk[p.bi[i * 4]] || M.id(), v), q = Math.hypot(...r) || 1; return r.map(x => x / q); }, wn = rot(nrm.subarray(i * 3, i * 3 + 3)); const L = src.lit && lights.length && o.bake !== 'scn0' ? lightAt(wn, lights) : [1, 1, 1]; for (let c = 0; c < 3; c++) { light[i * 4 + c] = Math.max(0, vc[c] * L[c]); col[i * 4 + c] = light[i * 4 + c] * dc[c]; }
        if (bumpy) { const lum = v => { const l = Math.hypot(...v) || 1, k = lightAt(v.map(x => x / l), lights); return k[0] * .299 + k[1] * .587 + k[2] * .114; }, base = Math.max(.05, lum(wn)); [p.tan, p.bit].forEach((a, k) => { const t = rot([a[i * 4], a[i * 4 + 1], a[i * 4 + 2]]); tilt[i * 2 + k] = (lum(wn.map((v, c) => v + t[c] / 2)) - lum(wn.map((v, c) => v - t[c] / 2))) / base; }); } }
      else for (let c = 0; c < 3; c++) col[i * 4 + c] = Math.min(1, vc[c]);
      col[i * 4 + 3] = Math.min(1, vc[3]);
    }
    const nm = safe(m.name || 'mesh' + mi) + (m.polys.length > 1 ? '_' + pi : '');
    meshes.push({ name: nm, group: mi, groupName: safe(m.name || 'mesh' + mi), bone, skinned, mat: k, nv: n, pos, nrm, col, light, tilt, uv: p.uv.length ? p.uv : [new Float32Array(n * 2)], idx: p.idx, bi: p.bi, bw: p.bw, tan: p.hasTan ? p.tan : null, bit: p.bit });
  }));
  const T = new Map(); for (const m of mats) for (const t of m.src.textures) { const x = tex.get(t.id); if (x && !T.has(t.id)) T.set(t.id, x); } if (o.keepMats) for (const m of mats) for (const l of m.live) if (l.pat) for (const id of [l.pat.tex, ...l.pat.keys.map(k => k.tex)]) { const x = tex.get(id); if (x && !x.cube && !T.has(id)) T.set(id, x); }
  return { bones: bones.map((b, i) => ({ name: safe(b.name), parent: b.parent, hash: b.hash, ...pose[i], world: world[i], bindInv: vbn ? (() => { const m = vbn.inv[i].slice(); m[12] *= scale; m[13] *= scale; m[14] *= scale; return m; })() : M.id() })), meshes, mats, tex: T, omo, vbn, scale, atRest: !omo || !!o.tpose, bake: o.bake || false, set: o.set || 0, anim: null, mtas: o.keepMats && (st.mtas || (st.mta ? [{ name: 'model', mta: st.mta }] : [])) || [], nud };
}
// ---- Euler filter. The same rotation can be written with many sets of angles: 360 degrees more, or the other way round (x + 180, 180 - y, z + 180).
// A CHR0 blends between angles, so each key has to use the set that continues the last one. This follows the animation frame by frame, not only from key to key: a part that turns
// 18 degrees per frame is 180 degrees further after 10 frames, and then nobody can tell which way it went.
function eulerFilter(Q) { // Q: a quaternion for every frame -> angles in degrees for every frame
  const near = (e, p) => { const lock = 90 - Math.abs(e[1]) < 1e-3; /* straight up or down only x and z together count: keep z */ if (lock) { const s = Math.sign(e[1]), d = e[0] - s * e[2]; e = [d + s * p[2], e[1], p[2]]; } const wrap = a => a.map((x, i) => x + 360 * Math.round((p[i] - x) / 360)), a = wrap(e), b = wrap([e[0] + 180, 180 - e[1], e[2] + 180]), d = v => v.reduce((t, x, i) => t + Math.abs(x - p[i]), 0); return d(b) < d(a) ? b : a; };
  const raw = Q.map(q => S.quatE(q).map(x => x * D)), run = e0 => { let p = e0, sum = 0, top = 0; const E = raw.map((e, i) => { if (i) { const n = near(e, p); sum += n.reduce((t, x, k) => t + Math.abs(x - p[k]), 0); p = n; } top = Math.max(top, ...p.map(Math.abs)); return p; }); return { E, cost: sum + top * .01 + e0.reduce((t, x) => t + Math.abs(x), 0) * .01 }; };
  const e = raw[0], w = v => v - 360 * Math.round(v / 360), a = run(e), b = run([w(e[0] + 180), w(180 - e[1]), w(e[2] + 180)]); return (b.cost < a.cost - 1e-6 ? b : a).E;
}
// Keys for such a curve: the ones at `frames`, and more wherever the blended angles would be over `tol` degrees off the real rotation. -> { fmt, ax, before, after, added }
function eulerKeys(E, Q, frames, tol = .25) {
  const N = E.length, slope = f => { const a = Math.max(0, f - 1), b = Math.min(N - 1, f + 1); return E[f].map((_, c) => (E[b][c] - E[a][c]) / (b - a || 1)); }, off = (q, r) => { const l = Math.hypot(...q) || 1; return 2 * Math.acos(Math.min(1, Math.abs(q.reduce((t, x, i) => t + x * r[i], 0)) / l)) * D; };
  const at = (a, ma, b, mb, f) => { const h = b - a, t = (f - a) / h, u = t * t, v = u * t; return E[a].map((x, c) => (2 * v - 3 * u + 1) * x + (v - 2 * u + t) * h * ma[c] + (3 * u - 2 * v) * E[b][c] + (v - u) * h * mb[c]); };
  let before = 0, after = 0; const F = [frames[0]], seg = (a, b, first) => { let w = 0, k = -1; const ma = slope(a), mb = slope(b); for (let f = a + 1; f < b; f++) { const e = off(S.eulerQ(at(a, ma, b, mb, f).map(x => x / D)), Q[f]); if (e > w) { w = e; k = f; } } if (first) before = Math.max(before, w); if (w > tol) { k = Math.max(a + 1, Math.min(b - 1, k)); seg(a, k); seg(k, b); } else { after = Math.max(after, w); F.push(b); } };
  for (let i = 1; i < frames.length; i++) seg(frames[i - 1], frames[i], true); const m = F.map(slope);
  return { fmt: 3, before, after, added: F.length - frames.length, ax: [0, 1, 2].map(c => { const v = F.map(f => E[f][c]); return Math.max(...v) - Math.min(...v) < 1e-5 && m.every(x => Math.abs(x[c]) < 1e-6) ? { c: v[0] } : { f: F, v, m: m.map(x => x[c]) }; }) };
}
function sampleAnim(sc, step) { // per-bone TRS tracks for every animated bone
  const { omo, vbn } = sc; if (!omo || !vbn) return null; const fr = []; for (let f = 0; f < omo.frames; f += step) fr.push(f); if (fr[fr.length - 1] !== omo.frames - 1) fr.push(omo.frames - 1);
  const tr = []; for (const o of omo.nodes) { const b = vbn.bones.findIndex(x => x.hash === o.hash); if (b < 0) continue; const t = { bone: b, T: o.hasT ? [] : null, Q: o.hasR ? [] : null, S: o.hasS ? [] : null, E: null }; let pq = null;
    for (const f of fr) { const v = omo.sample(o, f); if (t.T) t.T.push(v.t.map(x => x * sc.scale)); if (t.Q) { let q = v.q; const l = Math.hypot(...q) || 1; q = q.map(x => x / l); if (pq && q.reduce((s, x, i) => s + x * pq[i], 0) < 0) q = q.map(x => -x); t.Q.push(pq = q); } if (t.S) t.S.push(v.s); }
    if (t.Q && sc.euler) { const A = []; let p = null; for (let f = 0; f < omo.frames; f++) { let q = omo.sample(o, f).q; const l = Math.hypot(...q) || 1; q = q.map(x => x / l); if (p && q.reduce((s, x, i) => s + x * p[i], 0) < 0) q = q.map(x => -x); A.push(p = q); } const E = eulerFilter(A); t.E = fr.map(f => E[f]); if (step > 1) t.K = eulerKeys(E, A, fr); }
    else if (t.Q) { let pe = null; t.E = t.Q.map(q => { const e = S.quatE(q).map(x => x * D); if (pe) { const wrap = a => a.map((x, i) => x + 360 * Math.round((pe[i] - x) / 360)), alt = wrap([e[0] + 180, 180 - e[1], e[2] + 180]), b1 = wrap(e), d = a => a.reduce((s, x, i) => s + Math.abs(x - pe[i]), 0); pe = d(alt) < d(b1) ? alt : b1; } else pe = e; return pe; }); }
    tr.push(t); }
  return { frames: fr, tracks: tr, total: omo.frames, step, fps: 60 };
}
async function pngFiles(sc, dir = 'textures/') { const o = []; for (const [id, t] of sc.tex) for (let f = 0; f < t.faces.length; f++) o.push({ name: dir + texName(id) + (t.cube ? '_' + ['px', 'nx', 'py', 'ny', 'pz', 'nz'][f] : '') + '.png', data: await png(S.decodeTex(t, f), t.w, t.h) }); return o; }
const hasAlpha = m => m.src.blendOn ? 'BLEND' : m.src.alphaTest ? 'MASK' : 'OPAQUE';
const wrapGL = w => w === 1 ? 10497 : w === 2 ? 33648 : 33071;

// ---------------------------------------------------------------- glTF 2.0
async function gltf(sc, o = {}) {
  const bin = new W(true), j = { asset: { version: '2.0', generator: 'NUD Viewer' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [], accessors: [], bufferViews: [], buffers: [], extensionsUsed: ['KHR_materials_unlit', 'KHR_texture_transform'] };
  const view = (d, target) => { bin.align(4); const at = bin.p; bin.bytes(new Uint8Array(d.buffer, d.byteOffset, d.byteLength)); j.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: d.byteLength, ...(target ? { target } : {}) }); return j.bufferViews.length - 1; };
  const acc = (d, type, ct, target, mm) => { const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type], a = { bufferView: view(d, target), componentType: ct, count: d.length / n, type }; if (mm) { a.min = Array(n).fill(Infinity); a.max = Array(n).fill(-Infinity); d.forEach((v, i) => { a.min[i % n] = Math.min(a.min[i % n], v); a.max[i % n] = Math.max(a.max[i % n], v); }); } j.accessors.push(a); return j.accessors.length - 1; };
  const img = new Map(), files = [];
  for (const [id, t] of sc.tex) { if (t.cube) continue; const d = await png(S.decodeTex(t), t.w, t.h), n = texName(id); img.set(id, j.images.length); if (o.glb) j.images.push({ name: n, mimeType: 'image/png', bufferView: view(d) }); else { j.images.push({ name: n, uri: 'textures/' + n + '.png' }); files.push({ name: 'textures/' + n + '.png', data: d }); } }
  const sam = new Map(), tk = new Map();
  const texRef = t => { if (!t || !img.has(t.id)) return null; const s = [wrapGL(t.wrapS), wrapGL(t.wrapT)].join(); if (!sam.has(s)) { sam.set(s, j.samplers.length); j.samplers.push({ magFilter: 9729, minFilter: 9987, wrapS: wrapGL(t.wrapS), wrapT: wrapGL(t.wrapT) }); } const k = t.id + ':' + s; if (!tk.has(k)) { tk.set(k, j.textures.length); j.textures.push({ sampler: sam.get(s), source: img.get(t.id) }); } return tk.get(k); };
  for (const m of sc.mats) {
    const p = m.src.params, uv = p.NU_colorSamplerUV || [1, 1, 0, 0], dt = texRef(m.diffuse), nt = texRef(m.normal), g = { name: m.name, doubleSided: m.src.cull === 0 || m.src.cull === 1, alphaMode: hasAlpha(m), pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 }, extras: { flags: S.hex(m.src.flags), srcFactor: m.src.src, dstFactor: m.src.dst, refAlpha: m.src.refAlpha, params: p, textures: m.src.textures.map((t, i) => m.src.roles[i] + ':' + S.hex(t.id)) } };
    if (dt !== null) { g.pbrMetallicRoughness.baseColorTexture = { index: dt }; if (uv[0] !== 1 || uv[1] !== 1) g.pbrMetallicRoughness.baseColorTexture.extensions = { KHR_texture_transform: { scale: [uv[0], uv[1]] } }; }
    if (nt !== null) g.normalTexture = { index: nt, scale: 1 };
    if (g.alphaMode === 'MASK') g.alphaCutoff = m.src.refAlpha / 255; if (sc.bake || !m.src.lit) g.extensions = { KHR_materials_unlit: {} };
    j.materials.push(g);
  }
  sc.bones.forEach((b, i) => { const n = { name: b.name, translation: b.t, rotation: b.q, scale: b.s }; j.nodes.push(n); if (b.parent < 0) j.scenes[0].nodes.push(i); });
  sc.bones.forEach((b, i) => { if (b.parent >= 0) (j.nodes[b.parent].children ||= []).push(i); });
  let skin = -1; if (sc.meshes.some(m => m.skinned) || o.skin) { const ib = new Float32Array(sc.bones.length * 16); sc.bones.forEach((b, i) => ib.set(b.bindInv, i * 16)); j.skins = [{ joints: sc.bones.map((_, i) => i), inverseBindMatrices: acc(ib, 'MAT4', 5126) }]; skin = 0; }
  const groups = new Map(); for (const m of sc.meshes) { const k = m.group + ':' + m.bone; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
  for (const g of groups.values()) {
    const mesh = { name: g[0].groupName, primitives: [] };
    for (const m of g) {
      const at = { POSITION: acc(m.pos, 'VEC3', 5126, 34962, true), NORMAL: acc(m.nrm, 'VEC3', 5126, 34962) };
      m.uv.forEach((u, i) => at['TEXCOORD_' + i] = acc(Float32Array.from(u), 'VEC2', 5126, 34962));
      const c = new Float32Array(m.col.length); for (let i = 0; i < c.length; i++) { const v = Math.min(1, m.col[i]); c[i] = (i & 3) === 3 ? v : sc.bake ? Math.pow(v, 2.2) : v; } at.COLOR_0 = acc(c, 'VEC4', 5126, 34962);
      if (m.skinned) { const w = Float32Array.from(m.bw); for (let i = 0; i < m.nv; i++) { const s = w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3] || 1; for (let k = 0; k < 4; k++) w[i * 4 + k] /= s; } const bi = Uint16Array.from(m.bi, (b, i) => w[i] ? b : 0); at.JOINTS_0 = acc(bi, 'VEC4', 5123, 34962); at.WEIGHTS_0 = acc(w, 'VEC4', 5126, 34962); }
      mesh.primitives.push({ attributes: at, indices: acc(m.idx, 'SCALAR', 5123, 34963), material: m.mat });
    }
    j.meshes.push(mesh); const ni = j.nodes.length, node = { name: g[0].groupName + '_geo', mesh: j.meshes.length - 1 }; j.nodes.push(node);
    if (g[0].skinned) { node.skin = skin; j.scenes[0].nodes.push(ni); } else (j.nodes[g[0].bone].children ||= []).push(ni);
  }
  for (const { name, anim } of sc.anims || (sc.anim ? [{ name: o.animName, anim: sc.anim }] : [])) {
    if (!anim.tracks.length) continue; const a = { name: name || 'omo', samplers: [], channels: [] }, ti = acc(Float32Array.from(anim.frames, f => f / anim.fps), 'SCALAR', 5126, 0, true);
    for (const t of anim.tracks) for (const [k, path, type] of [['T', 'translation', 'VEC3'], ['Q', 'rotation', 'VEC4'], ['S', 'scale', 'VEC3']]) if (t[k]) { a.samplers.push({ input: ti, output: acc(Float32Array.from(t[k].flat()), type, 5126), interpolation: 'LINEAR' }); a.channels.push({ sampler: a.samplers.length - 1, target: { node: t.bone, path } }); }
    (j.animations ||= []).push(a);
  }
  for (const k of ['meshes', 'materials', 'textures', 'images', 'samplers']) if (!j[k].length) delete j[k];
  if (!JSON.stringify(j.materials || '').includes('KHR_materials_unlit')) j.extensionsUsed = j.extensionsUsed.filter(x => x !== 'KHR_materials_unlit'); if (!JSON.stringify(j.materials || '').includes('KHR_texture_transform')) j.extensionsUsed = j.extensionsUsed.filter(x => x !== 'KHR_texture_transform'); if (!j.extensionsUsed.length) delete j.extensionsUsed;
  bin.align(4); const B = bin.done(); j.buffers.push({ byteLength: B.length, ...(o.glb ? {} : { uri: (o.name || 'model') + '.bin' }) });
  if (!o.glb) return [{ name: (o.name || 'model') + '.gltf', data: JSON.stringify(j, null, 1) }, { name: (o.name || 'model') + '.bin', data: B }, ...files];
  let J = te.encode(JSON.stringify(j)); const pad = (4 - J.length % 4) % 4; const w = new W(true).u32(0x46546C67).u32(2).u32(28 + J.length + pad + B.length).u32(J.length + pad).u32(0x4E4F534A).bytes(J).bytes(Array(pad).fill(32)).u32(B.length).u32(0x004E4942).bytes(B); return w.done();
}

// ---------------------------------------------------------------- FBX 7.4 binary
function fbx(sc, o = {}) {
  const w = new W(true); w.str('Kaydara FBX Binary  ').bytes([0, 0x1A, 0]).u32(7400);
  const N = (name, props = [], kids = []) => ({ name, props, kids }), I = v => ['I', v], L = v => ['L', v], F = v => ['D', v], T = v => ['S', v], C = v => ['C', v ? 1 : 0];
  const wr = n => { const at = w.p; w.zero(12).u8(n.name.length).str(n.name); const p0 = w.p;
    for (const [t, v] of n.props) { w.str(t); if (t === 'I') w.u32(v); else if (t === 'L') w.i64(v); else if (t === 'D') w.f64(v); else if (t === 'C') w.u8(v); else if (t === 'S') { const b = te.encode(v); w.u32(b.length).bytes(b); } else if (t === 'R') w.u32(v.length).bytes(v); else { const sz = t === 'd' || t === 'l' ? 8 : 4; w.u32(v.length).u32(0).u32(v.length * sz); w.need(v.length * sz); for (let i = 0; i < v.length; i++) t === 'd' ? w.f64(v[i]) : t === 'l' ? w.i64(v[i]) : t === 'f' ? w.f32(v[i]) : w.u32(v[i]); } }
    const pl = w.p - p0; if (n.kids.length) { n.kids.forEach(wr); w.zero(13); } else if (!n.props.length) w.zero(13); w.at(at, w.p).at(at + 4, n.props.length).at(at + 8, pl); };
  const P = (n, t, t2, fl, ...v) => N('P', [T(n), T(t), T(t2), T(fl), ...v.map(x => typeof x === 'string' ? T(x) : t === 'int' || t === 'enum' || t === 'bool' ? I(x) : t === 'KTime' ? L(x) : F(x))]);
  let id = 1000000n; const nid = () => ++id, X = (a, b) => a + '\x00\x01' + b, objs = [], con = [], c = (a, b, p) => con.push(N('C', [T(p ? 'OP' : 'OO'), L(a), L(b), ...(p ? [T(p)] : [])])), TICK = 46186158000n;
  const tm = f => BigInt(Math.round(f * 1000)) * TICK / BigInt(1000 * 60);
  const bid = sc.bones.map(nid), E = q => S.quatE(q).map(x => x * D);
  sc.bones.forEach((b, i) => { const at = nid(); objs.push(N('NodeAttribute', [L(at), T(X(b.name, 'NodeAttribute')), T('LimbNode')], [N('TypeFlags', [T('Skeleton')])])); objs.push(N('Model', [L(bid[i]), T(X(b.name, 'Model')), T('LimbNode')], [N('Version', [I(232)]), N('Properties70', [], [P('InheritType', 'enum', '', '', 1), P('Lcl Translation', 'Lcl Translation', '', 'A', ...b.t), P('Lcl Rotation', 'Lcl Rotation', '', 'A', ...E(b.q)), P('Lcl Scaling', 'Lcl Scaling', '', 'A', ...b.s)]), N('Shading', [C(1)]), N('Culling', [T('CullingOff')])])); c(at, bid[i]); c(bid[i], b.parent < 0 ? 0n : bid[b.parent]); });
  const texId = new Map(), rel = t => 'textures/' + texName(t.id) + '.png', vid = new Map();
  const texNode = (t, mid, prop) => { if (!t || !sc.tex.has(t.id)) return; const k = t.id + ':' + t.wrapS + t.wrapT; let x = texId.get(k); if (!x) { x = nid(); texId.set(k, x); let v = vid.get(t.id); if (!v) { v = nid(); vid.set(t.id, v); objs.push(N('Video', [L(v), T(X(texName(t.id), 'Video')), T('Clip')], [N('Type', [T('Clip')]), N('Properties70', [], [P('Path', 'KString', 'XRefUrl', '', rel(t))]), N('UseMipMap', [I(0)]), N('Filename', [T(rel(t))]), N('RelativeFilename', [T(rel(t))])])); } objs.push(N('Texture', [L(x), T(X(texName(t.id), 'Texture')), T('')], [N('Type', [T('TextureVideoClip')]), N('Version', [I(202)]), N('TextureName', [T(X(texName(t.id), 'Texture'))]), N('Properties70', [], [P('CurrentTextureBlendMode', 'enum', '', '', 0), P('WrapModeU', 'enum', '', '', t.wrapS === 3 ? 1 : 0), P('WrapModeV', 'enum', '', '', t.wrapT === 3 ? 1 : 0), P('UseMaterial', 'bool', '', '', 1)]), N('Media', [T(X(texName(t.id), 'Video'))]), N('FileName', [T(rel(t))]), N('RelativeFilename', [T(rel(t))]), N('ModelUVTranslation', [F(0), F(0)]), N('ModelUVScaling', [F(1), F(1)]), N('Texture_Alpha_Source', [T('Alpha_Black')])])); c(v, x); } c(x, mid, prop); };
  const mid = sc.mats.map(m => { const x = nid(); objs.push(N('Material', [L(x), T(X(m.name, 'Material')), T('')], [N('Version', [I(102)]), N('ShadingModel', [T('lambert')]), N('MultiLayer', [I(0)]), N('Properties70', [], [P('DiffuseColor', 'Color', '', 'A', 1, 1, 1), P('DiffuseFactor', 'Number', '', 'A', 1), P('Opacity', 'double', 'Number', '', 1), P('NUD_Flags', 'KString', '', 'U', S.hex(m.src.flags)), P('NUD_Params', 'KString', '', 'U', JSON.stringify(m.src.params))])])); texNode(m.diffuse, x, 'DiffuseColor'); if (hasAlpha(m) !== 'OPAQUE') texNode(m.diffuse, x, 'TransparentColor'); texNode(m.normal, x, 'NormalMap'); return x; });
  for (const m of sc.meshes) {
    const g = nid(), mo = nid(), nf = m.idx.length / 3, pi = new Int32Array(m.idx.length); for (let i = 0; i < pi.length; i++) pi[i] = i % 3 === 2 ? ~m.idx[i] : m.idx[i];
    const nr = new Float64Array(pi.length * 3); for (let i = 0; i < pi.length; i++) nr.set(m.nrm.subarray(m.idx[i] * 3, m.idx[i] * 3 + 3), i * 3);
    const kids = [N('Properties70'), N('Vertices', [['d', Float64Array.from(m.pos)]]), N('PolygonVertexIndex', [['i', pi]]), N('GeometryVersion', [I(124)]), N('LayerElementNormal', [I(0)], [N('Version', [I(101)]), N('Name', [T('')]), N('MappingInformationType', [T('ByPolygonVertex')]), N('ReferenceInformationType', [T('Direct')]), N('Normals', [['d', nr]])])], lay = [['LayerElementNormal', 0]];
    kids.push(N('LayerElementColor', [I(0)], [N('Version', [I(101)]), N('Name', [T('Col')]), N('MappingInformationType', [T('ByPolygonVertex')]), N('ReferenceInformationType', [T('IndexToDirect')]), N('Colors', [['d', Float64Array.from(m.col, x => Math.min(1, x))]]), N('ColorIndex', [['i', Int32Array.from(m.idx)]])])); lay.push(['LayerElementColor', 0]);
    m.uv.forEach((u, k) => { kids.push(N('LayerElementUV', [I(k)], [N('Version', [I(101)]), N('Name', [T('UV' + k)]), N('MappingInformationType', [T('ByPolygonVertex')]), N('ReferenceInformationType', [T('IndexToDirect')]), N('UV', [['d', Float64Array.from(u, (x, i) => i & 1 ? 1 - x : x)]]), N('UVIndex', [['i', Int32Array.from(m.idx)]])])); });
    kids.push(N('LayerElementMaterial', [I(0)], [N('Version', [I(101)]), N('Name', [T('')]), N('MappingInformationType', [T('AllSame')]), N('ReferenceInformationType', [T('IndexToDirect')]), N('Materials', [['i', [0]]])])); lay.push(['LayerElementMaterial', 0], ['LayerElementUV', 0]);
    const le = l => N('LayerElement', [], [N('Type', [T(l[0])]), N('TypedIndex', [I(l[1])])]); kids.push(N('Layer', [I(0)], [N('Version', [I(100)]), ...lay.map(le)])); for (let k = 1; k < m.uv.length; k++) kids.push(N('Layer', [I(k)], [N('Version', [I(100)]), le(['LayerElementUV', k])]));
    objs.push(N('Geometry', [L(g), T(X(m.name, 'Geometry')), T('Mesh')], kids)); objs.push(N('Model', [L(mo), T(X(m.name, 'Model')), T('Mesh')], [N('Version', [I(232)]), N('Properties70', [], [P('InheritType', 'enum', '', '', 1), P('DefaultAttributeIndex', 'int', 'Integer', '', 0)]), N('Shading', [C(1)]), N('Culling', [T('CullingOff')])]));
    c(g, mo); c(mid[m.mat], mo); c(mo, m.skinned ? 0n : bid[m.bone]);
    if (m.skinned) { const sk = nid(); objs.push(N('Deformer', [L(sk), T(X(m.name, 'Deformer')), T('Skin')], [N('Version', [I(101)]), N('Link_DeformAcuracy', [F(50)])])); c(sk, g); sc.bones.forEach((b, bi) => { const ix = [], we = []; for (let i = 0; i < m.nv; i++) { let s = 0; for (let k = 0; k < 4; k++) if (m.bi[i * 4 + k] === bi) s += m.bw[i * 4 + k]; if (s > 0) { ix.push(i); we.push(s); } } if (!ix.length) return; const cl = nid(); objs.push(N('Deformer', [L(cl), T(X(b.name, 'SubDeformer')), T('Cluster')], [N('Version', [I(100)]), N('UserData', [T(''), T('')]), N('Indexes', [['i', ix]]), N('Weights', [['d', we]]), N('Transform', [['d', b.bindInv]]), N('TransformLink', [['d', M.inv(b.bindInv)]])])); c(cl, sk); c(bid[bi], cl); }); }
  }
  let stop = 0n; if (sc.anim) {
    const A = sc.anim, s = nid(), la = nid(); stop = tm(A.frames[A.frames.length - 1]); const kt = BigInt64Array.from(A.frames, tm), nk = kt.length, nm = o.animName || 'omo';
    objs.push(N('AnimationStack', [L(s), T(X(nm, 'AnimStack')), T('')], [N('Properties70', [], [P('LocalStart', 'KTime', 'Time', '', 0n), P('LocalStop', 'KTime', 'Time', '', stop), P('ReferenceStart', 'KTime', 'Time', '', 0n), P('ReferenceStop', 'KTime', 'Time', '', stop)])]), N('AnimationLayer', [L(la), T(X(nm, 'AnimLayer')), T('')])); c(la, s);
    for (const t of A.tracks) for (const [k, p, short] of [['T', 'Lcl Translation', 'T'], ['E', 'Lcl Rotation', 'R'], ['S', 'Lcl Scaling', 'S']]) if (t[k]) { const cn = nid(); objs.push(N('AnimationCurveNode', [L(cn), T(X(short, 'AnimCurveNode')), T('')], [N('Properties70', [], ['X', 'Y', 'Z'].map((a, i) => P('d|' + a, 'Number', '', 'A', t[k][0][i])))])); c(cn, la); c(cn, bid[t.bone], p); for (let i = 0; i < 3; i++) { const cu = nid(); objs.push(N('AnimationCurve', [L(cu), T(X('', 'AnimCurve')), T('')], [N('Default', [F(t[k][0][i])]), N('KeyVer', [I(4008)]), N('KeyTime', [['l', kt]]), N('KeyValueFloat', [['f', t[k].map(v => v[i])]]), N('KeyAttrFlags', [['i', [0x104]]]), N('KeyAttrDataFloat', [['f', [0, 0, 0, 0]]]), N('KeyAttrRefCount', [['i', [nk]]])])); c(cu, cn, 'd|' + 'XYZ'[i]); } }
  }
  const cnt = {}; objs.forEach(x => cnt[x.name] = (cnt[x.name] || 0) + 1);
  const top = [N('FBXHeaderExtension', [], [N('FBXHeaderVersion', [I(1003)]), N('FBXVersion', [I(7400)]), N('EncryptionType', [I(0)]), N('Creator', [T('NUD Viewer')])]), N('FileId', [['R', new Uint8Array([0x28, 0xB3, 0x2A, 0xEB, 0xB6, 0x24, 0xCC, 0xC2, 0xBF, 0xC8, 0xB0, 0x2A, 0xA9, 0x2B, 0xFC, 0xF1])]]), N('CreationTime', [T('1970-01-01 10:00:00:000')]), N('Creator', [T('NUD Viewer')]),
    N('GlobalSettings', [], [N('Version', [I(1000)]), N('Properties70', [], [P('UpAxis', 'int', 'Integer', '', 1), P('UpAxisSign', 'int', 'Integer', '', 1), P('FrontAxis', 'int', 'Integer', '', 2), P('FrontAxisSign', 'int', 'Integer', '', 1), P('CoordAxis', 'int', 'Integer', '', 0), P('CoordAxisSign', 'int', 'Integer', '', 1), P('OriginalUpAxis', 'int', 'Integer', '', 1), P('OriginalUpAxisSign', 'int', 'Integer', '', 1), P('UnitScaleFactor', 'double', 'Number', '', 1), P('OriginalUnitScaleFactor', 'double', 'Number', '', 1), P('TimeMode', 'enum', '', '', 3), P('TimeSpanStart', 'KTime', 'Time', '', 0n), P('TimeSpanStop', 'KTime', 'Time', '', stop), P('CustomFrameRate', 'double', 'Number', '', 60)])]),
    N('Documents', [], [N('Count', [I(1)]), N('Document', [L(999999n), T(''), T('Scene')], [N('Properties70'), N('RootNode', [L(0n)])])]), N('References'), N('Definitions', [], [N('Version', [I(100)]), N('Count', [I(objs.length + 1)]), N('ObjectType', [T('GlobalSettings')], [N('Count', [I(1)])]), ...Object.entries(cnt).map(([k, v]) => N('ObjectType', [T(k)], [N('Count', [I(v)])]))]), N('Objects', [], objs), N('Connections', [], con), N('Takes', [], [N('Current', [T(sc.anim ? o.animName || 'omo' : '')])])];
  top.forEach(wr); w.zero(13); w.bytes([0xFA, 0xBC, 0xAB, 0x09, 0xD0, 0xC8, 0xD4, 0x66, 0xB1, 0x76, 0xFB, 0x83, 0x1C, 0xF7, 0x26, 0x7E]).zero(4); const pd = 16 - w.p % 16; w.zero(pd).u32(7400).zero(120).bytes([0xF8, 0x5A, 0x8C, 0x6A, 0xDE, 0xF5, 0xD9, 0x7E, 0xEC, 0xE9, 0x0C, 0xE3, 0x75, 0x8F, 0x29, 0x0B]); return w.done();
}

// ---------------------------------------------------------------- COLLADA 1.4.1
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const T4 = m => [0, 1, 2, 3].flatMap(r => [0, 1, 2, 3].map(c => n6(m[c * 4 + r]))).join(' ');
function dae(sc) {
  const x = [], F = a => { const o = new Array(a.length); for (let i = 0; i < a.length; i++) o[i] = +a[i].toFixed(5); return o.join(' '); };
  const src = (id, d, n, names) => `<source id="${id}"><float_array id="${id}-a" count="${d.length}">${F(d)}</float_array><technique_common><accessor source="#${id}-a" count="${d.length / n}" stride="${n}">${names.map(k => `<param name="${k}" type="float"/>`).join('')}</accessor></technique_common></source>`;
  x.push('<?xml version="1.0" encoding="utf-8"?>\n<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><contributor><authoring_tool>NUD Viewer</authoring_tool></contributor><created>2026-01-01T00:00:00</created><modified>2026-01-01T00:00:00</modified><unit name="centimeter" meter="0.01"/><up_axis>Y_UP</up_axis></asset>');
  const im = [...sc.tex.keys()].filter(k => !sc.tex.get(k).cube); x.push('<library_images>' + im.map(id => `<image id="${texName(id)}" name="${texName(id)}"><init_from>textures/${texName(id)}.png</init_from></image>`).join('') + '</library_images>');
  x.push('<library_effects>' + sc.mats.map(m => { const t = m.diffuse && im.includes(m.diffuse.id) ? texName(m.diffuse.id) : null, w = v => v === 1 ? 'WRAP' : v === 2 ? 'MIRROR' : 'CLAMP'; return `<effect id="${m.name}-fx"><profile_COMMON>${t ? `<newparam sid="surf"><surface type="2D"><init_from>${t}</init_from></surface></newparam><newparam sid="samp"><sampler2D><source>surf</source><wrap_s>${w(m.diffuse.wrapS)}</wrap_s><wrap_t>${w(m.diffuse.wrapT)}</wrap_t></sampler2D></newparam>` : ''}<technique sid="common"><lambert><diffuse>${t ? '<texture texture="samp" texcoord="UV0"/>' : '<color>1 1 1 1</color>'}</diffuse>${t && hasAlpha(m) !== 'OPAQUE' ? '<transparent opaque="A_ONE"><texture texture="samp" texcoord="UV0"/></transparent><transparency><float>1</float></transparency>' : ''}</lambert></technique></profile_COMMON><extra><technique profile="NUD"><flags>${S.hex(m.src.flags)}</flags><params>${esc(JSON.stringify(m.src.params))}</params></technique></extra></effect>`; }).join('') + '</library_effects><library_materials>' + sc.mats.map(m => `<material id="${m.name}" name="${m.name}"><instance_effect url="#${m.name}-fx"/></material>`).join('') + '</library_materials>');
  x.push('<library_geometries>'); for (const m of sc.meshes) { const id = 'g-' + m.name; x.push(`<geometry id="${id}" name="${m.name}"><mesh>${src(id + '-p', m.pos, 3, ['X', 'Y', 'Z'])}${src(id + '-n', m.nrm, 3, ['X', 'Y', 'Z'])}${src(id + '-c', Float32Array.from(m.col, v => Math.min(1, v)), 4, ['R', 'G', 'B', 'A'])}${m.uv.map((u, k) => src(id + '-t' + k, Float32Array.from(u, (v, i) => i & 1 ? 1 - v : v), 2, ['S', 'T'])).join('')}<vertices id="${id}-v"><input semantic="POSITION" source="#${id}-p"/></vertices><triangles material="m0" count="${m.idx.length / 3}"><input semantic="VERTEX" source="#${id}-v" offset="0"/><input semantic="NORMAL" source="#${id}-n" offset="0"/><input semantic="COLOR" source="#${id}-c" offset="0" set="0"/>${m.uv.map((_, k) => `<input semantic="TEXCOORD" source="#${id}-t${k}" offset="0" set="${k}"/>`).join('')}<p>${Array.from(m.idx).join(' ')}</p></triangles></mesh></geometry>`); } x.push('</library_geometries>');
  const sk = sc.meshes.filter(m => m.skinned); if (sk.length) x.push('<library_controllers>' + sk.map(m => { const id = 'c-' + m.name, W = [], v = [], vc = []; for (let i = 0; i < m.nv; i++) { let n = 0; for (let k = 0; k < 4; k++) if (m.bw[i * 4 + k] > 0) { v.push(m.bi[i * 4 + k], W.length); W.push(m.bw[i * 4 + k]); n++; } vc.push(n); } return `<controller id="${id}"><skin source="#g-${m.name}"><bind_shape_matrix>1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1</bind_shape_matrix><source id="${id}-j"><Name_array id="${id}-ja" count="${sc.bones.length}">${sc.bones.map(b => b.name).join(' ')}</Name_array><technique_common><accessor source="#${id}-ja" count="${sc.bones.length}" stride="1"><param name="JOINT" type="name"/></accessor></technique_common></source><source id="${id}-b"><float_array id="${id}-ba" count="${sc.bones.length * 16}">${sc.bones.map(b => T4(b.bindInv)).join(' ')}</float_array><technique_common><accessor source="#${id}-ba" count="${sc.bones.length}" stride="16"><param name="TRANSFORM" type="float4x4"/></accessor></technique_common></source>${src(id + '-w', Float32Array.from(W), 1, ['WEIGHT'])}<joints><input semantic="JOINT" source="#${id}-j"/><input semantic="INV_BIND_MATRIX" source="#${id}-b"/></joints><vertex_weights count="${m.nv}"><input semantic="JOINT" source="#${id}-j" offset="0"/><input semantic="WEIGHT" source="#${id}-w" offset="1"/><vcount>${vc.join(' ')}</vcount><v>${v.join(' ')}</v></vertex_weights></skin></controller>`; }).join('') + '</library_controllers>');
  if (sc.anim) { const A = sc.anim; x.push('<library_animations>' + A.tracks.map(t => { const b = sc.bones[t.bone], id = 'a-' + b.name, mt = []; A.frames.forEach((_, i) => mt.push(T4(M.trs(t.T ? t.T[i] : b.t, t.Q ? t.Q[i] : b.q, t.S ? t.S[i] : b.s)))); return `<animation id="${id}">${src(id + '-i', Float32Array.from(A.frames, f => f / 60), 1, ['TIME'])}<source id="${id}-o"><float_array id="${id}-oa" count="${mt.length * 16}">${mt.join(' ')}</float_array><technique_common><accessor source="#${id}-oa" count="${mt.length}" stride="16"><param name="TRANSFORM" type="float4x4"/></accessor></technique_common></source><source id="${id}-l"><Name_array id="${id}-la" count="${mt.length}">${mt.map(() => 'LINEAR').join(' ')}</Name_array><technique_common><accessor source="#${id}-la" count="${mt.length}" stride="1"><param name="INTERPOLATION" type="name"/></accessor></technique_common></source><sampler id="${id}-s"><input semantic="INPUT" source="#${id}-i"/><input semantic="OUTPUT" source="#${id}-o"/><input semantic="INTERPOLATION" source="#${id}-l"/></sampler><channel source="#${id}-s" target="${b.name}/transform"/></animation>`; }).join('') + '</library_animations>'); }
  const inst = m => `<bind_material><technique_common><instance_material symbol="m0" target="#${sc.mats[m.mat].name}"><bind_vertex_input semantic="UV0" input_semantic="TEXCOORD" input_set="0"/></instance_material></technique_common></bind_material>`;
  const node = i => { const b = sc.bones[i]; return `<node id="${b.name}" sid="${b.name}" name="${b.name}" type="JOINT"><matrix sid="transform">${T4(M.trs(b.t, b.q, b.s))}</matrix>${sc.meshes.filter(m => !m.skinned && m.bone === i).map(m => `<node id="n-${m.name}" name="${m.name}"><instance_geometry url="#g-${m.name}">${inst(m)}</instance_geometry></node>`).join('')}${sc.bones.map((c, k) => c.parent === i ? node(k) : '').join('')}</node>`; };
  const roots = sc.bones.map((b, i) => b.parent < 0 ? i : -1).filter(i => i >= 0); x.push(`<library_visual_scenes><visual_scene id="scene" name="scene">${roots.map(node).join('')}${sk.map(m => `<node id="n-${m.name}" name="${m.name}"><instance_controller url="#c-${m.name}">${roots.map(r => `<skeleton>#${sc.bones[r].name}</skeleton>`).join('')}${inst(m)}</instance_controller></node>`).join('')}</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#scene"/></scene></COLLADA>`);
  return x.join('\n');
}

// ---------------------------------------------------------------- Valve SMD (text)
const smdNodes = sc => 'version 1\nnodes\n' + sc.bones.map((b, i) => `${i} "${b.name}" ${b.parent}`).join('\n') + '\nend\nskeleton\n';
function smd(sc) {
  const o = [smdNodes(sc) + 'time 0\n' + sc.bones.map((b, i) => `${i} ${b.t.map(n6).join(' ')} ${S.quatE(b.q).map(n6).join(' ')}`).join('\n') + '\nend\ntriangles'];
  for (const m of sc.meshes) { const mt = sc.mats[m.mat], tn = mt.diffuse ? texName(mt.diffuse.id) + '.png' : mt.name, L = new Array(m.nv), sk = m.skinned ? sc.bones.map(b => M.mul(b.world, b.bindInv)) : null;
    for (let i = 0; i < m.nv; i++) { let p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]], b = m.bone, links = '';
      if (sk) { const P = [0, 0, 0], N = [0, 0, 0], ls = []; for (let k = 0; k < 4; k++) { const w = m.bw[i * 4 + k], bi = m.bi[i * 4 + k]; if (!w || !sk[bi]) continue; ls.push(bi + ' ' + n6(w)); M.pt(sk[bi], p).forEach((v, c) => P[c] += v * w); M.dir(sk[bi], n).forEach((v, c) => N[c] += v * w); } p = P; n = N; b = m.bi[i * 4]; links = ` ${ls.length} ${ls.join(' ')}`; }
      else { p = M.pt(sc.bones[b].world, p); n = M.dir(sc.bones[b].world, n); links = ` 1 ${b} 1`; }
      const l = Math.hypot(...n) || 1; L[i] = `${b} ${p.map(n6).join(' ')} ${n.map(v => n6(v / l)).join(' ')} ${n6(m.uv[0][i * 2])} ${n6(1 - m.uv[0][i * 2 + 1])}${links}`; }
    for (let i = 0; i < m.idx.length; i += 3) o.push(tn + '\n' + L[m.idx[i]] + '\n' + L[m.idx[i + 1]] + '\n' + L[m.idx[i + 2]]); }
  return o.join('\n') + '\nend\n';
}
function smdAnim(sc, A = sc.anim) { const o = [smdNodes(sc).trimEnd()], by = new Map(A.tracks.map(t => [t.bone, t])); A.frames.forEach((f, k) => { o.push('time ' + f); sc.bones.forEach((b, i) => { const t = by.get(i); if (!t && k) return; o.push(`${i} ${(t && t.T ? t.T[k] : b.t).map(n6).join(' ')} ${(t && t.E ? t.E[k].map(v => v / D) : S.quatE(b.q)).map(n6).join(' ')}`); }); }); return o.join('\n') + '\nend\n'; }

// ---------------------------------------------------------------- BRRES
const cmpBits = (a, b) => { for (let i = 7; i >= 0; i--) if ((a >> i & 1) !== (b >> i & 1)) return i; return 0; };
function dict(names) { // NW4R resource dictionary (Patricia tree) -> [[id,left,right]]
  const E = [{ id: 0xFFFF, l: 0, r: 0, s: null }];
  names.forEach((nm, k) => {
    const index = k + 1, s = te.encode(nm), len = s.length; let prev = E[0], cur = E[prev.l], ci = prev.l, right = false, ei = len - 1, eb = cmpBits(s[ei], 0);
    const e = { id: ei << 3 | eb, l: index, r: index, s }; E[index] = e; cur = E[prev.l];
    while (e.id <= cur.id && prev.id > cur.id) {
      if (e.id === cur.id) { const c = cur.s; for (ei = len; ei-- > 0 && s[ei] === (c[ei] || 0););  ei = Math.max(0, ei); eb = cmpBits(s[ei], c[ei] || 0); e.id = ei << 3 | eb; if ((c[ei] || 0) >> eb & 1) { e.l = index; e.r = ci; } else { e.l = ci; e.r = index; } }
      const v = cur.id >> 3; right = v < len && !!(s[v] >> (cur.id & 7) & 1); prev = cur; ci = right ? cur.r : cur.l; cur = E[ci];
    }
    const c = cur.s; if (c && c.length === len && c[ei] >> eb & 1) e.r = ci; else e.l = ci;
    if (right) prev.r = index; else prev.l = index;
  });
  return E;
}
class Res { // one BRES sub-file with deferred string fixups
  constructor() { this.w = new W(); this.fix = []; }
  sref(name, base) { this.fix.push([this.w.p, name, base]); this.w.u32(0); }
  dict(names) { const at = this.w.p, E = dict(names); this.w.u32(names.length * 16 + 24).u32(names.length); E.forEach((e, i) => { this.w.u16(e.id).u16(0).u16(e.l).u16(e.r); if (i) this.sref(names[i - 1], at); else this.w.u32(0); this.w.u32(0); }); return { at, set: (i, off) => this.w.at(at + 24 + i * 16 + 12, off - at) }; }
}
const WII = { I4: 0, I8: 1, IA8: 3, RGB565: 4, RGB5A3: 5, RGBA8: 6, CMPR: 14 };
function boxHalf(px, w, h) { const W2 = Math.max(1, w >> 1), H2 = Math.max(1, h >> 1), o = new Uint8Array(W2 * H2 * 4); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const s = [0, 0, 0, 0]; let A = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const p = (Math.min(h - 1, y * 2 + j) * w + Math.min(w - 1, x * 2 + i)) * 4, a = px[p + 3]; A += a; for (let c = 0; c < 3; c++) s[c] += px[p + c] * (a || 1); s[3] += a || 1; } const q = (y * W2 + x) * 4; for (let c = 0; c < 3; c++) o[q + c] = s[c] / s[3] + .5; o[q + 3] = A / 4 + .5; } return [o, W2, H2]; }
const r565 = (r, g, b) => (r * 31 / 255 + .5 | 0) << 11 | (g * 63 / 255 + .5 | 0) << 5 | (b * 31 / 255 + .5 | 0);
function cmprBlock(px, w, h, X, Y, out, at) { // bounding-box DXT1 fit, 1-bit alpha
  let lo = [255, 255, 255], hi = [0, 0, 0], tr = false; const t = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const p = (Math.min(h - 1, Y + j) * w + Math.min(w - 1, X + i)) * 4, v = [px[p], px[p + 1], px[p + 2], px[p + 3]]; t.push(v); if (v[3] < 128) { tr = true; continue; } for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], v[c]); hi[c] = Math.max(hi[c], v[c]); } }
  if (lo[0] > hi[0]) { lo = [0, 0, 0]; hi = [0, 0, 0]; } let cg = 0, cb = 0; const m = [0, 1, 2].map(c => (lo[c] + hi[c]) / 2); t.forEach(v => { if (v[3] >= 128) { cg += (v[0] - m[0]) * (v[1] - m[1]); cb += (v[0] - m[0]) * (v[2] - m[2]); } }); if (cg < 0) [lo[1], hi[1]] = [hi[1], lo[1]]; if (cb < 0) [lo[2], hi[2]] = [hi[2], lo[2]];
  let a = r565(...hi), b = r565(...lo); if (tr ? a > b : a < b) [a, b] = [b, a]; const e = v => [(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31], c = [e(a), e(b)]; if (a > b) c.push(c[0].map((v, i) => (2 * v + c[1][i]) / 3), c[0].map((v, i) => (v + 2 * c[1][i]) / 3)); else c.push(c[0].map((v, i) => (v + c[1][i]) / 2));
  out[at] = a >> 8; out[at + 1] = a; out[at + 2] = b >> 8; out[at + 3] = b; for (let j = 0; j < 4; j++) { let r = 0; for (let i = 0; i < 4; i++) { const v = t[j * 4 + i]; let k = 3; if (!(tr && v[3] < 128)) { let bd = 1e9; c.forEach((q, n) => { const d = (q[0] - v[0]) ** 2 + (q[1] - v[1]) ** 2 + (q[2] - v[2]) ** 2; if (d < bd) { bd = d; k = n; } }); } r = r << 2 | k; } out[at + 4 + j] = r; }
}
const rev2 = b => (b & 3) << 6 | (b & 12) << 2 | (b & 48) >> 2 | b >> 6;
function encTex(t, face0) { // -> {fmt, levels, data, w, h}
  if (!face0 && Math.max(t.w, t.h) > 1024) { let q = [S.decodeTex(t), t.w, t.h]; while (Math.max(q[1], q[2]) > 1024) q = boxHalf(...q); return encTex({ w: q[1], h: q[2], fmt: 'RGBA', faces: [q[0]] }, q[0]); } // the Wii reads 1024 x 1024 at most
  const px = face0 || S.decodeTex(t), { w, h } = t; let amin = 255, mid = 0; for (let i = 3; i < px.length; i += 4) { if (px[i] < amin) amin = px[i]; if (px[i] > 8 && px[i] < 247) mid++; }
  const dxt = !face0 && t.fmt === 'BC1', opaque = amin >= 247, cm = opaque || dxt || mid < w * h * .002, fmt = cm ? WII.CMPR : WII.RGB5A3, out = []; let lv = 0, cur = px, cw = w, ch = h;
  for (;;) {
    if (cm) { const BW = (cw + 7) >> 3, BH = (ch + 7) >> 3, d = new Uint8Array(BW * BH * 32), raw = !lv && !face0 && (t.fmt === 'BC1' || (opaque && (t.fmt === 'BC2' || t.fmt === 'BC3'))) && cw >= 8 && ch >= 8, bs = t.fmt === 'BC1' ? 8 : 16, src = t.faces[0];
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) for (let k = 0; k < 4; k++) { const at = (y * BW + x) * 32 + k * 8, bx = x * 2 + (k & 1), by = y * 2 + (k >> 1);
        if (raw) { const s = (by * ((cw + 3) >> 2) + bx) * bs + (bs === 16 ? 8 : 0); let a = src[s] | src[s + 1] << 8, b = src[s + 2] | src[s + 3] << 8, fl = 0; if (bs === 16) { if (a < b) { [a, b] = [b, a]; fl = 0x55; } else if (a === b) fl = -1; } d[at] = a >> 8; d[at + 1] = a; d[at + 2] = b >> 8; d[at + 3] = b; for (let r = 0; r < 4; r++) d[at + 4 + r] = fl < 0 ? 0 : rev2(src[s + 4 + r]) ^ fl; }
        else cmprBlock(cur, cw, ch, bx * 4, by * 4, d, at); }
      out.push(d); }
    else { const BW = (cw + 3) >> 2, BH = (ch + 3) >> 2, d = new Uint8Array(BW * BH * 32); let q = 0; for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const p = (Math.min(ch - 1, y * 4 + j) * cw + Math.min(cw - 1, x * 4 + i)) * 4, a = cur[p + 3]; const v = a >= 240 ? 0x8000 | (cur[p] >> 3) << 10 | (cur[p + 1] >> 3) << 5 | cur[p + 2] >> 3 : (a >> 5) << 12 | (cur[p] >> 4) << 8 | (cur[p + 1] >> 4) << 4 | cur[p + 2] >> 4; d[q++] = v >> 8; d[q++] = v; } out.push(d); }
    lv++; if (Math.min(cw, ch) <= 8 || lv >= 8) break; [cur, cw, ch] = boxHalf(cur, cw, ch);
  }
  const data = new Uint8Array(out.reduce((s, d) => s + d.length, 0)); let p = 0; for (const d of out) { data.set(d, p); p += d.length; } return { fmt, levels: lv, data, w, h, lossless: cm && (t.fmt === 'BC1' || opaque) && !face0 };
}
function cubeToSphere(t, n = 64) { // view-space sphere map baked from the six cube faces
  const f = t.faces.map((_, i) => S.decodeTex(t, i)), o = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let nx = (x + .5) / n * 2 - 1, ny = 1 - (y + .5) / n * 2, r = nx * nx + ny * ny; if (r > .98) { const k = Math.sqrt(.98 / r); nx *= k; ny *= k; r = .98; } const nz = Math.sqrt(1 - r), R = [2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1], a = R.map(Math.abs); let fc, u, v, m;
    if (a[0] >= a[1] && a[0] >= a[2]) { m = a[0]; fc = R[0] > 0 ? 0 : 1; u = R[0] > 0 ? -R[2] : R[2]; v = -R[1]; } else if (a[1] >= a[2]) { m = a[1]; fc = R[1] > 0 ? 2 : 3; u = R[0]; v = R[1] > 0 ? R[2] : -R[2]; } else { m = a[2]; fc = R[2] > 0 ? 4 : 5; u = R[2] > 0 ? R[0] : -R[0]; v = -R[1]; }
    const X = Math.min(t.w - 1, (u / m + 1) / 2 * t.w | 0), Y = Math.min(t.h - 1, (v / m + 1) / 2 * t.h | 0), s = (Y * t.w + X) * 4, q = (y * n + x) * 4; o.set(f[fc].subarray(s, s + 4), q); o[q + 3] = 255; }
  return { w: n, h: n, fmt: 'RGBA', faces: [o], px: o };
}
// Only the full-size picture of an encoded texture
function oneLevel(e) { if (e.levels < 2) return e; const c = e.fmt === WII.CMPR ? 8 : 4, n = Math.ceil(e.w / c) * Math.ceil(e.h / c) * (e.fmt === WII.RGBA8 ? 64 : 32); return { ...e, levels: 1, data: e.data.subarray(0, n) }; }
function tex0(name, e) { const r = new Res(), w = r.w; w.str('TEX0').u32(0x40 + e.data.length).u32(1).u32(0).u32(0x40); r.sref(name, 0); w.u32(0).u16(e.w).u16(e.h).u32(e.fmt).u32(e.levels).f32(0).f32(e.levels - 1).u32(0).zero(12).bytes(e.data); return r; }
function pack(groups) { // [[folder, [[name, Res]]]] -> a .brres file
  const R = new Res(), w = R.w, nf = groups.reduce((s, g) => s + g[1].length, 0); w.str('bres').u16(0xFEFF).u16(0).u32(0).u16(0x10).u16(nf + 1).str('root').u32(0); const md = R.dict(groups.map(g => g[0])), gd = groups.map((g, i) => { md.set(i, w.p); return R.dict(g[1].map(x => x[0])); }); w.at(0x14, w.p - 0x10);
  const subs = []; groups.forEach((g, i) => g[1].forEach(([, f], k) => { w.align(32); const at = w.p; gd[i].set(k, at); w.bytes(f.w.done()); w.at(at + 12, -at); f.at = at; for (const [p, s, b] of f.fix) subs.push([p + at, s, b + at]); })); w.align(4);
  const all = [...R.fix, ...subs], st = new Map(); [...new Set(all.map(x => x[1]))].sort().forEach(s => { const b = te.encode(s); w.u32(b.length); st.set(s, w.p); w.bytes(b).u8(0).align(4); }); for (const [p, s, b] of all) w.at(p, st.get(s) - b); w.align(0x80); w.at(8, w.p);
  return w.done();
}
// Only textures: [{ name, t }] -> a .brres. Two different textures of one name get a number, the same one twice is written once
function texBrres(list, o = {}) {
  const texs = new Map(), stats = { written: 0, same: 0, cubes: 0, shrunk: 0, skipped: [] }, eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  for (const { name, t } of list) { if (!t.faces.length || !t.w || !t.h) { stats.skipped.push(name); continue; } let e; try { if (t.cube && t.faces.length === 6) { e = (c => encTex(c, c.px))(cubeToSphere(t, Math.min(256, Math.max(64, t.w)))); } else e = encTex(t); } catch (x) { stats.skipped.push(name); continue; }
    const small = e.w !== t.w && !t.cube; if (o.mips === false) e = oneLevel(e); const base = safe(t.cube && !/_env(_|$)/.test(name) ? name + '_env' : name) || 'tex'; let n = base, k = 2; while (texs.has(n) && !(texs.get(n).w === e.w && texs.get(n).fmt === e.fmt && eq(texs.get(n).data, e.data))) n = base + '_' + k++; if (texs.has(n)) { stats.same++; continue; } texs.set(n, e); stats.written++; if (small) stats.shrunk++; if (t.cube) stats.cubes++; }
  if (!texs.size) throw Error('No texture here can be converted.'); return { data: pack([['Textures(NW4R)', [...texs].map(([n, e]) => [n, tex0(n, e)]).sort((a, b) => a[0] < b[0] ? -1 : 1)]]), names: [...texs.keys()], stats };
}

// TEV programs. Each stage: colour a,b,c,d + scale, alpha a,b,c,d, texture map, konst selectors.
const CC = { PREV: 0, APREV: 1, C0: 2, A0: 3, C2: 6, A2: 7, TEXC: 8, TEXA: 9, RASC: 10, RASA: 11, ONE: 12, HALF: 13, KONST: 14, ZERO: 15 }, CA = { APREV: 0, A0: 1, TEXA: 4, RASA: 5, KONST: 6, ZERO: 7 };
// The NU_ properties of a material map onto the Wii like this:
//   NU_diffuseColor      K1, multiplied into the vertex light (values over 1 become stage scales)
//   NU_finalColorGain    K2, its own stage
//   NU_normalParams      x = K3, bump strength; x * z = indirect matrix 0, how far the normal map bends the diffuse texture
//   NU_colorSamplerUV    texture matrix of the diffuse map, plus SRT0 scrolling
//   NU_normalSamplerAUV  texture matrix of the normal map, plus SRT0 scrolling
const pow2 = v => Math.min(8, 2 ** Math.max(0, Math.ceil(Math.log2(Math.max(v, 1e-6)) - 1e-6))), SCALE = { 1: 0, 2: 1, 4: 2, .5: 3 };
const gainAt = (mta, m, f) => { const o = S.mtaMat(mta, m.src, f); return S.matGain({ ...m.src.params, ...(o ? o.params : {}) }) || [1, 1, 1, 1]; };
function tevSetup(sc, m, meshes) { // picks konstants, scales and which stages a material needs
  const p = m.src.params, np = p.NU_normalParams || [1, 0, 0, 0], tracks = (m.live || []).flatMap(l => l.props.filter(q => /^NU_(final|eff)ColorGain$/.test(q.name))), g = S.matGain(p) || (tracks.length ? [1, 1, 1, 1] : null); m.gainAnim = tracks.length > 0;
  let gMax = g ? Math.max(...g) : 1; if (m.gainAnim) for (const { mta } of sc.mtas) for (let f = 0; f < mta.frames; f++) gMax = Math.max(gMax, ...gainAt(mta, m, f));
  const dc = S.diffuseColor(m.src).map(v => Math.max(0, v));
  let peak = 0; for (const q of meshes) for (let i = 0; i < q.light.length; i++) if ((i & 3) < 3 && q.light[i] > peak) peak = q.light[i];
  const S1 = pow2(Math.max(...dc.slice(0, 3))); let half = Math.max(.25, Math.min(2, 2 ** Math.ceil(Math.log2(Math.max(peak, 1e-6)) - 1e-6))); while (S1 * half < 1) half *= 2; while (S1 * half > 16) half /= 2;
  let over = 0, count = 0; for (const q of meshes) for (let i = 0; i < q.light.length; i += 4) { count++; if (Math.max(q.light[i] * dc[0], q.light[i + 1] * dc[1], q.light[i + 2] * dc[2]) > 2.02) over++; }
  const T = S1 * half, s1 = T > 8 || over > count * .02 ? 4 : Math.min(2, T), /* values between stages stop at 1, so bright materials get their scale after the texture */ gs = g ? pow2(gMax) : 1, str = Math.max(0, Math.min(2, np[0])), bs = str > 1 ? 2 : 1, b8 = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  Object.assign(m, { vtxRange: half, lightScale: T / s1, texScale: s1, gain: !!g, gainScale: Math.min(4, gs), strength: str, bumpRange: bs, bend: S.bendOf(m.src) }); const rs = S.reflStrength(m.src), rf = b8(m.refl * rs), gk = m.gainScale;
  m.k = [[rf, rf, rf, 255], [...dc.slice(0, 3).map(v => b8(v / S1)), 255], (g || [1, 1, 1, 1]).map(v => b8(v / gk)), [b8(str / bs), 0, 0, 255]];
  if (m.ink) m.k[1] = [128, 128, 128, 255]; // a flat shadow on the water: half as bright, and tevFor's caller doubles its opacity
  m.mul = [2, 4].includes(sc.multiply) ? sc.multiply : 0; // export option: every shader ends with the TEV scale x2 or x4
  m.kNote = [m.cube ? `reflection amount (NU_reflectionParams.x = ${n6(m.refl)} * ${rs}${m.refl * rs > 1 ? ', capped at 1' : ''})` : 'unused', `NU_diffuseColor (${dc.slice(0, 3).map(n6).join(', ')}) / ${S1}`, g ? `NU_finalColorGain (${g.map(n6).join(', ')}) / ${gk}` : 'unused', m.normal ? `NU_normalParams.x (${n6(np[0])}${np[0] > 2 ? ', capped at 2' : ''}) / ${bs}, bump strength` : 'unused'];
}
function tevFor(m) { // material -> list of TEV stages. dst: 0 prev, 1 c0, 2 c1
  if (m.shadow) return [{ tex: 0, c: [CC.ZERO, CC.ZERO, CC.ZERO, CC.ZERO], cs: 0, a: [CA.ZERO, CA.TEXA, CA.RASA, CA.ZERO], as: 0, k: 0, ka: 0, ras: 1, note: 'black, as strong as the fighters\' shadow (TShadow1) times the vertex alpha' }];
  const KEEP = [CA.ZERO, CA.ZERO, CA.ZERO, CA.APREV], st = [], C1 = 4; const add = x => st.push({ tex: -1, cs: 0, as: 0, a: KEEP, k: 0, ka: 0, ras: 0, ...x });
  if (m.bump) { // per-pixel light: normal map . direction the light grows in (the second vertex colour)
    add({ c: [CC.ZERO, CC.ZERO, CC.ZERO, CC.RASC], ras: 2, rsw: 1, dst: 1, note: 'light change along the tangent' });
    add({ c: [CC.ZERO, CC.ZERO, CC.ZERO, CC.RASC], ras: 2, rsw: 2, dst: 3, note: 'light change along the bitangent' });
    add({ tex: m.nrmLayer, c: [CC.TEXC, CC.TEXA, CC.C0, CC.ZERO], tsw: 1, note: 'bump, across: mix(1 - nx, nx, light change along the tangent)' });
    add({ tex: m.nrmLayer, c: [CC.TEXA, CC.TEXC, CC.C2, CC.PREV], cb: 2, tsw: 3, note: 'bump, up: mix(1 - ny, ny, light change along the bitangent)' });
    add({ c: [CC.HALF, CC.PREV, CC.KONST, CC.ZERO], k: 0x13, dst: 1, note: 'NU_normalParams.x: bump strength' });
  }
  // Textures bent by the normal map (indirect) are read as early as possible. BrawlBox 0.77 saves the indirect setting of stage n in register 0x10 + 2n instead of 0x10 + n:
  // right for stage 0, but from stage 8 on it hits 0x20, the screen's clip area, and everything the game draws afterwards is cut off. So no such stage may come after stage 7.
  const hasNrm = m.nrmLayer !== undefined, early = hasNrm && m.diffuse && !m.blend2 && !!(m.bend || m.still), envEarly = m.bump && hasNrm && m.envLayer !== undefined;
  const texNote = m.still ? 'diffuse. The normal map is attached, but indirect matrix 0 is 0, so it bends nothing' : 'diffuse, bent by the normal map (indirect)';
  if (early) add({ tex: 0, c: [CC.ZERO, CC.ZERO, CC.ZERO, CC.TEXC], a: [CA.ZERO, CA.TEXA, CA.RASA, CA.ZERO], ras: 1, ind: 0x230, note: texNote });
  if (envEarly) add({ tex: m.envLayer, c: [CC.ZERO, CC.TEXC, CC.KONST, CC.ZERO], k: 0x0C, dst: 3, ind: 0x430, note: 'reflection, rippled by the normal map' });
  add({ c: [CC.ZERO, CC.RASC, CC.KONST, CC.ZERO], cs: SCALE[m.lightScale], k: 0x0D, ras: 1, dst: 2, note: 'vertex light * NU_diffuseColor' });
  if (m.bump) add({ c: [CC.ZERO, C1, CC.C0, CC.ZERO], cs: 1, dst: 2, note: 'light * bump' });
  const bend = m.nrmLayer !== undefined && m.bend, i0 = bend || m.still ? 0x230 : 0, sc = SCALE[m.texScale];
  const over = [CA.TEXA, CA.ZERO, CA.APREV, CA.APREV], own = [CA.ZERO, CA.ZERO, CA.ZERO, CA.TEXA];
  if (m.blend2 && m.lay) { const [a, b] = m.lay === 1 ? [1, 0] : [0, 1], mu = m.lay === 3; add({ tex: a, c: [CC.ZERO, CC.ZERO, CC.ZERO, CC.TEXC], a: own, note: a ? 'second texture' : 'diffuse' }); add(mu ? { tex: b, c: [CC.ZERO, CC.PREV, CC.TEXC, CC.ZERO], a: [CA.ZERO, CA.APREV, CA.TEXA, CA.ZERO], note: 'times the second texture' } : { tex: b, c: [CC.PREV, CC.TEXC, CC.TEXA, CC.ZERO], a: m.lay === 1 ? over : KEEP, note: (b ? 'second texture' : 'diffuse') + ' on top, by its own alpha' }); add({ c: [CC.ZERO, CC.PREV, C1, CC.ZERO], cs: sc, a: [CA.ZERO, CA.APREV, CA.RASA, CA.ZERO], ras: 1, note: 'texture * light' }); }
  else if (m.blend2) { add({ tex: 1, c: [CC.ZERO, CC.ZERO, CC.ZERO, CC.TEXC], a: [CA.ZERO, CA.TEXA, CA.RASA, CA.ZERO], ras: 1, dst: 1, note: 'second texture, and how much of it shows: its alpha * vertex alpha' }); add({ tex: 0, c: [CC.TEXC, CC.C0, CC.APREV, CC.ZERO], a: own, ind: i0, note: 'painted over the diffuse, which keeps its own alpha' }); add({ c: [CC.ZERO, CC.PREV, C1, CC.ZERO], cs: sc, note: 'texture * light' }); }
  else if (early) add({ c: [CC.ZERO, CC.PREV, C1, CC.ZERO], cs: sc, note: 'texture * light' });
  else add(m.diffuse ? { tex: 0, c: [CC.ZERO, CC.TEXC, C1, CC.ZERO], cs: sc, a: [CA.ZERO, CA.TEXA, CA.RASA, CA.ZERO], ras: 1, note: 'diffuse * light' } : { c: [CC.ZERO, CC.ZERO, CC.ZERO, C1], cs: sc, a: [CA.ZERO, CA.ZERO, CA.ZERO, CA.RASA], ras: 1, note: 'light' });
  if (m.gain) add({ c: [CC.ZERO, CC.PREV, CC.KONST, CC.ZERO], cs: SCALE[m.gainScale], a: [CA.ZERO, CA.APREV, CA.KONST, CA.ZERO], as: SCALE[m.gainScale], k: 0x0E, ka: 0x1E, note: 'NU_finalColorGain' });
  if (envEarly) add(m.shine ? { c: [CC.ZERO, CC.C2, CC.APREV, CC.PREV], note: 'plus the reflection, where the alpha of the diffuse texture lets it shine' } : { c: [CC.C2, CC.ZERO, CC.ZERO, CC.PREV], note: 'plus the reflection' });
  else if (m.envLayer !== undefined && m.shine) { add({ tex: m.envLayer, c: [CC.ZERO, CC.TEXC, CC.APREV, CC.ZERO], dst: 3, ind: m.nrmLayer !== undefined ? 0x430 : 0, note: 'reflection, where the alpha of the diffuse texture lets it shine' }); add({ c: [CC.ZERO, CC.C2, CC.KONST, CC.PREV], k: 0x0C, note: 'plus the reflection' }); }
  else if (m.envLayer !== undefined) add({ tex: m.envLayer, c: [CC.ZERO, CC.TEXC, CC.KONST, CC.PREV], k: 0x0C, ind: m.nrmLayer !== undefined ? 0x430 : 0, note: m.nrmLayer !== undefined ? 'reflection, rippled by the normal map' : 'reflection' });
  if (m.mul) add({ c: [CC.ZERO, CC.ZERO, CC.ZERO, CC.PREV], cs: SCALE[m.mul], note: `shader multiplier x${m.mul}` });
  // Brawl never runs the last stage of a material in a model whose name starts with gr2_: it keeps that stage for fading the stage to one colour (Final Smash). Its own models end with
  // this stage for that. Without it the game drops a stage the material needs, and a two-stage material like the shore foam is not drawn at all. It changes nothing by itself: register 2 is 0.
  if (st.length > 1) add({ c: [CC.PREV, CC.C2, CC.A2, CC.ZERO], a: [CA.APREV, CA.ZERO, CA.ZERO, CA.ZERO], spare: true, note: 'Brawl\'s fade stage. The game skips the last stage in models named gr2_' });
  return st;
}
function writeShader(w, st, idx, mdlRel, nTex, nrm) { // 0x200-byte SHDR block holding BP display lists
  const at = w.p, bp = (r, v) => w.u8(0x61).u8(r).u8(v >> 16).u8(v >> 8).u8(v); w.u32(0x200).u32(mdlRel).u32(idx).u8(st.length).zero(3); for (let i = 0; i < 8; i++) w.u8(i < nTex ? i : 255); w.zero(8);
  // swap tables: 0 RGBA, 1 RRRA, 2 GGGA, 3 BBBA (BBBG when a normal map is read as colour)
  [0x4, 0xE, 0x0, 0xC, 0x5, 0xD, 0xA, st.some(s => s.tsw === 3) ? 0x6 : 0xE].forEach((v, i) => { bp(0xFE, 0xF); bp(0xF6 + i, v); }); bp(0x27, nrm === undefined ? 0xFFFFFF : 0xFFFFC0 | nrm | nrm << 3); w.zero(at + 0x80 - w.p);
  for (let g = 0; g < 8; g++) { const A = st[g * 2], B = st[g * 2 + 1], p = w.p; if (A) { const x = B || { tex: -1, k: 0, ka: 0, ras: 0 }, tr = s => (s.tex < 0 ? 7 | 7 << 3 : s.tex | s.tex << 3 | 1 << 6) | (s.ras ? s.ras - 1 : 7) << 7;
      const ce = s => s.c[3] | s.c[2] << 4 | s.c[1] << 8 | s.c[0] << 12 | (s.cb || 0) << 16 | 1 << 19 | s.cs << 20 | (s.dst || 0) << 22, ae = s => (s.rsw || 0) | (s.tsw || 0) << 2 | s.a[3] << 4 | s.a[2] << 7 | s.a[1] << 10 | s.a[0] << 13 | 1 << 19 | s.as << 20;
      bp(0xFE, 0xFFFFF0); bp(0xF6 + g, A.k << 4 | A.ka << 9 | x.k << 14 | x.ka << 19); bp(0x28 + g, tr(A) | tr(x) << 12); bp(0xC0 + g * 4, ce(A)); B ? bp(0xC2 + g * 4, ce(B)) : w.zero(5); bp(0xC1 + g * 4, ae(A)); B ? bp(0xC3 + g * 4, ae(B)) : w.zero(5); bp(0x10 + g * 2, A.ind || 0); B ? bp(0x11 + g * 2, B.ind || 0) : w.zero(5); } w.zero(p + 0x30 - w.p); }
}
function decompileTEV(u8, off, mat) { // reads the BP commands back out of a compiled SHDR block
  const cc = ['prev.rgb', 'prev.aaa', 'c0.rgb', 'c0.aaa', 'c1.rgb', 'c1.aaa', 'c2.rgb', 'c2.aaa', 'tex.rgb', 'tex.aaa', 'ras.rgb', 'ras.aaa', 'vec3(1.0)', 'vec3(0.5)', 'konst.rgb', 'vec3(0.0)'], ca = ['prev.a', 'c0.a', 'c1.a', 'c2.a', 'tex.a', 'ras.a', 'konst.a', '0.0'], dst = ['prev', 'c0', 'c1', 'c2'], sc = ['', ' * 2.0', ' * 4.0', ' * 0.5'], bias = ['', ' + 0.5', ' - 0.5'];
  const R = {}; let mask = 0xFFFFFF; for (let p = off + 0x20; p < off + 0x200;) { if (u8[p] === 0x61) { const q = u8[p + 1], v = u8[p + 2] << 16 | u8[p + 3] << 8 | u8[p + 4]; if (q === 0xFE) mask = v; else { R[q] = (R[q] || 0) & ~mask | v & mask; mask = 0xFFFFFF; } p += 5; } else p++; }
  const n = u8[off + 12], K = v => v < 8 ? `vec3(${(8 - v) / 8})` : v < 16 ? `K${v - 12}.rgb` : `K${v & 3}.${'rgba'[(v >> 2) - 4].repeat(3)}`, KA = v => v < 8 ? String((8 - v) / 8) : `K${v & 3}.${'rgba'[(v >> 2) - 4]}`, L = [];
  const lerp = (a, b, c, d, z, o) => { const s = d === z ? '' : d + ' + ', t = [a, b, c]; if (c === z) return a === z ? d : s + a; if (a === z) return b === z ? d : s + `${b} * ${c}`; return s + `mix(${a}, ${b}, ${c})`; };
  for (let i = 0; i < n; i++) { const g = i >> 1, o = i & 1, tr = R[0x28 + g] >> (o * 12) & 0xFFF, ks = R[0xF6 + g] >> (o ? 14 : 4), c = R[0xC0 + i * 2], a = R[0xC1 + i * 2], map = tr & 7, co = tr >> 3 & 7, en = tr >> 6 & 1, ch = tr >> 7 & 7, ind = R[0x10 + i] || 0, sw = v => { const x = R[0xF6 + v * 2], y = R[0xF7 + v * 2], q = [x & 3, x >> 2 & 3, y & 3, y >> 2 & 3].map(k => 'rgba'[k]).join(''); return q === 'rgba' ? '' : '.' + q; }, note = mat && mat.tev[i] && mat.tev[i].note;
    L.push(`    // stage ${i}${note ? ': ' + note : ''}\n    //   BP ${S.hex(0xC0 + i * 2, 2)}=${S.hex(c, 6)}  ${S.hex(0xC1 + i * 2, 2)}=${S.hex(a, 6)}  TREF=${S.hex(tr, 3)}`); if (en) L.push(ind >> 9 & 15 ? `    tex = texture(map${map}, coord${co} + (indMtx${(ind >> 9 & 3) - 1} * (ind${ind & 3} - 128.0)) / vec2(textureSize(map${map}, 0)))${sw(a >> 2 & 3)};` : `    tex = texture(map${map}, coord${co})${sw(a >> 2 & 3)};`); L.push(`    ras = ${ch === 7 ? 'vec4(0.0)' : 'color' + ch + sw(a & 3)};`);
    const C = [12, 8, 4, 0].map(s => cc[c >> s & 15]), A = [13, 10, 7, 4].map(s => ca[a >> s & 7]); if (C.includes('konst.rgb') || A.includes('konst.a')) L.push(`    konst = vec4(${K(ks & 31)}, ${KA(ks >> 5 & 31)});`);
    const W3 = (e, s, b, cl) => { let x = b || s ? `(${e}${bias[b]})${sc[s]}` : e; return cl ? `clamp(${x}, 0.0, 1.0)` : x; }, sub = v => v >> 18 & 1;
    L.push(`    next.rgb = ${W3(lerp(...C, 'vec3(0.0)'), c >> 20 & 3, c >> 16 & 3, c >> 19 & 1)};`, `    next.a = ${W3(lerp(...A, '0.0'), a >> 20 & 3, a >> 16 & 3, a >> 19 & 1)};`, `    ${dst[c >> 22 & 3]}.rgb = next.rgb; ${dst[a >> 22 & 3]}.a = next.a;`); }
  const nt = mat ? mat.layers.length : 8; return `// ${mat ? mat.name : 'TEV shader'}\n// Decompiled from the SHDR block in the exported MDL0 (${n} TEV stage${n > 1 ? 's' : ''}).\n${mat ? mat.layers.map((l, i) => `// map${i} = ${l.name}${l.shadow ? '  (the shadow the game draws, projected by scene camera 7)' : l.env ? '  (view-space sphere map, EnvCamera texgen)' : l.ind ? '  (normal map: alpha = x, blue = y; NU_normalSamplerAUV)' : `  (UV${l.uv})`}`).join('\n') + '\n// ' + mat.state + '\n' : ''}#version 300 es\nprecision highp float;\n${Array.from({ length: nt }, (_, i) => `uniform sampler2D map${i}; in vec2 coord${i};`).join('\n')}\nin vec4 color0;              // vertex light${mat ? ` / ${mat.vtxRange}` : ''}\n${mat && mat.bump ? 'in vec4 color1;              // second vertex colour: light change along the tangent (r) and bitangent (g)\n' : ''}${mat ? mat.k.map((k, i) => `const vec4 K${i} = vec4(${k.map(x => (x / 255).toFixed(4)).join(', ')}); // ${mat.kNote[i]}`).join('\n') : 'uniform vec4 K0, K1, K2, K3;'}\n${mat && mat.indMtx ? mat.indMtx.map((q, i) => `const mat2 indMtx${i} = mat2(${n6(q[0])}, 0.0, 0.0, ${n6(q[1])}); // ${i ? 'reflection ripple' : 'texels per step: -NU_normalParams.x * z * texture size / 128'}`).join('\n') + '\n' : ''}out vec4 fragColor;\n\nvoid main() {\n    vec4 prev = vec4(0.0), c0 = vec4(0.0), c1 = vec4(0.0), c2 = vec4(0.0);\n    vec4 tex = vec4(1.0), ras = vec4(0.0), konst = vec4(0.0), next;\n${mat && mat.nrmLayer !== undefined ? `    vec2 ind0 = 255.0 * texture(map${mat.nrmLayer}, coord${mat.nrmLayer}).ab;\n` : ''}${L.join('\n')}\n${mat && mat.alphaTest ? `    if (!(prev.a > ${(mat.alphaTest / 255).toFixed(4)})) discard;\n` : ''}    fragColor = prev;\n}\n`;
}
function strips(idx) { // greedy triangle strips; returns [{strip,idx}]
  const n = idx.length / 3, em = new Map(), key = (a, b) => a * 65536 + b, used = new Uint8Array(n); for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const e = key(idx[t * 3 + k], idx[t * 3 + (k + 1) % 3]); em.has(e) ? em.get(e).push(t) : em.set(e, [t]); }
  const find = (a, b) => { const l = em.get(key(a, b)); if (l) for (const t of l) if (!used[t]) return t; return -1; }, third = (t, a, b) => { for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; if (v !== a && v !== b) return v; } return -1; }, out = [], loose = [];
  for (let t0 = 0; t0 < n; t0++) { if (used[t0]) continue; let best = null; for (let r = 0; r < 3; r++) { const s = [0, 1, 2].map(k => idx[t0 * 3 + (k + r) % 3]), tr = [t0]; used[t0] = 1; for (;;) { const m = s.length, a = s[m - 2], b = s[m - 1], t = m & 1 ? find(b, a) : find(a, b); if (t < 0) break; const v = third(t, a, b); if (v < 0) break; used[t] = 1; tr.push(t); s.push(v); if (s.length > 60000) break; } tr.forEach(t => used[t] = 0); if (!best || s.length > best.s.length) best = { s, tr }; } best.tr.forEach(t => used[t] = 1); if (best.s.length > 4) out.push({ strip: true, idx: best.s }); else for (const t of best.tr) loose.push(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]); }
  for (let i = 0; i < loose.length; i += 65535) out.push({ strip: false, idx: loose.slice(i, i + 65535) }); return out;
}
function stripsBest(idx, size) { // tries several strip layouts and keeps the one with the fewest bytes; size = bytes per vertex in the display list
  const n = idx.length / 3, em = new Map(), key = (a, b) => a * 65536 + b, bad = new Set();
  for (let t = 0; t < n; t++) { const [a, b, c] = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]; if (a === b || b === c || a === c) { bad.add(t); continue; } for (const [x, y] of [[a, b], [b, c], [c, a]]) { const e = key(x, y), l = em.get(e); l ? l.push(t) : em.set(e, [t]); } }
  const nb = Array.from({ length: n }, () => []); for (let t = 0; t < n; t++) { if (bad.has(t)) continue; for (let k = 0; k < 3; k++) for (const o of em.get(key(idx[t * 3 + (k + 1) % 3], idx[t * 3 + k])) || []) if (o !== t) nb[t].push(o); }
  const cost = l => l.reduce((s, p) => s + 3 + p.idx.length * size, 0), third = (t, a, b) => { for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; if (v !== a && v !== b) return v; } return -1; };
  const pass = seed => { // always start at the free triangle with the fewest free neighbours, so nothing gets stranded
    let r = seed * 2654435761 >>> 0 || 1; const rnd = () => (r ^= r << 13, r ^= r >>> 17, r ^= r << 5, (r >>> 0) / 4294967296);
    const used = new Uint8Array(n), deg = nb.map(l => l.length), Q = [[], [], [], []], put = t => Q[Math.min(3, deg[t])].push(t), out = [], loose = [...bad]; for (const t of bad) used[t] = 1;
    const order = Array.from({ length: n }, (_, t) => t); if (seed) for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } else order.reverse(); for (const t of order) if (!used[t]) put(t);
    const find = (a, b) => { const l = em.get(key(a, b)); let best = -1; if (l) for (const t of l) if (!used[t] && (best < 0 || deg[t] < deg[best])) best = t; return best; };
    for (;;) { let t0 = -1; for (let d = 0; d < 4 && t0 < 0; d++) while (Q[d].length) { const t = Q[d].pop(); if (!used[t] && Math.min(3, deg[t]) === d) { t0 = t; break; } } if (t0 < 0) break;
      let best = null; for (let k = 0; k < 3; k++) {
        const s = [0, 1, 2].map(i => idx[t0 * 3 + (i + k) % 3]), tr = [t0], pre = [], ptr = []; used[t0] = 1;
        for (let a = s[1], b = s[2], odd = 1; s.length < 30000; odd ^= 1) { const t = odd ? find(b, a) : find(a, b); if (t < 0) break; const v = third(t, a, b); used[t] = 1; tr.push(t); s.push(v); a = b; b = v; }
        for (let a = s[0], b = s[1], odd = 1; pre.length < 30000; odd ^= 1) { const t = odd ? find(b, a) : find(a, b); if (t < 0) break; const v = third(t, a, b); used[t] = 1; ptr.push(t); pre.push(v); b = a; a = v; }
        for (const t of tr) used[t] = 0; for (const t of ptr) used[t] = 0;
        // growing backwards by an odd count flips the winding; reading the strip in reverse puts it right when the total is odd
        if (pre.length & 1 && tr.length & 1) { pre.pop(); ptr.pop(); } let v = [...pre].reverse().concat(s); if (pre.length & 1) v = v.reverse(); const all = tr.concat(ptr); let end = 0; for (const t of all) end += deg[t]; const score = all.length - end / all.length * .1;
        if (!best || score > best.score) best = { v, all, score }; }
      for (const t of best.all) { used[t] = 1; for (const o of nb[t]) if (!used[o]) { deg[o]--; put(o); } } if (best.all.length > 1) out.push({ strip: true, idx: best.v }); else loose.push(t0); }
    const L = loose.sort((a, b) => a - b).flatMap(t => [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]); for (let i = 0; i < L.length; i += 65535) out.push({ strip: false, idx: L.slice(i, i + 65535) }); return out; };
  let best = strips(idx), c = cost(best); for (let i = 0; i < 12; i++) { const p = pass(i), q = cost(p); if (q < c) { best = p; c = q; } } return best;
}
const plain = idx => { const o = []; for (let i = 0; i < idx.length; i += 65535) o.push({ strip: false, idx: idx.slice(i, i + 65535) }); return o; };
// How the light changes along the tangent (red) and bitangent (green), as a second vertex colour: the materials keep their own textures only
const bumpCol = (tilt, k) => { const o = new Uint8Array(tilt.length * 2), q = v => Math.max(0, Math.min(255, Math.round(255 * (.5 + .5 * v * k)))); for (let i = 0; i < tilt.length / 2; i++) { o[i * 4] = q(tilt[i * 2]); o[i * 4 + 1] = q(tilt[i * 2 + 1]); o[i * 4 + 3] = 255; } return o; };
function mdl0(sc, name, mode = 'best') { // mode: 'best' or 'basic' strips, 'off' for plain triangles
  const r = new Res(), w = r.w, A32 = () => w.align(32), mats = sc.mats, texUse = new Map(); // tex name -> [[mat,ref]]
  mats.forEach((m, i) => {
    const P = m.src.params, mine = sc.meshes.filter(q => q.mat === i); m.layers = []; delete m.envLayer; delete m.nrmLayer; m.indMtx = null; tevSetup(sc, m, mine);
    if (m.shadow) m.layers.push({ t: { wrapS: 3, wrapT: 3 }, name: 'TShadow1', env: true, shadow: true });
    if (m.diffuse) m.layers.push({ t: m.diffuse, name: texName(m.diffuse.id), uv: 0, key: 'NU_colorSamplerUV' }); if (m.blend2) m.layers.push({ t: m.blend2, name: texName(m.blend2.id), uv: 1, key: S.layerUV(P) });
    const nt = m.normal && sc.tex.get(m.normal.id), env = m.cube && sc.tex.has(m.cube.id); m.bump = !!(nt && m.src.lit && m.strength && mine.length && mine.every(q => q.tilt));
    m.still = !!(nt && !m.bump && !env && !m.bend); // the game shows no effect of this normal map: it is exported all the same, with an indirect matrix of 0
    if (nt) { m.nrmLayer = m.layers.length; m.layers.push({ t: m.normal, name: m.bump ? tag(m.normal.id, 'nrm') : texName(m.normal.id) + '_ind', uv: 0, key: P.NU_normalSamplerAUV ? 'NU_normalSamplerAUV' : 'NU_colorSamplerUV', ind: m.bump ? 2 : 1 }); }
    m.shine = !!(env && m.diffuse && sc.tex.get(m.diffuse.id) && !S.opaque(sc.tex.get(m.diffuse.id))); if (env) { m.envLayer = m.layers.length; m.layers.push({ t: m.cube, name: tag(m.cube.id, 'env'), env: true }); }
    if (m.nrmLayer !== undefined) { const d = m.diffuse && sc.tex.get(m.diffuse.id), e = m.strength * .25 * 64 / 128; m.indMtx = [d ? [-m.bend * d.w / 128, -m.bend * d.h / 128] : [0, 0], [e, -e]]; }
    m.layers.forEach(l => { if (l.key) l.p = S.matUV(m.src, P, l.key, null, 0); }); m.tev = tevFor(m); if (m.ink) for (const q of m.tev) if (q.a[1] === CA.TEXA && q.a[2] === CA.RASA) q.as = 1; m.layers.forEach((l, k) => { if (!texUse.has(l.name)) texUse.set(l.name, []); texUse.get(l.name).push([i, k]); });
  });
  const shKey = [], shIx = mats.map(m => { const k = JSON.stringify([m.tev, m.layers.length, m.nrmLayer]); let i = shKey.indexOf(k); if (i < 0) { i = shKey.length; shKey.push(k); } return i; });
  const minmax = (d, n) => { const a = Array(n).fill(Infinity), b = Array(n).fill(-Infinity); d.forEach((v, i) => { a[i % n] = Math.min(a[i % n], v); b[i % n] = Math.max(b[i % n], v); }); return [a, b]; };
  // vertex colours: every object has its own node, which lists each different colour once
  const pals = [], palOf = sc.meshes.map(m => { const f = 255 / mats[m.mat].vtxRange, b = Uint8Array.from(m.light, (v, k) => Math.max(0, Math.min(255, Math.round((k & 3) === 3 ? v * 255 : v * f)))), keys = new Uint32Array(b.length / 4); for (let i = 0; i < keys.length; i++) keys[i] = (b[i * 4] << 24 | b[i * 4 + 1] << 16 | b[i * 4 + 2] << 8 | b[i * 4 + 3]) >>> 0;
    const p = new Map(); pals.push(p); for (const k of keys) if (!p.has(k)) p.set(k, p.size); return { n: pals.length - 1, ix: Uint16Array.from(keys, k => p.get(k)) }; }),
    pal2 = sc.meshes.map(m => { if (!mats[m.mat].bump) return null; const b = bumpCol(m.tilt, mats[m.mat].bumpRange), p = new Map(), ix = new Uint16Array(m.nv); pals.push(p); for (let i = 0; i < m.nv; i++) { const k = (b[i * 4] << 24 | b[i * 4 + 1] << 16 | 255) >>> 0; if (!p.has(k)) p.set(k, p.size); ix[i] = p.get(k); } return { n: pals.length - 1, ix }; });
  // Positions, normals and UVs: each different value is listed once per object. BrawlBox needs this: when it rebuilds an edited object it sizes the
  // indices by the number of different values, and when it moves a vertex it only moves the first entry of that position.
  const once = (d, n, q) => { const F = q ? Int16Array.from(d, q) : Float32Array.from(d, v => v + 0 || 0), nv = F.length / n, ix = new Uint16Array(nv), seen = new Map(), out = []; for (let i = 0; i < nv; i++) { let k = ''; for (let c = 0; c < n; c++) k += F[i * n + c] + ','; let j = seen.get(k); if (j === undefined) { seen.set(k, j = seen.size); for (let c = 0; c < n; c++) out.push(F[i * n + c]); } ix[i] = j; } return { d: out, n: seen.size, ix }; };
  // Positions sit on a fine grid (about a four-millionth of the model's size), and so do the bones. When BrawlBox works out new positions for another bone, the results stay on it, so they can't become such a number either.
  let far = 1e-3; for (const m of sc.meshes) { const W = sc.bones[m.bone].world; for (let i = 0; i < m.pos.length; i += 3) far = Math.max(far, Math.abs(m.pos[i]), Math.abs(m.pos[i + 1]), Math.abs(m.pos[i + 2]), ...(i % 30 ? [] : M.pt(W, m.pos.subarray(i, i + 3)).map(Math.abs))); } for (const b of sc.bones) far = Math.max(far, ...b.world.slice(12, 15).map(Math.abs));
  const grid = r.grid = 2 ** (Math.ceil(Math.log2(far)) - 22), snap = v => Math.round(v / grid) * grid + 0 || 0, bones = sc.bones.map(b => ({ ...b, t: b.t.map(snap) })); S.worldMats(bones).forEach((w, i) => { bones[i].world = w; });
  const objs = sc.meshes.map((m, mi) => { const cw = Array.from(m.idx); for (let k = 0; k < cw.length; k += 3) [cw[k + 1], cw[k + 2]] = [cw[k + 2], cw[k + 1]]; /* GX front faces are clockwise */ const uvs = mats[m.mat].layers.reduce((s, l) => Math.max(s, l.env ? 0 : l.uv + 1), 0), uv = m.uv.slice(0, Math.max(1, Math.min(uvs, m.uv.length))); const pr = mode === 'off' ? plain(cw) : mode === 'basic' ? strips(cw) : stripsBest(cw, (2 + uv.length) * (m.nv > 256 ? 2 : 1) + (pals[palOf[mi].n].size > 256 ? 2 : 1)); return { m, pal: palOf[mi], pal2: pal2[mi], pr, uv, P: once(m.pos.map(snap), 3), N: once(m.nrm, 3, sc.floats ? null : v => Math.max(-16384, Math.min(16384, Math.round(v * 16384)))), U: uv.map(u => once(u, 2)), pts: pr.reduce((s, p) => s + p.idx.length, 0) }; });
  // header
  w.str('MDL0').u32(0).u32(9).u32(0).zero(44); r.sref(name, 0);
  const bb = sc.bones.map(() => [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]);
  for (const m of sc.meshes) for (let i = 0; i < m.nv; i++) for (let c = 0; c < 3; c++) { const v = m.pos[i * 3 + c]; bb[m.bone][0][c] = Math.min(bb[m.bone][0][c], v); bb[m.bone][1][c] = Math.max(bb[m.bone][1][c], v); }
  w.u32(0x40).u32(-64).u32(0).u32(0).u32(objs.reduce((s, o) => s + o.pts, 0)).u32(sc.meshes.reduce((s, m) => s + m.idx.length / 3, 0)).u32(0).u32(sc.bones.length).bytes([1, 0, 0, 0]).u32(0x40).fs([0, 0, 0, 0, 0, 0]); // EnableBoundingBox off, BoxMin and BoxMax 0, as in Brawl's stages
  w.u32(sc.bones.length); sc.bones.forEach((_, i) => w.u32(i));
  const opa = objs.map((o, i) => i).filter(i => !mats[objs[i].m.mat].src.blendOn), xlu = objs.map((o, i) => i).filter(i => mats[objs[i].m.mat].src.blendOn), defs = ['NodeTree']; if (opa.length) defs.push('DrawOpa'); if (xlu.length) defs.push('DrawXlu');
  const on = objs.map(o => o.m.name), mn = mats.map(m => m.name), uvN = []; objs.forEach(o => o.uvIx = o.uv.map(() => (uvN.push('#' + uvN.length), uvN.length - 1)));
  const sec = {}, put = (slot, names) => { w.at(0x10 + slot * 4, w.p); return sec[slot] = r.dict(names); };
  const dDef = put(0, defs), dBone = put(1, sc.bones.map(b => b.name)), dV = put(2, on.map(n => n + '_pos')), dN = put(3, on.map(n => n + '_nrm')), colN = [...on.map(n => n + '_col'), ...objs.flatMap((o, i) => o.pal2 ? [on[i] + '_col2'] : [])], dC = put(4, colN), dU = put(5, uvN), dM = put(6, mn), dS = put(7, mn), dO = put(8, on), tn = [...texUse.keys()].sort(), dT = put(9, tn);
  const tl = tn.map((n, i) => { dT.set(i, w.p); const at = w.p, l = texUse.get(n); w.u32(l.length); return { at, l: l.map(x => { const p = w.p; w.u32(0).u32(0); return [p, x]; }) }; });
  // definitions
  dDef.set(0, w.p); sc.bones.forEach((b, i) => w.u8(2).u16(i).u16(b.parent < 0 ? 0 : b.parent)); w.u8(1); let di = 1; for (const l of [opa, xlu]) if (l.length) { dDef.set(di++, w.p); (l === xlu ? l : l.sort((a, b) => objs[a].m.mat - objs[b].m.mat)).forEach(i => w.u8(4).u16(objs[i].m.mat).u16(i).u16(objs[i].m.visBone ?? objs[i].m.bone).u8(objs[i].m.prio || 0)); w.u8(1); } w.align(4);
  // bones
  const b0 = w.p, BS = 0xD0, bAt = i => b0 + i * BS; bones.forEach((b, i) => { const at = w.p, kids = bones.map((c, k) => c.parent === i ? k : -1).filter(k => k >= 0), sib = bones.map((c, k) => c.parent === b.parent ? k : -1).filter(k => k >= 0), si = sib.indexOf(i), geo = sc.meshes.some(m => m.bone === i), e = S.quatE(b.q).map(x => n6(x * D)), z = v => v.every(x => Math.abs(x) < 1e-9), one = z(b.s.map(x => x - 1)); dBone.set(i, at);
    const fl = 0x100 | (geo ? 0x200 : 0) | (z(b.t) ? 2 : 0) | (z(e) ? 4 : 0) | (one ? 8 : 0) | 0x10 | (z(b.t) && z(e) && one ? 1 : 0), rel = k => k === undefined ? 0 : bAt(k) - at, bx = isFinite(bb[i][0][0]) ? bb[i] : [[0, 0, 0], [0, 0, 0]], row = m => [0, 1, 2].flatMap(q => [m[q], m[4 + q], m[8 + q], m[12 + q]]);
    w.u32(BS).u32(-at); r.sref(b.name, at); w.u32(i).u32(i).u32(fl).u32(0).u32(0).fs(b.s).fs(e).fs(b.t).fs(bx[0]).fs(bx[1]).u32(b.parent < 0 ? 0 : rel(b.parent)).u32(rel(kids[0])).u32(rel(sib[si + 1])).u32(rel(sib[si - 1])).u32(0).fs(row(b.world)).fs(row(M.inv(b.world))); });
  // materials
  const mAt = [], refAt = [], shFix = []; mats.forEach((m, i) => { w.align(4); const at = w.p, s = m.src; mAt.push(at); dM.set(i, at); const nl = m.layers.length, live = s.lit && (sc.bake === 'scn0' || !sc.bake), fog = !!(s.params.NU_fogColor || s.params.NU_fogParams), xl = s.blendOn, at0 = Math.max(0, s.cut), test = s.cut >= 0;
    w.u32(0).u32(-at); r.sref(m.name, at); w.u32(i).u32(xl ? 0x80000000 : 0).u8(nl).u8(m.bump ? 2 : 1).u8(m.tev.length).u8(m.nrmLayer !== undefined ? 1 : 0).u32(s.cull === 0 || s.cull === 1 ? 0 : s.cull === 0x404 || s.cull === 3 ? 1 : 2).u8(test ? 0 : 1)/* LightSetIndex, FogIndex: 0 where the material is lit or has NU_fogColor, else -1 */ .u8(live ? 0 : 255).u8(fog ? 0 : 255).u8(0).zero(4).bytes([255, 255, 255, 255]); shFix.push([w.p, at, i]); w.u32(0).u32(nl).u32(nl ? 0x414 : 0).u32(0); const dlP = w.p; w.u32(0).zero(at + 0x1A4 - w.p);
    let lf = 0; m.layers.forEach((l, k) => { const p = l.p || [1, 1, 0, 0]; lf |= (1 | (l.env || (p[0] === 1 && p[1] === 1) ? 2 : 0) | 4 | (l.env || (p[1] === 1 && !p[2] && !p[3]) ? 8 : 0)) << (k * 4); }); w.u32(lf >>> 0).u32(0); for (let k = 0; k < 8; k++) { const l = m.layers[k], p = l && !l.env && l.p || [1, 1]; w.fs([p[0], p[1], 0, l && !l.env ? -(p[2] || 0) : 0, l && !l.env ? restT(p) + (p[3] || 0) : 0]); } for (let k = 0; k < 8; k++) { const l = m.layers[k]; w.bytes(l && l.shadow ? [7, 255, 2, 1] /* projected by scene camera 7, which the game points along the shadow */ : [255, 255, l && l.env ? 1 : 0, 1]).fs([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]); }
    // Light channels as Brawl's own stages have them. Channel 0: from the vertex colour, clamped diffuse, spotlight, alpha unlit. Channel 1: off, or for a bump material the second vertex colour as it is.
    // The colour is only enabled for materials that take light, so the vertex colours of the others show as they are.
    w.u32(0x3F).u32(0xFFFFFFFF).u32(0xFFFFFFFF).u32(live ? 0x703 : 0x701).u32(0x701).u32(m.bump ? 0x3F : 0xF).u32(0x000000FF).u32(0).u32(m.bump ? 0x701 : 0).u32(0); const wr = v => v === 1 ? 1 : v === 2 ? 2 : 0;
    refAt[i] = []; m.layers.forEach((l, k) => { const q = w.p; refAt[i].push(q); r.sref(l.name, q); w.u32(0).u32(0).u32(0).u32(k).u32(k).u32(l.env ? 0 : wr(l.t.wrapS)).u32(l.env ? 0 : wr(l.t.wrapT)).u32(sc.noMips ? 1 : 5 /* min filter: linear, or linear between mipmaps too */).u32(1).f32(0).u32(0).u32(0); });
    if (m.shadow) { w.align(4); const u = w.p; w.at(dlP - 4, u - at); w.u32(0x48); const g = r.dict(['shadow']); g.set(0, w.p); const e = w.p; w.u32(0x1C).u32(0x18).u32(1).u32(0); r.sref('shadow', e); w.u32(0).u32(0); } // user data "shadow" = the texture slot, counted from 0, that the game draws the fighters' shadows into. A slot without a texture makes it draw over address 0 of the console's memory, and it crashes
    A32(); const dl = w.p; w.at(dlP, dl - at); const bp = (q, v) => w.u8(0x61).u8(q).u8(v >> 16).u8(v >> 8).u8(v), add = s.dst === 2; m.alphaTest = at0; m.state = `blend: ${xl ? add ? 'src alpha + one (additive)' : 'src alpha, 1 - src alpha' : 'off'}; alpha test: ${test ? '> ' + at0 : 'off'}; depth write: ${s.zWrite ? 'on' : 'off'}; cull: ${s.cull === 0 || s.cull === 1 ? 'none' : 'back faces'}`;
    bp(0xF3, test ? (4 | 7 << 3) << 16 | at0 : 0x3F0000); bp(0x40, s.zWrite ? 0x17 : 0x07); bp(0xFE, 0x00FFE3); bp(0x41, xl ? 0x34A0 & ~0x7E0 | 1 | 4 << 8 | (add ? 1 : 5) << 5 : 0x34A0); bp(0x42, 0); w.zero(dl + 0x20 - w.p);
    for (const q of [0xE2, 0xE4, 0xE6]) { bp(q, 0); bp(q + 1, 0); bp(q + 1, 0); bp(q + 1, 0); } w.zero(dl + 0x60 - w.p); for (let k = 0; k < 4; k++) { const K = m.k[k]; bp(0xE0 + k * 2, 0x800000 | K[3] << 12 | K[0]); bp(0xE1 + k * 2, 0x800000 | K[1] << 12 | K[2]); } w.zero(dl + 0xA0 - w.p); bp(0x25, 0); bp(0x26, 0); if (m.indMtx) m.indMtx.forEach(([x, y], k) => { if (k) w.zero(dl + 0xC0 - w.p); const e = Math.max(0, Math.ceil(Math.log2(Math.max(Math.abs(x), Math.abs(y), 1e-6)) + .002)), z = 17 + e, q = v => Math.round(v / 2 ** e * 1024) & 0x7FF, r = 6 + k * 3; bp(r, q(x) | (z & 3) << 22); bp(r + 1, q(y) << 11 | (z >> 2 & 3) << 22); bp(r + 2, (z >> 4 & 3) << 22); }); w.zero(dl + 0xE0 - w.p);
    m.layers.forEach((l, k) => { w.u8(0x10).u16(0).u16(0x1040 + k).u32(l.shadow ? 1 << 1 | 1 << 2 | 5 << 12 : l.env ? 1 << 1 | 1 << 2 | 1 << 7 | 5 << 12 : (5 + l.uv) << 7 | 5 << 12); w.u8(0x10).u16(0).u16(0x1050 + k).u32(k * 3 | (l.env && !l.shadow ? 0x100 : 0)); }); w.zero(dl + 0x180 - w.p); w.at(at, w.p - at); });
  // shaders
  const sAt = shKey.map((_, i) => { A32(); const at = w.p, mi = shIx.indexOf(i); writeShader(w, mats[mi].tev, i, -at, mats[mi].layers.length, mats[mi].nrmLayer); return at; }); shFix.forEach(([p, at, i]) => { w.at(p, sAt[shIx[i]] - at); dS.set(i, sAt[shIx[i]]); }); tl.forEach(t => t.l.forEach(([p, [m, k]]) => w.at(p, mAt[m] - t.at).at(p + 4, refAt[m][k] - t.at)));
  // objects
  objs.forEach((o, i) => { A32(); const at = w.p, n = o.uv.length, wide = k => k > 256 ? 3 : 2, list = [[o.P.ix, wide(o.P.n)], [o.N.ix, wide(o.N.n)], [o.pal.ix, wide(pals[o.pal.n].size)], ...(o.pal2 ? [[o.pal2.ix, wide(pals[o.pal2.n].size)]] : []), ...o.U.map(u => [u.ix, wide(u.n)])], u0 = o.pal2 ? 4 : 3, cp = (list[0][1] << 9 | list[1][1] << 11 | list[2][1] << 13 | (o.pal2 ? list[3][1] << 15 : 0)) >>> 0; let hiF = 0, af = 1 << 9 | 1 << 10 | 1 << 11 | (o.pal2 ? 1 << 12 : 0); for (let k = 0; k < n; k++) { hiF |= list[u0 + k][1] << (k * 2); af |= 1 << (13 + k); } const spec = n << 4 | 1 << 2 | (o.pal2 ? 2 : 1); dO.set(i, at);
    w.u32(0).u32(-at).u32(o.m.bone).u32(cp).u32(hiF).u32(spec).u32(0xE0).u32(0x80).u32(0x80 - 0x18); const pf = w.p; w.u32(0).u32(0).u32(0x160 - 0x24).u32(af).u32(0); r.sref(o.m.name, at); w.u32(i).u32(o.pts).u32(o.m.idx.length / 3).u16(i).u16(i).u16(o.pal.n).u16(o.pal2 ? o.pal2.n : -1); for (let k = 0; k < 8; k++) w.u16(k < n ? o.uvIx[k] : -1); w.u32(0x64).u32(0); w.zero(at + 0x80 - w.p);
    w.zero(10).u16(0x850).u32(cp).u16(0x860).u32(hiF).u8(0x10).u16(0).u16(0x1008).u32(spec).u8(0).u16(0x870).u32((1 | 4 << 1 | 0 << 9 | (sc.floats ? 4 : 3) << 10 | 1 << 13 | 5 << 14 | 1 << 17 | 5 << 18 | 1 << 21 | 4 << 22 | 1 << 30) >>> 0).u16(0x880).u32((1 | 4 << 1 | 1 << 9 | 4 << 10 | 1 << 18 | 4 << 19 | 1 << 27 | 4 << 28 | 1 << 31) >>> 0).u16(0x890).u32((1 << 5 | 4 << 6 | 1 << 14 | 4 << 15 | 1 << 23 | 4 << 24) >>> 0); w.zero(at + 0x160 - w.p);
    const nA = list.length; for (const p of o.pr) { const L = p.idx; w.u8(p.strip ? 0x98 : 0x90).u16(L.length); w.need(L.length * nA * 2); for (const v of L) for (const [ix, f] of list) f === 3 ? w.u16(ix[v]) : w.u8(ix[v]); }
    A32(); const len = w.p - at - 0x160; w.at(pf, len).at(pf + 4, len).at(at, w.p - at).at(at + 0x40, o.pts); }); w.at(0x50, objs.reduce((s, o) => s + o.pts, 0));
  // vertex arrays
  const arr = (d, i, nm, hs, f, body) => { A32(); const at = w.p; d.set(i, at); w.u32(0).u32(-at).u32(hs); r.sref(nm, at); w.u32(i); f(); w.zero(at + hs - w.p); body(); A32(); w.at(at, w.p - at); };
  objs.forEach((o, i) => arr(dV, i, on[i] + '_pos', 0x40, () => { const [a, b] = minmax(o.m.pos, 3); w.u32(1).u32(4).u8(0).u8(12).u16(o.P.n).fs(a).fs(b); }, () => w.fs(o.P.d)));
  objs.forEach((o, i) => arr(dN, i, on[i] + '_nrm', 0x20, () => sc.floats ? w.u32(0).u32(4).u8(0).u8(12).u16(o.N.n) : w.u32(0).u32(3).u8(14).u8(6).u16(o.N.n), () => sc.floats ? w.fs(o.N.d) : o.N.d.forEach(v => w.u16(v))));
  pals.forEach((p, i) => arr(dC, i, colN[i], 0x20, () => w.u32(1).u32(5).u8(4).u8(0).u16(p.size), () => { for (const k of p.keys()) w.u32(k); }));
  objs.forEach(o => o.U.forEach((u, k) => arr(dU, o.uvIx[k], '#' + o.uvIx[k], 0x40, () => { const [a, b] = minmax(u.d, 2); w.u32(1).u32(4).u8(0).u8(8).u16(u.n).fs(a).fs(b); }, () => w.fs(u.d))));
  w.at(4, w.p); r.shaders = mats.map((m, i) => ({ mat: m, off: sAt[shIx[i]] })); const st = objs.flatMap(o => o.pr.filter(p => p.strip)); r.geo = { triangles: sc.meshes.reduce((s, m) => s + m.idx.length / 3, 0), strips: st.length, inStrips: st.reduce((s, p) => s + p.idx.length - 2, 0), points: objs.reduce((s, o) => s + o.pts, 0) }; return r;
}
// Texture matrices use Maya mode: s' = sx (s - tx), t' = sy (t + ty - 1) + 1. This ty makes that equal sy * t, as in the NUD shader.
const restT = p => p[1] && p[1] !== 1 ? 1 - 1 / p[1] : 0;
function linearKeys(v, eps) { // fewest straight pieces that pass through every whole frame -> [[frame, value, slope]]
  const K = [], n = v.length; let i = 0; if (n === 1) return [[0, v[0], 0]];
  while (i < n - 1) { let lo = -Infinity, hi = Infinity, j = i + 1, end = i + 1, sl = v[i + 1] - v[i]; for (; j < n; j++) { const d = j - i, s = (v[j] - v[i]) / d; if (s > hi + 1e-12 || s < lo - 1e-12) break; lo = Math.max(lo, (v[j] - v[i] - eps) / d); hi = Math.min(hi, (v[j] - v[i] + eps) / d); end = j; sl = s; } K.push([i, v[i], sl]); if (end - 1 > i) K.push([end - 1, v[i] + sl * (end - 1 - i), sl]); i = end; }
  K.push([n - 1, v[n - 1], K[K.length - 1][2]]); return K;
}
function scrolls(mats, mta) { // textures that move: by themselves (NU_*SamplerUV.zw per second, made to loop without a jump) or by the .mta -> SRT0 tracks
  const L = []; mats.forEach((m, i) => m.layers.forEach((l, k) => { if (l.env || !l.key) return; const P = m.src.params, live = S.mtaFor(mta, m.src), pr = mta ? live.flatMap(x => x.props).filter(p => p.name === l.key || l.key === 'NU_colorSamplerUV' && (p.name === 'NU_effTransUV' || p.name === 'NU_effScaleUV')) : [], rot = mta && k === 0 ? live.flatMap(x => x.props).find(p => p.name === 'NU_rotatePivotUV') : null;
    if (pr.length || rot) { L.push({ mat: i, layer: k, m, l, keyed: true, rot, over: Object.fromEntries(pr.map(p => [p.name, 1])) }); return; }
    const p = m.src.scrolls ? S.matUV(m.src, P, l.key, null, 1) : null; if (!p || !(p[2] || p[3])) return; L.push({ mat: i, layer: k, p, c: [p[0] * p[2], p[1] * p[3]], step: [l.t.wrapS === 2 ? 2 : 1, l.t.wrapT === 2 ? 2 : 1] }); })); if (!L.length) return null;
  const own = L.filter(l => !l.keyed), run = own.flatMap(l => l.c.map((c, a) => [Math.abs(c) / l.step[a], l, a])).filter(x => x[0] > 1e-7), keyed = own.length < L.length; let best = null; if (!run.length && !keyed) return null;
  if (keyed) best = { N: mta.frames }; else for (let N = 60; N <= 60000; N += 10) { let e = 0; for (const [c] of run) { const v = c * N / 60, k = Math.max(1, Math.round(v)); e = Math.max(e, Math.abs(k / v - 1)); } if (!best || e < best.e - 1e-9) best = { N, e }; if (e < .001) break; }
  for (const l of own) l.cycles = l.c.map((c, a) => { const n = Math.abs(c) * best.N / 60 / l.step[a]; return Math.abs(c) < 1e-7 ? 0 : Math.sign(c) * l.step[a] * (keyed ? Math.round(n) : Math.max(1, Math.round(n))); });
  for (const l of L) if (l.keyed) { const P = l.m.src.params; l.v = Array.from({ length: best.N }, (_, f) => { const o = S.mtaMat(mta, l.m.src, f), q = { ...P, ...o.params }, p = S.matUV(l.m.src, q, l.l.key, o.params, f / 60); return [p[0], p[1], l.rot ? q.NU_rotatePivotUV[0] : 0, -p[2], restT(p) + p[3]]; }); }
  return { frames: best.N, list: L };
}
function srt0(sc, sr, name) {
  const r = new Res(), w = r.w, by = new Map(); sr.list.forEach(l => { if (!by.has(l.mat)) by.set(l.mat, []); by.get(l.mat).push(l); }); w.str('SRT0').u32(0).u32(4).u32(0).u32(0x28); r.sref(name, 0); w.u32(0).u16(sr.frames).u16(by.size).u32(0).u32(1);
  const nm = [...by.keys()].map(i => sc.mats[i].name), d = r.dict(nm); [...by.values()].forEach((ls, i) => {
    w.align(4); const at = w.p; d.set(i, at); r.sref(nm[i], at); w.u32(ls.reduce((s, l) => s | 1 << l.layer, 0)).u32(0); const tab = w.p, late = []; w.zero(ls.length * 4);
    ls.forEach((l, k) => { w.at(tab + k * 4, w.p - at);
      const tr = l.keyed ? [0, 1, 2, 3, 4].map(c => { const v = l.v.map(x => x[c]), a = Math.min(...v), b = Math.max(...v); return b - a < 1e-6 ? v[0] : linearKeys(v, Math.max(2e-4, (b - a) * 1e-5)); })
        : (() => { const [sx, sy] = l.p, r0 = restT(l.p), go = (a, b) => a === b ? a : [[0, a, (b - a) / sr.frames], [sr.frames, b, (b - a) / sr.frames]]; return [sx, sy, 0, go(0, -l.cycles[0] / (sx || 1)), go(r0, r0 + l.cycles[1] / (sy || 1))]; })();
      const fx = tr.map(v => typeof v === 'number'), one = tr[0] === 1 && tr[1] === 1, iso = fx[0] && fx[1] && tr[0] === tr[1], r0 = tr[2] === 0;
      w.u32(1 | (one ? 2 : 0) | (r0 ? 4 : 0) | (iso ? 0x10 : 0) | (fx[0] ? 0x20 : 0) | (fx[1] ? 0x40 : 0) | (fx[2] ? 0x80 : 0) | (fx[3] ? 0x100 : 0) | (fx[4] ? 0x200 : 0));
      const put = v => { if (typeof v === 'number') w.f32(v); else { late.push([w.p, v]); w.u32(0); } }; if (!one) { put(tr[0]); if (!iso) put(tr[1]); } if (!r0) put(tr[2]); put(tr[3]); put(tr[4]); });
    for (const [p, K] of late) { w.at(p, w.p - p); w.u16(K.length).u16(0).f32(1 / (K[K.length - 1][0] - K[0][0])); for (const k of K) w.fs(k); } });
  w.align(4); w.at(4, w.p); return r;
}
// ---- .mta -> PAT0 (texture swaps), VIS0 (meshes switched on and off), CLR0 (NU_finalColorGain and NU_effColorGain, as konstant colour 2)
function animHead(tag, name, frames, entries, extra) { const r = new Res(), w = r.w; w.str(tag).u32(0).u32(3).u32(0).u32(0); extra && extra(w); r.sref(name, 0); w.u32(0).u16(frames).u16(entries); return r; }
function pat0(sc, name, texs, mta) {
  const L = []; sc.mats.forEach((m, i) => { const x = S.mtaFor(mta, m.src).find(l => l.pat); if (!x || !m.diffuse) return; const K = []; let last = texName(m.diffuse.id), prev = null; for (let f = 0; f < mta.frames; f++) { const id = S.mtaPat(x.pat, f), n = texName(id); if (sc.tex.has(id)) last = n; if (last !== prev) K.push([f, prev = last, sc.tex.has(id) ? id : null]); } L.push({ i, K }); }); if (!L.length) return null;
  const files = [...new Set(L.flatMap(l => l.K.map(k => k[1])))]; for (const l of L) for (const [, n, id] of l.K) if (id !== null && !texs.has(n)) texs.set(n, tex0(n, encTex(sc.tex.get(id))));
  const r = animHead('PAT0', name, mta.frames, L.length, w => w.zero(16)), w = r.w; w.u16(files.length).u16(0).u32(1); w.at(0x10, w.p); const nm = L.map(l => sc.mats[l.i].name), d = r.dict(nm), late = [];
  L.forEach((l, k) => { const at = w.p, one = l.K.length === 1; d.set(k, at); r.sref(nm[k], at); w.u32(one ? 7 : 5); if (one) w.u16(files.indexOf(l.K[0][1])).u16(0); else { late.push([w.p, at, l.K]); w.u32(0); } });
  for (const [p, at, K] of late) { w.at(p, w.p - at); w.u16(K.length).u16(0).f32(1 / K[K.length - 1][0]); for (const [f, n] of K) w.f32(f).u16(files.indexOf(n)).u16(0); }
  const t = w.p; w.at(0x14, t).at(0x18, t + files.length * 4); for (const n of files) r.sref(n, t); w.at(0x1C, w.p).at(0x20, w.p + files.length * 4); w.zero(files.length * 4); w.at(4, w.p); return r;
}
function visBones(sc) { // VIS0 works on bones, so every mesh the .mta switches gets a small bone of its own that only decides whether it is drawn
  sc.vis = []; const bones = sc.bones.slice(), names = new Set(bones.map(b => b.name)), by = new Map(), meshes = sc.meshes.slice();
  sc.mtas.forEach(({ mta }, a) => mta.vis.forEach(v => S.mtaMeshes(v, sc.nud, sc.vbn).forEach(g => { if (!by.has(g)) by.set(g, sc.mtas.map(() => [])); by.get(g)[a].push(v); }))); if (!by.size) return sc;
  for (const [g, vs] of by) { const own = meshes.flatMap((m, i) => m.group === g ? [i] : []); if (!own.length) continue; const p = meshes[own[0]].bone, nm = meshes[own[0]].groupName + '_vis'; let n = nm, k = 2; while (names.has(n)) n = nm + k++; names.add(n);
    sc.vis.push({ name: n, on: sc.mtas.map(({ mta }, a) => vs[a].length ? Array.from({ length: mta.frames }, (_, f) => vs[a].every(v => S.mtaVis(v, f))) : null) }); bones.push({ name: n, parent: p, hash: 0, t: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1], world: sc.bones[p].world, bindInv: M.id() }); own.forEach(i => { meshes[i] = { ...meshes[i], visBone: bones.length - 1 }; }); }
  return { ...sc, bones, meshes };
}
function vis0(sc, name, mta, a) {
  const L = sc.vis.filter(v => v.on[a]).map(v => ({ name: v.name, on: v.on[a] })); if (!L.length) return null; const N = mta.frames, r = animHead('VIS0', name, N, L.length), w = r.w; w.u32(1); w.at(0x10, w.p); const d = r.dict(L.map(v => v.name));
  L.forEach((v, k) => { const at = w.p, c = v.on.every(x => x === v.on[0]); d.set(k, at); r.sref(v.name, at); w.u32(c ? 2 | +v.on[0] : 0); if (!c) for (let i = 0; i < (N + 32) >> 5; i++) { let b = 0; for (let j = 0; j < 32; j++) b = b << 1 | +(v.on[Math.min(N - 1, i * 32 + j)]); w.u32(b >>> 0); } }); w.at(4, w.p); return r;
}
function clr0(sc, name, mta) {
  const L = sc.mats.filter(m => S.mtaFor(mta, m.src).some(x => x.props.some(q => /^NU_(final|eff)ColorGain$/.test(q.name)))); if (!L.length) return null; const N = mta.frames, r = animHead('CLR0', name, N, L.length), w = r.w; w.u32(1); w.at(0x10, w.p); const d = r.dict(L.map(m => m.name)), late = [];
  L.forEach((m, k) => { const at = w.p, v = Array.from({ length: N }, (_, f) => gainAt(mta, m, f).map(x => Math.max(0, Math.min(255, Math.round(x / m.gainScale * 255))))), c = v.every(x => x.every((y, i) => y === v[0][i])); d.set(k, at); r.sref(m.name, at); w.u32(c ? 0xC0000 : 0x40000).u32(0); if (c) w.bytes(v[0]); else { late.push([w.p, v]); w.u32(0); } });
  for (const [p, v] of late) { w.at(p, w.p - p); for (const x of v) w.bytes(x); w.bytes(v[v.length - 1]); } w.at(4, w.p); return r;
}
function normalTex(t, kind) { // normal map as data the TEV can use. 1: IA8 for indirect lookups, 2: RGBA8 that also feeds the bump stages
  let px = S.decodeTex(t), { w, h } = t; const levels = []; for (;;) {
    const bs = kind === 2 ? 64 : 32, BW = (w + 3) >> 2, BH = (h + 3) >> 2, d = new Uint8Array(BW * BH * bs); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) for (let k = 0; k < 16; k++) { const p = (Math.min(h - 1, y * 4 + (k >> 2)) * w + Math.min(w - 1, x * 4 + (k & 3))) * 4, q = (y * BW + x) * bs + k * 2, nx = px[p], ny = px[p + 1]; d[q] = nx; if (kind === 2) { d[q + 1] = 255 - nx; d[q + 32] = 255 - ny; d[q + 33] = ny; } else d[q + 1] = ny; }
    levels.push(d); if (Math.min(w, h) <= 8 || levels.length >= 8) break; const W2 = w >> 1, H2 = h >> 1, o = new Uint8Array(W2 * H2 * 4); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) for (let c = 0; c < 4; c++) o[(y * W2 + x) * 4 + c] = (px[(y * 2 * w + x * 2) * 4 + c] + px[(y * 2 * w + x * 2 + 1) * 4 + c] + px[((y * 2 + 1) * w + x * 2) * 4 + c] + px[((y * 2 + 1) * w + x * 2 + 1) * 4 + c] + 2) >> 2; px = o; w = W2; h = H2; }
  const data = new Uint8Array(levels.reduce((s, d) => s + d.length, 0)); let p = 0; for (const d of levels) { data.set(d, p); p += d.length; } return { fmt: kind === 2 ? WII.RGBA8 : WII.IA8, levels: levels.length, data, w: t.w, h: t.h };
}
function chr0(sc, name, A = sc.anim, rep = null) {
  const o = sc.keys, P = o && (o.reduce || o.pack) ? KY.tidy(sc, A, o) : null; if (!P) A = { ...A, tracks: A.tracks.map(t => t.K ? { ...t, E: t.K } : t) }; if (P) { A = { ...A, tracks: P.tracks }; if (rep) rep.push(P); }
  const r = new Res(), w = r.w; w.str('CHR0').u32(0).u32(4).u32(0).u32(0x28); r.sref(name, 0); w.u32(0).u16(A.total).u16(A.tracks.length).u32(+!!sc.loop).u32(0); const nm = A.tracks.map(t => sc.bones[t.bone].name), d = r.dict(nm);
  A.tracks.forEach((t, i) => { w.align(4); const at = w.p; d.set(i, at); r.sref(nm[i], at); const cp = w.p; w.u32(0); let code = 0x3FE07F & ~2, late = [];
    const tk = (v, fixBit, iso) => { code &= ~iso; if (v.ax) { v.ax.forEach((x, c) => { if (x.c !== undefined) w.f32(x.c); else { code &= ~(1 << (fixBit + c)); late.push([w.p, x, v.fmt]); w.u32(0); } }); return; } for (let c = 0; c < 3; c++) { const a = v.map(x => x[c]), mn = Math.min(...a), mx = Math.max(...a); if (mx - mn < 1e-5) { w.f32(a[0]); } else { code &= ~(1 << (fixBit + c)); late.push([w.p, a]); w.u32(0); } } };
    if (t.S) { code &= ~8; code |= 1 << 22 | (t.S.fmt || 3) << 25; tk(t.S, 13, 1 << 4); } if (t.E || t.T) code &= ~4; if (t.E) { code |= 1 << 23 | (t.E.fmt || 3) << 27; tk(t.E, 16, 1 << 5); } if (t.T) { code |= 1 << 24 | (t.T.fmt || 3) << 30; tk(t.T, 19, 1 << 6); } if (!t.E) code |= 1 << 8; if (!t.T) code |= 1 << 9; /* not animated: keep the bone's own */ w.at(cp, code);
    for (const [p, x, fmt] of late) if (fmt) { w.align(4); w.at(p, w.p - at); const n = x.f.length; w.u16(n).u16(0).f32(1 / (x.f[n - 1] - x.f[0])); if (fmt < 3) w.f32(x.step).f32(x.base); for (let k = 0; k < n; k++) if (fmt === 3) w.f32(x.f[k]).f32(x.v[k]).f32(x.m[k]); else if (fmt === 2) w.u16(x.f[k] << 5).u16(x.q[k]).u16(x.t[k] & 0xFFFF); else w.u32((x.f[k] << 24 | x.q[k] << 12 | x.t[k] & 0xFFF) >>> 0); w.align(4); } // tidied keys
    for (const [p, a, tidied] of late) { if (tidied) continue; w.at(p, w.p - at); const n = a.length, F = A.frames; w.u16(n).u16(0).f32(1 / (F[n - 1] - F[0])); for (let k = 0; k < n; k++) { const x = Math.max(0, k - 1), y = Math.min(n - 1, k + 1); w.f32(F[k]).f32(a[k]).f32((a[y] - a[x]) / (F[y] - F[x])); } } });
  w.align(4); w.at(4, w.p); return r;
}
// SCN0 v4. src: { frames, step, sets:[{name, lights:[{type, rgb:[[r,g,b]..], dir:[[x,y,z]..]}]}], fogs:[{name,rgb,start,end}] }
function scn0Source(light, ls, which, first) { // first: the light set to put at index 0, together with its fog
  const all = [...Array.from({ length: 16 }, (_, i) => i + 1), 0], order = first === undefined ? all : [first, ...all.filter(i => i !== first)], nm = i => i ? 'Stage' + (i - 1) : 'Fighter', sets = [], base = { frames: 1, step: 1 };
  if (which === 'light.bin') { base.frames = light.used; base.step = light.step; base.loop = light.loops; base.total = light.pair ? light.length : 0; }
  for (const i of order) { const L = []; for (let k = 0; k < 4; k++) { const f = []; if (which === 'light.bin') for (let t = 0; t < light.used; t++) f.push(light.sample(t, i, k)); else f.push(ls.sets[i][k]); if (f.every(x => x.on < 0)) continue; const on = f.find(x => x.on >= 0).on; L.push({ type: on, slot: k + 1, rgb: f.map(x => x.on < 0 ? [0, 0, 0] : S.hsv(...x.hsv)), dir: f.map(x => x.dir) }); }
    if (L.length) sets.push({ index: i, name: nm(i), lights: L }); }
  const fogs = ls ? order.filter(i => sets.some(s => s.index === i)).map(i => ({ name: 'Fog_' + nm(i), rgb: S.hsv(...ls.fog[i]), start: 0, end: 10000 })) : [];
  return { ...base, sets, fogs };
}
function scn0(src, name, looped = false) { // looped: the Loop setting of the file. The key times do not depend on it
  const r = new Res(), w = r.w, loop = src.loop !== false, total = Math.min(65534, src.total || (loop ? src.frames * src.step : (src.frames - 1) * src.step + 1)), b8 = v => Math.max(0, Math.min(255, Math.round(v * 255))), same = a => a.every(x => x.every((v, i) => Math.abs(v - a[0][i]) < 1e-6)), lights = [], ambs = [];
  for (const s of src.sets) { s.ln = []; for (const l of s.lights) if (l.type === 1) { const n = `${s.name}_Light${l.slot}`; s.ln.push(n); lights.push({ n, ...l }); } const am = s.lights.filter(l => l.type === 0); s.amb = s.name + '_Amb'; ambs.push({ n: s.amb, rgb: am.length ? am[0].rgb.map((_, f) => [0, 1, 2].map(c => am.reduce((t, l) => t + l.rgb[f][c], 0))) : [[0, 0, 0]] }); }
  const G = [['LightSet(NW4R)', src.sets.map(s => s.name), 76], ['AmbLights(NW4R)', ambs.map(a => a.n), 28], ['Lights(NW4R)', lights.map(l => l.n), 92], ['Fogs(NW4R)', src.fogs.map(f => f.name), 40]].filter(g => g[1].length), late = [];
  w.str('SCN0').u32(0).u32(4).u32(0).u32(0x44); const offs = w.p; w.zero(20); r.sref(name, 0); w.u32(0).u16(total).u16(0).u32(+!!looped).u16(src.sets.length).u16(ambs.length).u16(lights.length).u16(src.fogs.length).u16(0).u16(0);
  const top = r.dict(G.map(g => g[0])), dd = {}; G.forEach((g, i) => { top.set(i, w.p); dd[g[0]] = r.dict(g[1]); });
  const head = (g, i, n, size) => { const at = w.p; dd[g].set(i, at); w.u32(size).u32(-at); r.sref(n, at); w.u32(i).u32(i); return at; }, col = (rgb, bit, fl) => { if (same(rgb)) { w.bytes([...rgb[0].map(b8), 255]); return fl | bit; } late.push([w.p, 'c', rgb]); w.u32(0); return fl; };
  const flt = (v, bit, fl) => { if (Math.max(...v) - Math.min(...v) < 1e-5) { w.f32(v[0]); return fl | bit; } late.push([w.p, 'f', v]); w.u32(0); return fl; };
  w.at(offs, w.p); src.sets.forEach((s, i) => { const at = head('LightSet(NW4R)', i, s.name, 76); r.sref(s.amb, at); w.u16(-1).u8(s.ln.length).u8(0); const t = w.p; for (let k = 0; k < 8; k++) s.ln[k] ? r.sref(s.ln[k], t) : w.u32(0); for (let k = 0; k < 8; k++) w.u16(-1); });
  w.at(offs + 4, w.p); ambs.forEach((a, i) => { head('AmbLights(NW4R)', i, a.n, 28); const p = w.p; w.u32(0); const f = col(a.rgb, 0x80, 0); w.b[p] = f; w.b[p + 3] = 3; });
  if (lights.length) w.at(offs + 8, w.p); lights.forEach((l, i) => { head('Lights(NW4R)', i, l.n, 92); w.u32(0).u32(0); const p = w.p; let f = 0x80 | 0x100 | 0x200 | 0x400 | 0x800 | 0x1000 | 0x2000 | 0x8000; w.u32(0).u32(0); for (let c = 0; c < 3; c++) f = flt(l.dir.map(d => -d[c] * 1000), 8 << c, f); f = col(l.rgb, 0x40, f); if (f & 0x40) f |= 0x4000; w.fs([0, 0, 0]).u32(0).f32(0).f32(0).u32(0).f32(90).u32(0).f32(0); w.v.setUint16(p, f); w.v.setUint16(p + 2, 0x15); });
  if (src.fogs.length) w.at(offs + 12, w.p); src.fogs.forEach((g, i) => { head('Fogs(NW4R)', i, g.name, 40); w.u8(0xE0).zero(3).u32(2).f32(g.start).f32(g.end).bytes([...g.rgb.map(b8), 255]); });
  for (const [p, k, v] of late) { w.align(4); w.at(p, w.p - p); if (k === 'f') { const st = src.step, end = src.total ? src.total - 1 : (v.length - 1) * st, y = v.slice(0, Math.floor(end / st) + 1), x = y.map((_, i) => i * st); if (x[x.length - 1] < end && v.length > y.length) { const i = y.length - 1; x.push(end); y.push(v[i] + (v[i + 1] - v[i]) * (end - i * st) / st); } /* the last key sits on the last frame */
      const n = x.length; w.u16(n).u16(0).f32(1 / (x[n - 1] || 1)); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); w.f32(x[i]).f32(y[i]).f32(n > 1 ? (y[b] - y[a]) / (x[b] - x[a]) : 0); } } else for (let f = 0; f <= total; f++) { const x = Math.min(v.length - 1, f / src.step), a = Math.floor(x), b = Math.min(v.length - 1, a + 1); w.bytes([...[0, 1, 2].map(c => b8(v[a][c] + (v[b][c] - v[a][c]) * (x - a))), 255]); } }
  w.align(4); w.at(4, w.p); return r;
}
function rawFile(f) { // a sub-file saved on its own: data followed by its string table
  const w = new W(), st = new Map(); w.bytes(f.w.done()); w.align(4); [...new Set(f.fix.map(x => x[1]))].sort().forEach(s => { const b = te.encode(s); w.u32(b.length); st.set(s, w.p); w.bytes(b).u8(0).align(4); }); for (const [p, s, b] of f.fix) w.at(p, st.get(s) - b); return w.done();
}
// One .omo as tracks for a scene that may have been posed by another .omo: parts this one leaves alone are held at their own rest value.
function animOf(sc, omo, step) {
  if (sc.fix) omo = fixedOmo(sc, omo);
  const A = sampleAnim({ ...sc, omo }, step); if (!A || !A.tracks.length) return null; const hold = v => A.frames.map(() => v);
  S.poseAt(sc.vbn, omo, 0).forEach((p, i) => { const b = sc.bones[i], t0 = p.t.map(x => x * sc.scale), off = (a, c, e) => a.some((x, k) => Math.abs(x - c[k]) > e); let t = A.tracks.find(x => x.bone === i); const get = () => t || (A.tracks.push(t = { bone: i, T: null, Q: null, S: null, E: null }), t);
    if (!(t && t.T) && off(t0, b.t, 1e-5)) get().T = hold(t0); if (!(t && t.S) && off(p.s, b.s, 1e-6)) get().S = hold(p.s); if (!(t && t.Q) && off(p.q, b.q, 1e-6)) { get().Q = hold(p.q); t.E = hold(S.quatE(p.q).map(x => x * D)); } });
  return A;
}
// Baked: a key for position, rotation and scale on every bone at every key of A, so nothing depends on the rest pose or on curves.
function bakeAnim(sc, A) {
  const hold = v => A.frames.map(() => v), by = new Map(A.tracks.map(t => [t.bone, t]));
  return { ...A, baked: true, tracks: sc.bones.map((b, i) => { const t = by.get(i) || {}; return { bone: i, T: t.T || hold(b.t), Q: t.Q || hold(b.q), S: t.S || hold(b.s), E: t.E || hold(S.quatE(b.q).map(x => x * D)) }; }) };
}
// Every bone gets a track. The ones the animation does not move hold the pose they have in the model
function everyBone(sc, A) { const hold = v => A.frames.map(() => v), by = new Map(A.tracks.map(t => [t.bone, t])); return { ...A, tracks: sc.bones.map((b, i) => by.get(i) || { bone: i, T: hold(b.t), Q: hold(b.q), S: hold(b.s), E: hold(S.quatE(b.q).map(x => x * D)) }) }; }
// Bones whose .vbn rotation is exactly (1, 1, 1) keep those numbers in the MDL0, and in the rest pose so do positions of (1, 1, 1). The CHR0 still moves and turns them as in the game.
// Only bones that no mesh hangs on, itself or further down: a mesh moves with its bone, so in the rest pose the parts of a seagull would drift apart. sc.stored: all of them, see storedBones. A turn of 1 degree hardly shows, so a part that stands alone on the stage (a bell) keeps the rotation, but jointed parts do not
function keepOnes(sc) {
  if (sc.fix) return sc; if (sc.stored && sc.vbn) return storedBones(sc);
  const raw = sc.vbn ? sc.vbn.bones : [], busy = new Set(); for (const m of sc.meshes) for (const b of m.skinned && m.bi ? new Set(m.bi) : [m.bone]) for (let k = b, g = 0; k >= 0 && k !== undefined && g < 999; k = sc.bones[k] ? sc.bones[k].parent : -1, g++) busy.add(k);
  const deep = i => { let n = 0; for (let k = i; k >= 0 && n < 999; k = sc.bones[k].parent) n++; return n; }, joint = i => busy.has(i) && (deep(i) > 3 || sc.bones.some((b, k) => b.parent === i && busy.has(k))); // a wing or a bird's body, not a bell that hangs on the stage by itself
  const one = i => !joint(i) && raw[i] && raw[i].r && raw[i].r.every(x => Math.abs(x - 1) < 1e-6); const at = i => !busy.has(i) && sc.atRest && raw[i] && raw[i].t0 && sc.bones[i].t.every(x => !x); if (!raw.some((_, i) => one(i) || at(i))) return sc;
  const q = S.eulerQ([1 / D, 1 / D, 1 / D]), bones = sc.bones.map((b, i) => one(i) || at(i) ? { ...b, q: one(i) ? q : b.q, t: at(i) ? raw[i].t0.map(x => x * (sc.scale || 1)) : b.t } : b), world = S.worldMats(bones); return { ...sc, bones: bones.map((b, i) => ({ ...b, world: world[i] })) };
}
// Every bone stands where the .vbn stores it, (1, 1, 1) included, and still no mesh moves. Bone i is off by C[i] = (its real rest place)^-1 * (its stored place).
// The vertices on it get the opposite, C[i]^-1, and so does the animation: each local pose L becomes C[parent]^-1 * L * C[i]. Model and CHR0 belong together then.
function storedBones(sc) {
  const raw = sc.vbn.bones, k = sc.scale || 1, one = S.eulerQ([1 / D, 1 / D, 1 / D]), clean = S.poseAt(sc.vbn, null, 0), kept = clean.map((b, i) => ({ ...b, t: S.storedT(raw[i]).slice(), q: raw[i].r && raw[i].r.every(x => Math.abs(x - 1) < 1e-6) ? one : b.q }));
  const A = S.worldMats(clean), B = S.worldMats(kept), C = A.map((w, i) => M.mul(M.inv(w), B[i])), still = C.map(m => m.every((x, j) => Math.abs(x - (j % 5 ? 0 : 1)) < 1e-9)), big = kept.map(b => ({ ...b, t: b.t.map(x => x * k) })), W = S.worldMats(big);
  const meshes = sc.meshes.map(m => { if (m.skinned || !(m.bone >= 0) || still[m.bone] !== false) return m; const X = M.inv(C[m.bone]); for (const j of [12, 13, 14]) X[j] *= k; const turn = (v, n) => { if (!v) return v; const o = v.slice(); for (let i = 0; i + 2 < v.length; i += n) M.dir(X, [v[i], v[i + 1], v[i + 2]]).forEach((x, c) => { o[i + c] = x; }); return o; }, pos = m.pos.slice(); for (let i = 0; i < pos.length; i += 3) M.pt(X, [m.pos[i], m.pos[i + 1], m.pos[i + 2]]).forEach((x, c) => { pos[i + c] = x; });
    const n = a => a ? a.length / m.nv : 3; return { ...m, pos, nrm: turn(m.nrm, 3), tan: turn(m.tan, n(m.tan)), bit: turn(m.bit, n(m.bit)) }; });
  return { ...sc, meshes, bones: sc.bones.map((b, i) => ({ ...b, ...(big[i] ? { t: big[i].t, q: big[i].q, s: big[i].s, world: W[i] } : {}) })), fix: { C, still, clean } };
}
function fixedOmo(sc, omo) { // the animation for storedBones: same frames, but every pose corrected
  const { C, still, clean } = sc.fix, B = sc.vbn.bones, inv = C.map(M.inv), qOf = m => B4.split(m).q, qC = C.map(qOf), qI = inv.map(qOf), by = new Map(omo.nodes.map(n => [n.hash, n])), hit = i => !still[i] || B[i].parent >= 0 && !still[B[i].parent], own = new Set();
  const nodes = B.flatMap((b, i) => { const src = by.get(b.hash); if (!hit(i)) return []; own.add(b.hash); return [{ hash: b.hash, hasT: true, hasR: true, hasS: !!(src && src.hasS), src, i }]; });
  return { ...omo, nodes: [...omo.nodes.filter(n => !own.has(n.hash)), ...nodes], sample: (n, f) => { if (n.i === undefined) return omo.sample(n, f); const i = n.i, p = B[i].parent, v = n.src ? omo.sample(n.src, f) : {}, c = clean[i], t = v.t || c.t, s = v.s || c.s, l = v.q ? Math.hypot(...v.q) || 1 : 1, q = v.q ? v.q.map(x => x / l) : c.q; let m = M.mul(M.trs(t, q, s), C[i]), r = S.qmul(q, qC[i]); if (p >= 0) { m = M.mul(inv[p], m); r = S.qmul(qI[p], r); } return { t: [m[12], m[13], m[14]], q: r, s: s.slice() }; } };
}
function brres(sc, o = {}) {
  sc = visBones(keepOnes(sc));
  const name = o.name || 'model', texs = new Map(), stats = { cmpr: 0, rgb5a3: 0, normal: 0, lossless: 0 }, m = mdl0(Object.assign(sc, { multiply: o.multiply, noMips: o.mips === false, floats: !!o.floats }), name, o.strips);
  for (const mt of sc.mats) for (const l of mt.layers) if (l.shadow) { if (o.shadowTex !== false) texs.set(l.name, tex0(l.name, { fmt: WII.I8, levels: 1, data: SH.shadowPixels(), w: 512, h: 512 })); /* a stand-in picture: the game draws the fighters' shadows into it */ } else if (!texs.has(l.name) && sc.tex.has(l.t.id)) { const t = sc.tex.get(l.t.id), e = l.ind ? normalTex(t, l.ind) : l.env ? t.faces.length < 6 ? encTex(t) /* some reflections are a plain picture */ : (c => encTex(c, c.px))(cubeToSphere(t)) : encTex(t); stats[l.ind ? 'normal' : e.fmt === 14 ? 'cmpr' : 'rgb5a3']++; if (e.lossless) stats.lossless++; texs.set(l.name, tex0(l.name, o.mips === false ? oneLevel(e) : e)); }
  // one or several animations: every .omo is a CHR0, and every .mta its SRT0, PAT0, CLR0 and VIS0
  const keyRep = [], G = { chr: [], clr: [], pat: [], srt: [], vis: [] }, chrs = sc.anims || (sc.anim ? [{ name: o.animName || name, anim: sc.anim }] : []); for (const { name: n, anim } of chrs) G.chr.push([n, chr0(sc, n, anim, keyRep)]);
  sc.mtas.forEach(({ name: n, mta }, a) => { const c = clr0(sc, n, mta), p = pat0(sc, n, texs, mta), q = scrolls(sc.mats, mta), v = vis0(sc, n, mta, a); if (c) G.clr.push([n, c]); if (p) G.pat.push([n, p]); if (q) G.srt.push([n, srt0(sc, q, n)]); if (v) G.vis.push([n, v]); });
  if (!sc.mtas.length) { const q = scrolls(sc.mats, null); if (q) G.srt.push([name, srt0(sc, q, name)]); }
  const groups = [['3DModels(NW4R)', [[name, m]]], ['Textures(NW4R)', [...texs].sort((a, b) => a[0] < b[0] ? -1 : 1)], ['AnmChr(NW4R)', G.chr], ['AnmClr(NW4R)', G.clr], ['AnmTexPat(NW4R)', G.pat], ['AnmTexSrt(NW4R)', G.srt], ['AnmVis(NW4R)', G.vis], ['AnmScn(NW4R)', sc.scns || (sc.scn0 ? [[name, sc.scn0]] : [])]].filter(g => g[1].length || g[0][0] === '3');
  const data = pack(groups), shaders = m.shaders.map(s => ({ name: s.mat.name, code: decompileTEV(data, m.at + s.off, s.mat) })); return { data, shaders, stats, geo: m.geo, grid: m.grid, keys: keyRep };
}
const API = { everyBone, eulerFilter, eulerKeys, chr0, W, png, zip, crc, buildScene, sampleAnim, animOf, bakeAnim, keepOnes, pngFiles, gltf, fbx, dae, smd, smdAnim, brres, scn0, scn0Source, rawFile, decompileTEV, linearKeys, lightAt, texName, useNames, cubeToSphere, encTex, texBrres, strips, stripsBest };
if (typeof module !== 'undefined') module.exports = API; G.S4X = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
