"""Rebuild the whole models/ tree from the SolidCraft sources in sources/.

Every sources/<name>.sc is opened headless with solidcraft-cli and its parts are exported as STL (print)
and STEP (edit) to the folder the layout in docs/repository-layout.md expects:

- a Launcher listed in LAUNCHERS goes to models/launcher/<name>/<part>.*
- a Grid listed in GRIDS goes to models/grid/<name>/<part>.*
- any other source is a Vor design and goes to models/vor/<axis|rotor|socket|spacer>/<name>/<part>.*

Nothing in models/ is touched unless every export succeeded. The part descriptions (.json) are kept when
they exist; the geometry block of the Vor parts is refreshed by tools/build-part-meta.py at the end.

Usage: python3 tools/build-models.py [--sources DIR] [--models DIR] [--only NAME]... [--prune] [--no-meta]
"""
import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

# "fine" reproduces the mesh density of the STLs already published.
QUALITY = "fine"

VOR_PARTS = ("axis", "rotor", "socket", "spacer")

# The bearing is printed in place, so the race, the ring and the 26 rollers are exported as one object.
BEARING_BODIES = ["Outer race", "Bearing ring", "Roller"] + [f"Roller ({number})" for number in range(2, 27)]

# part file name -> (body in the source or list of bodies exported together, part code, English name, copies to print)
LAUNCHERS = {
    "base-launcher": {
        "housing": ("Housing", "VG-LN-01-01", "Housing", 1),
        "cover": ("Cover", "VG-LN-01-02", "Cover", 1),
        "rotor": ("Rotor", "VG-LN-01-03", "Rotor", 1),
        "double-gear": ("Double gear", "VG-LN-01-04", "Double gear", 1),
        "rack": ("Rack", "VG-LN-01-05", "Rack", 1),
        "pawl": ("Pawl", "VG-LN-01-06", "Pawl", 1),
        "hook-holder": ("Hook holder", "VG-LN-01-07", "Hook holder", 1),
        "bearing": (BEARING_BODIES, "VG-LN-01-08", "Bearing", 1),
    },
}

# Same table for the Grid: part file name -> (body, part code, English name, copies to print).
GRIDS = {
    "base-grid": {
        "block": ("Block", "VG-GR-01-01", "Block", 4),
        "key": ("Key", "VG-GR-01-02", "Key", 12),
    },
}

# part -> bodies printed together in several colours. They go into one 3MF object with one part per body, so a slicer
# loads a single object and each part can be given its own filament (the STL and STEP of the part keep its own body).
MULTICOLOR = {
    "base-launcher": {"cover": ["Cover", "Logo VOR", "Logo GRID", "Logo shadow"]},
}


def parts_of(source):
    """Yield (path under models/ without extension, body name, description to create when missing)."""
    name = os.path.splitext(os.path.basename(source))[0]
    for kind, table in (("launcher", LAUNCHERS), ("grid", GRIDS)):
        if name in table:
            for part, (body, code, label, quantity) in table[name].items():
                description = {"code": code, "name": {"en": label}}
                if quantity > 1:
                    description["quantity"] = quantity
                yield f"{kind}/{name}/{part}", body, description
            return
    for part in VOR_PARTS:
        yield f"vor/{part}/{name}/{part}", part.capitalize(), None


def bodies_of(body):
    return list(body) if isinstance(body, (list, tuple)) else [body]


def export_source(source, parts, stage):
    steps = []
    for target, body, _ in parts:
        base = os.path.join(stage, target)
        os.makedirs(os.path.dirname(base), exist_ok=True)
        steps.append({"command": "file.export_stl", "params": {"path": base + ".stl", "bodies": bodies_of(body), "quality": QUALITY}})
        steps.append({"command": "file.export_step", "params": {"path": base + ".step", "bodies": bodies_of(body)}})
    multicolor = MULTICOLOR.get(os.path.splitext(os.path.basename(source))[0], {})
    for part, bodies in multicolor.items():
        base = os.path.join(stage, "launcher", os.path.splitext(os.path.basename(source))[0], part)
        steps.append({"command": "file.export_3mf", "params": {"path": base + ".3mf", "bodies": bodies, "quality": QUALITY}})
    script = os.path.join(stage, os.path.basename(source) + ".steps.json")
    report = os.path.join(stage, os.path.basename(source) + ".report.json")
    with open(script, "w", encoding="utf-8") as handle:
        json.dump(steps, handle)
    run = subprocess.run(["solidcraft-cli", "run", script, "--in", source, "--results", "--quiet", "--json-out", report],
                         capture_output=True, text=True)
    if run.returncode != 0:
        sys.exit(f"{source}: solidcraft-cli failed\n{run.stderr.strip()}")
    with open(report, encoding="utf-8") as handle:
        replies = json.load(handle)
    count = 2 * len(parts)
    for (target, body, _), (stl, step) in zip(parts, zip(replies[0:count:2], replies[1:count:2])):
        if stl.get("skipped") or step.get("skipped"):
            sys.exit(f"{source}: bodies {bodies_of(body)} of {target} were not exported ({stl.get('skipped') or step.get('skipped')})")
    for target, _, _ in parts:
        for extension in (".stl", ".step"):
            path = os.path.join(stage, target + extension)
            if not os.path.isfile(path) or os.path.getsize(path) == 0:
                sys.exit(f"{source}: {path} was not written")
    for part in multicolor:
        path = os.path.join(stage, "launcher", os.path.splitext(os.path.basename(source))[0], part + ".3mf")
        if not os.path.isfile(path) or os.path.getsize(path) == 0:
            sys.exit(f"{source}: {path} was not written")
        merge_into_one_object(path)


