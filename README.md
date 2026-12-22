# Vorgrid

Modular spinning tops to 3D print. Free and open source.

**Website and downloads: https://doritanh.github.io/vorgrid/**

## Vocabulary

- **Vor**: a modular spinning top (from *vortex*)
- **Axis**: the tip, touching the Grid
- **Socket**: the top, connecting the Vor to the Launcher
- **Rotor**: the middle part, between Axis and Socket, hitting the other Vors
- **Spacer**: the fourth part, between Rotor and Axis
- **Launcher**: the tool that spins a Vor up
- **Grid**: the arena where Vors fight

## Repository

| Path | Content |
|------|---------|
| `models/vor/{axis,rotor,socket,spacer}/<design>/` | Vor parts (designs: `vortex`, `vyrn`, `neurak`, `horix`, `tarask`), STL (print) and STEP (edit) |
| `models/launcher/<launcher>/` | Launcher parts (currently `base-launcher`), STL and STEP |
| `models/grid/<grid>/` | Grid parts (currently `base-grid`), STL and STEP |
| `sources/` | Native SolidCraft (`.sc`) design files with the full parametric history |
| `site/` | The GitHub Pages website (plain HTML, CSS and JS, no build step) |
| `tools/` | Scripts that rebuild `models/` from `sources/` and check that parts print without support |
| `docs/` | [Repository layout and file formats](docs/repository-layout.md) |

The website lists the downloads by reading this folder structure through the GitHub API. Add a part following the layout and it appears on the next deploy.

## Print notes

STL parts are exported in their assembled position; orient them in your slicer.

## Rebuild the models

```sh
python3 tools/build-models.py                 # sources/*.sc -> models/ (needs solidcraft-cli)
python3 tools/check-printability.py           # overhangs and bridges per print orientation
```

## Run the website locally

```sh
python3 .github/scripts/build-manifest.py site   # writes manifest.json, parts.json and the 3D meshes
python3 -m http.server --directory site 8000
```

## License

Models, sources and docs: [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt). Code: [MIT](LICENSE).
You may sell printed parts and your own compatible STL models; everything in this repository stays free and open source. Details in [LICENSING.md](LICENSING.md).
