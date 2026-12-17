"""Check that STL parts print without support material.

For every STL it reports watertightness, volume and bounding box, then for each of the six axis-aligned
orientations the area that touches the bed, the area of bridges (flat faces looking down, not on the bed)
and the area of overhangs steeper than the limit angle. The best orientation is the one with the least
bridge and overhang area. Exit status is 1 when a mesh is not watertight.

Usage: python3 tools/check-printability.py [--angle DEGREES] [STL...]   (default: every STL in models/)
"""
import argparse
import glob
import struct
import sys

import numpy as np

# Faces within this angle of straight down are bridges rather than slopes.
BRIDGE_TOLERANCE_DEG = 8.0
# A 45 degree face is exactly at the limit, so a hair of tolerance keeps it from counting as an overhang.
ANGLE_MARGIN_DEG = 1.0
BED_TOLERANCE_MM = 0.05

# Rotation that brings the named axis of the exported model to the vertical.
ORIENTATIONS = {
    "+Z up (as exported)": np.eye(3),
    "-Z up (flipped)": np.diag([1, -1, -1]),
    "+X up": np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]]),
    "-X up": np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]),
    "+Y up": np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]),
    "-Y up": np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]]),
}


def read_stl(path):
    with open(path, "rb") as handle:
        data = handle.read()
    count = struct.unpack("<I", data[80:84])[0]
    if 84 + count * 50 != len(data):
        sys.exit(f"{path}: not a binary STL")
    record = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("attr", "<u2")])
    return np.frombuffer(data, dtype=record, count=count, offset=84)["v"].astype(np.float64)


def open_edges(triangles):
    """Number of edges that are not shared by exactly two triangles."""
    _, inverse = np.unique(np.round(triangles.reshape(-1, 3), 4), axis=0, return_inverse=True)
    corners = inverse.reshape(-1, 3)
    edges = np.concatenate([corners[:, [0, 1]], corners[:, [1, 2]], corners[:, [2, 0]]])
    edges.sort(axis=1)
    _, counts = np.unique(edges, axis=0, return_counts=True)
    return int((counts != 2).sum())


def volume(triangles):
    a, b, c = triangles[:, 0], triangles[:, 1], triangles[:, 2]
    return float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6.0)


def measure(triangles, rotation, angle):
    turned = triangles @ rotation.T
    a, b, c = turned[:, 0], turned[:, 1], turned[:, 2]
    cross = np.cross(b - a, c - a)
    area = np.linalg.norm(cross, axis=1) / 2
    down = np.divide(cross[:, 2], 2 * area, out=np.zeros_like(area), where=area > 0)
    height = turned[:, :, 2]
    bed_level = height.min()
    flat = down < -np.cos(np.radians(BRIDGE_TOLERANCE_DEG))
    on_bed = flat & (np.abs(height - bed_level).max(axis=1) < BED_TOLERANCE_MM)
    overhanging = down < -np.sin(np.radians(angle + ANGLE_MARGIN_DEG))
    return {
        "bed": float(area[on_bed].sum()),
        "bridge": float(area[flat & ~on_bed].sum()),
        "overhang": float(area[overhanging & ~flat].sum()),
        "height": float(height.max() - bed_level),
    }


def check(path, angle):
    triangles = read_stl(path)
    points = triangles.reshape(-1, 3)
    open_count = open_edges(triangles)
    print(f"\n{path}")
    print(f"  {len(triangles)} triangles, volume {volume(triangles):.1f} mm3, "
          f"bbox {np.round(points.min(0), 2).tolist()} to {np.round(points.max(0), 2).tolist()}, "
          f"{'watertight' if not open_count else f'NOT WATERTIGHT ({open_count} open edges)'}")
    results = {name: measure(triangles, rotation, angle) for name, rotation in ORIENTATIONS.items()}
    best = min(results, key=lambda name: results[name]["bridge"] + results[name]["overhang"])
    print(f"  {'orientation':22s} {'bed mm2':>9s} {'bridge mm2':>11s} {'overhang mm2':>13s} {'height mm':>10s}")
    for name, value in results.items():
        mark = " <- best" if name == best else ""
        print(f"  {name:22s} {value['bed']:9.1f} {value['bridge']:11.1f} {value['overhang']:13.1f} "
              f"{value['height']:10.1f}{mark}")
    return not open_count


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--angle", type=float, default=45.0, help="steepest printable overhang, from vertical")
    parser.add_argument("files", nargs="*")
    arguments = parser.parse_args()
    files = arguments.files or sorted(glob.glob("models/**/*.stl", recursive=True))
    if not files:
        sys.exit("no STL found")
    watertight = [check(path, arguments.angle) for path in files]
    sys.exit(0 if all(watertight) else 1)


if __name__ == "__main__":
    main()
