# NUD Viewer

Views Super Smash Bros. for Wii U stage and character models and exports them to other formats.

- Opens: `.nud`, `.nut`, `.vbn`, `.xmb`, `.omo`, `.mta`, `.lvd`, `light.bin`, `light_set_param.bin` and other param `.bin` files, `light2.bin`. Checked with all 15 Brawl stages of Smash 4 and their Omega forms
- Exports: `.brres` (MDL0 version 9, TEX0, CHR0, SRT0, SCN0), `.fbx`, `.dae`, `.gltf`, `.glb`, `.smd`, `.pmx` with `.fx` and `.fxsub`
- Converts `light.bin` and `light_set_param.bin` to `.scn0` (Lights tab)


## Collision: .lvd to .coll

**Stage > Convert to a Brawl .coll** turns the collision of a Smash 4 `.lvd` into Brawl's format.

- Each collision becomes one object. Tick the ones you want, and save them in one file or in one file each.
- The type of a plane comes from the way it faces: floor or ceiling up to 60 degrees of slope, otherwise a wall. Brawl's own Delfino Plaza has floors up to 52 degrees and walls from 81 degrees.
- Ledges, drop-through platforms, "no wall jump" and materials are kept. The material numbers are the same in both games up to Home-run. The three that Brawl does not have become Water or Basic.
- To make a collision move with a platform, give it the model and the bone. Its points then count from the bone, and **Move X** and **Move Y** shift them there. **Take bones from a .coll...** does this by itself: it looks for the same shape in `.coll` files of a Brawl stage and takes over the model, the bone and the position. Brawl's Delfino Plaza has several platforms with the same shape, so open the `.coll` of the right one.
- A collision that already has a bone in the `.lvd` keeps it. If its model is open, the name and the bone number are the ones of the `.brres` that this program exports.
- Spawns, camera, blast zones and item paths are not in a `.coll`. They go into the `stagePosition.mdl0`, below.

## Positions: .lvd to stagePosition.mdl0

**Stage > Convert to a stagePosition.mdl0** writes a model that is only bones, which is how Brawl keeps these positions.

| Bones | From the .lvd |
| --- | --- |
| `Player0-3` | spawns 1 to 4 (Brawl has four players) |
| `Rebirth0-3` | respawns: all at x 0 and the height of the first one, or spread out as in the .lvd |
| `CamLimit0N`, `CamLimit1N` | top left and bottom right of the camera range |
| `Dead0N`, `Dead1N` | top left and bottom right of the blast zone |
| `Item0N`, `Item0E`, ... | start and end of each line where items appear |
| `Lucario0`, `Pikmin0` | the Final Smash points for Ike and for Pikmin |
| `Iceclimber0` | the middle of the lower edge of the camera |
| `PokeTrainer0-3` | not in the .lvd: 23 units behind each player, or a row in the middle, 35 units back |

**For: Project+** writes the same bones in the way a Project+ stagePosition of Battlefield's size has them:

- **Players**: 1 and 2 on the lowest drop-through platform on each side, 3 and 4 below them on the main floor. Without such platforms, or with **As in the .lvd**, the spawns stay as they are.
- **Pokemon Trainers**: on the main floor in the order of the players, 20 units back. Where the players do not stand over one main floor, a trainer has the height of his player. 3 and 4 stand further in when they would share a place with 1 and 2.
- **Camera and blast zone**: from the .lvd, or with **Project+ Battlefield size** a camera of -160, 136 to 160, -47.2 and a blast zone of -224, 200 to 224, -108.8.

If a stage has several item areas, only the first one is on at the start. The scale is the one of the `.coll`.

## Trainer floor: .lvd to PokeTrainer00.mdl0

**Stage > Convert to a Brawl PokeTrainer00.mdl0** writes the floor on which the Pokemon Trainers walk: `PokeTrainer0N` is its left end and `PokeTrainer0E` its right end. The four trainers start at one, two, three and four fifths of the way.

- The list has every level floor in the camera range. Solid floors come first, then the ones the players start on, then the widest. Only the first is ticked. With more ticked, up to four, you get `PokeTrainer00` to `PokeTrainer03`; the bones inside keep the names above, because the game looks for those in each file.
- The ends are rounded inwards to whole numbers. **Distance from the edges** moves them further in, and **Depth (Z)** is how far behind the fighters he walks.
- A floor tied to a bone counts from that bone, so check its position in BrawlBox.
- Most Brawl stages, such as Battlefield and Final Destination, read `PokeTrainer00` from ModelData 101. Delfino Plaza does not read this file: it takes the places from the bones `StgDolpic_StgDolpicPT_Position02A` and so on in its own models.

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

Brawl does not run the last shader stage of a material in a `gr2_` model. It keeps that stage for fading the stage to one colour, and every `gr2_` material in Brawl's own Delfino Plaza ends with it: `mix(prev, C2, A2)`. Every exported material except the shadow ends with the same stage, so nothing the material needs gets skipped. In versions before 1.32.0 it was missing: the shore foam, which has two stages, was not drawn at all. You do not have to add the stage by hand in BrawlBox any more. If you delete the last stage of an exported shader, do so only in models whose name does not start with `gr2_`.

