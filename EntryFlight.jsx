import React, { useState } from "react";
import { Plane } from "lucide-react";
import {
  lookup,
  airports,
  clock,
  timeline,
  validDate,
} from "./flight-status.js";
import { today } from "./routes.js";
import "./entry-flight.css";

const fields = [
  ["from", "From", 3],
  ["to", "To", 3],
  ["carrier", "Airline", 80],
  ["aircraft", "Aircraft type", 64],
];
const empty = { from: "", to: "", carrier: "", aircraft: "" };
function details(row) {
  return Object.fromEntries(fields.map(([k]) => [k, row?.[k] || ""]));
}
export default function EntryFlight({ edit, t, setType, category }) {
  const [code, changeCode] = useState(edit?.code || "");
  const [date, changeDate] = useState(edit?.date || today());
  const [manual, setManual] = useState(edit ? details(edit) : null);
  const [choice, choose] = useState(null);
  const [source, mark] = useState(edit?.source === "demo" ? "demo" : "manual");
  const normalized = code.trim().toUpperCase().replace(" ", "");
  let matches = [];
  try {
    matches = lookup({ code: normalized, date });
  } catch {}
  const match =
    matches.length === 1 ? matches[0] : matches.find((f) => f.id === choice);
  const values = manual || match || empty;
  const auto = !manual && !!match;
  function reset() {
    choose(null);
    setManual(null);
    mark("manual");
  }
  function updateCode(s) {
    if (code.trim() && s.trim().replace(" ", "").toUpperCase() !== normalized)
      reset();
    changeCode(s.toUpperCase());
  }
  function updateDate(s) {
    changeDate(s);
    if (!validDate(s)) return;
    if (s > today()) setType("Upcoming");
    else if (!edit || date > today()) setType("Personal");
    if (!manual || source === "demo") reset();
  }
  const multiple = !manual && matches.length > 1;
  const arrival =
    auto && clock(timeline(match, "delay")[0].arrival, match.to, date);
  return (
    <>
      <div className="grid entry-fields">
        <label>
          {t("Flight number")}
          <input
            name="code"
            value={code}
            onChange={(e) => updateCode(e.target.value)}
            required
            maxLength={10}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="MH88"
          />
        </label>
        <label>
          {t("Departure date")}
          <input
            name="date"
            type="date"
            min="2000-01-01"
            max="2099-12-31"
            value={date}
            required
            onChange={(e) => updateDate(e.target.value)}
          />
        </label>
      </div>
      {multiple && (
        <label>
          {t("Choose a flight segment")}
          <select
            required
            value={choice || ""}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">{t("Select a route")}</option>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.from} → {m.to} · {m.time}
              </option>
            ))}
          </select>
        </label>
      )}
      <input type="hidden" name="source" value={auto ? "demo" : source} />
      {auto ? (
        <div className="entry-detected" aria-live="polite">
          <div className="line">
            <strong>
              {match.from} <Plane size={16} /> {match.to}
            </strong>
            <small>{t("Demo match")}</small>
          </div>
          <p>
            {t(airports[match.from][0])} → {t(airports[match.to][0])}
          </p>
          <b>
            {match.carrier} · {match.aircraft}
          </b>
          <p>
            {match.number} · {match.time} {airports[match.from][2]} →{" "}
            {arrival.time}
            {arrival.day} {arrival.zone}
          </p>
          <button
            type="button"
            className="link"
            onClick={() => {
              setManual(details(match));
              mark("demo");
            }}
          >
            {t("Correct details")}
          </button>
          {fields.map(([name]) => (
            <input key={name} name={name} type="hidden" value={match[name]} />
          ))}
        </div>
      ) : (
        <>
          {!multiple && (
            <p className="fine" role="status">
              {t(
                matches.length
                  ? "Check your saved details."
                  : normalized.length >= 3
                    ? "No demo match. Enter your route below."
                    : "Enter a flight number and date. Try MH88, MH601 or SQ107.",
              )}
            </p>
          )}
          {(!multiple || manual) && (
            <div className="grid entry-fields">
              {fields.map(([name, label, len]) => (
                <label key={name}>
                  {t(label)}
                  <input
                    name={name}
                    required={len === 3}
                    pattern={len === 3 ? "[a-zA-Z]{3}" : undefined}
                    maxLength={len}
                    value={values[name]}
                    onChange={(e) => {
                      mark("manual");
                      setManual({
                        ...values,
                        [name]:
                          len === 3
                            ? e.target.value.toUpperCase()
                            : e.target.value,
                      });
                    }}
                    placeholder={
                      len === 3
                        ? name === "from"
                          ? "KUL"
                          : "NRT"
                        : t("Optional")
                    }
                  />
                </label>
              ))}
            </div>
          )}
          {manual && matches.length > 0 && (
            <button type="button" className="link" onClick={reset}>
              {t("Use demo schedule")}
            </button>
          )}
        </>
      )}
      <label>
        {t("Flight type")}
        <select value={category} onChange={(e) => setType(e.target.value)}>
          {["Personal", "Upcoming"].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
