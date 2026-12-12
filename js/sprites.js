// Small pixel-art sprites drawn from text grids, plus the pine tree line in the footer.
(function () {
  "use strict";

  var COLORS = {
    i: "#3a3550", // iron
    a: "#f2a93b", // amber
    y: "#ffd27a", // light amber
    w: "#fff1c4", // flame core
    m: "#f27cc0", // note
    s: "#8a4a1c", // violin scroll
    n: "#1c1210", // violin neck
    b: "#b3601f", // violin body
    d: "#2a160a", // violin f-holes
  };

  var SPRITES = {
    lantern: [
      "...iii...",
      "..i...i..",
      "..iiiii..",
      ".iaaaaai.",
      ".iayyyai.",
      ".iaywyai.",
      ".iayyyai.",
      ".iaaaaai.",
      "..iiiii..",
      "...iii...",
    ],
    note: [
      "...mmmm.",
      "...mm.mm",
      "...mm...",
      "...mm...",
      "...mm...",
      ".mmmm...",
      "mmmmm...",
      "mmmmm...",
      ".mmm....",
    ],
    violin: [
      "....ss....",
      "....nn....",
      "....nn....",
      "....nn....",
      "....nn....",
      "...bbbb...",
      "..bbbbbb..",
      "..bbbbbb..",
      "...bbbb...",
      "...bbbb...",
      "..bbbbbb..",
      ".bdbbbbdb.",
      ".bdbbbbdb.",
      ".bbbbbbbb.",
      "..bbbbbb..",
      "...bbbb...",
    ],
  };

  function drawSprite(ctx, name, x, y, scale) {
    var rows = SPRITES[name];
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        var color = COLORS[rows[r][c]];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
        }
      }
    }
  }

  function mountSprites() {
    var canvases = document.querySelectorAll("canvas[data-sprite]");
    canvases.forEach(function (canvas) {
      var rows = SPRITES[canvas.dataset.sprite];
      var scale = Number(canvas.dataset.scale) || 4;
      canvas.width = rows[0].length * scale;
      canvas.height = rows.length * scale;
      drawSprite(canvas.getContext("2d"), canvas.dataset.sprite, 0, 0, scale);
    });
  }

  // Simple pseudo-random numbers so the tree line looks the same on every visit.
  function seeded(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  function drawPine(ctx, cx, base, height, color) {
    var halfWidth = Math.max(4, Math.round(height * 0.3));
    ctx.fillStyle = color;
    for (var row = 0; row < height; row++) {
      // Three tiers so the pine has stepped branches.
      var tier = (row % Math.ceil(height / 3)) / Math.ceil(height / 3);
      var w = Math.round((0.35 + 0.65 * ((row / height) * 0.7 + tier * 0.3)) * halfWidth);
      ctx.fillRect(cx - w, base - height + row, w * 2 + 1, 1);
    }
    ctx.fillRect(cx - 1, base, 3, 3);
  }

  function drawTreeline(canvas) {
    var scale = 4;
    var w = Math.ceil(canvas.clientWidth / scale);
    var h = Math.ceil(canvas.clientHeight / scale);
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    var rand = seeded(7);

    [["#0c2a1b", 0.62], ["#0a2015", 0.85], ["#07140d", 1]].forEach(function (layer) {
      var x = -4;
      while (x < w + 8) {
        var height = Math.round((10 + rand() * (h - 14)) * layer[1]);
        drawPine(ctx, x, h - 3, height, layer[0]);
        x += 6 + Math.round(rand() * 9);
      }
    });
    ctx.fillStyle = "#07140d";
    ctx.fillRect(0, h - 3, w, 3);
  }

  function mountTreelines() {
    document.querySelectorAll("canvas[data-treeline]").forEach(drawTreeline);
  }

  function init() {
    mountSprites();
    mountTreelines();
  }

  window.addEventListener("resize", mountTreelines);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.Sprites = { draw: drawSprite, pine: drawPine };
})();
