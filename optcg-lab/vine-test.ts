// vine-test.ts games [forks] [seed]: how much of the noise in judging a turn would go away by playing the same turn several times and comparing the outcomes with each other instead of with the network's forecast.
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net, table } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng } from "./imagine.js";
const [games = "60", forks = "8", seed = "vine"] = process.argv.slice(2), M = Number(forks), net = await Net.load(process.env.NET ?? process.env.MODEL!, 1, 32), step = (s: GameState, a: any) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
const total: number[] = [], within: number[] = [], between: number[] = [], byGap: number[] = []; let calls = 0;
/** Plays by chance until the turn changes; the value is for `viewer`, asked at the first real choice of the next turn. */
async function run(s: GameState, lists: any[], r: Rng, viewer: string): Promise<{ s: GameState; v: number }> {
  const turn = s.turn;
  for (;;) {
    if (s.phase === "finished") return { s, v: s.winner === viewer ? 1 : -1 }; const p = s.activePlayer, legal = getLegalActions(s, p), { d, off } = table(observe(s, p, undefined, legal), net.rows, lists[p === "p1" ? 0 : 1], legal);
    if (!d) { s = step(s, off[0]!); continue; } const q = await net.score(d); calls++; if (s.turn > turn) return { s, v: p === viewer ? q.value : -q.value }; let z = r.unit(), i = 0; while (i < off.length - 1 && (z -= q.probs[i]!) > 0) i++; s = step(s, off[i]!);
  }
}
async function play(g: number) {
  const r = new Rng(`${seed}-${g}`), two = [0, 1].map(() => LEADERS[r.int(LEADERS.length)]!), lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]), deck = (l: string, x: any) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
  let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]), p2: deck(two[1]!, lists[1]), seed: `${seed}-${g}`, startingPlayer: "p1" } as any);
  while (s.phase !== "finished" && s.turn < 60) {
    const viewer = s.activePlayer, legal = getLegalActions(s, viewer), { d } = table(observe(s, viewer, undefined, legal), net.rows, lists[viewer === "p1" ? 0 : 1], legal);
    const v0 = d ? (await net.score(d)).value : undefined, ends = await Promise.all(Array.from({ length: M }, (_, i) => run(s, lists, new Rng(`${seed}-${g}-${s.revision}-${i}`), viewer)));
    if (v0 !== undefined && s.phase === "main") { const m = ends.reduce((a, x) => a + x.v, 0) / M; total.push(ends.reduce((a, x) => a + (x.v - v0) ** 2, 0) / M); within.push(ends.reduce((a, x) => a + (x.v - m) ** 2, 0) / (M - 1)); between.push((m - v0) ** 2); byGap.push(m - v0); }
    s = ends[r.int(M)]!.s;
  }
}
const todo = Array.from({ length: Number(games) }, (_, i) => i); await Promise.all(Array.from({ length: 8 }, async () => { for (let g; (g = todo.shift()) !== undefined; ) await play(g); }));
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length; console.log(`${total.length} turns, ${M} ways each, ${(calls / total.length / M).toFixed(1)} choices a turn: spread against the forecast ${Math.sqrt(mean(total)).toFixed(3)}, among the ways ${Math.sqrt(mean(within)).toFixed(3)}, shared by all ways ${Math.sqrt(mean(between)).toFixed(3)} (mean ${mean(byGap).toFixed(3)})`); process.exit(0);
