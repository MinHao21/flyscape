import assert from "node:assert/strict";
import { chromium } from "playwright";
import { checkEntries, seal, unseal } from "./journal-crypto.js";
const pass = "Demo passphrase 2026!";
const memo = "Test journal note 485";
const rows = [
  {
    id: "ABC",
    from: "KUL",
    to: "SIN",
    code: "MH601",
    date: "2026-08-12",
    text: memo,
  },
];
const raw = await seal(rows, pass);
assert.ok(!raw.includes(pass) && !raw.includes(memo));
const restored = await unseal(raw, pass);
assert.deepEqual(restored.entries, rows);
assert.notEqual(await seal(rows, restored), raw);
await assert.rejects(unseal(raw, pass + "!"));
const changed = JSON.parse(raw);
changed.cipher =
  (changed.cipher[0] === "a" ? "b" : "a") + changed.cipher.slice(1);
await assert.rejects(unseal(JSON.stringify(changed), pass));
assert.throws(() => checkEntries([...rows, ...rows]));
assert.throws(() =>
  checkEntries([
    {
      ...rows[0],
      memory: {
        cam: "Window",
        elapsed: 50,
        snapshot: "https://example.invalid/photo",
      },
    },
  ]),
);
console.log(
  "Journal authentication, tamper rejection and field validation passed",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await ctx.newPage();
  const url =
    (process.env.FLYSCAPE_TEST_URL || "http://localhost:3000/") + "#Journal";
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(15000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const input = (name, v) => page.locator('[name="' + name + '"]').fill(v);
  const storage = () =>
    page.evaluate(() => localStorage.getItem("fly.journal"));
  const file = async (path) =>
    page.locator('[name="backup"]').setInputFiles(path);
  await page.goto(url);
  await click("New entry");
  await input("code", "MH88");
  await input("date", "2022-12-12");
  await click("Use demo schedule");
  await input("text", memo);
  await click("Save to journal");
  await page.getByText(memo).waitFor();
  const initial = await storage();
  await click("Journal protection");
  await input("password", pass);
  await input("verify", pass);
  const download = page.waitForEvent("download");
  await click("Download encrypted backup");
  const path = await (await download).path();
  assert.equal(await storage(), initial);
  await file(path);
  await input("password", pass + "wrong");
  await click("Verify and encrypt");
  await page.getByRole("alert").waitFor();
  assert.equal(await storage(), initial);
  await input("password", pass);
  page.once("dialog", (d) => d.accept());
  await click("Verify and encrypt");
  await page.locator("dialog").waitFor({ state: "hidden" });
  const encrypted = await storage();
  assert.equal(JSON.parse(encrypted).format, "flyscape-journal-v1");
  assert.ok(!encrypted.includes(memo) && !encrypted.includes(pass));
  await page.reload();
  await page.getByText("Journal locked").waitFor();
  assert.equal(await page.getByText(memo).count(), 0);
  await input("password", pass);
  await click("Unlock journal");
  await page.getByText(memo).waitFor();
  assert.equal(await page.getByText("Export all entries").count(), 0);
  await click("Edit");
  await input("text", "Another test");
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "fly.journal")
        throw new DOMException("Storage full", "QuotaExceededError");
      return set.call(this, k, v);
    };
  });
  await click("Save to journal");
  await page.getByRole("alert").waitFor();
  assert.equal(await storage(), encrypted);
  page.once("dialog", (d) => d.accept());
  await click("Close");
  await page.reload();
  await input("password", pass);
  await click("Unlock journal");
  await page.getByText(memo).waitFor();
  page.once("dialog", (d) => d.accept());
  await click("Delete entry");
  await page.getByText(memo).waitFor({ state: "hidden" });
  await click("Journal protection");
  await file(path);
  await input("password", pass);
  page.once("dialog", (d) => d.accept());
  await click("Restore missing entries");
  await page.getByText(memo).waitFor();
  await click("Journal protection");
  await click("Lock journal");
  await page.getByText("Journal locked").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Backup verification, migration, lock, full storage and encrypted restore passed",
  );
} finally {
  await browser.close();
}
