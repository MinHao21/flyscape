import airports from "./airports.json";
import { geoDistance } from "d3-geo";
export const today = () => new Date().toLocaleDateString("sv-SE");
export const kind = (a) =>
  a.memory ? "Virtual" : a.kind || (a.date > today() ? "Upcoming" : "Personal");
export function routes(entries) {
  const map = new Map();
  for (const entry of entries) {
    const id = [kind(entry), entry.code, entry.date, entry.from, entry.to].join(
      "/",
    );
    if (!map.has(id) || (entry.distance && !map.get(id).distance))
      map.set(id, entry);
  }
  return [...map.values()].map((a) => {
    const coords = [airports[a.from], airports[a.to]];
    const path = coords.every(Boolean) ? coords : null;
    const km = a.memory
      ? 5460
      : +a.distance || (path ? Math.round(geoDistance(...path) * 6371) : null);
    return { ...a, path, km };
  });
}
export function summarize(list) {
  const journeys = routes(list);
  return {
    flights: journeys.length,
    km: journeys.reduce((n, f) => n + (f.km || 0), 0),
    airports: new Set(list.flatMap((a) => [a.from, a.to])).size,
    cost: list.reduce((s, a) => s + Number(a.cost || 0), 0),
  };
}
export function parseTrip(query, cities) {
  const name = Object.keys(cities).find((k) =>
    new RegExp("\\b" + k + "\\b", "i").test(query),
  );
  const dest =
    name ||
    (/\bjapan\b/i.test(query)
      ? "Japan"
      : /\banywhere\b/i.test(query)
        ? "Anywhere"
        : "");
  const budget =
    query
      .match(/(?:rm|myr)\s*([0-9,]+(?:\.\d+)?)/i)?.[1]
      ?.replaceAll(",", "") || "";
  return {
    dest,
    budget,
    n: query.match(/(\d+)\s*[- ]?days?\b/i)?.[1] ?? "4",
    count:
      query.match(
        /(\d+)\s*(?:adults?|people|passengers?|travell?ers?)\b/i,
      )?.[1] ?? "1",
    scope: /per (adult|person)|each/i.test(query) ? "each" : "total",
  };
}
export function offers(cities, request) {
  const { dest, budget, scope, count, n } = request;
  if (!dest || !(count >= 1 && count <= 6 && n >= 1 && n <= 7)) return [];
  return Object.keys(cities)
    .filter(
      (k) =>
        (dest === "Anywhere" ||
          k === dest ||
          (dest === "Japan" && ["Tokyo", "Osaka"].includes(k))) &&
        (budget === "" ||
          cities[k][1] * (scope === "total" ? count : 1) <= Number(budget)),
    )
    .sort((a, b) => cities[a][1] - cities[b][1]);
}
