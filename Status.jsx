import React, { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Plane,
  Bell,
  BellOff,
  ChevronRight,
  Search,
  Play,
  Pause,
  RotateCcw,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";
import {
  leg,
  clock,
  lookup,
  timeline,
  types,
  applyEvent,
  flights,
  parseBoard,
  emptyBoard,
  scenarios,
  airports,
} from "./flight-status.js";
import "./status.css";

const key = "fly.status.demo.v1";
function readBoard() {
  try {
    return parseBoard(localStorage.getItem(key));
  } catch {
    return emptyBoard();
  }
}
export function useBoard() {
  const [board, set] = useState(readBoard);
  const [error, warn] = useState("");
  const [focus, choose] = useState(null);
  const [desktop, permit] = useState(false);
  useEffect(() => {
    function sync(e) {
      if (e.key === key || e.key === null) set(readBoard());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function save(next) {
    try {
      if (JSON.stringify(readBoard()) !== JSON.stringify(board)) {
        set(readBoard());
        warn("Another tab changed your flights. Try again.");
        return false;
      }
      localStorage.setItem(key, JSON.stringify(next));
      set(parseBoard(JSON.stringify(next)));
      warn("");
      return true;
    } catch {
      warn("Storage unavailable or full.");
      return false;
    }
  }
  function read() {
    if (board.messages.some((m) => !m.read))
      save({
        ...board,
        messages: board.messages.map((m) => ({ ...m, read: true })),
      });
  }
  return { board, save, read, error, warn, focus, choose, desktop, permit };
}
const dateToday = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kuala_Lumpur" });
const names = [
  "Delayed flight",
  "Delay recovered",
  "Cancellation",
  "Diversion",
];
function describe(m, t) {
  const f = leg(m.id);
  const e = timeline(f, m.scenario)[m.seq];
  return (
    t(e.type) +
    (e.type === "Delay"
      ? " +" + e.delay + " min"
      : e.type === "Gate change"
        ? " · " + e.gate
        : "")
  );
}
export function Inbox({ model, t, navigate, notesOn }) {
  const { board, choose, save } = model;
  return (
    <div className="fs-inbox">
      <p>{t("Demo · This device only")}</p>
      {!notesOn && <p>{t("Notifications are off.")}</p>}
      {board.messages.length === 0 ? (
        <p>{t("Follow a flight to see changes here.")}</p>
      ) : (
        <>
          {board.messages.map((m) => {
            const f = leg(m.id);
            return (
              <button
                key={m.id + m.seq}
                className="row"
                onClick={() => {
                  choose(m.id);
                  navigate("Status");
                }}
              >
                <Bell size={18} />
                <span>
                  {f.number} · {describe(m, t)}
                  <small>
                    {f.date} · {f.from} → {f.to}
                  </small>
                </span>
                <ChevronRight size={17} />
              </button>
            );
          })}
          <button
            className="row"
            onClick={() => save({ ...board, messages: [] })}
          >
            <Trash2 size={16} />
            {t("Clear notifications")}
          </button>
        </>
      )}
      <button className="cta" onClick={() => navigate("Status")}>
        {t("Flight status")}
        <ArrowRight size={17} />
      </button>
      {model.error && <p role="alert">{t(model.error)}</p>}
    </div>
  );
}

async function findFlights(input, signal) {
  const matches = lookup(input);
  if (import.meta.env.VITE_STATUS_API !== "1") return matches;
  const response = await fetch("/api/v1/status", {
    method: "POST",
    body: JSON.stringify(input),
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal,
  });
  if (!response.ok) throw Error();
  const data = await response.json();
  if (
    data.source !== "demo" ||
    !Array.isArray(data.matches) ||
    data.matches.length !== matches.length ||
    data.matches.some((m, i) => m.id !== matches[i].id)
  )
    throw Error();
  return matches;
}

function Airport({ f, event, depart, t }) {
  const port = depart ? f.from : f.to;
  const field = depart ? "departure" : "arrival";
  const schedule = clock(timeline(f, "delay")[0][field], port, f.date);
  const current = clock(event[field], port, f.date);
  const stopped =
    event.type === "Cancelled" || (!depart && event.type === "Diverted");
  const actual =
    event.type === "Landed" ||
    (depart && ["Departed", "Diverted"].includes(event.type));
  return (
    <div className="fs-port">
      <strong>{port}</strong>
      <small>{t(airports[port][0])}</small>
      <div className="fs-time">
        {stopped ? "—" : current.time}
        <sup>{!stopped && current.day}</sup> <small>{current.zone}</small>
      </div>
      <small>
        {stopped || event.delay > 0 ? (
          <s>
            {schedule.time}
            {schedule.day}
          </s>
        ) : null}{" "}
        {t(
          stopped
            ? event.type
            : actual
              ? "Actual"
              : event.delay
                ? "Estimated"
                : "Scheduled",
        )}
      </small>
    </div>
  );
}

export default function Status({ model, t, navigate, notesOn, alerts, flash }) {
  const { board, save, choose, focus, desktop, permit, warn, error } = model;
  const [initial] = useState(
    () =>
      leg(focus) ||
      leg(board.watch[0]?.id) ||
      lookup({ code: "MH88", date: dateToday() })[0],
  );
  const [id, select] = useState(initial.id);
  const [code, setCode] = useState(initial.number),
    [date, setDate] = useState(initial.date),
    [origin, setOrigin] = useState("");
  const [searchError, setError] = useState(""),
    [busy, wait] = useState(false),
    [auto, play] = useState(false);
  const [scenario, pick] = useState("delay");
  const pending = useRef();
  const f = leg(id);
  const watch = board.watch.find((w) => w.id === id);
  const mismatch =
    busy ||
    !!searchError ||
    code.trim().toUpperCase() !== f.number ||
    date !== f.date ||
    (origin && origin !== f.from);
  const seq = watch?.seq ?? 0;
  const mode = watch?.scenario ?? scenario;
  const history = timeline(f, mode),
    event = history[seq],
    ended = seq === history.length - 1;
  const updated = clock(event.at, f.from, f.date);
  function cancel() {
    pending.current?.abort();
    pending.current = null;
    wait(false);
    play(false);
  }
  function open(next) {
    cancel();
    select(next.id);
    choose(next.id);
    setCode(next.number);
    setDate(next.date);
    setOrigin("");
    pick("delay");
    setError("");
  }
  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = null;
    },
    [],
  );
  useEffect(() => {
    if (focus && focus !== id && leg(focus)) open(leg(focus));
  }, [focus]);
  async function search(e, sample) {
    e?.preventDefault();
    cancel();
    setError("");
    const controller = new AbortController();
    pending.current = controller;
    wait(true);
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const matches = await findFlights(
        { code: sample || code.trim(), date, origin: sample ? "" : origin },
        controller.signal,
      );
      if (pending.current !== controller) return;
      if (!matches.length) {
        setError("No sample flight found. Try a route below.");
        return;
      }
      if (matches.length > 1) {
        setCode(sample || code);
        setOrigin("");
        setError("Multiple segments. Select the departure airport.");
        return;
      }
      open(matches[0]);
    } catch (err) {
      if (pending.current === controller)
        setError(
          err instanceof RangeError
            ? "Check flight number and date."
            : "Search unavailable. Try again.",
        );
    } finally {
      clearTimeout(timer);
      if (pending.current === controller) {
        pending.current = null;
        wait(false);
      }
    }
  }
  function follow() {
    if (board.watch.length >= 20)
      return warn("Limit reached. Remove a flight first.");
    if (
      save({
        ...board,
        watch: [{ id, seq: 0, scenario }, ...board.watch],
        units: board.units + 2,
      })
    ) {
      choose(id);
      flash(t("Following flight"));
    }
  }
  function remove() {
    play(false);
    if (
      save({
        ...board,
        watch: board.watch.filter((w) => w.id !== id),
        messages: board.messages.filter((m) => m.id !== id),
      })
    ) {
      flash(t("Flight removed"));
      choose(null);
    }
  }
  function restart() {
    play(false);
    save({
      ...board,
      watch: board.watch.map((w) => (w.id === id ? { ...w, seq: 0 } : w)),
      messages: board.messages.filter((m) => m.id !== id),
    });
  }
  function advance() {
    const next = applyEvent(board, id, seq + 1, notesOn);
    if (next === board || !save(next)) {
      play(false);
      return;
    }
    if (next.messages !== board.messages) {
      flash(
        f.number + " · " + describe(next.messages[0], t) + " · " + t("Demo"),
      );
      if (desktop)
        notifyDevice().catch(() => {
          permit(false);
          warn("Device alerts unavailable. In-app alerts still work.");
        });
    }
  }
  useEffect(() => {
    if (!watch || ended) play(false);
    if (!auto || ended || !watch) return;
    const timer = setTimeout(advance, 8000);
    return () => clearTimeout(timer);
  }, [auto, board, id, notesOn, desktop]);
  async function notifyDevice() {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || Notification.permission !== "granted") throw Error();
    await reg.showNotification("Flyscape · " + t("Demo"), {
      body: t("Flight update available"),
      tag: "flyscape-demo",
      data: { screen: "Status" },
    });
  }
  async function request() {
    if (desktop) {
      permit(false);
      return;
    }
    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        (await Notification.requestPermission()) !== "granted" ||
        !(await navigator.serviceWorker.getRegistration())
      )
        throw Error();
      permit(true);
      warn("");
    } catch {
      warn("Device alerts unavailable. In-app alerts still work.");
    }
  }
  return (
    <section className="fs-status">
      <div className="line heading">
        <h1>{t("Flight status")}</h1>
        <button className="link" onClick={() => navigate("Home")}>
          <ArrowLeft size={16} />
          {t("Home")}
        </button>
      </div>
      <form onChange={cancel} className="fs-search" onSubmit={(e) => search(e)}>
        <label>
          {t("Flight number")}
          <input
            required
            value={code}
            autoComplete="off"
            maxLength={7}
            onChange={(e) => setCode(e.target.value)}
            placeholder="MH88"
          />
        </label>
        <label>
          {t("Departure date")}
          <input
            required
            type="date"
            value={date}
            min="2000-01-01"
            max="2099-12-31"
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          {t("Departure airport")}
          <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
            <option value="">{t("Any airport")}</option>
            {Object.keys(airports).map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <button className="primary" disabled={busy}>
          <Search size={17} />
          {t("Find flight")}
        </button>
      </form>
      <button className="link" onClick={() => navigate("Archive")}>
        {t("Flight archive")} · adsb.lol
      </button>
      <div className="fs-samples">
        <small>{t("Sample flights")}</small>
        {flights
          .filter(
            (f, i) => flights.findIndex((a) => f.number === a.number) === i,
          )
          .map((a) => (
            <button key={a.number} onClick={() => search(null, a.number)}>
              {a.number}
            </button>
          ))}
      </div>
      {(error || searchError) && <p role="alert">{t(searchError || error)}</p>}
      <div className="fs-grid">
        <div>
          <article className="fs-board">
            <div className="fs-top">
              <div>
                <strong>{f.number}</strong>
                <span>
                  {f.carrier} · {f.aircraft}
                </span>
              </div>
              <b
                className={
                  "fs-badge " +
                  (event.type === "Cancelled"
                    ? "bad"
                    : event.delay && event.type !== "Landed"
                      ? "late"
                      : "")
                }
              >
                {t(event.type === "Gate change" ? "Delay" : event.type)}
                {event.delay && ["Delay", "Gate change"].includes(event.type)
                  ? " +" + event.delay + " min"
                  : ""}
              </b>
            </div>
            <div className="fs-route">
              <Airport {...{ f, event, t }} depart />
              <div className="fs-path">
                <small>
                  {Math.floor(f.minutes / 60)}h {f.minutes % 60}m
                </small>
                <div>
                  <i />
                  <Plane size={24} fill="currentColor" />
                  <i />
                </div>
                <small>{f.date}</small>
              </div>
              <Airport {...{ f, event, t }} />
            </div>
            <div className="fs-base">
              <span>
                {t("Terminal")} <strong>{f.terminal}</strong>
              </span>
              <span>
                {t("Gate")}{" "}
                <strong>{event.type === "Cancelled" ? "—" : event.gate}</strong>
              </span>
              <span>
                {t("Demo")} · {updated.time} {updated.zone}
              </span>
            </div>
          </article>
          <div className="fs-actions">
            {!watch ? (
              <>
                <label>
                  {t("Scenario")}
                  <select
                    value={scenario}
                    onChange={(e) => pick(e.target.value)}
                  >
                    {scenarios.map((s, i) => (
                      <option value={s} key={s}>
                        {t(names[i])}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="primary"
                  disabled={!!mismatch}
                  onClick={follow}
                >
                  <Bell size={17} />
                  {t("Follow flight")}
                </button>
              </>
            ) : (
              <>
                {ended ? (
                  <button className="primary" onClick={restart}>
                    <RotateCcw size={17} />
                    {t("Restart demo")}
                  </button>
                ) : (
                  <>
                    <button className="primary" onClick={advance}>
                      {t("Next update")} <ArrowRight size={16} />
                    </button>
                    <button
                      className="link"
                      aria-pressed={auto}
                      onClick={() => play(!auto)}
                    >
                      {auto ? <Pause size={16} /> : <Play size={16} />}
                      {t(auto ? "Pause demo" : "Auto · 8s")}
                    </button>
                  </>
                )}
                <button className="link" onClick={remove}>
                  <BellOff size={16} />
                  {t("Unfollow")}
                </button>
              </>
            )}
          </div>
          <p className="fine">
            {t(
              "Simulated times and alerts. Auto updates run on this page only.",
            )}
          </p>
          <div className="sheet fs-events">
            <h2>{t("Flight timeline")}</h2>
            {history
              .slice(0, seq + 1)
              .reverse()
              .map((e) => {
                const at = clock(e.at, f.from, f.date);
                return (
                  <div key={e.seq}>
                    <i />
                    <strong>
                      {e.seq
                        ? describe({ id, scenario: mode, seq: e.seq }, t)
                        : t("On time")}
                    </strong>
                    <small>
                      {at.time}
                      {at.day} {at.zone}
                    </small>
                  </div>
                );
              })}
          </div>
        </div>
        <div>
          <div className="sheet fs-follow">
            <h2>
              {t("My flights")} <small>{board.watch.length} / 20</small>
            </h2>
            {!board.watch.length && (
              <p className="fine">
                {t("Follow a flight to see changes here.")}
              </p>
            )}
            {board.watch.map((w) => {
              const a = leg(w.id);
              return (
                <button
                  className="row"
                  key={w.id}
                  aria-pressed={w.id === id}
                  onClick={() => open(a)}
                >
                  <Plane size={18} />
                  <span>
                    {a.number} · {a.from} → {a.to}
                    <small>
                      {a.date} · {describe(w, t)}
                    </small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              );
            })}
          </div>
          <div className="sheet fs-settings">
            <h2>
              <SlidersHorizontal size={17} /> {t("Notifications")}
            </h2>
            <label>
              {t("In-app alerts")}
              <input
                type="checkbox"
                checked={notesOn}
                onChange={(e) => {
                  if (!alerts(e.target.checked))
                    warn("Storage unavailable or full.");
                  if (!e.target.checked) permit(false);
                }}
              />
            </label>
            <details>
              <summary>{t("Alert types")}</summary>
              {types.map((type) => (
                <label key={type}>
                  {t(type)}
                  <input
                    type="checkbox"
                    disabled={!notesOn}
                    checked={!board.muted.includes(type)}
                    onChange={(e) =>
                      save({
                        ...board,
                        muted: e.target.checked
                          ? board.muted.filter((v) => v !== type)
                          : [...board.muted, type],
                      })
                    }
                  />
                </label>
              ))}
            </details>
            <button className="link" disabled={!notesOn} onClick={request}>
              {t(desktop ? "Disable device alerts" : "Enable device alerts")}
            </button>
            <p className="fine">
              {t("This session only. On iPhone, add to Home Screen first.")}
            </p>
            <div className="fs-meter">
              <small>{t("Simulated units this month")}</small>
              <b>{board.units.toLocaleString()} · $0</b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
