import assert from "node:assert/strict";
import { chromium } from "playwright";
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
  await page.goto(new URL("#Fly", url).href);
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
  await button("Journal");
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
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.screenshot({ path: "/tmp/production.jpg" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
