import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Play,
  Pause,
  Plane,
  Footprints as Steps,
  SlidersHorizontal,
  Pin,
  ShieldCheck,
  Trash2,
  BatteryCharging,
  Check,
  Route,
  ChevronRight,
  House,
  LocateOff,
} from "lucide-react";
import {
  flights,
  tokyo,
  locate,
  modes,
  activities,
  types,
  radii,
  policy,
  insidePlace,
  preferences,
  defaults,
} from "./footprints";
import TrackMap from "./TrackMap";
import "./footprints.css";

const storageKey = "fly.footprints.demo.v1";
function read() {
  try {
    return preferences(JSON.parse(localStorage.getItem(storageKey)));
  } catch {
    return defaults;
  }
}

function Choice({ name, value, options, onChange, t }) {
  return (
    <div className="fp-choice" role="group" aria-label={t(name)}>
      {options.map((o) => (
        <button key={o} aria-pressed={value === o} onClick={() => onChange(o)}>
          {t(o)}
        </button>
      ))}
    </div>
  );
}
function Field({ name, value, options, onChange, t, unit = "" }) {
  return (
    <label>
      {t(name)}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {t(o)}
            {unit}
          </option>
        ))}
      </select>
    </label>
  );
}

function Simulator({ config, update, t, initial }) {
  const { mode, saver, suggest, pins } = config;
  const [place, setPlace] = useState(initial || pins[0]?.name || "Asakusa");
  const pin = pins.find((p) => p.name === place);
  const [distance, setDistance] = useState(0);
  const [inside, setInside] = useState(!!pin);
  const [activity, setActivity] = useState("Walking");
  const [battery, setBattery] = useState(80);
  const [paused, setPaused] = useState(false);
  const [manual, setManual] = useState(false);
  const [trip, setTrip] = useState(true);
  const [dismissed, dismiss] = useState(false);
  const result = policy({
    mode,
    saver,
    trip,
    manual,
    paused,
    inside,
    activity,
    battery,
  });
  function select(name) {
    setPlace(name);
    setDistance(0);
    setInside(pins.some((p) => p.name === name));
  }
  function save(name, next) {
    const rest = pins.filter((p) => p.name !== name);
    update({ pins: next ? [...rest, next] : rest });
    if (name === place)
      setInside(!!next && insidePlace(inside, distance, next.radius));
  }
  function add(name, type) {
    save(name, { name, type, radius: 150 });
    setPlace(name);
    setDistance(0);
    setInside(true);
  }
  const toggle = (key, title) => (
    <label className="fp-toggle">
      {t(title)}
      <input
        type="checkbox"
        checked={config[key]}
        onChange={(e) => update({ [key]: e.target.checked })}
      />
    </label>
  );
  return (
    <div className="fp-settings">
      <section className="fp-panel">
        <h2>
          <SlidersHorizontal />
          {t("Tracking mode")}
        </h2>
        <Choice
          {...{ t }}
          name="Tracking mode"
          options={modes}
          value={mode}
          onChange={(m) => {
            update({ mode: m });
            setManual(false);
          }}
        />
        {toggle("saver", "Battery saver")}
        {toggle("suggest", "Suggest frequent places")}
      </section>
      <section className="fp-panel fp-smart">
        <h2>
          <House />
          {t("Smart places")}
        </h2>
        <p>{t("Choose a sample stop. GPS stays idle inside its radius.")}</p>
        <div className="fp-fields">
          <Field
            {...{ t }}
            name="Sample stop"
            options={tokyo.stops.map((s) => s.name)}
            value={place}
            onChange={select}
          />
          {!pin && (
            <button
              className="fp-secondary"
              onClick={() => add(place, "Other")}
            >
              <Pin size={16} />
              {t("Pin place")}
            </button>
          )}
        </div>
        {pins.map((p) => (
          <div className="fp-pin" key={p.name}>
            <button
              aria-pressed={place === p.name}
              onClick={() => select(p.name)}
            >
              <Pin size={15} />
              {t(p.name)}
            </button>
            <button
              className="fp-remove"
              aria-label={t("Remove") + " " + t(p.name)}
              onClick={() => save(p.name, null)}
            >
              <Trash2 size={16} />
            </button>
            <Field
              {...{ t }}
              name="Place type"
              value={p.type}
              options={types}
              onChange={(type) => save(p.name, { ...p, type })}
            />
            <Field
              {...{ t }}
              name="Radius"
              value={p.radius}
              options={radii}
              unit=" m"
              onChange={(r) => save(p.name, { ...p, radius: +r })}
            />
          </div>
        ))}
        {suggest &&
          !dismissed &&
          !pins.some((p) => p.name === "Tokyo Station") && (
            <div className="fp-suggest">
              <b>{t("Often at Tokyo Station?")}</b>
              <p>{t("Sample pattern · 6 long stays in 14 days")}</p>
              <button onClick={() => add("Tokyo Station", "Work")}>
                <Check size={16} />
                {t("Pin as work")}
              </button>
              <button onClick={() => dismiss(true)}>{t("Not now")}</button>
            </div>
          )}
      </section>
      <section className="fp-panel fp-simulator">
        <div className="fp-result" role="status">
          <small>{t("Target interval")}</small>
          <strong>
            {result.seconds
              ? result.seconds % 60 === 0
                ? result.seconds / 60 + " min"
                : result.seconds + " s"
              : t("GPS idle")}
          </strong>
          <span>{t(result.reason)}</span>
        </div>
        <div className="fp-inputs">
          <h2>
            <BatteryCharging />
            {t("Sampling simulator")}
          </h2>
          <div className="fp-fields">
            <Field
              {...{ t }}
              name="Scenario"
              options={["On a trip", "Daily routine"]}
              value={trip ? "On a trip" : "Daily routine"}
              onChange={(s) => setTrip(s === "On a trip")}
            />
            <Field
              {...{ t }}
              name="Activity"
              options={activities}
              value={activity}
              onChange={setActivity}
            />
          </div>
          <label>
            {t("Distance from")} {t(place)} <b>{distance} m</b>
            <input
              type="range"
              value={distance}
              min="0"
              max="1000"
              step="25"
              onChange={(e) => {
                const n = Number(e.target.value);
                setInside(insidePlace(inside, n, pin?.radius));
                setDistance(n);
              }}
            />
          </label>
          <p>
            {pin
              ? t("Entry / exit") +
                " · " +
                pin.radius +
                " m / " +
                (pin.radius + 100) +
                " m"
              : t("No fence at this stop")}
          </p>
          <label>
            {t("Battery")} <b>{battery}%</b>
            <input
              type="range"
              value={battery}
              min="1"
              max="100"
              onChange={(e) => setBattery(+e.target.value)}
            />
          </label>
          <div className="fp-fields">
            {mode === "Manual" && (
              <button
                className="fp-primary"
                disabled={paused}
                onClick={() => setManual(!manual)}
              >
                {t(manual ? "Stop simulation" : "Start simulation")}
              </button>
            )}
            <button className="fp-secondary" onClick={() => setPaused(!paused)}>
              {paused ? <Play size={16} /> : <Pause size={16} />}
              {t(paused ? "Resume simulation" : "Pause simulation")}
            </button>
          </div>
          <p className="fp-safe">
            <ShieldCheck size={17} />
            {t(
              "Simulation only. No location access. Only demo settings and pins are saved on this device.",
            )}
          </p>
        </div>
      </section>
    </div>
  );
}

