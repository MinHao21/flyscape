import React, { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Plane, Plus, Search } from "lucide-react";
import { observations } from "./observations.js";
import "./archive.css";

export function useObservations() {
  const [index, setIndex] = useState(null);
  useEffect(() => {
    let live = true;
    observations().then(
      (data) => {
        if (live) setIndex(data);
      },
      () => {
        if (live) setIndex(false);
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return index;
}
export function Credit({ t }) {
  return (
    <small className="obs-credit">
      {t("Inferred from observed flights. Check against your ticket.")}{" "}
      <a
        target="_blank"
        rel="noreferrer"
        href="https://www.adsb.lol/docs/open-data/historical"
      >
        adsb.lol
      </a>{" "}
      ·{" "}
      <a
        target="_blank"
        rel="noreferrer"
        href="https://opendatacommons.org/licenses/odbl/1-0/"
      >
        ODbL 1.0
      </a>{" "}
      ·{" "}
      <a
        href={import.meta.env.BASE_URL + "observations.bin"}
        download="flyscape-odbl.json.gz"
      >
        {t("Download data")}
      </a>
    </small>
  );
}
export function Times({ f }) {
  return (
    <>
      {f.time} → {f.end}
      {f.days !== 0 ? (
        <sup>
          {f.days > 0 ? "+" : ""}
          {f.days}
        </sup>
      ) : null}
    </>
  );
}
export default function FlightArchive({ t, entry, navigate }) {
  const index = useObservations();
  const [code, write] = useState("");
  const [date, change] = useState("");
  const results =
    index &&
    (code.trim()
      ? index.find(code, date)
      : date
        ? index.samplesFor(date)
        : index.examples);
  return (
    <section className="obs">
      <div className="line heading">
        <h1>{t("Flight archive")}</h1>
        <button className="link" onClick={() => navigate("Journal")}>
          <ArrowLeft size={16} />
          {t("Journal")}
        </button>
      </div>
      {!index ? (
        <p role="status">
          {t(
            index === null
              ? "Loading flight archive"
              : "Flight archive unavailable",
          )}
        </p>
      ) : (
        <>
          <div className="sheet obs-search">
            <div className="obs-summary">
              <div>
                <span>{t("Observed flights")}</span>
                <strong>{index.count.toLocaleString()}</strong>
              </div>
              <div>
                <span>{t("UTC archive dates")}</span>
                <b>
                  {index.batches[0]}
                  {index.batches.length > 1 ? " – " + index.batches.at(-1) : ""}
                </b>
              </div>
            </div>
            <div className="obs-fields">
              <label>
                {t("Flight number")}
                <div>
                  <Search size={17} />
                  <input
                    value={code}
                    autoComplete="off"
                    maxLength={10}
                    placeholder={index.examples[0].number}
                    onChange={(e) => write(e.target.value.toUpperCase())}
                  />
                </div>
              </label>
              <label>
                {t("Departure date")}
                <select value={date} onChange={(e) => change(e.target.value)}>
                  <option value="">{t("All dates")}</option>
                  {index.dates.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
            </div>
            <Credit t={t} />
          </div>
          <div className="obs-heading">
            <h2>{t(code.trim() ? "Matches" : "From the archive")}</h2>
            <span>{t("Local times")}</span>
          </div>
          <div className="obs-cards" aria-live="polite">
            {!results.length && (
              <div>
                <p>{t("No observation found. Coverage is partial.")}</p>
                <button className="link" onClick={() => entry()}>
                  <BookOpen size={17} />
                  {t("New entry")}
                </button>
              </div>
            )}
            {results.map((f) => (
              <article className="sheet" key={f.id}>
                <div className="line">
                  <b>{f.number}</b>
                  <small>{f.date}</small>
                </div>
                <div className="obs-leg">
                  {f.from}
                  <i />
                  <Plane size={20} />
                  <i />
                  {f.to}
                </div>
                <strong>
                  <Times f={f} />
                </strong>
                <p>
                  {f.carrier} · {f.aircraft}
                </p>
                <div className="line">
                  <small>
                    {f.call} · {f.model}
                  </small>
                  <button
                    className="link"
                    aria-label={
                      t("Add to journal") +
                      " " +
                      f.number +
                      " " +
                      f.from +
                      " " +
                      f.to
                    }
                    onClick={() => entry(null, "", null, f)}
                  >
                    <Plus size={16} />
                    {t("Add to journal")}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
