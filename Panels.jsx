import EntryFlight from "./EntryFlight.jsx";
import { PlayInvite } from "./Play";
import React, { useState } from "react";
export function store(k, init) {
  const [a, b] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("fly." + k)) ?? init;
    } catch {
      return init;
    }
  });
  return [
    a,
    (v) => {
      try {
        localStorage.setItem("fly." + k, JSON.stringify(v));
        b(v);
        return true;
      } catch {
        return false;
      }
    },
  ];
}
export const cities = {
  Tokyo: [
    "NRT",
    1280,
    "6h 35m",
    "Asakusa & Sensō-ji|Shibuya & Harajuku|Lake Kawaguchi & Fuji views|Ueno Park & Yanaka|Tsukiji & Ginza|Meiji Shrine & Yoyogi|Odaiba waterfront",
  ],
  Osaka: [
    "KIX",
    1120,
    "6h 40m",
    "Dotonbori & Namba|Osaka Castle & Umeda|Nara Park|Kuromon Market|Shinsekai & Tennoji|Kyoto day trip|Kaiyukan & waterfront",
  ],
  Bangkok: [
    "BKK",
    420,
    "2h 15m",
    "Wat Arun & the river|Grand Palace & Wat Pho|Chinatown food walk|Jim Thompson House|Ayutthaya day trip|Lumphini Park|Canal tour",
  ],
  Singapore: [
    "SIN",
    250,
    "1h 10m",
    "Marina Bay|Gardens by the Bay|Kampong Glam|Singapore Botanic Gardens|Sentosa|Chinatown|Little India",
  ],
};
import { useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Footprints,
  Plane,
  Compass,
  Globe2,
  Sparkles,
  ChevronRight,
  CalendarDays,
  BookOpen,
  MapPin,
  NotebookPen,
  SquarePen,
  Plus,
  Minus,
  Lock,
  Download,
  Play,
  Trash2,
  Maximize,
  Clock3,
  ChevronLeft,
  Check,
  RotateCcw,
  Map,
  ArrowUp,
  ArrowDown,
  Sun,
  Moon,
  User,
  Images,
} from "lucide-react";
import { Globe } from "./Scene";
import { routes, kind, summarize, today, parseTrip, offers } from "./routes";
const fmt = (n) => n.toLocaleString("en-MY", { maximumFractionDigits: 2 });
const countries = ["Japan", "Japan", "Thailand", "Singapore"];
const cityList = Object.keys(cities);
const imageStyle = (k) => ({
  backgroundPosition: ["0% 0%", "100% 0%", "0% 100%", "100% 100%"][
    cityList.indexOf(k)
  ],
});
const howLong = (t) =>
  Math.floor(t / 3600) + "h " + Math.floor((t % 3600) / 60) + "m";
