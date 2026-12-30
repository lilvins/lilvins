// lethal-arena.ts positions seed BOT_A BOT_B: the same end-of-game turns played by two planners. SHARD=i/n plays a part; prints one JSON line per position.
// Positions come from games between two copies of the network: the first turn that wins at once in at least 1 case in 10 by the sum in lethal.ts (one per game). The turn is played by the bot under test, against a defender who thinks ahead (search.ts);
// if the game goes on, the network plays both sides to the end with the same shuffles. Bots: "way" options as in arena.ts, for example kill=48.
import { createGame, getLegalActions, observe, type GameState } from "@one-piece-sim/engine-core";
import { advance } from "./memory.js";
import { Net, choose } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng, imagine } from "./imagine.js"; import { DEFAULTS, think } from "./search.js"; import { PLAN, Planner, planned } from "./plan.js"; import { Belief, enough, front, look } from "./lethal.js";
const [n, seed, A, B] = process.argv.slice(2) as [string, string, string, string], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32);
const opt = (x: string) => ({ ...PLAN, ways: 16, second: 3, third: 6, worlds: 4, ...Object.fromEntries(x.split(",").filter((y) => y.includes("=")).map((y) => { const [k, v] = y.split("="); return [k, Number(v)]; })) });
type List = Record<string, number>; const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) }), act = (s: GameState, a: any) => advance(s, a);
const nets = async (s: GameState, own: List) => { const L = getLegalActions(s, s.activePlayer); return L.length < 2 ? L[0]! : (await choose(net, observe(s, s.activePlayer, undefined, L), own)).action; };
async function one(i: number) {
  const r = new Rng(`${seed}#${i}`), two = [LEADERS[r.int(10)]!, LEADERS[r.int(10)]!], lists = two.map((l) => { let z = r.int(FIELD[l]!.reduce((a, x) => a + x[0], 0)); return FIELD[l]!.find(([k]) => (z -= k) < 0)![1]; }), own = (s: GameState) => lists[s.activePlayer === "p1" ? 0 : 1]!;
  let s = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: `${seed}-${i}`, startingPlayer: r.int(2) ? "p1" : "p2" } as any) as GameState, at = -1, odds = 0;
  for (let k = 0; s.phase !== "finished" && k < 1500; k++) { if (s.phase === "main" && !s.pendingEffect && s.turn !== at) { at = s.turn; const L = getLegalActions(s, s.activePlayer); if (enough(front(s, s.activePlayer, L)) && (odds = look(s, s.activePlayer, Belief.from(Array.from({ length: 32 }, (_, j) => imagine(s, s.activePlayer, L, `${seed}/${i}/see/${j}`)), s.activePlayer), undefined, L)?.p ?? 0) >= Number(process.env.MIN ?? 0.1)) break; } s = act(s, await nets(s, own(s))); }
  if (s.phase === "finished") return; const me = s.activePlayer, turn = s.turn, start = s;
  const play = async (o: string) => {
    let s = start; const odds2: number[] = [], said: string[] = [], p = new Planner(net, own(s), opt(o)), t = performance.now(), before = { ...planned };
    for (let k = 0; s.phase !== "finished" && s.turn === turn && s.turnPlayerId === me && k < 300; k++) { const L = getLegalActions(s, s.activePlayer), a = L.length < 2 ? L[0]! : s.activePlayer === me ? await p.choose(s, `${seed}/${i}`, undefined, L) : (await think(net, s, own(s), `${seed}/${i}/d`, { ...DEFAULTS, worlds: 4 }, undefined, L)).action; if (p.said) { odds2.push(p.said.engine); said.push(`[powers ${p.said.powers.toFixed(2)} engine ${p.said.engine.toFixed(2)} asks ${p.said.asks}]`); p.said = undefined; } if (process.env.TELL) said.push(`${s.activePlayer === me ? "" : "   foe "}${(a as any).summary ?? a.actionId}`.slice(0, 150)); s = act(s, a); }
    if (process.env.TELL && s.phase !== "finished") console.log(`--- ${i} ${o} odds ${odds}\n` + said.filter((x) => !/without more counters|Do not block/.test(x)).join("\n"));
    const now = s.phase === "finished" ? (s.winner === me ? 1 : 0) : 0, ms = Math.round(performance.now() - t); for (let k = 0; s.phase !== "finished" && k < 1500; k++) s = act(s, await nets(s, own(s))); return { now, first: odds2[0], best: odds2.length ? Math.max(...odds2) : undefined, won: s.winner === null ? 0.5 : s.winner === me ? 1 : 0, ms, kills: planned.kills - before.kills, strikes: planned.strikes - before.strikes };
  };
  const a = await play(A), b = await play(B); console.log(JSON.stringify({ i, life: start.players[me === "p1" ? "p2" : "p1"].life.length, leader: two[me === "p1" ? 0 : 1], turn, odds, a, b }));
}
for (let i = sh; i < Number(n); i += of) await one(i).catch((e) => console.log(JSON.stringify({ i, error: String(e?.message ?? e) }))); process.exit(0);
