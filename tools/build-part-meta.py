"""Write or refresh the geometry block of each Vor part's JSON (models/vor/<type>/<design>/<type>.json).

For every part it measures the STL (volume, bounding box) and extracts the outer silhouette as a
half profile of (radius, z) points, in assembled coordinates, which the website's assembler draws.
Hand-written keys (code, name, stats) are kept. Usage: python3 tools/build-part-meta.py [MODELS_DIR]
"""
import glob
import json
import os
import struct
import sys

import numpy as np

SLICES = 260
TOLERANCE_MM = 0.12

DEFAULTS = {
    "axis":   {"ko": "액시스", "stats": {"attack": 2, "defense": 3, "stamina": 7, "balance": 6}},
    "rotor":  {"ko": "로터",   "stats": {"attack": 7, "defense": 6, "stamina": 4, "balance": 5}},
    "socket": {"ko": "소켓",   "stats": {"attack": 1, "defense": 4, "stamina": 5, "balance": 6}},
    "spacer": {"ko": "스페이서", "stats": {"attack": 1, "defense": 5, "stamina": 6, "balance": 7}},
}
ABBREVIATION = {"axis": "AX", "rotor": "RT", "socket": "SK", "spacer": "SP"}
# The number in a part code. It is never reused or changed, so that a printed part keeps its name.
DESIGN_NUMBER = {"vortex": 1, "vyrn": 2, "neurak": 3, "horix": 4}


def read_stl(path):
    with open(path, "rb") as handle:
        data = handle.read()
    count = struct.unpack("<I", data[80:84])[0]
    record = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("attr", "<u2")])
    triangles = np.frombuffer(data, dtype=record, count=count, offset=84)["v"]
    return triangles.astype(np.float64)


def volume(tri):
    a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    return abs(float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6.0))


def silhouette(tri):
    zmin, zmax = tri[:, :, 2].min(), tri[:, :, 2].max()
    heights = np.linspace(zmin + 0.01, zmax - 0.01, SLICES)
    edges = [(0, 1), (1, 2), (2, 0)]
    points = []
    for h in heights:
        radii = []
        for i, j in edges:
            p, q = tri[:, i], tri[:, j]
            crossing = (p[:, 2] - h) * (q[:, 2] - h) < 0
            if not crossing.any():
                continue
            p, q = p[crossing], q[crossing]
            t = (h - p[:, 2]) / (q[:, 2] - p[:, 2])
            x = p[:, 0] + (q[:, 0] - p[:, 0]) * t
            y = p[:, 1] + (q[:, 1] - p[:, 1]) * t
            radii.append(np.hypot(x, y))
        if radii:
            points.append((float(np.concatenate(radii).max()), float(h)))
    return simplify(points, TOLERANCE_MM)


def simplify(points, tolerance):
    """Douglas-Peucker."""
    if len(points) < 3:
        return points
    start, end = np.array(points[0]), np.array(points[-1])
    line = end - start
    norm = np.hypot(*line) or 1.0
    distances = [abs(line[0] * (p[1] - start[1]) - line[1] * (p[0] - start[0])) / norm for p in points[1:-1]]
    index = int(np.argmax(distances)) + 1
    if distances[index - 1] > tolerance:
        return simplify(points[: index + 1], tolerance)[:-1] + simplify(points[index:], tolerance)
    return [points[0], points[-1]]


def main(models="models"):
    for stl in sorted(glob.glob(os.path.join(models, "vor", "*", "*", "*.stl"))):
        folder = os.path.dirname(stl)
        part = os.path.splitext(os.path.basename(stl))[0]
        _, kind, design = os.path.relpath(folder, models).split(os.sep)
        tri = read_stl(stl)
        profile = silhouette(tri)
        path = os.path.join(folder, part + ".json")
        meta = json.load(open(path, encoding="utf-8")) if os.path.exists(path) else {}
        defaults = DEFAULTS[kind]
        if "code" not in meta:
            if design not in DESIGN_NUMBER:
                sys.exit(f"{design}: give it a number in DESIGN_NUMBER of tools/build-part-meta.py")
            meta["code"] = f"VG-{ABBREVIATION[kind]}-{DESIGN_NUMBER[design]:02d}"
        meta.setdefault("name", {"en": f"{design.capitalize()} {kind.capitalize()}", "ko": f"{design.capitalize()} {defaults['ko']}"})
        meta.setdefault("stats", defaults["stats"])
        meta["geometry"] = {
            "volume_mm3": round(volume(tri), 1),
            "z_min": round(float(tri[:, :, 2].min()), 2),
            "z_max": round(float(tri[:, :, 2].max()), 2),
            "max_radius": round(float(np.hypot(tri[:, :, 0], tri[:, :, 1]).max()), 2),
            "profile": [[round(r, 2), round(z, 2)] for r, z in profile],
        }
        with open(path, "w", encoding="utf-8") as handle:
            json.dump(meta, handle, ensure_ascii=False, indent=1)
            handle.write("\n")
        print(path, len(profile), "points,", meta["geometry"]["volume_mm3"], "mm3")


if __name__ == "__main__":
    main(*sys.argv[1:2])
