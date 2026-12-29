// truths.ts games worlds seed [sim|FILE.json]: material to compare ways of judging a choice. The moves of a game are tried again from the same imagined positions, each with the network's turn after it and with the person's own turn after it, to the END of the game; what the position is worth is written down at every turn on the way.
// sim: one side is played by a stand-in for a person (whole turns planned with the best bot, or the network's odds with some free choice), with turns ended early on purpose. One JSON line per choice; SHARD=i/n plays a part.
import { readFileSync } from "node:fs";
import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import { resolveMatchDecks } from "@one-piece-sim/decks"; import type { PlayerId } from "@one-piece-sim/protocol";
import { Net, choose, table } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng, imagine, knowledge, listWeights } from "./imagine.js"; import { PLAN, Planner } from "./plan.js"; import { instead, listOf, playOn, restOf } from "./turns.js";
const [N, W, seed, from = "sim"] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]!, process.argv[5]], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32), REST = Number(process.env.REST ?? 0.2), MOVES = Number(process.env.MOVES ?? 3), OFF = Number(process.env.OFF ?? 1);
type List = Record<string, number>; type Mine = { index: number; state: GameState; played: string }[]; const step = (s: GameState, a: any) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
async function sim(i: number): Promise<{ mine: Mine; own: List; me: PlayerId; bad: number[]; name: string }> {
  const r = new Rng(`${seed}#${i}`), two = [0, 1].map(() => LEADERS[r.int(10)]!), lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]), deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) }), mine: Mine = [], bad: number[] = [], planner = i % 2 ? undefined : new Planner(net, lists[0]!, { ...PLAN, ways: 12, second: 2, third: 4 });
  let s = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: `${seed}-${i}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any) as GameState;
  for (let k = 0; s.phase !== "finished" && k < 2500; k++) {
    const legal = getLegalActions(s, s.activePlayer); let a = legal[0]!;
    if (legal.length > 1) { if (s.activePlayer === "p2") a = (await choose(net, observe(s, "p2", undefined, legal), lists[1]!)).action; else {
      if (planner) a = await planner.choose(s, `${seed}/${i}/person`, undefined, legal); else { const { d, off } = table(observe(s, "p1", undefined, legal), net.rows, lists[0]!, legal); a = off[0]!; if (d) { const p = [...(await net.score(d)).probs].map((x) => x ** (r.int(5) ? 3 : 0.5)); let z = r.unit() * p.reduce((q, x) => q + x, 0), j = 0; while (j < p.length - 1 && (z -= p[j]!) > 0) j++; a = off[j]!; } }
      if (s.phase === "main" && !s.pendingEffect && s.turn > 3 && a.type !== "pass" && r.int(20) === 0) { const pass = legal.find((x) => x.type === "pass"); if (pass) { a = pass; bad.push(k); } } mine.push({ index: k, state: s, played: a.actionId }); } }
    s = step(s, a);
  }
  return { mine, own: lists[0]!, me: "p1", bad, name: `${seed}#${i}` };
}
function real(i: number) { const g = JSON.parse(readFileSync(from!, "utf8")).games[i], c = g.save.config, me: PlayerId = g.me; let s = createGame({ gameId: "g-1", ...resolveMatchDecks(c), seed: c.seed, startingPlayer: c.startingPlayer } as any) as GameState; const mine: Mine = [];
  g.save.actions.forEach((id: string, index: number) => { const legal = getLegalActions(s, s.activePlayer), a = findOfferedAction(legal, id)!; if (s.activePlayer === me && legal.length > 1) mine.push({ index, state: s, played: id }); s = step(s, a); }); return { mine, own: c[`${me}CustomDeck`].cards as List, me, bad: [] as number[], name: g.at as string }; }
const only = process.env.ONLY?.split(",").map(Number);
for (let i = sh; i < N; i += of) {
  const { mine, own, me, bad, name } = from === "sim" ? await sim(i) : real(i), dice = new Rng(`${seed}/pick/${i}`);
  for (let j = 0; j < mine.length; j++) {
    const { state: s, played: id, index } = mine[j]!, luck = dice.unit(); if (s.phase === "mulligan" || (only && !only.includes(index))) continue; const legal = getLegalActions(s, me), t = table(observe(s, me, undefined, legal), net.rows, own, legal), off = t.off, played = t.twin?.get(id) ?? id; if (!t.d || !off.some((a) => a.actionId === played)) continue;
    const root = await net.score(t.d), at = off.findIndex((a) => a.actionId === played), order = off.map((_, q) => q).sort((a, b) => root.probs[b]! - root.probs[a]!); if (order[0] === at && root.probs[at]! > 0.97) continue; const tried = [...new Set([at, ...order.filter((q, k) => k === 0 || root.probs[q]! >= 0.02).slice(0, MOVES)])]; if (tried.length < 2) continue;
    const pick = only || bad.includes(index) ? 1 : order[0] !== at ? OFF : REST; if (luck >= pick) continue;
    const k = knowledge(s, me, legal), w = listWeights(s.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen), guess = root.feat ? net.hands?.guess(root.feat) : undefined, rest = restOf(mine, j, me), plans = tried.map((q) => rest && (q === at ? rest : instead(s, me, off[at]!, off[q]!, rest))), out: number[][][] = [], c0 = net.scored, t0 = performance.now(); let next = 0;
    await Promise.all(Array.from({ length: 12 }, async () => { for (let m; (m = next++) < W; ) try {
      const z = imagine(s, me, legal, `${seed}/${i}/${s.revision}/${m}`, k, w, guess), here = getLegalActions(z, me), same = tried.map((q) => findOfferedAction(here, off[q]!.actionId)); if (same.some((a) => !a)) continue; const theirs = listOf(z, me === "p1" ? "p2" : "p1");
      out.push(await Promise.all(same.flatMap((a, q) => [undefined, ...(plans[q] ? [plans[q]] : [])].map(async (p) => { const v = await playOn(net, z, a!, me, own, theirs, 999, p); return [1, 2, 3, 4, 5, 6, 8].map((h) => Math.round(500 * (v[h]! + 1))).concat(500 * (v.at(-1)! + 1)); }))));
    } catch (e) { if (process.env.STRICT) throw e; } }));
    console.log(JSON.stringify({ game: name, index, turn: s.turn, phase: s.phase, bad: bad.includes(index), pick, two: !!rest, moves: tried.map((q) => (off[q] as any).summary ?? off[q]!.actionId), prior: tried.map((q) => +root.probs[q]!.toFixed(3)), secs: +((performance.now() - t0) / 1000).toFixed(1), evals: net.scored - c0, out }));
  }
}
process.exit(0);
