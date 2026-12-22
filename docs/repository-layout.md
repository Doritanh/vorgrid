# Repository layout and file formats

The website discovers the downloads by reading the repository tree through the GitHub API. **The folder structure is the data**: follow the convention below and a new part shows up on the site after the next deploy, with no code change.

## Vocabulary

| Term | Meaning |
|------|---------|
| **Vor** | A modular spinning top (short for *vortex*) |
| **Axis** | The tip of a Vor, the part touching the Grid |
| **Socket** | The top of a Vor, the part that connects to the Launcher |
| **Rotor** | The middle of a Vor, between Axis and Socket, the part that hits the other Vors |
| **Spacer** | The fourth part of a Vor, between Rotor and Axis |
| **Launcher** | The tool that spins a Vor up |
| **Grid** | The arena where the Vors fight |

## Layout

```
models/
  vor/
    designs.json           number, authors and publication links of each design
    axis/<design>/axis.stl|step|json
    rotor/<design>/rotor.stl|step|json
    socket/<design>/socket.stl|step|json
    spacer/<design>/spacer.stl|step|json
  launcher/
    <launcher>/<part>.stl|step|json
  grid/
    <grid>/<part>.stl|step|json
sources/
  <design, launcher or grid>.sc
  fonts/<font>/            fonts used by text in the sources, with their licence
tools/
  build-models.py          rebuilds models/ from sources/
  build-part-meta.py       refreshes the geometry block of the Vor part descriptions
  check-printability.py    overhangs and bridges per print orientation
```

- `<design>` is the lowercase name of a Vor design (`vortex`, `vyrn`, `neurak`, `horix`, `tarask`). Parts of different designs can be mixed in the builder.
- `designs.json` has one entry per design, keyed by `<design>`. `number` is the number in its part codes: it is never reused or changed, so a printed part keeps its name, and the entry of a removed design stays. `authors` is a list of `{"name", "url"}`, `url` being optional. `basedOn` names the design it was adapted from. `links` maps a label to the page where the design is published, such as `{"MakerWorld": "https://..."}`; the website shows one button per link, and only for `https` addresses. The website shows the authors with the design.
- `<launcher>` is the lowercase kebab-case name of a Launcher (`base-launcher`). Other Launchers can be added next to it.
- `<grid>` is the lowercase kebab-case name of a Grid (`base-grid`).
- `<part>` is a lowercase kebab-case English name such as `double-gear`.
- A part ships in files with the same base name: `.stl` (print) and `.step` (edit), plus an optional `.json` with its code, name and, for Vor parts, stats (`tools/build-part-meta.py` fills in the geometry).
- `quantity` in a part's `.json` tells how many copies to print (the website shows it as "Print ×N"); the Grid `block` uses it.
- The name on the Cover is three flat inlays (`Logo VOR`, `Logo GRID`, `Logo shadow` in `base-launcher.sc`), one per colour, in a 0.6 mm recess of the Cover roof, which is the face on the bed. `cover.3mf` holds the Cover and the three inlays as the parts of one object: open it in the slicer and give each part its filament. `cover.stl` and `cover.step` are the Cover alone; printed that way the recess is a bridge of about 920 mm². `tools/build-models.py` writes the 3MF from its `MULTICOLOR` table.
- The name is set in Anton (SIL Open Font License, `sources/fonts/anton/`). The text sketch `Cover logo profile` points at that file by absolute path, so after cloning the repository select the font again from `sources/fonts/anton/Anton-Regular.ttf` before editing the text.
- The Grid is built from identical blocks, each a quarter of the arena that fits a 160 mm square (the A1 mini bed is 180 mm). `block.json` says to print 4, and `key.json` says to print 12 keys. The blocks are printed as exported, playing surface up, and need no support. The playing surface is a spherical bowl: level at the centre, 2.4 mm above the bed, and 18 mm higher at the foot of the wall, so a Vor that wanders off is brought back to the centre. Under a skin of 1.2 mm the cavity is open to the bed and held by concentric ring ribs 8.2 mm apart, so each roof is a bridge of 7.0 mm that is flat or leans at most 7 deg (`grid_roof_slope`); where the bowl is steeper, the skin gets thicker instead of the roof leaning more. The ring ribs from 74 mm out are tall enough to have windows with a 45 deg roof, kept 15 mm from the seams. The wall is 1.6 mm thick, which is 1.56 mm along its 12 deg lean. The wall has six bays of three fins each, cut as sawtooth blades: a vertical edge on one side, a top leaning at 60 deg from flat on the other, and each fin 2.5 mm wider and taller than the one before, so the bays point alternately one way and the other and draw chevrons around the Grid. A fin is 5 to 10 mm wide, so no Vor can go through it, an Axis being 18.6 mm wide, and the light and the players' eyes get in. The floor of a fin is 10 mm above the foot of the wall and the tallest edge stops 4 mm under the lip. A block holds 66.5 cm³, against 102 cm³ for the former conical surface without windows. The blocks are joined by keys: a key is a flat double dovetail, 2.9 mm high, printed flat, and each seam has three pockets in the underside of the block, 3 mm high and open to the bed. Place a key on the table, then lower a block on each of its halves; the four blocks go together in any order, and the last one closes two seams at once. A pocket is only 3 mm high and the block is solid above it, so the seam is a plain wall and a bigger piece can later be joined to a block with the same pockets. The wall leans 12 deg towards the centre and ends in a lip, so a Vor that is thrown at it is sent back and cannot leave.
- The website has one tab per category: the builder, `vor` parts, `launcher`, `grid` and an info tab with the instructions, the source files and the licences. A design whose folder name is in `hiddenDesigns` in `site/assets/config.js` stays in the repository but is kept off the website (`horix` and `neurak` for now).

- The website draws the Vors and their parts in 3D (`site/assets/render.js`) from light meshes that `.github/scripts/build-manifest.py` makes out of the STL at each deploy, in `site/meshes/` (not committed). Without WebGL2, or while a new part has no mesh yet, it shows the flat silhouette stored in the part's `.json`.

## Formats

| Format | Role | Why |
|--------|------|-----|
| `.stl` | Print | Understood by every slicer. Mesh only, no units. |
| `.step` | Edit | ISO 10303 open standard. Exact curved surfaces, opens in FreeCAD, Fusion, Onshape, SolidWorks and others. |
| `.sc` | Source | Native SolidCraft project with the full parametric history. |

3MF is the modern replacement for STL (carries units, smaller files) and is a good addition later. STEP stays the right format for sharing editable designs.

STL parts are exported in their assembled position. Orient them in your slicer.

`tools/build-models.py` is the only way models are produced: it opens each source with `solidcraft-cli`, exports every part to the folder above and then runs `tools/build-part-meta.py`. A source named after a Launcher in the `LAUNCHERS` table of that script is a Launcher; a source named after a Grid in its `GRIDS` table is a Grid; any other source is a Vor design with the four bodies `Axis`, `Rotor`, `Socket` and `Spacer`.
