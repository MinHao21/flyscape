import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { flightAt } from "./terrain.js";
import { preferences, insidePlace, policy, tokyo, locate } from "./footprints.js";

const pins = [{name: "Asakusa", type:"Hotel", radius:150, note:"private"}];
assert.deepEqual(preferences({mode:"Manual", pins:[...pins,...pins,null,
  {name:"Unknown", type:"Hotel",radius:150},
  {name:"Odaiba", type:"Work",radius:-1},
]}).pins,[{name:"Asakusa",type:"Hotel",radius:150}]);
assert.equal(insidePlace(false,150,150),true);
assert.equal(insidePlace(false,151,150),false);
assert.equal(insidePlace(true,250,150),true);
assert.equal(insidePlace(true,251,150),false);
assert.equal(policy({mode:"Always on",battery:NaN,activity:"Driving"}).reason,"Paused");
assert.equal(locate(tokyo,1).stop.name,"Odaiba");
assert.ok(tokyo.km > 13 && tokyo.km < 14);

assert.throws(() => flightAt(NaN, 30000), RangeError);
assert.ok(Math.abs(flightAt(-1, 0).lat - 2.74) < 1e-6);
assert.ok(Math.abs(flightAt(2, 0).lon - 140.39) < 1e-6);
assert.ok(flightAt(0, 0).course < flightAt(1, 0).course);
assert.equal(flightAt(0.5, 35000).altitude, 10.668);

