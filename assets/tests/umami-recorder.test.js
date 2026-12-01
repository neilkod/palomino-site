const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const shipped = fs.readFileSync(path.join(__dirname, "..", "umami-recorder.js"), "utf8");

// The European time-zone rule must stay identical in the recorder, both pixel scripts and
// the home page's inline Meta Pixel, so the privacy page's sentence about Europe stays true.
const EUROPE = "/^(Europe|Arctic)\\/|^Atlantic\\/(Azores|Madeira|Canary|Faroe|Reykjavik)$|^Asia\\/(Nicosia|Famagusta)$/";
for (const file of ["umami-recorder.js", "meta-pixel.js", "reddit-pixel.js", "../index.html"]) {
  const src = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  assert.ok(src.indexOf(EUROPE) !== -1, file + " must use the shared European time-zone rule");
}

function zone(tz) {
  return { DateTimeFormat: function () { return { resolvedOptions: function () { return { timeZone: tz }; } }; } };
}

function load(intl) {
  const appended = [];
  const ctx = {
    document: {
      createElement: function (tag) {
        const attrs = {};
        return {
          tagName: tag.toUpperCase(),
          setAttribute: function (k, v) { attrs[k] = String(v); },
          getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; }
        };
      },
      head: { appendChild: function (el) { appended.push(el); return el; } }
    }
  };
  if (intl !== undefined) ctx.Intl = intl;
  ctx.window = ctx;
  vm.runInNewContext(shipped, ctx);
  return appended;
}

function assertRecorder(appended, label) {
  assert.strictEqual(appended.length, 1, label + ": one script added");
  const el = appended[0];
  assert.strictEqual(el.tagName, "SCRIPT", label);
  assert.strictEqual(el.src, "https://t.tonalphoto.com/recorder.js", label);
  assert.strictEqual(el.getAttribute("data-host-url"), "https://t.tonalphoto.com", label);
  assert.strictEqual(el.getAttribute("data-website-id"), "b1727501-e0f3-4ef8-a8a2-29378841b3a3", label);
}

// Visitors in a European time zone get no recorder.
for (const tz of ["Europe/London", "Europe/Berlin", "Europe/Dublin", "Arctic/Longyearbyen", "Atlantic/Canary", "Atlantic/Reykjavik", "Asia/Nicosia"]) {
  assert.strictEqual(load(zone(tz)).length, 0, tz);
}

// Everyone else gets it, with the attributes the recorder reads from its own tag.
for (const tz of ["America/New_York", "America/Los_Angeles", "Asia/Tokyo", "Australia/Sydney", "Atlantic/Bermuda", "Asia/Istanbul"]) {
  assertRecorder(load(zone(tz)), tz);
}

// Same fallback as the pixels: no readable time zone means the rule cannot match.
assertRecorder(load(zone("")), "empty time zone");
assertRecorder(load({ DateTimeFormat: function () { throw new Error("no Intl"); } }), "Intl throws");

// A broken document never throws into the page.
assert.doesNotThrow(function () {
  vm.runInNewContext(shipped, { window: {}, Intl: zone("America/Chicago"), document: {} });
});

console.log("umami-recorder.test.js: all assertions passed");
