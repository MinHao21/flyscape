import React, { useEffect, useState, useRef } from "react";
import { Vector3 } from "three";
import {
  ArrowLeft,
  Compass,
  Plus,
  Minus,
  RotateCcw,
  MountainSnow,
  MapPin,
  Building2,
  Plane,
  Navigation,
} from "lucide-react";
import { createTerrain, loadRelief } from "./terrain.js";
import { detailTiles } from "./detail.js";
import "./atlas.css";

// lon, lat are the camera origin. Angles are clockwise from true north.
const stops = [
  {
    name: "Tokyo Station",
    lon: 139.7558,
    lat: 35.6757,
    altitude: 0.45,
    yaw: 46,
    pitch: -16,
    fov: 38,
    icon: Building2,
    city: "tokyo",
  },
  {
    name: "Haneda",
    lon: 139.788,
    lat: 35.526,
    altitude: 0.58,
    yaw: -12,
    pitch: -11,
    fov: 34,
    icon: Plane,
    city: "haneda",
  },
  {
    name: "Mount Fuji",
    lon: 138.86,
    lat: 35.286,
    altitude: 4.65,
    yaw: -56,
    pitch: -9,
    fov: 33,
    icon: MountainSnow,
  },
  {
    name: "Swiss Alps",
    lon: 7.72,
    lat: 46.13,
    altitude: 5.2,
    yaw: -159,
    pitch: -15,
    fov: 41,
    icon: MountainSnow,
  },
  {
    name: "Everest",
    lon: 86.855,
    lat: 27.84,
    altitude: 10.3,
    yaw: 25,
    pitch: -16,
    fov: 39,
    icon: MountainSnow,
  },
];
const sun = new Vector3(-0.78, 0.51, 0.36).normalize();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export default function Atlas({ t, navigate }) {
  const host = useRef(null),
    drag = useRef(null);
  const [place, select] = useState(stops[0]),
    [pose, setPose] = useState(stops[0]);
  const [engine, ready] = useState(null),
    [failed, fail] = useState(false);
  const [hd, setHD] = useState("off");
  const [lat, setLat] = useState(String(place.lat)),
    [lon, setLon] = useState(String(place.lon));
  const local =
    place.lon > 138.065 &&
    place.lon < 140.935 &&
    place.lat > 34.065 &&
    place.lat < 35.935 &&
    (place.lon < 139.935 || place.lat > 35.065);
  function visit(p) {
    setHD("off");
    select(p);
    setPose(p);
    setLon(String(p.lon));
    setLat(String(p.lat));
  }
  function custom(e) {
    e.preventDefault();
    const x = Number(lon),
      y = Number(lat);
    if (
      !lon.trim() ||
      !lat.trim() ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      Math.abs(x) > 180 ||
      Math.abs(y) > 85
    )
      return;
    visit({
      name: "Custom view",
      lon: x,
      lat: y,
      altitude: 10,
      yaw: 0,
      pitch: -42,
      fov: 52,
    });
  }
  useEffect(() => {
    const controller = new AbortController();
    let renderer;
    function error() {
      if (!controller.signal.aborted) fail(true);
    }
    loadRelief(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        renderer = createTerrain(data, error);
        host.current.appendChild(renderer.canvas);
        ready(renderer);
      })
      .catch(error);
    return () => {
      controller.abort();
      renderer?.canvas.remove();
      renderer?.dispose();
    };
  }, []);
  useEffect(() => {
    if (!engine || failed) return;
    const node = host.current;
    let frame;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        try {
          const { clientWidth: w, clientHeight: h } = node;
          if (w && h)
            engine.view(
              { ...place, course: 0, sun },
              (pose.yaw * Math.PI) / 180,
              (pose.pitch * Math.PI) / 180,
              pose.fov,
              w,
              h,
            );
        } catch {
          fail(true);
        }
      });
    };
    const observer = new ResizeObserver(paint);
    observer.observe(node);
    paint();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [place, pose, engine, hd, failed]);
  // A request belongs to one explicit selection, never to the next place.
  const enabled = hd === "loading" || hd === "active";
  useEffect(() => {
    if (!engine || !enabled || failed) return;
    const controller = new AbortController();
    let live = true;
    const timer = setTimeout(() => controller.abort(), 18000);
    detailTiles(place.lon, place.lat, controller.signal)
      .then((tiles) => {
        if (!live) return;
        engine.setDetail(tiles);
        setHD("active");
      })
      .catch(() => {
        if (live) setHD("error");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
      engine.setDetail(null);
    };
  }, [place, engine, enabled, failed]);
  function adjust(dx = 0, dy = 0, zoom = 0) {
    setPose((p) => ({
      ...p,
      yaw: (p.yaw + dx) % 360,
      pitch: clamp(p.pitch + dy, -87, 24),
      fov: clamp(p.fov + zoom, 16, 76),
    }));
  }
  const heading = Math.round((pose.yaw + 360) % 360) % 360;
  return (
    <section className="atlas">
      <div className="line heading">
        <h1>{t("3D Atlas")}</h1>
        <button className="link" onClick={() => navigate("Explore")}>
          <ArrowLeft size={16} />
          {t("Explore")}
        </button>
      </div>
      <div className="atlas-stage">
        <div
          className="atlas-view"
          ref={host}
          tabIndex={0}
          role="group"
          aria-label={t("Drag or use arrow keys to look around")}
          onKeyDown={(e) => {
            const move = {
              ArrowLeft: [-8],
              ArrowRight: [8],
              ArrowUp: [0, 5],
              ArrowDown: [0, -5],
            }[e.key];
            if (move) {
              e.preventDefault();
              adjust(...move);
            }
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = [e.clientX, e.clientY, e.pointerId];
          }}
          onLostPointerCapture={() => (drag.current = null)}
          onPointerMove={(e) => {
            if (drag.current?.[2] !== e.pointerId) return;
            const [x, y] = drag.current;
            const scale = pose.fov / e.currentTarget.clientHeight;
            adjust((x - e.clientX) * scale, (e.clientY - y) * scale);
            drag.current = [e.clientX, e.clientY, e.pointerId];
          }}
        />
        <span className="atlas-bearing">
          <Navigation
            size={15}
            style={{ transform: "rotate(" + (-heading - 45) + "deg)" }}
          />
          {String(heading).padStart(3, "0")}° ·{" "}
          {Math.round(place.altitude * 1000).toLocaleString()} m
        </span>
        <span className="atlas-badge">
          {place.city && engine?.districts[place.city]
            ? "PLATEAU · 3D"
            : local
              ? "SRTM"
              : hd === "active"
                ? "HD · DEM"
                : "ETOPO1"}
        </span>
        <div className="atlas-tools">
          {[
            [Plus, "Zoom in", () => adjust(0, 0, -6)],
            [Minus, "Zoom out", () => adjust(0, 0, 6)],
            [RotateCcw, "Reset view", () => setPose(place)],
          ].map(([Icon, label, action]) => (
            <button key={label} aria-label={t(label)} onClick={action}>
              <Icon size={19} />
            </button>
          ))}
        </div>
        <div className="atlas-label">
          <h2>{t(place.name)}</h2>
          <span>
            {Math.abs(place.lat).toFixed(4)}° {place.lat < 0 ? "S" : "N"}　
            {Math.abs(place.lon).toFixed(4)}° {place.lon < 0 ? "W" : "E"}
          </span>
        </div>
        {(!engine || failed) && (
          <div role="status" className="atlas-status">
            {t(failed ? "Terrain unavailable" : "Loading terrain")}
          </div>
        )}
      </div>
      <div className="atlas-list">
        {stops.map((p) => (
          <button
            key={p.name}
            onClick={() => visit(p)}
            aria-pressed={place === p}
          >
            <p.icon size={17} />
            {t(p.name)}
          </button>
        ))}
      </div>
      <div className="atlas-options">
        <form onSubmit={custom}>
          <label>
            {t("Latitude")}
            <input
              type="number"
              required
              min="-85"
              max="85"
              step="any"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
            />
          </label>
          <label>
            {t("Longitude")}
            <input
              type="number"
              required
              min="-180"
              max="180"
              step="any"
              value={lon}
              onChange={(e) => setLon(e.target.value)}
            />
          </label>
          <button type="submit" className="primary">
            <MapPin size={17} />
            {t("Go")}
          </button>
        </form>
        <div className="atlas-detail">
          {local ? (
            <>
              <Compass size={23} />
              <span>
                {t("Drag or use arrow keys to look around")}
                <small>{t("Local terrain · No external requests")}</small>
              </span>
            </>
          ) : (
            <>
              <span role="status">
                {t(
                  hd === "error"
                    ? "HD unavailable · Offline view restored"
                    : hd === "active"
                      ? "HD terrain loaded"
                      : hd === "loading"
                        ? "Loading terrain"
                        : "Online terrain",
                )}
                <small>
                  {t(
                    "AWS and NASA receive tile requests for this view and your IP address. No GPS.",
                  )}
                </small>
              </span>
              <button
                className="primary"
                disabled={!engine || failed}
                onClick={() => setHD(enabled ? "off" : "loading")}
              >
                {t(
                  hd === "loading"
                    ? "Cancel"
                    : hd === "active"
                      ? "Turn off HD"
                      : "Load HD",
                )}
              </button>
            </>
          )}
        </div>
      </div>
      <small className="atlas-credit">
        NOAA ETOPO1 · NASA SRTM / GIBS · Contains modified Copernicus Sentinel
        data (2025) · © Tokyo Metropolitan Government / MLIT{" "}
        <a
          href="https://www.mlit.go.jp/plateau/"
          rel="noreferrer"
          target="_blank"
        >
          PLATEAU
        </a>{" "}
        (2025), modified ·{" "}
        <a
          href={import.meta.env.BASE_URL + "elevation-credits.txt"}
          target="_blank"
          rel="noreferrer"
        >
          {t("Elevation credits")}
        </a>
      </small>
    </section>
  );
}
