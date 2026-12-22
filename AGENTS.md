# Agent guide

Vorgrid is a set of modular spinning tops (Vors) and their Launcher, designed to be 3D printed. Read the vocabulary in [README.md](README.md) and the layout in [docs/repository-layout.md](docs/repository-layout.md) first. Known problems are tracked in [docs/audit.md](docs/audit.md).

## Design rules

1. **Everything is 3D printed.** A Vor and the Launcher must be playable with printed parts only. No bearing, ball, spring, screw, magnet, rubber or any other bought part. A function that usually needs one is solved with printed geometry (printed rollers, flexures, snap fits, bayonets).
2. **Print without supports, as far as possible.** Every part must have a documented print orientation and print in it without support material. If a feature cannot avoid one, redesign it first and document the exception in the part's section of [docs/audit.md](docs/audit.md).

### Support-free checklist

- Overhangs stay at or under 45° from vertical. Replace a rounded or flat underside by a 45° chamfer, a teardrop or a cone.
- A bridge (flat underside between two supports) stays under about 8 mm. Prefer a cone or a teardrop roof for round holes.
- The face on the bed is flat and large enough to stand a tall part up. No point or sharp edge on the bed: flatten it. Fillets and rounds on the bed-side edge are replaced by a 45° chamfer.
- Walls are at least 1.2 mm (three perimeters of a 0.4 mm nozzle). Details thinner than that must be avoided or thickened.
- Moving or mating parts keep the clearances in use today (radial 0.15 mm for shafts, 0.2 mm for keys and sockets, 0.1 mm axial). The bayonet is tighter: radial 0.07 mm on the pin and 0.1 mm on the lugs, with a 45° chamfer (`bayonet_chamfer`) on the pin tips and the female mouths. Change them only after a test print and say so in the PR.
- Parts that touch each other print in one piece when they never separate, and as separate parts otherwise. A part with a moving fit is never printed fused to its mate.

## Modelling rules (SolidCraft)

- Work in the `.sc` files of `sources/`, then export STL and STEP to `models/`. A part is never edited in its STL or STEP.
- Everything is parametric. A size that must follow another is an expression, never a typed number. Every sketch ends at degrees of freedom 0 (`sketch.solve` reports it). Name every feature and every parameter.
- Delete a feature instead of suppressing it when it is dead history. A suppressed feature is only kept while a decision is pending.
- Constrain a sketch with `sketch.auto_constrain` (tolerance 1e-6 mm and 1e-4 deg). If re-solving it makes a later feature fail, fix its curves instead (`sketch.constraint.fix`): the `Wing fillets` of Vyrn is that sensitive.
- Interfaces are shared by all designs: the bayonet (`bayonet_*`), the keys (`key_*`), the hook windows (`window_*`) and the bowl (`bowl_radius`) keep the same values in every Vor design, because the builder mixes parts of different designs. Change an interface in every design in the same PR.
- After each stage run `measure` and compare volume and bounding box with the numbers you computed. A cut that leaves the volume unchanged has missed.
- Check the print rules on the exported STL, not only on the model: overhang area per orientation, bed contact, watertightness.

## Language and naming

- Everything is English: README, docs, PR descriptions, comments, commit messages, and the parameters, features, sketches and bodies of the `.sc` files. Use the vocabulary of the README: Vor, Axis, Rotor, Socket, Spacer, Launcher, Grid.
- Parameters are `<part>_<quantity>` in snake_case (`rotor_radius`, `bayonet_lug_count`). Features are a short English phrase, a sketch is its feature's name followed by `profile`. Names must be unique among features.
- A rename is done across all `.sc` files at once, never one file at a time. Rename through the commands (`parameters.rename`, `timeline.rename`, `body.rename`), which update the references. A body that only exists in the middle of the timeline is renamed after rolling the history back to where it exists (`timeline.roll_to`).
- Comments explain why (a business rule, a workaround, a trade-off), never what.

## Tools

- `python3 tools/build-models.py` rebuilds `models/` from `sources/` (needs `solidcraft-cli`). Run it after saving a source; it leaves `models/` untouched if any export fails. Add `--prune` to delete files no source produces any more.
- `python3 tools/check-printability.py [STL...]` reports watertightness, bed contact, bridges and overhangs per orientation. Run it on the parts you changed.
- A new Launcher is registered in the `LAUNCHERS` table of `tools/build-models.py` (body name, code, name, copies to print). A new Vor design takes a number in the `DESIGN_NUMBER` table of `tools/build-part-meta.py` (its part codes): name its source after the design and keep the four bodies `Axis`, `Rotor`, `Socket` and `Spacer`.

## Repository process

- Never commit, branch or push unless the person asks in that message.
- Conventional Commits for titles and commit messages. One logical change per commit, one coherent set of changes per PR, with a clear description and how to test it.
- Do not rewrite a commit that a human has reviewed. Add new commits on top.
- A change to a design updates its `.sc` and its STL, STEP and `.json` together, through `tools/build-models.py`; the website reads the result.
- The STL of a Vor part is exported in its assembled position because the website builder draws it from there. Print orientations are documented per part instead (see [docs/audit.md](docs/audit.md)).
- Everything in this repository stays free and open source, see [LICENSING.md](LICENSING.md).
- A new library is introduced in a recent version with no pending security issue, and checked against the Doctrine Tech Radar.
