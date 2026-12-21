"""Turn a printing STL into the light mesh the website draws in 3D (read by site/assets/render.js).

Layout, gzipped: "VGM1", vertex count and index count (uint32), lowest corner and step (3 float32 each), then the
positions as uint16 multiples of the step, each stored as the difference with the previous vertex, all low bytes
first and all high bytes after, then the triangle indices as varints of (number of vertices met so far - index).
Both transforms only serve compression.
"""
import gzip
import struct

# Vertices closer than this are one: invisible on screen, and it drops the smallest triangles of round surfaces.
# A larger cell shows as dents in the shading.
CELL_MM = 0.02


def read_triangles(path):
    with open(path, "rb") as handle:
        data = handle.read()
    count = struct.unpack_from("<I", data, 80)[0]
    for record in struct.iter_unpack("<12x9f2x", data[84:84 + 50 * count]):
        yield record[0:3], record[3:6], record[6:9]


def web_mesh(path):
    cells, points, triangles = {}, [], []
    for corners in read_triangles(path):
        triangle = []
        for point in corners:
            key = tuple(round(value / CELL_MM) for value in point)
            index = cells.get(key)
            if index is None:
                index = cells[key] = len(points)
                points.append(point)
            triangle.append(index)
        if len(set(triangle)) == 3:
            triangles.append(triangle)

    order, vertices, indices = {}, [], []
    for triangle in triangles:
        for index in triangle:
            if index not in order:
                order[index] = len(vertices)
                vertices.append(points[index])
            indices.append(order[index])

    low = [min(v[axis] for v in vertices) for axis in range(3)]
    step = [(max(v[axis] for v in vertices) - low[axis]) / 65535 or 1.0 for axis in range(3)]

    deltas, previous = [], [0, 0, 0]
    for vertex in vertices:
        quantized = [round((vertex[axis] - low[axis]) / step[axis]) for axis in range(3)]
        deltas += [(quantized[axis] - previous[axis]) & 0xFFFF for axis in range(3)]
        previous = quantized
    positions = struct.pack("<%dH" % len(deltas), *deltas)

    stream, met = bytearray(), 0
    for index in indices:
        value = met - index
        if not value:
            met += 1
        while value >= 128:
            stream.append(value & 127 | 128)
            value >>= 7
        stream.append(value)

    header = b"VGM1" + struct.pack("<2I6f", len(vertices), len(indices), *low, *step)
    return gzip.compress(header + positions[0::2] + positions[1::2] + bytes(stream), 9, mtime=0)
