import React, { useState, useEffect } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
const keyName = "fly.vault.v1",
  enc = new TextEncoder();
function random(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}
async function derive(passphrase, salt) {
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export default function Vault({ close }) {
  const [vault, unlock] = useState(null),
    [message, say] = useState(""),
    [busy, setBusy] = useState(false),
    [remove, ask] = useState(null);
  let current;
  try {
    current = localStorage.getItem(keyName);
  } catch {
    return <p>Browser storage unavailable.</p>;
  }
  useEffect(() => {
    if (!vault) return;
    let timer;
    function reset() {
      clearTimeout(timer);
      timer = setTimeout(close, 120000);
    }
    function hide() {
      if (document.hidden) close();
    }
    reset();
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("pointerdown", reset);
    document.addEventListener("keydown", reset);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("pointerdown", reset);
      document.removeEventListener("keydown", reset);
    };
  }, [vault]);
  async function commit(key, salt, items) {
    const iv = random(12),
      ct = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        enc.encode(JSON.stringify(items)),
      );
    const stored = JSON.stringify({
      salt: [...salt],
      iv: [...iv],
      ct: [...new Uint8Array(ct)],
    });
    if (current !== localStorage.getItem(keyName)) throw Error();
    localStorage.setItem(keyName, stored);
    unlock({ key, salt, items });
    ask(null);
  }
  async function submit(e) {
    e.preventDefault();
    const f = e.currentTarget,
      data = new FormData(f);
    if (!current && data.get("confirm") !== data.get("pass"))
      return say("Passphrases do not match.");
    setBusy(true);
    say("");
    try {
      if (!vault) {
        const info = JSON.parse(current),
          salt = info ? new Uint8Array(info.salt) : random(16),
          key = await derive(data.get("pass"), salt);
        if (info) {
          const plain = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: new Uint8Array(info.iv) },
            key,
            new Uint8Array(info.ct),
          );
          unlock({
            key,
            salt,
            items: JSON.parse(new TextDecoder().decode(plain)),
          });
        } else await commit(key, salt, []);
      } else {
        await commit(vault.key, vault.salt, [
          ...vault.items,
          { flight: data.get("flight"), reference: data.get("reference") },
        ]);
        f.reset();
      }
    } catch {
      say(
        vault
          ? "Could not save. Lock and reopen the vault."
          : "Could not open the vault. Check your passphrase and browser storage.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!crypto.subtle) return <p>A secure HTTPS connection is required.</p>;
  return (
    <>
      <p>
        Encrypted booking references on this device only. Separate from journal
        entries and exports. This prototype has no recovery or backup. Use test
        data only.
      </p>
      {!vault ? (
        <form onSubmit={submit} key="unlock">
          <label>
            Vault passphrase
            <input
              type="password"
              name="pass"
              autoComplete="off"
              required
              minLength={12}
              placeholder="At least 12 characters"
            />
          </label>
          {!current && (
            <label>
              Confirm passphrase
              <input
                type="password"
                autoComplete="off"
                name="confirm"
                required
              />
            </label>
          )}
          <button className="cta" disabled={busy}>
            <Lock size={18} />
            {current ? "Unlock vault" : "Create vault"}
          </button>
        </form>
      ) : (
        <>
          <button className="link" onClick={close}>
            <Lock size={16} />
            Lock now
          </button>
          {vault.items.map(({ flight, reference }, i) => (
            <div className="record line" key={i}>
              {flight} · {reference}
              {remove === i ? (
                <button
                  onClick={() =>
                    commit(
                      vault.key,
                      vault.salt,
                      vault.items.filter((_, j) => j !== i),
                    ).catch(() => say("Could not delete. Reopen the vault."))
                  }
                >
                  Confirm delete
                </button>
              ) : (
                <button aria-label="Delete reference" onClick={() => ask(i)}>
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          ))}
          <form onSubmit={submit} key="add" autoComplete="off">
            <div className="grid">
              <label>
                Flight
                <input
                  name="flight"
                  required
                  maxLength={14}
                  placeholder="MH88"
                />
              </label>
              <label>
                PNR
                <input
                  name="reference"
                  required
                  maxLength={20}
                  placeholder="DEMO01"
                />
              </label>
            </div>
            <button className="cta" disabled={busy}>
              <Plus size={16} />
              Save reference
            </button>
          </form>
          <p className="fine">
            Locks when closed, when you leave the tab or after two minutes of
            inactivity.
          </p>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </>
  );
}
