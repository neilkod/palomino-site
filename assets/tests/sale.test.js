const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const src = fs.readFileSync(path.join(__dirname, "..", "sale.js"), "utf8");

function textNode(v) { return { nodeType: 3, nodeValue: v }; }

function makePrice(text) {
  const kids = [textNode(text), { nodeType: 1, tag: "small" }];
  return {
    kids: kids,
    get firstChild() { return kids[0]; },
    insertBefore: function (el, ref) { kids.splice(kids.indexOf(ref), 0, el); }
  };
}

function run(iso, search, tz) {
  const bodyKids = [{ tag: "nav" }];
  const prices = [makePrice("$29.99"), makePrice("Free")];
  const inline = [{ textContent: "$29.99" }, { textContent: "$29.99" }, { textContent: "$19.99" }];
  const body = {
    get firstChild() { return bodyKids[0]; },
    insertBefore: function (el, ref) { bodyKids.splice(bodyKids.indexOf(ref), 0, el); }
  };
  const head = { kids: [], appendChild: function (el) { this.kids.push(el); } };
  const storeLink = { getAttribute: function () { return "https://apps.apple.com/us/app/palomino/id6779869483?mt=12"; } };
  const ctx = {
    Date: { UTC: Date.UTC, now: function () { return Date.parse(iso); } },
    window: {
      location: { search: search || "" },
      Intl: { DateTimeFormat: function () { return { resolvedOptions: function () { return { timeZone: tz || "" }; } }; } }
    },
    document: {
      body: body,
      head: head,
      querySelector: function (sel) { return sel === ".js-appstore-link" ? storeLink : null; },
      createElement: function (tag) { return { tag: tag, nodeType: 1 }; },
      querySelectorAll: function (sel) { return sel === ".price" ? prices : sel === ".js-pro-price" ? inline : []; }
    }
  };
  vm.runInNewContext(src, ctx);
  return { bodyKids: bodyKids, prices: prices, inline: inline, head: head };
}

function onSale(r) { return r.bodyKids[0].className === "sale-bar"; }

// Before Thanksgiving in Pacific time nothing changes.
let r = run("2026-11-26T07:59:59Z");
assert.ok(!onSale(r));
assert.strictEqual(r.prices[0].kids[0].nodeValue, "$29.99");
assert.deepStrictEqual(r.inline.map(function (e) { return e.textContent; }), ["$29.99", "$29.99", "$19.99"]);
assert.strictEqual(r.head.kids.length, 0);

// Thanksgiving midnight Pacific shows the banner and the sale price to a visitor in the US.
r = run("2026-11-26T08:00:00Z", "", "America/Los_Angeles");
assert.ok(onSale(r));
assert.ok(/\$14\.99/.test(r.bodyKids[0].innerHTML));
assert.ok(r.bodyKids[0].innerHTML.indexOf("through December 2") !== -1);
assert.ok(!/half|50%/i.test(r.bodyKids[0].innerHTML));
assert.ok(r.bodyKids[0].innerHTML.indexOf('class="js-appstore-link" href="https://apps.apple.com/us/app/palomino/id6779869483?mt=12" target="_blank" rel="noopener"') !== -1);
assert.strictEqual(r.head.kids.length, 1);
assert.ok(/\.sale-bar\{/.test(r.head.kids[0].textContent));
assert.strictEqual(r.prices[0].kids[0].className, "price-was");
assert.strictEqual(r.prices[0].kids[0].textContent, "$29.99");
assert.strictEqual(r.prices[0].kids[1].nodeValue, "$14.99");
// Inline price mentions in body copy follow the sale; anything other than the full price is left alone.
assert.deepStrictEqual(r.inline.map(function (e) { return e.textContent; }), ["$14.99", "$14.99", "$19.99"]);
assert.strictEqual(r.prices[1].kids[0].nodeValue, "Free");

// Outside the US the banner names no price, and price figures are labeled as US dollars.
r = run("2026-12-01T20:00:00Z", "", "Pacific/Auckland");
assert.ok(onSale(r));
assert.ok(!/\$/.test(r.bodyKids[0].innerHTML.replace(/href="[^"]*"/, "")));
assert.ok(r.bodyKids[0].innerHTML.indexOf("in your currency") !== -1);
assert.ok(!/half|50%/i.test(r.bodyKids[0].innerHTML));
assert.strictEqual(r.prices[0].kids[0].textContent, "US$29.99");
assert.strictEqual(r.prices[0].kids[1].nodeValue, "US$14.99");
assert.deepStrictEqual(r.inline.map(function (e) { return e.textContent; }), ["US$14.99", "US$14.99", "$19.99"]);
// An unknown time zone is treated as outside the US, and the region parameter overrides the time zone.
assert.ok(run("2026-12-01T20:00:00Z").bodyKids[0].innerHTML.indexOf("in your currency") !== -1);
assert.ok(run("2026-12-01T20:00:00Z", "?sale-region=us", "Europe/Berlin").bodyKids[0].innerHTML.indexOf("<s>$29.99</s>") !== -1);
assert.ok(run("2026-12-01T20:00:00Z", "?sale-region=row", "America/Chicago").bodyKids[0].innerHTML.indexOf("in your currency") !== -1);

// The last minute of December 2 Pacific is still on sale.
assert.ok(onSale(run("2026-12-03T07:59:59Z")));

// December 3 Pacific is back to the regular price.
r = run("2026-12-03T08:00:00Z");
assert.ok(!onSale(r));
assert.strictEqual(r.prices[0].kids[0].nodeValue, "$29.99");

// The preview parameter shows the sale outside the window.
assert.ok(onSale(run("2026-11-25T12:00:00Z", "?sale-preview")));
assert.ok(onSale(run("2026-11-25T12:00:00Z", "?utm_source=reddit&sale-preview=1")));
assert.ok(!onSale(run("2026-11-25T12:00:00Z", "?not-sale-preview")));

console.log("sale.test.js: all assertions passed");