export default function Footprints({ t, navigate }) {
  const [city, setCity] = useState(false);
  const [config, setConfig] = useState(read);
  const [error, setError] = useState(false);
  const [settings, setSettings] = useState(null);
  const [progress, setProgress] = useState(1);
  const [playing, play] = useState(false);
  const [speed, setSpeed] = useState(1);
  const root = useRef();
  const track = city ? tokyo : flights;
  const { stop } = locate(track, progress);
  function update(patch) {
    const next = preferences({ ...config, ...patch });
    setConfig(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setError(false);
    } catch {
      setError(true);
    }
  }
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(
      () => setProgress((p) => Math.min(1, p + speed / 480)),
      40,
    );
    return () => clearInterval(id);
  }, [playing, speed]);
  useEffect(() => {
    if (progress >= 1) play(false);
  }, [progress]);
  function seek(p) {
    play(false);
    setProgress(p);
  }
  function top() {
    root.current.closest("main").scrollTop = 0;
  }
  function showCity(value) {
    seek(1);
    setCity(value);
    top();
  }
  function configure(place = "") {
    play(false);
    setSettings(place);
    top();
  }
  const tracking = settings !== null;
  const title = tracking ? "Tracking" : "Footprints";
  return (
    <div ref={root} className="fp">
      <div className="fp-heading">
        <button
          className="fp-back"
          aria-label={t(tracking ? "Back to map" : "Back to journal")}
          onClick={() => (tracking ? configure(null) : navigate("Journal"))}
        >
          <ArrowLeft size={19} />
        </button>
        <h1>{t(title)}</h1>
        {!tracking && (
          <button className="fp-secondary" onClick={() => configure()}>
            <SlidersHorizontal size={16} />
            {t("Tracking")}
          </button>
        )}
      </div>
      {error && <p role="alert">{t("Storage unavailable or full.")}</p>}
      {tracking ? (
        <Simulator {...{ config, update, t, initial: settings }} />
      ) : (
        <div className="fp-grid">
          <section className="fp-map" aria-label={t("Route map")}>
            <TrackMap
              key={String(city)}
              {...{ city, track, t, progress, seek, playing }}
              pins={config.pins}
            />
            <div className="fp-tabs">
              <button aria-pressed={!city} onClick={() => showCity(false)}>
                <Plane size={16} />
                {t("Journey")}
              </button>
              <button aria-pressed={city} onClick={() => showCity(true)}>
                <Steps size={16} />
                {t("Tokyo")}
              </button>
            </div>
            <div className="fp-demo">
              <LocateOff size={14} />
              {t("Demo")}
            </div>
            <div className="fp-play">
              <button
                className="fp-run"
                aria-label={t(playing ? "Pause replay" : "Play route")}
                onClick={() => {
                  if (progress >= 1) setProgress(0);
                  play(!playing);
                }}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <div>
                <div className="fp-readout">
                  <b>{t(stop.name)}</b>
                  <span>
                    {(progress * track.km).toLocaleString("en-US", {
                      maximumFractionDigits: city ? 1 : 0,
                    })}{" "}
                    km
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1000"
                  step="1"
                  value={Math.round(progress * 1000)}
                  aria-label={t("Route progress")}
                  onChange={(e) => seek(e.target.value / 1000)}
                />
              </div>
              <button
                className="fp-speed"
                aria-label={t("Replay speed") + " " + speed + "×"}
                onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)}
              >
                {speed}×
              </button>
            </div>
          </section>
          <section className="fp-itinerary">
            <div className="fp-date">
              <Route size={16} />
              {city ? "05 JUN 2026 · JST" : "04 – 05 JUN 2026"}
            </div>
            <h2>
              {city
                ? t("Tokyo in a day")
                : t("Kuala Lumpur") + " → " + t("Tokyo")}
            </h2>
            <div className="fp-metrics">
              <div>
                <strong>
                  {track.km.toLocaleString("en-US", {
                    maximumFractionDigits: city ? 1 : 0,
                  })}{" "}
                  <small>km</small>
                </strong>
                {t(city ? "City route" : "Estimated")}
              </div>
              <div>
                <strong>
                  {city ? track.stops.length : track.stops.length - 1}
                </strong>
                {t(city ? "Stops" : "Flights")}
              </div>
              <div>
                <strong>{city ? "9h 20m" : 1}</strong>
                {t(city ? "Time span" : "City visited")}
              </div>
            </div>
            <div className={"fp-legend" + (city ? " fp-solid" : "")}>
              {t(city ? "Sample ground track" : "Estimated airport links")}
            </div>
            <div className="fp-list">
              {track.stops.map((s) => (
                <button
                  key={s.name}
                  aria-pressed={s === stop}
                  onClick={() => {
                    seek(s.at);
                    top();
                  }}
                >
                  <span className="fp-node" />
                  <span>
                    {t(s.name)}
                    <small>{t(s.detail)}</small>
                  </span>
                  <b>{s.time}</b>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
            {city ? (
              <button
                className="fp-primary"
                onClick={() => configure(stop.name)}
              >
                <Pin size={16} />
                {t("Smart places")} · {t(stop.name)}
              </button>
            ) : (
              <button className="fp-primary" onClick={() => showCity(true)}>
                <Steps size={17} />
                {t("Explore Tokyo")}
                <ArrowRight size={17} />
              </button>
            )}
            <button
              className="fp-journal"
              onClick={() => navigate("Journal", "Globe")}
            >
              {t("My travel globe")}
              <ArrowRight size={14} />
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
