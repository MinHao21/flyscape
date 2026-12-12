// Only invoked by an explicit request for the current Atlas view.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (n, count) => ((n % count) + count) % count;
async function image(url, side, signal) {
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
  });
  if (
    !response.ok ||
    !/^image\/(png|jpeg)\b/i.test(response.headers.get("content-type"))
  )
    throw Error("Tile unavailable");
  const limit = 2 * 1024 * 1024;
  const reader = response.body?.getReader();
  if (!reader) throw Error("Missing tile");
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > limit) throw Error("Oversized tile");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (!bytes) throw Error("Empty tile");
  const blob = new Blob(chunks, { type: response.headers.get("content-type") });
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: "none",
  });
  if (bitmap.width !== side || bitmap.height !== side || signal.aborted) {
    bitmap.close();
    throw Error("Invalid tile");
  }
  return bitmap;
}
export async function detailTiles(lon, lat, signal) {
  if (
    !Number.isFinite(lon) ||
    Math.abs(lon) > 180 ||
    !Number.isFinite(lat) ||
    Math.abs(lat) > 85
  )
    throw RangeError("Outside tile bounds");
  const x = Math.floor(((lon + 180) / 360) * 1024) - 1;
  const y = clamp(
    Math.floor(
      (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 512,
    ) - 1,
    0,
    1021,
  );
  const u = Math.floor((lon + 180) / 2.25 - 0.5);
  const v = clamp(Math.floor((90 - lat) / 2.25 - 0.5), 0, 78);
  const jobs = [];
  function mosaic(count, side, url) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = count * side;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable");
    for (let j = 0; j < count; j++)
      for (let i = 0; i < count; i++) {
        jobs.push(async () => {
          const bitmap = await image(url(i, j), side, signal);
          try {
            ctx.drawImage(bitmap, i * side, j * side);
          } finally {
            bitmap.close();
          }
        });
      }
    return canvas;
  }
  const elevation = mosaic(
    3,
    256,
    (i, j) =>
      `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/10/${wrap(x + i, 1024)}/${y + j}.png`,
  );
  const photo = mosaic(
    2,
    512,
    (i, j) =>
      `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_NextGeneration/default/500m/7/${v + j}/${wrap(u + i, 160)}.jpeg`,
  );
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (jobs.length && !signal.aborted) await jobs.shift()();
    }),
  );
  signal.throwIfAborted();
  return { x, y, u, v, elevation, photo };
}
