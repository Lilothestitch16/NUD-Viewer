// The skeleton editor's maths: adding, changing and removing bones, hanging meshes on other bones, and reading bones out of a .vbn or a Brawl .mdl0 or .brres.
// A model here is { vbn, omo, nud }. Nothing here draws anything.
(function (G) {
const S = typeof module !== 'undefined' ? require('./formats.js') : G.S4, K = typeof module !== 'undefined' ? require('./mesh.js') : G.S4M, M = S.M, D = Math.PI / 180;
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });
const crc = s => { let c = ~0; for (const b of new TextEncoder().encode(s)) c = CRC[(c ^ b) & 255] ^ c >>> 8; return ~c >>> 0; };
const driven = (md, b) => md.omo ? md.omo.nodes.find(n => n.hash === b.hash) || null : null;
const same = (a, b, e = 1e-5) => a.every((v, i) => Math.abs(v - b[i]) <= e * Math.max(1, Math.abs(v)));
const freeHash = (bones, name) => { const u = new Set(bones.flatMap(b => [b.hash, b.hash0])); let h = crc(name), k = 0; while (u.has(h)) h = crc(name + '#' + ++k); return h; };
const freeName = (bones, name) => { const u = new Set(bones.map(b => b.name)); if (!u.has(name)) return name; const b = name.replace(/\d+$/, ''); let k = 2; while (u.has(b + k)) k++; return b + k; };
const locals = (md, frame) => S.poseAt(md.vbn, md.omo, md.omo ? frame % md.omo.frames : 0);
function split(m) { // matrix -> position, rotation, scale
  const s = [0, 1, 2].map(k => Math.hypot(m[k * 4], m[k * 4 + 1], m[k * 4 + 2])); if (K.det3(m) < 0) s[0] = -s[0]; const r = (c, k) => m[c * 4 + k] / (s[c] || 1), t = r(0, 0) + r(1, 1) + r(2, 2); let q;
  if (t > 0) { const w = Math.sqrt(t + 1) * 2; q = [(r(1, 2) - r(2, 1)) / w, (r(2, 0) - r(0, 2)) / w, (r(0, 1) - r(1, 0)) / w, w / 4]; }
  else if (r(0, 0) > r(1, 1) && r(0, 0) > r(2, 2)) { const w = Math.sqrt(1 + r(0, 0) - r(1, 1) - r(2, 2)) * 2; q = [w / 4, (r(1, 0) + r(0, 1)) / w, (r(2, 0) + r(0, 2)) / w, (r(1, 2) - r(2, 1)) / w]; }
  else if (r(1, 1) > r(2, 2)) { const w = Math.sqrt(1 + r(1, 1) - r(0, 0) - r(2, 2)) * 2; q = [(r(1, 0) + r(0, 1)) / w, w / 4, (r(2, 1) + r(1, 2)) / w, (r(2, 0) - r(0, 2)) / w]; }
  else { const w = Math.sqrt(1 + r(2, 2) - r(0, 0) - r(1, 1)) * 2; q = [(r(2, 0) + r(0, 2)) / w, (r(2, 1) + r(1, 2)) / w, w / 4, (r(0, 1) - r(1, 0)) / w]; }
  const l = Math.hypot(...q) || 1; return { t: [m[12], m[13], m[14]], q: q.map(v => v / l), s }; }
const setQ = (b, q) => { b.q = q; b.r = S.quatE(q); };

