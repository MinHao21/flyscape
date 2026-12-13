import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { buildIndex } from "./observations.js";
import { chromium } from "playwright";
import { statusAPI } from "./status-api.js";
import {
  lookup,
  leg,
  clock,
  timeline,
  emptyBoard,
  applyEvent,
  parseBoard,
} from "./flight-status.js";
const query = { code: "MH88", date: "2027-02-28", origin: "KUL" };
const f = lookup(query)[0];
assert.equal(lookup({ ...query, code: "jl 7092" })[0].id, f.id);
assert.deepEqual(lookup({ ...query, origin: "SIN" }), []);
assert.throws(() => lookup({ ...query, date: "2027-02-29" }), RangeError);
assert.equal(leg(f.id + "?"), null);
const overnight = lookup({ code: "MH89", date: "2028-02-29" })[0];
assert.equal(
  clock(timeline(overnight, "delay")[0].arrival, "KUL", overnight.date).day,
  "+1",
);
for (const [scenario, last] of [
  ["cancel", "Cancelled"],
  ["divert", "Diverted"],
  ["delay", "Landed"],
  ["recover", "Landed"],
]) {
  const ev = timeline(f, scenario);
  assert.equal(ev.at(-1).type, last);
  assert.ok(ev.every((e, i) => !i || ev[i - 1].at < e.at));
}
let board = {
  ...emptyBoard(),
  watch: [{ id: f.id, seq: 0, scenario: "delay" }],
  muted: ["Gate change"],
};
assert.equal(applyEvent(board, f.id, 2, true), board);
board = applyEvent(board, f.id, 1, true);
assert.equal(board.messages.length, 1);
assert.equal(applyEvent(board, f.id, 1, true), board);
board = applyEvent(board, f.id, 2, true);
board = applyEvent(board, f.id, 3, false);
assert.equal(board.messages.length, 1);
assert.equal(board.units, 3);
assert.deepEqual(parseBoard(JSON.stringify(board)), board);
const request = (value) =>
  statusAPI(
    new Request("https://test.invalid/api/v1/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(value),
    }),
  );
assert.deepEqual(await (await request(query)).json(), {
  source: "demo",
  matches: [f],
});
assert.equal((await request({ ...query, pnr: "private" })).status, 400);
assert.equal((await request({ ...query, code: "X".repeat(550) })).status, 413);
console.log(
  "Status contract, overnight flights, duplicate, invalid and muted events passed",
);
const archived = buildIndex(
  JSON.parse(gunzipSync(readFileSync("public/observations.bin"))),
);
const fixture = (rows) =>
  buildIndex({
    version: 1,
    source: "adsb.lol",
    license: "ODbL-1.0",
    days: { "2026-12-12": rows },
  });
