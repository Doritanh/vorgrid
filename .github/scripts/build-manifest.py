"""Write manifest.json: the repository file list, in the shape of the GitHub git/trees API.

The website reads the live GitHub API first and falls back to this file when the API
is rate limited. Usage: build-manifest.py <output-path>
"""
import json
import subprocess
import sys


def main(output):
    listing = subprocess.run(
        ["git", "ls-tree", "-r", "-l", "-z", "HEAD"],
        check=True, capture_output=True, text=True,
    ).stdout
    tree = []
    for line in filter(None, listing.split("\0")):
        meta, path = line.split("\t", 1)
        _mode, kind, _sha, size = meta.split()
        tree.append({"path": path, "type": "blob" if kind == "blob" else kind, "size": int(size) if size != "-" else 0})
    with open(output, "w", encoding="utf-8") as handle:
        json.dump({"tree": tree}, handle, separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1])