// The one place where a skeleton changes. next: the new bones, each { ...bone, up: parent object or null, was: old index or -1 }; heir(i): the new bone that takes over what hung on removed bone i.
// rig: Map(mesh -> new bone). keep: meshes and still child bones stay where they are at this frame. Returns how many bones moved along with the animation instead.
function apply(md, frame, next, { heir = () => next[0], rig = new Map(), keep = true, set = new Set() } = {}) {
  if (!next.length) throw Error('A skeleton needs at least one bone.'); const old = md.vbn, L0 = old ? locals(md, frame) : [], W0 = old ? S.worldMats(L0) : [], order = [], state = new Map();
  const visit = b => { if (state.get(b) === 2) return; if (state.get(b) === 1) throw Error('A bone cannot hang below itself.'); state.set(b, 1); if (b.up) visit(b.up); state.set(b, 2); order.push(b); }; next.forEach(visit); // parents first: the .mdl0 needs that
  const at = new Map(order.map((b, i) => [b, i])), bones = order.map((b, i) => { const { up, was, ...x } = b; return { ...x, index: i, parent: up ? at.get(up) : -1 }; }), vbn = { version: old ? old.version : [1, 2], types: [bones.length, 0, 0, 0], ...(old || {}), bones }; vbn.types = [bones.length, 0, 0, 0];
  let along = 0; const m2 = { vbn, omo: md.omo }, L1 = locals(m2, frame), W1 = [];
  order.forEach((b, i) => { const p = bones[i].parent, up = p < 0 ? M.id() : W1[p]; let w = M.mul(up, M.trs(L1[i].t, L1[i].q, L1[i].s)); if (keep && b.was >= 0 && !set.has(b) && !same(w, W0[b.was], 1e-4)) { if (driven(m2, bones[i])) along++; else { if (Math.abs(K.det3(up)) < 1e-9) throw Error(`${bones[p].name} is scaled to nothing at this frame. Go to another frame first.`); const x = split(M.mul(M.inv(up), W0[b.was])); bones[i].t = x.t; bones[i].s = x.s; setQ(bones[i], x.q); w = M.mul(up, M.trs(x.t, x.q, x.s)); } } W1[i] = w; });
  const to = W0.map((_, i) => { const b = order.find(x => x.was === i); return b ? at.get(b) : at.get(heir(i)) ?? 0; }), gone = W0.map((_, i) => !order.some(x => x.was === i)), flat = i => { if (Math.abs(K.det3(W1[i])) < 1e-9) throw Error(`${bones[i].name} is scaled to nothing at this frame. Go to another frame first.`); };
  const inv1 = bones.map((_, i) => { const o = order[i].was; if (o < 0 || !old.inv[o]) return M.inv(W1[i]); if (!keep) return old.inv[o]; if (same(W1[i], W0[o], 1e-6) || Math.abs(K.det3(W1[i])) < 1e-9) return old.inv[o]; return M.mul(M.inv(W1[i]), M.mul(W0[o], old.inv[o])); });
  for (const m of md.nud.meshes) { const o = m.bone >= 0 && m.bone < W0.length ? m.bone : -1, home = rig.has(m) ? at.get(rig.get(m)) : o >= 0 ? to[o] : -1, n = home === undefined ? -1 : !old && home < 0 ? at.get(heir(-1)) ?? 0 : home;
    for (const p of m.polys) { if (p.skinned && p.bi && old) { const lost = p.bi.some((b, k) => p.bw[k] > 0 && gone[b]); if (lost && keep) { const B0 = W0.map((w, i) => M.mul(w, old.inv[i])), B1 = W1.map((w, i) => M.mul(w, inv1[i])), mix = (B, i, f) => { const r = new Array(16).fill(0); let s = 0; for (let c = 0; c < 4; c++) { const w = p.bw[i * 4 + c]; if (!w) continue; s += w; const X = B[f(p.bi[i * 4 + c])]; for (let q = 0; q < 16; q++) r[q] += X[q] * w; } return s ? r : M.id(); }; Object.assign(p, K.transform(p, i => M.mul(M.inv(mix(B1, i, b => to[b])), mix(B0, i, b => b)))); }
        p.bi = Uint16Array.from(p.bi, b => to[b] ?? 0); }
      if (p.skinned && rig.has(m) && n >= 0) { const T = W1.map((w, i) => M.mul(w, inv1[i])), I = (flat(n), M.inv(W1[n])); Object.assign(p, K.transform(p, i => { const r = new Array(16).fill(0); let s = 0; for (let c = 0; c < 4; c++) { const w = p.bw[i * 4 + c]; if (!w) continue; s += w; const X = T[p.bi[i * 4 + c]]; for (let q = 0; q < 16; q++) r[q] += X[q] * w; } return M.mul(I, s ? r : M.id()); })); p.skinned = false; p.vertSize &= 15; hang(p, n); }
      else if (!p.skinned && n >= 0) { const w0 = o >= 0 ? W0[o] : M.id(); if (keep && !same(W1[n], w0, 1e-6)) { flat(n); const A = M.mul(M.inv(W1[n]), w0); Object.assign(p, K.transform(p, () => A)); if (K.det3(A) < 0) turn(p); } hang(p, n); } }
    if (n >= 0) { m.bone = n; if (m.polys.every(p => !p.skinned)) m.boneFlag = 8; else if (m.polys.some(p => p.skinned)) m.bone = o < 0 ? m.bone : n; } K.sphere(m); }
  vbn.inv = inv1; vbn.rest = inv1.map((m, i) => Math.abs(K.det3(m)) < 1e-12 ? W1[i] : M.inv(m)); md.vbn = vbn; return { along, at: b => at.get(b), to, old: W0.length };
}
const turn = p => { p.idx = p.idx.slice(); for (let i = 0; i < p.idx.length; i += 3) [p.idx[i + 1], p.idx[i + 2]] = [p.idx[i + 2], p.idx[i + 1]]; };
function hang(p, b) { p.bi = new Uint16Array(p.nv * 4); p.bw = new Float32Array(p.nv * 4); for (let i = 0; i < p.nv; i++) { p.bi[i * 4] = b; p.bw[i * 4] = 1; } }
function list(md) { const l = md.vbn ? md.vbn.bones.map((b, i) => ({ ...b, was: i })) : []; if (md.vbn) md.vbn.bones.forEach((b, i) => { l[i].up = b.parent >= 0 ? l[b.parent] : null; }); return l; }
const blank = (l, name, up) => { const n = freeName(l, name); return { name: n, type: 0, hash: freeHash(l, n), t: [0, 0, 0], r: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1], up, was: -1 }; };
function free(md, frame, b) { // from now on this bone keeps its own numbers instead of the animation's
  if (!driven(md, b)) return; const all = locals(md, frame), p = all[b.was]; b.t = p.t.slice(); delete b.t0; b.s = md.vbn.sum && all.some(x => x.s.some(v => Math.abs(v - 1) > 1e-6)) ? S.totalSizes(all)[b.was] : p.s.slice(); setQ(b, p.q.slice()); b.hash0 = b.hash; b.hash = freeHash(list(md), b.name + '*'); }

