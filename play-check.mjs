import { chromium } from "playwright";
import assert from "node:assert/strict";
import {
  place,
  fresh,
  bot,
  flip,
  answer,
  next,
  valid,
  cardsMove,
  value,
} from "./games.js";
let g = fresh("gomoku", 2);
for (const i of [0, 11, 1, 12, 2, 13, 3, 14]) g = place(g, i);
assert.ok([4, 15].includes(bot(g.board)));
assert.equal(place(g, 4).winner, 0);
assert.equal(place(g, 14), g);
let m = fresh("memory");
for (let i = 0; i < 8; i++)
  m = flip(flip(m, m.cards.indexOf(i)), m.cards.lastIndexOf(i));
assert.equal(m.done, true);
for (let id of ["airport", "guess"]) {
  let q = fresh(id, 2);
  for (const { q: i } of q.rounds) q = next(answer(q, i));
  assert.deepEqual(q.scores, [4, 4]);
  assert.ok(q.done);
}
assert.ok(value([0, 4, 8, 12, 16]) > value([0, 1, 2, 3, 4]));
for (let id of ["big", "sky"]) {
  let s = fresh(id, 4);
  for (let i = 0; i < 5000 && !s.done; i++) {
    s.handOff = false;
    const choice = s.hands[s.turn].find((x) => valid(s, [x]));
    const n = cardsMove(s, choice == null ? [] : [choice]);
    assert.notEqual(n, s);
    s = n;
  }
  assert.ok(s.done);
}
console.log("Game rules passed");
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  args: ["--enable-unsafe-swiftshader"],
});
const url = process.env.FLYSCAPE_TEST_URL || "http://localhost:3000/";
const errors = [];
async function setup(width, height) {
  const p = await b.newPage({ viewport: { width, height } });
  p.on("console", (e) => {
    if (e.type() === "warning" || e.type() === "error")
      console.log(e.text().slice(0, 155));
  });
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  p.setDefaultTimeout(11000);
  await p.goto(new URL("#Play", url).href);
  await p.waitForSelector(".games");
  return p;
}
const shot = async (p, n) => {
  await p.waitForTimeout(400);
  await p.screenshot({ path: "/tmp/stitch-" + n + ".jpg", quality: 93 });
  assert.ok(
    await p.evaluate(
      () => document.querySelector(".page").scrollWidth <= innerWidth + 2,
    ),
  );
};
const click = (p, n) =>
  p.getByRole("button", { name: n, exact: true }).first().click();
try {
  const p = await setup(1440, 1000),
    q = await setup(390, 844);
  await shot(p, "play");
  await shot(q, "play-mobile");
  if (process.env.TEST_REAL_RTC === "1") {
    await click(p, "Create room");
    await click(q, "Join room");
    async function exchange(a, b) {
      await a.waitForTimeout(1000);
      console.log(
        await a
          .locator(".gameWrap")
          .innerText()
          .then((s) => s.slice(0, 180)),
      );
      const data = await a.locator(".qr").getAttribute("src");
      await b
        .locator("input[type=file]")
        .setInputFiles({
          name: "pair.png",
          mimeType: "image/png",
          buffer: Buffer.from(data.split(",")[1], "base64"),
        });
      await click(b, "Confirm pairing");
    }
    await exchange(p, q);
    await exchange(q, p);
    await click(p, "Start game");
    for (const [i, x] of [
      "F6",
      "F7",
      "G6",
      "E6",
      "G5",
      "G7",
      "H4",
      "H8",
    ].entries()) {
      await click(i % 2 ? q : p, x);
      await (i % 2 ? p : q).getByText(i + 1 + " moves").waitFor();
    }
    await shot(q, "room");
    await click(p, "Share demo view · Aircraft");
    await q.getByText("Open shared view · Aircraft").waitFor();
    console.log("QR round trip, 8 peer moves and view message passed");
  } else {
    console.log(
      "Real peer mode not selected. Set TEST_REAL_RTC=1 on host supporting local ICE.",
    );
    await click(q, "Join room");
    await shot(q, "join");
    await click(q, "Leave room");
    await q.locator(".games button").first().click();
    await q.getByText("Pass & play · 2").click();
    for (const x of ["F6", "F7", "G6", "E6", "G5", "G7", "H4", "H8"])
      await click(q, x);
    await shot(q, "board");
    await click(q, "Games");
    await q.locator(".games button").nth(1).click();
    q.once("dialog", (d) => d.accept());
    await click(q, "Solo");
    await q.locator(".answers button").first().click();
    await click(q, "Continue");
    await shot(q, "quiz");
    console.log("Local Gomoku, handoff and quiz passed");
  }
  await p.close();
  await q.close();
  const a = await setup(390, 844);
  await a.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await a.context().setOffline(true);
  await a.reload();
  await a.locator(".games button").nth(2).click();
  await click(a, "Solo");
  await click(a, "Card 1");
  await shot(a, "memory");
  await a.reload();
  await a.getByText("Resume · Memory Match").click();
  await a.locator(".memoryDeck .turn").waitFor();
  await click(a, "Games");
  await a.locator(".games button").last().click();
  await a.getByText("Pass & play · 4").click();
  await click(a, "Reveal hand");
  await a.locator(".hand button").first().click();
  await click(a, "Play cards");
  await a.getByText("Keep your hand private.").waitFor();
  console.log("Offline memory resume and Big Two handoff passed");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
