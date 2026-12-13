import { JournalLock, JournalSecurity, useJournal } from "./JournalSecurity.jsx";
import FlightArchive from "./FlightArchive.jsx";
import Status, { Inbox, useBoard } from "./Status.jsx";
import Atlas from "./Atlas.jsx";
import Footprints from "./Footprints.jsx";
import PlayHub from "./Play";
import { usePeer } from "./Room";
import { Gamepad2 } from "lucide-react";
import "./play.css";
import Vault from "./Vault";
import React, { useState as use, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Plane,
  Globe2,
  BookOpen,
  Sparkles,
  Bell,
  ChevronDown,
  ChevronRight,
  Maximize,
  Minimize,
  Camera,
  Orbit,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  RotateCcw,
  MountainSnow,
  Pause,
  Play,
  Armchair,
  Navigation,
  SquarePen,
  Clock3,
  Route,
  Gauge,
  Compass,
  ArrowUpFromLine,
  House,
  User,
  X,
  MapPin,
  SlidersHorizontal,
  Eye,
  Scan,
  Check,
} from "lucide-react";
import { createTerrain, loadRelief, flightAt } from "./terrain";
import FlightDeck from "./FlightDeck";
import { Scene, Globe } from "./Scene";
import {
  Home,
  Journal,
  Planner,
  Explore,
  Entry,
  Profile,
  store,
} from "./Panels";
import "@fontsource-variable/manrope";
import "./style.css";
import "./pages.css";
import { translate } from "./languages";
const views = [
  [Plane, "Aircraft"],
  [Scan, "Window"],
  [Gauge, "Cockpit"],
  [Globe2, "Globe"],
];
const nav = [
  [House, "Home"],
  [Compass, "Explore"],
  [Plane, "Fly"],
  [BookOpen, "Journal"],
  [User, "Profile"],
];
function route() {
  return (
    [...nav.map((n) => n[1]), "AI Planner", "Play", "Footprints", "Atlas", "Status", "Archive"].find(
      (n) => location.hash === "#" + n.split(" ")[0],
    ) || "Home"
  );
}
const duration = 23700;
const query = new URLSearchParams(location.search);
const terrainLink = query.get("terrain") !== "0";
const angles = ["Flyby", "Chase", "Aerial"];
const time = (n) =>
  (n >= 3600 ? Math.floor(n / 3600) + "h " : "") +
  String(Math.floor(n / 60) % 60).padStart(2, "0") +
  "m";