// The simulated sun moves from east of KUL to west of Tokyo.
assert.ok(flightAt(0, 0).sun.x > 0 && flightAt(1, 0).sun.x < 0);
assert.ok(Math.abs(flightAt(0.5, 35000).sun.length() - 1) < 1e-6);
const japan = gunzipSync(
  readFileSync(new URL("./public/japan-v1.bin", import.meta.url)),
);
assert.equal(japan.length, 3600 * 2400);
function surfaceMetres(lon, lat) {
  const x = Math.round((lon - 138) * 1200);
  const y = Math.round((36 - lat) * 1200);
  return 4000 * (japan[y * 3600 + x] / 255) ** 2;
}
assert.ok(surfaceMetres(138.727, 35.361) > 3600, "Fuji summit");
assert.equal(surfaceMetres(138.9, 34.4), 0, "Open water off Izu");

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const url = process.env.FLYSCAPE_TEST_URL || "http://localhost:3000/";
  await page.goto(new URL("?terrain=0#Fly", url).href);
  await button("Pause");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await button("Pause");
  assert.ok(
    await page.locator(".sky").evaluate(async (i) => {
      await i.decode();
      return i.naturalWidth > 0;
    }),
  );
  await button("Window");
  await button("Seat 23A · Change seat");
  await button("23K");
  await page.locator(".sky.starboard").evaluate((i) => i.decode());
  await button("Cockpit");
  await page.locator(".scene[data-ready]").waitFor();
  console.log("Offline aircraft, starboard window and cockpit loaded");
  await button("Aircraft");
  const loaded = new Set();
  page.on("response", (response) => {
    if (response.ok() && response.fromServiceWorker())
      loaded.add(new URL(response.url()).pathname.split("/").pop());
  });
  await button("3D terrain");
  const ground = page.locator(".terrain-surface");
  await ground.waitFor();
  for (const asset of [
    "marble-world.webp",
    "marble-route.webp",
    "marble-regions.webp",
    "japan-v1.bin",
    "kanto-s2.webp",
    "shores-s2.webp",
    "vapour.bin",
    "central-s2.webp",
    "13101.bin",
    "13111.bin",
    "peaks.bin",
  ]) {
    assert.ok(loaded.has(asset), "Missing offline asset " + asset);
  }
  const landscape = () => ground.evaluate((c) => c.toDataURL("image/jpeg"));
  const pacific = await landscape();
  await button("Flyby · Change angle");
  await button("Chase · Change angle");
  await page.waitForFunction(
    (before) => document.querySelector(".terrain-surface").toDataURL("image/jpeg") !== before,
    pacific,
  );
  await button("Aerial · Change angle");
  await page.locator(".identity").click();
  await button("Mount Fuji");
  await page.waitForFunction(
    () =>
      document.querySelector(".progress input").valueAsNumber ===
      Math.round(23700 * 0.967),
  );
  await page.waitForFunction(
    (before) =>
      document.querySelector(".terrain-surface").toDataURL("image/jpeg") !==
      before,
    pacific,
  );
  await page.getByRole("button", { name: "Chase · Change angle" }).waitFor();
  await button("Window");
  const right = await landscape();
  await button("Seat 23K · Change seat");
  await button("23A");
  assert.ok(
    (await landscape()) !== right,
    "Opposite windows must face different terrain",
  );
  await button("Capture a memory");
  await page.locator("dialog .fullphoto").evaluate((i) => i.decode());
  await button("Save to journal");
  await button("Replay memory");
  await button("Pause");
  await ground.waitFor();
  await button("Aircraft");
  await page.getByRole("button", { name: "Chase · Change angle" }).waitFor();
  await button("Cockpit");
  await page.locator(".scene[data-ready]").waitFor();
  await button("Globe");
  await page.locator(".globe").press("ArrowRight");
  await button("3D terrain");
  await button("Aircraft");
  await page.locator(".sky").waitFor();
  console.log(
    "Offline terrain, route seeking, side changes, capture and replay passed",
  );
  await button("Journal");
  // Footprints must run without GPS and must never change the journal.
  await page.locator(".fp-entry").click();
  await page.locator(".fp-map canvas").waitFor();
  await page.waitForFunction(() => document.querySelector(".fp-map canvas").width > 300);
  await button("Play route");
  await page.waitForFunction(() => document.querySelector(".fp-play input").valueAsNumber < 500);
  await button("Pause replay");
  await button("Zoom in");
  await page.locator(".fp-list button").last().click();
  await page.locator(".fp-label").filter({hasText:"Tokyo"}).waitFor();
  await button("Fit route");
  await button("Explore Tokyo");
  await page.locator(".fp-label").filter({hasText:"Asakusa"}).click();
  await button("Smart places · Asakusa");
  await button("Pin place");
  const target = page.locator(".fp-result");
  assert.match(await target.textContent(), /Wait for exit/);
  const slide = (index, value) => page.locator('.fp-panel input[type="range"]').nth(index).fill(String(value));
  await slide(0, 200);
  await page.locator(".fp-pin select").first().selectOption("Work");
  assert.match(await target.textContent(), /Wait for exit/);
  await slide(0, 275);
  assert.match(await target.textContent(), /10 s/);
  await slide(0, 200);
  assert.match(await target.textContent(), /10 s/);
  await page.locator(".fp-inputs select").first().selectOption("Daily routine");
  assert.match(await target.textContent(), /Waiting for a trip/);
  await button("Always on");
  assert.match(await target.textContent(), /25 s/);
  await slide(1, 15);
  assert.match(await target.textContent(), /75 s/);
  await slide(1, 8);
  assert.match(await target.textContent(), /Critical battery/);
  await button("Manual");
  assert.match(await target.textContent(), /Ready to start/);
  await button("Start simulation");
  await button("Pause simulation");
  assert.match(await target.textContent(), /Paused/);
  await button("Pin as work");
  await page.reload();
  await button("Tracking");
  assert.equal(await page.locator(".fp-pin").count(), 2);
  await button("Remove Asakusa");
  await button("Remove Tokyo Station");
  assert.equal(await page.locator(".fp-pin").count(), 0);
  await button("Back to map");
  await button("Back to journal");
  console.log("Offline Footprints, replay, smart places and sampling modes passed");
  await button("Travel vault");
  const secret = "test password 123!!";
  await page.locator("[name=pass]").fill(secret);
  await page.locator("[name=confirm]").fill(secret);
  await button("Create vault");
  await page.locator("[name=flight]").fill("MH88");
  await page.locator("[name=reference]").fill("DEMO987");
  await button("Save reference");
  await page.getByText("MH88 · DEMO987").waitFor();
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(!saved.includes("DEMO987") && !saved.includes(secret));
  await button("Lock now");
  await button("Journal");
  await button("Travel vault");
  await page.locator("[name=pass]").fill(secret + "x");
  await button("Unlock vault");
  await page.getByRole("alert").waitFor();
  await page.locator("[name=pass]").fill(secret);
  await button("Unlock vault");
  await page.getByText("MH88 · DEMO987").waitFor();
  console.log(
    "Vault lock, local encryption and incorrect password handling passed",
  );
  await button("Lock now");
  // The browser remains offline. Only synthetic images enter the HD path.
  await button("Explore");
  await page.getByRole("button", { name: /^3D Atlas/ }).click();
  await page.locator(".atlas-view canvas").waitFor();
  await page.getByText("PLATEAU · 3D").waitFor();
  await page.locator(".atlas-view").press("ArrowRight");
  await button("Reset view");
  await button("Haneda");
  await page.getByText("PLATEAU · 3D").waitFor();
  await page.getByLabel("Latitude", { exact: true }).fill("86");
  await button("Go");
  assert.equal(await page.locator(".atlas-label h2").innerText(), "Haneda");
  await page.evaluate(async () => {
    const offline = window.fetch;
    const sample = async (side, color) => {
      const c = document.createElement("canvas");
      c.width = c.height = side;
      const ctx = c.getContext("2d");
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, side, side);
      return new Promise((resolve) => c.toBlob(resolve));
    };
    const dem = await sample(256, "#870000");
    const photo = await sample(512, "#445544");
    window.tiles = [];
    window.fetch = async (url, options) => {
      if (typeof url !== "string" || !url.startsWith("https://")) return offline(url, options);
      const { hostname } = new URL(url);
      if (!["s3.amazonaws.com", "gibs.earthdata.nasa.gov"].includes(hostname) ||
          options.credentials !== "omit" || options.referrerPolicy !== "no-referrer")
        throw Error("Unexpected external request");
      window.tiles.push(url);
      if (window.tiles.length > 13) return new Response(new Uint8Array(2100000), {
        headers: { "Content-Type": "image/png" },
      });
      return new Response(hostname === "s3.amazonaws.com" ? dem : photo);
    };
  });
  await button("Swiss Alps");
  assert.equal(await page.evaluate(() => window.tiles.length), 0);
  await button("Load HD");
  await page.getByText("HD terrain loaded", {exact:false}).waitFor();
  assert.equal(await page.evaluate(() => window.tiles.length), 13);
  await button("Everest");
  await page.getByText("ETOPO1", { exact:true }).waitFor();
  assert.equal(await page.evaluate(() => window.tiles.length), 13);
  await button("Load HD");
  await page.getByText(/HD unavailable/).waitFor();
  await page.setViewportSize({ width: 320, height: 680 });
  assert.ok(await page.locator(".page").evaluate((n) => n.scrollWidth <= n.clientWidth));
  await button("Tokyo Station");
  await page.getByText("PLATEAU · 3D").waitFor();
  console.log("Offline Atlas, coordinate limits, simulated HD tiles and fallback passed");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.screenshot({ path: "/tmp/production.jpg" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
