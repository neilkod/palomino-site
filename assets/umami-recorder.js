(function () {
  try {
    // Session replays and heatmaps stay off for visitors whose clock is set to a European time zone, the same rule as the ad pixels, since the site asks no consent first.
    var tz = "";
    try { tz = window.Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    if (/^(Europe|Arctic)\/|^Atlantic\/(Azores|Madeira|Canary|Faroe|Reykjavik)$|^Asia\/(Nicosia|Famagusta)$/.test(tz)) return;
    var s = document.createElement("script");
    s.src = "https://t.tonalphoto.com/recorder.js";
    s.setAttribute("data-host-url", "https://t.tonalphoto.com");
    s.setAttribute("data-website-id", "b1727501-e0f3-4ef8-a8a2-29378841b3a3");
    document.head.appendChild(s);
  } catch (e) {}
})();
