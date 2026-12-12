// Small page helpers: YouTube players that load on click, and the copy-email button.
(function () {
  "use strict";

  // Load the YouTube player only when the visitor asks for it.
  document.querySelectorAll("[data-video]").forEach(function (box) {
    var button = box.querySelector(".video-play");
    if (!button) return;

    button.addEventListener("click", function () {
      var frame = document.createElement("iframe");
      frame.src =
        "https://www.youtube-nocookie.com/embed/" + box.dataset.video + "?autoplay=1&rel=0";
      frame.title = box.dataset.title;
      frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture";
      frame.allowFullscreen = true;
      box.replaceChildren(frame);
    });
  });

  // Copy the email address to the clipboard.
  document.querySelectorAll("[data-copy]").forEach(function (button) {
    var status = document.getElementById(button.dataset.status);

    button.addEventListener("click", function () {
      var text = button.dataset.copy;
      var done = function () {
        if (status) status.textContent = "Copied";
      };
      var fail = function () {
        if (status) status.textContent = "Copy failed, please select the address instead";
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fail);
      } else {
        fail();
      }
    });
  });
})();
