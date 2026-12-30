// Smash 4 stage collision (.lvd) to Brawl collision (.coll), and a reader for .coll.
(function (G) {
'use strict';
// ---- .coll: points (x, y), planes (two points, two neighbours, type, flags, material) and objects (which planes, which bone). Big endian
const FLOOR = 1, CEILING = 2, RIGHT = 4, LEFT = 8, SOLID = 0x10 /* set on every plane of Brawl's own stages */, THROUGH = 0x01, LEDGE_L = 0x20, LEDGE_R = 0x40, NO_JUMP = 0x80;
const MAT = m => m <= 0x1D ? m : m === 30 ? 10 : 0; // the material numbers are the same up to Home-run; the new "Water" is Brawl's water, the others get Basic
// Which way a plane faces decides its type. Brawl's Delfino Plaza has floors up to 52 degrees and walls from 81 degrees on; the border here is 60
const typeOf = n => n[1] >= .5 ? FLOOR : n[1] <= -.5 ? CEILING : n[0] > 0 ? RIGHT : LEFT;
function object(c, o = {}) { // one LVD collision -> { points, planes }
  const s = o.scale || 1, off = o.offset || [0, 0], V = c.verts.map(v => [(v[0] + off[0]) * s, (v[1] + off[1]) * s]), points = [], planes = [], at = [], same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4;
  const pid = i => { if (at[i] === undefined) { const last = i === V.length - 1 && i > 2 && at[0] !== undefined && same(V[i], V[0]); at[i] = last ? at[0] : i && at[i - 1] !== undefined && same(V[i], V[i - 1]) ? at[i - 1] : points.push(V[i]) - 1; } return at[i]; };
  for (let i = 0; i + 1 < V.length; i++) {
    let a = pid(i), b = pid(i + 1); if (a === b) continue; const m = c.mats[i] || { type: 0, flags: 0 }, d = [V[i + 1][0] - V[i][0], V[i + 1][1] - V[i][1]], l = Math.hypot(...d); let n = c.normals[i]; if (!n || !(Math.hypot(...n) > .1)) n = [-d[1] / l, d[0] / l];
    if (-d[1] * n[0] + d[0] * n[1] < 0) [a, b] = [b, a]; // the open side is always on the left when going from the first point to the second
    const w = [points[b][0] - points[a][0], points[b][1] - points[a][1]], type = typeOf([-w[1] / l, w[0] / l]), floor = type === FLOOR;
    planes.push({ a, b, l: -1, r: -1, type: SOLID | type, flags: (floor && c.flags[3] ? THROUGH : 0) | (floor && m.flags & 0x40 ? LEDGE_L : 0) | (floor && m.flags & 0x80 ? LEDGE_R : 0) | (!floor && m.flags & 0x10 ? NO_JUMP : 0), mat: MAT(m.type) });
  }
  planes.forEach((p, i) => { const j = planes.findIndex((q, k) => k !== i && q.a === p.b && q.l < 0); if (j >= 0) { p.r = j; planes[j].l = i; } });
  return { points, planes };
}
function write(objs) { // [{ points, planes, model, bone, index }]
  const np = objs.reduce((n, o) => n + o.points.length, 0), nl = objs.reduce((n, o) => n + o.planes.length, 0); if (!nl) throw Error('There is no collision to convert.'); if (np > 32767 || nl > 32767) throw Error('This is too much for one .coll. Save one file for each collision.');
  const u = new Uint8Array(0x28 + np * 8 + nl * 16 + objs.length * 0x6C), v = new DataView(u.buffer), P = 0x28, L = P + np * 8, O = L + nl * 16; [np, nl, objs.length, 1].forEach((x, i) => v.setInt16(i * 2, x)); [P, L, O].forEach((x, i) => v.setInt32(8 + i * 4, x));
  let p0 = 0, l0 = 0; objs.forEach((o, i) => {
    o.points.forEach((q, k) => { v.setFloat32(P + (p0 + k) * 8, q[0]); v.setFloat32(P + (p0 + k) * 8 + 4, q[1]); });
    o.planes.forEach((q, k) => { const a = L + (l0 + k) * 16, s = x => x < 0 ? -1 : x + l0; [q.a + p0, q.b + p0, s(q.l), s(q.r)].forEach((x, j) => v.setInt16(a + j * 2, x)); v.setInt32(a + 8, -1); v.setUint16(a + 12, q.type); u[a + 14] = q.flags; u[a + 15] = q.mat; });
    const a = O + i * 0x6C, linked = !!o.bone, X = o.points.map(q => q[0]), Y = o.points.map(q => q[1]), name = (t, at) => { for (let k = 0; k < Math.min(31, t.length); k++) u[at + k] = t.charCodeAt(k) & 255; };
    v.setInt16(a, l0); v.setInt16(a + 2, o.planes.length); v.setUint16(a + 16, linked ? 0 : 2); [Math.min(0, ...X), Math.min(0, ...Y), Math.max(0, ...X), Math.max(0, ...Y)].forEach((x, k) => v.setFloat32(a + 20 + k * 4, x)); /* Brawl's boxes always include 0 */
    v.setInt16(a + 36, p0); v.setInt16(a + 38, o.points.length); v.setInt16(a + 42, linked ? o.index || 0 : -1); if (linked) { name(o.model || '', a + 0x2C); name(o.bone, a + 0x4C); } p0 += o.points.length; l0 += o.planes.length;
  }); return u;
}
function read(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), bad = () => { throw Error('This is not a .coll file.'); }; if (u8.length < 0x28 || v.getInt32(8) !== 0x28) bad(); const [np, nl, no] = [0, 2, 4].map(x => v.getInt16(x)), [P, L, O] = [8, 12, 16].map(x => v.getInt32(x)); if (np < 0 || nl < 0 || no < 1 || L !== P + np * 8 || O !== L + nl * 16 || O + no * 0x6C > u8.length) bad();
  const str = a => { let s = ''; for (let i = 0; i < 32 && u8[a + i]; i++) s += String.fromCharCode(u8[a + i]); return s; };
  return Array.from({ length: no }, (_, i) => { const a = O + i * 0x6C, l0 = v.getInt16(a), p0 = v.getInt16(a + 36), rel = (x, z) => x < 0 ? -1 : x - z; return { model: str(a + 0x2C), bone: str(a + 0x4C), index: v.getInt16(a + 42), flags: v.getUint16(a + 16), box: [0, 1, 2, 3].map(k => v.getFloat32(a + 20 + k * 4)),
    points: Array.from({ length: v.getInt16(a + 38) }, (_, k) => [v.getFloat32(P + (p0 + k) * 8), v.getFloat32(P + (p0 + k) * 8 + 4)]), planes: Array.from({ length: v.getInt16(a + 2) }, (_, k) => { const q = L + (l0 + k) * 16; return { a: v.getInt16(q) - p0, b: v.getInt16(q + 2) - p0, l: rel(v.getInt16(q + 4), l0), r: rel(v.getInt16(q + 6), l0), type: v.getUint16(q + 12), flags: u8[q + 14], mat: u8[q + 15] }; }) }; });
}
// Where a collision starts out: at its start position, or at its bone, if it has one
// Brawl keeps the bone's number too: find(model, bone) gives it when the model is open. "_set__a__" is copy a of a model
const plan = (c, find) => ({ on: true, model: c.bone ? c.sub.replace(/__\w__$/, '') : '', bone: c.bone || '', index: 0, ...(c.bone && typeof find === 'function' && find(c.sub.replace(/__\w__$/, ''), c.bone) || {}), offset: c.useStart && !c.bone ? [c.start[0], c.start[1]] : [0, 0] });
// Find the same shape in Brawl collisions and take over the bone, and how far the points are from it
function match(cols, plans, objs) {
  const used = new Set(), low = P => [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1]))]; let n = 0;
  cols.forEach((c, i) => { const A = object(c).points; if (!A.length) return; const a = low(A), k = objs.findIndex((o, k) => { if (used.has(k) || !o.bone || o.points.length !== A.length) return false; const b = low(o.points); return A.every(p => o.points.some(q => Math.hypot(p[0] - a[0] - q[0] + b[0], p[1] - a[1] - q[1] + b[1]) < .05)); }); if (k < 0) return; used.add(k); n++;
    const o = objs[k], b = low(o.points), r = x => Math.abs(x) < .005 ? 0 : +x.toFixed(4); Object.assign(plans[i], { model: o.model, bone: o.bone, index: o.index, offset: [r(b[0] - a[0]), r(b[1] - a[1])] }); }); return n;
}
const convert = (cols, plans, o = {}) => cols.map((c, i) => ({ c, p: plans[i] })).filter(x => x.p.on && x.c.verts.length > 1).map(({ c, p }) => ({ ...object(c, { offset: p.offset, scale: o.scale }), name: c.name, model: p.model, bone: p.bone, index: p.index })).filter(x => x.planes.length);
// ---- spawns, camera, blast zone and item lines to the bones of Brawl's stagePosition. N and E are the same place, except for items, which appear between the two
// The game reads: CamCntrN, CamLimit0/1N, Dead0/1N, Player, Rebirth and PokeTrainer 0-3 N, Lucario0N, Pikmin0N, Iceclimber0N, and Item0N, Item0E, Item1N... until one is missing
function lines(o) { // an item area as straight lines
  const s = o.useStart ? o.start : [0, 0], L = []; for (const c of o.sections) { const v = c.v, P = c.pts.length ? c.pts : c.type === 1 ? [[v[0], v[1]]] : c.type === 2 ? [[v[0] - v[2], v[1]], [v[0] + v[2], v[1]]] : c.type === 3 ? [[v[0], (v[2] + v[3]) / 2], [v[1], (v[2] + v[3]) / 2]] : []; if (P.length === 1) P.push(P[0]); for (let i = 1; i < P.length; i++) L.push([P[i - 1], P[i]].map(p => [p[0] + s[0], p[1] + s[1], 0])); } return L; }
