// Offline games. No account, diary, aircraft tracking or vault access.
export const titles = {
  gomoku: "Gomoku",
  memory: "Memory Match",
  airport: "Airport Challenge",
  guess: "Where on Earth?",
  sky: "Skyline",
  big: "Big Two",
};
const range = (n) => Array.from({ length: n }, (_, i) => i);
export function shuffled(input) {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const airports = [
  ["KUL", "Kuala Lumpur", "Petronas Twin Towers"],
  ["NRT", "Tokyo", "Shibuya Crossing"],
  ["SIN", "Singapore", "Gardens by the Bay"],
  ["KIX", "Osaka", "Dotonbori"],
  ["BKK", "Bangkok", "Wat Arun"],
  ["SYD", "Sydney", "Sydney Opera House"],
  ["LHR", "London", "Tower Bridge"],
  ["CDG", "Paris", "Arc de Triomphe"],
  ["ICN", "Seoul", "N Seoul Tower"],
  ["HKG", "Hong Kong", "Victoria Peak"],
  ["JFK", "New York", "Central Park"],
  ["DPS", "Bali", "Uluwatu Temple"],
  ["DXB", "Dubai", "Burj Khalifa"],
  ["DEL", "Delhi", "India Gate"],
  ["FCO", "Rome", "Colosseum"],
  ["YVR", "Vancouver", "Stanley Park"],
];
export function fresh(id, n = 1) {
  const s = { id, n, turn: 0, scores: Array(n).fill(0), moves: 0 };
  if (id === "gomoku") return { ...s, board: Array(121).fill(0) };
  if (id === "memory")
    return {
      ...s,
      cards: shuffled([...range(8), ...range(8)]),
      matched: [],
      open: [],
    };
  if (["airport", "guess"].includes(id))
    return {
      ...s,
      rounds: shuffled(range(airports.length))
        .slice(0, 8)
        .map((q) => ({
          q,
          choices: shuffled([
            q,
            ...shuffled(range(airports.length).filter((i) => i !== q)).slice(
              0,
              3,
            ),
          ]),
        })),
    };
  const big = id === "big",
    deck = shuffled(range(big ? 52 : 36)),
    hands = range(n).map(() =>
      deck.splice(0, big ? 13 : 6).sort((a, b) => a - b),
    );
  return {
    ...s,
    hands,
    deck,
    handOff: true,
    turn: big ? hands.findIndex((h) => h.includes(0)) : 0,
    top: big ? [] : [deck.pop()],
    last: null,
    passes: 0,
  };
}
const directions = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];
function line(board, i, player, [dx, dy]) {
  let count = 1;
  for (const dir of [-1, 1]) {
    let x = (i % 11) + dx * dir,
      y = Math.floor(i / 11) + dy * dir;
    while (
      x >= 0 &&
      x < 11 &&
      y >= 0 &&
      y < 11 &&
      board[x + y * 11] === player
    ) {
      count++;
      x += dx * dir;
      y += dy * dir;
    }
  }
  return count;
}
export function bot(board) {
  let best = -1,
    index;
  board.forEach((v, i) => {
    if (v) return;
    const h = directions.map((d) => line(board, i, 1, d)),
      m = directions.map((d) => line(board, i, 2, d));
    const score =
      Math.max(...m) >= 5
        ? 1e8
        : Math.max(...h) >= 5
          ? 1e7
          : m.reduce((a, b, j) => a + 10 ** b + 0.92 * 10 ** h[j], 0) -
            Math.abs(5 - (i % 11)) -
            Math.abs(5 - Math.floor(i / 11));
    if (score > best) {
      best = score;
      index = i;
    }
  });
  return index;
}
export function place(s, i) {
  if (s.done || !Number.isInteger(i) || s.board[i] !== 0) return s;
  const board = s.board.slice(),
    p = s.turn + 1;
  board[i] = p;
  const win = directions.some((d) => line(board, i, p, d) >= 5);
  return {
    ...s,
    board,
    turn: 1 - s.turn,
    last: i,
    moves: s.moves + 1,
    done: win || s.moves === 120,
    winner: win ? s.turn : null,
  };
}
export function flip(s, i) {
  if (
    s.done ||
    s.open.includes(i) ||
    s.matched.includes(i) ||
    s.open.length >= 2
  )
    return s;
  const open = s.open.concat(i);
  if (open.length === 1) return { ...s, open };
  const moves = s.moves + 1;
  if (s.cards[open[0]] !== s.cards[i]) return { ...s, open, moves };
  const matched = s.matched.concat(open),
    scores = [...s.scores];
  scores[s.turn]++;
  return {
    ...s,
    open: [],
    matched,
    moves,
    scores,
    done: matched.length === 16,
  };
}
export function answer(s, i) {
  if (s.done || s.answer != null) return s;
  const scores = [...s.scores];
  if (s.rounds[s.moves].q === i) scores[s.turn]++;
  return { ...s, answer: i, scores };
}
export function next(s) {
  return {
    ...s,
    open: [],
    moves: s.moves + (s.rounds ? 1 : 0),
    answer: null,
    turn: (s.turn + 1) % s.n,
    done: s.rounds && s.moves === 7,
  };
}
const rank = (i) => Math.floor(i / 4);
export const face = (i, big) =>
  (big
    ? ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"][
        rank(i)
      ]
    : String(rank(i) + 1)) +
  " " +
  (big ? "♦♣♥♠" : "●▲◆★")[i % 4];
