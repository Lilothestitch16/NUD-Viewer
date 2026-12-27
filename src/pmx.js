// MikuMikuDance export: .pmx model, .vmd motion, and .fx + .fxsub shaders for MikuMikuEffect. Works in the browser and in Node.
(function (G) {
'use strict';
const S = G.S4 || require('./formats.js'), X = G.S4X || require('./export.js'), M = S.M, W = X.W, n6 = x => +(+x).toFixed(6) || 0, hx = id => X.texName(id);
// MMD looks along +Z with X to the right (left-handed), the .nud is right-handed: every Z changes sign and every triangle turns round.
const rotOf = m => { const c = [0, 4, 8].map(i => { const l = Math.hypot(m[i], m[i + 1], m[i + 2]) || 1; return [m[i] / l, m[i + 1] / l, m[i + 2] / l]; }); return c; }; // columns
const mulR = (a, b) => b.map(v => [0, 1, 2].map(k => a[0][k] * v[0] + a[1][k] * v[1] + a[2][k] * v[2])), trR = a => [0, 1, 2].map(i => [0, 1, 2].map(k => a[k][i])), app = (a, v) => [0, 1, 2].map(k => a[0][k] * v[0] + a[1][k] * v[1] + a[2][k] * v[2]);
function quatR(c) { const m = (r, k) => c[k][r], t = m(0, 0) + m(1, 1) + m(2, 2); let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4]; } else { const i = m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2) ? 0 : m(1, 1) > m(2, 2) ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m(i, i) - m(j, j) - m(k, k)) * 2; q = [0, 0, 0, (m(k, j) - m(j, k)) / s]; q[i] = s / 4; q[j] = (m(j, i) + m(i, j)) / s; q[k] = (m(k, i) + m(i, k)) / s; } const l = Math.hypot(...q) || 1; return q.map(v => v / l); }
const clean = s => s.replace(/[^\x20-\x7e]/g, '_');
function boneNames(bones) { // a .vmd only has room for 15 bytes, so the main names are short; the full name is the English one
  const used = new Set(); return bones.map(b => { const n = clean(b.name).replace(/_O_OBJ.*$/, '').replace(/^Z_/, '') || 'bone'; let s = n.slice(0, 15), k = 2; while (used.has(s)) { const t = '_' + k++; s = n.slice(0, 15 - t.length) + t; } used.add(s); return s; });
}
function plan(sc) { // one PMX material for each material, solid ones first and see-through ones in their order
  const by = new Map(); sc.meshes.forEach(m => { if (!by.has(m.mat)) by.set(m.mat, []); by.get(m.mat).push(m); }); return [...by].map(([i, list]) => ({ mat: sc.mats[i], list })).sort((a, b) => a.mat.src.blendOn - b.mat.src.blendOn);
}
function pmx(sc, o = {}) {
  const P = plan(sc), w = new W(true), name = o.name || 'model', text = s => { w.u32(s.length * 2); for (const c of s) w.u16(c.charCodeAt(0)); }, nv = sc.meshes.reduce((s, m) => s + m.nv, 0), nb = sc.bones.length, extra = Math.max(1, ...sc.meshes.map(m => Math.min(3, m.uv.length))), addUV = extra > 1 ? 2 : 1;
  const tex = [], tx = t => { if (!t || !sc.tex.has(t.id) || sc.tex.get(t.id).cube) return -1; const f = 'textures\\' + hx(t.id) + '.png'; let i = tex.indexOf(f); if (i < 0) i = tex.push(f) - 1; return i; }; P.forEach(p => tx(p.mat.diffuse));
  w.str('PMX ').f32(2).u8(8).bytes([0, addUV, 4, 4, 4, 4, 4, 4]); const note = `${name}\n\nExported by NUD Viewer from Super Smash Bros. for Wii U.\nFor the original look, load it with MikuMikuEffect: ${name}.fx belongs to this model.`; text(name); text(name); text(note); text(note);
  w.u32(nv); const base = new Map(); let at = 0;
  for (const { list } of P) for (const m of list) { base.set(m, at); at += m.nv; const K = m.skinned ? sc.bones.map(b => M.mul(b.world, b.bindInv)) : null, B = sc.bones[m.bone] ? sc.bones[m.bone].world : M.id(), c = sc.bake ? m.light : null;
    for (let i = 0; i < m.nv; i++) { const p0 = m.pos.subarray(i * 3, i * 3 + 3), n0 = m.nrm.subarray(i * 3, i * 3 + 3); let p, n, J = []; if (K) { p = [0, 0, 0]; n = [0, 0, 0]; for (let k = 0; k < 4; k++) { const wt = m.bw[i * 4 + k], b = m.bi[i * 4 + k]; if (!wt || !K[b]) continue; J.push([b, wt]); M.pt(K[b], p0).forEach((v, q) => p[q] += v * wt); M.dir(K[b], n0).forEach((v, q) => n[q] += v * wt); } } else { p = M.pt(B, p0); n = M.dir(B, n0); J = [[Math.max(0, m.bone), 1]]; }
      const l = Math.hypot(...n) || 1; w.f32(p[0]).f32(p[1]).f32(-p[2]).f32(n[0] / l).f32(n[1] / l).f32(-n[2] / l).f32(m.uv[0][i * 2]).f32(m.uv[0][i * 2 + 1]); const col = c || m.light; for (let k = 0; k < 4; k++) w.f32(col[i * 4 + k]); if (addUV > 1) { const u = m.uv[1] || m.uv[0], u3 = m.uv[2] || u; w.f32(u[i * 2]).f32(u[i * 2 + 1]).f32(u3[i * 2]).f32(u3[i * 2 + 1]); }
      if (!J.length) J = [[0, 1]]; const s = J.reduce((a, j) => a + j[1], 0) || 1; J.sort((a, b) => b[1] - a[1]); if (J.length === 1) w.u8(0).u32(J[0][0]); else if (J.length === 2) w.u8(1).u32(J[0][0]).u32(J[1][0]).f32(J[0][1] / s); else { w.u8(2); for (let k = 0; k < 4; k++) w.u32(J[k] ? J[k][0] : 0); for (let k = 0; k < 4; k++) w.f32(J[k] ? J[k][1] / s : 0); } w.f32(0); } }
  w.u32(sc.meshes.reduce((s, m) => s + m.idx.length, 0)); for (const { list } of P) for (const m of list) { const b = base.get(m); for (let i = 0; i < m.idx.length; i += 3) w.u32(b + m.idx[i]).u32(b + m.idx[i + 2]).u32(b + m.idx[i + 1]); }
  w.u32(tex.length); tex.forEach(text);
  w.u32(P.length); P.forEach(({ mat, list }) => { const two = mat.src.cull === 0 || mat.src.cull === 1; text(clean(mat.name)); text(clean([...new Set(list.map(m => m.groupName))].join(' ').slice(0, 120))); w.fs([1, 1, 1, 1]).fs([0, 0, 0]).f32(5).fs([.5, .5, .5]).u8((two ? 1 : 0) | (mat.src.blendOn ? 0 : 4 | 8)).fs([0, 0, 0, 1]).f32(0).u32(tx(mat.diffuse)).u32(-1).u8(0).u8(0).u32(-1); text(`Flags ${S.hex(mat.src.flags)}`); w.u32(list.reduce((s, m) => s + m.idx.length, 0)); });
  const nm = boneNames(sc.bones); w.u32(nb); sc.bones.forEach((b, i) => { const p = b.world; text(nm[i]); text(clean(b.name)); w.f32(p[12]).f32(p[13]).f32(-p[14]).u32(b.parent).u32(0).u16(2 | 4 | 8 | 16).fs([0, 0, 0]); });
  w.u32(0); // no morphs
  w.u32(nb > 1 ? 3 : 2); text('Root'); text('Root'); w.u8(1).u32(1).u8(0).u32(0); text('\u8868\u60c5'); text('Exp'); w.u8(1).u32(0); if (nb > 1) { text('Bones'); text('Bones'); w.u8(0).u32(nb - 1); for (let i = 1; i < nb; i++) w.u8(0).u32(i); }
  w.u32(0).u32(0); return w.done();
}
function vmd(sc, A, name) { // the .omo at MMD's 30 frames per second. Bones of a .pmx have no rotation of their own at rest, so every key is the change from the rest pose
  const nb = sc.bones.length, nm = boneNames(sc.bones), by = new Map(A.tracks.map(t => [t.bone, t])), R0 = sc.bones.map(b => trR(rotOf(b.world))), p0 = sc.bones.map(b => b.world.slice(12, 15)), last = A.frames[A.frames.length - 1], use = A.frames.map((f, k) => [f, k]).filter(([f]) => f % 2 === 0 || f === last), keys = sc.bones.map(() => []);
  for (const [f, k] of use) { const L = sc.bones.map((b, i) => { const t = by.get(i); return { parent: b.parent, t: t && t.T ? t.T[k] : b.t, q: t && t.Q ? t.Q[k] : b.q, s: t && t.S ? t.S[k] : b.s }; }), Wd = S.worldMats(L), R = Wd.map((m, i) => mulR(rotOf(m), R0[i]));
    sc.bones.forEach((b, i) => { const par = b.parent, p = Wd[i].slice(12, 15), Rp = par < 0 ? null : trR(R[par]), pp = par < 0 ? [0, 0, 0] : Wd[par].slice(12, 15), r0 = par < 0 ? [0, 0, 0] : p0[par], rel = p.map((v, c) => v - pp[c]), loc = Rp ? app(Rp, rel) : rel, mv = loc.map((v, c) => v - (p0[i][c] - r0[c])), q = quatR(Rp ? mulR(Rp, R[i]) : R[i]), pr = keys[i][keys[i].length - 1]; let e = [-q[0], -q[1], q[2], q[3]]; if (pr && e.reduce((s, v, c) => s + v * pr.q[c], 0) < 0) e = e.map(v => -v); keys[i].push({ f: Math.round(f / 2), t: [mv[0], mv[1], -mv[2]], q: e }); }); }
  const out = []; keys.forEach((K, i) => { const still = K.every(k => k.t.every((v, c) => Math.abs(v - K[0].t[c]) < 1e-4) && Math.abs(k.q.reduce((s, v, c) => s + v * K[0].q[c], 0)) > 1 - 1e-9); if (still && K[0].t.every(v => Math.abs(v) < 1e-4) && Math.abs(K[0].q[3]) > 1 - 1e-9) return; for (const k of still ? [K[0]] : K) out.push([nm[i], k]); }); out.sort((a, b) => a[1].f - b[1].f);
  const w = new W(true), fix = (s, n) => { const a = clean(s).slice(0, n); w.str(a).zero(n - a.length); }, curve = Array.from({ length: 64 }, (_, i) => { const r = i >> 4, c = (i & 15) + r; return c > 15 ? 0 : c < 8 ? 20 : 107; }); // straight lines between keys
  fix('Vocaloid Motion Data 0002', 30); fix(name, 20); w.u32(out.length); for (const [n, k] of out) { fix(n, 15); w.u32(k.f).fs(k.t).fs(k.q).bytes(curve); } w.u32(0).u32(0).u32(0).u32(0); return w.done();
}
function dds(t) { // cube map with its six faces, uncompressed
  const w = new W(true); w.str('DDS ').u32(124).u32(0x100F).u32(t.h).u32(t.w).u32(t.w * 4).u32(0).u32(0).zero(44).u32(32).u32(0x41).u32(0).u32(32).u32(0xFF0000).u32(0xFF00).u32(0xFF).u32(0xFF000000).u32(0x1008).u32(0xFE00).u32(0).u32(0).u32(0); for (let f = 0; f < 6; f++) { const p = S.decodeTex(t, f), b = new Uint8Array(p.length); for (let i = 0; i < p.length; i += 4) { b[i] = p[i + 2]; b[i + 1] = p[i + 1]; b[i + 2] = p[i]; b[i + 3] = p[i + 3]; } w.bytes(b); } return w.done();
}
const F = x => { const s = String(n6(x)); return /[.e]/.test(s) ? s : s + '.0'; }, V = a => `float${a.length}(${a.map(F).join(', ')})`;
function fx(sc, o = {}) { // settings and materials; the shader itself is in the .fxsub
  const P = plan(sc), name = o.name || 'model', L = (o.lights || []).filter(l => l.on >= 0 && !l.off), dir = L.filter(l => l.on === 1), amb = [0, 0, 0]; L.filter(l => l.on === 0).forEach(l => S.hsv(...l.hsv).forEach((v, i) => amb[i] += v)); const any = dir.length + L.length > 0, k = o.exposure || 1, tex = new Map(), rows = [];
  const samp = t => { const id = `T${S.hex(t.id)}_${t.wrapS}${t.wrapT}`; if (!tex.has(id)) { const a = v => v === 1 ? 'WRAP' : v === 2 ? 'MIRROR' : 'CLAMP'; tex.set(id, sc.tex.get(t.id).cube ? `NUD_CUBE(${id}, "textures/${hx(t.id)}.dds")` : `NUD_TEXTURE(${id}, "textures/${hx(t.id)}.png", ${a(t.wrapS)}, ${a(t.wrapT)})`); } return id; }, have = (t, cube) => t && sc.tex.has(t.id) && !!sc.tex.get(t.id).cube === cube && sc.tex.get(t.id).faces.length;
  P.forEach(({ mat: m, list }, i) => { const s = m.src, p = s.params, D = have(m.diffuse, false) ? samp(m.diffuse) : null, two = have(m.blend2, false) && list.every(q => q.uv.length > 1) ? samp(m.blend2) : null, N = have(m.normal, false) ? samp(m.normal) : null, C = have(m.cube, true) ? samp(m.cube) : null, uv = (key, t) => S.matUV(s, p, key, null, t), move = key => { const a = uv(key, 1); return `${V(a)}, ${s.scrolls ? 1 : 0}`; }, np = p.NU_normalParams || [1, 0, 0], fogP = p.NU_fogParams, sc1 = sc.scale || 1;
    const add = s.dst === 2, one = D || two || N || 'TNone'; if (one === 'TNone') tex.set('TNone', 'NUD_TEXTURE(TNone, "textures/white.png", WRAP, WRAP)');
    rows.push(`// ${i}: ${clean(`${m.name}, ${[...new Set(list.map(q => q.groupName))].join(', ')}`).slice(0, 120).replace(/\\+$/, '')}\nNUD_MATERIAL(M${i}, "${i}",\n    ${D || one}, ${D ? 1 : 0},  ${two || one}, ${two ? (m.lay || 0) + 1 : 0},  ${N || one}, ${N ? 1 : 0}, ${F(Math.min(2, np[0]))}, ${F(N ? np[0] * np[2] || 0 : 0)},  ${C || 'TNoCube'}, ${C ? F(m.refl * S.reflStrength(s) / .4) : '0.0'},\n    ${move('NU_colorSamplerUV')},  ${move(S.layerUV(p))},  ${move('NU_normalSamplerAUV')},\n    ${V(S.diffuseColor(s).slice(0, 3))}, ${V(S.matGain(p) || [1, 1, 1, 1])}, ${s.lit && any && !sc.bake ? 1 : 0}, ${s.cut < 0 ? '-1.0' : F(Math.max(.004, s.cut / 255))},\n    ${fogP && o.fog ? V([fogP[0] * sc1, Math.max(fogP[1] - fogP[0], 1) * sc1, fogP[2], fogP[3]]) : 'float4(0.0, 1.0, 0.0, 0.0)'}, ${add ? 1 : 0},\n    ${s.cull === 0 || s.cull === 1 ? 'NONE' : s.cull === 0x404 || s.cull === 3 ? 'CW' : 'CCW'}, ${s.blendOn ? 'TRUE' : 'FALSE'}, ${add ? 'ONE' : 'INVSRCALPHA'}, ${s.zWrite ? 'TRUE' : 'FALSE'})`); });
  const D = dir.length ? dir : [{ dir: [0, -1, 0], hsv: [0, 0, 0] }];
  return `// ${name}.fx: MikuMikuEffect shader settings and materials for ${name}.pmx. Written by NUD Viewer.
// Keep it beside ${name}.pmx, ${name}.fxsub and the textures folder. Change the values below, then reload the effect in MME.

#define USE_MMD_LIGHT  0      // 0: the lights of the Smash stage   1: the light set in MMD
#define USE_FOG        1      // distance fog from light_set_param.bin
#define USE_SHADOW     1      // shadows of other models, when MMD's self shadow is on
#define SHADOW_DARK    0.55   // how much of the light a shadow takes away
#define BRIGHTNESS     ${F(k)}
#define REFLECTION     0.4    // strength of the reflections, measured from the game
#define SCROLL_SPEED   1.0    // moving textures such as water and clouds

// Lights of the stage at the exported frame. Directions are the way the light travels.
#define LIGHT_COUNT ${D.length}
static const float3 StageLightDir[LIGHT_COUNT] = { ${D.map(l => V([l.dir[0], l.dir[1], -l.dir[2]])).join(', ')} };
static const float3 StageLightColor[LIGHT_COUNT] = { ${D.map(l => V(S.hsv(...l.hsv))).join(', ')} };
static const float3 StageAmbient = ${V(amb)};
static const float3 FogColor = ${V(o.fog || [1, 1, 1])};

#include "${name}.fxsub"

// ---- textures
${[...tex.values()].sort().join('\n')}

// ---- materials, in the order of the .pmx
// name, number, diffuse map + used, second map + blend (1 vertex alpha, 2 under, 3 over, 4 multiply), normal map + used + strength + bend, cube map + strength,
// for each UV set: scale xy and move xy + (1: per second, 0: fixed), diffuse colour, colour gain, lit, alpha test, fog, additive, render states
${rows.join('\n\n')}

// MMD's outline and ground shadow are not used by a stage
technique EdgeTec < string MMDPass = "edge"; > { }
technique ShadowTec < string MMDPass = "shadow"; > { }
`;
}
const FXSUB = name => `// ${name}.fxsub: the shader itself, included by ${name}.fx. It draws a Smash 4 stage material the way NUD Viewer does.
// The vertex colour (0 to 2) is in the first additional UV of the .pmx, the second UV set in the second one.

float4x4 WorldViewProj      : WORLDVIEWPROJECTION;
float4x4 World              : WORLD;
float4x4 LightWorldViewProj : WORLDVIEWPROJECTION < string Object = "Light"; >;
float3 CameraPos            : POSITION < string Object = "Camera"; >;
float3 MmdLightDir          : DIRECTION < string Object = "Light"; >;
float3 MmdLightColor        : SPECULAR < string Object = "Light"; >;
float4 MaterialDiffuse      : DIFFUSE < string Object = "Geometry"; >;
float  Time                 : TIME < bool SyncInEditMode = true; >;
bool   parthf; // set by MMD: self shadow mode 2
sampler ShadowBuffer : register(s0);

#define NUD_TEXTURE(NAME, FILE, U, V) \\
    texture2D NAME##_File < string ResourceName = FILE; int Miplevels = 0; >; \\
    sampler2D NAME = sampler_state { Texture = <NAME##_File>; MinFilter = ANISOTROPIC; MagFilter = LINEAR; MipFilter = LINEAR; MaxAnisotropy = 8; AddressU = U; AddressV = V; };
#define NUD_CUBE(NAME, FILE) \\
    textureCUBE NAME##_File < string ResourceName = FILE; string ResourceType = "CUBE"; >; \\
    samplerCUBE NAME = sampler_state { Texture = <NAME##_File>; MinFilter = LINEAR; MagFilter = LINEAR; MipFilter = NONE; AddressU = CLAMP; AddressV = CLAMP; };
samplerCUBE TNoCube = sampler_state { MinFilter = POINT; };

struct NudVertex
{
    float4 Pos    : POSITION;
    float4 Uv     : TEXCOORD0; // xy diffuse, zw second map
    float4 UvN    : TEXCOORD1; // xy normal map, z distance from the camera
    float4 Color  : TEXCOORD2;
    float3 Normal : TEXCOORD3;
    float3 WPos   : TEXCOORD4;
    float4 Shadow : TEXCOORD5;
};

float2 MoveUv(float2 uv, float4 t, uniform int perSecond)
{
    return t.xy * (uv + (perSecond ? t.zw * Time * SCROLL_SPEED : t.zw));
}

NudVertex NudVS(float4 pos : POSITION, float3 normal : NORMAL, float2 uv : TEXCOORD0, float4 color : TEXCOORD1, float4 uv2 : TEXCOORD2,
                uniform float4 uvA, uniform int moveA, uniform float4 uvB, uniform int moveB, uniform float4 uvN, uniform int moveN)
{
    NudVertex o;
    o.Pos    = mul(pos, WorldViewProj);
    o.WPos   = mul(pos, World).xyz;
    o.Normal = mul(normal, (float3x3)World);
    o.Uv     = float4(MoveUv(uv, uvA, moveA), MoveUv(uv2.xy, uvB, moveB));
    o.UvN    = float4(MoveUv(uv, uvN, moveN), o.Pos.w, 0);
    o.Color  = color;
    o.Shadow = mul(pos, LightWorldViewProj);
    return o;
}

// Normal map to world space without stored tangents: the directions in which U and V grow on the surface
float3 BumpNormal(float3 n, float3 p, float2 uv, float3 bump)
{
    float3 px = ddx(p), py = ddy(p);
    float2 ux = ddx(uv), uy = ddy(uv);
    float3 a = cross(py, n), b = cross(n, px);
    float  s = dot(n, cross(px, py)) < 0 ? -1 : 1;
    float3 t = (a * ux.x + b * uy.x) * s, bt = -(a * ux.y + b * uy.y) * s; // the green channel points up, against V
    float  k = 1 / sqrt(max(max(dot(t, t), dot(bt, bt)), 1e-20));
    return normalize(t * k * bump.x + bt * k * bump.y + n * bump.z);
}

float ShadowAt(float4 s) // 1: in the light, 0: in the shadow of another model
{
    s.xyz /= s.w;
    float2 uv = float2(0.5 + s.x * 0.5, 0.5 - s.y * 0.5);
    float  d  = max(s.z - tex2Dlod(ShadowBuffer, float4(uv, 0, 0)).r, 0);
    float  k  = parthf ? 8000 * uv.y : 1500;
    bool inside = uv.x >= 0 && uv.x <= 1 && uv.y >= 0 && uv.y <= 1;
    return inside ? 1 - saturate(d * k - 0.3) : 1;
}

float4 NudPS(NudVertex i, uniform bool selfShadow,
             uniform sampler2D mapA, uniform int hasA, uniform sampler2D mapB, uniform int blendB,
             uniform sampler2D mapN, uniform int hasN, uniform float strengthN, uniform float bendN, uniform samplerCUBE mapC, uniform float strengthC,
             uniform float3 diffuse, uniform float4 gain, uniform int lit, uniform float alphaRef, uniform float4 fog, uniform int additive) : COLOR
{
    float3 bump = float3(0, 0, 1);
    float2 uv = i.Uv.xy;
    if (hasN) { bump = tex2D(mapN, i.UvN.xy).xyz * 2 - 1; uv -= bump.xy * bendN; bump.xy *= strengthN; }

    float4 t = hasA ? tex2D(mapA, uv) : 1;
    float shine = t.a; // the first map's alpha also says how much each spot reflects
    t *= gain;
    if (blendB)
    {
        float4 b = tex2D(mapB, i.Uv.zw);
        if (blendB == 1)      t.rgb = lerp(t.rgb, b.rgb, b.a * saturate(i.Color.a)); // the first map alone decides what is see-through
        else if (blendB == 2) t = float4(lerp(b.rgb, t.rgb, t.a), 1 - (1 - t.a) * (1 - b.a));
        else if (blendB == 3) t.rgb = lerp(t.rgb, b.rgb, b.a);
        else                  t *= b;
    }
    float alpha = blendB == 1 ? t.a : t.a * min(i.Color.a, 1);
    if (alphaRef >= 0) clip(alpha - alphaRef - 0.0001);

    float3 n = normalize(i.Normal), light = 1;
    if (hasN) n = BumpNormal(n, i.WPos, i.UvN.xy, bump);
    float shade = 1;
#if USE_SHADOW
    if (selfShadow) shade = lerp(1 - SHADOW_DARK, 1, ShadowAt(i.Shadow));
#endif
    if (lit)
    {
#if USE_MMD_LIGHT
        light = StageAmbient + MmdLightColor * 1.5 * max(0, -dot(n, MmdLightDir)) * shade;
#else
        light = 0;
        for (int k = 0; k < LIGHT_COUNT; k++) light += StageLightColor[k] * max(0, -dot(n, StageLightDir[k]));
        light = StageAmbient + light * shade;
#endif
    }
    else if (!additive) light = shade;

    float3 c = t.rgb * i.Color.rgb * diffuse * light;
    if (strengthC > 0)
    {
        float3 r = reflect(normalize(i.WPos - CameraPos), n);
        c += texCUBE(mapC, float3(r.xy, -r.z)).rgb * strengthC * shine * REFLECTION;
    }
    c = saturate(c * BRIGHTNESS);
#if USE_FOG
    c = lerp(c, FogColor, saturate(lerp(fog.z, fog.w, saturate((i.UvN.z - fog.x) / fog.y))) * (additive ? 0 : 1));
#endif
    return float4(c, alpha * MaterialDiffuse.a);
}

#define NUD_PASS(NAME, NUMBER, MMDPASS, SELFSHADOW, A, HASA, B, BLENDB, N, HASN, STRN, BENDN, C, STRC, UVA, MOVEA, UVB, MOVEB, UVN, MOVEN, DIFF, GAIN, LIT, REF, FOG, ADD, CULL, BLEND, DEST, ZWRITE) \\
technique NAME < string MMDPass = MMDPASS; string Subset = NUMBER; > { \\
    pass DrawObject { \\
        CullMode = CULL; AlphaBlendEnable = BLEND; AlphaTestEnable = FALSE; SrcBlend = SRCALPHA; DestBlend = DEST; ZWriteEnable = ZWRITE; \\
        VertexShader = compile vs_3_0 NudVS(UVA, MOVEA, UVB, MOVEB, UVN, MOVEN); \\
        PixelShader  = compile ps_3_0 NudPS(SELFSHADOW, A, HASA, B, BLENDB, N, HASN, STRN, BENDN, C, STRC, DIFF, GAIN, LIT, REF, FOG, ADD); \\
    } \\
}
#define NUD_MATERIAL(NAME, NUMBER, A, HASA, B, BLENDB, N, HASN, STRN, BENDN, C, STRC, UVA, MOVEA, UVB, MOVEB, UVN, MOVEN, DIFF, GAIN, LIT, REF, FOG, ADD, CULL, BLEND, DEST, ZWRITE) \\
    NUD_PASS(NAME##_a, NUMBER, "object",    false, A, HASA, B, BLENDB, N, HASN, STRN, BENDN, C, STRC, UVA, MOVEA, UVB, MOVEB, UVN, MOVEN, DIFF, GAIN, LIT, REF, FOG, ADD, CULL, BLEND, DEST, ZWRITE) \\
    NUD_PASS(NAME##_b, NUMBER, "object_ss", true,  A, HASA, B, BLENDB, N, HASN, STRN, BENDN, C, STRC, UVA, MOVEA, UVB, MOVEB, UVN, MOVEN, DIFF, GAIN, LIT, REF, FOG, ADD, CULL, BLEND, DEST, ZWRITE)
`;
async function files(sc, o = {}) { // everything that belongs in the folder
  const name = o.name || 'model', crlf = s => s.replace(/\r?\n/g, '\r\n'), out = [{ name: name + '.pmx', data: pmx(sc, { name }) }, { name: name + '.fx', data: crlf(fx(sc, { ...o, name })) }, { name: name + '.fxsub', data: crlf(FXSUB(name)) }];
  for (const [id, t] of sc.tex) if (t.faces.length) out.push(t.cube ? { name: `textures/${hx(id)}.dds`, data: dds(t) } : { name: `textures/${hx(id)}.png`, data: await X.png(S.decodeTex(t), t.w, t.h) }); if (out[1].data.includes('textures/white.png')) out.push({ name: 'textures/white.png', data: await X.png(new Uint8Array(64).fill(255), 4, 4) });
  for (const a of sc.anims || []) out.push({ name: a.name + '.vmd', data: vmd(sc, a.anim, name) }); return out;
}
const API = { pmx, vmd, fx, fxsub: FXSUB, dds, files, plan, boneNames };
if (typeof module !== 'undefined') module.exports = API; G.S4P = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
