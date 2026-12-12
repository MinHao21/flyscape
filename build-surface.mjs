// Offline asset preparation only. Run with Node 22+ and GDAL, never in the app.
// Input directory contains GIBS {zoom}-{row}-{col}.jpeg and SRTM3 .hgt tiles.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";

const input = resolve(process.argv[2]);
const tmp = mkdtempSync(join(tmpdir(), "flyscape-surface-"));
const run = (tool, ...args) => execFileSync(tool, args, { stdio: "inherit" });

// All GIBS tiles are 512 square, north first. Stack the three detailed areas.
function mosaic(name, level, windows, width, height) {
  const vrt = join(tmp, name + ".vrt");
  let xml = `<VRTDataset rasterXSize="${width}" rasterYSize="${height}">`;
  for (let band = 1; band <= 3; band++) {
    xml += `<VRTRasterBand dataType="Byte" band="${band}">`;
    windows.forEach(([col, row], index) => {
      for (let y = 0; y < Math.ceil(height / windows.length / 512); y++)
        for (let x = 0; x < width / 512; x++) {
          const file = join(input, `${level}-${row + y}-${col + x}.jpeg`);
          xml += `<SimpleSource><SourceFilename>${file.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</SourceFilename>
          <SourceBand>${band}</SourceBand>
          <SrcRect xOff="0" yOff="0" xSize="512" ySize="512"/>
          <DstRect xOff="${x * 512}" yOff="${index * 1024 + y * 512}" xSize="512" ySize="512"/></SimpleSource>`;
        }
    });
    xml += "</VRTRasterBand>";
  }
  writeFileSync(vrt, xml + "</VRTDataset>");
  run(
    "gdal_translate",
    "-q",
    "-of",
    "WEBP",
    "-co",
    "QUALITY=91",
    vrt,
    "public/" + name + ".webp",
  );
}

try {
  mosaic("marble-world", 2, [[0, 0]], 2560, 1280);
  mosaic("marble-route", 4, [[15, 2]], 2048, 2048);
  mosaic(
    "marble-regions",
    7,
    [
      [141, 23],
      [133, 29],
      [124, 38],
    ],
    1024,
    3072,
  );
  const dem = Buffer.alloc(3600 * 2400);
  for (const tile of ["N34E138", "N34E139", "N35E138", "N35E139", "N35E140"]) {
    const file = join(input, tile + ".hgt");
    const filled = join(tmp, tile + ".tif");
    const raw = join(tmp, tile + ".bin");
    run("gdal_fillnodata.py", "-q", "-md", "45", file, filled);
    run("gdal_translate", "-q", "-of", "ENVI", filled, raw);
    const source = readFileSync(raw);
    if (source.length !== 1201 * 1201 * 2)
      throw new Error("Expected SRTM3 tile");
    const x = (Number(tile.slice(4)) - 138) * 1200;
    const y = (35 - Number(tile.slice(1, 3))) * 1200;
    // Shared border samples belong to the next tile. Zero is water or void.
    for (let row = 0; row < 1200; row++)
      for (let col = 0; col < 1200; col++) {
        const metres = source.readInt16LE((row * 1201 + col) * 2);
        dem[(y + row) * 3600 + x + col] = Math.round(
          255 * Math.sqrt(Math.max(0, Math.min(4000, metres)) / 4000),
        );
      }
  }
  writeFileSync("public/japan-v1.bin", gzipSync(dem, { level: 9 }));
} finally {
  rmSync(tmp, { recursive: true });
}
