# NUD Viewer

Views Super Smash Bros. for Wii U stage and character models and exports them to other formats.

- Opens: `.nud`, `.nut`, `.vbn`, `.xmb`, `.omo`, `.mta`, `.lvd`, `light.bin`, `light_set_param.bin` and other param `.bin` files, `light2.bin`. Checked with all 15 Brawl stages of Smash 4 and their Omega forms
- Exports: `.brres` (MDL0 version 9, TEX0, CHR0, SRT0, SCN0), `.fbx`, `.dae`, `.gltf`, `.glb`, `.smd`, `.pmx` with `.fx` and `.fxsub`
- Converts `light.bin` and `light_set_param.bin` to `.scn0` (Lights tab)

## Use

Run `NUD-Viewer.exe` (64-bit Windows 10 or 11). It unpacks itself first, which takes a few seconds.
`NUD-Viewer-folder.zip` is the same app without the unpacking step: extract it and run `NUD Viewer.exe`.
Startup errors are logged in `%APPDATA%\NUD Viewer\log.txt`. The log also says how long the start took and which graphics driver is in use. If the viewer is not ready after a minute, it asks whether to keep waiting, use software drawing or close; it never closes by itself.

Drag files or folders onto the window, use the File menu, or pass files on the command line.

- **Add a model** (Meshes tab) puts another model into the open scene. Pick its files together.
- **Import objects...** (Meshes tab, File menu or Ctrl+I) brings objects from another `.nud`, `.mdl0` or `.brres` into the open model. See Import objects below.
- **Clear all models** (Meshes tab or File menu) closes everything that is open. Files on disk are not touched.
- **Open folder** loads every model in a folder and shows the first one.
- **Open stage** takes a stage folder (the one holding `model`, `animation`, `param` and `render`), shows all of its models together and matches each `.omo` to its model by bone.

Give it a single `.nud` on the command line and it also loads `model.nut`, `model.vbn` and `model.xmb` from the same folder.
Each export goes into its own new folder, so nothing is overwritten.

## Material properties in .brres

| Property | On the Wii |
|---|---|
| `NU_diffuseColor` | konstant `K1`, multiplied into the vertex light. Values over 1 are divided out and restored by the stage scale |
| `NU_finalColorGain` | konstant `K2`, in its own TEV stage |
| `NU_normalParams` | `x` is konstant `K3`, the bump strength on lit materials. `x * z` is indirect matrix 0, how far the normal map bends the diffuse texture |
| `NU_colorSamplerUV` | texture matrix of the diffuse map; scrolling goes into an SRT0 |
| `NU_normalSamplerAUV` | texture matrix of the normal map; scrolling goes into the same SRT0 |
| Normal map | `tex_..._ind` (IA8) when it only bends textures, `tex_..._nrm` (RGBA8) when it also lights the surface |

On lit materials a second vertex colour (`..._col2`) stores how the light changes across the surface, and the TEV combines it with the normal map. Light Channel 1 passes that colour through on these materials. No extra texture is added.
The SRT0 length is chosen so that every scroll loops without a jump, which can round a speed very slightly.

## The sea in .brres

Brawl draws models whose name starts with `gr2_` after the rest of the stage. In Delfino Plaza that is the sea (`gr2_StgDolpic_Suimen`), and its water is added on top of what is there. Shadows that lie on the water in another model, like the platforms' shadows in the seagull model `KamomeA`, are drawn before it and look fainter.
By default these shadows stay in their own model, which keeps its normal name. Their colour is nearly the colour of the deep water, so **Export > Shadows on the sea: stronger** (on by default) makes them half as bright (Constant Color 1 of their material is 128) and twice as opaque (alpha scale 2 in the shader stage that reads the texture). The hue, the vertex colours and the vertex alpha stay as they are.

**Shadows on the sea: in the sea model** (off by default) exports them with the sea instead, right after the water. Open the whole stage for this: both models have to be open. Turn the other option off then, or they get very dark.

In Brawl's Delfino Plaza the land is drawn at 0.9 of its size and the sea at 0.81 (`st_dolpic` scales it twice). Scale the sea's bone by 1.111 in its CHR0, so that the foam and shadows on it fit the coast. The exporter does not do this by itself, because it only holds for this stage.

**Export > Foam on the shore** raises the opacity of the foam strips in the sea model (`A2011901` in Delfino Plaza). The default, ×1, keeps the original vertex alpha, and that is enough for the foam to show in Brawl.