**Background** (above the 3D view) changes the colour behind the model. **Reset background** goes back to the stage's own sky colour. The viewer remembers the choice.

## Triangle strips in .brres

**Export > Use tristrips** turns strips on or off. The triangles and the way they face are the same either way.

**Export > Force float data** is on by default: vertices, normals and UVs are all written as Float. Off, normals are 16-bit as in Brawl (vertices and UVs stay Float), but BrawlBox v0.77 damages 16-bit normals after a few saves.

The vertex data is written so that BrawlBox can edit it: every position, normal and UV is listed once per object (v0.77 cuts the UV indices off otherwise), and no number has the byte pattern that 32-bit BrawlBox changes just by reading it (this moved about 1 vertex coordinate in 512 by up to 2 units). To move a mesh to another bone, use the Bones tab here, or the object's Single Bind in BrawlBox. The weight editor of BrawlBox v0.77 moves meshes when the new bone is not at the origin.

**Export > Texture format** is **Automatic** (CMPR where nothing is lost, RGB5A3 for soft transparency, IA8 or RGBA8 for normal maps) or **All CMPR**. CMPR alpha is only on or off, so with **All CMPR**:

- Added light (glows) gets its transparency multiplied into the colours, which gives the same picture. Solid materials lose an alpha that nothing shows; where it said how much a surface reflects, the average is used.
- Cut-outs such as leaves and flags keep the outline the game cuts anyway.
- Textures that really blend, or are painted over another one, get hard edges, and the average of their transparency goes into the vertex alpha. The message after the export names them.
- Normal maps have x in blue, y in green and 1 - x in red, and the materials read them from there. They only fit materials exported with this option.
- `TShadow1` stays I8: the game draws the fighters' shadows into it.

**Export > Export mipmaps** is on by default. Off, every TEX0 has one level, only the full-size picture, and the materials use the `Linear` MinFilter instead of `Linear_Mipmap_Linear`. The textures take about a quarter less room, but flicker on a real Wii when they are far away; Dolphin at a high resolution hides it. Keep it on for a stage you play on a console, and export models and textures with the same setting.

- On, **Best (smallest)**: tries several strip layouts per polygon group and keeps the smallest.
- On, **Basic**: one quick pass, as in versions up to 1.4.
- Off: every triangle is written separately, in its original order. That can help see-through surfaces that overlap themselves.

## Light channels in .brres

Every material uses the layout of Brawl's own stages. Channel 0 takes its colour from the vertices and has clamped diffuse and spotlight attenuation. Its colour is `Enabled` on lit materials only. Channel 1 is off.
`LightSetIndex` is 0 on every lit material and `FogIndex` is 0 on every material with `NU_fogColor`. Other materials have -1.
The light set and fog that model.xmb picks for a model exported by itself are written first in the SCN0, so index 0 is the right one. Models exported together share one layout: the sets they use come first, and LightSetIndex and FogIndex of each model point at its own set. Models of area 2 or 3 of a stage use the sets of `light_set_param_1.bin` or `_2.bin`, named `S01_Stage1` and so on. The message after the export lists the numbers. When light_set_param.bin says that it lights the stage, it is the source even while the view uses the headlight. The light channel of the Wii stops at 1, while the lights of a Smash 4 set can add up to 3. So each set is stored darker by one number (`stc_S00_Ring_set`: 1.7), and the shader of every lit material multiplies it back. **Models and SCN0 therefore belong together: export them again together, and do not mix them with files of versions before 1.44.** This also holds for a `.scn0` converted by itself; the models take part in it when **Include SCN0 lighting** is on.

Fog in Smash 4 is a setting of each material (from where to where, and how strong). The SCN0 gets the straight line that fits best over the distances the model has from the fight camera. Materials with nearly the same fog share one, and the first fog of a light set has the number of that set. Extra ones come after them, so FogIndex can differ from LightSetIndex. The shadow that light 1 casts in the view is not in the export.

Additive materials (light glows, the sun) have FogIndex -1: the Wii would add the fog colour over their whole square, and Smash 4 does not fog them either.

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

## Brawl modules (.rel)

