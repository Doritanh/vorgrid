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
    axis/<design>/axis.stl|step|json
    rotor/<design>/rotor.stl|step|json
    socket/<design>/socket.stl|step|json
    spacer/<design>/spacer.stl|step|json
  launcher/
    <launcher>/<part>.stl|step|json
sources/
  <design or launcher>.sc
  fonts/<font>/            fonts used by text in the sources, with their licence
tools/
  build-models.py          rebuilds models/ from sources/
  build-part-meta.py       refreshes the geometry block of the Vor part descriptions
  check-printability.py    overhangs and bridges per print orientation
```

- `<design>` is the lowercase name of a Vor design (`vortex`, `vyrn`). Parts of different designs can be mixed in the builder.
- `<launcher>` is the lowercase kebab-case name of a Launcher (`base-launcher`). Other Launchers can be added next to it.
- `<part>` is a lowercase kebab-case English name such as `double-gear`.
- A part ships in files with the same base name: `.stl` (print) and `.step` (edit), plus an optional `.json` with its code, name and, for Vor parts, stats (`tools/build-part-meta.py` fills in the geometry).
- `quantity` in a part's `.json` tells how many copies to print (the website shows it as "Print ×N"); no part uses it today.
- The name on the Cover is three flat inlays (`Logo VOR`, `Logo GRID`, `Logo shadow` in `base-launcher.sc`), one per colour, in a 0.6 mm recess of the Cover roof, which is the face on the bed. `cover.3mf` holds the Cover and the three inlays as the parts of one object: open it in the slicer and give each part its filament. `cover.stl` and `cover.step` are the Cover alone; printed that way the recess is a bridge of about 920 mm². `tools/build-models.py` writes the 3MF from its `MULTICOLOR` table.
- The name is set in Anton (SIL Open Font License, `sources/fonts/anton/`). The text sketch `Cover logo profile` points at that file by absolute path, so after cloning the repository select the font again from `sources/fonts/anton/Anton-Regular.ttf` before editing the text.
- Add `models/grid/...` the same way when the Grid models arrive.
- The website has one tab per category: the builder, `vor` parts, `launcher`, `grid` and an info tab with the instructions, the source files and the licences. A design whose folder name is in `hiddenDesigns` in `site/assets/config.js` stays in the repository but is kept off the website (`horix` for now).

## Formats

| Format | Role | Why |
|--------|------|-----|
| `.stl` | Print | Understood by every slicer. Mesh only, no units. |
| `.step` | Edit | ISO 10303 open standard. Exact curved surfaces, opens in FreeCAD, Fusion, Onshape, SolidWorks and others. |
| `.sc` | Source | Native SolidCraft project with the full parametric history. |

3MF is the modern replacement for STL (carries units, smaller files) and is a good addition later. STEP stays the right format for sharing editable designs.

STL parts are exported in their assembled position. Orient them in your slicer.

`tools/build-models.py` is the only way models are produced: it opens each source with `solidcraft-cli`, exports every part to the folder above and then runs `tools/build-part-meta.py`. A source named after a Launcher in the `LAUNCHERS` table of that script is a Launcher; any other source is a Vor design with the four bodies `Axis`, `Rotor`, `Socket` and `Spacer`.
