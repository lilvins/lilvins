// world.ts HERO FOE games seed TACTIC[+TACTIC] [FOE_TACTIC]: a deck played with and without a way to play, against the same opponent with the same shuffles. HERO and FOE are Leaders. SHARD=i/n plays a part. One JSON line.
// Both pilots are the network; "plain" as a tactic means none. Reports the win rates, their paired difference, and what the hero did, to see that the tactic really changes the play.
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net, table } from "./net.js"; import { FIELD, Rng } from "./imagine.js"; import { FIXED } from "./page/lists.js"; import { kind, lean, read, strong, type Tactic } from "./tactics.js";
const [hero, foe, n, seed, mine, theirs = "plain"] = process.argv.slice(2) as [string, string, string, string, string, string?], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32), all = read(process.env.LAB_HOME + "/tactics.json");
type List = Record<string, number>; const set = (x: string): Tactic[] => x.split("+").filter((y) => y !== "plain").map((y) => { if (!all[y]) throw new Error(`no tactic ${y}`); return all[y]!; }), deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
const draw = (l: string, r: Rng): List => { if (FIXED[l] && r.int(2)) return FIXED[l]!; let z = r.int(FIELD[l]!.reduce((a, x) => a + x[0], 0)); return FIELD[l]!.find(([k]) => (z -= k) < 0)![1]; };
const did = () => ({ games: 0, early: 0, face: 0, board: 0, guard: 0, develop: 0, before: 0, turns: 0 });
async function game(i: number, side: 0 | 1, h: Tactic[], f: Tactic[], c: ReturnType<typeof did>): Promise<number> {
  const r = new Rng(`${seed}#${i}`), a = draw(hero, r), b = draw(foe, r); let s = createGame({ gameId: "g", p1: deck(hero, a), p2: deck(foe, b), seed: `${seed}-${i}`, startingPlayer: side ? "p2" : "p1" } as any) as GameState; c.games++;
  for (let k = 0; s.phase !== "finished" && k < 1500; k++) {
    const me = s.activePlayer, L = getLegalActions(s, me); let x = L[0]!; if (L.length > 1) { const { d, off } = table(observe(s, me, undefined, L), net.rows, me === "p1" ? a : b, L); if (!d) x = off[0]!; else { const p = lean((await net.score(d)).probs, off, s, me, me === "p1" ? h : f, L); x = off[p.indexOf(Math.max(...p))]!; } }
    if (me === "p1") { const q = kind(x, me); if (q) c[q]++; if (q === "face" && s.turn <= 6) c.early++; if (q === "develop" && L.some(strong)) c.before++; } s = applyOfferedAction(s, toGameAction(x, s.revision), x).state;
  } c.turns += s.turn; return s.winner === "p1" ? 1 : s.winner === "p2" ? 0 : 0.5;
}
const H = set(mine), F = set(theirs), c0 = did(), c1 = did(), d: number[] = []; let w0 = 0, w1 = 0; const jobs = Array.from({ length: Number(n) }, (_, i) => i).filter((i) => i % of === sh), t = performance.now();
await Promise.all(Array.from({ length: 16 }, async () => { for (let i; (i = jobs.shift()) !== undefined; ) { const side = Math.floor(i / of) % 2 ? 1 : 0, [x, y] = await Promise.all([game(i, side, [], F, c0), game(i, side, H, F, c1)]); w0 += x; w1 += y; d.push(y - x); } }));
console.log(JSON.stringify({ hero, foe, mine, theirs, n: d.length, plain: w0, tactic: w1, d, c0, c1, s: (performance.now() - t) / 1000 })); process.exit(0);
