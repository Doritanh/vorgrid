"""Write the data files the website reads, next to the site itself.

- manifest.json: the repository file list, in the shape of the GitHub git/trees API. The website
  reads the live GitHub API first and falls back to this file when the API is rate limited.
- parts.json: every part description (models/**/*.json) keyed by its repository path.

Usage: build-manifest.py <output-directory>
"""
import json
import os
import subprocess
import sys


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


def write(directory, name, data):
    with open(os.path.join(directory, name), "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, separators=(",", ":"))


def main(directory):
    os.makedirs(directory, exist_ok=True)
    write(directory, "manifest.json", build_tree())
    write(directory, "parts.json", build_parts())


if __name__ == "__main__":
    main(sys.argv[1])
