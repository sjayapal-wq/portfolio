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

  // Where the girl starts (at the signpost) and where she stops in each view.
  var START = { x: 160, y: 172 };
  var DEST = {
    center: START,
    left: { x: 142, y: 138 },
    right: { x: 160, y: 142 },
    up: { x: 160, y: 140 },
    down: { x: 170, y: 136 },
  };

  var LANTERNS = [
    { x: 80, drop: 26 },
    { x: 160, drop: 44 },
    { x: 240, drop: 32 },
  ];
  var MAILBOX = { x: 184, y: 88, w: 32, h: 46 };
  var FRIENDS = [
    { who: "brunette", x: 98, y: 134 },
    { who: "blonde", x: 116, y: 134 },
  ];

  var current = "center";
  var changedAt = -FADE_MS;
  var scenery = {};
  var stars = [];
  var flies = [];

  // The girl: position, where she is heading, and what she is doing.
  var hero = { x: START.x, y: START.y, facing: "back", moving: false };
  var target = null;
  var autoBack = false;
  var manual = 0; // +1 walking closer, -1 walking back, set by held keys
  var walkClock = 0;
  var arrivedAt = null;
  var activeLantern = -1;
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

  // People shrink as they walk away from the viewer.
  function scaleAt(y) {
    return 0.5 + (y - HORIZON) * 0.0135;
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

  function drawMusicGlade(t) {
    // Faint staff lines across the sky.
    for (var i = 0; i < 5; i++) {
      rect(0, 40 + i * 6, W, 1, "rgba(163, 132, 230, 0.28)");
    }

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

  function drawNotes(t) {
    // Notes float up from the violin while she plays.
    var scale = scaleAt(hero.y);
    for (var n = 0; n < 4; n++) {
      var phase = reduceMotion ? n * 14 : (t * 0.012 + n * 14) % 56;
      var x = hero.x + 10 * scale + n * 9 + (n % 2) * 5;
      var y = hero.y - 22 * scale - phase;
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
      window.Sprites.draw(ctx, "lantern", x - 13, top, 3);
      glow(x, top + 15, active ? 46 : 32, active ? 0.26 : 0.12);
      ctx.font = FONT;
      ctx.textBaseline = "top";
      ctx.fillStyle = active ? "#ffd27a" : "#f3e8d2";
      ctx.fillText(String(i + 1), x - 3, top + 36);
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

  var PROPS = {
    center: drawSignpost,
    left: drawCabin,
    right: drawMusicGlade,
    up: drawProjectLanterns,
    down: drawMailbox,
  };

  // ---------- People ----------

  function atDestination() {
    var dest = DEST[current];
    return current !== "center" && Math.hypot(hero.x - dest.x, hero.y - dest.y) < 1.5;
  }

  function heroLook(now) {
    var look = { facing: hero.facing, legs: "stand", frame: 0 };
    if (hero.moving && !reduceMotion) {
      look.legs = Math.floor(walkClock / 0.17) % 2 ? "stepA" : "stepB";
    }

    if (atDestination() && !hero.moving) {
      var step = reduceMotion ? 0 : Math.floor(now / 200);
      if (current === "left") {
        look.facing = "front";
        look.pose = "wave";
        look.mirror = true;
        look.frame = reduceMotion ? 0 : Math.floor(now / 260) % 2;
      } else if (current === "right") {
        look.facing = "front";
        look.pose = "play";
        look.frame = [0, 1, 2, 1][step % 4];
      }
    }
    return look;
  }

  function drawPeople(now) {
    var actors = [];

    if (current === "left") {
      FRIENDS.forEach(function (friend) {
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

    var bounce = hero.moving && Math.floor(walkClock / 0.17) % 2 ? 1 : 0;
    actors.push({ who: "hero", x: hero.x, y: hero.y - bounce, look: heroLook(now) });

    // Whoever is further down the screen is drawn last, so they stand in front.
    actors.sort(function (a, b) {
      return a.y - b.y;
    });
    actors.forEach(function (actor) {
      window.Characters.draw(ctx, actor.who, actor.look, actor.x, actor.y, scaleAt(actor.y));
    });

    if (current === "right" && atDestination() && arrivedAt !== null && now - arrivedAt > 500) {
      drawNotes(now);
    }
  }

  // ---------- Frame ----------

  function render(now) {
    drawSky(current, now);
    drawHills(current);
    drawGround(current);
    drawTrees(current);
    PROPS[current](now);
    drawPeople(now);
    drawFrontTrees();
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

  function update(dt, now) {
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
    hero.facing = "back";
    hero.moving = false;
    manual = 0;
    autoBack = false;
    activeLantern = -1;
    pendingMail = false;
    mailOpen = false;
    mailAmount = 0;
    arrivedAt = null;
    target = view === "center" ? null : DEST[view];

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

  function walk(direction) {
    if (current === "center") return;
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
    if (current === "down") {
      if (
        point.x >= MAILBOX.x && point.x <= MAILBOX.x + MAILBOX.w &&
        point.y >= MAILBOX.y && point.y <= MAILBOX.y + MAILBOX.h
      ) {
        return { type: "mailbox" };
      }
    }
    return null;
  }

  canvas.addEventListener("click", function (event) {
    var hit = hitTest(pointerPosition(event));
    if (!hit) return;
    if (hit.type === "lantern") selectLantern(hit.index);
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
      if (current !== "center" && (direction === "up" || direction === "down")) {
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