export function value(cards) {
  if (!cards.length) return -1;
  const a = cards.slice().sort((a, b) => a - b),
    r = a.map(rank),
    high = a[a.length - 1];
  const unique = [...new Set(r)],
    groups = unique
      .map((k) => [r.filter((x) => x === k).length, k])
      .sort((a, b) => b[0] - a[0]);
  if (a.length <= 3 && unique.length === 1) return high;
  if (a.length !== 5) return -1;
  const straight = unique.length === 5 && r[4] - r[0] === 4,
    flush = a.every((x) => x % 4 === a[0] % 4);
  if (straight && flush) return 500 + high;
  if (groups[0][0] === 4) return 400 + groups[0][1];
  if (groups[0][0] === 3 && groups[1][0] === 2) return 300 + groups[0][1];
  if (flush) return 200 + high;
  return straight ? 100 + high : -1;
}
export function valid(s, chosen) {
  const a = s.top;
  if (!chosen.length || chosen.some((i) => !s.hands[s.turn].includes(i)))
    return false;
  if (s.id === "sky")
    return (
      chosen.length === 1 &&
      (a[0] % 4 === chosen[0] % 4 || rank(a[0]) === rank(chosen[0]))
    );
  return (
    (s.moves > 0 || chosen.includes(0)) &&
    (!a.length || chosen.length === a.length) &&
    value(chosen) > value(a)
  );
}
export function cardsMove(s, chosen) {
  const big = s.id === "big",
    hands = s.hands.slice(),
    deck = s.deck.slice(),
    me = s.turn;
  if (s.done || s.handOff) return s;
  let top = s.top,
    last = s.last,
    passes = s.passes,
    turn = (me + 1) % s.n;
  if (chosen.length) {
    if (!valid(s, chosen)) return s;
    hands[me] = hands[me].filter((x) => !chosen.includes(x));
    passes = 0;
    last = me;
    if (!big) deck.unshift(top[0]);
    top = chosen;
  } else if (big) {
    if (!top.length) return s;
    if (++passes === s.n - 1) {
      top = [];
      passes = 0;
      turn = last;
    }
  } else {
    if (hands[me].some((i) => valid(s, [i]))) return s;
    if (deck.length) {
      hands[me] = [...hands[me], deck.pop()].sort((a, b) => a - b);
      passes = 0;
    } else passes++;
  }
  const win = hands[me].length === 0;
  return {
    ...s,
    hands,
    deck,
    last,
    top,
    passes,
    turn,
    moves: s.moves + 1,
    handOff: true,
    done: win || passes === s.n,
    winner: win ? me : null,
  };
}
