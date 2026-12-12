// Forest game: a pixel girl walks from the signpost to each part of the portfolio.
(function () {
  "use strict";

  var canvas = document.getElementById("scene");
  var ctx = canvas.getContext("2d");
  var panelTitle = document.getElementById("panel-title");
  var panelBody = document.getElementById("panel-body");
  var viewButtons = document.querySelectorAll("[data-view]");
  var walkButtons = document.querySelectorAll("[data-walk]");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = canvas.width;
  var H = canvas.height;
  var HORIZON = 96;
  var FADE_MS = 260;
  var SPEED = 38; // scene pixels per second
  var FONT = '8px "Press Start 2P"';
  var VIEWS = ["center", "left", "right", "up", "down", "lake", "grove"];

  // Links such as game.html#music open straight into that part of the forest.
  var HASHES = { about: "left", music: "right", projects: "up", contact: "down", lake: "lake", sports: "lake", skills: "grove", languages: "grove" };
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
    { label: "SKILLS", dir: "grove" },
    { label: "MUSIC", dir: "right" },
    { label: "LAKE", dir: "lake" },
    { label: "CONTACT", dir: "down" },
  ];
  // How far the far end of the path bends in each view.
  var PATH_BEND = { center: 0, left: -46, right: 46, up: 0, down: 0, lake: -22, grove: 12 };
  var MOON_X = { center: 244, left: 70, right: 252, up: 262, down: 92, lake: 240, grove: 298 };

  // Where the girl starts (at the signpost) and the places she can stop.
  var START = { x: 160, y: 172 };

  // The big mushrooms, one for each programming or web language, in the order she hops across them.
  var MUSH = [
    { id: "python", label: "PYTHON", x: 92, y: 162, dim: "#6b4a14", lit: "#f2a93b" },
    { id: "cplus", label: "C++", x: 222, y: 152, dim: "#3a2a66", lit: "#a384e6" },
    { id: "html", label: "HTML", x: 150, y: 134, dim: "#6b1f4d", lit: "#f27cc0" },
    { id: "sql", label: "SQL", x: 186, y: 112, dim: "#14452a", lit: "#5cb97d" },
  ];
  var ORDER = MUSH.map(function (m) {
    return m.id;
  });
  var MUSH_BY_ID = {};
  MUSH.forEach(function (m) {
    MUSH_BY_ID[m.id] = m;
  });

  // The languages she speaks, with a country flag each, a short code and her level.
  var FLAGS = [
    { kind: "az", code: "AZ", level: "C2" },
    { kind: "tr", code: "TR", level: "C2" },
    { kind: "en", code: "EN", level: "C1" },
    { kind: "ru", code: "RU", level: "C1" },
    { kind: "it", code: "IT", level: "A2" },
    { kind: "ar", code: "AR", level: "A2" },
  ];

  var STATIONS = {
    right: {
      violin: { x: 160, y: 142 },
      piano: { x: 100, y: 154 },
      mic: { x: 224, y: 150 },
    },
    lake: {
      badminton: { x: 100, y: 152 },
      swim: { x: 216, y: 128 },
    },
    grove: {},
  };
  MUSH.forEach(function (m) {
    STATIONS.grove[m.id] = { x: m.x, y: m.y };
  });
  var DEST = {
    center: START,
    left: { x: 142, y: 138 },
    right: STATIONS.right.violin,
    up: { x: 160, y: 140 },
    down: { x: 170, y: 136 },
    lake: STATIONS.lake.badminton,
    grove: STATIONS.grove.python,
  };

  var LANTERNS = [
    { x: 80, drop: 26 },
    { x: 160, drop: 44 },
    { x: 240, drop: 32 },
  ];
  // Short facts about her part in each project. Lines are at most nine letters wide.
  var CARDS = [
    ["INTRO", "RECORDING", "PROJECT", "DATA"],
    ["TEACHING", "THE CODE", "TO THE", "STUDENTS"],
    ["VIDEO", "EDITING", "USB CABLE", "TESTING"],
  ];
  var MAILBOX = { x: 184, y: 88, w: 32, h: 46 };
  var HOUSE_FRIENDS = [
    { who: "brunette", x: 98, y: 134 },
    { who: "blonde", x: 116, y: 134 },
  ];
  var COURT_FRIENDS = [
    { who: "brunette", x: 84, y: 126 },
    { who: "blonde", x: 116, y: 126 },
  ];
  var LAKE = { cx: 232, cy: 128, rx: 72, ry: 22 };
  var NET = { x: 62, w: 76, y: 138, height: 16 };
  var COURT_HIT = { x: 56, y: 104, w: 90, h: 58 };

  var current = "center";
  var changedAt = -FADE_MS;
  var scenery = {};
  var stars = [];
  var flies = [];

  // The girl: position, where she is heading, and what she is doing.
  var hero = { x: START.x, y: START.y, z: 0, facing: "back", moving: false };
  var hop = null; // a jump between mushrooms: from, to, elapsed time and duration
  var tourIndex = -1; // which mushroom the opening hop sequence is heading for
  var landedFor = 0;
  var litAmount = {};
  var target = null;
  var autoBack = false;
  var manual = 0; // +1 walking closer, -1 walking back, set by held keys
  var walkClock = 0;
  var arrivedAt = null;
  var activeLantern = -1;
  var chosenStation = "";
  var mailOpen = false;
  var mailAmount = 0;
  var pendingMail = false;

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

  function discOn(g, cx, cy, r, color) {
    g.fillStyle = color;
    for (var dy = -r; dy <= r; dy++) {
      var dx = Math.floor(Math.sqrt(r * r - dy * dy));
      g.fillRect(Math.round(cx) - dx, Math.round(cy) + dy, dx * 2 + 1, 1);
    }
  }

  function disc(cx, cy, r, color) {
    discOn(ctx, cx, cy, r, color);
  }

  // Blend two #rrggbb colours; amount 0 gives the first, 1 gives the second.
  function mix(from, to, amount) {
    var a = parseInt(from.slice(1), 16);
    var b = parseInt(to.slice(1), 16);
    var channel = function (shift) {
      var x = (a >> shift) & 255;
      var y = (b >> shift) & 255;
      return Math.round(x + (y - x) * amount);
    };
    return "rgb(" + channel(16) + "," + channel(8) + "," + channel(0) + ")";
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
      lake: ["..xxx", "...xx", "..x.x", ".x..x", "x...."],
      grove: ["xxx..", "xx...", "x.x..", "x..x.", "....x"],
    }[dir];
    ctx.fillStyle = "#ffd27a";
    shapes.forEach(function (row, r) {
      for (var c = 0; c < row.length; c++) {
        if (row[c] === "x") ctx.fillRect(x + c, y + r, 1, 1);
      }
    });
  }

  // People shrink as they walk away from the viewer.
  function scaleAt(y) {
    return 0.5 + (y - HORIZON) * 0.0135;
  }

  function inWater(point) {
    var dx = (point.x - LAKE.cx) / LAKE.rx;
    var dy = (point.y - LAKE.cy) / LAKE.ry;
    return dx * dx + dy * dy < 1;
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

    VIEWS.forEach(function (view, index) {
      var r = seeded(101 + index * 37);
      var back = [];
      var mid = [];
      for (var x = -6; x < W + 6; x += 9 + Math.round(r() * 10)) {
        back.push({ x: x, h: 26 + Math.round(r() * 20) });
      }
      for (var m = 0; m < W; m += 28 + Math.round(r() * 26)) {
        // Keep the middle of the scene a little more open, and the lake clear.
        if (Math.abs(m - W / 2) <= 38) continue;
        if (view === "lake" && m > 150) continue;
        mid.push({ x: m, h: 52 + Math.round(r() * 28) });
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

  function drawFrontTrees(view) {
    var trees = [[6, 150], [34, 118]];
    // The lake and the flags need the right-hand side open.
    if (view !== "lake" && view !== "grove") trees.push([W - 8, 150], [W - 38, 124]);
    trees.forEach(function (tree) {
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
    rect(150, 148, 20, 2, "#06130b");

    ctx.font = FONT;
    ctx.textBaseline = "top";
    BOARDS.forEach(function (board, i) {
      var y = 50 + i * 15;
      var w = Math.round(ctx.measureText(board.label).width) + 8;
      var x = Math.round(W / 2 - w / 2);
      rect(x - 1, y - 1, w + 2, 14, "#2c1c10");
      rect(x, y, w, 12, "#7a5230");
      rect(x, y, w, 1, "#94673c");
      ctx.fillStyle = "#f3e8d2";
      ctx.fillText(board.label, x + 4, y + 2);
      if (board.dir === "left") arrow(x - 8, y + 3, "left");
      else if (board.dir === "grove") arrow(x - 8, y + 3, "grove");
      else arrow(x + w + 3, y + 3, board.dir);
    });
  }

  function drawCabin() {
    // Chimney, roof, walls, window and door.
    rect(144, 62, 6, 14, "#1c1428");
    for (var row = 0; row < 24; row++) {
      var w = 8 + row * 3.2;
      rect(130 - w / 2, 72 + row, Math.round(w), 1, row < 2 ? "#3b2a52" : "#241a36");
    }
    rect(100, 96, 60, 32, "#3a2a22");
    rect(100, 96, 60, 2, "#4a3629");
    glow(115, 110, 20, 0.16);
    rect(108, 104, 14, 11, "#f2a93b");
    rect(114, 104, 1, 11, "#5a3d26");
    rect(108, 109, 14, 1, "#5a3d26");
    rect(136, 110, 12, 18, "#24160f");
    rect(145, 119, 1, 2, "#f2a93b");

    // The house is named ADA.
    rect(125, 97, 34, 11, "#2c1c10");
    rect(126, 98, 32, 9, "#7a5230");
    ctx.font = FONT;
    ctx.textBaseline = "top";
    ctx.fillStyle = "#f3e8d2";
    ctx.fillText("ADA", 130, 98);

    // Lantern post beside the cabin.
    rect(183, 104, 2, 30, "#5a3d26");
    window.Sprites.draw(ctx, "lantern", 180, 94, 1);
    glow(184, 99, 20, 0.14);
  }

  function drawPiano() {
    // Sheet music, lid, body, keys and legs.
    rect(96, 104, 8, 6, "#f3e8d2");
    rect(80, 110, 40, 5, "#3d2a45");
    rect(80, 115, 40, 25, "#2a1b2e");
    rect(80, 115, 40, 1, "#4a3552");
    rect(82, 118, 36, 10, "#1d1121");
    rect(82, 131, 36, 6, "#f3e8d2");
    for (var key = 0; key < 12; key++) {
      rect(82 + key * 3, 131, 1, 6, "#9a917f");
      if (key % 7 !== 2 && key % 7 !== 6 && key < 11) rect(84 + key * 3, 131, 2, 4, "#12081f");
    }
    rect(82, 140, 3, 6, "#1c1224");
    rect(115, 140, 3, 6, "#1c1224");
  }

  function drawMic() {
    rect(232, 133, 1, 19, "#8a8a9a");
    rect(227, 152, 11, 1, "#8a8a9a");
    rect(229, 126, 6, 7, "#2b2b38");
    rect(230, 127, 4, 3, "#6a6a7a");
  }

  function drawMusicGlade(t) {
    // Faint staff lines across the sky.
    for (var i = 0; i < 5; i++) {
      rect(0, 40 + i * 6, W, 1, "rgba(163, 132, 230, 0.28)");
    }

    drawPiano();

    // A flat stone to stand on.
    rect(138, 142, 44, 4, "#2a2440");
    rect(142, 146, 36, 2, "#1d1830");

    // The violin hovers until she arrives, then drifts down into her hands.
    var bob = reduceMotion ? 0 : Math.round(Math.sin(t * 0.0012) * 2);
    var violinY = 84 + bob;
    var show = true;
    if (arrivedAt !== null) {
      var progress = Math.min((t - arrivedAt) / 500, 1);
      violinY = 84 + progress * 36;
      show = progress < 1;
    }
    if (show) {
      glow(160, violinY + 16, 30, 0.1);
      window.Sprites.draw(ctx, "violin", 150, Math.round(violinY), 2);
    }
  }

  function drawNotes(t, originX, originY) {
    // Notes float up and fade away.
    for (var n = 0; n < 4; n++) {
      var phase = reduceMotion ? n * 14 : (t * 0.012 + n * 14) % 56;
      var x = originX + n * 9 + (n % 2) * 5;
      var y = originY - phase;
      window.Sprites.draw(ctx, "note", Math.round(x), Math.round(y), 1);
    }
  }

  function drawProjectLanterns() {
    // A branch across the top with three lanterns, one for each project.
    rect(0, 14, W, 4, "#2d1f15");
    rect(0, 14, W, 1, "#3d2a1c");
    LANTERNS.forEach(function (lantern, i) {
      var x = lantern.x;
      var top = 18 + lantern.drop;
      var active = i === activeLantern;
      rect(x, 18, 1, lantern.drop, "#5a3d26");

      // The card for the lantern she is standing under is drawn on top of the trees later.
      if (active && lanternReached(i)) return;
      window.Sprites.draw(ctx, "lantern", x - 13, top, 3);
      glow(x, top + 15, active ? 46 : 32, active ? 0.26 : 0.12);
      ctx.font = FONT;
      ctx.textBaseline = "top";
      ctx.fillStyle = active ? "#ffd27a" : "#f3e8d2";
      ctx.fillText(String(i + 1), x - 3, top + 36);
    });
  }

  // When she stands under a lantern, a card with her part in the project replaces it.
  function lanternReached(index) {
    return !hero.moving && Math.abs(hero.x - LANTERNS[index].x) < 1.5 && Math.abs(hero.y - DEST.up.y) < 1.5;
  }

  function drawReachedCard() {
    if (current !== "up" || activeLantern < 0 || !lanternReached(activeLantern)) return;
    drawCard(LANTERNS[activeLantern].x, 18 + LANTERNS[activeLantern].drop, CARDS[activeLantern], activeLantern + 1);
  }

  function drawCard(x, top, lines, number) {
    var width = 9 * 8 + 10;
    var height = (lines.length + 1) * 10 + 8;
    var left = Math.round(x - width / 2);
    glow(x, top + height / 2, 44, 0.12);
    rect(left - 1, top - 1, width + 2, height + 2, "#f2a93b");
    rect(left, top, width, height, "#150d24");
    ctx.font = FONT;
    ctx.textBaseline = "top";
    ctx.fillStyle = "#ffd27a";
    ctx.fillText("PROJECT " + number, left + 5, top + 5);
    rect(left + 5, top + 15, width - 10, 1, "#4a2a82");
    ctx.fillStyle = "#f3e8d2";
    lines.forEach(function (line, row) {
      ctx.fillText(line, left + 5, top + 20 + row * 10);
    });
  }

  function drawMailbox(t) {
    // Post and box.
    rect(195, 106, 3, 24, "#5a3d26");
    rect(186, 96, 22, 11, "#4a2a82");
    rect(186, 96, 22, 1, "#6a45ab");
    rect(188, 94, 18, 2, "#4a2a82");
    rect(208, 90, 2, 12, "#d63f9b");
    rect(208, 90, 6, 3, "#f27cc0");

    if (mailAmount < 0.2) {
      // Door closed.
      rect(188, 98, 18, 8, "#5b36a0");
      rect(196, 101, 2, 2, "#ffd27a");
    } else {
      // Door open: dark inside, the door folded down, a letter sticking out.
      rect(188, 98, 18, 8, "#12081f");
      rect(187, 107, 20, 3, "#6a45ab");
      var lift = Math.round(7 * mailAmount);
      var sway = reduceMotion ? 0 : Math.round(Math.sin(t * 0.004));
      rect(191, 98 - lift + sway, 12, 9, "#f3e8d2");
      rect(196, 101 - lift + sway, 2, 2, "#d63f9b");
    }

    // A small lantern on a stake beside it.
    rect(217, 118, 2, 12, "#5a3d26");
    window.Sprites.draw(ctx, "lantern", 214, 108, 1);
    glow(218, 113, 18, 0.14);
  }

  function drawLake(t) {
    // Water, lighter at the far edge and darker near the viewer.
    for (var dy = -LAKE.ry; dy <= LAKE.ry; dy++) {
      var half = Math.round(LAKE.rx * Math.sqrt(1 - (dy * dy) / (LAKE.ry * LAKE.ry)));
      var y = LAKE.cy + dy;
      var color = dy < -LAKE.ry * 0.4 ? "#12345c" : dy < LAKE.ry * 0.3 ? "#0b2a4a" : "#071d36";
      rect(LAKE.cx - half, y, half * 2, 1, color);
      rect(LAKE.cx - half, y, 1, 1, "#2a5f8f");
      rect(LAKE.cx + half - 1, y, 1, 1, "#2a5f8f");
    }

    // The moon's reflection wobbles a little.
    for (var i = 0; i < 7; i++) {
      var wobble = reduceMotion ? 0 : Math.round(Math.sin(t * 0.002 + i) * 1.5);
      var width = 12 - i;
      rect(MOON_X.lake - width / 2 + wobble, LAKE.cy - LAKE.ry + 4 + i * 3, width, 1, "rgba(243, 232, 210, 0.35)");
    }

    // Reeds at the near edge.
    [[176, 142], [182, 145], [286, 138], [292, 134]].forEach(function (reed) {
      rect(reed[0], reed[1], 1, 8, "#1d6a3e");
      rect(reed[0] + 2, reed[1] + 2, 1, 6, "#14452a");
    });

    // Court lines on the grass.
    rect(56, 118, 90, 1, "rgba(243, 232, 210, 0.22)");
    rect(56, 158, 90, 1, "rgba(243, 232, 210, 0.22)");
    rect(56, 118, 1, 41, "rgba(243, 232, 210, 0.22)");
    rect(145, 118, 1, 41, "rgba(243, 232, 210, 0.22)");
  }

  function drawNet() {
    var top = NET.y - NET.height;
    rect(NET.x, top - 2, 2, NET.height + 4, "#8a8a9a");
    rect(NET.x + NET.w - 2, top - 2, 2, NET.height + 4, "#8a8a9a");
    rect(NET.x + 2, top, NET.w - 4, NET.height - 4, "rgba(243, 232, 210, 0.12)");
    for (var x = NET.x + 2; x < NET.x + NET.w - 2; x += 3) {
      rect(x, top, 1, NET.height - 4, "rgba(243, 232, 210, 0.4)");
    }
    for (var y = top + 3; y < NET.y - 4; y += 3) {
      rect(NET.x + 2, y, NET.w - 4, 1, "rgba(243, 232, 210, 0.3)");
    }
    rect(NET.x + 2, top, NET.w - 4, 2, "#f3e8d2");
  }

  function drawShuttle(now) {
    // One flight lasts 0.7 seconds, going back and forth between her and a friend.
    var flights = reduceMotion ? 0.25 : now / 700;
    var count = Math.floor(flights);
    var progress = flights - count;
    var friend = COURT_FRIENDS[Math.floor(count / 2) % 2];
    var hs = scaleAt(hero.y);
    var fs = scaleAt(friend.y);
    var hers = { x: hero.x + 6.5 * hs, y: hero.y - 18 * hs };
    var theirs = { x: friend.x + 6.5 * fs, y: friend.y - 18 * fs };
    var from = count % 2 === 0 ? hers : theirs;
    var to = count % 2 === 0 ? theirs : hers;
    var x = from.x + (to.x - from.x) * progress;
    var y = from.y + (to.y - from.y) * progress - Math.sin(progress * Math.PI) * 22;
    rect(x, y, 2, 2, "#f3e8d2");
    rect(x - 1, y - 1, 1, 1, "rgba(243, 232, 210, 0.6)");
    rect(x + 2, y - 1, 1, 1, "rgba(243, 232, 210, 0.6)");
  }

  // ----- The mushroom grove -----

  var flagImages = {};

  // Each flag is drawn once into a small canvas, then copied column by column so it can ripple.
  function makeFlag(kind) {
    var flag = document.createElement("canvas");
    flag.width = 24;
    flag.height = 15;
    var g = flag.getContext("2d");
    var fill = function (x, y, w, h, color) {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };

    if (kind === "az") {
      fill(0, 0, 24, 5, "#00b5e2");
      fill(0, 5, 24, 5, "#ef3340");
      fill(0, 10, 24, 5, "#509e2f");
      discOn(g, 10, 7, 3, "#ffffff");
      discOn(g, 11, 7, 2, "#ef3340");
      fill(14, 7, 3, 1, "#ffffff");
      fill(15, 6, 1, 3, "#ffffff");
    } else if (kind === "tr") {
      fill(0, 0, 24, 15, "#e30a17");
      discOn(g, 9, 7, 4, "#ffffff");
      discOn(g, 10, 7, 3, "#e30a17");
      fill(14, 7, 3, 1, "#ffffff");
      fill(15, 6, 1, 3, "#ffffff");
    } else if (kind === "en") {
      fill(0, 0, 24, 15, "#012169");
      for (var x = 0; x < 24; x++) {
        var d = Math.round((x * 14) / 23);
        fill(x, d, 2, 1, "#ffffff");
        fill(x, 14 - d, 2, 1, "#ffffff");
        fill(x, d, 1, 1, "#c8102e");
        fill(x, 14 - d, 1, 1, "#c8102e");
      }
      fill(10, 0, 4, 15, "#ffffff");
      fill(0, 6, 24, 3, "#ffffff");
      fill(11, 0, 2, 15, "#c8102e");
      fill(0, 7, 24, 1, "#c8102e");
    } else if (kind === "ru") {
      fill(0, 0, 24, 5, "#ffffff");
      fill(0, 5, 24, 5, "#0039a6");
      fill(0, 10, 24, 5, "#d52b1e");
    } else if (kind === "it") {
      fill(0, 0, 8, 15, "#009246");
      fill(8, 0, 8, 15, "#ffffff");
      fill(16, 0, 8, 15, "#ce2b37");
    } else {
      // Arabic is spoken in many countries, so this is a green flag with script and a sword.
      fill(0, 0, 24, 15, "#006c35");
      fill(5, 4, 14, 1, "#ffffff");
      fill(7, 3, 2, 1, "#ffffff");
      fill(11, 3, 2, 1, "#ffffff");
      fill(15, 3, 2, 1, "#ffffff");
      fill(6, 6, 12, 1, "#ffffff");
      fill(5, 10, 14, 1, "#ffffff");
      fill(4, 9, 1, 3, "#ffffff");
    }
    return flag;
  }

  function drawFlags(t) {
    var sag = function (x) {
      return 18 + Math.round(4 * Math.sin((Math.PI * (x - 20)) / 266));
    };
    ctx.fillStyle = "#5a3d26";
    for (var x = 20; x <= 286; x++) ctx.fillRect(x, sag(x), 1, 1);

    ctx.font = FONT;
    ctx.textBaseline = "top";
    FLAGS.forEach(function (flag, i) {
      if (!flagImages[flag.kind]) flagImages[flag.kind] = makeFlag(flag.kind);
      var centre = 52 + i * 43;
      var left = centre - 12;
      var top = sag(centre) + 2;
      for (var col = 0; col < 24; col++) {
        var wave = reduceMotion ? 0 : Math.round(Math.sin(t * 0.004 + col * 0.45 + i) * 1);
        ctx.drawImage(flagImages[flag.kind], col, 0, 1, 15, left + col, top + wave, 1, 15);
      }
      rect(left - 1, top - 1, 1, 17, "#2c1c10");
      ctx.fillStyle = "#ffd27a";
      ctx.fillText(flag.code, centre - 8, top + 19);
      ctx.fillStyle = "#bdb5a6";
      ctx.fillText(flag.level, centre - 8, top + 29);
    });
  }

  function mushroomShape(m) {
    var s = scaleAt(m.y);
    var capH = Math.round(15 * s);
    var stemH = Math.round(12 * s);
    return {
      capW: Math.round(36 * s),
      capH: capH,
      stemW: Math.round(11 * s),
      stemH: stemH,
      capTop: m.y - stemH - capH + 2,
      scale: s,
    };
  }

  function litOf(id) {
    return reduceMotion ? (stationNow() === id ? 1 : 0) : litAmount[id] || 0;
  }

  function drawMushroom(m, now) {
    var shape = mushroomShape(m);
    var lit = litOf(m.id);
    var capColor = mix(m.dim, m.lit, lit);
    var topColor = mix(mix(m.dim, "#ffffff", 0.12), mix(m.lit, "#ffffff", 0.3), lit);

    rect(m.x - shape.capW * 0.4, m.y, shape.capW * 0.8, 2, "#06130b");

    if (lit > 0.02) {
      var cy = shape.capTop + shape.capH / 2;
      var tint = m.lit === "#f2a93b" ? "242, 169, 59" : m.lit === "#a384e6" ? "163, 132, 230" : m.lit === "#f27cc0" ? "242, 124, 192" : "92, 185, 125";
      disc(m.x, cy, Math.round(shape.capW * 0.95), "rgba(" + tint + ", " + (lit * 0.1).toFixed(2) + ")");
      disc(m.x, cy, Math.round(shape.capW * 0.65), "rgba(" + tint + ", " + (lit * 0.14).toFixed(2) + ")");
    }

    // Stem, then the dome-shaped cap with its spots.
    var stemColor = mix("#6e675a", "#f3e8d2", lit);
    rect(m.x - shape.stemW / 2, m.y - shape.stemH, shape.stemW, shape.stemH, stemColor);
    rect(m.x - shape.stemW / 2, m.y - shape.stemH, 1, shape.stemH, mix("#85806f", "#ffffff", lit));
    for (var row = 0; row < shape.capH; row++) {
      var fraction = (row + 1) / shape.capH;
      var half = Math.round((shape.capW / 2) * Math.sqrt(1 - Math.pow(1 - fraction, 2)));
      rect(m.x - half, shape.capTop + row, half * 2, 1, row < 2 ? topColor : capColor);
    }
    rect(m.x - shape.capW / 2 + 2, shape.capTop + shape.capH - 1, shape.capW - 4, 1, mix("#1a1220", m.dim, 0.4 + lit * 0.4));

    var spot = mix("#9a917f", "#ffffff", lit);
    var size = Math.max(2, Math.round(3 * shape.scale));
    [[-0.28, 0.5], [0.08, 0.22], [0.3, 0.58]].forEach(function (place) {
      rect(m.x + place[0] * shape.capW, shape.capTop + place[1] * shape.capH, size, Math.max(1, size - 1), spot);
    });

    // Sparkles while it is lit.
    if (lit > 0.4 && !reduceMotion) {
      var tick = Math.floor(now / 220);
      [[-0.55, -2], [0.5, 3], [0, -8]].forEach(function (offset, i) {
        if ((tick + i) % 2) rect(m.x + offset[0] * shape.capW, shape.capTop + offset[1], 1, 1, "#ffffff");
      });
    }

    // Name on the ground in front of it.
    ctx.font = FONT;
    ctx.textBaseline = "top";
    ctx.fillStyle = mix("#7f78a0", "#ffd27a", lit);
    ctx.fillText(m.label, Math.round(m.x - ctx.measureText(m.label).width / 2), m.y + 4);
  }

  function drawGrove(t) {
    drawFlags(t);
  }

  var PROPS = {
    center: drawSignpost,
    left: drawCabin,
    right: drawMusicGlade,
    up: drawProjectLanterns,
    down: drawMailbox,
    lake: drawLake,
    grove: drawGrove,
  };

  // ---------- People ----------

  function atDestination() {
    var dest = DEST[current];
    return current !== "center" && Math.hypot(hero.x - dest.x, hero.y - dest.y) < 1.5;
  }

  // Which stop she is standing at, if any.
  function stationNow() {
    if (hero.moving || hop) return null;
    if (current === "lake" && inWater(hero)) return "swim";
    var list = STATIONS[current];
    if (!list) return null;
    for (var id in list) {
      if (Math.hypot(hero.x - list[id].x, hero.y - list[id].y) < 1.5) return id;
    }
    return null;
  }

  function heroLook(now) {
    var look = { facing: hero.facing, legs: "stand", frame: 0 };
    if (hero.moving && !reduceMotion) {
      look.legs = Math.floor(walkClock / 0.17) % 2 ? "stepA" : "stepB";
    }
    if (hop) look.legs = "stepA";

    var step = reduceMotion ? 0 : Math.floor(now / 200);
    var station = stationNow();

    if (current === "left" && atDestination() && !hero.moving) {
      look.facing = "front";
      look.pose = "wave";
      look.mirror = true;
      look.frame = reduceMotion ? 0 : Math.floor(now / 260) % 2;
    } else if (current === "right" && station === "violin") {
      look.facing = "front";
      look.pose = "play";
      look.frame = [0, 1, 2, 1][step % 4];
    } else if (current === "right" && station === "piano") {
      look.facing = "back";
      look.pose = "piano";
      look.frame = step % 2;
    } else if (current === "right" && station === "mic") {
      look.facing = "front";
      look.pose = "sing";
      look.frame = step % 2;
    } else if (current === "lake" && inWater(hero)) {
      look.facing = "back";
      look.pose = "swim";
      look.frame = reduceMotion ? 0 : Math.floor(now / 350) % 2;
    } else if (current === "lake" && station === "badminton") {
      look.facing = "back";
      look.pose = "racket";
      look.frame = reduceMotion ? 0 : Math.floor(now / 350) % 2;
    }
    return look;
  }

  function drawPeople(now) {
    var actors = [];

    if (current === "left") {
      HOUSE_FRIENDS.forEach(function (friend) {
        // The friends wait until she gets close, then wave.
        var near = Math.hypot(hero.x - friend.x, hero.y - friend.y) < 70;
        actors.push({
          who: friend.who,
          x: friend.x,
          y: friend.y,
          look: {
            facing: "front",
            legs: "stand",
            pose: near ? "wave" : "",
            frame: reduceMotion ? 0 : Math.floor(now / 260) % 2,
          },
        });
      });
    }

    if (current === "lake") {
      COURT_FRIENDS.forEach(function (friend, i) {
        actors.push({
          who: friend.who,
          x: friend.x,
          y: friend.y,
          look: {
            facing: "front",
            legs: "stand",
            pose: "racket",
            frame: reduceMotion ? 0 : Math.floor(now / 350 + i) % 2,
          },
        });
      });
      actors.push({ y: NET.y, draw: drawNet });
    }

    if (current === "right") {
      actors.push({ y: STATIONS.right.mic.y + 2, draw: drawMic });
    }

    if (current === "grove") {
      MUSH.forEach(function (m) {
        actors.push({
          y: m.y,
          draw: function (now) {
            drawMushroom(m, now);
          },
        });
      });
    }

    var bounce = hero.moving && Math.floor(walkClock / 0.17) % 2 ? 1 : 0;
    actors.push({
      who: "hero",
      x: hero.x,
      y: hero.y - bounce,
      z: hero.z,
      sortY: hero.y + 0.5,
      look: heroLook(now),
      swimming: current === "lake" && inWater(hero),
    });

    // Whoever is further down the screen is drawn last, so they stand in front.
    var depth = function (actor) {
      return actor.sortY !== undefined ? actor.sortY : actor.y;
    };
    actors.sort(function (a, b) {
      return depth(a) - depth(b);
    });
    actors.forEach(function (actor) {
      if (actor.draw) actor.draw(now);
      else if (actor.swimming) drawSwimmer(actor, now);
      else window.Characters.draw(ctx, actor.who, actor.look, actor.x, actor.y - (actor.z || 0), scaleAt(actor.y));
    });

    var station = stationNow();
    var scale = scaleAt(hero.y);
    if (station === "violin" && arrivedAt !== null && now - arrivedAt > 500) {
      drawNotes(now, hero.x + 10 * scale, hero.y - 22 * scale);
    } else if (station === "piano") {
      drawNotes(now, 92, 104);
    } else if (station === "mic") {
      drawNotes(now, hero.x - 14 * scale, hero.y - 20 * scale);
    } else if (station === "badminton") {
      drawShuttle(now);
    }
  }

  // Only her head and shoulders show above the water, with ripples around her.
  function drawSwimmer(actor, now) {
    var scale = scaleAt(actor.y);
    var waterline = Math.round(actor.y - 6 * scale);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, waterline);
    ctx.clip();
    window.Characters.draw(ctx, actor.who, actor.look, actor.x, actor.y, scale);
    ctx.restore();

    var spread = reduceMotion ? 0 : Math.round(Math.sin(now * 0.004) * 1.5);
    rect(actor.x - 9 * scale - spread, waterline, 18 * scale + spread * 2, 1, "rgba(200, 230, 255, 0.55)");
    rect(actor.x - 12 * scale + spread, waterline + 2, 24 * scale - spread * 2, 1, "rgba(200, 230, 255, 0.3)");
    rect(actor.x - 15 * scale - spread, waterline + 4, 30 * scale + spread * 2, 1, "rgba(200, 230, 255, 0.15)");
  }

  // ---------- Frame ----------

  function render(now) {
    drawSky(current, now);
    drawHills(current);
    drawGround(current);
    drawTrees(current);
    PROPS[current](now);
    drawPeople(now);
    drawFrontTrees(current);
    drawReachedCard();
    drawFireflies(now);

    var fade = 1 - Math.min((now - changedAt) / FADE_MS, 1);
    if (fade > 0 && !reduceMotion) {
      rect(0, 0, W, H, "rgba(5, 7, 15, " + fade.toFixed(2) + ")");
    }
  }

  function requestRender() {
    if (reduceMotion) render(performance.now());
  }

  // ---------- Movement ----------

  function syncStation() {
    var station = stationNow();
    if (station && station !== chosenStation) {
      chosenStation = station;
      syncPanel();
    }
  }

  function updateGrove(dt) {
    hero.moving = false;
    if (hop) {
      hop.elapsed += dt;
      var progress = Math.min(hop.elapsed / hop.duration, 1);
      hero.x = hop.from.x + (hop.to.x - hop.from.x) * progress;
      hero.y = hop.from.y + (hop.to.y - hop.from.y) * progress;
      hero.z = hop.from.z + (hop.to.z - hop.from.z) * progress + Math.sin(progress * Math.PI) * 14;
      if (progress >= 1) {
        hero.z = hop.to.z;
        hop = null;
        landedFor = 0;
      }
    } else if (tourIndex >= 0) {
      // At first she hops across all the mushrooms in turn, pausing on each.
      landedFor += dt;
      if (landedFor > 0.9) {
        landedFor = 0;
        tourIndex += 1;
        if (tourIndex < ORDER.length) hopTo(ORDER[tourIndex]);
        else tourIndex = -1;
      }
    }

    // A mushroom glows while she stands on it and fades out after she leaves.
    var on = stationNow();
    MUSH.forEach(function (m) {
      var change = ((on === m.id ? 1 : -1) * dt) / 0.4;
      litAmount[m.id] = Math.max(0, Math.min(1, (litAmount[m.id] || 0) + change));
    });
  }

  function update(dt, now) {
    if (current === "grove") {
      updateGrove(dt);
      syncStation();
      return;
    }

    var goal = null;
    var walkingBack = false;
    if (manual > 0) {
      goal = DEST[current];
    } else if (manual < 0) {
      goal = START;
      walkingBack = true;
    } else if (target) {
      goal = target;
      walkingBack = autoBack;
    }

    hero.moving = false;
    if (goal) {
      var dx = goal.x - hero.x;
      var dy = goal.y - hero.y;
      var distance = Math.hypot(dx, dy);
      var step = SPEED * dt;
      if (distance <= step) {
        hero.x = goal.x;
        hero.y = goal.y;
        if (manual === 0) target = null;
        if (walkingBack && goal === START && current !== "center") {
          setView("center");
          return;
        }
      } else {
        hero.x += (dx / distance) * step;
        hero.y += (dy / distance) * step;
        hero.moving = true;
        hero.facing = dy > 0 ? "front" : "back";
        walkClock += dt;
      }
    }

    var there = atDestination();
    if (there && arrivedAt === null) arrivedAt = now;
    if (!there) arrivedAt = null;
    if (there && pendingMail) {
      pendingMail = false;
      setMailbox(true);
    }

    // Keep the panel in step with where she actually is (for example, after she wades into the lake).
    syncStation();

    // The mailbox door opens and closes over about a third of a second.
    mailAmount += ((mailOpen ? 1 : -1) * dt) / 0.3;
    mailAmount = Math.max(0, Math.min(1, mailAmount));
  }

  var lastTime = 0;

  function loop(now) {
    var dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    update(dt, now);
    render(now);
    requestAnimationFrame(loop);
  }

  // ---------- Panel and input ----------

  function syncPanel() {
    panelBody.querySelectorAll("[data-lantern]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.lantern) === activeLantern));
    });
    panelBody.querySelectorAll("[data-detail]").forEach(function (detail) {
      detail.hidden = Number(detail.dataset.detail) !== activeLantern;
    });
    panelBody.querySelectorAll("[data-station]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.station === chosenStation));
    });
    panelBody.querySelectorAll("[data-note]").forEach(function (note) {
      note.hidden = note.dataset.note !== chosenStation;
    });

    var mailButton = panelBody.querySelector("[data-action='mailbox']");
    var mailContent = panelBody.querySelector("[data-mail-content]");
    if (mailButton) {
      mailButton.textContent = mailOpen ? "Close the mailbox" : "Open the mailbox";
      mailButton.setAttribute("aria-expanded", String(mailOpen));
    }
    if (mailContent) mailContent.hidden = !mailOpen;
  }

  function showPanel(view) {
    var template = document.getElementById("view-" + view);
    panelTitle.textContent = template.dataset.title;
    panelBody.replaceChildren(template.content.cloneNode(true));

    panelBody.querySelectorAll("[data-lantern]").forEach(function (button) {
      button.addEventListener("click", function () {
        selectLantern(Number(button.dataset.lantern));
      });
    });
    panelBody.querySelectorAll("[data-station]").forEach(function (button) {
      button.addEventListener("click", function () {
        selectStation(button.dataset.station);
      });
    });
    var mailButton = panelBody.querySelector("[data-action='mailbox']");
    if (mailButton) mailButton.addEventListener("click", toggleMailbox);
    syncPanel();
  }

  function setView(view) {
    if (view === current) return;
    current = view;
    changedAt = performance.now();
    hero.x = START.x;
    hero.y = START.y;
    hero.z = 0;
    hero.facing = "back";
    hero.moving = false;
    hop = null;
    tourIndex = -1;
    manual = 0;
    autoBack = false;
    activeLantern = -1;
    chosenStation = STATIONS[view] ? Object.keys(STATIONS[view])[0] : "";
    pendingMail = false;
    mailOpen = false;
    mailAmount = 0;
    arrivedAt = null;
    target = view === "center" || view === "grove" ? null : DEST[view];

    if (view === "grove") {
      // She enters the grove and hops across the mushrooms one after another.
      if (reduceMotion) {
        landOn(ORDER[0]);
      } else {
        tourIndex = 0;
        landedFor = 0;
        hopTo(ORDER[0]);
      }
    }

    if (reduceMotion && target) {
      hero.x = target.x;
      hero.y = target.y;
      target = null;
      arrivedAt = changedAt;
    }

    showPanel(view);
    viewButtons.forEach(function (button) {
      button.setAttribute("aria-current", button.dataset.view === view ? "true" : "false");
    });
    walkButtons.forEach(function (button) {
      button.disabled = view === "center";
    });
    requestRender();
  }

  function turn(direction) {
    setView(current === OPPOSITE[direction] ? "center" : direction);
  }

  // Put her straight on a mushroom, with no jump.
  function landOn(id) {
    var spot = mushroomSpot(MUSH_BY_ID[id]);
    hero.x = spot.x;
    hero.y = spot.y;
    hero.z = spot.z;
    chosenStation = id;
    syncPanel();
    requestRender();
  }

  function mushroomSpot(m) {
    return { x: m.x, y: m.y, z: m.y - mushroomShape(m).capTop };
  }

  function hopTo(id) {
    var to = mushroomSpot(MUSH_BY_ID[id]);
    var distance = Math.hypot(to.x - hero.x, to.y - hero.y);
    hop = {
      from: { x: hero.x, y: hero.y, z: hero.z },
      to: to,
      elapsed: 0,
      duration: 0.45 + Math.min(distance / 200, 0.35),
    };
    hero.facing = to.y > hero.y ? "front" : "back";
    chosenStation = id;
    syncPanel();
  }

  // Hop to the next (+1) or the previous (-1) mushroom; going back from the first returns to the crossroads.
  function hopStep(delta) {
    if (hop) return;
    tourIndex = -1;
    var index = ORDER.indexOf(chosenStation) + delta;
    if (index < 0) setView("center");
    else if (index < ORDER.length) selectStation(ORDER[index]);
  }

  function walk(direction) {
    if (current === "center") return;
    if (current === "grove") {
      hopStep(direction === "back" ? -1 : 1);
      return;
    }
    manual = 0;
    autoBack = direction === "back";
    if (reduceMotion) {
      if (autoBack) {
        setView("center");
      } else {
        hero.x = DEST[current].x;
        hero.y = DEST[current].y;
        arrivedAt = performance.now();
        requestRender();
      }
      return;
    }
    target = autoBack ? START : DEST[current];
  }

  function selectLantern(index) {
    activeLantern = index;
    target = { x: LANTERNS[index].x, y: DEST.up.y };
    autoBack = false;
    manual = 0;
    if (reduceMotion) {
      hero.x = target.x;
      hero.y = target.y;
      target = null;
    }
    syncPanel();
    requestRender();
  }

  // Walk to the piano, microphone, violin, court or lake.
  function selectStation(id) {
    var spot = STATIONS[current] && STATIONS[current][id];
    if (!spot) return;
    if (current === "grove") {
      if (hop) return;
      tourIndex = -1;
      if (reduceMotion) landOn(id);
      else hopTo(id);
      return;
    }
    chosenStation = id;
    target = spot;
    autoBack = false;
    manual = 0;
    if (reduceMotion) {
      hero.x = spot.x;
      hero.y = spot.y;
      target = null;
      arrivedAt = atDestination() ? performance.now() : null;
    }
    syncPanel();
    requestRender();
  }

  function setMailbox(open) {
    mailOpen = open;
    if (reduceMotion) mailAmount = open ? 1 : 0;
    syncPanel();
    requestRender();
  }

  function toggleMailbox() {
    if (mailOpen) {
      setMailbox(false);
    } else if (atDestination() || reduceMotion) {
      if (reduceMotion) walk("forward");
      setMailbox(true);
    } else {
      // Walk over first, then open it.
      pendingMail = true;
      walk("forward");
    }
  }

  function pointerPosition(event) {
    var box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * W) / box.width,
      y: ((event.clientY - box.top) * H) / box.height,
    };
  }

  function inside(point, box) {
    return point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
  }

  // Returns the clickable thing under the pointer, if any.
  function hitTest(point) {
    if (current === "up") {
      for (var i = 0; i < LANTERNS.length; i++) {
        var top = 18 + LANTERNS[i].drop;
        if (Math.abs(point.x - LANTERNS[i].x) < 15 && point.y >= top && point.y <= top + 34) {
          return { type: "lantern", index: i };
        }
      }
    }
    if (current === "down" && inside(point, MAILBOX)) return { type: "mailbox" };
    if (current === "right") {
      if (inside(point, { x: 78, y: 102, w: 44, h: 44 })) return { type: "station", id: "piano" };
      if (inside(point, { x: 224, y: 120, w: 20, h: 34 })) return { type: "station", id: "mic" };
      if (inside(point, { x: 146, y: 80, w: 28, h: 44 })) return { type: "station", id: "violin" };
    }
    if (current === "grove") {
      for (var m = 0; m < MUSH.length; m++) {
        var shape = mushroomShape(MUSH[m]);
        var area = { x: MUSH[m].x - shape.capW / 2, y: shape.capTop - 4, w: shape.capW, h: MUSH[m].y - shape.capTop + 14 };
        if (inside(point, area)) return { type: "station", id: MUSH[m].id };
      }
    }
    if (current === "lake") {
      if (inWater(point)) return { type: "station", id: "swim" };
      if (inside(point, COURT_HIT)) return { type: "station", id: "badminton" };
    }
    return null;
  }

  canvas.addEventListener("click", function (event) {
    var hit = hitTest(pointerPosition(event));
    if (!hit) return;
    if (hit.type === "lantern") selectLantern(hit.index);
    else if (hit.type === "station") selectStation(hit.id);
    else toggleMailbox();
  });

  canvas.addEventListener("mousemove", function (event) {
    canvas.style.cursor = hitTest(pointerPosition(event)) ? "pointer" : "default";
  });

  viewButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setView(button.dataset.view);
    });
  });

  walkButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      walk(button.dataset.walk);
    });
  });

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  document.addEventListener("keydown", function (event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var key = keyName(event);
    var direction = KEYS[key];

    if (direction) {
      event.preventDefault();
      if (current === "grove" && (direction === "up" || direction === "down")) {
        // In the grove, up and down hop to the next or previous mushroom.
        if (!event.repeat) hopStep(direction === "up" ? 1 : -1);
      } else if (current !== "center" && (direction === "up" || direction === "down")) {
        // On a path, up and down walk her closer or back.
        if (event.repeat) return;
        if (reduceMotion) {
          walk(direction === "up" ? "forward" : "back");
        } else {
          manual = direction === "up" ? 1 : -1;
          target = null;
        }
      } else {
        turn(direction);
      }
    } else if (key === "e") {
      setView("lake");
    } else if (key === "q") {
      setView("grove");
    } else if (key === "Escape") {
      setView("center");
    }
  });

  document.addEventListener("keyup", function (event) {
    var direction = KEYS[keyName(event)];
    if ((direction === "up" && manual > 0) || (direction === "down" && manual < 0)) manual = 0;
  });

  window.addEventListener("blur", function () {
    manual = 0;
  });

  function start() {
    var fromHash = HASHES[window.location.hash.slice(1)];
    if (fromHash) setView(fromHash);
    render(performance.now());
    if (!reduceMotion) {
      lastTime = performance.now();
      requestAnimationFrame(loop);
    }
  }

  buildScenery();
  showPanel("center");
  viewButtons.forEach(function (button) {
    button.setAttribute("aria-current", button.dataset.view === "center" ? "true" : "false");
  });
  walkButtons.forEach(function (button) {
    button.disabled = true;
  });

  // Wait for the pixel font so the sign text is drawn correctly.
  var fontReady = document.fonts && document.fonts.load ? document.fonts.load(FONT) : Promise.resolve();
  fontReady.then(start, start);
})();