**Open files** (or **Extras > Open a module…**) opens the code of stages, fighters and menus. The editor shows functions, data, texts, numbers, what the module takes from outside, and the module itself (number, sections). Names come from the [hbrawl](https://github.com/humboldt123/brawl) decompilation project (public domain): all 126 modules and the main program of the NTSC-U 1.02 game.

- Click a line to see who uses it and to change it: an instruction in PowerPC or hex, a float, a whole number, a text that fits in its place, or where a call or an address goes. Click a blue name twice to go there. **nop** makes the game do nothing at that line.
- Changes keep the size and the layout of the file. New functions, longer texts and new links to outside functions cannot be added.
- **Module number**: a copy of a stage needs one of its own. The links inside the module are changed with it.
- A module that someone changed, or a copy under another number, still gets its names where the layout fits.
- **Export as text** writes the whole module as readable code and data.

## Merge, rename and duplicate objects

- **Merge by material and bone** (Meshes tab, **Merge objects...**): everything with the same material on the same single-bind bone becomes one object, in one click. The checkbox of the same name in the Export tab does it only in the `.brres` file and leaves the open model alone. It is off by default. Hidden objects, and objects that an `.mta` shows and hides, stay on their own. See-through objects can end up in a different drawing order; the program says how many.
- **In all open models** does it for every open model, and one Undo takes it back. Brawl objects keep their own shader when they are merged, duplicated or cut.
- **Name polygon0, 1, 2…** (Meshes tab) names the objects of every ticked model by their number, as BrawlBox does. The checkbox of that name in the Export tab does it only in the `.brres` file.
- With **Loop CHR0 and SCN0** on, every curve has a key on the loop frame, the one FrameCount names. An `.omo` that ends on its first pose (bells, Shine Sprite, platforms, most seagulls) uses that frame for it, so FrameCount is one lower, as in Brawl's own bells (239). One that ends a step short gets its first pose once more, and one that ends somewhere else (the flights) holds its last pose and keeps its length. Without that key BrawlBox and StageBox mix the last and the first pose there: a turn from 360 to 0 degrees shows the back. **Fix animations for the game...** does the same in files that are already made.
- Materials and shaders of a `.brres` model are listed by name with capitals first, as in Brawl's own files. See-through objects get a draw priority only where that order would change what covers what.
- **Vertex, normal, color names** (Export tab): *Keep Brawl names* writes the names an opened Brawl model had, such as `StgDolpic_bld11__StgDolpic_houseKabeC`, also for merged objects. *bone__material for all* names the lists of every object that way, *Object names* uses the object's name with `_pos`, `_nrm` and `_col`.
- **Vertex, Normal and Color name prefix** (Export tab): what the names of these lists in the `.brres` model start with, such as `StgDolpic_`. Normals and colors take the vertex prefix unless they have their own; type `-` for none. `{model}` stands for the name of the model.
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

## Param files (render_param.bin, light_set_param.bin)

**Stage** lists every open param file. Numbered ones (`render_param.bin`, `render_param_1.bin`, `render_param_2.bin`: one per area of a stage such as Castle Siege) stand side by side, at first with only the values that differ. Values have names where the meaning is known, most of them from the `param_labels` of Smash Forge; a tick box shows the rest as numbers. Files are only shown, not changed.

`render_param.bin` can switch on a glow with a place, two sizes and a colour. The view draws it (switch: **Lights**), added to the picture with one strength on what is behind it and another on what stands in front. In Castle Siege's first area it is the blue light round the sun. How it fades from the inner to the outer size is a guess (a straight line); against a picture of the game its colour and place fit, and it is somewhat weaker. It is a screen effect of Smash 4, so exports do not have it. Choosing an area, or another `light_set_param` file, also picks the `render_param` with that number. The other values do not change the view.

## Open Brawl's own files

**Open files**, dropping files on the window and **Open folder** also take Brawl's `.mdl0`, `.brres` and `.pac` (versions 8 to 11 of MDL0; LZ77-compressed parts are unpacked). Every model in them becomes a model of its own, with bones, names and textures, and works with all tools here.

- **Look:** each polygon is drawn with the TEV shader, blending, alpha test, depth settings, texture filters and drawing order its file has (`src/wii.js` turns the TEV stages, indirect textures included, into GLSL). When a material, its vertex colours or a turned UV set is edited, that polygon is drawn with the converted material instead, the one the exports write. **Material** shows both, and **Show Wii TEV shader** the real one.
- **Reflections and highlights** (since 1.64.0): the light channel for highlights, and the EnvCamera, EnvLight, EnvSpec and Projection maps, work as in the game's library, with the lights of the open SCN0. The four kinds of curved fog do too. A model opened without an SCN0 gets the lights Brawl's Delfino Plaza starts with, because Brawl's shaders are made for lights that dim.
- **Keep Brawl materials** (Export tab, shown when a Brawl model is open, on by default): `.brres` exports keep the materials, shaders, UVs, colours and textures of the opened file, and its moving textures (SRT0). Objects that you painted or gave another material get a new one. Off makes new materials for all of them.
- **Draw priority** (Material tab): 0 to 255, higher is drawn later, as in BrawlBox. The 3D view follows it, the mesh list shows it, and `.brres` exports keep it. Smash 4 models can have one too; left empty, the program picks it. In Edit mesh it goes to all selected objects.
- **Motion:** CHR0 (bones) and SRT0 (moving textures) play. PAT0, CLR0, VIS0 and SHP0 are not played.
- **Light:** the light sets of an SCN0 are used, for each material its LightSetIndex and FogIndex. Without an SCN0 it is the neutral headlight.
- **Missing textures** are a grey checker. A `.brres`, `.pac` or `.tex0` with the textures that is opened next fills them in. Its own models are not opened then.
- **Exports** write new materials: one texture with light, blending and alpha test. Extra stages and second textures are left out. The opened file never changes.

## LODBias

**LODBias** in the Export tab goes into every texture layer of the exported materials, except shadows and reflections. It starts at -2, which most mipmapped layers of Brawl's own Delfino Plaza have; before 1.51.0 it was always 0. Lower is sharper, higher is softer, and a sharper setting can bring back some flicker on a console. It needs mipmaps: without them the Wii has nothing to choose from.

A model opened from a Brawl file keeps the LODBias of its own textures. The 3D view shows it, and **Material** has a field for each texture, which also says when the value has no effect (no mipmaps, or a MinFilter that ignores them). A `.nud` in the 3D view is drawn as in Smash 4, without the export setting.

## Shaders on a real Wii

Since 1.48.0 the first shader stage of a material without a bump map reads its texture, as in Brawl's own stages, and a stage that would only multiply by white is left out. The colors are the same as before. Blended parts that hide nothing are listed before grates and glass, so holes do not hide what is behind them. Together with mipmaps this is what made the platforms of a Delfino Plaza port stop flickering on a console.

**Platforms** (a model with `ashiba`, `dodai` or `platform` in its name) also get the depth settings of Brawl's own: the depth test comes before the texture, there is no alpha test on blended parts, and the parts are drawn in the order solid, grates, parts with two textures, shadow. What is behind a hole and drawn later is hidden there, as in Brawl.

## Animations that go wrong in the game

Brawl has a compact key format, 6 bytes a key, that holds the frame as a signed number up to 1,023. BrawlBox writes it up to frame 2,047, and so did **Optimize animation** here up to version 1.58.0. BrawlBox plays such an animation, but the game takes the last key for a negative frame, thinks the animation is over and holds its last value. Delfino Plaza's terrain turned on its way from area 1 to 3 and from 10 to 1, but did not move along.

BrawlBox also has a list format, with one value for each frame, and uses it for a rotation with a key on a third of the frames or more. The game reads one value more than BrawlBox writes: on the last frame, where the animation stops and holds, the part gets a turn that belongs to another axis or bone. Delfino Plaza's terrain tipped over on arriving in area 5 or 8. Since 1.61.0 exports keep rotations below that number of keys, unless you choose a key on every one to three frames or baked animations. Where a long part would need more, it may be a little further off than the limit.

Delfino Plaza's flights between areas have the same path in both games, but Brawl waits 119 frames before the terrain leaves, and Smash 4 does not. The platforms follow Brawl's times, so with the Smash 4 files the terrain left too early and cut through them. Since 1.62.0 **Brawl flight timing** in the Export tab, on by default, writes the terrain animations of these flights with that wait, 1,200 frames long. The lights (SCN0) keep their own length, 961 or 1,081 frames. The two flights from area 1 already match. **Fix animations for the game…** does the same to a stage file that exists already.

The compact format is used in exports only up to frame 1,023, with the time scale of Brawl's own files. Longer animations get the 12-byte format, written so that BrawlBox keeps it when it saves the file. **File > Fix animations for the game…** repairs `.pac` and `.brres` files that exist already and saves copies in a new folder. Nothing else in them changes. In the web version the button is in the Export tab for `.brres`.

## Fix flickering on a real Wii

**File > Fix flickering on a real Wii…**, also in the Export tab for `.brres`, does all this for `.pac`, `.brres` and `.mdl0` files that exist already and saves copies in a new folder: it adds mipmaps where they are missing (in a `.brres` with nothing but textures), does the BrawlBox repair below, sets materials whose number of stages differs from their shader, puts a texture in the first stage, and gives platforms the settings above. Choose the `.pac`, or the models and their textures together. If a stage would get bigger than Brawl's own Delfino Plaza (5,945,216 bytes unpacked), some large textures become half as wide and high, bump textures first and platform textures last; the message names them. Small cut-out CMPR textures such as grates change to RGB5A3.

Every shader reads a texture in its first stage afterwards, materials that blend two textures and tinted ones included. On a real Wii, Delfino's hills went from bright to dark and back exactly where a material still began without one. The picture stays the same; stages are only put in another order. BrawlBox v0.77 brings the wrong registers back each time a shader is edited in it, so do this last, on the finished `.pac`.

## Repair models saved by BrawlBox

BrawlBox v0.77 saves the indirect setting of shader stage n in register `0x10 + 2n` instead of `0x10 + n`. In every shader it saves, stage 1 is then never set (nor 3, 5 and so on). That stage usually reads the texture, and it keeps whatever was drawn before it. Dolphin leaves an indirect lookup without an active indirect stage out; a real Wii shows noise or holes. So a model can look right in Dolphin and BrawlBox and be broken on the console.

**File > Repair models saved by BrawlBox…** (also in the **Export** tab) takes `.mdl0`, `.brres` and `.pac` files (compressed parts are unpacked and packed again) and writes repaired copies. It also fixes texture filters: a material that filters between mipmaps (Linear_Mipmap_Linear and the like) while its texture has only one level gets the plain filter. No layer in Brawl's own Delfino Plaza has that combination, and the Wii can show stripes, holes or washed out colours with it when the texture is drawn small. It comes from models exported with mipmaps next to textures without them. The textures are looked up in all files chosen together, so choose the `.pac` or the `.brres` with the textures too when you repair a loose `.mdl0`. Only the wrong register numbers and filters change: sizes, other settings, textures and names stay. Do this after the last save in BrawlBox, because the next shader edit there brings the fault back.

## All models in one .brres

With several models open, **Export > All models in one .brres** writes one file in place of a folder for each model. Every model keeps its own MDL0, bones and animations. Pictures that are the same in several models are stored once under one name, and different ones never share a name. The SCN0 is stored once and has the light set of every model; the message after the export says which model uses which number. **Polygons: Everything shown** exports the models that are switched on, so one area of a stage can be exported by itself. Checked by opening the file with BrawlBox 0.77's own code: no missing texture, no name twice.

## Import objects

Pick a `.nud`, `.mdl0` or `.brres`, tick the objects you want, and press Import. They become part of the open model: you can move, merge, delete and re-rig them, undo works, and every export has them.

- `.nud`: the app takes the `.nut`, `.vbn` and `.xmb` with the same name from the same folder by itself. In a browser, pick them together. Materials come along unchanged.
- `.mdl0` (versions 8 to 11): add the `.brres` or `.tex0` files with its textures. A texture that the open model already has under that name is used by itself. A missing one shows as a grey checker with the right name.
- **Follow bone**: the bone of the same name (`StgDolpic_transChikei` and `XDolpic_transChikei_O_OBJ_O_HIR` count as the same), or the nearest parent that exists, or one bone you choose. Weights to several bones are kept when all of those bones are here and the size is 1.
- **Place**: where the objects were in their own model, or the middle of the view. **Size** scales them.
- Brawl materials become plain Smash 4 materials: the main texture with its wrap and movement, vertex colours, shader brightness, blending, alpha test, culling, lit or unlit. Fog and brightness for lit ones are copied from the materials this model uses most. Extra texture layers (reflections, second textures) and per-stage TEV effects are left out.
- **model.xmb** holds settings for a whole model, not for one object: light set, drawing order, draw range, shadow caster and so on. The menu in the import form has **None**, the one of this model, of the objects, of every other open model and of files added with **Open .xmb…**, **Merge several**, and a standard one (the file that 119 of the 394 models in the game's Brawl stages share, with every number 0). **Merge several** lists the settings that differ and which value to keep; at first it keeps the first value that is not the standard one. The result is written in the layout of the game's files: rewriting all 490 `model.xmb` of the Brawl stages gives the same bytes. **model.xmb…** in the Meshes tab does the same without importing objects, and saves the file by itself. Undo puts the old one back.
- **Save .nud** under Edit mesh writes the model's `.xmb` beside the `.nud`, and also a `.nut` with every texture of the model when textures were imported. The original textures are copied byte for byte. This was checked by reading the files back, not in the game.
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

For the Wii U stages the search weighs every candidate by how common its parts are in the names of the same stage, and keeps it only if a chance match is much less likely. With 15% of the known names hidden, it found 327 of 397 again and got none wrong; with made-up hashes instead of real ones it gave one or two names. So of the names found this way, a handful at most should be wrong. The Omega forms of 39 stages (a second archive) were searched the same way: 252 more names, with one chance match among made-up hashes. Together 2,415 of the 4,110 different materials in the regular and Omega Wii U stages have a name. The others start with a word that is in no file of the stage, and a 32-bit hash is too short to tell the right word from thousands of others that fit as well.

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

In Mario Circuit, Skyloft, Wuhu Island, Pilotwings and Lylat's Omega form the platform travels. Its model (`fix_` in the name) lies round the origin, the course has a place of its own, and `path.bin` says for each frame where on the course the platform is. The viewer moves the course by the inverse of that path, so it passes the platform as in the game. **Extras > Paths and cameras > Move the course past the platform** turns it off. It changes only the view, not an export.

A material with destination blend 10 multiplies what is behind it. Only one does: the light and shadow painted over the gable of Suzaku Castle. No tool names this value, so that was concluded from its texture.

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

**Key every** in a `.brres` is the least number of keys. The export looks at every frame of the `.omo` and adds keys where the motion needs them, so that no part of the model is more than 0.05 units off on any frame. Up to 1.57.0 a part that jumps from one place to another within one frame, like the shadow parts of Delfino Plaza's terrain, slid there over several frames and cut through the terrain. Beside such a jump the curve no longer swings past the part's place between two frames either, with any setting. The other formats still have exactly the keys you choose: use 1 frame there for parts that jump.

**Reduce keyframes** (`.brres`) starts from every frame of the `.omo` and keeps only the keys that are needed, with new tangents for the curves between them. The number is a limit, in the model's units, on how far any part of the model may end up from its original place on any frame. After writing, the export says how many keys are left and what the largest difference was. Bones that carry something far away get a stricter limit by themselves. Turning this on replaces **Key every**.

**Optimize animation** (`.brres`) stores keys in Brawl's smaller formats (4 or 6 bytes instead of 12) where they are exact enough. With **Bake animation** on, nothing is left out.

BrawlBox v0.77 plays curves a little differently from the Wii beside keys on neighbouring frames. Reduced curves stay within the limit both ways.

**Rest pose** is how the bones stand in the exported model. **Current frame** and **Frame 0** take it from the `.omo`. **T-Pose** (`.brres`) takes the pose stored in the `.vbn`, with no animation; weighted parts are then exactly as they were modelled. The CHR0 moves the model the same way with any of them. Stage parts that only get their place from the animation sit where the `.vbn` has them, often at the centre, until the CHR0 plays. Without a `.vbn` there is only one pose.

**UseModelScale**, **UseModelRotate** and **UseModelTranslate** are always False in an exported CHR0. Up to 1.59.0 a bone that the `.omo` moves but does not turn, such as `transChikei`, had UseModelRotate on. Now the CHR0 has the value itself.

**Every bone in animations** (on by default) writes an entry for every bone of the skeleton. Bones that the `.omo` does not move hold the pose they have in the model. With it off, only the bones that the `.omo` moves are written.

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
| `src/coll.js` | `.lvd` collision to a Brawl `.coll`, and a reader for `.coll` |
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
| `src/more.js` | Readers for packed, PATH, CMR0, NUS3BANK, SQB, EFC and PTCL files |
| `src/extras.js` | The **Extras** tab |
| `src/particles.js` | Plays the effects of a `.ptcl` |
| `src/packnames.js` | File names inside the game's `packed` containers |
| `src/lights.js` | Smash 4 light file writers and lights that turn with a bone |
| `tools/test-export.js` | Export test |

To ship without the sample stage, delete `src/sample/` and the **Open the sample stage** button in `src/index.html` and its menu entry in `main.js`.

## Light files without a model

Open `light.bin`, `light2.bin`, `light_set_param.bin` or other param files by themselves and the viewer shows a grey ball lit by them, with the numbers under **Lights** and **Stage**. Open a model afterwards and the same light files stay open for it. The ball is never exported.

**Lights > Source** lists each file: the animated `light.bin`, `light.bin` and `light2.bin` files that only hold fixed lights, and `light_set_param.bin`. When a stage has several, such as `light_set_param_1.bin` and `_2.bin` in Castle Siege, **File** switches between them; a model named `S01` or `S02` there starts with its own. Each can be converted to `.scn0`.

`light.bin` and `light2.bin` can light the view together: open both, at once or one after the other, and they are combined. **Add light2.bin** under the source turns the second one on or off, and works with `light_set_param.bin` and an animated `light.bin` as well. The added lights are numbers 5 and up, each with its own tick box. Exports use the same combination, and one more button converts it to a single `.scn0`.

**Castle Siege** has `light.bin` and `light2.bin`, and a `light_set_param.bin` for each of its three places. The stage opens as in the game: one place at a time (**Area**, beside the camera), lit by its own `light_set_param.bin`, with the matching collision, camera and the shadows that light 1 casts on the platforms. This was compared with a picture of the game: adding `light.bin` and `light2.bin` to it makes the stage far too bright, so what the game uses them for is not known. They stay open and can be added with a tick. **Shadows cast by light 1** also works in other stages; exports do not contain these shadows.

A fixed-light file has no ambient light. On a model the ambient light then comes from the open `light_set_param.bin`, or is a neutral grey. On the ball it is always a dim grey.

## SCN0 names, light set 20 and fog 4

Every `.scn0` made here, by itself or in a `.brres`, has the layout and names of Brawl's own Delfino Plaza:

| Group | Names |
|---|---|
| Light sets | `stage00` to `stage19`, then `chara01` at NodeIndex 20, where Brawl takes the fighters' lights from. Sets the stage does not use have no lights |
| Ambient lights | `stage01`, `chara01` |
| Lights | `program`, `stageLight01`, `stageLight02` ..., `charaLight01`, `charaLight02` ... |
| Fogs | `stage`, `chara` at RealIndex 4 and `trainer` at 5. Unused places before them are empty (`<null>` in BrawlBox) |

`program` is the first light of `chara01`. It is a copy of Brawl's, which is the same in every scene of that stage. It is switched off, as in Brawl's 16 scenes. The first light of the stage and of the fighters has a highlight (SpecularEnabled, brightness 128), and NonSpecularLightID counts on after the last light. Smash 4 has no fog for the Pokémon Trainer, so `trainer` has the colour of `chara` and Brawl's distances, -100 to 3,000. `camera1` is Brawl's too: all 16 scenes have the same one. The numbers in further names count on when a stage has more light sets. A further fog of a set gets `_2`, and the fifth stage fog and later ones start at RealIndex 6. LightSetIndex and FogIndex of the materials follow these numbers. When you open a `.scn0`, a light that is switched off, such as `program`, is left out of the lighting and of the conversion to Smash 4 files.

## .scn0 to light.bin, light_set_param.bin and light2.bin

Open a `.scn0` (or a `.brres` or `.pac` with one) and use **Lights > Convert to Smash 4 light files**. It works from any open light source, not only a `.scn0`. `light.bin` holds the whole animation. `light_set_param.bin` and `light2.bin` hold one moment: the frame the timeline is on. Light sets go by name (`Stage0` to `Stage15`, `Fighter`, and Brawl's `stage00` to `stage15`, `chara01`), or by their order if the names say nothing.

A Smash 4 set has room for three lights and the ambient light. If a `.scn0` set has more directional lights, the weakest are left out. Point lights have no counterpart and become directions.

## Character lights

**Lights > Character lights** has the lights that shine on fighters: light set 20 (`chara01`) of a `.scn0`, the Fighter set of `light.bin` and `light_set_param.bin`. Change their colour, strength and direction, add some (up to three with a direction, and one ambient) or remove them. Without a light file you can add them too, for the view. What you change stays the same for the whole animation, replaces the file's own character lights in every conversion and export, and **Back to the file's lights** undoes it.

Models named like Brawl's fighters (`FitMario00`) or from a `fighter` folder are lit by them. Any other model can be: **Light another model with them**.

## Lights on a bone

Lights 1 to 3 of the stage and the character lights can each turn with the bone or not. The animation can be opened before or after: a `.omo`, or a Brawl `.chr0`, also on a Smash 4 model. If the same model is opened again with its animation, the lights stay on their bone. Many light files already turn their lights with the stage; **Only the bone turns them** leaves that out, so that they do not turn twice.

**Make it a light animation** works out every frame and keeps the result as a light file of its own, under **Lights > File**. It no longer needs the bone or its model: the bone can be let go, the model closed or its animation changed. Its length is that of the bone's animation unless you type another; after the end of the animation the lights stay as they are. The conversions and `.brres` exports then use it like any other light file, and the file it was made from is still in the list.

**Lights > Turn the lights with a bone** ties the stage lights to a bone of any open model. Pick the model, the bone and which lights follow it. These lights shine from a direction and have no place, so they follow the turning of the bone, not its moving. The view shows the result, and every conversion, the SCN0 in a `.brres` export included, gets it as a baked animation. At most 1,800 samples are written to a `.scn0` and 2,600 to a `light.bin`; longer animations are sampled more coarsely, so a light that snaps round within one frame turns over a few.

### Optimize light animation

**Lights > Optimize light animation** leaves out keys that are not needed: Off, 0.05°, 0.1° (the default), 0.5° or 1°. That is how far a light may point away from the full animation on any frame. It works for `.scn0` files, the SCN0 of a `.brres` export, and `light.bin`, which gets a sample every 10 frames at most, like the game's own, where straight lines between them are close enough. Colours of a `.scn0` that change keep a value for every frame, because the format has no keys for them.

## Extras tab

What a stage folder holds besides models, lights and collision:

| File | What it does here |
|---|---|
| `packed` | Opens like a folder, and can be unpacked, changed and packed again (below) |
| `path.bin` and other path and camera `.bin` files (`PATH`, `CMR0`) | Drawn in the view, ridden along, and saved as `.chr0` or `.csv` |
| `.nus3bank` | Sounds: play, and export as `.wav` |
| `.sqb` | Sequences: which sound label plays at which frame. The names of the labels are not in the stage folder |
| `.efc` | The numbers and names of the stage's effects |
| `.ptcl` | Effects, emitters, textures (`.png`) and meshes, and the particles play in the view (below) |
| `.lvd` | Also the older version 4 (Metroid) and the enemy generators of the `End_f` stages, whose shapes are only partly read |

## Packed files

A stage's `packed` holds its files one after the other. Every folder takes 0x80 bytes of `CC`; every file is followed by at least 0x40 of them, up to a multiple of 0x80; an empty file is 0x80 of them with the same padding. Files of 1,024 bytes and more are zlib, except sounds. The container has no names, but the names in the game's own 38 (19 regular and 19 Omega stages) are known, and with them these rules give every position exactly: each of the 38 is rebuilt byte for byte the same.

**Extras > Packed container**: **Unpack** saves the stage folder. **Replace** (in the list), **Replace files…** and **Replace from a folder…** put changed files in; files from a folder that are not in it yet are added. **Pack** writes the new `packed`, and `packed_index.csv` with the position and sizes of each file. Files that were not changed stay stored as they were. **Pack a stage folder…** (also in the File menu) makes one from any stage folder.

The game's `resource` files list where each file of a container is. **Pack and update resource…** takes them and writes copies with the new positions and sizes. New files have no entry there and are not added; Sm4shExplorer can do that. The layout of `resource` was taken from the source of Sm4shExplorer and DTLS and tested with a file made after it, not with one from the game: keep a backup.

## Particles

With a stage open that has effects, **Particles** above the view turns them on and off. At first those play that the stage always runs (type 1 in `effect_locator.xmb`). Under **Extras > Effects** you can play any effect, at the places the stage has for it or in the middle, or all of them at once. A `.ptcl` opened by itself plays too. The rules are those of Nintendo's Eft library (`nw::eft`), with the values of the later version 66 worked out from all 996 emitters of the game: the matrices stored in them match those made here from the rotation and size.

Played: all shapes particles come from, speed, gravity, drag, turning, size, colour and opacity over time, texture patterns and scrolling, up to three textures, distortion of one texture by another, key animations, child particles, trails, meshes, flicker, and the force fields but one. Left out: particles that bend the picture behind them (5 emitters), soft edges where they meet a wall, and the swirling force field (18 emitters). How the opacity is taken from a texture was worked out by looking at the results. The game starts most effects from its code, at moments the files do not tell. Exports have no particles.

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

Castle Siege and Palutena's Temple have a different `light.bin` in `param`: a param file (starts with `FFFF0000`) with one group of three lights. Each is the direction the light travels (three floats), then hue in degrees and saturation and value in percent (whole numbers). A direction of (1, 1, 1) with value 0 is an unused slot, and three zeros follow whose meaning is unknown. The numbers do not say what the game lights with it.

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
- `.brres`: reflections are approximated, and bump lighting follows the light of the exported frame.
- Reduced CHR0 keys are checked on whole frames.
- A scale in a `.vbn` or `.omo` is the size the bone has in the end, with its parents' scales already in it. The viewer and the exporters turn it into the bone's own scale. In the stages about 130 models depend on it: every guest of Smashville has 0.35 on all bones, the trainers of Wii Fit Studio have 5, and an Arwing has 1.5 and below it 4.5. Scales in Brawl's files are each bone's own.
- Rotations in an `.omo` with the flags 0x30, 0x40 and 0x90 hold three of the four quaternion numbers and which one, the largest, was left out: three floats and a byte (13 bytes); 10, 10, 10 and 2 bits (4 bytes); three 16-bit numbers and a byte (7 bytes). The packed numbers run from -0.7071 to 0.7071. Where a scale follows, it starts right after. Checked on all 1,409 animations of the stages: every track is then as long as the file says, and the motion has no jumps.
- The seagulls of Delfino Plaza hang on a flight path bone (`PathMotion`), and their `.vbn` holds its first point. Without the animation they are drawn as they were modelled, level and facing forward, as in Smash Forge. A `.brres` rests the same way: all bones on the path are at 0, 0, 0 with no rotation, and the CHR0 holds every value that differs from that, so the birds fly as before. With the `.omo` open and **Rest pose** at Current frame or Frame 0, the model rests on the path instead. Merging and re-rigging use the bones as they are.
- A position or rotation of (1, 1, 1) in a `.vbn` is a placeholder for a value that only the `.omo` has. Without an animation the viewer draws the bones with these stored values, as Smash Forge does, but keeps the meshes upright and in place. In a `.brres` a mesh always moves with its bone, so there only bones without meshes, on them or further down, get these values. **Export > Bones as stored in the .vbn** (off by default, shown for every model; where no bone stores (1, 1, 1) it is the same as the T-Pose) writes them to every such bone and uses the T-Pose, so the bones stand as in Smash Forge. The meshes stay in place: their vertices are moved back by as much as their bone is off, and the CHR0 is corrected by the same amount. So the model and its CHR0 belong together: export both with the same setting, and do not mix them with files from before. In Omega Delfino Plaza this holds for the bells, the Shine Sprite and the seagulls.
- `.brres`: bones whose `.vbn` rotation is (1, 1, 1) are written with rotation 1, 1, 1. Brawl reads that as 1 degree, so the bells and the Shine Sprite tilt by about a degree until the CHR0 plays. Jointed parts, like the seagulls' bodies and wings, get 0 instead, so that they fit together.

- Fresnel, `NU_angleFadeParams` and `NU_lightMapColorOffset` are not used. Particles are not exported.
- Stage models that the game places by code, such as Pokémon Stadium's Pokémon, stand at the centre of the stage.

## Credits

- Format knowledge: Smash Forge (jam1garner and contributors), GTX Extractor (AboodXD)
- MDL0, TEX0, CHR0 and SCN0 layouts: BrawlLib / BrawlCrate, LGPL 3. The `dict()` function in `src/export.js` is adapted from BrawlLib's `ResourceEntry.Build`, so its LGPL 3 terms apply to that function if you distribute this program.
- Archivo font: SIL Open Font License, see `src/fonts/OFL.txt`
- Electron: MIT
- The sample stage is game data that belongs to Nintendo. Leave it out if you share this program.
