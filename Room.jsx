import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { ShieldCheck, Camera, Copy, WifiOff, Plane, Check } from "lucide-react";
import { fresh, place } from "./games";
import { decode, signal } from "./rooms";

const views = ["Aircraft", "Window", "Cockpit", "Globe"];
export function usePeer() {
  const ref = useRef(null),
    [state, update] = useState(null);
  function end() {
    const r = ref.current;
    ref.current = null;
    r?.pc?.close();
    clearTimeout(r?.timer);
    update(null);
  }
  useEffect(
    () => () => {
      ref.current?.pc?.close();
      clearTimeout(ref.current?.timer);
    },
    [],
  );
  function sync(r) {
    if (ref.current === r) update({ ...r });
  }
  function fail(r) {
    if (ref.current !== r) return;
    clearTimeout(r.timer);
    r.stage = "error";
    r.pc?.close();
    sync(r);
  }
  function send(r, data) {
    if (r?.channel?.readyState !== "open") {
      fail(r);
      return false;
    }
    try {
      r.channel.send(JSON.stringify(data));
      return true;
    } catch {
      fail(r);
      return false;
    }
  }
  function attach(r, channel) {
    if (ref.current !== r || channel.label !== "flyscape-gomoku" || r.channel) {
      channel.close();
      return;
    }
    r.channel = channel;
    channel.onclose = () => {
      if (r.stage !== "error") fail(r);
    };
    channel.onopen = () => {
      clearTimeout(r.timer);
      r.stage = "ready";
      sync(r);
    };
    channel.onmessage = (e) => {
      if (
        ref.current !== r ||
        r.stage === "error" ||
        typeof e.data !== "string" ||
        e.data.length > 140
      )
        return;
      let a;
      try {
        a = JSON.parse(e.data);
      } catch {
        return;
      }
      if (!a) return;
      if (a.start === 1 && r.side === 1 && (!r.board || r.board.done)) {
        r.board = fresh("gomoku", 2);
        r.stage = "game";
      }
      if (r.board && r.board.turn !== r.side && r.board.moves === a.seq)
        r.board = place(r.board, a.i);
      if (
        views.includes(a.cam) &&
        Number.isInteger(a.elapsed) &&
        a.elapsed >= 0 &&
        a.elapsed <= 23700
      )
        r.view = { cam: a.cam, elapsed: a.elapsed };
      sync(r);
    };
  }
  async function begin(side, offer) {
    end();
    const r = { side, stage: "preparing" };
    ref.current = r;
    sync(r);
    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      r.pc = pc;
      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "disconnected"
        )
          fail(r);
      };
      if (side === 0) attach(r, pc.createDataChannel("flyscape-gomoku"));
      else {
        pc.ondatachannel = (e) => attach(r, e.channel);
        await pc.setRemoteDescription(decode(offer, "offer"));
      }
      r.code = await signal(
        pc,
        side === 0 ? await pc.createOffer() : await pc.createAnswer(),
      );
      r.image = await QRCode.toDataURL(r.code, {
        width: 550,
        errorCorrectionLevel: "M",
        margin: 4,
      });
      if (ref.current !== r) return;
      if (r.stage === "preparing") {
        r.stage = side === 0 ? "invite" : "answer";
        r.timer = setTimeout(() => fail(r), 180000);
      }
      sync(r);
    } catch (err) {
      fail(r);
    }
  }
  return {
    state,
    end,
    begin,
    async accept(code) {
      const r = ref.current;
      try {
        r.stage = "connecting";
        sync(r);
        await r.pc.setRemoteDescription(decode(code, "answer"));
      } catch (err) {
        fail(r);
      }
    },
    start() {
      const r = ref.current;
      if (r.side === 0 && send(r, { start: 1 })) {
        r.board = fresh("gomoku", 2);
        r.stage = "game";
        sync(r);
      }
    },
    move(i) {
      const r = ref.current;
      if (!r?.board || r.board.turn !== r.side) return;
      const b = place(r.board, i);
      if (b !== r.board && send(r, { seq: r.board.moves, i })) {
        r.board = b;
        sync(r);
      }
    },
    share(cam, elapsed) {
      return send(ref.current, { cam, elapsed });
    },
    dismiss() {
      ref.current.view = null;
      sync(ref.current);
    },
  };
}
function Scan({ submit, t }) {
  const [v, set] = useState(""),
    [err, say] = useState(false);
  async function read(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const img = await createImageBitmap(file);
      const canvas = document.createElement("canvas"),
        s = Math.min(1, 1700 / Math.max(img.width, img.height));
      canvas.width = img.width * s;
      canvas.height = img.height * s;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      const result = jsQR(
        ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        canvas.width,
        canvas.height,
      );
      if (!result?.data.startsWith("FS1.")) throw Error();
      set(result.data);
      say(false);
    } catch {
      say(true);
    }
  }
  return (
    <>
      <label className="scanPhoto">
        <Camera size={18} />
        {t("Read QR photo")}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={read}
        />
      </label>
      {err && (
        <p role="alert">{t("Try a clearer QR photo or paste the code.")}</p>
      )}
      <label>
        {t("Pairing text")}
        <textarea
          maxLength={6000}
          value={v}
          placeholder="FS1.…"
          rows={2}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button className="cta" disabled={!v.trim()} onClick={() => submit(v)}>
        {t("Confirm pairing")}
      </button>
    </>
  );
}
export default function Room({
  peer,
  join,
  t,
  exit,
  board,
  cam,
  elapsed,
  replay,
}) {
  const r = peer.state,
    [copied, copy] = useState(false);
  const [sent, set] = useState(false);
  const connected = ["ready", "game"].includes(r?.stage);
  const guest = r?.side === 1;
  return (
    <div className="gameWrap">
      <div className="line">
        <h2>
          {t("Private room")} · {t("Gomoku")}
        </h2>
        <button
          onClick={() => {
            if (
              !connected ||
              confirm(t("End the connection for both players?"))
            )
              exit();
          }}
        >
          {t("Leave room")}
        </button>
      </div>
      {!connected && (
        <p>
          {t(
            "Use the same permitted local Wi-Fi. No internet required. Only exchange codes with your companion. Pair within three minutes.",
          )}
        </p>
      )}
      {!r && join && (
        <>
          <h3>{t("Read the host invite")}</h3>
          <Scan submit={(code) => peer.begin(1, code)} t={t} />
        </>
      )}
      {["preparing", "connecting"].includes(r?.stage) && (
        <p role="status">{t("Connecting…")}</p>
      )}
      {["invite", "answer"].includes(r?.stage) && (
        <div className="pairing">
          <div>
            <h3>{t(guest ? "Show reply to host" : "Show invite to guest")}</h3>
            <img className="qr" src={r.image} alt={t("Private pairing code")} />
            <details>
              <summary>{t("Pairing text")}</summary>
              <textarea
                readOnly
                rows={3}
                aria-label={t("Pairing text")}
                value={r.code}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="link"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(r.code);
                    copy(true);
                  } catch {
                    copy(false);
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {t(copied ? "Copied" : "Copy")}
              </button>
            </details>
          </div>
          <div>
            {!guest ? (
              <>
                <h3>{t("Read the guest reply")}</h3>
                <Scan submit={peer.accept} t={t} />
              </>
            ) : (
              <p>{t("Waiting for host approval. Keep this page open.")}</p>
            )}
          </div>
        </div>
      )}
      {r?.stage === "error" && (
        <div role="alert">
          <WifiOff />
          <p>
            {t(
              "Connection unavailable or expired. Check the local network and pairing codes. Some networks isolate devices.",
            )}
          </p>
          <button className="cta" onClick={exit}>
            {t("Back to games")}
          </button>
        </div>
      )}
      {connected && (
        <>
          <p className="peerTag">
            <ShieldCheck size={17} />
            {t("Connected")} · 2/2 · {t(guest ? "Guest" : "Host")}
          </p>
          {r.board ? (
            board(r.board, peer.move, r.side)
          ) : (
            <p>{t("Host plays first. Connect five stones to win.")}</p>
          )}
          {(!r.board || r.board.done) &&
            (guest ? (
              <p>{t("Waiting for host")}</p>
            ) : (
              <button className="cta" onClick={peer.start}>
                {t(r.board ? "Play again" : "Start game")}
              </button>
            ))}
          <div className="sharing">
            <button
              className="row"
              onClick={() => set(peer.share(cam, elapsed))}
            >
              <Plane size={17} />
              {t("Share demo view")} · {t(cam)}
            </button>
            {sent && <small>{t("Sent camera mode and time only.")}</small>}
            {r.view && (
              <button
                className="cta"
                onClick={() => {
                  const view = r.view;
                  peer.dismiss();
                  replay(view.elapsed, view.cam);
                }}
              >
                {t("Open shared view")} · {t(r.view.cam)}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