function add(md, frame, parent, name) { const l = list(md), b = blank(l, name || 'NewBone', parent >= 0 ? l[parent] : null); l.push(b); const r = apply(md, frame, l); return r.at(b); }
function remove(md, frame, i) { const l = list(md), b = l[i], kids = l.filter(x => x.up === b); if (l.length < 2) throw Error('This is the only bone. A skeleton needs at least one.'); kids.forEach(k => { k.up = b.up; }); const rest = l.filter(x => x !== b), h = b.up || kids[0] || rest[0]; const r = apply(md, frame, rest, { heir: () => h }); return { i: r.at(h), along: r.along }; }
// v: { name, parent, t, e (degrees), s, follow }. Only what is given changes
function edit(md, frame, i, v, keep = true) { const l = list(md), b = l[i], o = { keep, set: new Set() };
  if (v.name !== undefined) { const n = String(v.name).trim(); if (!n) throw Error('A bone needs a name.'); if (new TextEncoder().encode(n).length > 63) throw Error('A bone name can hold 63 letters.'); if (l.some(x => x !== b && x.name === n)) throw Error(`There is already a bone called ${n}.`); b.name = n; }
  if (v.parent !== undefined) b.up = v.parent >= 0 ? l[v.parent] : null;
  if (v.t || v.e || v.s) { for (const x of [v.t, v.e, v.s]) if (x && !x.every(Number.isFinite)) throw Error('Type a number.'); if (v.s && v.s.some(x => !x)) throw Error('A scale of 0 would flatten everything on this bone.'); free(md, frame, b); if (v.t) { b.t = v.t.slice(); delete b.t0; } if (v.s) b.s = v.s.slice(); if (v.e) { b.r = v.e.map(x => x * D); b.q = S.eulerQ(b.r); } o.set.add(b); }
  if (v.follow && b.hash0 !== undefined) { b.hash = b.hash0; delete b.hash0; o.set.add(b); }
  const r = apply(md, frame, l, o); return { i: r.at(b), along: r.along }; }
