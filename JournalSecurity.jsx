import React, { useEffect, useState, useRef } from "react";
import { Lock, Download, ShieldCheck } from "lucide-react";
import {
  checkEntries,
  seal,
  unseal,
  fileLimit,
  envelope,
} from "./journal-crypto.js";

const storageKey = "fly.journal";
function load() {
  try {
    const raw = localStorage.getItem(storageKey);
    const data = JSON.parse(raw ?? "[]");
    if (Array.isArray(data)) return { raw, entries: checkEntries(data) };
    envelope(raw);
    return { raw, entries: [], locked: true };
  } catch {
    return { entries: [], broken: true, locked: true };
  }
}
function download(raw) {
  const url = URL.createObjectURL(
    new Blob([raw], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "flyscape-journal-encrypted.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export function useJournal() {
  const [state, update] = useState(load);
  const generation = useRef(0);
  const token = generation.current;
  const lock = () => {
    generation.current++;
    update(load());
  };
  useEffect(() => {
    function sync(e) {
      if (e.key === storageKey || e.key === null) lock();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!state.key) return;
    let timer;
    function reset() {
      clearTimeout(timer);
      timer = setTimeout(lock, 300000);
    }
    reset();
    window.addEventListener("pagehide", lock);
    document.addEventListener("keydown", reset);
    document.addEventListener("pointerdown", reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", lock);
      document.removeEventListener("keydown", reset);
      document.removeEventListener("pointerdown", reset);
    };
  }, [state.key]);
  function commit(raw, next, write = true) {
    if (
      token !== generation.current ||
      state.broken ||
      state.raw !== localStorage.getItem(storageKey)
    )
      throw Error("Journal changed");
    if (write) localStorage.setItem(storageKey, raw);
    generation.current++;
    update({ ...next, raw });
  }
  async function save(entries) {
    if (state.locked) return false;
    try {
      const raw = state.key
        ? await seal(entries, state)
        : JSON.stringify(checkEntries(entries));
      const write = () => commit(raw, { ...state, entries });
      if (navigator.locks) await navigator.locks.request(storageKey, write);
      else write();
      return true;
    } catch {
      return false;
    }
  }
  async function unlock(pass, active) {
    const next = await unseal(state.raw, pass);
    if (!active()) return;
    commit(state.raw, next, false);
  }
  async function restore(file, pass, confirm) {
    if (!file || file.size > fileLimit || !file.size || state.locked)
      throw Error();
    const raw = await file.text();
    const incoming = await unseal(raw, pass);
    if (!state.key) {
      // Before replacing a nonempty plaintext journal the user must supply an
      // authenticated file that matches the current set of records exactly.
      if (
        state.entries.length &&
        JSON.stringify(state.entries) !== JSON.stringify(incoming.entries)
      )
        throw Error();
      if (token === generation.current && confirm(incoming.entries.length)) {
        const encrypted = await seal(incoming.entries, incoming);
        const write = () => commit(encrypted, incoming);
        if (navigator.locks) await navigator.locks.request(storageKey, write);
        else write();
      }
    } else {
      const ids = new Set(state.entries.map((e) => e.id));
      const added = incoming.entries.filter((e) => !ids.has(e.id));
      if (token !== generation.current || !confirm(added.length)) return;
      if (!(await save([...state.entries, ...added]))) throw Error();
    }
  }
  return { ...state, save, lock, unlock, restore };
}

export function JournalLock({ journal, t }) {
  const [failed, error] = useState(false),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const pass = new FormData(form).get("password");
    setBusy(true);
    try {
      await journal.unlock(pass, () => form.isConnected);
    } catch {
      error(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="sheet actionsPanel"
      style={{ maxWidth: 480, margin: "auto" }}
    >
      <h2>
        <Lock size={18} /> {t("Journal locked")}
      </h2>
      {journal.broken ? (
        <p role="alert">
          {t("Journal unavailable. Existing data was not changed.")}
        </p>
      ) : (
        <form onSubmit={submit}>
          <label>
            {t("Journal passphrase")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              minLength={12}
              maxLength={256}
              required
            />
          </label>
          {failed && (
            <p role="alert">{t("Unable to unlock. Check your passphrase.")}</p>
          )}
          <button className="cta" disabled={busy}>
            {t("Unlock journal")}
          </button>
        </form>
      )}
    </div>
  );
}

export function JournalSecurity({ journal, close, t }) {
  const [mode, setMode] = useState(journal.key ? "restore" : "create");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const create = mode === "create";
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form),
      pass = data.get("password");
    setBusy(true);
    setError("");
    try {
      if (create) {
        if (pass !== data.get("verify"))
          return setError("Passphrases do not match.");
        const raw = await seal(journal.entries, pass);
        if (!mounted.current) return;
        download(raw);
        form.reset();
        setMode("restore");
      } else {
        await journal.restore(data.get("backup"), pass, (n) => {
          if (!mounted.current) return false;
          const ok = window.confirm(
            t(
              journal.key
                ? "Add missing entries and keep existing records?"
                : "Use this encrypted file to protect your local journal?",
            ) +
              " (" +
              n +
              ")",
          );
          if (ok) form.reset();
          return ok;
        });
        if (mounted.current) close();
      }
    } catch {
      setError(
        "Check the file, passphrase and storage. Existing records were kept.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!crypto.subtle) return <p>{t("A secure connection is required.")}</p>;
  return (
    <>
      <p>
        {t(
          "Journal only. Bookings, watched flights and plans are excluded. Keep your passphrase safe. It cannot be recovered.",
        )}
      </p>
      {journal.key ? (
        <>
          <button className="row" onClick={() => download(journal.raw)}>
            <Download />
            {t("Download encrypted backup")}
          </button>
          <button
            className="row"
            onClick={() => {
              journal.lock();
              close();
            }}
          >
            <Lock />
            {t("Lock journal")}
          </button>
        </>
      ) : (
        <div className="chips">
          {["create", "restore"].map((m) => (
            <button
              key={m}
              disabled={busy}
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                setError("");
              }}
            >
              {t(m === "create" ? "1 · Back up" : "2 · Verify or restore")}
            </button>
          ))}
        </div>
      )}
      <p>
        {t(
          journal.key
            ? "Restoring adds missing records only. Matching IDs keep the local version."
            : create
              ? "Download a backup, then open it again to enable encryption. Until then this journal stays unencrypted."
              : "Choose your backup. A nonempty journal must match it exactly. An empty journal can restore any valid Flyscape encrypted backup.",
        )}
      </p>
      <p className="fine">
        {t(
          "Locks after 5 minutes idle or on reload. Save drafts before leaving.",
        )}
      </p>
      <form key={mode} onSubmit={submit}>
        {!create && (
          <label>
            {t("Encrypted file")}
            <input
              type="file"
              name="backup"
              accept=".json,application/json"
              required
            />
          </label>
        )}
        <label>
          {t("Journal passphrase")}
          <input
            name="password"
            autoComplete={create ? "new-password" : "current-password"}
            required
            minLength={12}
            maxLength={256}
            type="password"
            placeholder={t("At least 12 characters")}
          />
        </label>
        {create && (
          <label>
            {t("Repeat passphrase")}
            <input
              name="verify"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={256}
            />
          </label>
        )}
        {error && <p role="alert">{t(error)}</p>}
        <button className="cta" disabled={busy}>
          <ShieldCheck size={16} />
          {t(
            create
              ? "Download encrypted backup"
              : journal.key
                ? "Restore missing entries"
                : "Verify and encrypt",
          )}
        </button>
      </form>
    </>
  );
}
