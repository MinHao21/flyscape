// Fictional timetables and event sequences. No passenger or booking data.
export const airports = {
  KUL: ["Kuala Lumpur", 8, "MYT"],
  SIN: ["Singapore", 8, "SGT"],
  NRT: ["Tokyo Narita", 9, "JST"],
};
export const flights = [
  {
    number: "MH88",
    carrier: "Malaysia Airlines",
    aircraft: "Airbus A350-900",
    from: "KUL",
    to: "NRT",
    time: "09:50",
    minutes: 395,
    terminal: "1",
    gate: "C12",
    nextGate: "C16",
    aliases: ["JL7092"],
  },
  {
    number: "MH89",
    carrier: "Malaysia Airlines",
    aircraft: "Airbus A350-900",
    from: "NRT",
    to: "KUL",
    time: "22:30",
    minutes: 445,
    terminal: "2",
    gate: "91",
    nextGate: "96",
    aliases: [],
  },
  {
    number: "SQ107",
    carrier: "Singapore Airlines",
    aircraft: "Boeing 787-10",
    from: "KUL",
    to: "SIN",
    time: "11:05",
    minutes: 70,
    terminal: "1",
    gate: "G4",
    nextGate: "G8",
    aliases: [],
  },
  {
    number: "MH606",
    carrier: "Malaysia Airlines",
    aircraft: "Boeing 737-800",
    from: "SIN",
    to: "KUL",
    time: "13:40",
    minutes: 65,
    terminal: "2",
    gate: "F31",
    nextGate: "F36",
    aliases: [],
  },
  {
    number: "MH601",
    carrier: "Malaysia Airlines",
    aircraft: "Boeing 737-800",
    from: "KUL",
    to: "SIN",
    time: "08:10",
    minutes: 65,
    terminal: "1",
    gate: "G6",
    nextGate: "G10",
    aliases: [],
  },
  {
    number: "FS10",
    carrier: "Flyscape Demo",
    aircraft: "Airbus A320neo",
    from: "KUL",
    to: "SIN",
    time: "07:00",
    minutes: 65,
    terminal: "1",
    gate: "C1",
    nextGate: "C5",
    aliases: [],
  },
  {
    number: "FS10",
    carrier: "Flyscape Demo",
    aircraft: "Airbus A350-900",
    from: "SIN",
    to: "NRT",
    time: "10:15",
    minutes: 405,
    terminal: "3",
    gate: "A2",
    nextGate: "A6",
    aliases: [],
  },
];
export const types = [
  "Delay",
  "Gate change",
  "Cancelled",
  "Departed",
  "Landed",
  "Back on time",
  "Diverted",
];
export function validDate(s) {
  return (
    typeof s === "string" &&
    /^20\d\d-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
export function lookup(input) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((k) => !["code", "date", "origin"].includes(k))
  )
    throw RangeError("Invalid search");
  const { code, date, origin = "" } = input;
  if (
    typeof code !== "string" ||
    !/^([a-zA-Z0-9]{2}) ?[0-9]{1,4}$/.test(code) ||
    !validDate(date) ||
    typeof origin !== "string" ||
    (origin !== "" && !/^[A-Z]{3}$/.test(origin))
  )
    throw RangeError("Invalid search");
  const number = code.toUpperCase().replace(" ", "");
  return flights
    .filter(
      (f) =>
        (f.number === number || f.aliases.includes(number)) &&
        (!origin || origin === f.from),
    )
    .map((f) => ({
      ...f,
      // A rotating assignment lets the offline demo exercise date changes.
      aircraft:
        f.number === "MH601" && [0, 6].includes(new Date(date).getUTCDay())
          ? "Boeing 737 MAX 8"
          : f.aircraft,
      date,
      id: [date, f.number, f.from, f.to, f.time].join("/"),
    }));
}
export function leg(id) {
  if (typeof id !== "string" || id.length > 40) return null;
  const [date, code] = id.split("/");
  try {
    return lookup({ date, code }).find((f) => f.id === id) ?? null;
  } catch {
    return null;
  }
}
export function timeline(f, scenario) {
  const start =
    Date.parse(f.date + "T" + f.time + ":00Z") - airports[f.from][1] * 3600000;
  const end = start + f.minutes * 60000;
  const events = [];
  let delay = 0,
    gate = f.gate;
  function push(type, minutes, at = start) {
    events.push({
      type,
      seq: events.length,
      at: at + minutes * 60000,
      gate,
      delay,
      departure: start + delay * 60000,
      arrival: end + delay * 60000,
    });
  }
  push("On time", -180);
  delay = 25;
  push("Delay", -90);
  if (scenario === "cancel") {
    push("Cancelled", -60);
    return events;
  }
  gate = f.nextGate;
  push("Gate change", -45);
  if (scenario === "recover") {
    delay = 0;
    push("Back on time", -20);
  }
  push("Departed", delay);
  if (scenario === "divert") {
    push("Diverted", delay - 20, end);
    return events;
  }
  push("Landed", delay, end);
  return events;
}
export function clock(ms, port, date) {
  const [, offset, zone] = airports[port];
  const iso = new Date(ms + offset * 3600000).toISOString();
  const days = Math.round(
    (Date.parse(iso.slice(0, 10)) - Date.parse(date)) / 86400000,
  );
  return {
    time: iso.slice(11, 16),
    zone,
    day: days > 0 ? "+" + days : days < 0 ? String(days) : "",
  };
}
export const scenarios = ["delay", "recover", "cancel", "divert"];
export const emptyBoard = () => ({
  watch: [],
  messages: [],
  muted: [],
  units: 0,
  month: new Date().toISOString().slice(0, 7),
});
export function validWatch(w) {
  const f = leg(w?.id);
  return (
    !!f &&
    scenarios.includes(w.scenario) &&
    Number.isInteger(w.seq) &&
    w.seq >= 0 &&
    w.seq < timeline(f, w.scenario).length
  );
}
export function parseBoard(raw) {
  const data = JSON.parse(raw);
  const empty = emptyBoard();
  if (
    !data ||
    !Array.isArray(data.watch) ||
    !Array.isArray(data.messages) ||
    !Array.isArray(data.muted)
  )
    return empty;
  const watch = data.watch
    .filter(validWatch)
    .slice(0, 20)
    .map(({ id, scenario, seq }) => ({ id, scenario, seq }));
  const messages = data.messages
    .filter(
      (m) =>
        m?.seq > 0 &&
        validWatch(m) &&
        watch.some(
          (w) => w.id === m.id && w.scenario === m.scenario && m.seq <= w.seq,
        ),
    )
    .slice(0, 60)
    .map(({ id, seq, scenario, read }) => ({
      id,
      seq,
      scenario,
      read: read === true,
    }));
  return {
    ...empty,
    watch,
    messages,
    muted: types.filter((t) => data.muted.includes(t)),
    units:
      data.month === empty.month &&
      Number.isSafeInteger(data.units) &&
      data.units >= 0
        ? data.units
        : 0,
  };
}
// Only the next event in the chosen scenario may produce a notification.
export function applyEvent(board, id, seq, enabled) {
  const w = board.watch.find((x) => x.id === id);
  if (!w || seq !== w.seq + 1) return board;
  const event = timeline(leg(id), w.scenario)[seq];
  if (!event) return board;
  const messages =
    enabled && !board.muted.includes(event.type)
      ? [{ ...w, seq, read: false }, ...board.messages].slice(0, 60)
      : board.messages;
  return {
    ...board,
    watch: board.watch.map((a) => (a === w ? { ...w, seq } : a)),
    messages,
    units: board.units + 1,
  };
}
