// guess-test.ts games [seed]: how well the bot guesses the opponent's hand, in games of the network against itself, when the opponent's list is known, is new by 4-8 cards, belongs to one of the ten Leaders or to another.
// For each hidden card really in hand: -log2 of the share that card had in the hands imagined (WORLDS of them, 5% spread over every card in field.json). Fewer bits = better guess. The real hand is only used to give marks.
// "list": the same with the opponent's real list known and no idea of the hand: what is left to learn about the list. "flat": the bot without hands.json. "with surprises": the imagined list may hold cards the known ones do not (BREW, search.ts).
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net, table } from "./net.js"; import { all, changed } from "./newlists.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng, imagine, knowledge, listWeights, type HandGuess } from "./imagine.js";
type List = Record<string, number>; const [games = "40", seed = "guess"] = process.argv.slice(2), [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], W = Number(process.env.WORLDS ?? 48), BREW = Number(process.env.BREW ?? 0.06), net = await Net.load(process.env.NET ?? process.env.MODEL!, 1, 32);
const others = Object.keys(FIELD).filter((l) => !LEADERS.includes(l));
const rows: { game: number; kind: string; brew: number; now: number; flat: number; list: number; cards: number }[] = [];
async function play(i: number) {
  const r = new Rng(`${seed}-${i}`), out = i & 1, isNew = i & 2, kind = `${out ? "other Leader" : "ten Leaders"}, ${isNew ? "list changed by 4-8" : "list known"}`, from = out ? others : LEADERS, two = [0, 1].map(() => from[r.int(from.length)]!), base = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]), lists = base.map((l, j) => (isNew ? changed(two[j]!, l, 4 + r.int(5), r) : l));
  let s: GameState = createGame({ gameId: "g", ...Object.fromEntries(two.map((l, j) => [`p${j + 1}`, { leader: l, cards: Object.entries(lists[j]!).flatMap(([c, k]) => Array(k).fill(c)) }])), seed: `${seed}-${i}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any); const sum = { brew: 0, now: 0, flat: 0, list: 0, cards: 0 };
  for (let k = 0; s.phase !== "finished" && k < 2500; k++) {
    const me = s.activePlayer, legal = getLegalActions(s, me), { d, off } = table(observe(s, me, undefined, legal), net.rows, lists[me === "p1" ? 0 : 1]!, legal); let a = off[0]!;
    if (d) {
      const q = await net.score(d); let pick = 0, z = r.unit(); while (pick < off.length - 1 && (z -= q.probs[pick]!) > 0) pick++; a = off[pick]!;
      if (r.int(12) === 0 && s.phase !== "mulligan") {
        const foe = me === "p1" ? "p2" : "p1", f = s.players[foe], K = knowledge(s, me, legal), hid = (cs: readonly any[]) => cs.filter((c) => !K.id.has(c.instanceId)), hand = hid(f.hand), rest = [...hid(f.deck), ...hid(f.life.filter((c) => !c.faceUp))]; if (hand.length) {
          const w = listWeights(f.leaderCardNumber, K.seen), mark = (guess: HandGuess | undefined, k = K) => { const n = new Map<string, number>(); for (let m = 0; m < W; m++) { const h = imagine(s, me, legal, `g${m}`, k, w, guess).players[foe].hand; for (const c of h) if (!K.id.has(c.instanceId)) n.set(c.cardNumber, (n.get(c.cardNumber) ?? 0) + 1); } return bits((c) => (n.get(c) ?? 0) / (W * hand.length)); };
          const bits = (p: (c: string) => number) => hand.reduce((t, c) => t - Math.log2(0.95 * p(c.cardNumber) + 0.05 / all.length), 0), real = [...hand, ...rest].map((c) => c.cardNumber);
          sum.now += mark(net.hands?.guess(q.feat!)); sum.brew += mark(net.hands?.guess(q.feat!), { ...K, brew: BREW }); sum.flat += mark(undefined); sum.list += bits((c) => real.filter((x) => x === c).length / real.length); sum.cards += hand.length;
        }
      }
    }
    s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
  }
  if (sum.cards) rows.push({ game: i, kind, ...sum });
}
const todo = Array.from({ length: Number(games) }, (_, i) => i).filter((i) => i % of === sh || of === 1); await Promise.all(Array.from({ length: 16 }, async () => { for (let i; (i = todo.shift()) !== undefined; ) await play(i); }));
const stat = (x: typeof rows, v: (r: (typeof rows)[0]) => number) => { const n = x.reduce((a, r) => a + r.cards, 0), m = x.reduce((a, r) => a + v(r), 0) / n, k = x.length, e = 1.96 * Math.sqrt((x.reduce((a, r) => a + (v(r) - m * r.cards) ** 2, 0) * k) / Math.max(1, k - 1)) / n; return `${m.toFixed(2)} ±${e.toFixed(2)}`; };
for (const kind of [...new Set(rows.map((r) => r.kind))].sort()) { const x = rows.filter((r) => r.kind === kind); console.log(`${kind} (${x.length} games): bits a card ${stat(x, (r) => r.now)} | with surprises ${stat(x, (r) => r.brew)}, gain ${stat(x, (r) => r.now - r.brew)} | flat ${stat(x, (r) => r.flat)} | real list ${stat(x, (r) => r.list)} | worth of hands.json ${stat(x, (r) => r.flat - r.now)} | lost for not knowing the list ${stat(x, (r) => r.flat - r.list)}`); }
for (const k of ["list changed", "list known"]) { const x = rows.filter((r) => r.kind.includes(k)); console.log(`all Leaders, ${k} (${x.length} games): gain with surprises ${stat(x, (r) => r.now - r.brew)}`); } process.exit(0);
