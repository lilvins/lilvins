// starve.ts HEROES FOES games seed VARIANTS.json: is leaving the opponent's Life alone worth it, and when? Each game is played once by the network on both sides; at the first choice a variant of the plan would change, that variant goes on alone from the same position to the end. Same lists, same shuffles, no games wasted where the plan changes nothing.
// HEROES and FOES: Leaders, comma separated; games per pairing, half going first. VARIANTS: { name: tactic } as in tactics.json. SHARD=i/n plays a part. One JSON line per game: the plain result, and for each variant that changed something its result and the turn it began.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { Net, table } from "./net.js"; import { FIELD, Rng } from "./imagine.js"; import { edge, lean, type Tactic } from "./tactics.js";
const [heroes, foes, n, seed, file] = process.argv.slice(2) as [string, string, string, string, string], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32), plans = Object.entries(JSON.parse(readFileSync(file, "utf8"))) as [string, Tactic][];
type List = Record<string, number>; const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k).fill(c)) }), step = (s: GameState, x: LegalAction) => applyOfferedAction(s, toGameAction(x, s.revision), x).state, top = (p: ArrayLike<number>) => { let b = 0; for (let i = 1; i < p.length; i++) if (p[i]! > p[b]!) b = i; return b; };
const draw = (l: string, r: Rng): List => { let z = r.int(FIELD[l]!.reduce((a, x) => a + x[0], 0)); return FIELD[l]!.find(([k]) => (z -= k) < 0)![1]; }, won = (s: GameState) => (s.winner === "p1" ? 1 : s.winner === "p2" ? 0 : 0.5);
/** Plays on with one plan, or with none and the others watching for the first move they would change. */
async function on(s: GameState, own: Record<PlayerId, List>, plan: Tactic | undefined, watch: Map<string, Tactic>, k: number): Promise<{ w: number; turns: number; forks: Record<string, Promise<{ w: number; from: number; edge: number; turns: number }>> }> {
  const forks: Record<string, any> = {};
  for (; s.phase !== "finished" && k < 1500; k++) {
    const me = s.activePlayer, L = getLegalActions(s, me); let x = L[0]!;
    if (L.length > 1) { const { d, off } = table(observe(s, me, undefined, L), net.rows, own[me], L); if (!d) x = off[0]!; else { const p = (await net.score(d)).probs, b = top(p); x = off[me === "p1" && plan ? top(lean(p, off, s, me, [plan], L)) : b]!;
      if (me === "p1") for (const [name, t] of watch) { const c = top(lean(p, off, s, me, [t], L)); if (c !== b) { watch.delete(name); const from = s.turn, e = edge(s, me); forks[name] = on(step(s, off[c]!), own, t, new Map(), k + 1).then((r) => ({ w: r.w, from, edge: +e.toFixed(1), turns: r.turns })); } } } }
    s = step(s, x);
  }
  return { w: won(s), turns: s.turn, forks };
}
const jobs = heroes.split(",").flatMap((h) => foes.split(",").filter((f) => f !== h).flatMap((f) => Array.from({ length: Number(n) }, (_, i) => [h, f, i] as const))).filter((_, i) => i % of === sh);
await Promise.all(Array.from({ length: 12 }, async () => { for (let j; (j = jobs.shift()); ) { const [h, f, i] = j; try {
  const r = new Rng(`${seed}/${h}/${f}/${i >> 1}`), own = { p1: draw(h, r), p2: draw(f, r) }, s = createGame({ gameId: "g", p1: deck(h, own.p1), p2: deck(f, own.p2), seed: `${seed}/${h}/${f}/${i >> 1}`, startingPlayer: i % 2 ? "p2" : "p1" } as any) as GameState, g = await on(s, own, undefined, new Map(plans), 0), v: any = {};
  for (const [name, q] of Object.entries(g.forks)) v[name] = await q; process.stdout.write(JSON.stringify({ h, f, i, first: i % 2 === 0, w: g.w, turns: g.turns, v }) + "\n"); } catch (e) { process.stdout.write(JSON.stringify({ h, f, i, error: String(e).slice(0, 200) }) + "\n"); } } }));
await new Promise((ok) => process.stdout.write("", ok)); process.exit(0);