Brawl does not run the last shader stage of a material in a `gr2_` model. It keeps that stage for fading the stage to one colour, and every `gr2_` material in Brawl's own Delfino Plaza ends with it: `mix(prev, C2, A2)`. Every exported material with more than one stage ends with the same stage, so nothing the material needs gets skipped. In versions before 1.32.0 it was missing: the shore foam, which has two stages, was not drawn at all. You do not have to add the stage by hand in BrawlBox any more. If you delete the last stage of an exported shader, do so only in models whose name does not start with `gr2_`.

**Background** (above the 3D view) changes the colour behind the model. **Reset background** goes back to the stage's own sky colour. The viewer remembers the choice.

## Triangle strips in .brres

**Export > Use tristrips** turns strips on or off. The triangles and the way they face are the same either way.

**Export > Force float data** is on by default: vertices, normals and UVs are all written as Float. Off, normals are 16-bit as in Brawl (vertices and UVs stay Float), but BrawlBox v0.77 damages 16-bit normals after a few saves.

The vertex data is written so that BrawlBox can edit it: every position, normal and UV is listed once per object (v0.77 cuts the UV indices off otherwise), and no number has the byte pattern that 32-bit BrawlBox changes just by reading it (this moved about 1 vertex coordinate in 512 by up to 2 units). To move a mesh to another bone, use the Bones tab here, or the object's Single Bind in BrawlBox. The weight editor of BrawlBox v0.77 moves meshes when the new bone is not at the origin.

**Export > Export mipmaps** is on by default. Off, every TEX0 has one level, only the full-size picture, and the materials use the `Linear` MinFilter instead of `Linear_Mipmap_Linear`. The textures take about a quarter less room, but shimmer when they are far away.

- On, **Best (smallest)**: tries several strip layouts per polygon group and keeps the smallest.
- On, **Basic**: one quick pass, as in versions up to 1.4.
- Off: every triangle is written separately, in its original order. That can help see-through surfaces that overlap themselves.

## Light channels in .brres

Every material uses the layout of Brawl's own stages. Channel 0 takes its colour from the vertices and has clamped diffuse and spotlight attenuation. Its colour is `Enabled` on lit materials only. Channel 1 is off.
`LightSetIndex` is 0 on every lit material and `FogIndex` is 0 on every material with `NU_fogColor`. Other materials have -1.
The light set and fog that model.xmb picks for the model are written first in the exported SCN0, so index 0 is the right one.

- **Vertex colours: Lit by SCN0** (default) keeps the original vertex colours and leaves lighting to the SCN0. Turn off **Include SCN0 lighting** to use the one already in the stage.
- **With lighting baked in** stores the light in the vertex colours. `LightSetIndex` is -1 and channel 0 is not enabled there, because the model would be lit twice.

## Vertex colours and model box in .brres

Every object has its own colour node (`<object>_col`), which lists each different colour of that object once.
`BoxMin` and `BoxMax` of the model are (0, 0, 0). Bones keep their own boxes.

## Shader multiplier in .brres

**Export > Multiply shaders** (×1, ×2 or ×4) brightens every exported material. ×2 and ×4 add a last TEV stage that uses the Wii's own colour scale. Transparency is not changed.
To change one shader later, edit the colour scale of its last stage in BrawlCrate. Materials that share the shader change with it.

## Bones

Tick **Bones** above the 3D view and click a joint to select it. Bones often share one place; click again to move on to the next. The **Bones** tab lists the whole skeleton.
A selected bone shows its axes (X red, Y green, Z blue), the position, rotation (in radians) and scale stored in the .vbn, its pose at the current frame (rotation in degrees), and the polygons that follow it. F goes to it, Esc deselects.

## UV editor

Tick **UV editor** above the 3D view (or press Ctrl+U) and click a surface. The pane shows that polygon's UVs over its texture, and the model updates while you drag.

- **Select (B)**: click a point or drag a box. Shift adds, Ctrl removes, double-click takes a whole connected piece. A selects everything, L grows to whole pieces, Esc clears.
- **Move (G)**, **Rotate (R)**, **Scale (S)**: drag. Ctrl snaps to pixels, 15 degrees or tenths. Shift keeps one direction when moving and stretches each direction separately when scaling. Arrow keys nudge by one pixel, ten with Shift.
- Wheel zooms, right-drag or Space-drag pans, F fits the view. Ctrl+Z and Ctrl+Y undo and redo.
- **Keep corners joined** moves points together when they share a corner of the model and the same UV.
- **Save .nud** writes a copy of the original file with only the UV values changed. Smash 4 stores most UVs as half floats, so they are rounded very slightly.
- **Save layout PNG** saves the lines of one polygon to paint over. UVs outside the texture are folded back onto it.

Edits also go into every export format. Tangents are not recalculated, so normal-mapped surfaces can light oddly after flipping or turning their UVs.

## Vertex colours and alpha