// Project+ keeps the same bones with other habits, taken from a stagePosition of Battlefield's size: players 1 and 2 on the side platforms with 3 and 4 below them, trainers on the main floor in the order of the players
const PLUS = { cam: { left: -160, top: 136, right: 160, bottom: -47.2 }, dead: { left: -224, top: 200, right: 224, bottom: -108.8 } };
function sides(L) { // -> { main, left, right }: the floor of the stage, and the lowest drop-through platform on each side
  const F = floors(L), main = F.find(f => !f.through && !f.bone), S = F.filter(f => f.through && !f.bone && (!main || f.y > main.y + 5 && f.mid > main.x0 - 30 && f.mid < main.x1 + 30)).sort((a, b) => a.y - b.y), left = S.find(f => f.mid < -10), right = S.find(f => f.mid > 10); return { main, left, right: right && left && Math.abs(right.y - left.y) < 15 && Math.max(-left.mid, right.mid) < 90 ? right : undefined }; }
function positions(L, o = {}) { // -> [[name, [x, y, z]], ...] in the order Brawl has them
  const s = o.scale || 1, at = x => { const a = x.useStart ? x.start : [0, 0]; return [x.pos[0] + a[0], x.pos[1] + a[1], x.pos[2] || 0]; }, four = l => [0, 1, 2, 3].map(i => at(l[i % l.length])), cam = o.bounds === 'plus' ? PLUS.cam : L.camera[0], dead = o.bounds === 'plus' ? PLUS.dead : L.blast[0], M = new Map(), SD = o.plus ? sides(L) : null, both = (n, p) => { M.set(n + 'E', p); M.set(n + 'N', p); }, has = [[cam, 'camera range'], [dead, 'blast zone'], [L.spawns.length, 'spawns']].filter(x => !x[0]).map(x => x[1]);
  if (has.length) throw Error(`This .lvd has no ${has.join(' and no ')}.`); const P = four(L.spawns), R = four(L.respawns.length ? L.respawns : L.spawns), side = SD && SD.right && o.sides !== false, special = t => L.points.find(p => p.sub.includes(t)), up = [0, (cam.top + cam.bottom) / 2, 0];
  if (side) [SD.left, SD.right].forEach((f, i) => { P[i] = [f.mid, f.y + .8, 0]; if (SD.main && f.mid > SD.main.x0 && f.mid < SD.main.x1) P[i + 2] = [f.mid, SD.main.y, 0]; });
  M.set('CamCntrN', [0, 0, 0]); M.set('CamLimit0N', [cam.left, cam.top, 0]); M.set('CamLimit1N', [cam.right, cam.bottom, 0]); M.set('Dead0N', [dead.left, dead.top, 0]); M.set('Dead1N', [dead.right, dead.bottom, 0]); both('Iceclimber0', [(cam.left + cam.right) / 2, cam.bottom, 0]); // the Ice Climbers' iceberg rises from the lower edge of the camera
  (o.items ? L.items.filter((_, i) => o.items(i)) : L.items.slice(0, 1)).flatMap(lines).forEach(([a, b], i) => { M.set(`Item${i}E`, b); M.set(`Item${i}N`, a); });
  both('Lucario0', special('KirifudaIke') ? at(special('KirifudaIke')) : up); both('Pikmin0', special('KirifudaPikmin') ? at(special('KirifudaPikmin')) : up); P.forEach((p, i) => both('Player' + i, p));
  const mid = P.reduce((a, b) => Math.abs(b[0]) < Math.abs(a[0]) ? b : a), X = o.trainers === 'floor' ? P.map((p, i) => { const x = i > 1 && Math.abs(p[0] - P[i - 2][0]) < 10 ? p[0] * 3 / 8 : p[0], m = SD && SD.main; return [x, m && x >= m.x0 && x <= m.x1 && P.some(q => Math.abs(q[1] - m.y) < 8) ? m.y : p[1], -20]; }) /* only a floor that players stand on */ : o.trainers !== 'row' ? P.slice().sort((a, b) => a[0] - b[0]).map(p => [p[0], p[1], -23]) : [-35, -10, 10, 35].map(x => [x, mid[1], -35]); X.forEach((p, i) => both('PokeTrainer' + i, p));
  R.forEach((p, i) => both('Rebirth' + i, o.rebirth !== 'lvd' ? [0, R[0][1], 0] : p)); const r = x => { const k = Math.fround(x * s), q = Math.round(k * 1e3) / 1e3; return q || 0; }; // the .lvd has -60.00001 where -60 is meant
  return [...M].map(([n, p]) => [n, p.map(r)]);
}
// ---- the strips a Pokemon Trainer walks on: level floors in the camera's range, solid ones first, then those the players start on, then the widest. Brawl keeps each in a model PokeTrainer00 to 03 with its ends as PokeTrainer0N (left) and 0E (right)
function floors(L, o = {}) { // -> [{ names, x0, x1, y, through, bone }]
  const s = o.scale || 1, F = [];
  for (const c of L.collisions) { if (c.verts.length < 2) continue; const { points: P, planes } = object(c, { offset: c.useStart && !c.bone ? c.start : [0, 0] }); for (const q of planes) { if ((q.type & 15) !== FLOOR) continue; const a = P[q.a], b = P[q.b]; if (Math.abs(b[1] - a[1]) <= .1 * (b[0] - a[0])) F.push({ names: [c.name], x0: a[0], x1: b[0], w: b[0] - a[0], y: (a[1] + b[1]) / 2, through: !!c.flags[3], bone: c.bone || '' }); } }
  F.sort((a, b) => a.x0 - b.x0); const R = []; for (const f of F) { const g = R.find(r => r.through === f.through && r.bone === f.bone && Math.abs(r.x1 - f.x0) < .5 && Math.abs(r.end - f.y) < 1); if (!g) { R.push({ ...f, end: f.y }); continue; } g.y = (g.y * g.w + f.y * f.w) / (g.w + f.w); g.w += f.w; g.x1 = f.x1; g.end = f.y; if (!g.names.includes(f.names[0])) g.names.push(f.names[0]); }
  const cam = L.camera[0]; for (const r of R) { r.n = L.spawns.slice(0, 4).filter(p => p.pos[0] >= r.x0 && p.pos[0] <= r.x1 && Math.abs(p.pos[1] - r.y) < 4).length; if (cam && !r.bone) { if (r.y > cam.top || r.y < cam.bottom) r.x1 = r.x0; r.x0 = Math.max(r.x0, cam.left); r.x1 = Math.min(r.x1, cam.right); r.w = r.x1 - r.x0; } }
  const m = o.margin || 0; return R.sort((a, b) => a.through - b.through || !!a.bone - !!b.bone || b.n - a.n || b.w - a.w).map((r, id) => ({ id, mid: (r.x0 + r.x1) / 2, names: r.names, x0: Math.ceil(r.x0 * s + m - .001) || 0, x1: Math.floor(r.x1 * s - m + .001) || 0, y: Math.round(r.y * s * 100) / 100 || 0, through: r.through, bone: r.bone })).filter(r => r.x1 - r.x0 >= 10 * s); // whole numbers inside the edges, so that he does not stand on the very end
}
const trainer = (f, z = -23) => [['PokeTrainer0E', [f.x1, f.y, z]], ['PokeTrainer0N', [f.x0, f.y, z]]];
const API = { sides, floors, trainer, positions, lines, object, write, read, plan, match, convert };
if (typeof module !== 'undefined') module.exports = API; G.S4L = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
