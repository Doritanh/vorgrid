"""Write the data files the website reads, next to the site itself.

- manifest.json: the repository file list, in the shape of the GitHub git/trees API. The website
  reads the live GitHub API first and falls back to this file when the API is rate limited.
- parts.json: every part description (models/**/*.json) keyed by its repository path.
- meshes/: the light 3D mesh of every Vor part (models/vor/**/*.stl), drawn by the website (see web_mesh.py).

Usage: build-manifest.py <output-directory>
"""
import json
import os
import subprocess
import sys

from web_mesh import web_mesh


def build_tree():
    listing = subprocess.run(
        ["git", "ls-tree", "-r", "-l", "-z", "HEAD"],
        check=True, capture_output=True, text=True,
    ).stdout
    tree = []
    for line in filter(None, listing.split("\0")):
        meta, path = line.split("\t", 1)
        _mode, kind, _sha, size = meta.split()
        tree.append({"path": path, "type": kind, "size": int(size) if size != "-" else 0})
    return {"tree": tree}


def build_parts():
    parts = {}
    for folder, _dirs, files in os.walk("models"):
        for name in files:
            if name.endswith(".json"):
                path = os.path.join(folder, name)
                with open(path, encoding="utf-8") as handle:
                    parts[path.replace(os.sep, "/")] = json.load(handle)
    return parts


def write_meshes(directory):
    for folder, _dirs, files in os.walk(os.path.join("models", "vor")):
        for name in files:
            if name.endswith(".stl"):
                source = os.path.join(folder, name)
                target = os.path.join(directory, "meshes", os.path.relpath(source, "models")[: -len(".stl")] + ".vgm.gz")
                os.makedirs(os.path.dirname(target), exist_ok=True)
                with open(target, "wb") as handle:
                    handle.write(web_mesh(source))


def write(directory, name, data):
    with open(os.path.join(directory, name), "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, separators=(",", ":"))


def main(directory):
    os.makedirs(directory, exist_ok=True)
    write(directory, "manifest.json", build_tree())
    write(directory, "parts.json", build_parts())
    write_meshes(directory)


if __name__ == "__main__":
    main(sys.argv[1])
