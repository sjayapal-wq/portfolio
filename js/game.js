// Forest game: a pixel scene with a signpost. Turning shows a different part of the portfolio.
(function () {
  "use strict";

  var canvas = document.getElementById("scene");
  var ctx = canvas.getContext("2d");
  var panelTitle = document.getElementById("panel-title");
  var panelBody = document.getElementById("panel-body");
  var buttons = document.querySelectorAll("[data-view]");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = canvas.width;
  var H = canvas.height;
  var HORIZON = 96;
  var FADE_MS = 260;
  var FONT = '8px "Press Start 2P"';

  // Links such as game.html#music open straight into that part of the forest.
  var HASHES = { about: "left", music: "right", projects: "up", contact: "down" };
  var OPPOSITE = { left: "right", right: "left", up: "down", down: "up" };
  var KEYS = {
    ArrowLeft: "left", a: "left",
    ArrowRight: "right", d: "right",
    ArrowUp: "up", w: "up",
    ArrowDown: "down", s: "down",
  };
  var BOARDS = [
    { label: "PROJECTS", dir: "up" },
    { label: "ABOUT", dir: "left" },
    { label: "MUSIC", dir: "right" },
    { label: "CONTACT", dir: "down" },
  ];
  // How far the far end of the path bends in each view.
  var PATH_BEND = { center: 0, left: -46, right: 46, up: 0, down: 0 };
  var MOON_X = { center: 244, left: 70, right: 252, up: 262, down: 92 };

  var current = "center";
  var changedAt = -FADE_MS;
  var scenery = {};
  var stars = [];
  var flies = [];

  function seeded(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  // ---------- Drawing helpers ----------

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function disc(cx, cy, r, color) {
    ctx.fillStyle = color;
    for (var dy = -r; dy <= r; dy++) {
      var dx = Math.floor(Math.sqrt(r * r - dy * dy));
      ctx.fillRect(Math.round(cx) - dx, Math.round(cy) + dy, dx * 2 + 1, 1);
    }
  }

  function glow(cx, cy, r, strength) {
    disc(cx, cy, r, "rgba(242, 169, 59, " + strength * 0.5 + ")");
    disc(cx, cy, Math.round(r * 0.65), "rgba(242, 169, 59, " + strength * 0.7 + ")");
    disc(cx, cy, Math.round(r * 0.35), "rgba(255, 210, 122, " + strength + ")");
  }

  function arrow(x, y, dir) {
    var shapes = {
      left: ["..x", ".xx", "xxx", ".xx", "..x"],
      right: ["x..", "xx.", "xxx", "xx.", "x.."],
      up: ["..x..", ".xxx.", "xxxxx", "..x..", "..x.."],
      down: ["..x..", "..x..", "xxxxx", ".xxx.", "..x.."],
    }[dir];
    ctx.fillStyle = "#ffd27a";
    shapes.forEach(function (row, r) {
      for (var c = 0; c < row.length; c++) {
        if (row[c] === "x") ctx.fillRect(x + c, y + r, 1, 1);
      }
    });
  }

  // ---------- Scenery ----------

  function buildScenery() {
    var rand = seeded(11);
    for (var i = 0; i < 60; i++) {
      stars.push({
        x: Math.floor(rand() * W),
        y: Math.floor(rand() * (HORIZON - 10)),
        phase: rand() * 6.28,
      });
    }
    for (var f = 0; f < 18; f++) {
      flies.push({
        x: rand() * W,
        y: HORIZON - 10 + rand() * (H - HORIZON),
        range: 6 + rand() * 12,
        speed: 0.2 + rand() * 0.3,
        phase: rand() * 6.28,
      });
    }

    ["center", "left", "right", "up", "down"].forEach(function (view, index) {
      var r = seeded(101 + index * 37);
      var back = [];
      var mid = [];
      for (var x = -6; x < W + 6; x += 9 + Math.round(r() * 10)) {
        back.push({ x: x, h: 26 + Math.round(r() * 20) });
      }
      for (var m = 0; m < W; m += 28 + Math.round(r() * 26)) {
        // Keep the middle of the scene a little more open.
        if (Math.abs(m - W / 2) > 38) mid.push({ x: m, h: 52 + Math.round(r() * 28) });
      }
      scenery[view] = { back: back, mid: mid, hillSeed: index * 1.7 };
    });
  }

  function drawSky(view, t) {
    var bands = ["#04060d", "#060a18", "#081024", "#0b1730", "#10204a", "#17295a"];
    var bandHeight = Math.ceil(HORIZON / bands.length);
    bands.forEach(function (color, i) {
      rect(0, i * bandHeight, W, bandHeight, color);
    });

    stars.forEach(function (star) {
      var bright = reduceMotion ? 0.7 : 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.0006 + star.phase));
      ctx.fillStyle = "rgba(243, 232, 210, " + bright.toFixed(2) + ")";
      ctx.fillRect(star.x, star.y, 1, 1);
    });

    var mx = MOON_X[view];
    disc(mx, 28, 17, "rgba(243, 232, 210, 0.05)");
    disc(mx, 28, 13, "rgba(243, 232, 210, 0.08)");
    disc(mx, 28, 9, "#f3e8d2");
    disc(mx + 3, 26, 2, "#d8cbb2");
    disc(mx - 3, 31, 1, "#d8cbb2");
  }

  function drawHills(view) {
    var seed = scenery[view].hillSeed;
    ctx.fillStyle = "#0d1634";
    for (var x = 0; x < W; x++) {
      var y = HORIZON - 16 - Math.sin(x * 0.03 + seed) * 6 - Math.sin(x * 0.011 + seed * 2) * 8;
      ctx.fillRect(x, Math.round(y), 1, HORIZON - Math.round(y) + 2);
    }
  }

  function drawGround(view) {
    rect(0, HORIZON, W, H - HORIZON, "#0a1c13");
    for (var y = HORIZON + 6; y < H; y += 12) {
      rect(0, y, W, 2, "#0c2418");
    }

    // The path widens toward the viewer and bends away in the side views.
    for (var row = HORIZON; row < H; row++) {
      var t = (row - HORIZON) / (H - HORIZON);
      var half = 4 + t * 54;
      var cx = W / 2 + PATH_BEND[view] * Math.pow(1 - t, 1.5);
      rect(cx - half, row, half * 2, 1, "#2a2440");
      rect(cx - half, row, 1, 1, "#3d3560");
      rect(cx + half - 1, row, 1, 1, "#3d3560");
    }
  }

  function drawTrees(view) {
    var set = scenery[view];
    set.back.forEach(function (tree) {
      window.Sprites.pine(ctx, tree.x, HORIZON + 4, tree.h, "#0a2016");
    });
    set.mid.forEach(function (tree) {
      window.Sprites.pine(ctx, tree.x, HORIZON + 22, tree.h, "#0f3322");
    });
  }

  function drawFrontTrees() {
    [[6, 150], [34, 118], [W - 8, 150], [W - 38, 124]].forEach(function (tree) {
      window.Sprites.pine(ctx, tree[0], H - 4, tree[1], "#05110a");
    });
  }

  function drawFireflies(t) {
    flies.forEach(function (fly) {
      var time = reduceMotion ? 0 : t * 0.001;
      var x = fly.x + Math.sin(time * fly.speed + fly.phase) * fly.range;
      var y = fly.y + Math.cos(time * fly.speed * 0.8 + fly.phase) * (fly.range * 0.5);
      var pulse = 0.5 + 0.5 * Math.sin(time * 1.4 + fly.phase);
      ctx.fillStyle = "rgba(242, 169, 59, " + (0.1 + pulse * 0.15).toFixed(2) + ")";
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      ctx.fillStyle = "rgba(255, 210, 122, " + (0.5 + pulse * 0.5).toFixed(2) + ")";
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    });
  }

  // ---------- Props for each view ----------

  function drawSignpost() {
    // Post, arm and hanging lantern.
    rect(158, 34, 4, 114, "#5a3d26");
    rect(158, 34, 1, 114, "#6f4b30");
    rect(160, 34, 18, 2, "#5a3d26");
    window.Sprites.draw(ctx, "lantern", 172, 36, 1);
    glow(176, 41, 24, 0.14);
    // Soft shadow at the foot of the post.
    rect(150, 148, 20, 2, "#06130b");

    ctx.font = FONT;
    ctx.textBaseline = "top";
    BOARDS.forEach(function (board, i) {
      var y = 52 + i * 15;
      var w = Math.round(ctx.measureText(board.label).width) + 8;
      var x = Math.round(W / 2 - w / 2);
      rect(x - 1, y - 1, w + 2, 14, "#2c1c10");
      rect(x, y, w, 12, "#7a5230");
      rect(x, y, w, 1, "#94673c");
      ctx.fillStyle = "#f3e8d2";
      ctx.fillText(board.label, x + 4, y + 2);
      if (board.dir === "left") arrow(x - 8, y + 3, "left");
      else arrow(x + w + 3, y + 3, board.dir);
    });
  }

  function drawCabin() {
    // Roof, walls, window, door and chimney.
    rect(144, 70, 6, 14, "#1c1428");
    for (var row = 0; row < 20; row++) {
      var w = 8 + row * 3.4;
      rect(130 - w / 2, 80 + row, Math.round(w), 1, row < 2 ? "#3b2a52" : "#241a36");
    }
    rect(100, 100, 60, 28, "#3a2a22");
    rect(100, 100, 60, 2, "#4a3629");
    glow(117, 113, 20, 0.16);
    rect(110, 107, 14, 11, "#f2a93b");
    rect(116, 107, 1, 11, "#5a3d26");
    rect(110, 112, 14, 1, "#5a3d26");
    rect(136, 106, 12, 22, "#24160f");
    rect(145, 117, 1, 2, "#f2a93b");

    // Lantern post beside the cabin.
    rect(183, 104, 2, 30, "#5a3d26");
    window.Sprites.draw(ctx, "lantern", 180, 94, 1);
    glow(184, 99, 20, 0.14);
  }

  function drawMusicGlade(t) {
    // Faint staff lines across the sky.
    for (var i = 0; i < 5; i++) {
      rect(0, 40 + i * 6, W, 1, "rgba(163, 132, 230, 0.28)");
    }

    var bob = reduceMotion ? 0 : Math.round(Math.sin(t * 0.0012) * 2);
    glow(160, 82 + bob, 30, 0.1);
    window.Sprites.draw(ctx, "violin", 145, 58 + bob, 3);

    // Notes drift upward and wrap around.
    for (var n = 0; n < 4; n++) {
      var phase = reduceMotion ? n * 22 : (t * 0.012 + n * 22) % 88;
      var x = 100 + n * 36 + (n % 2) * 6;
      var y = 108 - phase;
      window.Sprites.draw(ctx, "note", x, Math.round(y), 2);
    }

    // A flat stone to stand on.
    rect(138, 120, 44, 4, "#2a2440");
    rect(142, 124, 36, 2, "#1d1830");
  }

  function drawProjectLanterns() {
    // A branch across the top with three lanterns, one for each project.
    rect(0, 14, W, 4, "#2d1f15");
    rect(0, 14, W, 1, "#3d2a1c");
    var drops = [[80, 26], [160, 44], [240, 32]];
    drops.forEach(function (drop, i) {
      var x = drop[0];
      var length = drop[1];
      rect(x, 18, 1, length, "#5a3d26");
      window.Sprites.draw(ctx, "lantern", x - 13, 18 + length, 3);
      glow(x, 18 + length + 15, 32, 0.12);
      ctx.font = FONT;
      ctx.textBaseline = "top";
      ctx.fillStyle = "#f3e8d2";
      ctx.fillText(String(i + 1), x - 3, 18 + length + 36);
    });
  }

  function drawMailbox() {
    rect(157, 90, 5, 58, "#5a3d26");
    rect(142, 74, 36, 18, "#4a2a82");
    rect(142, 74, 36, 2, "#6a45ab");
    rect(145, 71, 30, 3, "#4a2a82");
    rect(148, 82, 24, 2, "#1a1030");
    rect(178, 64, 3, 22, "#d63f9b");
    rect(178, 64, 10, 5, "#f27cc0");
    rect(150, 148, 20, 2, "#06130b");

    window.Sprites.draw(ctx, "lantern", 196, 118, 2);
    glow(205, 128, 22, 0.14);
    rect(204, 140, 2, 8, "#5a3d26");
  }

  var PROPS = {
    center: drawSignpost,
    left: drawCabin,
    right: drawMusicGlade,
    up: drawProjectLanterns,
    down: drawMailbox,
  };

  // ---------- Frame ----------

  function render(now) {
    drawSky(current, now);
    drawHills(current);
    drawGround(current);
    drawTrees(current);
    PROPS[current](now);
    drawFrontTrees();
    drawFireflies(now);

    var fade = 1 - Math.min((now - changedAt) / FADE_MS, 1);
    if (fade > 0 && !reduceMotion) {
      rect(0, 0, W, H, "rgba(5, 7, 15, " + fade.toFixed(2) + ")");
    }
  }

  var lastDraw = 0;

  function loop(now) {
    if (now - lastDraw > 33) {
      render(now);
      lastDraw = now;
    }
    requestAnimationFrame(loop);
  }

  // ---------- Panel and input ----------

  function showPanel(view) {
    var template = document.getElementById("view-" + view);
    panelTitle.textContent = template.dataset.title;
    panelBody.replaceChildren(template.content.cloneNode(true));
  }

  function setView(view) {
    if (view === current) return;
    current = view;
    changedAt = performance.now();
    showPanel(view);
    buttons.forEach(function (button) {
      button.setAttribute("aria-current", button.dataset.view === view ? "true" : "false");
    });
    if (reduceMotion) render(changedAt);
  }

  function turn(direction) {
    setView(current === OPPOSITE[direction] ? "center" : direction);
  }

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      setView(button.dataset.view);
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (KEYS[key]) {
      event.preventDefault();
      turn(KEYS[key]);
    } else if (key === "Escape") {
      setView("center");
    }
  });

  // Wait for the pixel font so the sign text is drawn correctly.
  buildScenery();
  showPanel("center");
  buttons.forEach(function (button) {
    button.setAttribute("aria-current", button.dataset.view === "center" ? "true" : "false");
  });

  function start() {
    var fromHash = HASHES[window.location.hash.slice(1)];
    if (fromHash) setView(fromHash);
    render(performance.now());
    if (!reduceMotion) requestAnimationFrame(loop);
  }

  var fontReady = document.fonts && document.fonts.load ? document.fonts.load(FONT) : Promise.resolve();
  fontReady.then(start, start);
})();