function Btn({ icon: I, label, run, children, cls = "", pressed }) {
  return (
    <button
      aria-pressed={pressed}
      title={label}
      aria-label={label}
      className={cls}
      onClick={run}
    >
      <I size={19} />
      {children}
    </button>
  );
}
function Stat({ icon: I, name, value, unit }) {
  return (
    <div className="stat">
      <I />
      <div>
        <small>{name}</small>
        <strong>
          {value} <em>{unit}</em>
        </strong>
      </div>
    </div>
  );
}
function sound() {
  const ctx = new AudioContext(),
    buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate),
    arr = buf.getChannelData(0);
  for (let i = 0; i < arr.length; i++) arr[i] = Math.random() * 0.32 - 0.16;
  const src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter();
  src.buffer = buf;
  src.loop = true;
  filter.frequency.value = 390;
  src.connect(filter).connect(ctx.destination);
  src.start();
  return ctx;
}
function App() {
  const peer = usePeer();
  const model = useBoard();
  const journal = useJournal();
  const { entries, save } = journal;
  const [page, setPage] = use(route),
    [name, rename] = store("name", "JD"),
    [light, theme] = store("light", false),
    [lang, language] = store("lang", "en"),
    [reduce, motion] = store(
      "reduce",
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [plan, setPlan] = store("plan", null),
    [edit, setEdit] = use(null),
    [prefill, setPrefill] = use(null),
    [filter, setFilter] = use("Personal"),
    [tab, setTab] = use("Timeline");
  const t = (k) => translate(lang, k),
    dirty = useRef(false),
    flying = page === "Fly";
  const initials = (name.trim() || "JD").slice(0, 2).toUpperCase();
  const [cam, camera] = use("Aircraft"),
    [seat, sit] = use("23A"),
    [angle, setAngle] = use(angles.includes(query.get("angle")) ? query.get("angle") : "Flyby"),
    [elapsed, seek] = use(terrainLink ? Math.round(duration * 0.967) : 20940),
    [requested, enableTerrain] = use(terrainLink),
    [terrain, setTerrain] = use(null),
    [paused, pause] = use(false),
    [rate, speed] = use(1),
    [panel, show] = use(""),
    [zen, focus] = use(false),
    [zoom, scale] = use(1),
    [reset, key] = use(0),
    [audio, soundOn] = use(null),
    [pin, setPin] = store("pin", true),
    [imperial, units] = store("units", false),
    [mini, collapse] = use(innerWidth < 371),
    [memory, setMemory] = use(null),
    [planSeed, seed] = use(""),
    [alert, notify] = use(""),
    [notesOn, alerts] = store("notices", true);
  useEffect(() => { if (!notesOn) model.permit(false); }, [notesOn]);
  useEffect(() => {
    if (!journal.locked) return;
    setMemory(null);
    setEdit(null);
    if (panel === "New entry" || panel === "Journal protection") {
      dirty.current = false;
      show("");
    }
  }, [journal.locked]);
  const p = elapsed / duration,
    left = duration - elapsed,
    end = left === 0;
  const dialog = useRef(null),
    msg = useRef(null);
  function flash(t) {
    notify(t);
    clearTimeout(msg.current);
    msg.current = setTimeout(() => notify(""), 3300);
  }
  function unavailable() {
    enableTerrain(false);
    flash(t("3D terrain unavailable. Showing demo scenery."));
  }
  useEffect(() => {
    if (!requested || !flying) return;
    const controller = new AbortController();
    let engine;
    function fail() {
      if (!controller.signal.aborted) unavailable();
    }
    loadRelief(controller.signal).then((surface) => {
      if (controller.signal.aborted) return;
      engine = createTerrain(surface, fail);
      setTerrain(engine);
    }).catch(fail);
    return () => {
      controller.abort();
      setTerrain(null);
      engine?.dispose();
    };
  }, [requested, flying]);
  function leave() {
    if (
      dirty.current &&
      !window.confirm(t("Discard unsaved changes? Cancel to keep editing."))
    )
      return false;
    dirty.current = false;
    return true;
  }
  function close() {
    if (panel === "New entry" && !leave()) return;
    show("");
  }
  function navigate(n, view) {
    if (n === page && page === "AI Planner" && !panel) return;
    if (!leave()) return;
    show("");
    focus(false);
    if (n === "Journal") {
      setTab(view === "Globe" ? "Globe" : "Timeline");
      setFilter(view === "Upcoming" ? "Upcoming" : "Personal");
    }
    if (n !== page) history.pushState(null, "", "#" + n.split(" ")[0]);
    setPage(n);
  }
  useEffect(() => {
    const before = (e) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const back = () => {
      if (!leave()) {
        history.pushState(null, "", "#" + page.split(" ")[0]);
        return;
      }
      show("");
      focus(false);
      setPage(route());
    };
    window.addEventListener("beforeunload", before);
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("beforeunload", before);
      window.removeEventListener("popstate", back);
    };
  }, [page, lang]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    if (!flying && audio) {
      audio.close();
      soundOn(null);
    }
  }, [page]);
  function done(k) {
    navigate("Journal");
    setFilter(k);
    setTab("Timeline");
    flash(t("Entry saved"));
  }

  function change(c) {
    navigate("Fly");
    camera(c);
    scale(1);
    key((k) => k + 1);
    close();
  }
  function replay(t, c = "Aircraft", s = seat, relief = requested, shot = angle) {
    setAngle(angles.includes(shot) ? shot : "Chase");
    enableTerrain(relief === true);
    seek(Number.isFinite(t) ? Math.max(0, Math.min(duration, t)) : 0);
    sit(typeof s === "string" && /^(7|12|19|23|28|34|41|48)[AK]$/.test(s) ? s : "23A");
    change(views.some(([, name]) => name === c) ? c : "Aircraft");
    pause(false);
  }
  function openPlanner(text) {
    seed(text);
    navigate("AI Planner");
  }
  function entry(snapshot = null, text = "", original = null, observed = null) {
    setPrefill(observed);
    setEdit(original);
    setMemory(
      original
        ? original.memory
        : snapshot || text || flying
          ? { snapshot, text, elapsed, seat, cam, angle, terrain: !!terrain }
          : null,
    );
    show("New entry");
  }
  function capture() {
    const canvas = document.createElement("canvas"),
      loc = document.querySelector(".stage"),
      w = loc.clientWidth,
      h = loc.clientHeight;
    canvas.width = 960;
    canvas.height = Math.round((h / w) * 960);
    const cx = canvas.getContext("2d");
    cx.scale(960 / w, 960 / w);
    if (requested && !terrain) return flash(t("Loading terrain"));
    if (terrain && (cam === "Aircraft" || cam === "Window")) {
      cx.drawImage(terrain.canvas, 0, 0, w, h);
    } else if (cam !== "Globe" && cam !== "Cockpit") {
      const img = document.querySelector(".sky"),
        s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      if (!img.naturalWidth) return flash("Scenery is still loading");
      const style = getComputedStyle(img);
      const [px, py] = style.objectPosition
        .split(" ")
        .map((n) => parseFloat(n) / 100);
      const matrix = new DOMMatrix(
        style.transform === "none" ? undefined : style.transform,
      );
      cx.save();
      cx.translate(w / 2, h / 2);
      cx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
      cx.translate(-w / 2, -h / 2);
      cx.drawImage(
        img,
        (w - img.naturalWidth * s) * px,
        (h - img.naturalHeight * s) * py,
        img.naturalWidth * s,
        img.naturalHeight * s,
      );
      cx.restore();
    }
    const a =
      document.querySelector(".fallback") ||
      document.querySelector(".stage canvas.scene, .stage canvas.globe");
    if (cam === "Cockpit" && !a.dataset.ready)
      return flash("Scenery is still loading");
    if (a.tagName === "IMG") {
      if (!a.naturalWidth) return flash("Scenery is still loading");
      cx.save();
      if (a.classList.contains("starboard")) {
        cx.translate(w, 0);
        cx.scale(-1, 1);
      }
      const scale = Math.min(w / a.naturalWidth, h / a.naturalHeight);
      cx.drawImage(
        a,
        (w - a.naturalWidth * scale) / 2,
        (h - a.naturalHeight * scale) / 2,
        a.naturalWidth * scale,
        a.naturalHeight * scale,
      );
      cx.restore();
    } else cx.drawImage(a, 0, 0, w, h);
    if (cam === "Window") {
      cx.fillStyle = "#081326";
      cx.beginPath();
      cx.rect(0, 0, w, h);
      cx.roundRect(w * 0.13, h * 0.04, w * 0.74, h * 0.92, 120);
      cx.fill("evenodd");
    }
    entry(canvas.toDataURL("image/jpeg", 0.74));
  }
  useEffect(() => {
    if ((!flying && page !== "Play") || paused || end) return;
    const id = setInterval(
      () => seek((t) => Math.min(duration, t + rate)),
      1000,
    );
    return () => clearInterval(id);
  }, [page, paused, rate, end]);
  useEffect(() => {
    if (panel) {
      dialog.current.showModal();
      dialog.current.scrollTop = 0;
    } else dialog.current.close();
  }, [panel]);
  useEffect(() => {
    function esc(e) {
      if (e.key === "Escape" && !panel) {
        focus(false);
        if (dirty.current && leave()) navigate("Home");
      }
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [panel, lang]);
  useEffect(() => {
    if (end && notesOn) {
      flash("MH88 has arrived at Tokyo Narita · Demo");
    }
  }, [end]);
  const altitude = Math.round(35000 * Math.min(1, p * 10, (1 - p) * 10)),
    v = Math.round(altitude ? 842 + 5 * Math.sin(elapsed / 47) : 0);
  const flight = React.useMemo(() => flightAt(p, altitude), [p, altitude]);
  const heading = String(
    Math.round((flight.course * 180 / Math.PI + 360) % 360),
  ).padStart(3, "0");
  const compact = mini ? " compact" : "";
  const common = {
    t,
    lang,
    entries,
    show: (n) => (n === "AI Planner" ? openPlanner("") : show(n)),
    navigate,
    openPlanner,
    replay,
    change,
  };
  return (
    <div
      className={
        "app" +
        (zen ? " zen" : "") +
        (light ? " light" : "") +
        (flying ? " flying" : "") +
        (reduce ? " reduced" : "")
      }
    >
      <header>
        <button className="brand" onClick={() => navigate("Home")}>
          <img src={import.meta.env.BASE_URL + "mark.svg"} alt="" />
          Flyscape
        </button>
        <nav>
          {nav.map(([I, n]) => (
            <button
              key={n}
              aria-current={n === page ? "page" : undefined}
              className={n === page || (n === "Explore" && page === "Atlas") || (n === "Journal" && ["Footprints", "Archive"].includes(page)) ? "on" : ""}
              onClick={() => navigate(n)}
            >
              <I size={18} />
              {t(n)}
            </button>
          ))}
        </nav>
        <div className="user">
          <button
            className={"playIcon" + (peer.state ? " paired" : "")}
            title="Flyscape Play"
            aria-label="Flyscape Play"
            onClick={() => navigate("Play")}
          >
            <Gamepad2 size={23} />
          </button>
          <button
            className="ai"
            aria-label={t("AI Planner")}
            onClick={() => openPlanner("")}
          >
            <Sparkles size={18} />
            <span>{t("AI Planner")}</span>
          </button>
          <Btn
            cls={"bell" + (model.board.messages.some(m => !m.read) && notesOn ? " dot" : "")}
            icon={Bell}
            label={t("Notifications")}
            run={() => {
              show("Notifications");
              model.read();
            }}
          />
          <button
            className="profile"
            aria-label={initials + " · " + t("Profile")}
            onClick={() => navigate("Profile")}
          >
            <b>{initials}</b>
            <ChevronDown size={15} />
          </button>
        </div>
      </header>
      {!flying ? (
        <main key={page} className="page">
          <div className="workspace">
            {page === "Play" && (
              <PlayHub {...{ t, peer, elapsed, replay, cam, navigate }} />
            )}
            {page === "Home" && (
              <Home
                {...common}
                name={name || "JD"}
                elapsed={elapsed}
                plan={plan}
              />
            )}
            {page === "Footprints" && <Footprints {...{ t, navigate }} />}
            {page === "Journal" && journal.locked && <JournalLock {...{ journal, t }} />}
            {page === "Journal" && !journal.locked && (
              <Journal
                {...common}
                {...{ save, entry, tab, setTab, filter, setFilter }}
                protectedJournal={!!journal.key}
              />
            )}
            {page === "Profile" && (
              <Profile
                {...common}
                {...{
                  name,
                  rename,
                  language,
                  light,
                  theme,
                  reduce,
                  motion,
                  pin,
                  setPin,
                  imperial,
                  units,
                  notesOn,
                  alerts,
                }}
              />
            )}
            {page === "Archive" && <FlightArchive {...{ t, navigate, entry }} />}
            {page === "Status" && (
              <Status {...{ model, t, navigate, notesOn, alerts, flash }} />
            )}
            {page === "Atlas" && <Atlas {...{ t, navigate }} />}
            {page === "Explore" && <Explore {...common} />}
            {page === "AI Planner" && (
              <Planner
                {...common}
                {...{ initial: planSeed, plan, save: setPlan, dirty, leave }}
              />
            )}
          </div>
        </main>
      ) : (
        <>
          <main className="stage">
            {cam === "Globe" ? (
              <Globe p={p} zoom={zoom} reset={reset} terrain={terrain} />
            ) : cam === "Cockpit" ? (
              <FlightDeck feet={altitude} {...{ heading, zoom, reset, terrain, flight }} />
            ) : (
              <Scene
                {...{ cam, seat, zoom, reset, terrain, flight, angle }}
                onUnavailable={unavailable}
                paused={paused || end || !!panel || reduce}
              />
            )}
            {!zen && (
              <>
                <section className={"card glass" + compact}>
                  <div className="line">
                    <button
                      className="identity"
                      onClick={() => show("Flight details")}
                    >
                      <svg viewBox="0 0 50 50">
                        <rect width="50" height="50" rx="14" fill="white" />
                        <g transform="translate(5 25) rotate(-13)">
                          <path
                            fill="#ec1744"
                            d="M0 0Q18-4 29-14L42-3 15 1 25-9Z"
                          />
                          <path
                            fill="#144381"
                            d="M0 0Q18 4 29 14L42 3 15-1 25 9Z"
                          />
                        </g>
                      </svg>
                      <span>
                        <strong>
                          MH88 <ChevronRight size={15} />
                        </strong>
                        <small>Malaysia Airlines</small>
                      </span>
                    </button>
                    <button
                      className="status"
                      onClick={() => show("Flight details")}
                    >
                      <i />
                      {t(
                        end
                          ? "Arrived"
                          : paused
                            ? "Paused"
                            : p < 0.1
                              ? "Climbing"
                              : p > 0.9
                                ? "Descending"
                                : "In flight",
                      )}
                    </button>
                    <Btn
                      icon={ChevronDown}
                      cls="collapse"
                      label={mini ? "Expand flight" : "Collapse flight"}
                      run={() => collapse(!mini)}
                    />
                  </div>
                  <div className="route">
                    <b>KUL</b>
                    <div className="progress">
                      <div style={{ width: p * 100 + "%" }} />
                      <Plane size={20} style={{ left: p * 100 + "%" }} />
                      <input
                        type="range"
                        min="0"
                        max={duration}
                        aria-label={t("Flight progress")}
                        aria-valuetext={time(elapsed) + " / 6h 35m"}
                        value={elapsed}
                        onChange={(e) => seek(+e.target.value)}
                      />
                    </div>
                    <b>NRT</b>
                  </div>
                  <div className="line cities">
                    <span>Kuala Lumpur</span>
                    <span>Tokyo Narita</span>
                  </div>
                  <div className="line times">
                    <b>
                      09:50 <em>MYT</em>
                    </b>
                    <b>
                      17:25 <em>JST</em>
                    </b>
                  </div>
                  <div className="line rem">
                    <span>
                      <Clock3 size={15} /> {time(left)} {t("left")}
                    </span>
                    <span>
                      {Math.floor(p * 100)}% {t("complete")}
                    </span>
                  </div>
                </section>
                <button
                  className="terrain-toggle glass"
                  aria-label={t("3D terrain")}
                  aria-pressed={requested}
                  onClick={() => enableTerrain(!requested)}
                >
                  <MountainSnow size={18} />
                  {t(requested && !terrain ? "Loading terrain" : "3D terrain")}
                  <i />
                </button>
                {pin && !requested && cam === "Aircraft" && (
                  <button
                    className="pin glass"
                    onClick={() => show("Mount Fuji")}
                  >
                    <MountainSnow size={21} />
                    Mount Fuji<span>3,776 m</span>
                  </button>
                )}
                {terrain && cam === "Aircraft" && (
                  <Btn
                    cls="seat glass"
                    icon={Orbit}
                    label={t(angle) + " · " + t("Change angle")}
                    run={() => {
                      setAngle(angles[(angles.indexOf(angle) + 1) % angles.length]);
                      scale(1);
                    }}
                  >
                    {t(angle)} <ChevronRight size={14} />
                  </Btn>
                )}
                {cam === "Window" && (
                  <Btn
                    cls="seat glass"
                    icon={Armchair}
                    label={t("Seat") + " " + seat + " · " + t("Change seat")}
                    run={() => show("Select seat")}
                  >
                    {t("Seat")} {seat} <ChevronDown size={14} />
                  </Btn>
                )}
                <aside>
                  <div className="glass">
                    <Btn
                      icon={Maximize}
                      label={t("Immersive mode")}
                      run={() => focus(true)}
                    />
                    <Btn
                      icon={audio ? Volume2 : VolumeX}
                      label={audio ? "Mute engine" : "Engine sound"}
                      run={() => {
                        if (audio) audio.close();
                        soundOn(audio ? null : sound());
                      }}
                    />
                    <Btn
                      icon={Camera}
                      label={t("Capture a memory")}
                      run={capture}
                    />
                  </div>
                  <div className="glass">
                    <Btn
                      icon={Plus}
                      label={t("Zoom in")}
                      run={() => scale(Math.min(2.6, zoom + 0.2))}
                    />
                    <Btn
                      icon={Minus}
                      label={t("Zoom out")}
                      run={() => scale(Math.max(cam === "Cockpit" ? 1 : 0.75, zoom - 0.2))}
                    />
                    <Btn
                      icon={RotateCcw}
                      label={t("Reset camera")}
                      run={() => change(cam)}
                    />
                  </div>
                </aside>
                <div className="controls">
                  <div className="playback glass">
                    <Btn
                      icon={end ? RotateCcw : paused ? Play : Pause}
                      label={t(end ? "Replay" : paused ? "Play" : "Pause")}
                      run={() => (end ? replay(0, cam) : pause(!paused))}
                    />
                    <button
                      aria-label={rate + "× · " + t("Change playback speed")}
                      onClick={() =>
                        speed({ 1: 5, 5: 20, 20: 60, 60: 1 }[rate])
                      }
                    >
                      {rate}×
                    </button>
                  </div>
                  <div className="views glass">
                    {views.map(([I, n]) => (
                      <Btn
                        key={n}
                        cls={cam === n ? "selected" : ""}
                        icon={I}
                        label={t(n)}
                        pressed={cam === n}
                        run={() => change(n)}
                      >
                        {t(n)}
                      </Btn>
                    ))}
                  </div>
                  <Btn
                    cls="note glass"
                    label={t("Add note")}
                    icon={SquarePen}
                    run={() => entry()}
                  >
                    <span>{t("Add note")}</span>
                  </Btn>
                </div>
              </>
            )}
            {zen && (
              <Btn
                cls="exit glass"
                label={t("Exit immersive mode")}
                icon={Minimize}
                run={() => focus(false)}
              />
            )}
          </main>
          <footer>
            <Stat
              icon={ArrowUpFromLine}
              name={t("Altitude")}
              value={(imperial
                ? Math.round(altitude * 0.3048)
                : altitude
              ).toLocaleString("en-US")}
              unit={imperial ? "m" : "ft"}
            />
            <Stat
              icon={Gauge}
              name={t("Ground speed")}
              value={imperial ? Math.round(v / 1.852) : v}
              unit={imperial ? "kt" : "km/h"}
            />
            <Stat
              icon={Navigation}
              name={t("Heading")}
              value={heading + "°"}
              unit="NE"
            />
            <Stat
              icon={Route}
              name={t("Distance flown")}
              value={Math.round(p * (imperial ? 3393 : 5460)).toLocaleString(
                "en-US",
              )}
              unit={imperial ? "mi" : "km"}
            />
            <button className="type" onClick={() => show("Flight details")}>
              <Stat icon={Plane} name={t("Aircraft")} value="Airbus A350-900" />
            </button>
            <button className="demo" onClick={() => show("Simulation")}>
              <i /> {t("Demo flight")}
            </button>
          </footer>
        </>
      )}
      {alert && !panel && (
        <div role="status" className="flash">
          {alert}
        </div>
      )}
      <dialog
        ref={dialog}
        aria-label={t(panel)}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        {panel && (
          <article key={panel}>
            <div className="line title">
              <h2>{t(panel === "New entry" && edit ? "Edit" : panel)}</h2>
              <Btn icon={X} label={t("Close")} run={close} />
            </div>
            {panel === "Flight details" && (
              <>
                <h3>MH88 · Kuala Lumpur to Tokyo</h3>
                <p>Malaysia Airlines · Airbus A350-900 · 9M-MAB</p>
                <div className="line">
                  <b>KUL · 09:50 MYT</b>
                  <Plane />
                  <b>NRT · 17:25 JST</b>
                </div>
                <label>
                  Flight timeline · {time(elapsed)} of 6h 35m
                  <input
                    type="range"
                    aria-label="Seek flight"
                    min="0"
                    max={duration}
                    value={elapsed}
                    onChange={(e) => seek(+e.target.value)}
                  />
                </label>
                {terrain && (
                  <section className="terrain-stops">
                    <small>{t("Simulated position")} · {flight.lat.toFixed(3)}° N · {flight.lon.toFixed(3)}° E</small>
                    {[[0.03, "Malay Peninsula"], [0.57, "Taiwan east coast"], [0.967, "Mount Fuji"], [0.988, "Tokyo Bay"]].map(([part, label]) => (
                      <button key={label} onClick={() => {
                        seek(Math.round(part * duration));
                        pause(true);
                        setAngle(label === "Mount Fuji" ? "Chase" : label === "Tokyo Bay" ? "Aerial" : "Flyby");
                        change(cam);
                      }}>
                        <MapPin size={15} />{t(label)}
                      </button>
                    ))}
                  </section>
                )}
                <button className="row" onClick={() => show("Select seat")}>
                  <Armchair />
                  Virtual seat {seat}
                  <ChevronRight />
                </button>
                <button className="row" onClick={() => change("Globe")}>
                  <Globe2 />
                  View route
                  <ChevronRight />
                </button>
                <button className="row" onClick={() => entry()}>
                  <SquarePen />
                  Add note
                  <ChevronRight />
                </button>
                <p>
                  Demo flight · Sample timing and scenery. Drag the aircraft to
                  orbit, or drag the route line to seek.
                </p>
              </>
            )}
            {panel === "Simulation" && (
              <>
                <p>
                  Flyscape is running a local demonstration of MH88. Flight
                  data, position, notifications and fares are simulated. 3D terrain
                  combines NOAA ETOPO1 and NASA SRTM elevations with NASA
                  Blue Marble imagery from GIBS. Contains modified Copernicus
                  Sentinel data (2025) around Tokyo and Mount Fuji. Tokyo buildings © Tokyo Metropolitan Government / MLIT PLATEAU (2025), modified. Clouds and sunlight are simulated.
                  Turn off 3D terrain for fixed demo scenery.
                </p>
                <button className="cta" onClick={() => show("Flight details")}>
                  Flight details
                </button>
              </>
            )}
            {panel === "Mount Fuji" && (
              <>
                <img className="photo" src={import.meta.env.BASE_URL + "fuji.png"} />
                <h3>Honshu, Japan · 3,776 m</h3>
                <p>
                  Japan’s highest peak straddles Yamanashi and Shizuoka
                  prefectures. Its nearly symmetrical cone rises above the Fuji
                  Five Lakes.
                </p>
                <button
                  className="cta"
                  onClick={() => entry(null, "Spotted Mount Fuji from MH88.")}
                >
                  Add to journal
                </button>
              </>
            )}
            {panel === "Select seat" && (
              <>
                <p>
                  {terrain ? "A · Left. K · Right. Scenery follows the route." : "A · Left — Mount Fuji. K · Right — Pacific coast."} Choose a row
                  to change your view of the wing. Virtual seats only.
                </p>
                <div className="rows">
                  {[7, 12, 19, 23, 28, 34, 41, 48].map((r) => (
                    <div className="line" key={r}>
                      {["A", "", "K"].map((s) =>
                        s ? (
                          <button
                            className={seat === r + s ? "selected" : ""}
                            key={s}
                            onClick={() => {
                              sit(r + s);
                              change("Window");
                            }}
                          >
                            {r + s}
                          </button>
                        ) : (
                          <span key="mid">
                            {r < 19 ? "Front" : r < 34 ? "Wing" : "Rear"}
                          </span>
                        ),
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
            {panel === "Notifications" && (
              <Inbox {...{ model, t, navigate, notesOn }} />
            )}
            {panel === "Travel vault" && <Vault close={close} t={t} />}
            {panel === "Journal protection" && !journal.locked && (
              <JournalSecurity {...{ journal, close, t }} />
            )}
            {panel === "New entry" && (journal.locked ?
              <JournalLock {...{ journal, t }} /> :
              <Entry {...{ t, memory, edit, prefill, entries, save, done, dirty }} protectedJournal={!!journal.key} />
            )}
          </article>
        )}
      </dialog>
    </div>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register(import.meta.env.BASE_URL + "sw.js")
    .catch(() => console.warn("Offline support unavailable."));
