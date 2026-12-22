(function () {
  "use strict";

  var cfg = window.VORGRID_CONFIG;
  var SVG_NS = "http://www.w3.org/2000/svg";

  var owner = cfg.owner;
  var repo = cfg.repo;
  if (/\.github\.io$/.test(window.location.hostname)) {
    var firstSegment = window.location.pathname.split("/").filter(Boolean)[0];
    owner = window.location.hostname.split(".")[0];
    if (firstSegment) repo = firstSegment;
  }
  var branch = cfg.branch;
  var repoUrl = "https://github.com/" + owner + "/" + repo;
  var rawBase = "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + branch + "/";
  var treeUrl = "https://api.github.com/repos/" + owner + "/" + repo + "/git/trees/" + branch + "?recursive=1";

  // Top to bottom, as the parts stack.
  var TYPES = ["socket", "rotor", "spacer", "axis"];
  var TYPE_LABEL = {
    socket: ["Socket", "소켓"],
    rotor: ["Rotor", "로터"],
    spacer: ["Spacer", "스페이서"],
    axis: ["Axis", "액시스"]
  };
  var STATS = [
    ["attack", "공격", "ATK"],
    ["defense", "방어", "DEF"],
    ["stamina", "지구력", "STA"],
    ["balance", "균형", "BAL"]
  ];
  // How much each part counts toward each stat (each row sums to 1). The Rotor hits, the Axis keeps spinning.
  var WEIGHTS = {
    attack: { rotor: 0.55, socket: 0.1, spacer: 0.1, axis: 0.25 },
    defense: { rotor: 0.5, socket: 0.25, spacer: 0.15, axis: 0.1 },
    stamina: { rotor: 0.2, socket: 0.15, spacer: 0.15, axis: 0.5 },
    balance: { rotor: 0.25, socket: 0.25, spacer: 0.2, axis: 0.3 }
  };
  var PALETTE = ["#e60012", "#36f1ff", "#ffd400", "#f2f2f2", "#262636", "#ff3df2", "#39d98a", "#ff8a00"];
  var DEFAULT_COLORS = { socket: "#f2f2f2", rotor: "#e60012", spacer: "#ffd400", axis: "#36f1ff" };
  var CATEGORY = {
    vor: ["Vor parts", "팽이 부품", "VR"],
    launcher: ["Launcher", "런처", "LN"],
    grid: ["Grid", "그리드", "GD"]
  };
  var PLA_G_PER_CM3 = 1.24;
  var SHELL_SHARE = 0.35;
  // mm along the axis at full explosion, for the flat drawing and for the 3D one.
  var EXPLODE_OFFSET = { socket: 14, rotor: 0, spacer: -6, axis: -12 };
  var EXPLODE_3D = { socket: 14, rotor: 0, spacer: -13, axis: -22 };
  // Height the builder looks at, and its frame in mm: the Vor left of the middle, the labels on the right.
  var STAGE_CENTER = -5.2;
  var STAGE_VIEW = { x: -34, y: -40, width: 84, height: 80 };
  // How much each part is seen from above on its card.
  var CARD_PITCH = { socket: 0.75, rotor: 0.6, spacer: 0.35, axis: 0.2 };

  var render = window.VorRender;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = { pick: {}, color: {}, infill: 20, explode: 1 };
  var vorParts = { socket: [], rotor: [], spacer: [], axis: [] };
  // models/vor/designs.json: who made each design and where it is published.
  var designs = {};

  // ---------- helpers ----------

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svg(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }

  function fetchJson(url, headers) {
    return fetch(url, { headers: headers || {} }).then(function (r) {
      if (!r.ok) throw new Error(url + " answered " + r.status);
      return r.json();
    });
  }

  function formatSize(bytes) {
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function humanize(name) {
    return name.replace(/[-_]/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function mix(hex, other, amount) {
    var a = parseInt(hex.slice(1), 16);
    var b = parseInt(other.slice(1), 16);
    function channel(shift) {
      var from = (a >> shift) & 255;
      var to = (b >> shift) & 255;
      return Math.round(from + (to - from) * amount);
    }
    return "#" + [16, 8, 0].map(function (s) { return ("0" + channel(s).toString(16)).slice(-2); }).join("");
  }

  function downloadUrl(path) {
    return rawBase + path.split("/").map(encodeURIComponent).join("/");
  }

  // Every design has a rotor.stl: the saved file is prefixed with the folder of its design, Launcher or Grid.
  function fileName(part, file) {
    return part.dir.slice(part.dir.lastIndexOf("/") + 1) + "-" + part.base + "." + file.ext;
  }

  function variantNumber(variant) {
    var digits = (variant || "").replace(/\D/g, "");
    return digits ? ("0" + digits).slice(-2) : "00";
  }

  // ---------- credits ----------

  // designs.json comes from pull requests: nothing but a web address may become a link.
  function webLink(url) {
    return typeof url === "string" && url.indexOf("https://") === 0 ? url : null;
  }

  function authorNames(variant) {
    var authors = (designs[variant] && designs[variant].authors) || [];
    return authors.map(function (author) { return author.name; }).join(", ");
  }

  function creditLine(variant) {
    var design = designs[variant];
    if (!design || !authorNames(variant)) return null;
    var line = el("p", "credit", "by ");
    design.authors.forEach(function (author, index) {
      if (index) line.appendChild(document.createTextNode(", "));
      var url = webLink(author.url);
      var node = el(url ? "a" : "span", null, author.name);
      if (url) node.href = url;
      line.appendChild(node);
    });
    var base = design.basedOn;
    if (base && authorNames(base) && authorNames(base) !== authorNames(variant)) {
      line.appendChild(document.createTextNode(" · based on " + humanize(base) + " by " + authorNames(base)));
    }
    return line;
  }

  function publicationLinks(variant) {
    var links = (designs[variant] && designs[variant].links) || {};
    return Object.keys(links).filter(function (label) { return webLink(links[label]); }).map(function (label) {
      var link = el("a", "btn alt", label + " ↗");
      link.href = links[label];
      return link;
    });
  }

  // ---------- data ----------

  function loadTree() {
    return fetchJson(treeUrl, { Accept: "application/vnd.github+json" })
      .catch(function () { return fetchJson("manifest.json"); });
  }

  function loadMeta() {
    return fetchJson("parts.json").catch(function () { return {}; });
  }

  // Groups the files of models/ by part (same folder, same base name).
  function collectParts(entries, meta) {
    var byKey = {};
    entries.forEach(function (entry) {
      if (entry.type !== "blob" || entry.path.indexOf(cfg.modelsRoot) !== 0) return;
      var slash = entry.path.lastIndexOf("/");
      var dir = entry.path.slice(0, slash);
      var file = entry.path.slice(slash + 1);
      var dot = file.lastIndexOf(".");
      if (dot <= 0) return;
      var ext = file.slice(dot + 1).toLowerCase();
      if (ext === "json") return;
      var base = file.slice(0, dot);
      var key = dir + "/" + base;
      if (!byKey[key]) {
        byKey[key] = { dir: dir, base: base, files: [], meta: meta[key + ".json"] || null };
      }
      byKey[key].files.push({ ext: ext, path: entry.path, size: entry.size || 0 });
    });
    var hidden = cfg.hiddenDesigns || [];
    return Object.keys(byKey).sort().map(function (key) {
      var part = byKey[key];
      var segments = part.dir.slice(cfg.modelsRoot.length).split("/");
      part.category = segments[0];
      part.type = segments[0] === "vor" && TYPES.indexOf(segments[1]) >= 0 ? segments[1] : null;
      part.variant = part.type ? segments[2] : segments[1];
      part.group = segments.join("/");
      return part;
    }).filter(function (part) {
      return !(part.type && hidden.indexOf(part.variant) >= 0);
    });
  }

  // Parts without a hand-written code get VG-<category>-<variant>-<index>.
  function assignCodes(parts) {
    var counters = {};
    parts.forEach(function (part) {
      var meta = part.meta || {};
      var category = CATEGORY[part.category] || [humanize(part.category), "", part.category.slice(0, 2).toUpperCase()];
      counters[part.group] = (counters[part.group] || 0) + 1;
      part.code = meta.code || "VG-" + category[2] + "-" + variantNumber(part.variant) + "-" + ("0" + counters[part.group]).slice(-2);
      part.name = (meta.name && meta.name.en) || humanize(part.base);
      part.nameKo = (meta.name && meta.name.ko) || "";
      part.geometry = meta.geometry || null;
      part.stats = meta.stats || null;
      part.quantity = meta.quantity || 1;
    });
  }

  function massGrams(part, infill) {
    if (!part.geometry) return 0;
    return (part.geometry.volume_mm3 / 1000) * PLA_G_PER_CM3 * (SHELL_SHARE + (1 - SHELL_SHARE) * (infill / 100));
  }

  // ---------- drawing ----------

  function profilePath(geometry, offset) {
    var points = geometry.profile;
    var d = points.map(function (p, i) {
      return (i ? "L" : "M") + p[0] + " " + (-(p[1] + offset)).toFixed(2);
    }).join(" ");
    d += points.slice().reverse().map(function (p) {
      return " L" + (-p[0]) + " " + (-(p[1] + offset)).toFixed(2);
    }).join("");
    return d + " Z";
  }

  // Cel-shaded silhouette: base colour, a light band on the left, a dark band on the right.
  function shadedPart(parent, id, geometry, color, offset) {
    var defs = svg("defs");
    var gradient = svg("linearGradient", { id: id, x1: 0, y1: 0, x2: 1, y2: 0 });
    var light = mix(color, "#ffffff", 0.45);
    var dark = mix(color, "#000000", 0.38);
    [[0, light], [0.17, light], [0.17, color], [0.64, color], [0.64, dark], [1, dark]].forEach(function (stop) {
      gradient.appendChild(svg("stop", { offset: stop[0], "stop-color": stop[1] }));
    });
    defs.appendChild(gradient);
    parent.appendChild(defs);
    parent.appendChild(svg("path", {
      d: profilePath(geometry, offset),
      fill: "url(#" + id + ")",
      stroke: "#0b0b14",
      "stroke-width": 0.9,
      "stroke-linejoin": "round"
    }));
  }

  function selection() {
    var result = {};
    TYPES.forEach(function (type) {
      var list = vorParts[type];
      result[type] = list.length ? list[state.pick[type] % list.length] : null;
    });
    return result;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  // entries [{part, radius, y}], top to bottom. Labels that would overlap are pushed down, the leader follows.
  function drawLabels(target, entries) {
    var lowest = -Infinity;
    entries.forEach(function (entry) {
      var y = Math.max(entry.y, lowest + 7.5);
      lowest = y;
      target.appendChild(svg("polyline", { points: [entry.radius + 1.5, entry.y, 25.5, y, 27, y].join(" "), class: "leader" }));
      var code = svg("text", { x: 28, y: y - 0.6 });
      code.textContent = entry.part.code;
      target.appendChild(code);
      var type = svg("text", { x: 28, y: y + 2.6 });
      type.textContent = TYPE_LABEL[entry.part.type][0].toUpperCase() + " " + TYPE_LABEL[entry.part.type][1];
      target.appendChild(type);
    });
  }

  // Flat drawing from the silhouettes: shown while the meshes load, and when the browser cannot draw in 3D.
  function renderFlat(target, chosen, options) {
    clear(target);
    if (options.labels) target.appendChild(svg("line", { x1: 0, y1: -32, x2: 0, y2: 32, class: "axis-line" }));
    // Back to front: the Spacer hides the top of the Axis and the Rotor hides the Socket and the Spacer.
    ["socket", "axis", "spacer", "rotor"].forEach(function (type) {
      var part = chosen[type];
      if (!part || !part.geometry) return;
      var group = svg("g");
      shadedPart(group, options.id + type, part.geometry, options.colors[type], EXPLODE_OFFSET[type] * options.explode);
      target.appendChild(group);
    });
    if (!options.labels) return;
    drawLabels(target, TYPES.filter(function (type) { return chosen[type] && chosen[type].geometry; }).map(function (type) {
      var g = chosen[type].geometry;
      return { part: chosen[type], radius: g.max_radius, y: -((g.z_min + g.z_max) / 2 + EXPLODE_OFFSET[type] * options.explode) };
    }));
  }

  // ---------- 3D ----------

  var meshes = {};

  function loadMesh(part) {
    var url = "meshes/" + part.dir.slice(cfg.modelsRoot.length) + "/" + part.base + ".vgm.gz";
    if (!meshes[url]) {
      meshes[url] = render.load(url);
      // A failed load is forgotten, so that the next request tries again.
      meshes[url].catch(function () { delete meshes[url]; });
    }
    return meshes[url];
  }

  // Resolves to [{part, mesh}]. It rejects when a mesh is missing, and the flat drawing stays.
  function loadItems(parts) {
    if (!render) return Promise.reject(new Error("This browser cannot draw in 3D"));
    return Promise.all(parts.map(loadMesh)).then(function (loaded) {
      return parts.map(function (part, i) { return { part: part, mesh: loaded[i] }; });
    });
  }

  function paint(items, colors, explode) {
    return items.map(function (item) {
      return { mesh: item.mesh, color: colors[item.part.type], offset: EXPLODE_3D[item.part.type] * explode };
    });
  }

  function bounds(items) {
    return items.reduce(function (box, item) {
      return {
        zMin: Math.min(box.zMin, item.mesh.zMin),
        zMax: Math.max(box.zMax, item.mesh.zMax),
        radius: Math.max(box.radius, item.mesh.radius)
      };
    }, { zMin: Infinity, zMax: -Infinity, radius: 0 });
  }

  // A square frame around the whole items, which does not move while they are turned.
  function steady(items, yaw, pitch) {
    var box = bounds(items);
    var size = 1.1 * Math.max(2 * box.radius, box.zMax - box.zMin);
    return { yaw: yaw, pitch: pitch, center: (box.zMin + box.zMax) / 2, span: [size, size] };
  }

  // A frame as close as possible to the items seen at this pitch.
  function tight(items, yaw, pitch) {
    var box = bounds(items);
    var height = 2 * box.radius * Math.abs(Math.sin(pitch)) + (box.zMax - box.zMin) * Math.cos(pitch);
    return { yaw: yaw, pitch: pitch, center: (box.zMin + box.zMax) / 2, span: [2.15 * box.radius, 1.08 * height] };
  }

  // Dragging turns the view. A vertical swipe still scrolls the page on a touch screen (touch-action in style.css).
  function turnable(node, angles, redraw) {
    var from = null;
    var queued = false;
    node.classList.add("turnable");
    node.addEventListener("pointerdown", function (event) {
      from = { x: event.clientX, y: event.clientY, yaw: angles.yaw, pitch: angles.pitch };
      node.setPointerCapture(event.pointerId);
    });
    node.addEventListener("pointermove", function (event) {
      if (!from) return;
      angles.yaw = from.yaw + (event.clientX - from.x) * 0.012;
      angles.pitch = Math.max(-0.5, Math.min(Math.PI / 2, from.pitch + (event.clientY - from.y) * 0.01));
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; redraw(); });
    });
    ["pointerup", "pointercancel"].forEach(function (type) {
      node.addEventListener(type, function () { from = null; });
    });
  }

  // Calls draw when the node first comes near the screen, so a closed tab costs nothing until it is opened.
  var nearScreen = null;
  function whenNear(node, draw) {
    nearScreen = nearScreen || new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        nearScreen.unobserve(entry.target);
        entry.target.draw();
      });
    }, { rootMargin: "300px" });
    node.draw = draw;
    nearScreen.observe(node);
  }

  function reportFlat(error) {
    console.warn("Keeping the flat drawing:", error.message);
  }

  // A canvas is drawn when it first gets a size, and again each time it changes: a resized window, or a tab that was
  // closed while its meshes arrived. All of them are drawn again when the 3D context comes back after a loss.
  var views = [];
  var sizes = render && new ResizeObserver(function (entries) {
    entries.forEach(function (entry) { entry.target.redraw(); });
  });

  function keepDrawn(canvas, redraw) {
    canvas.redraw = redraw;
    views.push(canvas);
    sizes.observe(canvas);
  }

  // Replaces the flat drawing held by the node with a 3D one, once it is on screen. view(canvas, items) sets the canvas
  // up and returns the function that draws it.
  function upgrade(node, parts, view) {
    if (!render) return;
    function attempt(retries) {
      loadItems(parts).then(function (items) {
        var canvas = el("canvas");
        clear(node);
        node.appendChild(canvas);
        keepDrawn(canvas, view(canvas, items));
      }).catch(function (error) {
        reportFlat(error);
        if (retries) setTimeout(function () { attempt(retries - 1); }, 4000);
      });
    }
    whenNear(node, function () { attempt(2); });
  }

  function thumbnail(part) {
    var g = part.geometry;
    var holder = el("div", "thumb");
    if (!g) {
      holder.textContent = part.code.replace(/^VG-/, "");
      return holder;
    }
    var pad = 2;
    var node = svg("svg", {
      viewBox: [-(g.max_radius + pad), -(g.z_max + pad), (g.max_radius + pad) * 2, g.z_max - g.z_min + pad * 2].join(" "),
      "aria-hidden": "true"
    });
    shadedPart(node, "thumb-" + part.code, g, DEFAULT_COLORS[part.type] || "#e60012", 0);
    holder.appendChild(node);
    if (part.type) {
      upgrade(holder, [part], function (canvas, items) {
        return function () { render.draw(canvas, paint(items, DEFAULT_COLORS, 0), tight(items, 0.5, CARD_PITCH[part.type])); };
      });
    }
    return holder;
  }

  // ---------- stats ----------

  function computeStats(chosen, infill) {
    var k = (infill - 20) / 80;
    var result = {};
    STATS.forEach(function (stat) {
      var key = stat[0];
      var total = 0;
      TYPES.forEach(function (type) {
        var part = chosen[type];
        total += WEIGHTS[key][type] * (part && part.stats ? part.stats[key] : 5);
      });
      if (key === "attack" || key === "defense") total += 2 * k;
      if (key === "stamina") total -= 1.5 * k;
      result[key] = Math.max(1, Math.min(10, total));
    });
    return result;
  }

  function statRow(stat, value, mini) {
    var row = el("div", "stat " + stat[0]);
    var label = el("span", "k", mini ? stat[2] : stat[1]);
    if (!mini) label.appendChild(el("small", null, stat[2]));
    row.appendChild(label);
    var bar = el("span", "bar");
    for (var i = 1; i <= 10; i++) bar.appendChild(el("i", i <= Math.round(value) ? "on" : ""));
    row.appendChild(bar);
    if (!mini) row.appendChild(el("span", "v", value.toFixed(1)));
    return row;
  }

  function fillStats(box, chosen, infill) {
    box.textContent = "";
    var values = computeStats(chosen, infill);
    STATS.forEach(function (stat) { box.appendChild(statRow(stat, values[stat[0]], false)); });
    var grams = 0;
    TYPES.forEach(function (type) { if (chosen[type]) grams += massGrams(chosen[type], infill); });
    var weight = el("div", "stat weight");
    var label = el("span", "k", "무게");
    label.appendChild(el("small", null, "WEIGHT"));
    weight.appendChild(label);
    weight.appendChild(el("span", "v", "≈ " + grams.toFixed(1) + " g"));
    box.appendChild(weight);
  }

  function renderStats() {
    fillStats(document.getElementById("stats"), selection(), state.infill);
  }

  // ---------- builder ----------

  function renderSlots() {
    var holder = document.getElementById("slots");
    holder.textContent = "";
    TYPES.forEach(function (type) {
      var list = vorParts[type];
      var slot = el("div", "slot");
      var head = el("div", "slot-head");
      head.appendChild(el("span", null, TYPE_LABEL[type][0]));
      head.appendChild(el("span", "ko", TYPE_LABEL[type][1]));
      slot.appendChild(head);

      var row = el("div", "slot-row");
      var prev = el("button", "btn small", "◀");
      var next = el("button", "btn small", "▶");
      prev.type = next.type = "button";
      prev.setAttribute("aria-label", "Previous " + type);
      next.setAttribute("aria-label", "Next " + type);
      prev.disabled = next.disabled = list.length < 2;
      var name = el("div", "slot-name");
      var current = selection()[type];
      name.textContent = current ? current.name : "No part yet";
      if (current) {
        var by = authorNames(current.variant);
        name.appendChild(el("small", null, current.code + (by ? " · " + by : "")));
      }
      function move(step) {
        state.pick[type] = (state.pick[type] + step + list.length) % list.length;
        refresh();
      }
      prev.addEventListener("click", function () { move(-1); });
      next.addEventListener("click", function () { move(1); });
      row.appendChild(prev);
      row.appendChild(name);
      row.appendChild(next);
      slot.appendChild(row);

      var swatches = el("div", "swatches");
      swatches.setAttribute("role", "group");
      swatches.setAttribute("aria-label", TYPE_LABEL[type][0] + " filament colour");
      PALETTE.forEach(function (color) {
        var button = el("button", "swatch");
        button.type = "button";
        button.style.background = color;
        button.setAttribute("aria-label", color);
        button.setAttribute("aria-pressed", String(state.color[type] === color));
        button.addEventListener("click", function () { state.color[type] = color; refresh(); });
        swatches.appendChild(button);
      });
      slot.appendChild(swatches);
      holder.appendChild(slot);
    });
  }

  function renderBuildFiles() {
    var holder = document.getElementById("build-files");
    holder.textContent = "";
    var chosen = selection();
    TYPES.forEach(function (type) {
      var part = chosen[type];
      if (!part) return;
      var row = el("div", "build-file");
      row.appendChild(el("span", "code", part.code));
      part.files.slice().sort(function (a, b) { return a.ext < b.ext ? -1 : 1; }).forEach(function (file) {
        row.appendChild(downloadButton(file, fileName(part, file), true));
      });
      holder.appendChild(row);
    });
  }

  function chosenParts() {
    var chosen = selection();
    return TYPES.map(function (type) { return chosen[type]; }).filter(Boolean);
  }

  // items stay null until the meshes are there; request drops the answers of an older selection.
  var stage = { yaw: -0.5, pitch: 0.25, items: null, request: 0 };
  var hero = { items: null, request: 0, onScreen: true, running: false, drawnAt: 0 };

  function show3d(flat, canvas, on) {
    flat.style.display = on ? "none" : "";
    canvas.hidden = !on;
  }

  function drawStage() {
    var labels = document.getElementById("stage");
    var canvas = document.getElementById("stage-3d");
    var inset = document.getElementById("inset");
    var box = document.getElementById("stage-box");
    box.classList.toggle("is-3d", !!stage.items);
    canvas.hidden = !stage.items;
    document.getElementById("stage-hint").hidden = !stage.items;
    if (!stage.items) {
      inset.hidden = true;
      labels.setAttribute("viewBox", "-38 -33 90 66");
      renderFlat(labels, selection(), { id: "shade-s-", colors: state.color, explode: state.explode, labels: true });
      return;
    }
    var view = STAGE_VIEW;
    render.draw(canvas, paint(stage.items, state.color, state.explode), {
      yaw: stage.yaw,
      pitch: stage.pitch,
      center: STAGE_CENTER,
      span: [view.width, view.height],
      shift: [-(view.x + view.width / 2), 0]
    });
    labels.setAttribute("viewBox", [view.x, view.y, view.width, view.height].join(" "));
    clear(labels);
    // Seen from too high, the parts hide each other and the labels point nowhere.
    if (Math.abs(stage.pitch) < 0.7) {
      drawLabels(labels, stage.items.map(function (item) {
        var middle = (item.mesh.zMin + item.mesh.zMax) / 2 + EXPLODE_3D[item.part.type] * state.explode;
        return { part: item.part, radius: item.mesh.radius, y: -(middle - STAGE_CENTER) * Math.cos(stage.pitch) };
      }));
    }
    // The whole Vor stays in sight while it is taken apart.
    inset.hidden = state.explode < 0.15;
    if (!inset.hidden) {
      render.draw(document.getElementById("inset-3d"), paint(stage.items, state.color, 0),
        steady(stage.items, stage.yaw, Math.max(stage.pitch, 0.5)));
    }
  }

  function updateStage() {
    var request = ++stage.request;
    drawStage();
    loadItems(chosenParts()).then(function (items) {
      if (request !== stage.request) return;
      stage.items = items;
      drawStage();
    }).catch(function (error) {
      if (request !== stage.request) return;
      reportFlat(error);
      stage.items = null;
      drawStage();
    });
  }

  function drawHero(time) {
    var seconds = reducedMotion ? 0 : time / 1000;
    var view = steady(hero.items, seconds * 0.7 - 0.6, 0.5);
    view.span = [view.span[0] * 1.08, view.span[1] * 1.08];
    view.lean = { azimuth: seconds * 1.6, angle: reducedMotion ? 0 : 0.11 };
    view.ink = 1.6;
    render.draw(document.getElementById("hero-3d"), paint(hero.items, state.color, 0), view);
  }

  // The top spins only while it is on screen, at about 30 frames a second to spare the battery.
  function spinHero() {
    if (hero.running || reducedMotion) return;
    hero.running = true;
    requestAnimationFrame(function tick(time) {
      if (!hero.onScreen || !hero.items || document.hidden) {
        hero.running = false;
        return;
      }
      if (time - hero.drawnAt > 30) {
        hero.drawnAt = time;
        drawHero(time);
      }
      requestAnimationFrame(tick);
    });
  }

  function updateHero() {
    var request = ++hero.request;
    var flat = document.getElementById("hero-vor");
    var canvas = document.getElementById("hero-3d");
    function drawFlat() {
      hero.items = null;
      show3d(flat, canvas, false);
      renderFlat(flat, selection(), { id: "shade-h-", colors: state.color, explode: 0 });
    }
    if (!hero.items) drawFlat();
    loadItems(chosenParts()).then(function (items) {
      if (request !== hero.request) return;
      hero.items = items;
      show3d(flat, canvas, true);
      drawHero(performance.now());
      spinHero();
    }).catch(function () {
      if (request === hero.request) drawFlat();
    });
  }

  function init3d() {
    if (!render) return;
    turnable(document.getElementById("stage-3d"), stage, drawStage);
    var canvas = document.getElementById("hero-3d");
    new IntersectionObserver(function (entries) {
      hero.onScreen = entries[entries.length - 1].isIntersecting;
      if (hero.onScreen && hero.items) spinHero();
    }).observe(canvas.parentNode);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && hero.items) spinHero();
    });
    keepDrawn(document.getElementById("stage-3d"), function () { if (stage.items) drawStage(); });
    keepDrawn(canvas, function () { if (hero.items) drawHero(performance.now()); });
    render.onRestore(function () { views.forEach(function (view) { view.redraw(); }); });
  }

  function refresh() {
    renderSlots();
    renderStats();
    renderBuildFiles();
    updateStage();
    updateHero();
  }

  function randomize() {
    TYPES.forEach(function (type) {
      if (vorParts[type].length) state.pick[type] = Math.floor(Math.random() * vorParts[type].length);
      state.color[type] = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    });
    refresh();
  }

  function initBuilder() {
    TYPES.forEach(function (type) {
      state.pick[type] = 0;
      state.color[type] = DEFAULT_COLORS[type];
    });
    document.getElementById("explode").addEventListener("input", function (event) {
      state.explode = event.target.value / 100;
      drawStage();
    });
    document.getElementById("infill").addEventListener("input", function (event) {
      state.infill = Number(event.target.value);
      document.getElementById("infill-out").textContent = state.infill + "%";
      renderStats();
    });
    document.getElementById("random").addEventListener("click", randomize);
    init3d();
    refresh();
  }

  // ---------- catalog ----------

  function downloadButton(file, name, small) {
    var link = el("a", "btn alt" + (small ? " small" : ""), file.ext.toUpperCase());
    link.href = downloadUrl(file.path);
    link.setAttribute("download", name);
    link.title = "Download " + name + " (" + formatSize(file.size) + ")";
    link.addEventListener("click", function (event) {
      // A modified click keeps its usual meaning, such as opening in a new tab.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      save(link, name);
    });
    return link;
  }

  // GitHub serves a STEP as text, and browsers ignore `download` across origins: the page fetches the file and
  // saves it itself, so that every format downloads, under its own name.
  function save(link, name) {
    if (link.getAttribute("aria-busy") === "true") return;
    link.setAttribute("aria-busy", "true");
    fetch(link.href).then(function (response) {
      if (!response.ok) throw new Error(link.href + " answered " + response.status);
      return response.blob();
    }).then(function (blob) {
      var anchor = el("a");
      anchor.href = URL.createObjectURL(new Blob([blob], { type: "application/octet-stream" }));
      anchor.download = name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Revoking at once cancels the download in some browsers.
      setTimeout(function () { URL.revokeObjectURL(anchor.href); }, 60000);
    }).catch(function (error) {
      console.warn("Opening the file instead:", error.message);
      window.location.href = link.href;
    }).then(function () { link.removeAttribute("aria-busy"); });
  }

  function partCard(part) {
    var card = el("article", "card");
    card.appendChild(el("span", "sticker", part.code));
    card.appendChild(thumbnail(part));
    var title = el("h4", null, part.name);
    if (part.nameKo) title.appendChild(el("small", "ko", part.nameKo));
    card.appendChild(title);

    if (part.stats) {
      var mini = el("div", "mini");
      STATS.forEach(function (stat) { mini.appendChild(statRow(stat, part.stats[stat[0]], true)); });
      card.appendChild(mini);
    }
    var sizes = part.files.map(function (f) { return f.ext.toUpperCase() + " " + formatSize(f.size); }).join(" · ");
    var info = sizes;
    if (part.geometry) info = "≈ " + massGrams(part, 20).toFixed(1) + " g @20% · " + sizes;
    if (part.quantity > 1) info = "Print ×" + part.quantity + " · " + info;
    card.appendChild(el("p", "info", info));

    var actions = el("div", "actions");
    part.files.slice().sort(function (a, b) { return a.ext < b.ext ? -1 : 1; }).forEach(function (file) {
      actions.appendChild(downloadButton(file, fileName(part, file), true));
    });
    if (part.type && part.geometry) {
      var use = el("button", "btn small red", "Use");
      use.type = "button";
      use.title = "Use this part in the builder";
      use.addEventListener("click", function () {
        state.pick[part.type] = vorParts[part.type].indexOf(part);
        refresh();
        showTab("build", true);
      });
      actions.appendChild(use);
    }
    card.appendChild(actions);
    return card;
  }

  // The assembled Vor of one design, above its four parts.
  function wholeVor(chosen, variant) {
    var name = humanize(variant);
    var parts = TYPES.map(function (type) { return chosen[type]; });
    var card = el("article", "card whole");

    var view = el("div", "showcase");
    var flat = svg("svg", { viewBox: "-28 -19 56 38", role: "img", "aria-label": "The assembled " + name });
    renderFlat(flat, chosen, { id: "whole-" + variant + "-", colors: DEFAULT_COLORS, explode: 0 });
    view.appendChild(flat);
    upgrade(view, parts, function (canvas, items) {
      var angles = { yaw: -0.6, pitch: 0.36 };
      function redraw() {
        render.draw(canvas, paint(items, DEFAULT_COLORS, 0), steady(items, angles.yaw, angles.pitch));
      }
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "The assembled " + name + ", drag to turn it");
      turnable(canvas, angles, redraw);
      return redraw;
    });
    card.appendChild(view);

    var side = el("div", "whole-side");
    var title = el("h4", null, name);
    title.appendChild(el("small", "ko", "완성품 ASSEMBLED"));
    side.appendChild(title);
    var credit = creditLine(variant);
    if (credit) side.appendChild(credit);
    var stats = el("div", "stats");
    fillStats(stats, chosen, 20);
    side.appendChild(stats);
    var use = el("button", "btn red", "Use this Vor");
    use.type = "button";
    use.addEventListener("click", function () {
      TYPES.forEach(function (type) { state.pick[type] = vorParts[type].indexOf(chosen[type]); });
      refresh();
      showTab("build", true);
    });
    side.appendChild(use);
    publicationLinks(variant).forEach(function (link) { side.appendChild(link); });
    card.appendChild(side);
    return card;
  }

  function group(titleEn, titleKo) {
    var node = el("div", "group");
    var heading = el("h3", null, titleEn);
    if (titleKo) heading.appendChild(el("small", "ko", titleKo));
    node.appendChild(heading);
    return node;
  }

  function catalogGroup(key, list) {
    var segments = key.split("/");
    var labels = CATEGORY[segments[0]] || [humanize(segments[0]), ""];
    var variant = humanize(segments.slice(1).join(" "));
    // "Launcher" + "Base Launcher" reads better as just "Base Launcher".
    var title = !variant ? labels[0] : variant.toLowerCase().indexOf(segments[0]) >= 0 ? variant : labels[0] + " " + variant;
    if (segments[0] === "vor") title = variant;
    var box = group(title, labels[1]);
    var cards = el("div", "cards");
    list.sort(function (a, b) {
      if (a.type) return TYPES.indexOf(a.type) - TYPES.indexOf(b.type);
      return a.code < b.code ? -1 : 1;
    });
    list.forEach(function (part) { cards.appendChild(partCard(part)); });
    var complete = {};
    list.forEach(function (part) { if (part.type && part.geometry) complete[part.type] = part; });
    if (Object.keys(complete).length === TYPES.length) box.appendChild(wholeVor(complete, segments[1]));
    box.appendChild(cards);
    return box;
  }

  // Each category has its own tab; a category without a tab goes to the Info tab.
  var CATALOG_TARGET = { vor: "catalog-vor", launcher: "catalog-launcher", grid: "catalog-grid" };

  function renderCatalog(parts, entries) {
    ["catalog-vor", "catalog-launcher", "catalog-grid", "catalog-sources", "catalog-other"].forEach(function (id) {
      document.getElementById(id).textContent = "";
    });

    // One group per Vor design first (parts in stack order), then every other group in folder order.
    var order = [];
    var groups = {};
    parts.forEach(function (part) {
      var key = part.type ? "vor/" + part.variant : part.group;
      if (!groups[key]) { groups[key] = []; order.push(key); }
      groups[key].push(part);
    });
    function rank(key) { return key.indexOf("vor/") === 0 ? 0 : 1; }
    order.sort(function (a, b) { return rank(a) - rank(b) || (a < b ? -1 : 1); });

    order.forEach(function (key) {
      var target = CATALOG_TARGET[key.split("/")[0]] || "catalog-other";
      document.getElementById(target).appendChild(catalogGroup(key, groups[key]));
    });

    var sources = entries.filter(function (e) {
      return e.type === "blob" && e.path.indexOf(cfg.sourcesRoot) === 0;
    });
    if (sources.length) {
      var box = group("Source files", "원본 파일");
      var list = el("ul", "sources");
      sources.forEach(function (entry) {
        var item = el("li");
        var file = entry.path.slice(entry.path.lastIndexOf("/") + 1);
        item.appendChild(el("span", "name", humanize(file.replace(/\.[^.]+$/, ""))));
        item.appendChild(el("span", "info", formatSize(entry.size || 0)));
        item.appendChild(downloadButton({ ext: file.split(".").pop(), path: entry.path, size: entry.size }, file, true));
        list.appendChild(item);
      });
      box.appendChild(list);
      document.getElementById("catalog-sources").appendChild(box);
    }

    ["catalog-vor", "catalog-launcher"].forEach(function (id) {
      var holder = document.getElementById(id);
      if (!holder.firstChild) holder.appendChild(el("p", "error", "Nothing here yet."));
    });
    // The teaser gives way to the real files once the Grid has some.
    document.getElementById("grid-teaser").hidden = !!document.getElementById("catalog-grid").firstChild;
  }

  // ---------- tabs ----------

  var TABS = ["build", "vor-parts", "launcher", "grid", "info"];
  // Links from before the tabs existed.
  var LEGACY_TABS = { parts: "vor-parts", manual: "info", license: "info" };
  var currentTab = null;

  function showTab(name, scroll) {
    if (TABS.indexOf(name) < 0) name = TABS[0];
    TABS.forEach(function (tab) {
      var active = tab === name;
      document.getElementById("tab-" + tab).classList.toggle("active", active);
      var link = document.getElementById("tab-link-" + tab);
      link.setAttribute("aria-selected", String(active));
      link.tabIndex = active ? 0 : -1;
    });
    if (window.location.hash !== "#" + name && (name !== TABS[0] || window.location.hash)) {
      history.replaceState(null, "", "#" + name);
    }
    if (scroll && currentTab !== name) document.getElementById("tabs").scrollIntoView();
    currentTab = name;
  }

  function tabFromHash() {
    var name = window.location.hash.replace(/^#/, "");
    return LEGACY_TABS[name] || name;
  }

  function initTabs() {
    TABS.forEach(function (tab, index) {
      var link = document.getElementById("tab-link-" + tab);
      link.addEventListener("click", function (event) {
        event.preventDefault();
        showTab(tab, true);
      });
      // Arrow keys move between tabs, as in any tab list.
      link.addEventListener("keydown", function (event) {
        var step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        var next = TABS[(index + step + TABS.length) % TABS.length];
        showTab(next, false);
        document.getElementById("tab-link-" + next).focus();
      });
    });
    window.addEventListener("hashchange", function () { showTab(tabFromHash(), true); });
    var initial = tabFromHash();
    showTab(initial, false);
    if (initial !== TABS[0] && TABS.indexOf(initial) >= 0) document.getElementById("tabs").scrollIntoView();
  }

  // ---------- start ----------

  document.getElementById("repo-link").href = repoUrl;
  Array.prototype.forEach.call(document.querySelectorAll("[data-repo]"), function (link) {
    link.href = repoUrl + link.getAttribute("data-repo");
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-zip]"), function (link) {
    link.href = repoUrl + "/archive/refs/heads/" + branch + ".zip";
  });
  document.getElementById("open-box").addEventListener("click", function (event) {
    event.preventDefault();
    document.body.classList.add("opened");
    showTab("build", false);
    document.getElementById("tabs").scrollIntoView();
  });
  initTabs();

  Promise.all([loadTree(), loadMeta()]).then(function (results) {
    var entries = results[0].tree || [];
    designs = results[1][cfg.modelsRoot + "vor/designs.json"] || {};
    var parts = collectParts(entries, results[1]);
    assignCodes(parts);
    parts.forEach(function (part) {
      if (part.type && part.geometry) vorParts[part.type].push(part);
    });
    TYPES.forEach(function (type) {
      vorParts[type].sort(function (a, b) { return a.variant < b.variant ? -1 : 1; });
    });
    renderCatalog(parts, entries);
    initBuilder();
  }).catch(function () {
    ["catalog-vor", "catalog-launcher"].forEach(function (id) {
      var catalog = document.getElementById(id);
      catalog.textContent = "";
      var message = el("p", "error", "Could not open the parts box. ");
      var link = el("a", null, "Browse the files on GitHub instead.");
      link.href = repoUrl + "/tree/" + branch + "/models";
      message.appendChild(link);
      catalog.appendChild(message);
    });
  });
})();
