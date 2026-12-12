// Offline conversion of MLIT PLATEAU 2025 LOD1 b3dm. See README for sources.
import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  copyFileSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
const root = process.argv[2];
if (!root) throw Error("Supply the local PLATEAU directory");
const require = createRequire(import.meta.url);
// Three ships a CommonJS-compatible decoder inside an ESM package.
const tmp = mkdtempSync(join(tmpdir(), "flyscape-"));
const file = join(tmp, "draco.cjs");
copyFileSync(
  require.resolve("three/examples/jsm/libs/draco/draco_decoder.js"),
  file,
);
const D = await require(file)();
unlinkSync(file);
rmdirSync(tmp);
function unpack(file) {
  const b = readFileSync(file);
  if (b.toString("ascii", 0, 4) !== "b3dm") throw Error("Not b3dm");
  const p = 28 + [12, 16, 20, 24].reduce((s, i) => s + b.readUInt32LE(i), 0);
  const buf = b.subarray(p);
  const n = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString("utf8", 20, 20 + n));
  const raw = buf.subarray(28 + n);
  return { json, raw };
}
function location(x, y, z) {
  const e = 0.00669437999,
    p = Math.hypot(x, y);
  let a = Math.atan2(z, p * (1 - e)),
    r;
  for (let i = 0; i < 4; i++) {
    r = 6378137 / Math.sqrt(1 - e * Math.sin(a) ** 2);
    a = Math.atan2(z + r * e * Math.sin(a), p);
  }
  return [
    (Math.atan2(y, x) * 180) / Math.PI,
    (a * 180) / Math.PI,
    p / Math.cos(a) - r,
  ];
}
function extract(file, zone, out) {
  const { json, raw } = unpack(file);
  const [x, y, z] = json.extensions.CESIUM_RTC.center;
  const { bufferView, attributes } =
    json.meshes[0].primitives[0].extensions.KHR_draco_mesh_compression;
  const { byteOffset = 0, byteLength } = json.bufferViews[bufferView];
  const decoder = new D.Decoder(),
    mesh = new D.Mesh(),
    db = new D.DecoderBuffer(),
    pos = new D.DracoFloat32Array(),
    ids = new D.DracoFloat32Array(),
    face = new D.DracoInt32Array();
  try {
    db.Init(
      new Int8Array(raw.buffer, raw.byteOffset + byteOffset, byteLength),
      byteLength,
    );
    if (!decoder.DecodeBufferToMesh(db, mesh).ok()) throw Error(file);
    for (const [attr, values] of [
      [attributes.POSITION, pos],
      [attributes._BATCHID, ids],
    ]) {
      if (
        !decoder.GetAttributeFloatForAllPoints(
          mesh,
          decoder.GetAttributeByUniqueId(mesh, attr),
          values,
        )
      )
        throw Error(file);
    }
    const groups = new Map(),
      points = [];
    for (let i = 0; i < mesh.num_points(); i++) {
      const id = ids.GetValue(i);
      const [lon, lat, h] = location(
        x + pos.GetValue(i * 3),
        y - pos.GetValue(i * 3 + 2),
        z + pos.GetValue(i * 3 + 1),
      );
      const group = groups.get(id) ?? {
        lon,
        lat,
        min: Infinity,
        max: -Infinity,
      };
      group.min = Math.min(h, group.min);
      group.max = Math.max(h, group.max);
      groups.set(id, group);
      points.push({ lon, lat, h, group });
    }
    let count = 0;
    for (const g of groups.values()) {
      const { lon, lat } = g;
      const height = g.max - g.min;
      const downtown = zone === "13101";
      if (
        downtown
          ? lon < 139.748 ||
            lon > 139.776 ||
            lat < 35.668 ||
            lat > 35.696 ||
            height < 10
          : lon < 139.755 ||
            lon > 139.814 ||
            lat < 35.531 ||
            lat > 35.574 ||
            height < 6
      )
        continue;
      g.tag = Math.round(height * 10);
      count++;
    }
    for (let i = 0; i < mesh.num_faces(); i++) {
      decoder.GetFaceFromMesh(mesh, i, face);
      const vertices = [0, 1, 2].map((k) => points[face.GetValue(k)]);
      const { group } = vertices[0];
      if (!group.tag || vertices.every((v) => v.h - group.min < 0.3)) continue;
      for (const { lon, lat, h } of vertices) {
        const coords = [
          Math.round((lon - 139.78) * 500000),
          Math.round((lat - (zone === "13101" ? 35.68 : 35.55)) * 500000),
          Math.round((h - group.min) * 10),
          group.tag,
        ];
        if (coords.some((n) => !Number.isInteger(n) || Math.abs(n) > 32767))
          throw Error(file);
        out.push(...coords);
      }
    }
    return count;
  } finally {
    for (const o of [face, pos, ids, mesh, decoder, db]) D.destroy(o);
  }
}
for (const zone of ["13101", "13111"]) {
  const vertices = [];
  let count = 0;
  function walk(t) {
    if (t.children?.length) {
      t.children.forEach(walk);
      return;
    }
    if (!t.content) return;
    const [w, s, e, n] = t.boundingVolume.region.map(
      (k) => (k * 180) / Math.PI,
    );
    if (zone === "13101" && (e < 139.747 || s > 35.692)) return;
    if (
      zone === "13111" &&
      (e < 139.76 || w > 139.813 || n < 35.53 || s > 35.575)
    )
      return;
    count += extract(
      join(root, zone + "-" + t.content.uri.split("/").pop()),
      zone,
      vertices,
    );
  }
  walk(JSON.parse(readFileSync(join(root, zone + ".json"))).root);
  const bytes = Buffer.alloc(vertices.length * 2);
  vertices.forEach((n, i) => bytes.writeInt16LE(n, i * 2));
  console.log(
    zone,
    count,
    "buildings",
    vertices.length / 12,
    "triangles",
    bytes.length,
    "bytes",
  );
  writeFileSync("public/" + zone + ".bin", gzipSync(bytes, { level: 9 }));
}