function rig(md, frame, meshes, i) { const l = list(md); return apply(md, frame, l, { rig: new Map(meshes.map(m => [m, l[i]])) }); }

// ---------- bones from a Brawl model ----------
function readMDL0(u8) { // every MDL0 in a .mdl0 or .brres: [{ name, bones: [{ name, parent, t, e (degrees), s }] }]
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = [], str = p => { if (p < 4 || p >= u8.length) return ''; const n = v.getUint32(p - 4); if (n > 255 || p + n > u8.length) return ''; let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p + i]); return s; };
  if (u8[0] === 0x10 || u8[0] === 0x11 || (u8[0] === 0x59 && u8[1] === 0x61)) throw Error('This file is compressed. Open it in BrawlBox and export the model as .mdl0 first.');
  for (let o = 0; o + 0x40 < u8.length; o += 4) { if (v.getUint32(o) !== 0x4D444C30) continue; const ver = v.getUint32(o + 8), size = v.getUint32(o + 4); if (ver < 8 || ver > 11 || size < 0x40) continue; const g = v.getUint32(o + 0x14); if (!g || o + g + 8 > u8.length) continue;
    try { const d = o + g, n = v.getUint32(d + 4), off = [], bones = []; if (!n || n > 4096) continue; for (let i = 1; i <= n; i++) off.push(d + v.getUint32(d + 8 + i * 16 + 12)); off.forEach(p => { const f = q => [0, 4, 8].map(k => v.getFloat32(p + q + k)), up = v.getInt32(p + 0x5C); bones.push({ name: str(p + v.getInt32(p + 8)) || 'bone' + bones.length, parent: up ? off.indexOf(p + up) : -1, s: f(0x20), e: f(0x2C), t: f(0x38) }); });
      const nm = [0x3C + 0x0C, ver >= 10 ? 0x3C + 4 : 0x3C, ver === 11 ? 0x44 : 0x3C]; let name = ''; for (const q of [ver === 8 || ver === 9 ? 0x3C : ver === 10 ? 0x40 : 0x44, ...nm]) { name = str(o + v.getInt32(o + q)); if (name) break; } if (bones.every(b => [...b.t, ...b.e, ...b.s].every(Number.isFinite))) out.push({ name: name || 'model', bones }); } catch (e) { if (!(e instanceof RangeError)) throw e; } }
  if (!out.length) throw Error('No Brawl model with bones was found in this file.'); return out; }
// The skeletons in a file: a Smash 4 .vbn, or every model of a Brawl .mdl0 or .brres. A .vbn also keeps its bones' hashes, which is how a .omo finds them
function read(u8, file = '') { const tag = String.fromCharCode(...u8.subarray(0, 4)); if (tag !== 'VBN ' && tag !== ' NBV') { if (/\.vbn$/i.test(file)) throw Error('This is not a .vbn skeleton.'); return readMDL0(u8); }
  const vbn = S.parseVBN(u8); if (!vbn.bones.length) throw Error('This .vbn has no bones.'); return [{ name: file.replace(/\.vbn$/i, '') || 'model', vbn, bones: vbn.bones.map(b => ({ name: b.name, parent: b.parent, type: b.type, hash: b.hash, t0: b.t0, t: b.t.slice(), r: b.r.slice(), q: b.q.slice(), e: S.quatE(b.q).map(x => x / D), s: b.s.slice() })) }]; }