Under **Edit mesh > Vertex colour**, for the selected objects, faces or points.

- **Change**: colour, alpha or both. **Replace** puts the value there, **Tint** multiplies what is there. **Strength** mixes it with the old value.
- Values are the ones stored in the file. For colour, 127 is normal brightness and 255 is twice as bright. For alpha, 0 is clear and 127 or more is solid.
- **Brush** paints on the selected objects by dragging, and only on the selected faces or points when there are any. Drag beside the object to turn the view.
- **Sharp edge around the faces** doubles the points at the border, so that Apply stops there instead of fading into the next faces.
- Alpha only shows on a material that blends. **Turn on transparency** sets the material of the selected objects to alpha blending (source 1, destination 1).
- **See colours** and **See alpha** show them alone. Undo works, and the colours go into Save .nud and the exports.

## Merge, rename and duplicate objects

- **Merge objects...** (Meshes tab): tick the objects, then press Merge. **Main object** gives the bone, the settings and the place in the drawing order. **Polygons** chooses whether they all stay as they are (each keeps its material), are joined where the material is the same, or become one with the first material. Nothing moves in the frame that is shown.
- **Rename**: open an object in the list and press Rename, or use Name under Edit mesh. Names are plain letters, digits and signs; spaces become `_`. Polygons have no names of their own in a `.nud`: they use the object's name with a number in the exports.
- A `.mta` can show and hide an object by name. After renaming one of those, exports from here still have the animation, but the game looks for the old name.
- **Duplicate**: open an object in the list and press Duplicate. The copy has all its polygons and materials, is called `..._copy`, and sits in the same place, selected and ready to move. To copy only some polygons or faces, select them under Edit mesh and press Duplicate there.
- All three can be undone.

## Reassign materials

Open an object in the Meshes tab. Every polygon has a menu with all materials of its model: choose one to put it on that polygon. **Give all of them one material...** does the whole object at once. The last entry, **From another model or a file...**, opens the form below.

## Replace a material

Click an object, open the Material tab and press **Replace material...**. Pick one of the pictures, choose what to put it on, and press Replace.

- **Take it from**: this model, another open model, or a file (`.nud`, `.mdl0`, `.brres`). In the exe the `.nut` beside a `.nud` is read by itself. For a `.mdl0`, pick its `.brres` or `.tex0` files with it.
- **Replace on**: this polygon, the whole object, the polygons selected in Edit mesh, or every polygon with the same material. After replacing on several, "The same polygons again" lets you try another one on them.
- **Keep the textures it has now** takes only the rest of the new material: flags, blending, culling and properties. Its picture and repeat stay.
- Textures that come along are added to the model, and dropped again when nothing uses them. **Save .nud** then also writes a `.nut`.
- A material with a normal map gets tangents, and a material with a second layer gets a second UV set (a copy of the first), if the object has none.
- The material brings its own name hash, so a `.mta` animation follows the new material and no longer plays for the old one on that object.
- Undo works, in the form or with Ctrl+Z in Edit mesh.

## Import objects

Pick a `.nud`, `.mdl0` or `.brres`, tick the objects you want, and press Import. They become part of the open model: you can move, merge, delete and re-rig them, undo works, and every export has them.

- `.nud`: the app takes the `.nut` and `.vbn` with the same name from the same folder by itself. In a browser, pick them together. Materials come along unchanged.
- `.mdl0` (versions 8 to 11): add the `.brres` or `.tex0` files with its textures. A texture that the open model already has under that name is used by itself. A missing one shows as a grey checker with the right name.
- **Follow bone**: the bone of the same name (`StgDolpic_transChikei` and `XDolpic_transChikei_O_OBJ_O_HIR` count as the same), or the nearest parent that exists, or one bone you choose. Weights to several bones are kept when all of those bones are here and the size is 1.
- **Place**: where the objects were in their own model, or the middle of the view. **Size** scales them.
- Brawl materials become plain Smash 4 materials: the main texture with its wrap and movement, vertex colours, shader brightness, blending, alpha test, culling, lit or unlit. Fog and brightness for lit ones are copied from the materials this model uses most. Extra texture layers (reflections, second textures) and per-stage TEV effects are left out.
- **Save .nud** also writes a `.nut` with every texture of the model when textures were imported. The original textures are copied byte for byte. This was checked by reading the files back, not in the game.
- Compressed files and objects that keep their vertices inside the draw list are not read. Open those in BrawlBox and save them again first.

## Editing meshes

**Edit mesh** (beside UV editor, or Ctrl+M) works on whole objects, faces or points (keys 1, 2, 3).

