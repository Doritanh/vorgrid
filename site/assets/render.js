// Draws the real meshes of the parts in the toy-box style of the site: flat colour bands and ink lines.
// window.VorRender stays null when the browser cannot do it, and the site then keeps its flat drawings.
(function () {
  "use strict";

  window.VorRender = null;
  if (!window.WebGL2RenderingContext || !window.DecompressionStream) return;

  var offscreen = document.createElement("canvas");
  var gl = offscreen.getContext("webgl2", { antialias: false, premultipliedAlpha: true });
  if (!gl) return;

  var PART_VERTEX = [
    "#version 300 es",
    "in vec3 aPosition;",
    "in vec3 aNormal;",
    "uniform vec3 uLow, uStep, uOffset;",
    "uniform mat3 uRotation;",
    "uniform vec2 uScale, uShift;",
    "uniform float uDepth;",
    "out vec3 vNormal;",
    "void main() {",
    "  vNormal = uRotation * aNormal;",
    "  vec3 vView = uRotation * (uLow + aPosition * uStep + uOffset);",
    "  gl_Position = vec4(vView.xy * uScale + uShift, -vView.z / uDepth, 1.0);",
    "}"
  ].join("\n");

  var PART_FRAGMENT = [
    "#version 300 es",
    "precision highp float;",
    "in vec3 vNormal;",
    "uniform vec3 uColor;",
    "uniform float uId;",
    "layout(location = 0) out vec4 outColor;",
    "layout(location = 1) out vec4 outNormal;",
    "void main() {",
    "  vec3 normal = normalize(vNormal);",
    "  float lit = dot(normal, normalize(vec3(-0.5, 0.62, 0.6)));",
    "  vec3 color = lit > 0.86 ? mix(uColor, vec3(1.0), 0.45) : lit > 0.52 ? uColor",
    "    : lit > 0.2 ? mix(uColor, vec3(0.0), 0.2) : mix(uColor, vec3(0.0), 0.42);",
    "  outColor = vec4(color, 1.0);",
    "  outNormal = vec4(normal * 0.5 + 0.5, uId);",
    "}"
  ].join("\n");

  var INK_VERTEX = [
    "#version 300 es",
    "void main() {",
    "  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);",
    "}"
  ].join("\n");

  // Ink where the silhouette, the part, the slope or the depth changes.
  var INK_FRAGMENT = [
    "#version 300 es",
    "precision highp float;",
    "uniform sampler2D uColorMap, uNormalMap;",
    "uniform highp sampler2D uDepthMap;",
    "uniform ivec2 uSize;",
    "uniform int uWidth;",
    "uniform float uDepthSpan;",
    "out vec4 outColor;",
    "const ivec2 DIRECTIONS[4] = ivec2[4](ivec2(1, 0), ivec2(0, 1), ivec2(1, 1), ivec2(1, -1));",
    "void main() {",
    "  ivec2 here = ivec2(gl_FragCoord.xy);",
    "  vec4 color = texelFetch(uColorMap, here, 0);",
    "  vec4 normal = texelFetch(uNormalMap, here, 0);",
    "  float depth = texelFetch(uDepthMap, here, 0).r;",
    "  bool inside = color.a > 0.5;",
    "  bool ink = false;",
    "  for (int i = 0; i < 4 && !ink; i++) {",
    "    ivec2 step = i < 2 ? DIRECTIONS[i] * uWidth : DIRECTIONS[i] * max(1, (uWidth * 7) / 10);",
    "    ivec2 a = clamp(here + step, ivec2(0), uSize - 1);",
    "    ivec2 b = clamp(here - step, ivec2(0), uSize - 1);",
    "    if ((texelFetch(uColorMap, a, 0).a > 0.5) != inside || (texelFetch(uColorMap, b, 0).a > 0.5) != inside) {",
    "      ink = true;",
    "    } else if (inside) {",
    "      vec4 na = texelFetch(uNormalMap, a, 0), nb = texelFetch(uNormalMap, b, 0);",
    "      float bend = texelFetch(uDepthMap, a, 0).r + texelFetch(uDepthMap, b, 0).r - 2.0 * depth;",
    "      ink = abs(na.a - normal.a) > 0.002 || abs(nb.a - normal.a) > 0.002",
    "        || dot(na.xyz * 2.0 - 1.0, nb.xyz * 2.0 - 1.0) < 0.76 || abs(bend) * uDepthSpan > 0.4;",
    "    }",
    "  }",
    "  outColor = ink ? vec4(0.043, 0.043, 0.078, 1.0) : inside ? color : vec4(0.0);",
    "}"
  ].join("\n");

  function program(vertex, fragment) {
    var linked = gl.createProgram();
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(function (source) {
      var shader = gl.createShader(source[0]);
      gl.shaderSource(shader, source[1]);
      gl.compileShader(shader);
      gl.attachShader(linked, shader);
    });
    gl.linkProgram(linked);
    if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) return null;
    var uniforms = {};
    for (var i = 0; i < gl.getProgramParameter(linked, gl.ACTIVE_UNIFORMS); i++) {
      var name = gl.getActiveUniform(linked, i).name;
      uniforms[name] = gl.getUniformLocation(linked, name);
    }
    return { id: linked, u: uniforms };
  }

  var partProgram, inkProgram, target, emptyArray;
  // Counts the times the context came back: what was made before is gone and has to be made again.
  var generation = 0;
  var restored = [];

  function setUp() {
    partProgram = program(PART_VERTEX, PART_FRAGMENT);
    inkProgram = program(INK_VERTEX, INK_FRAGMENT);
    target = { width: 0, height: 0, framebuffer: gl.createFramebuffer(), textures: [] };
    emptyArray = gl.createVertexArray();
    return Boolean(partProgram && inkProgram);
  }
  if (!setUp()) return;

  // Without preventDefault the browser never gives a lost context back.
  offscreen.addEventListener("webglcontextlost", function (event) { event.preventDefault(); });
  offscreen.addEventListener("webglcontextrestored", function () {
    generation++;
    if (setUp()) restored.forEach(function (callback) { callback(); });
  });

  function texture(format, width, height) {
    var id = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, id);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return id;
  }

  // One buffer for every view, only ever grown.
  function reserve(width, height) {
    if (width <= target.width && height <= target.height) return;
    target.width = offscreen.width = Math.max(width, target.width);
    target.height = offscreen.height = Math.max(height, target.height);
    target.textures.forEach(function (id) { gl.deleteTexture(id); });
    target.textures = [gl.RGBA8, gl.RGBA8, gl.DEPTH_COMPONENT24].map(function (format) {
      return texture(format, target.width, target.height);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT].forEach(function (slot, i) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, slot, gl.TEXTURE_2D, target.textures[i], 0);
    });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  }

  // Faces that meet at less than this angle are shaded as one round surface, the others keep a sharp edge.
  var CREASE = Math.cos(32 * Math.PI / 180);

  // One normal per vertex and per smooth surface around it: a vertex on a sharp edge is split.
  // Without it every facet of a round surface takes its own flat colour and the colour bands fray.
  function smooth(mesh) {
    var positions = mesh.positions, indices = mesh.indices, step = mesh.step;
    var faces = indices.length / 3, count = positions.length / 3;
    var area = new Float32Array(3 * faces), unit = new Float32Array(3 * faces);
    var first = new Uint32Array(count + 1), around = new Uint32Array(indices.length);
    var f, i, k, v;
    for (f = 0; f < faces; f++) {
      var a = 3 * indices[3 * f], b = 3 * indices[3 * f + 1], c = 3 * indices[3 * f + 2];
      var ux = (positions[b] - positions[a]) * step[0], vx = (positions[c] - positions[a]) * step[0];
      var uy = (positions[b + 1] - positions[a + 1]) * step[1], vy = (positions[c + 1] - positions[a + 1]) * step[1];
      var uz = (positions[b + 2] - positions[a + 2]) * step[2], vz = (positions[c + 2] - positions[a + 2]) * step[2];
      var x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      var length = Math.hypot(x, y, z) || 1;
      area.set([x, y, z], 3 * f);
      unit.set([x / length, y / length, z / length], 3 * f);
    }
    for (i = 0; i < indices.length; i++) first[indices[i] + 1]++;
    for (v = 0; v < count; v++) first[v + 1] += first[v];
    var filled = first.slice(0, count);
    for (i = 0; i < indices.length; i++) around[filled[indices[i]]++] = i;

    var outPositions = [], outNormals = [], outIndices = new Uint32Array(indices.length);
    for (v = 0; v < count; v++) {
      var groups = [];
      for (k = first[v]; k < first[v + 1]; k++) {
        var corner = around[k];
        f = 3 * Math.floor(corner / 3);
        var group = null;
        for (i = 0; i < groups.length && !group; i++) {
          var g = groups[i];
          if (g.seed[0] * unit[f] + g.seed[1] * unit[f + 1] + g.seed[2] * unit[f + 2] > CREASE) group = g;
        }
        if (!group) {
          group = { seed: [unit[f], unit[f + 1], unit[f + 2]], sum: [0, 0, 0], corners: [] };
          groups.push(group);
        }
        group.sum[0] += area[f];
        group.sum[1] += area[f + 1];
        group.sum[2] += area[f + 2];
        group.corners.push(corner);
      }
      for (i = 0; i < groups.length; i++) {
        var sum = groups[i].sum;
        var size = Math.hypot(sum[0], sum[1], sum[2]) || 1;
        var index = outPositions.length / 3;
        outPositions.push(positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]);
        outNormals.push(Math.round(127 * sum[0] / size), Math.round(127 * sum[1] / size), Math.round(127 * sum[2] / size));
        for (k = 0; k < groups[i].corners.length; k++) outIndices[groups[i].corners[k]] = index;
      }
    }
    mesh.positions = new Uint16Array(outPositions);
    mesh.normals = new Int8Array(outNormals);
    mesh.indices = outIndices;
    return mesh;
  }

  // The format is described in .github/scripts/web_mesh.py.
  function decode(buffer) {
    var view = new DataView(buffer);
    if (view.getUint32(0, true) !== 0x314d4756) throw new Error("not a VGM1 mesh");
    var vertexCount = view.getUint32(4, true);
    var indexCount = view.getUint32(8, true);
    var low = [0, 1, 2].map(function (i) { return view.getFloat32(12 + 4 * i, true); });
    var step = [0, 1, 2].map(function (i) { return view.getFloat32(24 + 4 * i, true); });
    var bytes = new Uint8Array(buffer, 36);
    var count = 3 * vertexCount;
    var positions = new Uint16Array(count);
    var radius = 0;
    var i;
    for (i = 0; i < count; i++) {
      positions[i] = (i < 3 ? 0 : positions[i - 3]) + (bytes[i] | (bytes[count + i] << 8));
    }
    for (i = 0; i < count; i += 3) {
      radius = Math.max(radius, Math.hypot(low[0] + positions[i] * step[0], low[1] + positions[i + 1] * step[1]));
    }
    var indices = new Uint32Array(indexCount);
    var at = 2 * count;
    var met = 0;
    for (i = 0; i < indexCount; i++) {
      var value = 0;
      var shift = 0;
      var byte;
      do {
        byte = bytes[at++];
        value |= (byte & 127) << shift;
        shift += 7;
      } while (byte & 128);
      indices[i] = met - value;
      if (!value) met++;
    }
    return {
      positions: positions,
      indices: indices,
      low: low,
      step: step,
      radius: radius,
      zMin: low[2],
      zMax: low[2] + 65535 * step[2]
    };
  }

  // The mesh keeps its arrays, to be sent again after the context was lost.
  function upload(mesh) {
    mesh.array = gl.createVertexArray();
    mesh.generation = generation;
    gl.bindVertexArray(mesh.array);
    [["aPosition", mesh.positions, gl.UNSIGNED_SHORT, false], ["aNormal", mesh.normals, gl.BYTE, true]].forEach(function (input) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, input[1], gl.STATIC_DRAW);
      var location = gl.getAttribLocation(partProgram.id, input[0]);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 3, input[2], input[3], 0, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return mesh;
  }

  // Some servers send a .gz file as it is, others announce it and let the browser unpack it.
  function unpack(buffer) {
    var head = new Uint8Array(buffer, 0, 2);
    if (head[0] !== 0x1f || head[1] !== 0x8b) return buffer;
    var stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).arrayBuffer();
  }

  function load(url) {
    return fetch(url).then(function (response) {
      if (!response.ok) throw new Error(url + " answered " + response.status);
      return response.arrayBuffer();
    }).then(unpack).then(decode).then(smooth).then(upload);
  }

  function multiply(a, b) {
    return a.map(function (row) {
      return [0, 1, 2].map(function (j) { return row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]; });
    });
  }

  // Z is up in the model: spin turns the Vor about its axis, then the eye is raised by `pitch`.
  function spin(yaw) {
    var c = Math.cos(yaw), s = Math.sin(yaw);
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  }

  function eye(pitch) {
    var c = Math.cos(pitch), s = Math.sin(pitch);
    return [[1, 0, 0], [0, s, c], [0, -c, s]];
  }

  // Leans the axis by `angle` towards the heading `azimuth`, as a spinning top that precesses.
  function lean(azimuth, angle) {
    var x = -Math.sin(azimuth), y = Math.cos(azimuth), c = Math.cos(angle), s = Math.sin(angle), k = 1 - c;
    return [[c + x * x * k, x * y * k, y * s], [x * y * k, c + y * y * k, -x * s], [-y * s, x * s, c]];
  }

  /**
   * Draws items [{mesh, color: "#rrggbb", offset: mm along the axis}] on a 2D canvas, at its displayed size.
   * view: yaw, pitch (radians), center (height in mm put in the middle), span ([width, height] in mm to fit),
   * shift ([x, y] in mm from the middle of the canvas), lean ({azimuth, angle}), ink (line width in CSS pixels).
   */
  function draw(canvas, items, view) {
    if (!canvas.clientWidth || !canvas.clientHeight || gl.isContextLost()) return;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    var width = Math.round(canvas.clientWidth * ratio);
    var height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    // Twice the pixels, scaled down at the end, smooths the lines.
    var scale = width > 1100 ? 1.5 : 2;
    var w = Math.round(width * scale);
    var h = Math.round(height * scale);
    reserve(w, h);

    var shift = view.shift || [0, 0];
    var pixels = Math.min(w / view.span[0], h / view.span[1]);
    var model = spin(view.yaw);
    if (view.lean) model = multiply(lean(view.lean.azimuth, view.lean.angle), model);
    var rotation = multiply(eye(view.pitch), model);
    var depth = 200;

    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(partProgram.id);
    var u = partProgram.u;
    gl.uniformMatrix3fv(u.uRotation, false, [0, 1, 2].reduce(function (out, j) {
      return out.concat(rotation[0][j], rotation[1][j], rotation[2][j]);
    }, []));
    gl.uniform2f(u.uScale, 2 * pixels / w, 2 * pixels / h);
    gl.uniform2f(u.uShift, 2 * pixels * shift[0] / w, 2 * pixels * shift[1] / h);
    gl.uniform1f(u.uDepth, depth);
    items.forEach(function (item, i) {
      var color = parseInt(item.color.slice(1), 16);
      gl.uniform3f(u.uColor, (color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255);
      gl.uniform1f(u.uId, (i + 1) / 255);
      gl.uniform3fv(u.uLow, item.mesh.low);
      gl.uniform3fv(u.uStep, item.mesh.step);
      gl.uniform3f(u.uOffset, 0, 0, (item.offset || 0) - view.center);
      if (item.mesh.generation !== generation) upload(item.mesh);
      gl.bindVertexArray(item.mesh.array);
      gl.drawElements(gl.TRIANGLES, item.mesh.indices.length, gl.UNSIGNED_INT, 0);
    });

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(inkProgram.id);
    gl.bindVertexArray(emptyArray);
    ["uColorMap", "uNormalMap", "uDepthMap"].forEach(function (name, unit) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, target.textures[unit]);
      gl.uniform1i(inkProgram.u[name], unit);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2i(inkProgram.u.uSize, w, h);
    gl.uniform1i(inkProgram.u.uWidth, Math.max(1, Math.round((view.ink || 1.2) * ratio * scale / 2)));
    gl.uniform1f(inkProgram.u.uDepthSpan, 2 * depth);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    var context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(offscreen, 0, offscreen.height - h, w, h, 0, 0, width, height);
  }

  window.VorRender = {
    load: load,
    draw: draw,
    onRestore: function (callback) { restored.push(callback); }
  };
})();