// Is this .vbn the model's own? Then the bone numbers in the meshes already fit it
const fits = (md, vbn) => { const n = vbn.bones.length, top = md.nud.meshes.reduce((a, m) => Math.max(a, m.bone, ...m.polys.map(p => p.skinned && p.bi ? p.bi.reduce((x, y, i) => p.bw[i] > 0 && y > x ? y : x, 0) : 0)), 0); return top < n && (!md.vbn || md.vbn.bones.length === n && md.vbn.bones.every((b, i) => core(b.name) === core(vbn.bones[i].name))); };
function adopt(md, vbn) { const n = vbn.bones.length, lost = md.nud.meshes.filter(m => m.bone >= n).length; md.vbn = { ...vbn, bones: vbn.bones.map(b => ({ ...b, t: b.t.slice(), r: b.r.slice(), q: b.q.slice(), s: b.s.slice() })) }; return { i: 0, lost }; }
const core = n => { let x = n.replace(/_O_(OBJ|HIR).*$/, '').replace(/^Z_/, ''); const y = x.replace(/^[^_]+_/, ''); return (y || x).toLowerCase(); }; // StgDolpic_transChikei and Z_XDolpic_transChikei_O_OBJ_O_HIR are the same bone
// mode 'replace': these bones instead of the model's. Bones of the same name keep the animation. 'add': below the bone `under`, without the ones that are there already. named: meshes go to the bone with their own name
function bring(md, frame, src, { mode = 'replace', under = -1, named = true, anim = true } = {}) {
  const l = list(md), cnt = a => { const m = new Map(); for (const b of a) m.set(core(b.name), (m.get(core(b.name)) || 0) + 1); return m; }, c1 = cnt(l), c2 = cnt(src), key = n => c1.get(core(n)) > 1 || c2.get(core(n)) > 1 ? n.toLowerCase() : core(n) /* L_arm and R_arm both end in arm: then the full name counts */, by = new Map(l.map(b => [key(b.name), b])), made = [], stat = { matched: 0, added: 0, rigged: 0 }, pick = []; const base = mode === 'add' && under >= 0 ? l[under] : null, all = mode === 'add' ? l.slice() : [];
  src.forEach(b => { const hit = by.get(key(b.name)); if (mode === 'add' && hit) { pick.push(hit); stat.matched++; return; } const n = { ...blank(all, b.name, null), t: b.t.slice(), r: b.e.map(x => x * D), s: b.s.slice() }; n.q = S.eulerQ(n.r); if (b.hash !== undefined) { n.r = b.r.slice(); n.q = b.q.slice(); n.type = b.type; if (b.t0) n.t0 = b.t0; if (!all.some(x => x.hash === b.hash)) n.hash = b.hash; } if (mode !== 'add' && hit) { stat.matched++; if (anim && driven(md, hit)) n.hash = hit.hash; made.push([hit, n]); } else stat.added++; all.push(n); pick.push(n); });
  src.forEach((b, i) => { if (mode === 'add' && l.includes(pick[i])) return; pick[i].up = b.parent >= 0 ? pick[b.parent] : base; });
  const took = new Map(made), names = new Map(pick.map(b => [core(b.name), b])), rigs = new Map(); if (named) for (const m of md.nud.meshes) { const t = names.get(core(m.name.replace(/_(copy|part|merged)\d*$/, ''))); if (t && !m.polys.every(p => p.skinned)) { rigs.set(m, t); stat.rigged++; } }
  const heir = i => { let b = l[i]; while (b && !took.has(b)) b = b.up; return b ? took.get(b) : all.find(x => !x.up); }; const r = apply(md, frame, all, { heir, rig: rigs }); return { ...stat, i: r.at(pick[0]), along: r.along }; }
function writeVBN(vbn) { // the way Smash 4 stores it
  const n = vbn.bones.length, u = new Uint8Array(28 + n * 112), v = new DataView(u.buffer), te = new TextEncoder(); u.set(te.encode('VBN ')); v.setUint16(4, vbn.version[0]); v.setUint16(6, vbn.version[1]); v.setUint32(8, n); v.setUint32(12, n);
  vbn.bones.forEach((b, i) => { const p = 28 + i * 76, q = 28 + n * 76 + i * 36; u.set(te.encode(b.name).subarray(0, 63), p); v.setUint32(p + 64, b.type || 0); v.setUint32(p + 68, b.parent < 0 ? 0x0FFFFFFF : b.parent); v.setUint32(p + 72, b.hash >>> 0); [...S.storedT(b), ...(b.r || S.quatE(b.q)), ...b.s].forEach((x, k) => v.setFloat32(q + k * 4, x)); }); return u; }
const API = { read, fits, adopt, add, remove, edit, rig, bring, readMDL0, writeVBN, driven, core, split, crc };
if (typeof module !== 'undefined') module.exports = API; G.S4B = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
