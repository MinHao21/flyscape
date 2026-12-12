// Regenerate the optional terrain pack from NOAA ETOPO1 Ice Surface (grid registered).
// Requires GDAL. The source GeoTIFF is not part of the application build.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const file = process.argv[2];
if (
  !file ||
  createHash("sha256").update(readFileSync(file)).digest("hex") !==
    "e4c4d8a98aba483012ebafd304942d09e4b880e1e596016573493c1b9536ddb3"
)
  throw new Error("Expected NOAA ETOPO1_Ice_g_geotiff.tif");
const dir = mkdtempSync(join(tmpdir(), "flyscape-"));
try {
  const raw = join(dir, "dem.bin");
  execFileSync("gdal_translate", ["-q", "-of", "ENVI", file, raw]);
  const bytes = readFileSync(raw);
  // 64 represents sea level. Square-root companding retains lowland relief.
  function encode(m) {
    return m < 0
      ? 64 - Math.ceil(64 * Math.sqrt(-m / 11000))
      : 64 + Math.ceil(191 * Math.sqrt(m / 9000));
  }
  function grid(w, h, west, north, step) {
    const data = Buffer.alloc(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (north + y * step) * 21601 + west + x * step;
        let sum = 0;
        for (let dy = 0; dy < step; dy++)
          for (let dx = 0; dx < step; dx++)
            sum += bytes.readInt16LE((i + dy * 21601 + dx) * 2);
        data[y * w + x] = encode(sum / (step * step));
      }
    }
    return data;
  }
  // Local 4° windows centred on the Alpine and Himalayan Atlas stops.
  const mountains = [grid(240, 240, 186 * 60, 42 * 60, 1),
                     grid(240, 240, 265 * 60, 60 * 60, 1)];
  writeFileSync("public/peaks.bin", gzipSync(Buffer.concat(mountains), {level: 9}));
  const globe = grid(3600, 1800, 0, 0, 6);
  const corridor = grid(3000, 2580, 276 * 60, 50 * 60, 1);
  writeFileSync(
    "public/etopo1-v1.bin",
    gzipSync(Buffer.concat([globe, corridor]), { level: 9 }),
  );
} finally {
  rmSync(dir, { recursive: true });
}
