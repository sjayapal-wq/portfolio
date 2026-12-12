// Pixel people for the forest game: the hero and two friends.
// Each sprite is a 12 x 20 grid, padded on the sides so raised arms and the violin fit.
(function () {
  "use strict";

  var PAD = 2;
  var COLS = 12;
  var ROWS = 20;

  // Legend: h hair, s skin, e eye, o outfit, O outfit shade, k shoes,
  // b violin body, n violin neck, d violin f-hole, w bow.
  var FRONT = [
    "...hhhhhh...",
    "..hhhhhhhh..",
    ".hhhhhhhhhh.",
    ".hhsssssshh.",
    ".hhsesseshh.",
    ".hhsssssshh.",
    "..hhsssshh..",
    "..hhhsshhh..",
    ".hhoooooohh.",
    ".oooooooooo.",
    ".oooooooooo.",
    ".soooooooos.",
    "..oooooooo..",
    ".oooooooooo.",
    ".OOOOOOOOOO.",
  ];

  var BACK = [
    "...hhhhhh...",
    "..hhhhhhhh..",
    ".hhhhhhhhhh.",
    ".hhhhhhhhhh.",
    ".hhhhhhhhhh.",
    ".hhhhhhhhhh.",
    "..hhhhhhhh..",
    "..hhhhhhhh..",
    ".hhhhhhhhhh.",
    ".ohhhhhhhho.",
    ".oohhhhhhoo.",
    ".soooooooos.",
    "..oooooooo..",
    ".oooooooooo.",
    ".OOOOOOOOOO.",
  ];

  var LEGS = {
    stand: ["...ss..ss...", "...ss..ss...", "...ss..ss...", "...kk..kk...", "..kkk..kkk.."],
    stepA: ["...ss..ss...", "...ss..ss...", "...ss..kk...", "...kk.......", "..kkk......."],
    stepB: ["...ss..ss...", "...ss..ss...", "...kk..ss...", ".......kk...", "......kkk..."],
  };

  // Overlays are lists of [column, row, character]. A "." clears the cell.
  var WAVE = [
    [[10, 9, "."], [10, 10, "."], [10, 11, "."], [11, 8, "o"], [11, 7, "o"], [11, 6, "s"], [11, 5, "s"]],
    [[10, 9, "."], [10, 10, "."], [10, 11, "."], [11, 8, "o"], [11, 7, "o"], [12, 6, "s"], [12, 5, "s"]],
  ];

  var VIOLIN = [
    [10, 9, "."], [10, 10, "."], [10, 11, "."], [1, 11, "."],
    [8, 7, "b"], [9, 7, "b"],
    [7, 8, "b"], [8, 8, "b"], [9, 8, "d"], [10, 8, "b"],
    [8, 9, "b"], [9, 9, "b"], [10, 9, "b"],
    [11, 7, "n"], [12, 6, "n"], [13, 5, "n"], [13, 4, "b"],
    [11, 8, "s"],
  ];

  // The bow hand and the bow slide across the chest in three steps.
  var BOW = [
    [[1, 10, "s"], [2, 10, "w"], [3, 10, "w"], [4, 10, "w"], [5, 10, "w"], [6, 10, "w"], [7, 10, "w"], [8, 10, "w"]],
    [[2, 10, "s"], [3, 10, "w"], [4, 10, "w"], [5, 10, "w"], [6, 10, "w"], [7, 10, "w"], [8, 10, "w"], [9, 10, "w"]],
    [[3, 10, "s"], [4, 10, "w"], [5, 10, "w"], [6, 10, "w"], [7, 10, "w"], [8, 10, "w"], [9, 10, "w"], [10, 10, "w"]],
  ];

  // Singing: the mouth opens and closes.
  var SING = [
    [[5, 5, "d"], [6, 5, "d"]],
    [[5, 5, "d"], [6, 5, "d"], [5, 6, "d"], [6, 6, "d"]],
  ];

  // Piano, seen from behind: the elbows move out and in.
  var PIANO = [
    [[1, 11, "."], [0, 10, "o"], [0, 11, "o"]],
    [[10, 11, "."], [11, 10, "o"], [11, 11, "o"]],
  ];

  // Badminton: the right arm holds a racket that swings up and forward.
  var RACKET = [
    [
      [10, 9, "."], [10, 10, "."], [10, 11, "."],
      [11, 8, "o"], [11, 7, "o"], [12, 6, "s"], [12, 5, "n"], [12, 4, "n"],
      [12, 0, "w"], [11, 1, "w"], [13, 1, "w"], [11, 2, "w"], [13, 2, "w"], [12, 3, "w"],
    ],
    [
      [10, 9, "."], [10, 10, "."], [10, 11, "."],
      [11, 9, "o"], [11, 8, "o"], [12, 7, "s"], [12, 6, "n"], [12, 5, "n"],
      [12, 1, "w"], [11, 2, "w"], [13, 2, "w"], [11, 3, "w"], [13, 3, "w"], [12, 4, "w"],
    ],
  ];

  // Swimming (seen from behind): one arm reaches overhead, then the other.
  var SWIM = [
    [1, 9, "."], [1, 10, "."], [1, 11, "."],
    [0, 8, "o"], [0, 7, "o"], [0, 6, "s"], [0, 5, "s"],
  ];

  var SHARED = { b: "#b3601f", n: "#2a160a", d: "#2a160a", w: "#efe3c0" };

  var PEOPLE = {
    hero: { h: "#2a1810", s: "#b06c3f", e: "#1b1020", o: "#c4282d", O: "#8f1c24", k: "#1b1020" },
    brunette: { h: "#5a3420", s: "#f1cfb0", e: "#1b1020", o: "#2f7d6b", O: "#1f5a4c", k: "#2a2230" },
    blonde: { h: "#b8832a", s: "#f4d3b6", e: "#1b1020", o: "#5a4bb5", O: "#3f3485", k: "#2a2230" },
  };

  var cache = {};

  function build(who, opts) {
    var rows = (opts.facing === "back" ? BACK : FRONT).concat(LEGS[opts.legs]);
    var grid = rows.map(function (row) {
      var cells = row.split("");
      for (var i = 0; i < PAD; i++) {
        cells.unshift(".");
        cells.push(".");
      }
      return cells;
    });

    function set(overlay, mirror) {
      overlay.forEach(function (cell) {
        var col = (mirror ? COLS - 1 - cell[0] : cell[0]) + PAD;
        if (grid[cell[1]] && col >= 0 && col < COLS + PAD * 2) grid[cell[1]][col] = cell[2];
      });
    }

    if (opts.pose === "wave") set(WAVE[opts.frame % 2], opts.mirror);
    if (opts.pose === "sing") set(SING[opts.frame % 2], false);
    if (opts.pose === "piano") set(PIANO[opts.frame % 2], false);
    if (opts.pose === "racket") set(RACKET[opts.frame % 2], false);
    if (opts.pose === "swim") set(SWIM, opts.frame % 2 === 1);
    if (opts.pose === "play") {
      set(VIOLIN, false);
      set(BOW[opts.frame % 3], false);
    }

    var sprite = document.createElement("canvas");
    sprite.width = COLS + PAD * 2;
    sprite.height = ROWS;
    var ctx = sprite.getContext("2d");
    grid.forEach(function (row, r) {
      row.forEach(function (ch, c) {
        var color = PEOPLE[who][ch] || SHARED[ch];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(c, r, 1, 1);
        }
      });
    });
    return sprite;
  }

  // opts: facing ("front" or "back"), legs ("stand", "stepA", "stepB"),
  // pose ("wave", "play", "sing", "piano", "racket" or "swim"), frame (animation step), mirror (wave with the other arm).
  function draw(ctx, who, opts, x, baseY, scale) {
    var key = [who, opts.facing, opts.legs, opts.pose || "", opts.frame || 0, opts.mirror ? 1 : 0].join("|");
    if (!cache[key]) cache[key] = build(who, opts);
    var sprite = cache[key];

    var w = Math.round(sprite.width * scale);
    var h = Math.round(sprite.height * scale);
    ctx.fillStyle = "rgba(2, 3, 10, 0.45)";
    ctx.fillRect(Math.round(x - 5 * scale), Math.round(baseY - 1), Math.round(10 * scale), 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.round(x - w / 2), Math.round(baseY - h), w, h);
  }

  window.Characters = { draw: draw };
})();
