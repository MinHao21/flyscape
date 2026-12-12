import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const input = (k, v) => p.locator('[name="' + k + '"]').fill(v);
  const snap = async (name) => {
    await p.waitForTimeout(350);
    await p.screenshot({ path: "/tmp/fly-" + name + ".jpg", quality: 91 });
  };
  const size = (width, height) => p.setViewportSize({ width, height });
  await p.goto(process.env.FLYSCAPE_TEST_URL || "http://localhost:3000/");
  await snap("home");
  await click("Enter flight");
  await click("Pause");
  await p.locator(".terrain-surface").waitFor();
  await p.getByRole("button", { name: "Flyby · Change angle" }).waitFor();
  await snap("flight");
  // Keep coverage of the original static scenery and saved photo memories.
  await click("3D terrain");
  await p.locator(".sky").waitFor();
  await size(390, 844);
  await click("Window");
  const scenery = () =>
    p.locator(".sky").evaluate(async (image) => {
      await image.decode();
      return new URL(image.currentSrc).pathname;
    });
  assert.match(await scenery(), /fuji\.png$/);
  await click("Seat 23A · Change seat");
  await click("23K");
  assert.match(await scenery(), /pacific\.webp$/);
  await click("Seat 23K · Change seat");
  await click("34K");
  await snap("window");
  await click("Capture a memory");
  await snap("capture");
  await input("text", "Mount Fuji above the clouds");
  p.once("dialog", (d) => d.dismiss());
  await p.keyboard.press("Escape");
  assert.equal(
    await p.locator("textarea").inputValue(),
    "Mount Fuji above the clouds",
  );
  await click("Save to journal");
  await p.getByText("Mount Fuji above the clouds").waitFor();
  await click("Personal (0)");
  await click("Virtual (1)");
  await click("Edit");
  await input("text", "Window view");
  await click("Save to journal");
  await click("Replay memory");
  await click("Pause");
  assert.match(await scenery(), /pacific\.webp$/);
  await click("Cockpit");
  const deck = p.locator(".scene[data-ready]");
  await deck.waitFor();
  const frame = () => deck.evaluate((c) => c.toDataURL("image/jpeg"));
  const initial = await frame();
  await deck.press("ArrowRight");
  assert.ok((await frame()) !== initial);
  await deck.press("Home");
  assert.ok((await frame()) === initial);
  await p.locator(".progress input").focus();
  await p.keyboard.press("Home");
  await p.getByText(/ALT 0 ft/).waitFor();
  assert.ok((await frame()) !== initial);
  await click("Globe");
  await p.locator(".globe").press("ArrowLeft");
  await click("Journal");
  await click("Personal (0)");
  for (let a = 0; a < 2; a++) {
    await click("New entry");
    for (const [k, v] of Object.entries({
      from: "KUL",
      to: "SIN",
      code: "MH601",
      seat: "15A",
      cost: a ? "10" : "185",
      text: a ? "Coffee at the airport" : "Weekend in Singapore",
    }))
      await input(k, v);
    await click("Save to journal");
  }
  assert.equal(await p.locator(".stats strong").first().innerText(), "1");
  await click("Globe");
  await size(1280, 900);
  await snap("journal");
  await click("Calendar");
  await p.locator(".calendar").waitFor();
  await click("AI Planner");
  await p
    .locator("textarea")
    .fill("Seoul for 10 days for 8 adults under RM1500 total");
  await click("Refine my trip");
  await p.getByRole("alert").waitFor();
  assert.ok(
    await p.getByRole("button", { name: "Compare sample fares" }).isDisabled(),
  );
  await snap("constraints");
  await click("Back");
  await p
    .locator("textarea")
    .fill("Japan for 5 days for 2 adults under RM2300 total");
  await click("Refine my trip");
  await click("Compare sample fares");
  assert.equal(await p.locator(".record").count(), 1);
  await click("Create free itinerary");
  await snap("planner");
  await p.locator("textarea").fill("Custom day");
  p.once("dialog", (d) => d.dismiss());
  await click("Home");
  assert.equal(await p.locator("textarea").inputValue(), "Custom day");
  await click("Save changes");
  await click("Find another trip");
  await click("Singapore for 3 days");
  await click("Refine my trip");
  await click("Compare sample fares");
  await click("Plan with credits");
  await p.getByText(/Payments are disabled/).waitFor();
  await p.waitForTimeout(3500);
  await click("Profile");
  await p.getByLabel("Light theme").check();
  await p.locator("select").selectOption("ms");
  await snap("profile");
  await p.locator("select").selectOption("zh");
  await size(390, 844);
  await snap("chinese");
  await p.locator("select").selectOption("en");
  await click("Home");
  await snap("light");
  await p.reload();
  await click("AI Planner");
  assert.equal(await p.locator("textarea").inputValue(), "Custom day");
  await click("Journal");
  await click("Virtual (1)");
  await p.getByText("Window view").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Flight, keyboard, journal, draft guards, planner, settings and persistence passed.",
  );
} finally {
  await browser.close();
}
