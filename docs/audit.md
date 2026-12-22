# Audit

Audit of the models, sources, tooling and website as of 2026-12-14 (commit `c436c7b`), followed by a cleanup of the sources the same day. A second pass on 2026-12-22 (commit `17869ac`) checked it again and added findings 24 to 36, some of them fixed the same day. The rules are in [AGENTS.md](../AGENTS.md). Findings marked **Done** are fixed; the others are open.

## What holds

As of the second pass:

- The sources rebuild the 26 published STL byte for byte (with the fonts of `sources/fonts/`), and every STL is watertight.
- The 22 shared interface parameters (`bayonet_*`, `key_*`, `window_*`, `hook_count`, `bowl_radius`) are identical in the four Vor designs, so parts of different designs mix.
- No source has a suppressed feature or two features of the same name.
- The website uses no library, falls back to flat drawings without WebGL2, and no injection path from repository or API data was found.

## Method

- **STL**: with `tools/check-printability.py`, which reads every binary STL in `models/` and measured watertightness, volume and bounding box. For each part and each of the six axis-aligned orientations, summed the area of downward faces that are not on the bed: **flat** (a bridge, normal within 8° of straight down) and **sloped** (more than 46° from vertical, so exact 45° faces are not counted).
- **Sources**: read the three `.sc` files (features, parameters, sketches) and, for `vyrn.sc`, the live design in SolidCraft.
- **Sync**: compared the volumes of the Vyrn STLs with the live design (differences under 1 mm³, so they are in sync).
- **Not checked**: wall thickness, clearances on a real print, and the fit of the Vors in the Launcher. Neither pass test printed anything; prints reported by the author are noted in the findings.
- **Second pass**: rebuilt the six sources into a temporary folder and compared the STL, ran `tools/check-printability.py`, compared the parameters read from the `.sc` files, and reviewed the website code and GitHub settings. The website was only run in Chrome, without a real screen reader.

## Result for the rules

| Rule | Result |
|------|--------|
| Only printed parts | **Met.** No bought part is active in any design. The Launcher history still contains a 6807-2RS bearing, steel balls and a leaf spring, all suppressed and replaced by printed rollers and flexures (deleted in the cleanup, findings 9 and 10). |
| Print without support | **Mostly met.** Every part has an orientation with little or no overhang (table below). Remaining problems are listed as findings 1 and 3 to 5. |

## Print orientation per part

"Up" is the direction of +Z of the exported STL, which is the assembled position. Overhang is measured at 46° and over, in mm². Bed is the flat contact area.

