// arena.ts BOT_A BOT_B games [seed prefix]: bot against bot on the ten meta leaders. SHARD=i/n plays a part; prints one JSON line.
// Games come in blocks of 4 with the same two lists and the same shuffles: each bot plays both lists, first and second.
// bots: random | rules | net[:DIR] (its favourite move) | dice[:DIR] (by chance, as in training) | search[:key=value,...][@DIR] | plan[:key=value,...][@DIR] (whole turns). LEADERS=a,b keeps some leaders; LISTS=field draws real tournament lists instead of the average ones; PAIRS=all goes round every pairing in turn; HERO=leader puts that leader on one side of every game.
import { createGame, getLegalActions, observe, simulateAction, type GameState } from "@one-piece-sim/engine-core";
import { advance } from "./memory.js"; import { changed } from "./newlists.js";
import { RegistryRulesAgent, acceptsSimulator } from "@one-piece-sim/agents/local";
import type { LegalAction } from "@one-piece-sim/protocol";
import { Net, choose } from "./net.js";
import { META, LEADERS } from "./meta.js";
import { FIELD, Rng } from "./imagine.js";
import { DEFAULTS, think, counts, type SearchOptions } from "./search.js";
import { PLAN, Planner, planned, type PlanOptions } from "./plan.js";
const [A, B, n0, prefix = "arena"] = process.argv.slice(2) as [string, string, string, string?];
const [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], n = Number(n0), par = Number(process.env.PAR ?? 16);
const use = process.env.LEADERS === "all" ? Object.keys(FIELD) : (process.env.LEADERS?.split(",") ?? LEADERS); // NEW=1: lists with 4-8 cards changed (newlists.ts)
type List = Record<string, number>;
const nets = new Map<string, Net>(), load = async (d: string) => { if (!nets.has(d)) nets.set(d, await Net.load(d, 1, Number(process.env.BATCH ?? 32))); return nets.get(d)!; };
type Bot = (s: GameState, legal: LegalAction[], own: List, rng: Rng, seed: string) => Promise<LegalAction>;
/** An option the bot does not know is an error: ignored, it would make two equal bots play each other. */
const option = (x: string, known: object): [string, number] => { const [k, v] = x.split("=") as [string, string]; if (!(k in known) || !Number.isFinite(Number(v))) throw new Error(`unknown option ${x}`); return [k, Number(v)]; };
async function bot(spec: string): Promise<Bot> {
  const [head, dir = process.env.MODEL!] = spec.split("@") as [string, string?], [kind, rest] = [head.split(":")[0]!, head.split(":").slice(1).join(":")];
  if (kind === "random") return async (_s, legal, _o, rng) => legal[rng.int(legal.length)]!;
  if (kind === "rules") { const by = new Map<string, any>(); return async (s, legal) => { const p = s.activePlayer, l = s.players[p].leaderCardNumber; const b = by.get(l) ?? new RegistryRulesAgent(l); by.set(l, b); if (acceptsSimulator(b)) b.useSimulator((a: string) => simulateAction(s, a, p, legal)); return b.chooseAction(observe(s, p, undefined, legal)); }; }
  const net = await load(rest && kind !== "search" && kind !== "plan" ? rest : dir);
  if (kind === "net") return async (s, legal, own) => (await choose(net, observe(s, s.activePlayer, undefined, legal), own)).action;
  if (kind === "dice") return async (s, legal, own, rng) => { const x = await choose(net, observe(s, s.activePlayer, undefined, legal), own); if (!x.score) return x.action; let z = rng.unit(), i = 0; while (i < x.offered.length - 1 && (z -= x.score.probs[i]!) > 0) i++; return x.offered[i]!; };
  if (kind === "plan") { const o: PlanOptions = { ...PLAN, ...Object.fromEntries(rest.split(",").filter(Boolean).map((x) => option(x, PLAN))) }, by = new Map<string, Planner>(); return async (s, legal, own, _r, seed) => { const id = `${seed}/${s.activePlayer}`; if (!by.has(id)) by.set(id, new Planner(net, own, o)); return by.get(id)!.choose(s, seed, undefined, legal); }; }
  if (kind === "search") { const o: SearchOptions = { ...DEFAULTS, ...Object.fromEntries(rest.split(",").filter(Boolean).map((x) => option(x, DEFAULTS))) }; return async (s, legal, own, _r, seed) => (await think(net, s, own, seed, o, undefined, legal)).action; }
  throw new Error(`unknown bot ${spec}`);
}
const bots = [await bot(A), await bot(B)] as const, deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
const pairs = use.flatMap((a, i) => use.slice(i).map((b) => [a, b] as [string, string])).filter(([a, b]) => use.length === 1 || a !== b);
/** One result per game: block, A's leader, B's leader, A first?, A's points. */
const out: [number, string, string, number, number][] = []; let decisions = 0, unfinished = 0, turns = 0; const t0 = performance.now();
async function play(i: number) {
  const block = i >> 2, r = new Rng(`${prefix}#${block}`);
  const two = process.env.HERO ? [process.env.HERO, use[r.int(use.length)]!] as [string, string] : process.env.PAIRS === "all" ? pairs[block % pairs.length]! : [use[r.int(use.length)]!, use[r.int(use.length)]!] as [string, string];
  const lists = two.map((l) => { const f = process.env.LISTS === "field" ? FIELD[l] : undefined; const x = f ? f[r.int(f.length)]![1] : META[l]!.list; return process.env.NEW ? changed(l, x, 4 + r.int(5), r) : x; });
  const swap = i & 1, first = (i >> 1) & 1, seed = `${prefix}-${block}`; // p1 always plays the first list; swap: bot B is p1
  let s: GameState = createGame({ gameId: "g", p1: deck(two[0], lists[0]!), p2: deck(two[1], lists[1]!), seed, startingPlayer: first ? "p2" : "p1" } as any), steps = 0; const rng = new Rng(`${seed}/${i}`);
  while (s.phase !== "finished" && steps++ < 3000) {
    const p = s.activePlayer === "p1" ? 0 : 1, legal = getLegalActions(s, s.activePlayer);
    const a = legal.length === 1 ? legal[0]! : await bots[p ^ swap]!(s, legal, lists[p]!, rng, `${seed}/${i}/think`), m = legal.find((x) => x.actionId === a.actionId);
    if (!m) throw new Error(`illegal move ${a.actionId}`); s = advance(s, m); decisions++;
  }
  turns += s.turn; if (s.phase !== "finished") unfinished++;
  const mine = swap ? "p2" : "p1"; out.push([block, two[swap]!, two[1 - swap]!, +((first === 1) === (mine === "p2")), s.winner === null ? 0.5 : s.winner === mine ? 1 : 0]);
}
const todo = Array.from({ length: n }, (_, i) => i).filter((i) => (i >> 2) % of === sh);
await Promise.all(Array.from({ length: par }, async () => { for (let i; (i = todo.shift()) !== undefined; ) await play(i); }));
const all = [...nets.values()], sum = (f: (x: Net) => number) => all.reduce((a, x) => a + f(x), 0);
console.log(JSON.stringify({ A, B, out, decisions, unfinished, turns, counts: { ...counts, ...planned }, secs: (performance.now() - t0) / 1000, scored: sum((x) => x.scored), calls: sum((x) => x.calls), ms: sum((x) => x.ms) }));
