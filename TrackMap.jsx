import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, LocateFixed, Plane, Footprints, Pin } from "lucide-react";
import { loadMapGrid } from "./terrain";
import { locate } from "./footprints";

const region = [
  ["Shanghai", 121.5, 31.2],
  ["Seoul", 127, 37.5],
  ["Bangkok", 100.5, 13.7],
  ["Manila", 120.98, 14.6],
  ["Borneo", 114, 0],
  ["Pacific Ocean", 138, 19],
  ["Vietnam", 106, 18],
];
const districts = [
  ["Shinjuku", 139.706, 35.69],
  ["Tokyo Bay", 139.821, 35.642],
  ["Shinagawa", 139.723, 35.616],
  ["Sumida", 139.83, 35.69],
];

// Project the same elevation grids used by Fly into a small local relief map.
// Render only on resize or grid change. Replay and panning reuse the bitmap.
function paint(canvas, data, city, { w, h, k, xScale, cx, cy, lon, lat }) {
  const ratio = Math.min(devicePixelRatio, 2, 1500 / Math.max(w, h));
  const width = (canvas.width = Math.round(w * ratio));
  const height = (canvas.height = Math.round(h * ratio));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    const y = lat - (row / ratio - cy) / k;
    for (let col = 0; col < width; col++) {
      const x = lon + (col / ratio - cx) / xScale;
      const local = x >= 96.1 && x < 145.9 && y < 39.9 && y > -2.9;
      const stride = city || !local ? 3600 : 3000;
      const res = city ? 1200 : local ? 60 : 10;
      const gx = (x - (city ? 138 : local ? 96 : -180)) * res;
      const gy = ((city ? 36 : local ? 40 : 90) - y) * res;
      const ix = Math.floor(gx),
        iy = Math.floor(gy);
      if (
        ix < 1 ||
        ix >= stride - 1 ||
        iy < 1 ||
        iy >= (city ? 2400 : local ? 2580 : 1800) - 1
      )
        continue;
      const r = (!city && local ? 6480000 : 0) + iy * stride + ix;
      const u = gx - ix,
        v = gy - iy;
      const elevation =
        (1 - v) * ((1 - u) * data[r] + u * data[r + 1]) +
        v * ((1 - u) * data[r + stride] + u * data[r + stride + 1]);
      const relief = Math.max(
        -24,
        Math.min(
          30,
          (data[r - 1] - data[r + 1]) * 0.76 +
            (data[r - stride] - data[r + stride]) * 0.46,
        ),
      );
      const i = (row * width + col) * 4;
      const water = elevation <= (city ? 1 : 64);
      const land =
        (city
          ? Math.min(28, elevation * 0.84)
          : Math.min(41, (elevation - 64) * 0.54)) + relief;
      const sea = city ? 8 : elevation * 0.34;
      image.data[i] = water ? 4 + sea * 0.24 : 17 + land * 0.69;
      image.data[i + 1] = water ? 23 + sea : 66 + land;
      image.data[i + 2] = water ? 53 + sea * 1.4 : 96 + land;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function projection(w, h, city) {
  const lon = city ? 139.775 : 121,
    lat = city ? 35.67 : 19.25;
  const cos = Math.cos((lat * Math.PI) / 180);
  const k = Math.min(
    (h - 204) / (city ? 0.094 : 35),
    (w - 82) / (city ? 0.078 : 40) / cos,
  );
  const xScale = k * cos,
    cx = w / 2,
    cy = h / 2 - 7;
  return { w, h, k, xScale, cx, cy, lon, lat };
}

export default function TrackMap({
  t,
  city,
  track,
  progress,
  seek,
  pins,
  playing,
}) {
  const canvas = useRef(),
    drag = useRef();
  const [data, setData] = useState();
  const [geo, setGeo] = useState(null);
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  useEffect(() => {
    const controller = new AbortController();
    loadMapGrid(city, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setData(null);
      });
    return () => controller.abort();
  }, [city]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 100 && height > 175) {
        setGeo(projection(width, height, city));
        setView({ z: 1, x: 0, y: 0 });
      }
    });
    observer.observe(canvas.current.parentElement);
    return () => observer.disconnect();
  }, [city]);
  useEffect(() => {
    if (data && geo) paint(canvas.current, data, city, geo);
  }, [data, geo, city]);
  const { point, stop, start } = locate(track, progress);
  const { w, h, cx, cy, lon, lat, xScale, k } = geo || {};
  const { z, x, y } = view;
  const project = ([a, b]) => [
    cx + (a - lon) * xScale * z + x,
    cy - (b - lat) * k * z + y,
  ];
  function move(z, dx, dy) {
    const limit = (n, size) =>
      Math.max((-size * (z - 1)) / 2, Math.min((size * (z - 1)) / 2, n));
    setView({ z, x: limit(dx, w), y: limit(dy, h) });
  }
  function zoom(next) {
    move(next, -(point[0] - lon) * xScale * next, -(lat - point[1]) * k * next);
  }
  // A seek or replay can move the playhead outside a zoomed viewport.
  // Leave manual panning alone until the playhead moves again.
  const [px, py] = project(point);
  useLayoutEffect(() => {
    if (z > 1 && (px < 35 || px > w - 35 || py < 82 || py > h - 107)) {
      zoom(z);
    }
  }, [progress]);
  const path = track.points.map(project);
  const current = path.slice(0, start + 1).concat([[px, py]]);
  const stops = track.stops.map((s) => ({ ...s, xy: path[s.index] }));
  const airAngle =
    (Math.atan2(
      path[start + 1][1] - path[start][1],
      path[start + 1][0] - path[start][0],
    ) *
      180) /
      Math.PI +
    45;
  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden="true"
        style={{
          transformOrigin: "50% calc(50% - 7px)",
          transform: `translate(${x}px,${y}px) scale(${z})`,
          touchAction: z > 1 ? "none" : "pan-y",
          cursor: z > 1 ? "grab" : "default",
        }}
        onPointerDown={(e) => {
          if (z > 1) {
            drag.current = [e.clientX - x, e.clientY - y];
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          if (drag.current)
            move(z, e.clientX - drag.current[0], e.clientY - drag.current[1]);
        }}
        onLostPointerCapture={() => (drag.current = null)}
      />
      {geo && (
        <>
          {(city ? districts : region).map(([name, a, b]) => {
            const [left, top] = project([a, b]);
            if (
              left < 37 ||
              left > w - 42 ||
              (left > w - 103 && Math.abs(top - h / 2) < 80) ||
              top < 73 ||
              top > h - 94 ||
              stops.some(
                (s) =>
                  Math.abs(left - s.xy[0]) < 110 &&
                  Math.abs(top - s.xy[1]) < 32,
              )
            )
              return null;
            return (
              <span key={name} className="fp-place" style={{ left, top }}>
                {t(name)}
              </span>
            );
          })}
          <svg className="fp-line" width={w} height={h} aria-hidden="true">
            <polyline
              points={path.join(" ")}
              stroke="#f7ce6559"
              strokeWidth="8"
            />
            <polyline
              points={path.join(" ")}
              stroke="#ffe88a"
              strokeWidth="2"
              strokeDasharray={city ? undefined : "5 6"}
            />
            <polyline
              points={current.join(" ")}
              stroke="#ffdc51"
              strokeWidth="3.5"
              strokeDasharray={city ? undefined : "6 6"}
            />
            {stops.map(({ name, xy: [a, b] }) => (
              <g key={name}>
                <circle cx={a} cy={b} r="11" fill="#ffce492e" />
                <circle
                  cx={a}
                  cy={b}
                  r="5.5"
                  fill="#ffe16e"
                  stroke="#4d4019"
                  strokeWidth="2"
                />
              </g>
            ))}
          </svg>
          {stops.map(({ name, at, xy: [a, b] }, i) => {
            if (a < 0 || a > w || b < 58 || b > h - 84) return null;
            const left =
              a > w - 126 ||
              (a >= 126 && (city ? i === 0 || i === 2 : i === 2));
            return (
              <button
                key={name}
                className={"fp-label" + (left ? " fp-left" : "")}
                style={{ left: a, top: b }}
                aria-pressed={stop.name === name}
                onClick={() => seek(at)}
              >
                {pins.some((p) => p.name === name) && <Pin size={12} />}
                {!city && i === 0 && w < 430 ? "KUL" : t(name)}
              </button>
            );
          })}
          {(playing || Math.abs(progress - stop.at) > 0.001) && (
            <span className="fp-cursor" style={{ left: px, top: py }}>
              {city ? (
                <Footprints size={17} />
              ) : (
                <Plane
                  size={19}
                  fill="currentColor"
                  style={{ transform: `rotate(${airAngle}deg)` }}
                />
              )}
            </span>
          )}
          <div className="fp-zoom">
            <button
              aria-label={t("Zoom in")}
              disabled={z >= 3}
              onClick={() => zoom(z + 1)}
            >
              <Plus />
            </button>
            <button
              aria-label={t("Zoom out")}
              disabled={z <= 1}
              onClick={() => zoom(z - 1)}
            >
              <Minus />
            </button>
            <button aria-label={t("Fit route")} onClick={() => zoom(1)}>
              <LocateFixed />
            </button>
          </div>
        </>
      )}
      {data === null && (
        <span className="fp-missing">{t("Terrain unavailable")}</span>
      )}
    </>
  );
}