- Click selects, Shift+click adds, **Box** (B) or Ctrl+drag selects an area, **Whole piece** (L) grows to everything connected.
- **Move, Rotate, Scale** (G, R, T): drag the coloured handles, or type exact values. Ctrl snaps, Esc cancels.
- **Bone**: hang the selected objects on another bone. They stay where they are in the frame that is shown.
- **Duplicate** (Ctrl+D), **Delete** (Delete), **Merge** (Ctrl+J), **Separate pieces**, **Split off**, mirror, flip faces, smooth, join close points.
- Undo with Ctrl+Z, redo with Ctrl+Y. **Save .nud** writes a new file with the changes; every export uses them too.

One object holds one material, so merging keeps an object for each different material unless **Keep each material when merging** is off. Objects from different bones follow the bone of the first one; if any part is weighted, all parts become weighted and keep moving as before.
An object can hold 65,535 points. Objects of two different models cannot be merged.

## Textures alone (.nut to .brres)

Open one or more `.nut` files, with or without a model. The **Textures** tab lists them (and so does **Export** when no model is open), and exports the ticked ones as `.brres` files that hold only TEX0 textures: one for each `.nut`, or all in one. In one file, a texture that several `.nut` files share is written once, and different textures of one name get a number. **Open more...** adds files, and × closes one. A `.nut` called `model.nut` is named after its folder.

- BC1 pictures are kept as they are (CMPR). Smooth transparency becomes RGB5A3.
- Cube maps become sphere maps (`_env`), and textures over 1024 pixels are halved until they fit, because the Wii can't read them otherwise.
- With a model open, one loose `.nut` is also used on that model, as before. Two or more are only listed.

## Shadow parts

Some meshes, such as `XDolpic_shadow_O_OBJ_O_HIR`, are only there to catch the fighters' shadows. The viewer shows the whole part, black and as strong as its vertex alpha; in the game only the shape of a fighter's shadow appears on it. **Lights > Shadow parts** hides them. To select one, use the Meshes tab: a click in the view picks the ground below it.

## Editing bones

In the **Bones** tab:

- **Add bone**, **Remove**, and **Edit this bone**: name, parent, position, rotation, scale. **Keep meshes and child bones in place** decides whether what hangs on it moves along.
- **Rig here** hangs a mesh on the bone. It doesn't move.
- **Import bones...** reads a Smash 4 `.vbn`, or the skeleton of a Brawl `.mdl0` or `.brres`. The model's own `.vbn` is attached as it is: the meshes keep their bone numbers. Any other skeleton can replace this one or be added to it. `StgDolpic_transChikei` and `XDolpic_transChikei_O_OBJ_O_HIR` count as the same bone, and keep the Smash 4 animation. Meshes can go to the bone with their own name.
- A bone that the `.omo` moves stops following it once you change its numbers. **Follow the animation** brings that back.
- **Save .vbn** saves the skeleton. Every export uses the edited bones.
A copy of a mesh that the `.mta` shows and hides follows the same track in the viewer and in `.brres`. A saved `.nud` only has the new name, which the `.mta` does not know.

## Material animation (.mta)

`.mta` files play together with the `.omo`. The Motion tab lists what each one does, and picks the one whose name fits the chosen `.omo`; light files such as `lightCam1_2.bin` are matched the same way. In a `.brres`:

| .mta | .brres |
|---|---|
| `NU_*SamplerUV`, `NU_effTransUV`, `NU_rotatePivotUV` | SRT0 |
| texture swaps | PAT0 |
| `NU_finalColorGain`, `NU_effColorGain` | CLR0, konstant colour 2 |
| mesh visibility | VIS0, through one extra `..._vis` bone per switched mesh, because Wii visibility works on bones |

The other export formats take the materials and visible meshes as they are at the exported frame.

## Fighters' shadows

Surfaces that only catch shadows (flags `A0001040`, destination factor 4) are not drawn in the viewer. In a `.brres` they become the material Brawl's stages use, set up as BrawlLib generates it: `MShadow1`, transparent, unlit, with the texture `TShadow1` projected by scene camera 7, and the user data `shadow` = 0. The game reads that number as the material's texture slot, counted from 0, and draws the fighters' shadows into the texture there. Up to 1.29.0 it was 1, as BrawlLib writes it: slot 1 is empty, so the game drew over the start of its own memory and crashed. In a `.brres` from an older version, set it to 0 in the material's user data, or export again. The strength is the shadow texture times the vertex alpha of the original surface, so it fades out where Smash 4's does.
**Include TShadow1 texture** adds the 512 × 512 I8 texture with Mario's silhouette, a stand-in that the game draws the fighters' shadows into. Turn it off for a stage whose TextureData already has one.

