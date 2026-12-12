import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Plane,
  Users,
  Gamepad2,
  MapPin,
  Globe2,
  Sparkles,
  Play,
  Pause,
  ShieldCheck,
  Radio,
  Eye,
  EyeOff,
  RotateCcw,
  Trophy,
  Spade,
  Grid3X3,
  ArrowUpRight,
  MountainSnow,
  Luggage,
  Sun,
  Moon,
  Anchor,
  Camera,
  Compass,
  Cloud,
  WifiOff,
} from "lucide-react";
import {
  titles,
  airports,
  fresh,
  bot,
  place,
  flip,
  next,
  answer,
  face,
  valid,
  cardsMove,
} from "./games";
import Room from "./Room";
import "./play.css";
const catalog = {
  gomoku: [Grid3X3, "1–2", "5–15", "Make five in a row. Any direction counts."],
  airport: [
    Plane,
    "1–2",
    "3–5",
    "Match each airport code to its city. Eight questions, one point each.",
  ],
  memory: [
    Sparkles,
    "1–2",
    "3–8",
    "Match two symbols. A match earns another turn.",
  ],
  guess: [
    Globe2,
    "1–2",
    "3–5",
    "Find the city or island from its landmark. Eight rounds.",
  ],
  sky: [
    Cloud,
    "2–4",
    "5–15",
    "Match the number or symbol. Draw one and pass if stuck. Empty your hand first.",
  ],
  big: [
    Spade,
    "4",
    "10–25",
    "Start with 3♦. Beat the last single, pair, triple or five-card hand with the same size, or pass. Three passes clear the table. 3 is low, 2 high. ♦ ♣ ♥ ♠. Five-card order: straight, flush, full house, quads, straight flush. No wrap. Flush ties use the highest card.",
  ],
};
const symbols = [
  Compass,
  Camera,
  Cloud,
  Anchor,
  Sun,
  Moon,
  MountainSnow,
  Luggage,
];
const art = {
  airport: ["KUL", "NRT", "SIN"],
  sky: ["3 ●", "7 ▲", "7 ◆"],
  big: ["A ♣", "2 ♥", "K ♠"],
};
const localKey = "fly.play.save.v1";
function saved() {
  try {
    return JSON.parse(localStorage.getItem(localKey));
  } catch {
    return null;
  }
}
export function PlayInvite({ navigate, t }) {
  return (
    <button className="row playInvite" onClick={() => navigate("Play")}>
      <Gamepad2 />
      Flyscape Play <small>{t("Offline games")}</small>
      <ArrowRight />
    </button>
  );
}
function GameArt({ id }) {
  return (
    <div
      className={"gameArt " + (id === "sky" ? "skyline" : id)}
      aria-hidden="true"
    >
      {art[id] ? (
        art[id].map((x) => <b key={x}>{x}</b>)
      ) : id === "memory" ? (
        <div>
          {[Sun, Plane, Plane, Sun].map((I, i) => (
            <I key={i} />
          ))}
        </div>
      ) : id === "guess" ? (
        <>
          <Globe2 />
          <MapPin />
        </>
      ) : (
        <div>
          {Array.from({ length: 15 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      )}
    </div>
  );
}
function player(t, p, n) {
  return n === 1 ? (p ? t("Bot") : t("You")) : t("Player") + " " + (p + 1);
}
function Board({ s, move, side, t }) {
  const locked =
    side !== undefined ? s.turn !== side : s.n === 1 && s.turn === 1;
  return (
    <>
      <div className="line boardTitle">
        <span>
          <i className={"stone stone" + (s.turn + 1)} />
          {s.done
            ? s.winner == null
              ? t("Draw")
              : player(t, s.winner, s.n) + " · " + t("Winner")
            : player(t, s.turn, s.n) +
              " · " +
              t(locked ? "Waiting" : "Your turn")}
        </span>
        <small>
          {s.moves} {t("moves")}
        </small>
      </div>
      <div className="board">
        {s.board.map((v, i) => (
          <button
            key={i}
            disabled={s.done || locked || !!v}
            onClick={() => move(i)}
            aria-label={
              String.fromCharCode(65 + (i % 11)) +
              (Math.floor(i / 11) + 1) +
              (v ? " " + player(t, v - 1, s.n) : "")
            }
          >
            {v !== 0 && (
              <i
                className={"stone stone" + v + (s.last === i ? " latest" : "")}
              />
            )}
          </button>
        ))}
      </div>
    </>
  );
}
function PassCards({ s, set, t }) {
  const [choice, select] = useState([]);
  const big = s.id === "big";
  function play(hand) {
    set(cardsMove(s, hand));
    select([]);
  }
  const card = (i) => (
    <span className={"playingCard suit" + (i % 4)}>{face(i, big)}</span>
  );
  const hand = s.hands[s.turn];
  if (s.handOff)
    return (
      <div className="handoff">
        <ShieldCheck />
        <h2>
          {t("Pass to")} {player(t, s.turn, s.n)}
        </h2>
        <p>{t("Keep your hand private.")}</p>
        <button
          className="primary"
          onClick={() => set({ ...s, handOff: false })}
        >
          {t("Reveal hand")}
        </button>
      </div>
    );
  return (
    <>
      <p>
        {s.hands.map((h, i) => player(t, i, s.n) + " · " + h.length).join("　")}
      </p>
      <div className="hand">
        {s.top.length
          ? s.top.map((i) => <div key={i}>{card(i)}</div>)
          : t(s.moves ? "Lead a new trick" : "Lead with 3♦")}
      </div>
      <h3>{player(t, s.turn, s.n)}</h3>
      <div className="hand">
        {hand.map((i) => (
          <button
            key={i}
            aria-pressed={choice.includes(i)}
            onClick={() =>
              select(
                !big
                  ? [i]
                  : choice.includes(i)
                    ? choice.filter((a) => a !== i)
                    : [...choice, i],
              )
            }
          >
            {card(i)}
          </button>
        ))}
      </div>
      <div className="line">
        <button
          className="primary"
          disabled={!valid(s, choice)}
          onClick={() => play(choice)}
        >
          {t("Play cards")}
        </button>
        <button
          className="primary"
          disabled={big ? !s.top.length : hand.some((i) => valid(s, [i]))}
          onClick={() => play([])}
        >
          {t(big ? "Pass" : s.deck.length ? "Draw a card" : "Pass")}
        </button>
      </div>
    </>
  );
}
function LocalGame({ s, set, t, exit }) {
  const [Icon, , , rule] = catalog[s.id];
  useEffect(() => {
    if (s.done || s.id !== "gomoku" || s.n !== 1 || s.turn !== 1) return;
    const timer = setTimeout(() => set(place(s, bot(s.board))), 380);
    return () => clearTimeout(timer);
  }, [s]);
  const q = s.rounds?.[s.moves];
  const leaders = s.scores
    .map((v, i) => (v === Math.max(...s.scores) ? i : null))
    .filter((i) => i != null);
  const cards = !!s.hands;
  return (
    <div className="gameWrap">
      <div className="line">
        <h2>
          <Icon size={20} /> {t(titles[s.id])}
        </h2>
        <button className="link" onClick={exit}>
          <ArrowLeft size={16} />
          {t("Games")}
        </button>
      </div>
      <p>{t(rule)}</p>
      {!cards && s.id !== "gomoku" && (
        <div className="scores">
          {s.scores.map((v, i) => (
            <span key={i} className={s.turn === i && !s.done ? "turn" : ""}>
              {player(t, i, s.n)} · {v}
            </span>
          ))}
        </div>
      )}
      {s.id === "gomoku" && (
        <Board {...{ s, t }} move={(i) => set(place(s, i))} />
      )}
      {s.id === "memory" && (
        <>
          <div className="memoryDeck">
            {s.cards.map((x, i) => {
              const I = symbols[x],
                matched = s.matched.includes(i),
                visible = matched || s.open.includes(i);
              return (
                <button
                  key={i}
                  aria-label={
                    visible ? String(x + 1) : t("Card") + " " + (i + 1)
                  }
                  disabled={s.open.length === 2 || visible}
                  className={matched ? "match" : visible ? "turn" : ""}
                  onClick={() => set(flip(s, i))}
                >
                  {visible ? <I /> : <Plane size={18} />}
                </button>
              );
            })}
          </div>
          {s.open.length === 2 && (
            <button className="cta" onClick={() => set(next(s))}>
              {t("Continue")}
            </button>
          )}
        </>
      )}
      {q && (
        <>
          <div className="question">
            <small>{s.moves + 1} / 8</small>
            <h1>{airports[q.q][s.id === "airport" ? 0 : 2]}</h1>
          </div>
          <div className="answers">
            {q.choices.map((i) => (
              <button
                key={i}
                disabled={s.answer != null}
                className={
                  s.answer == null
                    ? ""
                    : q.q === i
                      ? "correct"
                      : s.answer === i
                        ? "wrong"
                        : ""
                }
                onClick={() => set(answer(s, i))}
              >
                {s.answer != null && q.q === i
                  ? "✓ "
                  : s.answer === i
                    ? "× "
                    : ""}
                {airports[i][1]}
              </button>
            ))}
          </div>
          {s.answer != null && (
            <button className="cta" onClick={() => set(next(s))}>
              {t("Continue")}
            </button>
          )}
        </>
      )}
      {cards && !s.done && <PassCards {...{ s, set, t }} />}
      {s.done && (
        <div className="handoff">
          <Trophy />
          <h2>
            {s.id === "gomoku"
              ? t("Game over")
              : s.n === 1
                ? t("Score") + " · " + s.scores[0] + "/8"
                : cards
                  ? s.winner == null
                    ? t("Draw")
                    : player(t, s.winner, s.n) + " · " + t("Winner")
                  : leaders.length > 1
                    ? t("Draw")
                    : player(t, leaders[0], s.n) + " · " + t("Winner")}
          </h2>
          <button className="primary" onClick={() => set(fresh(s.id, s.n))}>
            {t("Play again")}
          </button>
        </div>
      )}
    </div>
  );
}
export default function PlayHub({ t, peer, elapsed, replay, cam, navigate }) {
  const [resume, remember] = useState(saved),
    [id, pick] = useState(""),
    [mode, filter] = useState("All games"),
    [local, run] = useState(null),
    [join, joining] = useState(false),
    [hide, hideInfo] = useState(false),
    [err, warn] = useState(false);
  const save = (s) => {
    run(s);
    if (s.hands) return;
    try {
      if (s.done) localStorage.removeItem(localKey);
      else localStorage.setItem(localKey, JSON.stringify(s));
      remember(s.done ? null : s);
    } catch {
      warn(true);
    }
  };
  function start(n) {
    if (
      resume &&
      !["sky", "big"].includes(id) &&
      !confirm(t("Replace saved round?"))
    )
      return;
    save(fresh(id, n));
    pick("");
  }
  function exit() {
    if (
      local?.hands &&
      !local.done &&
      !confirm(t("End this card game? Hands are never saved."))
    )
      return;
    peer.end();
    joining(false);
    run(null);
    pick("");
  }
  const game = peer.state || join || local || id;
  return (
    <section className="playHub">
      <div className="line heading">
        <h1>
          {game ? (
            <button onClick={exit}>
              <ArrowLeft size={20} /> Flyscape Play
            </button>
          ) : (
            "Flyscape Play"
          )}
        </h1>
        <div className="miniTrip">
          {!hide && (
            <button onClick={() => navigate("Fly")}>
              <Plane size={16} />
              MH88 · {t("Demo flight")} · {howLong(23700 - elapsed)}
            </button>
          )}
          <button
            aria-label={t("Toggle flight details")}
            onClick={() => hideInfo(!hide)}
          >
            {hide ? <Eye /> : <EyeOff />}
          </button>
        </div>
      </div>
      {err && <p role="alert">{t("Storage unavailable or full.")}</p>}
      {peer.state || join ? (
        <Room
          {...{ peer, join, t, exit, cam, elapsed, replay }}
          board={(s, move, side) => <Board {...{ s, move, side, t }} />}
        />
      ) : local ? (
        <LocalGame s={local} set={save} {...{ exit, t }} />
      ) : id ? (
        <div className="gameWrap">
          <GameArt id={id} />
          <h2>{t(titles[id])}</h2>
          <p>{t(catalog[id][3])}</p>
          {["big", "sky"].includes(id) && (
            <p>{t("Private hands stay in memory. Leaving ends the round.")}</p>
          )}
          {(id === "big" ? [4] : id === "sky" ? [2, 3, 4] : [1, 2])
            .filter(
              (n) => mode === "All games" || (mode === "Solo") === (n === 1),
            )
            .map((n) => (
              <button className="row" key={n} onClick={() => start(n)}>
                {n === 1 ? <Gamepad2 /> : <Users />}
                {n === 1 ? t("Solo") : t("Pass & play") + " · " + n}
                <ArrowRight />
              </button>
            ))}
          {id === "gomoku" && (
            <button
              className="row"
              onClick={() => {
                pick("");
                peer.begin(0);
              }}
            >
              <Radio />
              {t("Create room")}
              <ArrowRight />
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="playHero">
            <div className="gameSky" />
            <div className="gameIllustration" aria-hidden="true">
              <span>✈</span>
              <span>✦</span>
              <span>♠</span>
            </div>
            <div className="badge">
              <Radio size={15} />
              {t("Local network")} · {t("Gomoku")}
            </div>
            <h2>{t("Play together")}</h2>
            <p>
              {t(
                "Two devices, one private room. Connect over permitted local Wi-Fi without internet.",
              )}
            </p>
            <div>
              <button className="primary" onClick={() => peer.begin(0)}>
                <Users size={17} />
                {t("Create room")}
              </button>
              <button className="join" onClick={() => joining(true)}>
                {t("Join room")}
                <ArrowUpRight size={17} />
              </button>
            </div>
          </div>
          {resume && !resume.done && (
            <button className="row" onClick={() => run(resume)}>
              <Play />
              {t("Resume")} · {t(titles[resume.id])}
              <ArrowRight />
            </button>
          )}
          <div className="line groupTitle">
            <h2>{t("Offline games")}</h2>
            <div className="switch">
              {["All games", "Solo", "Pass & play"].map((k) => (
                <button
                  key={k}
                  aria-pressed={k === mode}
                  onClick={() => filter(k)}
                >
                  {t(k)}
                </button>
              ))}
            </div>
          </div>
          <div className="games">
            {Object.entries(catalog)
              .filter(([id]) => mode !== "Solo" || !["sky", "big"].includes(id))
              .map(([k, [I, n, d]]) => (
                <button className="sheet" key={k} onClick={() => pick(k)}>
                  <GameArt id={k} />
                  <span>
                    {t(titles[k])}
                    <ArrowUpRight size={16} />
                  </span>
                  <small>
                    <Users size={14} />
                    {n} · {d} min
                  </small>
                </button>
              ))}
          </div>
          <p className="fine">
            <WifiOff size={13} />{" "}
            {t(
              "Solo and Pass & play work on one device after download. Follow cabin crew instructions.",
            )}
          </p>
        </>
      )}
    </section>
  );
}
function howLong(seconds) {
  return (
    Math.floor(seconds / 3600) + "h " + Math.floor((seconds % 3600) / 60) + "m"
  );
}
