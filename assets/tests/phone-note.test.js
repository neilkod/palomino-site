const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const shipped = fs.readFileSync(path.join(__dirname, "..", "phone-note.js"), "utf8");
const home = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8");

const headRule = home.match(/if\((\/[^/]+\/)\.test\(navigator\.userAgent\)\)document\.documentElement\.classList\.add\("is-phone"\)/);
assert.ok(headRule, "the home page head must mark phones with the is-phone class");
const isPhone = vm.runInNewContext(headRule[1]);
const ua = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  androidPhone: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
  androidTablet: "Mozilla/5.0 (Linux; Android 15; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
};
assert.ok(isPhone.test(ua.iphone));
assert.ok(isPhone.test(ua.androidPhone));
assert.ok(!isPhone.test(ua.androidTablet));
assert.ok(!isPhone.test(ua.ipad));
assert.ok(!isPhone.test(ua.mac));
assert.ok(home.indexOf('data-umami-event="send-to-mac"') !== -1, "the Send button must carry its Umami event");

const SHARE_URL = "https://palomino-app.com/?utm_source=phone-share&utm_campaign=send-to-mac";

function load(nav) {
  let onClick;
  const status = { textContent: "" };
  const ctx = {
    location: { origin: "https://palomino-app.com", pathname: "/", search: "?utm_source=meta" },
    navigator: nav,
    document: {
      querySelector: function (sel) {
        if (sel === ".js-send-to-mac") return { addEventListener: function (type, fn) { if (type === "click") onClick = fn; } };
        if (sel === ".js-send-status") return status;
        return null;
      }
    }
  };
  ctx.window = ctx;
  vm.runInNewContext(shipped, ctx);
  return { click: function () { onClick(); }, status: status };
}

const tick = () => new Promise((r) => setImmediate(r));

(async function () {
  let shared;
  let page = load({ share: function (data) { shared = data; return Promise.resolve(); } });
  page.click();
  await tick();
  assert.strictEqual(shared.url, SHARE_URL, "the shared link drops the visit's own UTM tags and carries phone-share");
  assert.strictEqual(page.status.textContent, "");

  let copied;
  page = load({ clipboard: { writeText: function (t) { copied = t; return Promise.resolve(); } } });
  page.click();
  await tick();
  assert.strictEqual(copied, SHARE_URL);
  assert.strictEqual(page.status.textContent, "Link copied. Open it on your Mac to download Palomino.");

  page = load({ share: function () { const e = new Error("x"); e.name = "AbortError"; return Promise.reject(e); }, clipboard: { writeText: function () { throw new Error("should not copy"); } } });
  page.click();
  await tick();
  assert.strictEqual(page.status.textContent, "", "cancelling the share sheet stays quiet");

  page = load({ share: function () { return Promise.reject(new Error("denied")); } });
  page.click();
  await tick();
  assert.strictEqual(page.status.textContent, "Open this link on your Mac: " + SHARE_URL);

  console.log("phone-note tests passed");
})().catch(function (e) { console.error(e); process.exit(1); });