CHR0 and SCN0 are written with Loop off; **Loop CHR0 and SCN0** in the Export tab turns it on. EnableBoundingBox is off, and BoxMin and BoxMax are 0.

## Several animations in one file

**Animations** in the Export tab (shown when a model has more than one) offers the selected one, all of them, or **Choose…** with a tick box for each. In a `.brres` every `.omo` becomes a CHR0, every `.mta` its own SRT0, PAT0, CLR0 and VIS0, and each `.omo`'s matching light file its own SCN0.

## Exporting only the animation

With SMD, glTF or GLB picked, **Export** in the Export tab chooses **Model and animation**, **Model only** or **Animation only**. Animation only writes the bones and their motion, with no model or textures. **Export this animation** in the Motion tab goes straight there.
If a model has several `.omo` files open, one or all of them can be exported: SMD writes one file each, glTF and GLB hold them all in one file.
Motion runs at 60 frames per second. SMD keys carry their real frame number, so with **Key every** above 1 there are gaps between them; use 1 frame for tools that need every frame, such as Source's studiomdl. SMD has no bone scale.

### Material names

A `.nud` has no material names, only a hash of each name in `NU_materialHash`. The hash is the CRC-32/BZIP2 of the name: polynomial `04C11DB7`, highest bit first, starting with all bits set and inverted at the end. It was worked out from the `.mta` files, which hold the name and the hash of every material they animate: all 249 names in the Brawl stages give their hash.

A name is made of the Maya material and the settings of the shader:

`phong17` `_S_CUS_0xa2001001` `______VTC__AT_GREATER192_`

| Part | Meaning |
|---|---|
| `phong17`, `yane`, `station03` | The Maya material. In Delfino Plaza many are Japanese: `yane` roof, `suna` sand, `yuka` floor, `iruka` dolphin, `kuukou` airport |
| `S_CUS_0xa2001001` | The material flags |
| `A_AB`, `A_ADD`, `A_OFF` | Alpha blending, additive, no blending |
| `AT_GREATER192` | Alpha test |
| `AT_ZWRITE_OFF`, `CULLNONE` | No depth writes, both sides drawn |
| `NORMEXP16`, `NORMOFF`, `VTC` | 16-bit normals, no normals, vertex colors |

So the end of a name is mostly known from the material itself, and the start was searched for: numbered Maya names, the objects' names, and Japanese and English words. A name counts only if it gives the exact hash and fits the blending, alpha test and culling. Delfino Plaza's names also come from Brawl: its `STGDOLPIC.PAC` names each part `object__material`, and Smash 4 kept many of those material names (`ashibaPomp`, `houseKabeA`, `treeDoubleSide`). Known names that were left in the search as a check were found again without a mistake. A few names could still be a chance match.

`src/names.js` has the names of 1,055 of the 1,592 different materials in the regular and Omega Brawl stages, and a few that only the `.mta` files use. Names in a `.mta` you open are added. F-Zero and Halberd have the most without a name. The Material tab shows the name, or the hash if it is not known.

**Export > Material names**: **Original** writes the whole name, **Original, short** only the start (`yane`), and **Flags and number** the old `mat_A4011001_0C`, which is also used where the name is not known. Export the model and its SRT0 and PAT0 with the same choice, because Brawl matches them by material name.

### Texture names

A `.nut` has no texture names. Each texture has only a number in its `GIDX` block. In a stage that is `20000000` plus a running index, the same for one picture in every model of the stage. It is not a hash, so the original names cannot be worked out from it, and no other file of the stage has them.

For Delfino Plaza, regular and Omega, `src/names.js` has a name for each picture, written by looking at it: `XDolpic_RainbowDolphin_col`, `XDolpic_PalmTree_col`, `XDolpic_Gold_env`. They describe the picture and are not Nintendo's names. A texture is recognised by the checksum of its picture data, so the same one has the same name in every model.

For other stages the viewer makes a name from what the model does with each texture: `<object or model>_<use>_<index>`, such as `BattleStage_env_8F` for `2000008F`. The object's name is used when only one object has the texture, otherwise the model's.

| Use | Meaning |
|---|---|
| `col` | Colour |
| `col2`, `col3` | Second and third colour texture |
| `nrm` | Normal map |
| `env` | Reflection cube map |
| `ramp`, `ao` | Shading ramp, ambient occlusion |
| `tex` | In the `.nut`, but no polygon uses it |

IDs that the game shares between stages keep the names Smash Forge gives them, such as `StageMapLow` for `10101000`. You can type another name in the Textures tab. **Texture names** in the Export tab goes back to `tex_2000004D`.

### Stages made of several models

