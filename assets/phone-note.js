(function () {
  try {
    var button = document.querySelector(".js-send-to-mac");
    var status = document.querySelector(".js-send-status");
    if (!button || !status) return;
    var url = window.location.origin + window.location.pathname + "?utm_source=phone-share&utm_campaign=send-to-mac";
    var say = function (text) { status.textContent = text; };
    var copy = function () {
      var clip = window.navigator.clipboard;
      if (clip && clip.writeText) {
        clip.writeText(url).then(function () {
          say("Link copied. Open it on your Mac to download Palomino.");
        }, function () { say("Open this link on your Mac: " + url); });
      } else {
        say("Open this link on your Mac: " + url);
      }
    };
    button.addEventListener("click", function () {
      if (window.navigator.share) {
        window.navigator.share({ title: "Palomino for Mac", text: "Palomino, a RAW photo culling app for the Mac", url: url }).catch(function (e) {
          if (!e || e.name !== "AbortError") copy();
        });
      } else {
        copy();
      }
    });
  } catch (e) {}
})();
