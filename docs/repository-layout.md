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
```

- `<design>` is the lowercase name of a Vor design (`vortex`, `vyrn`). Parts of different designs can be mixed in the builder.
- `<launcher>` is the lowercase kebab-case name of a Launcher (`base-launcher`). Other Launchers can be added next to it.
- `<part>` is a lowercase kebab-case English name such as `double-gear`.
- A part ships in files with the same base name: `.stl` (print) and `.step` (edit), plus an optional `.json` with its code, name and, for Vor parts, stats (`tools/build-part-meta.py` fills in the geometry).
- `quantity` in a part's `.json` tells how many copies to print (the Launcher roller is printed 26 times).
- Add `models/grid/...` the same way when the Grid models arrive.

## Formats

| Format | Role | Why |
|--------|------|-----|
| `.stl` | Print | Understood by every slicer. Mesh only, no units. |
| `.step` | Edit | ISO 10303 open standard. Exact curved surfaces, opens in FreeCAD, Fusion, Onshape, SolidWorks and others. |
| `.sc` | Source | Native SolidCraft project with the full parametric history. |

3MF is the modern replacement for STL (carries units, smaller files) and is a good addition later. STEP stays the right format for sharing editable designs.

STL parts are exported in their assembled position. Orient them in your slicer.