A bone whose name ends in `Position` is the place of another model: `Bell1Position` holds the bell, `suimenPosition` the sea, `DomePosition` the Halberd's hangar. In a stage the viewer puts each model there and moves it along. Models with an animation of their own name (`dyr_Halberd_set.omo`) start with it, and choosing the `_set` or `_loop` take for one part of a ship chooses it for the others. An export keeps every model on its own origin, as the game's files do.

Two forms of `.omo` data are worth knowing: a translation with flag byte 0x00 stores four floats for each frame (the last is 1.0), and rotation type 0x60 stores x, y, z and a range for z, with 16 bits for each frame.

### Lights of a single model

Every Smash 4 stage paints its vertex colours and `NU_diffuseColor` for its own lights, so a model only looks as in the game with them. The viewer starts with **Neutral headlight**, which follows the camera; choose the stage's light file under **Lights > Source**. That choice stays until you close the program. The headlight is only for viewing: exports use the stage's lights whenever they are open. When you open a `.nud` from a stage's `model` folder, the desktop app also reads that stage's `render/light_set_param.bin`, `render/refection_cubemap.nut` and `animation/light*.bin`, unless you picked your own. If they are not there, exports use the headlight too. Its strength is set to suit the brightness of the model's materials.

### MikuMikuDance (.pmx, .fx, .fxsub)

Pick **PMX** in the Export tab. You get one folder with:

| File | What it is |
|---|---|
| `model.pmx` | The model, PMX 2.0. Vertex colours are in additional UV 1, the second UV set in additional UV 2 |
| `model.fx` | Settings (lights, fog, brightness, scroll speed) and one entry for each material |
| `model.fxsub` | The shader itself, included by the `.fx` |
| `*.vmd` | The `.omo` animation, when **Include .omo animation** is on |
| `textures/` | PNG textures, and the reflection cube map as DDS |

1. Install MikuMikuEffect (MME) in MMD. Keep all the files together.
2. Load `model.pmx`. MME should pick up `model.fx` because it has the same name. If it does not, assign it to the model in MME's effect window.
3. Load the `.vmd` on the model to play the animation.

Without MME the model shows in MMD with its first texture only.

- The switches at the top of `model.fx` choose between the stage's lights and MMD's light, and turn fog and shadows from other models on or off.
- Lights, fog and `.mta` values are those of the exported frame. Moving textures keep moving on their own.
- MMD plays 30 frames per second, so every second `.omo` frame is used. MMD bones cannot scale, so scaling in an `.omo` is left out.
- Shadow and placeholder meshes are left out unless **Placeholder meshes** is on under Lights. MMD has no use for them.

**Reduce keyframes** (`.brres`) starts from every frame of the `.omo` and keeps only the keys that are needed, with new tangents for the curves between them. The number is a limit, in the model's units, on how far any part of the model may end up from its original place on any frame. After writing, the export says how many keys are left and what the largest difference was. Bones that carry something far away get a stricter limit by themselves. Turning this on replaces **Key every**.

**Optimize animation** (`.brres`) stores keys in Brawl's smaller formats (4 or 6 bytes instead of 12) where they are exact enough, and leaves out values that are the same as the bone's rest pose in the MDL0. If you later change the rest pose of such a bone, the animation follows the new pose there. With **Bake animation** on, nothing is left out.

BrawlBox v0.77 plays curves a little differently from the Wii beside keys on neighbouring frames. Reduced curves stay within the limit both ways.

**Rest pose** is how the bones stand in the exported model. **Current frame** and **Frame 0** take it from the `.omo`. **T-Pose** (`.brres`) takes the pose stored in the `.vbn`, with no animation; weighted parts are then exactly as they were modelled. The CHR0 moves the model the same way with any of them. Stage parts that only get their place from the animation sit where the `.vbn` has them, often at the centre, until the CHR0 plays. Without a `.vbn` there is only one pose.

**Every bone in animations** (on by default) writes an entry for every bone of the skeleton. Bones that the `.omo` does not move hold the pose they have in the model. With it off, only the bones that the `.omo` moves are written, and **Optimize animation** also leaves out values that change nothing.

**Euler filter** (`.brres`, on by default) keeps rotations from flipping. A CHR0 stores a rotation as three angles and blends between keys, but the same rotation can be written with many sets of angles. The filter follows the animation on every frame and always takes the set that continues the last one. Where the blend between two keys would still be more than 0.25 degrees off the real rotation, it adds a key. Delfino Plaza's moving platforms turn 18 degrees per frame: with a key every 10 frames and no filter, their spinning parts are up to 176 degrees off. With the option off, each key is only matched to the key before it, as in versions before 1.34.0. It works together with **Bake animation**, **Reduce keyframes** and **Optimize animation**.