function CityCards({ list = cityList, t, openPlanner }) {
  return (
    <div className="places">
      {list.map((k) => (
        <button
          className="destination"
          key={k}
          onClick={() => openPlanner(k + " for 4 days")}
        >
          <div className="poster" style={imageStyle(k)} />
          <span className="country">{t(countries[cityList.indexOf(k)])}</span>
          <b>{k}</b>
          <span>
            {t("From")} RM {fmt(cities[k][1])}
          </span>
          <ArrowUpRight />
        </button>
      ))}
    </div>
  );
}
function Title({ title, children }) {
  return (
    <div className="line heading">
      <h1>{title}</h1>
      {children}
    </div>
  );
}
function World({ list, t, small = false }) {
  const [zoom, setZoom] = useState(1),
    [reset, set] = useState(0);
  const all = useMemo(() => routes(list), [list]);
  const paths = useMemo(() => all.filter((x) => x.path), [all]);
  return (
    <div className={"earth" + (small ? " tiny" : "")}>
      <Globe
        key={paths[0]?.from + paths[0]?.to}
        paths={paths}
        zoom={zoom}
        reset={reset}
      />
      {!small && (
        <>
          <div className="mapTools">
            <button
              aria-label={t("Zoom in")}
              onClick={() => setZoom(Math.min(7, zoom + 0.5))}
            >
              <Plus />
            </button>
            <button
              aria-label={t("Zoom out")}
              onClick={() => setZoom(Math.max(1, zoom - 0.5))}
            >
              <Minus />
            </button>
            <button
              aria-label={t("Reset camera")}
              onClick={() => {
                setZoom(1);
                set(reset + 1);
              }}
            >
              <RotateCcw />
            </button>
          </div>
          <small>
            {paths.length} / {all.length} {t("routes mapped")} ·{" "}
            {t("Drag to rotate")}
          </small>
        </>
      )}
    </div>
  );
}
function Stats({ list, t, compact }) {
  const s = summarize(list);
  return (
    <div className="numbers">
      {[
        [s.flights, "Flights"],
        [fmt(s.km), "Distance (km)"],
        [s.airports, "Airports"],
        ...(compact ? [] : [["RM " + fmt(s.cost), "Expenses"]]),
      ].map(([v, k]) => (
        <div key={k}>
          <strong>{v}</strong>
          <small>{t(k)}</small>
        </div>
      ))}
    </div>
  );
}
export function Home({
  t,
  entries,
  name,
  navigate,
  openPlanner,
  elapsed,
  plan,
  show,
  lang,
}) {
  const personal = entries.filter((e) => kind(e) === "Personal");
  const upcoming = entries
    .filter((e) => kind(e) === "Upcoming")
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const date = new Date();
  return (
    <>
      <Title
        title={
          t(
            date.getHours() < 12
              ? "Good morning"
              : date.getHours() < 18
                ? "Good afternoon"
                : "Good evening",
          ) +
          ", " +
          name
        }
      >
        <span className="date">
          <CalendarDays size={17} />
          {date.toLocaleDateString(lang, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </span>
      </Title>
      <div className="homegrid">
        <div className="hero">
          <div className="heroImage" />
          <img className="jet" alt="" src={import.meta.env.BASE_URL + "Aircraft.png"} />
          <span className="badge">
            <i />
            {t("Demo flight")} · MH88
          </span>
          <div className="pair">
            <div>
              KUL<small>Kuala Lumpur</small>
            </div>
            <span>
              <Plane />
            </span>
            <div>
              NRT<small>Tokyo Narita</small>
            </div>
          </div>
          <span className="airline">
            Malaysia Airlines <i /> Airbus A350-900
          </span>
          <button className="cta" onClick={() => navigate("Fly")}>
            <Play size={15} fill="currentColor" />
            {t(elapsed >= 23700 ? "View flight" : "Enter flight")}
            <ArrowRight size={17} />
          </button>
          <button className="heroLandmark" onClick={() => show("Mount Fuji")}>
            <MapPin size={15} />
            {t("Mount Fuji")}, {t("Japan")}
          </button>
        </div>
        <div className="sheet worldcard">
          <div className="line">
            <h2>{t("My travel globe")}</h2>
            <button
              className="circle"
              aria-label={t("Open journal globe")}
              onClick={() => navigate("Journal", "Globe")}
            >
              <ArrowUpRight size={19} />
            </button>
          </div>
          <World small list={personal} t={t} />
          <Stats list={personal} t={t} compact />
        </div>
      </div>
      <button className="fs-launch" onClick={() => navigate("Status")}>
        <Clock3 size={21} /> {t("Flight status")} · {t("Demo")}
        <small>KUL → NRT　 /　 KUL → SIN</small>
        <ChevronRight size={18} />
      </button>
      {(upcoming || plan) && (
        <button
          className="row next"
          onClick={() =>
            upcoming ? navigate("Journal", "Upcoming") : openPlanner("")
          }
        >
          <CalendarDays />
          {upcoming
            ? t("Upcoming") +
              " · " +
              upcoming.from +
              " → " +
              upcoming.to +
              " · " +
              upcoming.date
            : t("Itinerary") + " · " + plan.city + " · " + plan.date}
          <ChevronRight />
        </button>
      )}
      <div className="line groupTitle">
        <h2>{t("Explore destinations")}</h2>
        <button className="link" onClick={() => navigate("Explore")}>
          {t("View all")}
          <ArrowRight size={16} />
        </button>
      </div>
      <CityCards {...{ t, openPlanner }} />
      <small className="caption">
        {t("Sample return fares from Kuala Lumpur per adult.")}
      </small>
      <PlayInvite {...{ navigate, t }} />
      <div className="line groupTitle">
        <h2>{t("Your journal")}</h2>
        <button className="link" onClick={() => navigate("Journal")}>
          {t("Open journal")}
          <ArrowRight size={16} />
        </button>
      </div>
      <button className="row next" onClick={() => navigate("Journal")}>
        <BookOpen />
        {entries.length
          ? entries[0].from + " → " + entries[0].to + " · " + entries[0].date
          : t("Log your first flight or save a virtual memory.")}
        <ChevronRight />
      </button>
    </>
  );
}
export function Explore({ t, navigate, openPlanner, replay, change, show }) {
  const [budget, set] = useState("");
  return (
    <>
      <Title title={t("Explore")}>
        <button className="primary" onClick={() => openPlanner("")}>
          <Sparkles size={18} />
          {t("Plan a trip")}
        </button>
      </Title>
      <button className="fp-entry" onClick={() => navigate("Atlas")}>
        <Globe2 size={22} />
        <span>{t("3D Atlas")}<small>{t("Explore Tokyo in 3D and fly over mountain ranges")}</small></span>
        <ChevronRight size={19} />
      </button>
      <div className="line groupTitle">
        <h2>{t("From Kuala Lumpur")}</h2>
        <select
          aria-label={t("Budget")}
          value={budget}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">{t("All fares")}</option>
          {[400, 600, 1200].map((v) => (
            <option key={v} value={v}>
              ≤ RM {v}
            </option>
          ))}
        </select>
      </div>
      <CityCards
        list={cityList.filter((k) => !budget || cities[k][1] <= budget)}
        {...{ t, openPlanner }}
      />
      <small className="caption">
        {t("Sample return fares from Kuala Lumpur per adult.")}
      </small>
      <PlayInvite {...{ navigate, t }} />
      <h2 className="groupTitle">{t("Flight experiences")}</h2>
      <div className="experience">
        {[
          [Globe2, "View route", () => change("Globe")],
          [Plane, "Fly in seat 23A", () => replay(20800, "Window", "23A")],
          [MapPin, "Mount Fuji", () => show("Mount Fuji")],
          [Play, "Play from departure", () => replay(0)],
        ].map(([I, label, f]) => (
          <button className="sheet" key={label} onClick={f}>
            <I />
            {t(label)}
            <ChevronRight />
          </button>
        ))}
      </div>
    </>
  );
}
export function Entry({ t, memory, edit, prefill, entries, save, done, dirty, protectedJournal }) {
  const [saving, setSaving] = useState(false);
  const openedWith = React.useRef(entries);
  const [error, set] = useState("");
  const [category, setType] = useState(
    edit ? kind(edit) : memory ? "Virtual" : prefill?.date > today() ? "Upcoming" : "Personal",
  );
  const virtual = category === "Virtual";
  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    if (openedWith.current !== entries)
      return set(t("Another tab changed your journal. Reopen this entry."));
    const { observedNumber, ...data } = Object.fromEntries(new FormData(e.target));
    if (data.source === "observed" && observedNumber) data.code = observedNumber;
    for (const k of ["code", "from", "to", "seat"])
      data[k] = (data[k] || "").trim().toUpperCase();
    data.code = data.code.replace(/\s+/g, "");
    if (!data.code || !/^[A-Z]{3}$/.test(data.from) || !/^[A-Z]{3}$/.test(data.to) || data.from === data.to)
      return set(t("Check flight number and airports."));
    if (!virtual && category === "Personal" && data.date > today())
      return set(t("Choose Upcoming for future dates."));
    if (virtual && !memory.snapshot && !data.text.trim() && !data.cost)
      return set(t("Add a note or expense."));
    const item = {
      ...data,
      id: edit?.id || crypto.randomUUID(),
      kind: category,
      memory: virtual ? memory : null,
    };
    setSaving(true);
    if (
      !await save(
        edit
          ? entries.map((x) => (x.id === item.id ? item : x))
          : [item, ...entries],
      )
    ) {
      setSaving(false);
      return set(t("Storage unavailable or full. Reopen the journal if another tab changed it."));
    }
    dirty.current = false;
    done(category);
  }
  return (
    <form onSubmit={submit} onChange={() => (dirty.current = true)}>
      {virtual ? (
        <>
          <span className="tag">
            {t("Virtual")} · MH88 · {t(memory.cam)} · {howLong(memory.elapsed)}
          </span>
          {memory.snapshot && (
            <img
              className="photo fullphoto"
              src={memory.snapshot}
              alt={t("Flight photo")}
            />
          )}
        </>
      ) : (
        <EntryFlight {...{ t, edit, prefill, category, setType }} />
      )}
      <div className="grid">
        {[
          ...(virtual ? [
            ["code", "Flight number", "MH88", 10],
            ["date", "Date", today()],
            ["from", "From", "KUL", 3],
            ["to", "To", "NRT", 3],
          ] : []),
          ["seat", "Seat", memory?.seat || "", 5],
          ["cost", "Expense (RM)", ""],
          ...(virtual ? [] : [["distance", "Distance (km)", ""]]),
        ].map(([field, label, def, len]) => (
          <label key={field}>
            {t(label)}
            <input
              name={field}
              type={field === "date" ? "date" : len ? "text" : "number"}
              min={field === "date" ? undefined : 0}
              max={
                field === "date" && category === "Personal"
                  ? today()
                  : undefined
              }
              required={["code", "date", "from", "to"].includes(field)}
              pattern={len === 3 ? "[a-zA-Z]{3}" : undefined}
              maxLength={len}
              step={field === "cost" ? ".01" : undefined}
              readOnly={
                virtual && ["code", "from", "to", "seat"].includes(field)
              }
              defaultValue={
                edit?.[field] ?? (virtual || field === "date" ? def : "")
              }
              placeholder={field === "distance" ? t("Auto") : def}
            />
          </label>
        ))}
      </div>
      <label>
        {t("Flight notes")}
        <textarea
          name="text"
          rows={3}
          maxLength={2500}
          defaultValue={edit?.text ?? memory?.text ?? ""}
        />
      </label>
      <p className="fine">
        {t(
          protectedJournal ? "Encrypted journal on this device." : "Unencrypted local demo. Use sample data only. Keep sensitive details out of notes.",
        )}
      </p>
      <div className="entry-save">
        {error && <p role="alert">{error}</p>}
        <button className="cta" disabled={saving}>{t("Save to journal")}</button>
      </div>
    </form>
  );
}
function Calendar({ list, t, lang }) {
  const [month, set] = useState((list[0]?.date || today()).slice(0, 7)),
    [day, select] = useState("");
  const start = new Date(month + "-01T12:00:00");
  const count = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    0,
  ).getDate();
  function move(m) {
    start.setMonth(start.getMonth() + m);
    set(start.toLocaleDateString("sv-SE").slice(0, 7));
    select("");
  }
  return (
    <>
      <div className="sheet calendar">
        <div className="line">
          <button aria-label={t("Previous")} onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <b>
            {start.toLocaleDateString(lang, { month: "long", year: "numeric" })}
          </b>
          <button aria-label={t("Next")} onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
        <div className="days">
          {Array.from({ length: 7 }, (_, i) => (
            <small key={i}>
              {new Date(2026, 1, 1 + i).toLocaleDateString(lang, {
                weekday: "short",
              })}
            </small>
          ))}
          {Array.from({ length: start.getDay() }, (_, i) => (
            <span key={"gap" + i} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const date = month + "-" + String(i + 1).padStart(2, "0");
            return (
              <button
                key={date}
                disabled={!list.some((a) => a.date === date)}
                className={day === date ? "selected" : ""}
                onClick={() => select(date === day ? "" : date)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      <Records
        list={list.filter((a) => a.date.startsWith(day || month))}
        t={t}
      />
    </>
  );
}
function Records({ list, t }) {
  const [photo, set] = useState(null);
  return (
    <>
      {list.length === 0 && <p>{t("No entries here yet.")}</p>}
      {list.map((a) => (
        <div className="sheet log" key={a.id}>
          {a.memory?.snapshot && (
            <button
              className="thumbnail"
              aria-label={t("Open photo")}
              onClick={() => set(a.memory.snapshot)}
            >
              <img alt="" src={a.memory.snapshot} />
              <Maximize size={18} />
            </button>
          )}
          <div>
            <small>
              {a.date} · {a.code} · {t(kind(a))}
            </small>
            <h3>
              {a.from} → {a.to}
            </h3>
            <small>
              {[
                a.source === "demo" && t("Demo match"),
                a.source === "observed" && "adsb.lol · ODbL 1.0",
                a.carrier,
                a.aircraft,
                a.seat && t("Seat") + " " + a.seat,
                a.cost && "RM " + a.cost,
                a.memory
                  ? howLong(a.memory.elapsed)
                  : a.km && fmt(a.km) + " km",
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <p>{a.text}</p>
            <div className="actions">
              {a.memory && (
                <button className="link" onClick={a.play}>
                  <Play size={16} />
                  {t("Replay memory")}
                </button>
              )}
              <button onClick={a.edit}>
                <SquarePen size={16} />
                {t("Edit")}
              </button>
              <button aria-label={t("Delete entry")} onClick={a.remove}>
                <Trash2 size={17} />
              </button>
            </div>
          </div>
        </div>
      ))}
      {photo && (
        <dialog
          className="viewer"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => set(null)}
          onClick={() => set(null)}
        >
          <button>{t("Close")}</button>
          <img src={photo} alt={t("Flight photo")} />
        </dialog>
      )}
    </>
  );
}
export function Journal({
  protectedJournal,
  t,
  navigate,
  entries,
  save,
  entry,
  show,
  replay,
  lang,
  tab,
  setTab,
  filter,
  setFilter,
}) {
  const [q, search] = useState(""),
    [error, setError] = useState("");
  const group = entries.filter((a) => kind(a) === filter);
  const list = group
    .filter((a) =>
      [a.from, a.to, a.code, a.text, a.date, a.carrier, a.aircraft]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      filter === "Upcoming"
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date),
    )
    .map((a) => ({
      ...a,
      km: routes([a])[0].km,
      play: () => replay(a.memory.elapsed, a.memory.cam, a.memory.seat, a.memory.terrain === true, a.memory.angle ?? "Chase"),
      edit: () => entry(a.memory, "", a),
      remove: async () => {
        if (
          confirm(t("Delete this entry?")) &&
          !await save(entries.filter((x) => x.id !== a.id))
        )
          setError(t("Storage unavailable or full."));
      },
    }));
  function download() {
    if (protectedJournal || !confirm(t("This JSON file contains unencrypted journal data. Continue?"))) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(entries, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "flyscape-journal.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <Title title={t("Journal")}>
        <button className="primary" onClick={() => entry()}>
          <Plus size={17} />
          {t("New entry")}
        </button>
      </Title>
      <button className="fs-launch" onClick={() => navigate("Archive")}>
        <Plane size={22} />{t("Flight archive")}<small>adsb.lol</small>
        <ArrowRight size={18} />
      </button>
      <button className="fp-entry" onClick={() => navigate("Footprints")}>
        <Footprints size={22} />
        <span>{t("Footprints")}<small>{t("Sample routes and smart places")}</small></span>
        <ArrowRight size={18} />
      </button>
      <div className="journalLayout">
        <div>
          <div className="switch">
            {["Personal", "Virtual", "Upcoming"].map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => {
                  search("");
                  setFilter(k);
                }}
              >
                {t(k)} ({entries.filter((a) => kind(a) === k).length})
              </button>
            ))}
          </div>
          <div className="sheet stats">
            <Stats list={group} t={t} />
            <small>
              {t(
                filter === "Virtual"
                  ? "Virtual routes only. Excluded from personal totals."
                  : filter === "Upcoming"
                    ? "Planned flights only. Edit after arrival to mark Personal."
                    : "Missing distances are estimated from airport coordinates.",
              )}
            </small>
          </div>
          <div className="line filters">
            <div className="actions">
              {[
                [BookOpen, "Timeline"],
                [CalendarDays, "Calendar"],
                [Globe2, "Globe"],
              ].map(([I, k]) => (
                <button
                  key={k}
                  className={tab === k ? "link" : ""}
                  onClick={() => setTab(k)}
                >
                  <I size={16} />
                  {t(k)}
                </button>
              ))}
            </div>
            <input
              value={q}
              onChange={(e) => search(e.target.value)}
              aria-label={t("Search")}
              placeholder={t("Search")}
            />
          </div>
          {error && <p role="alert">{error}</p>}
          {tab === "Globe" && <World key={filter} t={t} list={list} />}
          {tab === "Calendar" ? (
            <Calendar key={filter + q} {...{ lang, t, list }} />
          ) : (
            <Records {...{ t, list }} />
          )}
          {!list.length && !q && filter === "Virtual" && (
            <button className="link" onClick={() => replay(20940)}>
              {t("Enter flight")}
              <ArrowRight />
            </button>
          )}
        </div>
        <div>
          <div className="sheet actionsPanel">
            <h2>{t("Travel tools")}</h2>
            <button className="row" onClick={() => show("Travel vault")}>
              <Lock />
              {t("Travel vault")}
              <ChevronRight />
            </button>
            <button className="row" onClick={() => show("AI Planner")}>
              <Sparkles />
              {t("AI Planner")}
              <ChevronRight />
            </button>
            <button className="row" onClick={() => show("Journal protection")}>
              <Lock />
              {t("Journal protection")}
              <ChevronRight />
            </button>
            {!protectedJournal && <button className="row" onClick={download}>
              <Download />
              {t("Export all entries")}
            </button>}
            <p className="fine">
              {t(
                protectedJournal ? "Encrypted journal on this device." : "Journal and JSON exports are unencrypted. Vault contents stay separate.",
              )}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
export function Profile({
  name,
  rename,
  lang,
  language,
  light,
  theme,
  t,
  pin,
  setPin,
  imperial,
  units,
  notesOn,
  alerts,
  show,
  entries,
  reduce,
  motion,
}) {
  return (
    <>
      <Title title={t("Profile")} />
      <div className="journalLayout">
        <div className="sheet actionsPanel">
          <h2>
            {name} · {t("Local profile")}
          </h2>
          <label>
            {t("Display name")}
            <input
              maxLength={24}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <label>
            {t("Language")}
            <select value={lang} onChange={(e) => language(e.target.value)}>
              <option value="en">English</option>
              <option value="ms">Bahasa Malaysia</option>
              <option value="zh">简体中文</option>
            </select>
          </label>
          {[
            [light, theme, Sun, "Light theme"],
            [reduce, motion, Moon, "Reduce motion"],
            [pin, setPin, MapPin, "Show landmark labels"],
            [imperial, units, Compass, "Meters, knots and miles"],
            [notesOn, alerts, Clock3, "Demo notifications"],
          ].map(([v, set, I, k]) => (
            <label key={k} className="row">
              <I />
              {t(k)}
              <input
                type="checkbox"
                checked={v}
                onChange={(e) => set(e.target.checked)}
              />
            </label>
          ))}
          <button className="row" onClick={() => show("Travel vault")}>
            <Lock />
            {t("Travel vault")}
            <ChevronRight />
          </button>
          <p className="fine">{t("Settings are saved on this device.")}</p>
        </div>
        <div className="sheet actionsPanel">
          <h2>{t("Personal")}</h2>
          <World
            small
            t={t}
            list={entries.filter((a) => kind(a) === "Personal")}
          />
          <Stats
            compact
            t={t}
            list={entries.filter((a) => kind(a) === "Personal")}
          />
          <button className="row" onClick={() => show("Simulation")}>
            <Plane />
            {t("Simulation")}
            <ChevronRight />
          </button>
        </div>
      </div>
    </>
  );
}
export function Planner({ initial, t, plan, save, dirty, leave, lang }) {
  const [spent, bill] = store("used", false),
    [stage, go] = useState(plan && !initial ? "saved" : "start"),
    [query, q] = useState(initial),
    [request, set] = useState({}),
    [date, start] = useState(today()),
    [msg, say] = useState(""),
    [draft, write] = useState(null);
  const { dest, n, count, budget, scope } = request;
  const matches = offers(cities, request);
  const free = !spent && !plan?.auto && !(plan && plan.auto == null);
  function update(k, v) {
    set({ ...request, [k]: v });
  }
  function jump(s) {
    say("");
    go(s);
  }
  function begin(e) {
    e.preventDefault();
    set(parseTrip(query, cities));
    jump("questions");
  }
  function create(k) {
    if (!free) return jump("limit");
    if (plan && !confirm(t("Replace your manual itinerary?"))) return;
    const activities = cities[k][3].split("|");
    const text = Array.from(
      { length: +n },
      (_, i) =>
        t("Day") +
        " " +
        (i + 1) +
        " · " +
        (i === 0 ? cities[k][0] + " → " : "") +
        activities[i] +
        (i === +n - 1 ? " → " + cities[k][0] : ""),
    ).join("\n\n");
    const item = {
      city: k,
      date,
      count,
      total: cities[k][1] * count,
      text,
      auto: true,
    };
    if (!save(item)) return say(t("Storage unavailable or full."));
    bill(true);
    write(null);
    dirty.current = false;
    jump("saved");
  }
  const invalid = !(n >= 1 && n <= 7 && count >= 1 && count <= 6 && dest);
  const editing = draft || plan;
  return (
    <>
      <Title title={t("AI Planner")}>
        {stage !== "saved" && plan && (
          <button
            className="link"
            onClick={() => {
              if (leave()) {
                write(null);
                jump("saved");
              }
            }}
          >
            {t("My itinerary")}
            <ArrowRight size={16} />
          </button>
        )}
      </Title>
      <div className="journalLayout">
        <div className="sheet actionsPanel">
          <span className="tag">
            <Sparkles size={16} />
            {t("Demo · Sample fares and rule-based planning")}
          </span>
          {stage === "start" && (
            <form onSubmit={begin}>
              <h2>{t("Where would you like to go?")}</h2>
              <p>
                {t(
                  "Return flights from Kuala Lumpur. Describe your trip in English or choose an example.",
                )}
              </p>
              <textarea
                aria-label={t("Describe a trip")}
                rows={4}
                required
                placeholder="Japan for 5 days for 2 adults under RM3000 total"
                value={query}
                onChange={(e) => q(e.target.value)}
              />
              <div className="chips">
                {[
                  "Japan for 5 days",
                  "Bangkok for 2 adults",
                  "Singapore for 3 days",
                  "Anywhere under RM600",
                ].map((v) => (
                  <button type="button" key={v} onClick={() => q(v)}>
                    {v}
                  </button>
                ))}
              </div>
              <button className="cta">
                {t("Refine my trip")}
                <ArrowRight size={18} />
              </button>
            </form>
          )}
          {["questions", "results", "limit"].includes(stage) && (
            <p className="quote">“{query}”</p>
          )}
          {stage === "questions" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!invalid) jump("results");
              }}
            >
              <h2>{t("Confirm your preferences")}</h2>
              {invalid && (
                <p className="warning" role="alert">
                  {t(
                    "Only listed destinations, 1–7 days and 1–6 adults are supported. Change your choices to continue.",
                  )}
                </p>
              )}
              <div className="grid">
                <label>
                  {t("Destination")}
                  <select
                    required
                    value={dest}
                    onChange={(e) => update("dest", e.target.value)}
                  >
                    <option value="">{t("Choose a destination")}</option>
                    {["Anywhere", "Japan", ...cityList].map((k) => (
                      <option value={k} key={k}>
                        {t(k)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Departure")}
                  <input
                    type="date"
                    required
                    min={today()}
                    value={date}
                    onChange={(e) => start(e.target.value)}
                  />
                </label>
                {[
                  [n, "n", "Days", 7],
                  [count, "count", "Adults", 6],
                  [budget, "budget", "Budget (RM)"],
                ].map(([v, k, name, max]) => (
                  <label key={k}>
                    {t(name)}
                    <input
                      type="number"
                      min={1}
                      max={max}
                      step={max ? 1 : ".01"}
                      required={!!max}
                      value={v}
                      onChange={(e) => update(k, e.target.value)}
                    />
                  </label>
                ))}
                <label>
                  {t("Budget type")}
                  <select
                    value={scope}
                    onChange={(e) => update("scope", e.target.value)}
                  >
                    <option value="total">{t("Total trip")}</option>
                    <option value="each">{t("Per adult")}</option>
                  </select>
                </label>
              </div>
              <button className="cta" disabled={invalid}>
                {t("Compare sample fares")}
              </button>
            </form>
          )}
          {stage === "results" && (
            <>
              <h2>
                {t(dest)} · {date}
              </h2>
              <p>
                {count} {t("Adults")} · {n} {t("Days")} ·{" "}
                {t("Fixed sample prices for all dates")}
              </p>
              {!matches.length && (
                <p>
                  {t("No matching fares. Adjust the budget or destination.")}
                </p>
              )}
              {matches.map((k) => (
                <div className="record" key={k}>
                  <div className="line">
                    <strong>
                      {k} · {cities[k][0]}
                    </strong>
                    <b>
                      RM {fmt(cities[k][1] * count)} {t("total")}
                    </b>
                  </div>
                  <p>
                    {cities[k][2]} · RM {fmt(cities[k][1])} {t("Per adult")}
                  </p>
                  <button className="link" onClick={() => create(k)}>
                    <Sparkles size={17} />
                    {t(free ? "Create free itinerary" : "Plan with credits")}
                  </button>
                </div>
              ))}
            </>
          )}
          {stage === "limit" && (
            <>
              <h2>{t("Free plan used")}</h2>
              <p>
                {t(
                  "Another generated plan requires a paid credit. Payments are disabled in this demo. No charge was made.",
                )}
              </p>
            </>
          )}
          {stage === "saved" && editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (save(editing)) {
                  write(null);
                  dirty.current = false;
                  say(t("Changes saved locally"));
                } else say(t("Storage unavailable or full."));
              }}
            >
              <h2>{t("Itinerary")}</h2>
              <div className="grid">
                <label>
                  {t("Destination")}
                  <input
                    value={editing.city}
                    required
                    maxLength={60}
                    onChange={(e) => {
                      dirty.current = true;
                      write({ ...editing, city: e.target.value });
                    }}
                  />
                </label>
                <label>
                  {t("Departure")}
                  <input
                    type="date"
                    value={editing.date}
                    required
                    onChange={(e) => {
                      dirty.current = true;
                      write({ ...editing, date: e.target.value });
                    }}
                  />
                </label>
              </div>
              {editing.total && (
                <p>
                  {editing.count} {t("Adults")} · RM {fmt(editing.total)}{" "}
                  {t("sample fare")}
                </p>
              )}
              <label>
                {t("Day-by-day itinerary")}
                <textarea
                  rows={9}
                  required
                  value={editing.text}
                  onChange={(e) => {
                    say("");
                    dirty.current = true;
                    write({ ...editing, text: e.target.value });
                  }}
                />
              </label>
              <button className="cta">{t("Save changes")}</button>
              {plan && (
                <button
                  type="button"
                  className="row"
                  onClick={() => {
                    if (
                      confirm(t("Delete plan? Free allowance will not reset."))
                    ) {
                      if (!save(null))
                        return say(t("Storage unavailable or full."));
                      dirty.current = false;
                      write(null);
                      jump("start");
                    }
                  }}
                >
                  {t("Delete plan")}
                  <Trash2 size={17} />
                </button>
              )}
            </form>
          )}
          {stage !== "start" && (
            <button
              className="row"
              onClick={() => {
                if (!leave()) return;
                write(null);
                if (stage === "saved") q("");
                jump(
                  stage === "results"
                    ? "questions"
                    : stage === "limit"
                      ? "results"
                      : "start",
                );
              }}
            >
              <ChevronLeft />
              {t(
                stage === "saved"
                  ? "Find another trip"
                  : stage === "results"
                    ? "Change preferences"
                    : "Back",
              )}
            </button>
          )}
          {msg && <p role="status">{msg}</p>}
        </div>
        <div>
          <div className="sheet actionsPanel">
            <h2>{t("Planning allowance")}</h2>
            <p>
              {t(
                free
                  ? "One free itinerary on this browser. Additional generations require payment."
                  : "Free plan used",
              )}
            </p>
            <p>
              {t(
                "Search and manual editing stay free. One saved itinerary on this device.",
              )}
            </p>
            {!plan && stage !== "saved" && (
              <button
                className="row"
                onClick={() => {
                  write({ city: "", date: today(), text: "", auto: false });
                  jump("saved");
                }}
              >
                <SquarePen />
                {t("Plan manually")}
              </button>
            )}
            <small className="caption">
              {t(
                "Unencrypted local demo. Use sample data only. Keep sensitive details out of notes.",
              )}
            </small>
          </div>
          {cityList.includes(editing?.city || dest) && (
            <div
              className="citySide"
              style={imageStyle(editing?.city || dest)}
            />
          )}
        </div>
      </div>
    </>
  );
}