| Part | Print with | Bed | Flat overhang | Sloped overhang | Verdict |
|------|-----------|-----|---------------|-----------------|---------|
| Vor / Rotor Vortex | as exported | 1160 | 0 | 0 | OK |
| Vor / Rotor Vyrn | as exported | 1267 | 67 | 2 | OK, body and three wings printed in place; the bridges are the hinges (finding 38) |
| Vor / Rotor Neurak | as exported | 1188 | 0 | 0 | OK, hub and free ring printed in place (finding 23); added after this audit |
| Vor / Socket Vortex | flipped (top down) | 732 | 0 | 69 | OK, 1 mm round on the bed edge |
| Vor / Socket Vyrn | as exported | 669 | 150 | 0 | Bridges (finding 3) |
| Vor / Socket Neurak | as exported | 669 | 150 | 0 | Bridges (finding 3); added after this audit |
| Vor / Spacer Vortex | as exported | 232 | 35 | 0 | OK, 7.5 mm bridge (finding 3) |
| Vor / Spacer Vyrn | as exported | 232 | 35 | 0 | OK, 7.5 mm bridge (finding 3) |
| Vor / Spacer Neurak | as exported | 232 | 35 | 0 | OK, 7.5 mm bridge (finding 3); added after this audit |
| Vor / Axis Vortex | as exported | **0.1** | 0 | 4 | **Fix: needle point on the bed** (finding 1) |
| Vor / Axis Vyrn | as exported | 20 | 0.5 | 0 | OK, small bed, use a brim |
| Vor / Axis Neurak | as exported | 4.5 | 0 | 0 | OK, flat tip of 1.2 mm radius (`axis_tip_flat`), use a brim; added after this audit |
| Vor / Rotor Horix | as exported | 1223 | 0 | 0 | OK |
| Vor / Socket Horix | as exported | 669 | 150 | 0 | Bridges (finding 3) |
| Vor / Spacer Horix | as exported | 595 | 35 | 0 | OK, hub and wheel printed in place (finding 39), 7.5 mm bridge (finding 3) |
| Vor / Axis Horix | as exported | 4.5 | 0 | 0 | OK, flat tip of 1.2 mm radius (`axis_tip_flat`), use a brim |
| Vor / Rotor Tarask | as exported | 1602 | 0 | 0 | OK |
| Vor / Socket Tarask | as exported | 669 | 151 | 0 | Bridges (finding 3) |
| Vor / Spacer Tarask | as exported | 576 | 35 | 0.1 | OK, 7.5 mm bridge (finding 3) |
| Vor / Axis Tarask | as exported | 4.5 | 0 | 0 | OK, flat tip of 1.2 mm radius (`axis_tip_flat`), use a brim |
| Launcher / Housing | as exported | 4178 | 0 | 0 | OK |
| Launcher / Cover | flipped | 5149 | 918 | 238 | OK, 1.5 mm round on the bed edge (finding 4); the bridge is the logo recess, which `cover.3mf` fills with its inlays |
| Launcher / Rotor | as exported | 523 | 29 | 0 | OK |
| Launcher / Double gear | flipped | 1290 | 0 | 0 | OK |
| Launcher / Rack | as exported | 1791 | 0 | 4 | OK |
| Launcher / Hook holder | flipped | 319 | 21 | 2 | OK |
| Launcher / Pawl | as exported | 133 | 0 | 0 | OK |
| Launcher / Bearing (race, ring, 26 rollers) | as exported | 715 | 0.1 | 0 | OK, printed in place (findings 21 and 22) |
| Grid / Block | as exported | 2894 | 13874 | 0 | OK, the bridges are the roofs of the cavity under the playing surface, each 7.0 mm wide between two ring ribs and leaning at most 7 deg, and the 8 mm roofs of the key pockets; added after this audit |
| Grid / Key | as exported | 101 | 0 | 0 | OK, a flat double dovetail 2.9 mm high; added after this audit |

All STLs are watertight (no open or non-manifold edge).

## Findings

### Support and print

