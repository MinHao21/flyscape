// Only journal records are allowed in this version. In particular, reject
// external image URLs, unbounded KDF parameters and unexpected nested data.
const tag = "flyscape-journal-v1";
const encoder = new TextEncoder();
export const fileLimit = 5 * 1024 * 1024;
const text = (v, length) => typeof v === "string" && v.length <= length;
function check(test) {
  if (!test) throw Error("Invalid journal");
}
function encode(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
function decode(input) {
  check(text(input, fileLimit));
  return Uint8Array.from(atob(input), (v) => v.charCodeAt(0));
}
const fields = new Set([
  "code",
  "date",
  "from",
  "to",
  "seat",
  "text",
  "kind",
  "id",
  "memory",
  "distance",
  "cost",
  "aircraft",
  "carrier",
  "source",
]);
export function checkEntries(data) {
  check(Array.isArray(data) && data.length <= 5000);
  const ids = new Set();
  for (const item of data) {
    check(
      item &&
        typeof item === "object" &&
        Object.keys(item).every((k) => fields.has(k)),
    );
    check(text(item.id, 100) && item.id && !ids.has(item.id));
    ids.add(item.id);
    check(
      text(item.code, 10) &&
        item.code.trim() &&
        text(item.date, 10) &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
        new Date(item.date).toISOString().slice(0, 10) === item.date,
    );
    for (const v of [item.from, item.to])
      check(text(v, 3) && /^[A-Z]{3}$/.test(v));
    check(item.from !== item.to);
    for (const name of ["source", "aircraft", "carrier", "seat", "text"])
      check(
        item[name] == null || text(item[name], name === "text" ? 2500 : 100),
      );
    for (const v of [item.distance, item.cost]) {
      if (v != null)
        check(
          (text(v, 48) || typeof v === "number") &&
            Number.isFinite(Number(v)) &&
            Number(v) >= 0 &&
            Number(v) <= 1e12,
        );
    }
    check(
      item.kind == null ||
        ["Virtual", "Personal", "Upcoming"].includes(item.kind),
    );
    const m = item.memory;
    if (!m) {
      check(item.kind !== "Virtual");
      continue;
    }
    check(!item.kind || item.kind === "Virtual");
    check(
      Number.isFinite(m.elapsed) &&
        m.elapsed >= 0 &&
        m.elapsed <= 23700 &&
        ["Window", "Aircraft", "Cockpit", "Globe"].includes(m.cam),
    );
    check(
      !m.snapshot ||
        (text(m.snapshot, fileLimit) &&
          m.snapshot.startsWith("data:image/jpeg;base64,") &&
          /^[a-zA-Z0-9+/]+=*$/.test(m.snapshot.slice(23))),
    );
    for (const [k, v] of Object.entries(m))
      check(
        [
          "elapsed",
          "cam",
          "seat",
          "text",
          "snapshot",
          "angle",
          "terrain",
        ].includes(k) &&
          (k === "snapshot" ||
            v == null ||
            ["boolean", "number", "string"].includes(typeof v)),
      );
  }
  return data;
}
async function derive(pass, salt) {
  check(text(pass, 256) && pass.length >= 12);
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    key,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
const params = (iv) => ({
  name: "AES-GCM",
  iv,
  additionalData: encoder.encode(tag),
});
export async function seal(entries, passOrSession) {
  const salt =
    typeof passOrSession === "string"
      ? crypto.getRandomValues(new Uint8Array(16))
      : passOrSession.salt;
  const key =
    typeof passOrSession === "string"
      ? await derive(passOrSession, salt)
      : passOrSession.key;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = encoder.encode(JSON.stringify(checkEntries(entries)));
  const cipher = await crypto.subtle.encrypt(params(iv), key, data);
  const raw = JSON.stringify({
    format: tag,
    salt: encode(salt),
    iv: encode(iv),
    cipher: encode(new Uint8Array(cipher)),
  });
  check(raw.length <= fileLimit);
  return raw;
}
export function envelope(raw) {
  check(text(raw, fileLimit));
  const e = JSON.parse(raw);
  check(
    e?.format === tag &&
      Object.keys(e).length === 4 &&
      text(e.salt, 24) &&
      text(e.iv, 16) &&
      text(e.cipher, fileLimit),
  );
  return e;
}
export async function unseal(raw, pass) {
  const e = envelope(raw);
  const salt = decode(e.salt),
    iv = decode(e.iv),
    cipher = decode(e.cipher);
  check(salt.length === 16 && iv.length === 12 && cipher.length >= 18);
  const key = await derive(pass, salt);
  const plain = await crypto.subtle.decrypt(params(iv), key, cipher);
  const entries = checkEntries(
    JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(plain)),
  );
  return { key, salt, entries };
}
