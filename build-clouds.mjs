// Offline periodic 3D fBm field. The turbulence is sampled in kilometres by
// both the shadow projection and the view ray marcher. No runtime dependency.
import { gzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";

let seed = 888;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const dim = 96;
const field = new Float32Array(dim ** 3);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
for (const [n, amplitude] of [
  [6, 0.53],
  [12, 0.31],
  [24, 0.19],
  [48, 0.12],
  [96, 0.065],
]) {
  const cells = Float32Array.from({ length: n ** 3 }, random);
  const grid = (a, b, c) => cells[((c % n) * n + (b % n)) * n + (a % n)];
  for (let i = 0; i < field.length; i++) {
    const x = ((i % dim) * n) / dim,
      y = ((Math.floor(i / dim) % dim) * n) / dim,
      z = (Math.floor(i / dim / dim) * n) / dim;
    const a = Math.floor(x),
      b = Math.floor(y),
      c = Math.floor(z);
    const u = smooth(x - a),
      v = smooth(y - b),
      w = smooth(z - c);
    const row = (j, k) => mix(grid(a, j, k), grid(a + 1, j, k), u);
    const plane = (k) => mix(row(b, k), row(b + 1, k), v);
    field[i] += amplitude * (mix(plane(c), plane(c + 1), w) - 0.5);
  }
}
const bytes = Uint8Array.from(field, (f) =>
  Math.round(Math.min(255, Math.max(0, 130 + f * 360))),
);
writeFileSync("public/vapour.bin", gzipSync(bytes, { level: 9 }));
