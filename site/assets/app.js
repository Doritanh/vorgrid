(function () {
  "use strict";

  var cfg = window.VORGRID_CONFIG;
  var host = window.location.hostname;
  var owner = cfg.owner;
  var repo = cfg.repo;
  if (/\.github\.io$/.test(host)) {
    var firstSegment = window.location.pathname.split("/").filter(Boolean)[0];
    owner = host.split(".")[0];
    if (firstSegment) repo = firstSegment;
  }
  var branch = cfg.branch;

  var repoUrl = "https://github.com/" + owner + "/" + repo;
  var rawBase = "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + branch + "/";
  var treeUrl = "https://api.github.com/repos/" + owner + "/" + repo + "/git/trees/" + branch + "?recursive=1";

  // Display names and short descriptions for folders of the layout described in docs/repository-layout.md.
  var LABELS = {
    vor: ["Vor parts", "Mix and match to build a spinning top"],
    axis: ["Axis", "the tip"],
    rotor: ["Rotor", "the hitting part"],
    socket: ["Socket", "connects to the Launcher"],
    launcher: ["Launchers", "spin your Vor up"],
    grid: ["Grid", "the arena"]
  };

  document.getElementById("repo-link").href = repoUrl;
  document.getElementById("zip-link").href = repoUrl + "/archive/refs/heads/" + branch + ".zip";

  function fetchJson(url) {
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } }).then(function (r) {
      if (!r.ok) throw new Error(url + " answered " + r.status);
      return r.json();
    });
  }

  // The GitHub API is the live source. manifest.json (written at deploy time) covers API rate limits.
  function loadTree() {
    return fetchJson(treeUrl).catch(function () { return fetchJson("manifest.json"); });
  }

  function formatSize(bytes) {
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // Turns flat paths into { folders: {name: node}, parts: {baseName: [{ext, path, size}]} }.
  function buildTree(entries, root) {
    var top = { folders: {}, parts: {} };
    entries.forEach(function (entry) {
      if (entry.type !== "blob" || entry.path.indexOf(root) !== 0) return;
      var segments = entry.path.slice(root.length).split("/");
      var file = segments.pop();
      var dot = file.lastIndexOf(".");
      if (dot <= 0) return;
      var node = top;
      segments.forEach(function (name) {
        node.folders[name] = node.folders[name] || { folders: {}, parts: {} };
        node = node.folders[name];
      });
      var base = file.slice(0, dot);
      (node.parts[base] = node.parts[base] || []).push({
        ext: file.slice(dot + 1).toLowerCase(),
        path: entry.path,
        size: entry.size || 0
      });
    });
    return top;
  }

  function humanize(name) {
    return name.replace(/[-_]/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function renderPart(base, files) {
    var li = el("li", "part");
    li.appendChild(el("span", "name", humanize(base)));
    files.sort(function (a, b) { return a.ext < b.ext ? -1 : 1; }).forEach(function (file) {
      var link = el("a", "button", "▼ " + file.ext.toUpperCase());
      link.href = rawBase + file.path.split("/").map(encodeURIComponent).join("/");
      link.setAttribute("download", base + "." + file.ext);
      link.title = "Download " + base + "." + file.ext;
      li.appendChild(link);
      if (file.size) li.appendChild(el("span", "size", formatSize(file.size)));
    });
    return li;
  }

  function renderNode(node) {
    var list = el("ul");
    Object.keys(node.folders).sort().forEach(function (name) {
      var li = el("li", "folder");
      var label = el("span", "label", (LABELS[name] || [humanize(name)])[0]);
      if (LABELS[name] && LABELS[name][1]) label.appendChild(el("span", "note", " — " + LABELS[name][1]));
      li.appendChild(label);
      li.appendChild(renderNode(node.folders[name]));
      list.appendChild(li);
    });
    Object.keys(node.parts).sort().forEach(function (base) {
      list.appendChild(renderPart(base, node.parts[base]));
    });
    return list;
  }

  function render(tree) {
    var catalog = document.getElementById("catalog");
    var entries = tree.tree || [];
    var sections = [
      { root: cfg.modelsRoot, title: "3D models" },
      { root: cfg.sourcesRoot, title: "Design sources (SolidCraft .sc)" }
    ];
    catalog.textContent = "";
    var rendered = 0;
    sections.forEach(function (section) {
      var node = buildTree(entries, section.root);
      if (!Object.keys(node.folders).length && !Object.keys(node.parts).length) return;
      var heading = el("h3", null, section.title);
      heading.style.color = "#ff00ff";
      catalog.appendChild(heading);
      catalog.appendChild(renderNode(node));
      rendered++;
    });
    if (!rendered) catalog.appendChild(el("p", "error", "No files found in the repository yet."));
  }

  loadTree().then(render).catch(function () {
    var catalog = document.getElementById("catalog");
    catalog.textContent = "";
    var message = el("p", "error", "Could not load the catalog. ");
    var link = el("a", null, "Browse the files on GitHub instead.");
    link.href = repoUrl + "/tree/" + branch + "/models";
    message.appendChild(link);
    catalog.appendChild(message);
  });
})();