1. **Vortex Axis ends in a point.** The tip radius is 0.17 mm, so the first layer has no area to stick to. Give it a small flat, as the other three Axes have (`axis_tip_flat`). Printing it upside down needs 248 mm² of support under the shelf at z = -6. Open.
2. **Vyrn Rotor has a 3 mm round on its bottom edge** (`rotor_conge`). The first millimetre of the round is more than 45° and is the 223 mm² of sloped overhang. The Vortex Rotor has the feature `Rotor chanfrein dessous` for this; the Vyrn file does not. Done: the redrawn Rotor (finding 38) has a 45° bevel.
3. **Flat roofs and lips (bridges).** The female bayonet bore of the Socket and the Spacer ends in a flat roof of 7.5 mm diameter (35 mm² each). The hook windows of the Socket have two flat undercuts (60 and 56 mm²) that are the lip the Launcher hooks under. They are short bridges (span not measured) and acceptable if the slicer bridges them well. A cone or teardrop roof removes the bore bridges.
4. **Rounds on the bed side** (Vortex Socket `socket_conge` 1 mm): small, a 45° chamfer is cleaner. The round of the Vyrn Axis tip is gone with its redesign.
5. **Exported orientation is the assembled one**, so four parts (Vortex Socket, Launcher Cover, Double gear, Hook holder) must be flipped by the user. The README only says "orient them in your slicer". The website builder reads the assembled position from the STL, so changing the export orientation needs a separate field (for example `print_orientation` in the part's `.json`) or a separate print file.
6. **Thin features not checked.** Vyrn and Horix have raised details under 1.2 mm (the horn tips of the Vyrn Socket, about 0.65 mm; the gear teeth of the Horix Socket, about 0.7 mm) and engravings 0.5 to 1.1 mm wide, to confirm with a print. Open.

### Sources

7. **Sketches were not fully constrained. Done.** All 65 under-constrained sketches (11 in `vyrn.sc`, all 54 in `base-launcher.sc`) now have 0 degrees of freedom, with the volume of every body unchanged. They were constrained with `sketch.auto_constrain` (tolerance 1e-6 mm, 1e-4 deg), which adds numeric dimensions named `k1`, `k2`, and so on. The sketches are constrained, not parametric: `base-launcher.sc` has few user parameters, so the Launcher does not follow a change of a Vor interface. The gear teeth are now parametric: the sketches of the Rotor, pinion and large gear teeth and of the Rack teeth are built from `gear_pressure_angle`, `gear_flank_relief`, `gear_root_depth`, and `<gear>_module`, `<gear>_teeth`, `<gear>_tip_radius`, and so on, as involute flanks, and their patterns use the tooth counts and the Rack pitch (`pinion_module` times pi, so the Rack still meshes with the pinion). Compared with the numeric profiles they replace, the volume of the Rotor changes by -0.04 mm3, of the Double gear by -2.2 mm3 and of the Rack by +0.03 mm3, and the clearances between the gears stay at 0.19 to 0.21 mm; this was checked in the model but not with a test print. The auto-generated dimensions are still there in the other sketches (155 left, mostly the rollers, hooks and grooves). Two Vyrn sketches, `Attack blade profile` and `Wing envelope profile`, have their curves fixed instead, because re-solving them moves the geometry by 1e-8 mm and makes the `Wing fillets` feature fail. These two sketches and that feature are gone since Vyrn was redrawn (finding 38).
8. **Skipped fillet edges. Done.** `Wing fillets` skipped 8 edges and `Talon fillets` 1, because their faces are tangent. Both features are gone since Vyrn was redrawn (finding 38).
9. **Dead history. Done.** The 4 suppressed features of `vortex.sc` and `vyrn.sc` and the 125 of `base-launcher.sc` were deleted, with the 3 hub and tube parameters only they used. No active feature depended on them. Their sketches were left behind, so 21 more unused sketches of `base-launcher.sc` (among them the old `Housing outline` and `Cover outline`, replaced by the `T` outlines) were deleted afterwards. One stale name, `Ressort cliquet`, remains in the saved list of hidden bodies of `base-launcher.sc`; SolidCraft has no command to remove it and it does nothing.
10. **The Launcher history named purchased parts. Done.** `Roulement 6807-2RS (achete)`, `Billes` and `Ressort lame` were deleted with the rest of the suppressed features.
11. **The designs are forks of Vortex.** `vyrn.sc`, `neurak.sc`, `horix.sc` and `tarask.sc` are `vortex.sc` plus their own features (and without `Rotor underside chamfer`). The shared interface parameters are identical today (no difference in the common user parameters), which the builder needs. Nothing enforces it, so one edit in one file breaks the compatibility without a warning. Open.
12. **Design names. Done.** The designs are named `Vortex`, `Vyrn` and `Base Launcher` (the root component), as the repository does.
13. **Anonymous parameters.** Sketch dimensions appear as `d31` to `d125` and, since the constraints, `k1` to `k80` in each sketch. They are driven by named parameters or are plain numbers, so this is cosmetic. Open.

### Naming and language

14. **French in the sources. Done.** All user parameters, features, sketches and bodies of the three sources are now English and follow the README vocabulary, including the names kept inside the features. Parameters keep a `<part>_<quantity>` form (`rotor_radius`, `bayonet_lug_count`), the interface ones are prefixed `bayonet_`, `key_`, `window_`.
15. **Vocabulary. Open question.** The Launcher features marked `T` (`T housing`, `T pawl spring`, `T clamp rib 1a`) come from a redesign whose name was not documented; the meaning of `T` was kept as is and should be spelled out or dropped.

### Repository and tooling

16. **Repository weight.** Open. `vyrn.sc` is 9 MB (26 MB before its redesign) and `base-launcher.sc` is 8 MB, both binary zip files that change completely at each save. `.git` is already 91 MB with objects not yet packed. Each commit of `vyrn.sc` adds about 9 MB. `cache/bodies.bin` and `cache/preview.bin` inside the `.sc` appear to hold derived data; check whether they can be left out of the saved file. At the second pass the history held 285 MB after 25 commits (162 MB of STL, 110 MB of `.sc`) and `bearing.stl` alone was 38 MB. Git LFS would break the downloads of the website as it is, since `raw.githubusercontent.com` serves the pointer file.
17. **Placeholder stats.** Open. The `stats` in the Vor `.json` files are starter values from `DEFAULTS` in `tools/build-part-meta.py`, or estimates set by hand for the role of a design. None is measured. For example the Sockets of Vortex and Vyrn have the same stats. They show on the website as if they were measured.
18. **`tools/` was missing from the licence table** in `LICENSING.md`. Done: it is listed as code (MIT).
19. **The pawl STL has 674 triangles. Open.** (the others have 18 000 to 176 000). It is a flat part and probably fine, but check its curved edges.

20. **The Cover slides on. Done:** test printed, it works (reported by the author on 2026-12-22). The Cover is no longer pressed on from above: it slides along the Housing from the front towards the rear. Its two long skirts carry a continuous 45° rail (`cover_rail_depth`, 0.8 mm) that runs in a groove of the Housing wall (`housing_groove_depth`, 0.8 mm, which leaves 1.2 mm of the 2 mm wall), open at the front. The rail overlaps the wall by 0.68 mm (rail depth minus `cover_clearance`), so the skirt has to spread that far to let the Cover lift off. The rail locks the Cover vertically (it can lift by `cover_rail_flank_gap`, 0.1 mm, before the rail meets the groove) and the skirt has to spread to let it out. The first peg and bead versions failed (loose Cover, then pegs broken in their columns), so the columns, the pegs and the snap beads are gone. The Cover keeps its front skirt (the end it arrives with last) and loses its rear skirt and the rear corners of its roof. In their place the Housing is raised at the rear: a band as thick as the skirt (`housing_flare_width`) up to the rim, and a cap as thick as the roof (`cover_roof_thickness`) above it, so the rear looks like the front. The roof stops against the cap and the skirt ends against the band, each with `cover_slide_gap` (0.15 mm) of play. The Cover skirt starts at the top of the Rack passage (`rack_slot_roof_z`, so `cover_skirt_height` is 5.5 mm now) because the Rack bar crosses the Housing sideways and the Cover has to slide over it; the Housing flare follows up to `housing_shoulder_z`. The roof is 3 mm thick so the Cover can carry two slots open to the rear that let it slide over what stands above the Housing rim: the tip of the Double gear axle (`pinion_axle_x`, `cover_axle_slot_radius`, `cover_axle_slot_top_z`, 1.4 mm of roof left over it) and the Rotor pivot (`cover_pivot_slot_radius`, `cover_pivot_slot_height`, 1.5 mm left over it). Both slots are closed on the front side, which is the side the Rack pushes the axle towards, Checked in the model by moving the Cover 0.3, 4, 10, 30, 50 and 84 mm out: no interference with the Housing, the Rack, the Pawl, the Rotor or the Double gear, apart from the clip hook below; 0.2 mm further in it hits the stops; lifted 0.15 mm it meets the rail groove. The Cover is kept from sliding out by a clip at the front: a tongue cut in the roof (`cover_clip_width`, `cover_clip_thickness`, `cover_clip_anchor_x`, `cover_clip_slit`) with a hook under its free end (`cover_clip_depth`, `cover_clip_hook_width`). The hook drops behind the inside face of the front wall of the Housing when the Cover reaches its stop (`cover_clip_gap` of play), and holds the Cover against sliding forward. On the way in, the hook rides up a ramp cut in the top of the wall (`cover_clip_ramp_angle`, feature `Housing clip ramp`) and lifts the tongue about 0.9 mm. On the way out, the hook face (`cover_clip_face_angle`) lifts it again when the Cover is pulled, so there is no release button. The tongue bends along the printed layers and is thinned from 3 mm to `cover_clip_thickness` by a pocket that tapers at 45° towards its root to spread the strain. Checked in the model: with the Cover lifted 0.95 mm the hook crosses the wall at every offset with no interference; without the lift it overlaps the wall, so the lift is needed. Estimated, not measured: about 4 N to lift the hook, 5 to 6 N to push the Cover in and 15 to 20 N to pull it out (friction 0.3), with a strain near 0.8 %. A steeper `cover_clip_face_angle` holds harder, but above about 65° friction can lock it. A thicker `cover_clip_thickness` or a shorter tongue (larger `cover_clip_anchor_x`) is stiffer. Remove it by pulling the Cover forward; there is no grip yet. The Rotor pivot slot has no gate: the pivot keeps a clearance of 0.3 mm on both sides and at the closed front end, which takes the push of the Double gear, and it only meets the open rear side after moving back by about 2.5 mm. The print covers the rail, whose 45° face is the steepest that prints without support, and its 0.1 mm play. The Rack passage is open from its floor (`rack_slot_floor_z`) to the rim in the Housing wall, and the Housing outline is a rounded rectangle (`housing_front_x`, `housing_rear_x`, `housing_corner_radius`). The two spring seats of the Pawl run back to the rear wall as ribs (`spring_seat_front_x`, `spring_seat_wall_overlap`) so a hard stop on the Rack does not snap them off the platform; the Pawl spring has no travel stop yet, so its flex is not limited.

21. **The Outer race is printed on its own. Done:** test printed, it works (reported by the author on 2026-12-22). The outer track of the bearing is a body of its own in `base-launcher.sc` (exported only inside the Bearing), printed with the ring and the rollers and dropped into the Housing from above, before the Double gear, the Rotor and the Cover. A flange at its top rests on a ledge of the Housing, so it cannot fall when the Launcher is held by its top (`race_flange_width`, `race_flange_thickness`). Three lugs (front and both sides) in three slots keep it from turning in either direction (`race_lug_width`, `race_key_clearance`); a fourth, at the rear, is left out because the pinion seat stands over it. Six crush ribs (`race_crush_rib_interference`, 0.1 mm) keep it from lifting out. The pinion seat is cut back around the race (`Race seat clearance`) so the race can pass; it keeps about 80 % of its bearing area under the Double gear. The V rib is the one the track always had, the Roller and the Bearing ring are unchanged. Validated values: 0.15 mm radial gap in the bore (`race_clearance`), 0.1 mm crush, 0.2 mm lug clearance, 0.2 mm between the race top and the floor top (`race_seat_gap`). The flange underside and the ledge of the Housing are 45° cones (the flange is a wedge, 1.2 mm at its edge and 2.2 mm at its root), and the underside of each lug is a 45° chamfer (`Race lug underside`) that continues the cone, so the Outer race prints upright without support. The cones are kept `race_ledge_gap` (0.1 mm) apart, and the lug underside is raised `race_lug_underside_offset` (0.06 mm) above the cone, because tangent or touching cones make the kernel boolean and the mesh export fail. If the crush is too loose or too tight, change `race_crush_rib_interference`.

22. **The Bearing is exported as one object. Open** for the size of its STL. `bearing.stl` and `bearing.step` hold the Outer race, the Bearing ring and the 26 Rollers in their assembled position (28 separate shells, 6146 mm³), so the whole bearing prints in place on one plate. The race, the ring and the roller are no longer exported one by one: open `sources/base-launcher.sc` to get a single one. Everything stands on the bed at z = -3, and the gaps between the rollers and the race or the ring are `bearing_clearance`, 0.15 mm (the V flanks are at 45°, so the radial gap there is 0.21 mm). The first print with 0.2 mm worked but the rollers were loose and slipped out, so the gap was reduced; the new value was test printed and works (reported by the author on 2026-12-22). It is tight for printing in place: a first layer that spreads (elephant foot) can weld a roller to a track. Free it by hand, or raise `bearing_clearance` (the roller radius and its groove follow). The STL is 40 MB (800 000 triangles) because each of the 26 rollers is meshed at the density of the other parts.

23. **Neurak is not test printed. Open.** Neurak is a Defense design (`sources/neurak.sc`, forked from `vortex.sc`, with identical shared interface parameters). Its Rotor is two bodies printed in place: the hub and a `Free ring` held on a 45° V rail (`ring_rail_depth`) with a gap of `ring_clearance` (0.25 mm), so the ring can turn on its own when it is hit. Three flexure tongues cut in the hub (`clutch_tongue`, `clutch_room`, `clutch_angle`) each carry a nub that rests in one of the `clutch_notch_count` notches of the ring: the ring follows the hub until a hit exceeds the holding torque, then clicks to the next notch. Estimated from beam theory, not measured: about 0.7 N per tongue at a `clutch_engagement` of 0.3 mm, about 0.08 N·m of holding torque and 0.2 % of strain. Untested: whether the 0.25 mm gap fuses on the first layer (use elephant foot compensation) or rattles, and the holding torque. Print the Rotor first. Raise `ring_clearance` if the ring stays fused, and `clutch_engagement` or `clutch_tongue` if it slips too easily. These are clearances of this design only; the shared ones are unchanged. The data ring spells NEURAK in ASCII binary on its 48 teeth (slot = 1, dot = 0, read clockwise).

### Second pass: Horix

24. **Horix Spacer overhang. Done.** 22 mm² of sloped overhang on the concave flare and its groove, and 39 mm² of bridge. The redrawn Spacer (finding 39) has no sloped overhang; the 35 mm² bridge left is the bayonet bore (finding 3).
25. **Horix Axis could not print without support. Done.** The tip was a ball resting on a point and the top of the concave flank leaned past 45°, for 158 mm² of overhang. The ball now stands on a flat (`axis_tip_flat`), the flank starts vertical and stops at 45°, and a 45° cone reaches the shoulder. The `Tip flank` cut and the `flank_*` and `axis_mid_*` parameters are gone. The volume goes from 1266 to 999 mm³. Not test printed. The Axis was redrawn since (finding 39).
26. **Horix was half integrated. Done.** Its root component, still named `horix4` at the second pass, is now `Horix`. Its parts were coded `VG-xx-00` and it was missing from the README and from this audit. It is design 04, and `tools/build-part-meta.py` now stops on a design without a number.

### Second pass: website

27. **STEP buttons did not download. Done.** GitHub serves a STEP as text, so the button opened a page of text, and every design saved the same file names (`rotor.stl`).
28. **3D views could stay blank or wrong. Done.** Cards left before their mesh arrived, a resized window, a lost WebGL context and a failed mesh load.
29. **Keyboard and screen reader. Open.** Each click in the builder rebuilds the slots and the focus is lost. The stats of a card are read without their values, the colours are announced as hex codes and the Korean text has no `lang="ko"`.
30. **Silent failures. Open.** The builder shows nothing when the parts list cannot be read, one malformed part `.json` takes down the catalog and the builder, and a GitHub API that hangs keeps `manifest.json` from being tried.
31. **Source files and downloads. Open.** No design is hidden any more, but `hiddenDesigns` only hides the parts: Info > Source files would still list the source of a hidden design. It also lists the font files as if they were sources, and "Download everything" weighs about 120 MB without saying so.
32. **Heavy meshes. Open.** The first load fetches 1.65 MB of meshes, denser than the display needs.
33. **Page metadata and motion. Open.** No favicon, no link preview, and the spinning Vor and the ticker stop only with the "reduce motion" setting.

### Second pass: project

34. **No check before publishing. Open.** The only workflow deploys and `main` is not protected. Nothing checks printability, the interface parameters, that `models/` matches `sources/`, the `.json` or the JavaScript, and `check-printability.py` fails only on a mesh that is not watertight. The interface parameters can be checked without SolidCraft, a `.sc` being a zip of JSON.
35. **Little help for a newcomer. Open.** No picture in the repository, no print settings, no assembly guide for the Launcher, no safety note (spinning plastic, small parts), no link to SolidCraft, and the NumPy requirement of the tools is not written down.
36. **Small inconsistencies. Open.** `LICENSE` names `site/` and `.github/` but not `tools/`, and GitHub shows the licence as "Other". [repository-layout.md](repository-layout.md) says the logo font is referenced by an absolute path while it is relative, and without the font the build succeeds with a different logo. The GitHub page has no website link or topics, and without releases a printed part cannot be matched to a version.

### Test prints

37. **The bayonet was too tight once printed. Done:** test printed, it works (reported by the author on 2026-12-22). Parts print flat, so the first layer of a female mouth spreads, and the pins had to be scraped. The pin tips and the female mouths of the four designs now have a 45° chamfer (`bayonet_chamfer`, 0.4 mm). A coupon with female bores of 2.82, 2.86 and 2.90 mm kept the bore in use, 2.82 mm: it fits well with PLA+ and PLA Basic (one of the Basic prints came out slightly tight). The `Female bore` feature still types that radius as `bayonet_bore_radius - 0.08 mm`, so the parameter alone does not give the bore.

### Redesign of Vyrn and Horix

Both designs were redrawn from `vortex.sc` on 2026-12-22, with identical shared interface parameters. Everything below was checked on the model and its exported STL, not on a print.

38. **The Vyrn wings: second hinge not test printed. Open.** Vyrn is an Attack design, a cyber wyvern. Three wings, printed in place in the Rotor, swing out by 32° under the centrifugal force until the neck stops on the pocket wall, and a hit folds them back. The first print failed: every wing came off and could not be put back. A 45° V ridge overlapped the socket by only 0.2 mm, and the socket opened wider (3.3 mm) than the knuckle (3 mm), so nothing captured it. Each knuckle now sits between two ears of the Rotor, on a 45° pivot cone below and under one above (`wing_cone_radius`), with `wing_gap` (0.3 mm) all round and `wing_z_gap` (0.4 mm) between flat faces. In the model the wing cannot be moved off its pivot without removing 0.6 mm of material from it, the gap around the pivot is at least 0.28 mm and the wings swing freely up to the stop. Open, they reach a radius of 30.4 mm, and the Rotor then touches the floor at 30° of tilt instead of 38°. Untested: whether the hinge fuses, whether the wings open, and how the pivots wear. Each neck and knuckle is printed 0.4 mm above the ear under it, so expect to twist a wing free once. The Morse ring on the Socket spells VYRN. The Axis runs on a 3.2 mm flat with three claws. These are clearances of this design only.
39. **The Horix escapement wheel is not test printed. Open.** Horix is a Stamina design, a cyber chronometer. Its Spacer is two bodies printed in place: the hub and a free wheel held on a 45° V rail (`wheel_rail_depth`) with a gap of `wheel_gap` (0.3 mm). The wheel touches the floor at 33° of tilt, before the Rotor at 40°, so the Vor should roll on it at the end of a game instead of scraping. Untested: whether the gap fuses, whether the wheel turns freely enough to roll, and whether it makes the Vor spin longer. Print the Spacer first. The hands of the Socket show nine o'clock (Hor. IX). The Axis is a fusee on a 1.2 mm flat. These are clearances of this design only.

### Tarask

40. **Tarask is not test printed. Open.** Tarask is a Defense design, a cyber tarasque, low and heavy so it spins long and gets under the others (`sources/tarask.sc`, forked from `vortex.sc`, with identical shared interface parameters). Its Socket carries a domed carapace (`socket_shell_height`) between three horned plates, its Rotor is 2 mm wider in radius (`rotor_radius`), with 12 fangs bevelled underneath and 12 spikes on top, its Spacer flares into a belly at 45° (`spacer_belly_radius`) and its Axis is short (`axis_height`). In solid PLA it weighs 27.6 g against 22 to 25 g for the others. Untested: whether the short Axis is easy to screw in, whether the fangs get under another Vor, and whether the dome clears the Launcher (about 2.5 mm to spare on the models).

## Suggested order

1. Finding 1 (the clear support problem), then `python3 tools/build-models.py`.
2. Findings 30 and 31 (what a visitor sees), then 29.
3. Finding 34 (checks on every push).
4. Finding 35 (print settings and assembly guide).
5. Finding 5 (decide where print orientation lives).
6. Finding 7 (turn the dimensions that matter into parameters, starting with the Launcher interfaces) and 15 (the `T` tag).
7. Test print the keys and hook windows to confirm their clearances (the bayonet is done, finding 37), then update the checklist in `AGENTS.md`.
8. Test print one Vyrn hinge, then its Rotor, the Horix Spacer and Tarask (findings 38 to 40).