def merge_into_one_object(path):
    """Turn the objects of a 3MF into the parts of one object, so a slicer loads them together and not one by one."""
    with zipfile.ZipFile(path) as archive:
        entries = [(info, archive.read(info.filename)) for info in archive.infolist()]
    rewritten = []
    for info, data in entries:
        if info.filename == "3D/3dmodel.model":
            text = data.decode("utf-8")
            ids = re.findall(r'<object id="(\d+)"', text)
            if len(ids) < 2:
                sys.exit(f"{path}: expected one object per body, found {len(ids)}")
            whole = max(map(int, ids)) + 1
            components = "".join(f'<component objectid="{number}"/>' for number in ids)
            text = text.replace("</resources>", f'<object id="{whole}" type="model" name="Cover and logo"><components>{components}</components></object></resources>', 1)
            text = re.sub(r"<build>.*?</build>", f'<build><item objectid="{whole}"/></build>', text, count=1, flags=re.S)
            data = text.encode("utf-8")
        rewritten.append((info, data))
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        for info, data in rewritten:
            archive.writestr(info.filename, data)


def write_description(path, description):
    if os.path.exists(path) or description is None:
        return
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(description, handle, ensure_ascii=False, indent=1)
        handle.write("\n")


def prune(models, kept):
    # Written by hand: no source produces it.
    kept = kept | {os.path.join("vor", "designs.json")}
    for folder, _dirs, files in os.walk(models, topdown=False):
        for name in files:
            path = os.path.join(folder, name)
            if os.path.splitext(name)[1] in (".stl", ".step", ".3mf", ".json") and os.path.relpath(path, models) not in kept:
                print("remove", path)
                os.remove(path)
        if folder != models and not os.listdir(folder):
            os.rmdir(folder)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--sources", default="sources")
    parser.add_argument("--models", default="models")
    parser.add_argument("--only", action="append", default=[], help="rebuild only this source (name without .sc)")
    parser.add_argument("--prune", action="store_true", help="delete model files no source produces any more")
    parser.add_argument("--no-meta", action="store_true", help="skip tools/build-part-meta.py")
    arguments = parser.parse_args()
    if not shutil.which("solidcraft-cli"):
        sys.exit("solidcraft-cli not found in PATH")
    sources = [s for s in sorted(glob.glob(os.path.join(arguments.sources, "*.sc")))
               if not arguments.only or os.path.splitext(os.path.basename(s))[0] in arguments.only]
    if not sources:
        sys.exit("no source to build")

    models = os.path.abspath(arguments.models)
    produced = {}
    with tempfile.TemporaryDirectory() as stage:
        for source in sources:
            parts = list(parts_of(source))
            print(f"{source}: {len(parts)} parts")
            export_source(os.path.abspath(source), parts, stage)
            produced.update({target: description for target, _, description in parts})
        for target, description in produced.items():
            destination = os.path.join(models, target)
            os.makedirs(os.path.dirname(destination), exist_ok=True)
            for extension in (".stl", ".step", ".3mf"):
                if os.path.isfile(os.path.join(stage, target + extension)):
                    shutil.move(os.path.join(stage, target + extension), destination + extension)
            write_description(destination + ".json", description)

    kept = {target + extension for target in produced for extension in (".stl", ".step", ".3mf", ".json")}
    if arguments.prune:
        prune(models, kept)
    if not arguments.no_meta:
        subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "build-part-meta.py"), models],
                       check=True)


if __name__ == "__main__":
    main()
