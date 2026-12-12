import { geoDistance, geoInterpolate } from "d3-geo";

// Synthetic journeys. The city trace is independent of the flight journal.
const airports = [
  [101.71, 2.74],
  [121.23, 25.08],
  [140.39, 35.77],
];
const air = [airports[0]];
for (let i = 0; i < 2; i++) {
  const leg = geoInterpolate(airports[i], airports[i + 1]);
  for (let j = 1; j <= 48; j++) air.push(leg(j / 48));
}
const ground = [
  [139.7966, 35.7148],
  [139.798, 35.7108],
  [139.792, 35.705],
  [139.7921, 35.696],
  [139.785, 35.693],
  [139.782, 35.688],
  [139.7741, 35.685],
  [139.7671, 35.6812],
  [139.762, 35.674],
  [139.756, 35.668],
  [139.751, 35.667],
  [139.7454, 35.6586],
  [139.755, 35.656],
  [139.759, 35.649],
  [139.757, 35.642],
  [139.759, 35.636],
  [139.771, 35.633],
  [139.775, 35.627],
];
function trip(points, stops) {
  const distances = [0];
  for (let i = 1; i < points.length; i++)
    distances.push(
      distances[i - 1] + 6371 * geoDistance(points[i - 1], points[i]),
    );
  const km = distances.at(-1);
  const fractions = distances.map((d) => d / km);
  return {
    points,
    km,
    fractions,
    stops: stops.map(([name, detail, time, index]) => ({
      name,
      detail,
      time,
      index,
      at: fractions[index],
    })),
  };
}
export const flights = trip(air, [
  ["Kuala Lumpur", "Departure airport", "KUL", 0],
  ["Taipei", "Transfer only", "TPE", 48],
  ["Tokyo", "Visit confirmed", "NRT", 96],
]);
export const tokyo = trip(ground, [
  ["Asakusa", "Sensō-ji", "09:20", 0],
  ["Tokyo Station", "Marunouchi", "12:15", 7],
  ["Tokyo Tower", "Shiba Park", "15:20", 11],
  ["Odaiba", "Tokyo Bay", "18:40", 17],
]);

export function locate(track, progress) {
  const { points, fractions, stops } = track;
  const end = Math.max(
    1,
    fractions.findIndex((f) => f >= progress),
  );
  const start = end - 1;
  const f = (progress - fractions[start]) / (fractions[end] - fractions[start]);
  const point = points[start].map((a, i) => a + (points[end][i] - a) * f);
  return { point, stop: stops.findLast((s) => s.at <= progress), start };
}

export const modes = ["Travel only", "Always on", "Manual"];
export const types = ["Residence", "Work", "Hotel", "Other"];
export const radii = [100, 150, 250, 500];
export const activities = ["Walking", "Driving", "Resting", "In flight"];
export const defaults = {
  mode: modes[0],
  saver: false,
  suggest: true,
  pins: [],
};

export function preferences(raw) {
  if (!raw || !modes.includes(raw.mode) || !Array.isArray(raw.pins))
    return defaults;
  const pins = [];
  for (const p of raw.pins) {
    if (
      p &&
      tokyo.stops.some((s) => s.name === p.name) &&
      types.includes(p.type) &&
      radii.includes(p.radius) &&
      !pins.some((x) => x.name === p.name)
    )
      pins.push({ name: p.name, type: p.type, radius: p.radius });
  }
  return {
    mode: raw.mode,
    saver: raw.saver === true,
    suggest: raw.suggest !== false,
    pins,
  };
}

// Exit only beyond the outer edge to ignore small GPS fluctuations.
export function insidePlace(wasInside, metres, radius) {
  return (
    radii.includes(radius) &&
    Number.isFinite(metres) &&
    metres >= 0 &&
    metres <= radius + (wasInside ? 100 : 0)
  );
}

// This is a simulation. No permissions, timers, location APIs or background jobs.
export function policy({
  mode,
  saver,
  trip,
  manual,
  paused,
  inside,
  activity,
  battery,
}) {
  if (paused) return { reason: "Paused" };
  if (
    !modes.includes(mode) ||
    !activities.includes(activity) ||
    !Number.isFinite(battery) ||
    battery < 0 ||
    battery > 100
  )
    return { reason: "Paused" };
  if (mode === "Manual" && !manual) return { reason: "Ready to start" };
  if (mode === "Travel only" && !trip) return { reason: "Waiting for a trip" };
  if (activity === "In flight") return { reason: "Use flight track" };
  if (inside) return { reason: "Wait for exit" };
  if (battery <= 10) return { reason: "Critical battery" };
  const low = saver || battery <= 20;
  const interval =
    activity === "Resting" ? 600 : activity === "Driving" ? 15 : trip ? 10 : 25;
  return {
    reason: low
      ? "Battery saver"
      : activity === "Resting"
        ? "Stationary"
        : trip
          ? "Trip active"
          : "Everyday travel",
    seconds: interval * (low ? 3 : 1),
  };
}