**Bake animation** writes position, rotation and scale for every bone on every frame, in every format. Nothing is left to the rest pose or to interpolation, but files are much larger. In a CHR0, a value that never changes is stored once, as fixed.

## Length of the light animation

Each `light.bin` sample lasts as many animation frames as its header says. Camera-move files hold many more samples than they need, so they last exactly as long as the matching `.omo`: in Delfino Plaza 1,200 frames for `Cam1_2` and `Cam1_3`, 1,081 for `Cam9_1` and `Cam10_1`, 961 for the others.
In a light file without a matching `.omo`, if the lights stop changing before the end, the animation ends there and the exported SCN0 does not loop.

## Build

Install Node.js 22.12 or later, then in this folder:

    npm install
    npm start        run without packaging
    npm test         run every exporter on the bundled stage
    npm run build    write dist/NUD-Viewer.exe and dist/NUD-Viewer-folder.zip

## Files

| File | Contents |
|---|---|
| `main.js` | Window, menu, command line, saving |
| `preload.js` | The bridge between the page and `main.js` |
| `src/formats.js` | Parsers: NUD, NUT (GX2 detiling, BC1-5), VBN, OMO, LIGH, LVD, XMB, param |
| `src/uv.js` | UV editor |
| `src/edit.js` | Mesh editor: selection, handles, panel, undo |
| `src/mesh.js` | The mesh operations behind it |
| `src/export.js` | Exporters, the TEV shader builder and the TEV decompiler |
| `src/viewer.js` | WebGL 2 renderer and interface |
| `src/index.html` | Layout and styles |
| `src/sample/` | The Delfino Plaza terrain and sea behind **Open the sample stage** |
| `src/shadow.js` | The TShadow1 texture for a `.brres` |
| `src/names.js` | Names of known textures |
| `src/pmx.js` | MikuMikuDance export: `.pmx`, `.vmd`, `.fx` and `.fxsub` |
| `tools/test-export.js` | Export test |

To ship without the sample stage, delete `src/sample/` and the **Open the sample stage** button in `src/index.html` and its menu entry in `main.js`.

## light.bin layout (big endian)

    0x00  "LIGH"
    0x04  u32 version (5)
    0x08  u32 lighting frame count (720)
    0x0C  u32 .omo frames per lighting frame (10)
    0x10  u32 offset of the first frame (0x28)

Each frame is 1988 bytes: 17 light sets (Fighter, then Stage 0 to 15) of 116 bytes, then 16 bytes that are zero in the sample.
A set is 4 lights of 28 bytes and one u32 mask (meaning unknown). A light is:

    s32 type            1 directional, 0 ambient, -1 unused
    f32 direction[3]    direction the light travels
    f32 hue, saturation, value

## .mta layout (big endian)

    0x00  "MTA4", u32 version, u32 frame count (unreliable), u32 first, u32 last, u32 frames per second
    0x18  u32 material count, u32 offset of the offset table; u32 visibility count, u32 offset of the offset table
    material     u32 name, u32 hash (the first value of NU_materialHash, as raw bits), u32 property count, u32 properties, u8 has swaps, u32 swaps, u32 second name, u32 second hash
    property     u32 name, u32 unknown, u32 values per frame, u32 frames, u16 unknown, u16 type (1 every frame, 2 constant), u32 data
    swaps        u32 pointer to: u32 first texture, u32 key count, u32 keys (u32 texture, u32 frame), u32 last frame, u32 unknown
    visibility   u32 name of a mesh or bone, u32 unknown, u32 pointer to: u32 last frame, u16 unknown, u16 key count, u32 keys (u16 frame, u8 shown, u8 unknown)

## Material flags found in the Brawl stages

    0x00000800   the texture scrolls by itself: NU_*SamplerUV.zw is movement per second. Without it, zw is a fixed offset
    0x00000001   clear (except effect materials, 0xB.......): a shadow or placeholder mesh, not drawn,
                 unless it blends normally (destination factor 1): then a surface coloured only
                 by its vertices, such as the dark water round Delfino Plaza's quay
    0x00410000   the second texture blends in by its alpha * vertex alpha
    0x00440000   the second texture multiplies the first
    0x00800000   layered textures with NU_colorSampler2UV: the first over the second by the first's alpha, or the second on top when the first is opaque

`light2.bin` is a LIGH file of version 0: two directional lights, each a direction and a hue, saturation and value.
Some files are zlib-compressed (they start with 78 9C or 78 DA) and are unpacked on opening. The `packed` file beside a stage repeats files that are also stored separately.

## Shading

