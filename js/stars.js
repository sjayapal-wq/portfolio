// Slow starfield with a few drifting fireflies, drawn at low resolution for a chunky pixel look.
(function () {
  "use strict";

  var canvas = document.getElementById("sky");
  if (!canvas) return;

  var ctx = canvas.getContext("2d");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PIXEL = 3; // one canvas pixel = 3 screen pixels
  var STAR_COUNT = 90;
  var FIREFLY_COUNT = 14;
  var width = 0;
  var height = 0;
  var stars = [];
  var fireflies = [];

  function setup() {
    width = Math.ceil(window.innerWidth / PIXEL);
    height = Math.ceil(window.innerHeight / PIXEL);
    canvas.width = width;
    canvas.height = height;

    stars = [];
    for (var i = 0; i < STAR_COUNT; i++) {
      stars.push({
        x: Math.floor(Math.random() * width),
        y: Math.floor(Math.random() * height),
        phase: Math.random() * Math.PI * 2,
        speed: 0.2 + Math.random() * 0.5,
        big: Math.random() < 0.15,
      });
    }

    fireflies = [];
    for (var j = 0; j < FIREFLY_COUNT; j++) {
      fireflies.push({
        x: Math.random() * width,
        y: height * 0.4 + Math.random() * height * 0.6,
        dx: (Math.random() - 0.5) * 0.08,
        dy: (Math.random() - 0.5) * 0.05,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.6,
      });
    }
  }

  function draw(time) {
    var t = time / 1000;
    ctx.clearRect(0, 0, width, height);

    stars.forEach(function (star) {
      var alpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * star.speed + star.phase));
      ctx.fillStyle = "rgba(243, 232, 210, " + alpha.toFixed(2) + ")";
      ctx.fillRect(star.x, star.y, 1, 1);
      if (star.big) {
        ctx.fillRect(star.x - 1, star.y, 3, 1);
        ctx.fillRect(star.x, star.y - 1, 1, 3);
      }
    });

    fireflies.forEach(function (fly) {
      if (!reduceMotion) {
        fly.x += fly.dx + Math.sin(t * 0.3 + fly.phase) * 0.03;
        fly.y += fly.dy + Math.cos(t * 0.25 + fly.phase) * 0.02;
        if (fly.x < -2) fly.x = width + 2;
        if (fly.x > width + 2) fly.x = -2;
        if (fly.y < height * 0.3) fly.dy = Math.abs(fly.dy);
        if (fly.y > height) fly.dy = -Math.abs(fly.dy);
      }
      var glow = 0.5 + 0.5 * Math.sin(t * fly.speed + fly.phase);
      var x = Math.round(fly.x);
      var y = Math.round(fly.y);
      ctx.fillStyle = "rgba(242, 169, 59, " + (0.08 + glow * 0.12).toFixed(2) + ")";
      ctx.fillRect(x - 2, y - 1, 5, 3);
      ctx.fillRect(x - 1, y - 2, 3, 5);
      ctx.fillStyle = "rgba(255, 210, 122, " + (0.4 + glow * 0.6).toFixed(2) + ")";
      ctx.fillRect(x, y, 1, 1);
    });
  }

  var lastFrame = 0;

  function loop(time) {
    // About 24 frames a second is plenty for slow movement.
    if (time - lastFrame > 40) {
      draw(time);
      lastFrame = time;
    }
    requestAnimationFrame(loop);
  }

  setup();
  draw(0);
  if (!reduceMotion) requestAnimationFrame(loop);

  window.addEventListener("resize", function () {
    setup();
    draw(0);
  });
})();
