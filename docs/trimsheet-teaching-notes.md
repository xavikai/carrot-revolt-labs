# Game Texturing Techniques — teaching notes

Formerly Trim Sheet Lab. The folder is still `labs/trim-sheet`, so old links, embeds and saved progress keep working.

Explanations are in Catalan or Spanish. Blender's editor and operator names (UV Editor, Follow Active Quads, Align Rotation, Pivot, Individual Origins, Bevel, Weighted Normal, Shade Smooth, Smooth by Angle…) stay in English. The key names are also Blender's.

## The sheet

A 1024 × 1024 medieval sheet, painted in the browser (`paint.js`), with a colour map and an OpenGL normal map. Every strip repeats every 1024 px in x, so it tiles in U. The target texel density is 512 px/m.

| Strip | Height | Real size | Used by |
|---|---|---|---|
| Wood planks | 256 px | 0.5 m | chest sides and lid |
| Stone course | 256 px | 0.5 m | wall rows, column drums |
| Wood beam | 128 px | 0.25 m | beams |
| Stone molding | 128 px | 0.25 m | column capital |
| Iron strap | 64 px | 0.125 m | chest straps |
| Stone plinth | 64 px | 0.125 m | wall and column base |
| Wood bevel | 32 px | 0.0625 m | beam chamfers |
| Stone bevel | 32 px | 0.0625 m | (spare, for stone edges) |

With 8 px of padding after each strip the sheet is used exactly (960 + 64 = 1024 px). Padding rows copy the edge row of the nearest strip. Three versions of the sheet (Oak & sandstone, Dark oak & granite, Pine & red stone) change only the colours.

## The editor

- **UV Editor**: the sheet is drawn repeated left and right (dimmed outside 0–1). Hovering a strip shows its name, height and real size.
- **Selecting**: click an island in the UV Editor or on the model; Shift adds or removes. Clicking again on overlapping islands cycles through them. A / Alt A.
- **Transforms**: G, S, R act on the selected islands. X / Y lock U or V, Ctrl snaps (8 px, 5°, 0.1), typed numbers set the value (G: pixels along the locked axis; S: factor; R: degrees). LMB or Enter confirms, RMB or Esc cancels. Pivot: Bounding Box Center or Individual Origins.
- **Operators**: Follow Active Quads straightens a band of quads into their real proportions, keeping its area, its centre and the direction of the middle ("active") quad. Align Rotation turns the island by the smallest angle that lines its quads up with the axes. Fit to Trim (stage 5 only, like trim-sheet add-ons) straightens an island, makes it as tall as a strip and centres it on it.
- **Island panel**: texel density (px/m, green within ±10% of 512), the strip that holds it (or "crosses an edge"), straight (trim direction within 5° of U), up is up (the top of the face points up the sheet), not stretched (within 10%).
- **3D view**: the props with one MeshStandardMaterial using the sheet. The selected islands are tinted orange; a hovered strip tints the parts that use it in blue.

## Stages and checks

| Step | Scene | Check |
|---|---|---|
| t2 Which strip is which? | four props | three strip questions answered (beam, iron, wood bevel) |
| t3 Only in U | wall, plinth across the iron strip | an island moved ≥ 0.2 in U with no V change, and the plinth on its strip |
| d1 Sizes from texel density | sample board | every strip at m × 512 px |
| d2 Fill the whole sheet | sample board, Stone bevel missing | 8 strips, correct sizes, exactly 1024 px used |
| d3 Padding for mipmaps | sample board, no padding, mip 3 | padding ≥ 8 px and ≤ 1024 px used |
| u1 Fit the beam | wall, beam islands turned 90° at 0.6× | the three beam islands pass every check |
| u2 Stack the stone rows | wall, rows at 0.5× | rows pass, and their U starts differ by ≥ 0.06 (61 px) |
| u3 Straighten the column | column, rings as curved bands at 0.5× | all rings pass (base, drums, capital) |
| u4 Same texel density | chest, one side 0.5×, lid 1.6× | every island passes |
| b1 Round edges from a strip | chamfered beam, chamfers on the planks | the four chamfers on Wood bevel |
| b2 Weighted normals | same, Shade Smooth | shading is Weighted Normal |
| b3 Chamfer width = strip height | chamfers 12 cm, islands refitted automatically | width 5.6–6.6 cm and every island passes |
| p1 Texture a chest fast | chest with straps, just unwrapped, Fit to Trim | every island passes |
| p3 Re-skin everything | four props | another version of the sheet |

