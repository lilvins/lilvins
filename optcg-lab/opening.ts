// opening.ts file GAMES.json INDEX worlds seed | opening.ts deal HERO FOE hands worlds seed: is an opening hand worth keeping? Both choices are played to the END of the game, from the player's own knowledge (the rest of both decks is redrawn for every trial).
// The look-ahead of review.ts stops after a turn, which is right for an attack and wrong for a mulligan: a hand is judged by its whole curve. TURN=first|second for `deal`. SHARD=i/n. One JSON line per hand.
import { readFileSync } from "node:fs";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import { resolveMatchDecks } from "@one-piece-sim/decks";
import { Net, table } from "./net.js"; import { FIELD, Rng, imagine, knowledge, listWeights } from "./imagine.js"; import { follow } from "./search.js"; import { FIXED } from "./page/lists.js";
const [mode, ...a] = process.argv.slice(2) as [string, ...string[]], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32);
type List = Record<string, number>;
async function weigh(s: GameState, own: List, worlds: number, seed: string, part = [0, 1]) {
  const me = s.activePlayer, legal = getLegalActions(s, me), keep = legal.find((x) => x.type === "mulligan-decision" && x.decision === "keep")!, change = legal.find((x) => x.type === "mulligan-decision" && x.decision !== "keep")!;
  const k = knowledge(s, me, legal), w = listWeights(s.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen), { d, off } = table(observe(s, me, undefined, legal), net.rows, own, legal), p = d ? (await net.score(d)).probs : [1], res: [number, number][] = [], jobs = Array.from({ length: worlds }, (_, i) => i).filter((i) => i % part[1]! === part[0]);
  await Promise.all(Array.from({ length: 16 }, async () => { for (let i; (i = jobs.shift()) !== undefined; ) try { const z = imagine(s, me, legal, `${seed}/${i}`, k, w); const [x, y] = await Promise.all([keep, change].map((q) => follow(net, z, q, me, own, 999, 1500))); res.push([(x! + 1) / 2, (y! + 1) / 2]); } catch { /* a position the engine cannot play on */ } }));
  return { hand: s.players[me].hand.map((c) => c.cardNumber), n: res.length, keep: res.reduce((q, r) => q + r[0], 0), change: res.reduce((q, r) => q + r[1], 0), d: res.map((r) => r[0] - r[1]), likes: p[off.findIndex((x) => x.actionId === keep.actionId)] };
}
if (mode === "file") {
  const g = JSON.parse(readFileSync(a[0]!, "utf8")).games[Number(a[1])], c = g.save.config, decks: any = resolveMatchDecks(c); let s = createGame({ gameId: "g-1", ...decks, seed: c.seed, startingPlayer: c.startingPlayer } as any) as GameState;
  if (s.activePlayer !== g.me) { const L = getLegalActions(s, s.activePlayer), x = L.find((y) => y.actionId === (g.save.actions[0].actionId ?? g.save.actions[0]))!; s = applyOfferedAction(s, toGameAction(x, s.revision), x).state; }
  const own: List = {}; for (const x of decks[g.me].cards) own[x] = (own[x] ?? 0) + 1; console.log(JSON.stringify({ ...(await weigh(s, own, Number(a[2]), a[3]!, [sh, of])), first: c.startingPlayer === g.me }));
} else {
  const [hero, foe, hands, worlds, seed] = a as [string, string, string, string, string], deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
  for (let i = sh; i < Number(hands); i += of) { const r = new Rng(`${seed}#${i}`), own = FIXED[hero] ?? FIELD[hero]![0]![1], b = FIELD[foe]![r.int(FIELD[foe]!.length)]![1], second = process.env.TURN === "second"; let s = createGame({ gameId: "g", p1: deck(hero, own), p2: deck(foe, b), seed: `${seed}-${i}`, startingPlayer: second ? "p2" : "p1" } as any) as GameState;
    if (s.activePlayer !== "p1") { const L = getLegalActions(s, "p2"); s = applyOfferedAction(s, toGameAction(L[0]!, s.revision), L[0]!).state; } console.log(JSON.stringify(await weigh(s, own, Number(worlds), `${seed}/${i}`))); }
}
process.exit(0);
