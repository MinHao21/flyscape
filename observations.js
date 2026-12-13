import carriers from "./archive/carriers.json" with { type: "json" };
import { validDate } from "./flight-status.js";

const models = {
  A20N: "Airbus A320neo",
  A21N: "Airbus A321neo",
  A319: "Airbus A319",
  A320: "Airbus A320",
  A321: "Airbus A321",
  A332: "Airbus A330-200",
  A333: "Airbus A330-300",
  A339: "Airbus A330-900",
  A359: "Airbus A350-900",
  A35K: "Airbus A350-1000",
  A388: "Airbus A380-800",
  BCS1: "Airbus A220-100",
  BCS3: "Airbus A220-300",
  B737: "Boeing 737-700",
  B738: "Boeing 737-800",
  B739: "Boeing 737-900",
  B38M: "Boeing 737 MAX 8",
  B39M: "Boeing 737 MAX 9",
  B772: "Boeing 777-200",
  B773: "Boeing 777-300",
  B77W: "Boeing 777-300ER",
  B788: "Boeing 787-8",
  B789: "Boeing 787-9",
  B78X: "Boeing 787-10",
  AT76: "ATR 72-600",
  E190: "Embraer E190",
  E175: "Embraer E175",
  DH8D: "Dash 8 Q400",
};
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const port = /^[A-Z]{3}$/;
const invalid = () => {
  throw new Error("Invalid flight observations");
};
function key(text) {
  if (typeof text !== "string" || text.length > 10) return "";
  const m = /^([A-Z0-9]{2}|[A-Z]{3}) ?0*([1-9]\d{0,3})$/.exec(
    text.trim().toUpperCase(),
  );
  return m ? m[1] + m[2] : "";
}
function flight(row) {
  const [date, call, from, to, model, start, end, days] = row;
  const [iata, carrier] = carriers[call.slice(0, 3)];
  const number = iata + call.slice(3);
  return {
    date,
    number,
    call,
    from,
    to,
    carrier,
    aircraft: models[model] || model,
    model,
    time: start,
    end,
    days,
    source: "observed",
    id: row.join("/"),
  };
}
export function buildIndex(input) {
  if (
    !input ||
    input.version !== 1 ||
    input.source !== "adsb.lol" ||
    input.license !== "ODbL-1.0" ||
    !input.days ||
    typeof input.days !== "object"
  )
    invalid();
  const batches = Object.keys(input.days).sort();
  if (!batches.length || batches.length > 7) invalid();
  const byCode = new Map(),
    dates = new Map();
  const alias = new Map();
  let count = 0;
  for (const batch of batches) {
    const rows = input.days[batch];
    if (
      !validDate(batch) ||
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 65000
    )
      invalid();
    const utc = Date.parse(batch);
    for (const row of rows) {
      if (
        !Array.isArray(row) ||
        row.length !== 8 ||
        !row.slice(0, 7).every((x) => typeof x === "string")
      )
        invalid();
      const [date, call, from, to, model, start, end, days] = row;
      if (
        !validDate(date) ||
        Math.abs(Date.parse(date) - utc) > 86400000 ||
        !/^[A-Z]{3}[1-9]\d{0,3}$/.test(call) ||
        !Object.hasOwn(carriers, call.slice(0, 3)) ||
        !port.test(from) ||
        !port.test(to) ||
        from === to ||
        !/^[A-Z0-9]{2,4}$/.test(model) ||
        !time.test(start) ||
        !time.test(end) ||
        !Number.isInteger(days) ||
        days < -1 ||
        days > 2
      )
        invalid();
      const number = carriers[call.slice(0, 3)][0] + call.slice(3);
      if (!byCode.has(number)) byCode.set(number, []);
      byCode.get(number).push(row);
      alias.set(call, number);
      dates.set(date, (dates.get(date) || 0) + 1);
      count++;
    }
  }
  const list = Array.from(dates.keys()).sort().reverse();
  function find(code, date) {
    const k = key(code);
    const matches = byCode.get(alias.get(k) || k) || [];
    return matches
      .filter((row) => !date || row[0] === date)
      .map(flight)
      .sort(
        (a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time),
      );
  }
  function samplesFor(date) {
    const examples = [],
      rest = [],
      seen = new Set();
    for (const number of [
      "MH88",
      "MH89",
      "SQ107",
      "MH601",
      "MH606",
      ...byCode.keys(),
    ]) {
      if (seen.has(number)) continue;
      seen.add(number);
      const row = byCode.get(number)?.find((r) => r[0] === date);
      if (!row) continue;
      if ([row[2], row[3]].some((p) => p === "KUL" || p === "SIN"))
        examples.push(flight(row));
      else if (rest.length < 6) rest.push(flight(row));
      if (examples.length >= 3 && examples.length + rest.length >= 6) break;
    }
    return [...examples, ...rest].slice(0, 6);
  }
  const examples = samplesFor(batches.at(-1));
  return {
    dates: list,
    count,
    find,
    samplesFor,
    examples: examples.length ? examples : samplesFor(list[0]),
    batches,
  };
}
let pending;
async function read() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(
      import.meta.env.BASE_URL + "observations.bin",
      {
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      },
    );
    if (!response.ok || !response.body) invalid();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const reader = response.body
      .pipeThrough(new DecompressionStream("gzip"))
      .getReader();
    let size = 0,
      data = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 32000000) invalid();
        data += decoder.decode(value, { stream: true });
      }
      return buildIndex(JSON.parse(data + decoder.decode()));
    } finally {
      await reader.cancel().catch(() => {});
    }
  } finally {
    clearTimeout(timer);
  }
}
export function observations() {
  return (pending ??= read().catch((e) => {
    pending = null;
    throw e;
  }));
}