const leg1 = ["2026-12-13", "MAS88", "KUL", "NRT", "A359", "01:01", "08:02", 0];
const leg2 = ["2026-12-13", "MAS88", "NRT", "HND", "B738", "10:00", "10:40", 0];
const sample = fixture([leg1, leg2]);
assert.deepEqual(
  sample.find("mh 088", "2026-12-13"),
  sample.find("MAS88", "2026-12-13"),
);
assert.equal(sample.find("MH88", "2026-12-13").length, 2);
assert.deepEqual(sample.find("MH88", "2026-12-12"), []);
assert.throws(() => fixture([[...leg1.slice(0, 7), "1"]]));
assert.throws(() => fixture([["2026-12-14", ...leg1.slice(1)]]));
assert.throws(() => fixture([[leg1[0], "<script>", ...leg1.slice(2)]]));
assert.ok(archived.count >= 100);
if (archived.batches.includes("2026-12-12")) {
  assert.equal(archived.find("SQ107", "2026-12-12")[0].to, "SIN");
  assert.equal(
    archived.find("MH88", "2026-12-13")[0].aircraft,
    "Airbus A350-900",
  );
}
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 880 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(12000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const url = process.env.FLYSCAPE_TEST_URL || "http://localhost:3000/";
  await page.goto(url + "#Home");
  await page.locator(".fs-launch").click();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await ctx.setOffline(true);
  await page.reload();
  await page.getByLabel("Flight number", { exact: true }).fill("XX32");
  await click("Find flight");
  await page.getByRole("alert").waitFor();
  assert.ok(
    await page
      .getByRole("button", { name: "Follow flight", exact: true })
      .isDisabled(),
  );
  await click("MH88");
  await click("Follow flight");
  await click("Next update");
  assert.match(await page.locator(".fs-badge").innerText(), /25 min/);
  await page.screenshot({ path: "/tmp/status-desktop.jpg", quality: 93 });
  await click("Next update");
  await page.reload();
  await page.locator(".fs-base").filter({ hasText: "C16" }).waitFor();
  await click("Notifications");
  assert.equal(await page.locator(".fs-inbox span").count(), 2);
  await click("Close");
  await click("Next update");
  await click("Next update");
  await page.locator(".fs-badge").filter({ hasText: "Landed" }).waitFor();
  await click("Unfollow");
  await click("SQ107");
  await page.getByLabel("Scenario").selectOption("cancel");
  await click("Follow flight");
  await click("Next update");
  await click("Next update");
  assert.equal(await page.locator(".fs-badge").innerText(), "Cancelled");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "/tmp/status-mobile.jpg", quality: 93 });
  await page.setViewportSize({ width: 320, height: 680 });
  assert.ok(
    await page.locator(".page").evaluate((n) => n.scrollWidth <= n.clientWidth),
  );
  await click("Unfollow");
  await click("Notifications");
  assert.equal(await page.locator(".fs-inbox span").count(), 0);
  await click("Close");
  const field = (name) => page.locator('dialog [name="' + name + '"]');
  const observed = archived.examples[0];
  await page
    .locator("button.link")
    .filter({ hasText: "Flight archive" })
    .click();
  const cards = page.locator(".obs-cards article");
  await cards.first().waitFor();
  const other = archived.dates.at(-1);
  await page.locator(".obs-fields select").selectOption(other);
  await cards.first().filter({ hasText: other }).waitFor();
  await page.locator(".obs-fields select").selectOption(observed.date);
  await page.locator(".obs-fields input").fill(observed.call);
  await cards.first().getByRole("button").click();
  await page.getByText("ADS-B observation").waitFor();
  for (const key of ["from", "to", "aircraft", "date", "carrier", "source"])
    assert.equal(await field(key).inputValue(), observed[key]);
  await click("Save to journal");
  await page.locator(".log").filter({ hasText: "adsb.lol" }).waitFor();
  await click("New entry");
  await field("code").fill(observed.call);
  await field("date").fill(observed.date);
  if (archived.find(observed.number, observed.date).length > 1)
    await page.getByLabel("Choose a flight segment").selectOption({ index: 1 });
  await page.getByText("ADS-B observation").waitFor();
  assert.equal(await field("aircraft").inputValue(), observed.aircraft);
  assert.equal(await field("observedNumber").inputValue(), observed.number);
  await click("Save to journal");
  await page
    .locator(".log")
    .filter({ hasText: observed.number })
    .nth(1)
    .waitFor();
  await click("New entry");
  await field("code").fill(observed.number);
  await field("date").fill(observed.date);
  if (archived.find(observed.number, observed.date).length > 1)
    await page.getByLabel("Choose a flight segment").selectOption({ index: 1 });
  await click("Correct details");
  await field("aircraft").fill("Edited aircraft");
  assert.equal(await field("source").inputValue(), "manual");
  await click("Use observed flight");
  console.log(
    "Offline archive lookup, local dates, journal import and correction passed",
  );
  await field("code").fill("mh 88");
  await field("date").fill("2096-02-29");
  assert.equal(await field("aircraft").inputValue(), "");
  await click("Use demo schedule");
  assert.equal(await field("from").inputValue(), "KUL");
  assert.equal(await field("to").inputValue(), "NRT");
  assert.equal(await field("aircraft").inputValue(), "Airbus A350-900");
  await click("Save to journal");
  await page
    .locator(".log")
    .filter({ hasText: "2096-02-29" })
    .filter({ hasText: "Airbus A350-900" })
    .waitFor();
  await click("New entry");
  await field("code").fill("MH601");
  await field("date").fill("2022-12-11");
  await click("Use demo schedule");
  assert.equal(await field("aircraft").inputValue(), "Boeing 737 MAX 8");
  await field("date").fill("2022-12-12");
  await click("Use demo schedule");
  assert.equal(await field("aircraft").inputValue(), "Boeing 737-800");
  await field("code").fill("FS10");
  await click("Use demo schedule");
  await page.getByLabel("Choose a flight segment").selectOption({ index: 2 });
  assert.equal(await field("from").inputValue(), "SIN");
  await field("code").fill("XX999");
  assert.equal(await field("from").inputValue(), "");
  assert.equal(await field("aircraft").inputValue(), "");
  console.log(
    "Date-aware journal autofill, upcoming category and segment selection passed",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Offline status, follow, update history, notification inbox and unsubscribe passed",
  );
} finally {
  await b.close();
}