- **Texel density** is √(UV area × 1024² ÷ 3D area) over the island. It is the plan of the sheet: 512 px/m means a strip is (real height in m × 512) px tall. The Texel Density Lab explains the concept itself.
- The lab focuses on the trim sheet only: the comparison with unique and tileable textures and the texture budget step were removed.
- **Normals**: Weighted Normal uses the biggest faces around each vertex (Face Area with a strong weight). Smooth by Angle uses 30°, so the 45° chamfers stay sharp.

## Simplifications

- UVs are stored per face corner and the islands come from the modelled props; there is no seam marking or unwrapping here (see the UV Unwrap Lab).
- Follow Active Quads uses the ideal layout of the prop (real edge lengths), not a propagation over arbitrary quads.
- The column is 2 m round, so each ring is exactly two tiles and closes without a seam; other sizes would show a seam where the island ends.
- In b3 the lab refits the islands when the Bevel width changes; in Blender you refit them after changing the modifier.
- There is no wear, dirt or decal layer on top of the sheet.

## Teaching points worth stopping on

- **t2**: start here: a trim sheet is one texture of strips that repeat along U, shared by every prop.
- **d1**: stop on the rule height in px = size in m × 512; this is where texel density plans the sheet.
- **t3**: move an island in V slowly across a strip edge and watch the 3D view pick up the neighbour.
- **d3**: show mip 3 to 5 with no padding and look at the 3D board from far away: coloured lines appear at the strip edges.
- **u2**: before staggering, turn the wall to see the continuous vertical joints.
- **b1–b3**: compare the beam with Flat shading and the planks mapping, then the final version: the difference is a handful of quads and one strip.

## Production order (since the rework)

The lab now follows the order of a real trim sheet: Read → Choose the texel density → Design the sheet → Model the high poly → Bake in Blender → Texture in Painter → UVs → Bevels → Reuse. The old steps keep their ids; the new ones are td1–td2, h1–h2, k1–k3 and s1–s3.

