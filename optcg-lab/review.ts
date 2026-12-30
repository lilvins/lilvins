// After a game: which of a player's choices cost the most, judged only with what that player could know at that moment.
// A move is worth the best turn that can follow it, so every move is tried with two turns after it: the one the person really played (turns.ts) and the one the network would play. Without the first, a move that prepares the next one looks like a mistake whenever the network does not see the plan.
import { findOfferedAction, getLegalActions, observe, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { imagine, knowledge, listWeights } from "./imagine.js";
import type { Seen } from "./search.js";
import { look, table, type Player } from "./net-core.js";
import { instead, listOf, playOn, restOf } from "./turns.js";

type List = Record<string, number>;
export interface Choice { index: number; state: GameState; played: string }
export interface Line { action: LegalAction; /** chance to win, 0 to 1 */ win: number; /** what the position looks like on average at the end of the turn */ after: Seen; /** the network's own liking for the move */ prior: number; /** the turn that does best after it: the person's own, or the network's */ rest: "own" | "net" }
export interface Verdict { index: number; turn: number; player: PlayerId; played: Line; best: Line; /** chance to win given away, and how sure that is (95%) */ cost: number; margin: number; worlds: number; /** how many turns were played out; Infinity = to the end of the game */ turns: number; /** which two turns were priced, for a second look at the same ones */ pair: readonly [number, number];
  /** the same two turns again to the end of the game: absent = not tried yet, or not among the costliest */ far?: { cost: number; margin: number; worlds: number } }
/** How much is tried: alternatives, imagined positions to choose the best turn after each move (and as many again for the best of them), further ones to price the two that are left, turns played out before asking the network who is winning, milliseconds after which the positions finished so far decide. */
export interface Depth { moves: number; pick: number; price: number; turns: number; /** turns played out while choosing, when pricing goes to the end of the game: whole games are too noisy to choose by */ first?: number; time?: number }

const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
/** An opening hand is worth its whole curve, not what is on the field a turn later: it is played to the end of the game. */
const whole = (s: GameState) => s.phase === "mulligan";
/** Tries the move played and the network's favourites in the same imagined positions. Nothing when there was nothing to choose. `mine`: the player's choices in order, `i` the one to judge, `pair` the two turns to price when they were already chosen.
 *  The best turn after each move is chosen on some positions and priced on others: chosen and priced on the same ones, luck alone would make every move look like a mistake. Both sides have the same two turns to choose from. */
export async function judge(net: Player, mine: readonly Choice[], i: number, own: List, seed: string, deep: Depth, pair?: readonly [number, number]): Promise<Verdict | undefined> {
  const { state: s, played: id, index } = mine[i]!, viewer = s.activePlayer, foe: PlayerId = viewer === "p1" ? "p2" : "p1", legal = getLegalActions(s, viewer), o = observe(s, viewer, undefined, legal), t = table(o, net.rows, own, legal), off = t.off, played = t.twin?.get(id) ?? id; let d = t.d;
  if (!off.some((a) => a.actionId === played)) { off.push(findOfferedAction(legal, played)!); d = look(o, off, net.rows, own); } if (!d) return; // a move the bot would not even consider
  const root = await net.score(d), at = off.findIndex((a) => a.actionId === played), order = off.map((_, q) => q).sort((a, b) => root.probs[b]! - root.probs[a]!);
  if (order[0] === at && root.probs[at]! > 0.97) return;
  const tried = [...new Set([at, ...order.filter((q, k) => k === 0 || root.probs[q]! >= 0.02).slice(0, deep.moves)])]; if (tried.length < 2) return;
  const k = knowledge(s, viewer, legal), w = listWeights(s.players[foe].leaderCardNumber, k.seen), guess = root.feat ? net.hands?.guess(root.feat) : undefined, rest = restOf(mine, i, viewer);
  const lines = tried.flatMap((q) => [{ q, rest: undefined }, ...(rest ? [{ q, rest: q === at ? rest : instead(s, viewer, off[at]!, off[q]!, rest) }] : [])]), all = lines.map((_, j) => j), got = lines.map(() => new Map<number, { v: number; z: Seen }>()), end = performance.now() + (deep.time ?? Infinity);
  const run = async (js: number[], from: number, to: number, turns: number, stop: number) => { let next = from; await Promise.all(Array.from({ length: Math.min(to - from, 16) }, async () => { for (let m; (m = next++) < to && performance.now() < stop; ) try {
    const z = imagine(s, viewer, legal, `${seed}/${s.revision}/${m}`, k, w, guess), here = getLegalActions(z, viewer), same = js.map((j) => findOfferedAction(here, off[lines[j]!.q]!.actionId)); if (same.some((a) => !a)) continue; const theirs = listOf(z, foe);
    const r = await Promise.all(js.map(async (j, x) => { const seen = {} as Seen, v = await playOn(net, z, same[x]!, viewer, own, theirs, turns, lines[j]!.rest, seen); return { v: v.at(-1)!, z: seen }; })); r.forEach((x, y) => got[js[y]!]!.set(m, x));
  } catch { /* an imagined position the engine cannot play on */ } })); };
  const worth = (j: number) => mean([...got[j]!.values()].map((x) => x.v)), top = (js: number[]) => js.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  if (!pair && lines.length > 2) { const his = (j: number) => lines[j]!.q === at, best = (js: number[], n: number) => [...js].sort((x, y) => worth(y) - worth(x)).slice(0, n);
    await run(all, 0, deep.pick, deep.first ?? deep.turns, Infinity); if (!got[0]!.size) return; const left = [...best(all.filter(his), 2), ...best(all.filter((j) => !his(j)), 3)]; // the ones that did best are tried as much again before one is chosen: the wrong one here hides the mistake
    if (left.length > 2) await run(left, deep.pick, 2 * deep.pick, deep.first ?? deep.turns, Infinity); pair = [top(left.filter(his)), top(left.filter((j) => !his(j)))]; got.forEach((g) => g.clear()); }
  const [a, b] = pair ?? [0, 1]; await run([a, b], 2 * deep.pick, 2 * deep.pick + deep.price, deep.turns, end); const n = got[a]!.size; if (n < 4) return;
  const diff = [...got[b]!].map(([m, x]) => (x.v - got[a]!.get(m)!.v) / 2), cost = mean(diff), sd = Math.sqrt(diff.reduce((q, x) => q + (x - cost) ** 2, 0) / Math.max(1, n - 1));
  const line = (j: number): Line => { const g = [...got[j]!.values()], keys = Object.keys(g[0]!.z) as (keyof Seen)[]; return { action: off[lines[j]!.q]!, win: (worth(j) + 1) / 2, after: Object.fromEntries(keys.map((q) => [q, mean(g.map((x) => x.z[q] ?? 0))])) as unknown as Seen, prior: root.probs[lines[j]!.q]!, rest: lines[j]!.rest ? "own" : "net" }; };
  return { index, turn: s.turn, player: viewer, played: line(a), best: line(b), cost, margin: (1.96 * sd) / Math.sqrt(n), worlds: n, turns: deep.turns, pair: [a, b] };
}
export interface Plan { /** every choice, to find the suspects */ quick: Depth; /** the suspects again: how many, how */ again: number; careful: Depth; /** the costliest to the end of the game: how many, how */ check: number; far: Depth; hands: Depth }
/** `far`: 40 seconds at most for each, and the margin says how much it is worth. */
export const PLAN: Plan = { quick: { moves: 4, pick: 2, price: 6, turns: 1 }, again: 12, careful: { moves: 4, pick: 10, price: 48, turns: 3 }, check: 5, far: { moves: 4, pick: 0, price: 200, turns: Infinity, time: 40000 }, hands: { moves: 4, pick: 0, price: 192, turns: Infinity, time: 60000 } };
/** Which way of judging a report comes from; reports without it are from before the turn was judged as it was played. */
export const REVIEW = 2;
export type Stage = "careful" | "far" | "hands";
const clear = (x: Verdict) => x.cost > x.margin && x.cost > 0.01;
/** Still a mistake when the game is played to its end? One that costs nothing there is taken off the list. */
export const stands = (x: Verdict) => clear(x) && (!x.far || x.far.cost > 0);
/** Every choice quickly, then the suspects with care, then the costliest to the end of the game, the opening hand last. `early` hears the list as it stands as soon as it changes, with what is being done now. */
export async function review(net: Player, mine: readonly Choice[], own: List, seed: string, plan: Plan = PLAN, told?: (done: number, of: number) => void, early?: (soFar: Verdict[], stage: Stage) => void): Promise<Verdict[]> {
  const hands = mine.flatMap((x, i) => (whole(x.state) ? [i] : [])), rest = mine.flatMap((x, i) => (whole(x.state) ? [] : [i])), first: { i: number; v: Verdict }[] = [], last: { i: number; v: Verdict }[] = [], of = rest.length + 3 * plan.again; let done = 0;
  const list = () => last.map((x) => x.v).filter(stands).sort((a, b) => b.cost - a.cost), queue = [...rest];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let i; (i = queue.shift()) !== undefined; ) { const v = await judge(net, mine, i, own, `${seed}/quick`, plan.quick); if (v) first.push({ i, v }); told?.(++done, of); } }));
  for (const { i } of first.filter((x) => x.v.cost > 0.005).sort((a, b) => b.v.cost - a.v.cost).slice(0, plan.again)) { const v = await judge(net, mine, i, own, `${seed}/careful`, plan.careful); if (v) last.push({ i, v }); told?.(Math.min(of, (done += 3)), of); if (v && clear(v)) early?.(list(), "careful"); }
  const top = last.filter((x) => clear(x.v)).sort((a, b) => b.v.cost - a.v.cost).slice(0, plan.check); if (top.length) early?.(list(), "far");
  for (const x of top) { const v = await judge(net, mine, x.i, own, `${seed}/far`, plan.far, x.v.pair); if (v) x.v.far = { cost: v.cost, margin: v.margin, worlds: v.worlds }; early?.(list(), "far"); }
  if (hands.length) early?.(list(), "hands"); for (const i of hands) { const v = await judge(net, mine, i, own, `${seed}/careful`, plan.hands); if (v) last.push({ i, v }); }
  return list();
}