Fitted against an in-game image of Delfino Plaza. Everything is multiplied as stored, with no linear-light conversion:

    colour = texture * (2 * vertex colour) * NU_diffuseColor * light
    light  = ambient + sum of light colour * max(0, -N . direction)     (1 when flag bit 0x04000000 is clear)
    result = mix(colour, fog colour, mix(fogParams.z, fogParams.w, clamp((depth - fogParams.x) / (fogParams.y - fogParams.x))))

Two-texture materials (flag 0x08) show the second texture over the first by its own alpha times the vertex alpha. Only the first texture decides what is see-through, as on the dolphin of Delfino Plaza's platform, which is painted on the bars of a wire grid. Reflections are multiplied by the alpha of the diffuse texture, which is a shine map on metal such as the Halberd's platform. They are added at 0.4 × `NU_reflectionParams.x`, measured from game screenshots of Delfino Plaza's Shine Sprite and bells, and at 0.1 × on materials of the type `A6091005`, measured on the white parts of its moving platforms; `.brres`, `.pmx` and the viewer share that value.

See-through materials with factors 1, 1 write depth when their texture is solid apart from holes and their vertex alpha is full. That is a rule of this viewer, worked out from game screenshots; the file does not say it.
Materials with a normal map bend the diffuse texture lookup by it. The strength is `NU_normalParams.x * NU_normalParams.z`:

    uv = uv - (normal.xy * 2 - 1) * NU_normalParams.x * NU_normalParams.z

The see-through glass of the flying platforms (shader E2 with plain transparency, `C9384EAD` in Delfino Plaza) is the exception: in the game its texture is not distorted. Its normal map is still exported to `.brres` and linked to the material, with indirect matrix 0 set to 0. Raise that matrix to see it work.

See-through objects are drawn from the farthest model to the nearest, so the sea lies behind the platforms and not over them.

## SCN0

`scn0Source()` and `scn0()` in `src/export.js` write SCN0 version 4. Unused light sets are skipped. Ambient lights become the set's ambient light.
Fog colours come from `light_set_param.bin`, with the 0 to 10000 range used by the sample materials.

## Known limits

- BrawlBox v0.77 saves the indirect setting of TEV stage n in register `0x10 + 2n` instead of `0x10 + n`. From stage 8 on that is the screen's clip area, and Brawl then stops showing everything drawn afterwards, such as shadows and other XLU materials. The exporter reads bent textures in stages 0 to 7, stage 0 where it can, so a model saved again in BrawlBox keeps working.
- `.nud` files hold material flags, not shader code. TEV shaders are rebuilt from the flags; the `.glsl` files are decompiled from those rebuilt shaders.
- `.brres`: reflections are approximated, bump lighting follows the light of the exported frame, and weighted vertices are frozen in the rest pose.
- Reduced CHR0 keys are checked on whole frames. Weighted parts are frozen in the CHR0's rest pose anyway, so they are measured as frozen.
- A position or rotation of (1, 1, 1) in a `.vbn` is a placeholder for a value that only the `.omo` has. Without an animation the viewer draws the bones with these stored values, as Smash Forge does, but keeps the meshes upright and in place. In a `.brres` a mesh always moves with its bone, so there only bones without meshes, on them or further down, get these values. **Export > Bones as stored in the .vbn** (off by default) writes them to every such bone and uses the T-Pose, so the bones stand as in Smash Forge. The meshes stay in place: their vertices are moved back by as much as their bone is off, and the CHR0 is corrected by the same amount. So the model and its CHR0 belong together: export both with the same setting, and do not mix them with files from before. In Omega Delfino Plaza this holds for the bells, the Shine Sprite and the seagulls.
- `.brres`: bones whose `.vbn` rotation is (1, 1, 1) are written with rotation 1, 1, 1. Brawl reads that as 1 degree, so the bells and the Shine Sprite tilt by about a degree until the CHR0 plays. Jointed parts, like the seagulls' bodies and wings, get 0 instead, so that they fit together.

- Third texture layers, fresnel, `NU_angleFadeParams` and `NU_lightMapColorOffset` are not used. Effects (`.ptcl`, `.efc`) and sound are not read.
- Stage models that the game places by code, such as Pokémon Stadium's Pokémon, stand at the centre of the stage.

## Credits

- Format knowledge: Smash Forge (jam1garner and contributors), GTX Extractor (AboodXD)
- MDL0, TEX0, CHR0 and SCN0 layouts: BrawlLib / BrawlCrate, LGPL 3. The `dict()` function in `src/export.js` is adapted from BrawlLib's `ResourceEntry.Build`, so its LGPL 3 terms apply to that function if you distribute this program.
- Archivo font: SIL Open Font License, see `src/fonts/OFL.txt`
- Electron: MIT
- The sample stage is game data that belongs to Nintendo. Leave it out if you share this program.