### Choose the texel density (td1, td2) · `plan.js`
- Screen pixels per metre = H ÷ (2 · d · tan(FOV ÷ 2)); target = the power of two at or just above it.
- Platforms (H, FOV, usual closest distance d → px/m → target): mobile top-down 1080, 60°, 4 m → 234 → 256 · handheld 720, 60°, 3 m → 208 → 256 · PC/console third person 1440, 60°, 2.5 m → 499 → **512** (the project of the lab) · PC/console first person 1440, 60°, 1.5 m → 831 → 1024 · VR 2200 per eye, 96°, 1 m → 990 → 1024.
- td1: the 3D view becomes the game camera (the platform's FOV at distance d) and the board is drawn with the chosen density; the loupe shows 25 × 25 cm of planks as texels and as screen pixels: < 0.9 texels per screen pixel is blurry, > 2.2 is wasted memory. Check: three platforms compared, PC third person, 512.
- td2: rows needed = 1.875 m × density + 8 strips × padding (padding = sheet ÷ 128). 256 px/m → 512 sheet, 512 → 1024, 1024 → 2048. The sheet width ÷ density is the repeat length (2 m in all three). Memory of a set (colour + normal + ORM, compressed, with mips): 512 → 1 MB, 1K → 4 MB, 2K → 16 MB.
- Talking point: the density is a project decision written in the art bible; budgets often lower it a step; hero props are exceptions.

### Model the high poly (h1, h2)
- The low poly is one quad of sheet ÷ density = 1024 ÷ 512 = **2 m**, UVs filling 0–1. The high poly is modelled at real scale on top of it, inside the strip bands. h1 starts with a 1 m plane: the bake preview shows the strips twice too big (1024 px/m) and out of their bands.
- Heights of the high poly above the plane (bake.js `DEPTH`): planks 2 cm, stone 3, beam 2.5, molding **5** (the tallest), iron 1.5, plinth 2, bevels 3.
- h2: without pieces past the edges the bake has rounded ends at the left and right borders: a seam every 2 m when the sheet repeats. Array modifier, offset 2 m (or copies at ±2 m).

### Bake in Blender (k1–k3)
- Panel modelled on Render Properties › Bake (Cycles). Rules (bake.js): Selected to Active off → flat normals; Extrusion below a piece's height → its top is cut flat; Max Ray Distance shorter than the extrusion → grooves and joints lost; image ≠ 1024 → wrong density; no overhang → seam.
- k1 engine preview is Blender (OpenGL). k2 targets Unreal (DirectX): +Y reads inverted (bevels look dented); Swizzle G −Y fixes it. The preview flips G as the engine would.
- k3: ID map = Diffuse with only Color (Direct and Indirect off), one flat colour per material: Wood red, Stone green, Iron blue. Starts with the beam without material (default grey), the iron strap as wood and the stone bevel as wood.

### Texture in Painter (s1–s3)
- s1 Bake Mesh Maps: load the high poly, maps Normal, ID, AO, Curvature; ID Color Source Material Color (Vertex Color gives an empty ID); Max Frontal Distance is relative to the mesh size (diagonal 2.83 m): 0.01 → 2.8 cm (cuts the molding), 0.02 → 5.7 cm.
- s2 Fill layers (Oak Planks, Sandstone Blocks, Wrought Iron) with masks by Color Selection on the ID colours. An unmasked layer on top covers everything.
- s3 Edge wear from Curvature, Dirt from AO, export preset Unreal Engine (Packed): BaseColor, Normal DirectX, OcclusionRoughnessMetallic.
- Simplifications: AO and curvature come from the height field of the sheet (blurred differences), not ray-traced; Painter materials reuse the painted colours of the sheet.

### The offset test (s4)
- After Felyx McGarry's guide: Filter › Other › Offset by half the width (512 of 1024), vertical 0, then paint out the line. Check: offset within 64 px of 512 and 31 of 32 cells of the seam painted.
- The 3D view shows three repeats, so the seam appears every 2 m. Talk about the normal map too, and about WrapMode in ZBrush as prevention.
- Simplification: painting only repairs the seam; it does not paint anything else.

## Hotspots (stages 10–12) · `hotspot.js`, `hotpaint.js`, `hotspot-ui.js`

A 1024 × 1024 stone sheet at 512 px/m with 12 closed panels and 3 trims. Panels (m): 1×1, 0.5×1, 0.25×1, 0.25×0.5 (two), 1×0.5, 0.5×0.5 (two), 1×0.25, 0.5×0.25, 0.25×0.25 (two). Trims: 12.5 cm and two of 6.25 cm.

- **The rule**: for each patch, compare width with width and height with height as a ratio of at least 1; the worse of the two is the stretch. The smallest stretch wins. A tiling patch is judged only across. This follows the description of Anvil (worst direction counts, trims only across). Scythe does not document its exact scoring.
- **Good** means a stretch of ×1.25 or less: a criterion of this lab, not of the tools.

| Step | Scene | Check |
|---|---|---|
| o1 You are the algorithm | four loose faces | lintel, jamb, cornice (a strip) and a block with no exact match (0.5×0.5 is the closest, ×1.12) |
| o2 Cut the sheet in halves | nine sizes of the kit | every size ≤ ×1.25. The reference solution takes 8 cuts |
| o3 Bevels at 45 degrees | a big and a small cube, hard edges | angle 43–47°, width 8–25 px (a fifth of the smallest panel) |
| c1 Draw the patches | sheet and gatehouse | every painted rectangle has its patch, none crosses a groove. Overlapping patches on whole blocks are allowed |
| c2 What each patch may do | three stones, cornice, base and post | trims tile and rotate, panels do not rotate or mirror in Y, Inset 1–4 px |
| a1 One key, a whole gatehouse | 55 faces | all fitted, and the two pairs of lintel faces fitted as one surface |
| a2 When nothing fits | wall of 4 × 2 m and a stair | the wall on rectangles at ≤ ×1.25 and the stair side on the Fill |
| a3 Break the repetition | 18 equal faces | four looks or more, and no stone with the rain sideways or upwards |

### Teaching points worth stopping on
- **o1**: let the class vote before clicking. The cornice question links with stage 1: only U is free.
- **o2**: ask for the fewest cuts. Someone will cut the last 512 × 512 piece and lose the 1 × 1 m face: that is the lesson.
- **o3**: 90° − 2 × angle is the break between the two normals; at 45° it is zero. The model must stay hard-edged.
- **a1**: before pressing the key, orbit the gatehouse with the generic projection. Then click a face and read the ranking.
- **a2**: turn the Fill on without cuts: the wall also becomes Fill (×4 is over the limit of ×2). Both options are valid in a project; the exercise asks for blocks.

### What comes from each source
- Scythe (Unreal): one asset per layout, patches, Allow Rotation / Mirror X / Mirror Y / Tiling / Inset, Shift F and Shift H, overlapping patches.
- AnvilCSG (Unity): kinds of rectangle (panel, trim, fill), the matching rule, the ×2 limit, the 70% rule for shapes, Best Fit / Random / Shuffle, joined surfaces, Detect Grid.
- Default Interactive: the origin (Valve), no perfect layout, 45° bevels, hard edges, tools for each program.
- Beyond Extent: sizes that halve (512, 256, 128…), swappable layouts, hybrid trim sheets, decals for one-off details.
- Felyx McGarry: planning on top of the concept, WrapMode, the offset test.
- Voxel School: when to use a unique texture, constant texel density, one shared PBR set.

### Simplifications
- The shortcuts are the ones of Scythe; other tools use their own.
- The stretch shown is the worst side, not the area.
- In c2 the turned stones are fixed (two of three), so the effect is always visible.

## Palettes and gradients (stages 13–14) · `palette.js`, `palette-ui.js`

One 64 × 64 px image with 8 columns, always in the same order: plaster, stone, wood, clay, leaves, water, metal, light. Light at the top, dark at the bottom. As a palette each column has 8 flat steps; as a gradient it is continuous. The level has 13 assets and the ground.

| Step | Check |
|---|---|
| p1 One colour, one cell | the six parts of the house and the tree on their column, any row |
| p2 Keep the colours clean | no neighbour colours (Point filter, or islands as a point), no mixed blocks (no compression, or 4 px per colour or more), 64 px or less. Several answers are valid |
| g1 Stretch the island over the gradient | walls, roof and leaves: right column, light above, at least half of the gradient |
| g2 One texture, a whole level | three of the four textures seen and one gradient edited |
| g3 Metal, water and light with the same UVs | only metal metallic (roughness ≤ 0.5), water ≤ 0.3, only light emissive, the rest ≥ 0.6 |

- **p1**: ask why overlapping islands are fine here and were not in a unique texture. Link with the lightmaps limit in g3.
- **p2**: change one setting at a time. With 1 px per colour, turn off only the compression, then only the filter.
- **g1**: switch to Unlit before and after. The light is in the texture.
- **g2**: recolour the leaves in pink and ask what else changed (the grass: same column).
- Simplifications: the compression is a simplified BC1 (two colours and two mixes per 4 × 4 block); mipmaps are only explained; the cost of the unique textures assumes 1 byte per pixel (BC7), without mipmaps.
- Sources: the itch.io article (small sizes, Point filter, no compression, light at the top of the column, stretching islands, limits) and 80 Level (gradient strips, snapping islands, editing the palette without touching the model). The engine settings, extra maps and lightmap channel are general knowledge.

## Mix in the engine (stages 15–17) · `mix.js`, `mix-ui.js`

The earlier chapters share textures; this one shows what the material does with them.

| Step | Check |
|---|---|
| m1 Three masks in one image | R worn edges, G dirt, B paint |
| m2 One mask, many crates | three clearly different colours; 0.4 or more between the least and the most worn |
| m3 Detail for close views | 1024 px/m or more, 10 repeats per metre at most, strength 0.3–0.7 |
| v1 Paint with the vertices | mesh of 91 or 1225 vertices, 60% of moss in the lower 35 cm, 12% at most above 95 cm |
| v2 Let the height decide | height on, contrast 0.5–0.9 |
| v3 Without UVs: triplanar | triplanar, 512 px/m (±30%), sharpness 3–12 |
| d1 Projected decals | three different decals, each one entirely on one surface |
| d2 Mesh decals | offset 0.5–3 mm, normal on, colour off |

- **m1**: hide the names and ask what each grey image draws. The wrong wiring is as useful as the right one.
- **v1**: let them paint with 4 vertices first. The whole wall turns green, or nothing happens in the middle.
- **v2**: ask for other pairs that need the same (snow and rock, water and road).
- **v3**: with One axis the sides show lines: it is the same column of pixels repeated.
- **d1**: orbit to see the side of the pillar. A poster of 0.4 m also fits on the pillar.
- **d2**: move the offset to 0 and then to 12 mm.

Simplifications: the ranges are criteria of this lab, not of any engine. The mixes are computed on canvases, not in a node graph; only the triplanar runs in the shader, and only for the colour. The flicker at 0 mm is drawn as torn stripes and the floating above 3 mm is exaggerated so that both can be seen. The decal without colour samples the paint of the plate below, which gives the same result as writing only the normal.

Left out on purpose: UDIM, virtual textures and photogrammetry (ways of managing or capturing textures), and Nanite displacement (only Unreal).

## Choose the technique (stage 18)
Step a4, now with palettes as a fifth answer and seven parts. The order of the lab goes from most to least detail in the shared texture.

Step a5 asks what goes on top of the base: RGB mask, vertex paint, decal or detail map. The two questions to repeat in class: does it follow the model or the place, and does it have a shape of its own?
