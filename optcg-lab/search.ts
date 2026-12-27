// Looks ahead from the network's favourite moves, in several imagined positions, and picks the move that turns out best.
import { applyOfferedAction, observe, toGameAction, getLegalActions, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { compactDecision } from "../../packages/agents/src/scorer/compact.js";
import { prunedActions } from "../../packages/agents/src/scorer/dominance.js";
import { imagine, knowledge, listWeights, type HandGuess } from "./imagine.js";
import type { Net, Score } from "./net.js";

export interface SearchOptions {
  /** imagined positions */ worlds: number; /** moves tried */ moves: number;
  /** turns played out before asking the network who is winning: 0 = right after the move, 1 = until this turn ends, 2 = until the next one ends */ turns: number;
  /** weight of the look-ahead against the network's own opinion */ beta: number;
  /** no search when the network is this sure */ sure: number; /** moves the network finds less likely than this are not tried */ floor: number;
}
export const DEFAULTS: SearchOptions = { worlds: 4, moves: 6, turns: 1, beta: 8, sure: 0.97, floor: 0.01 };
type List = Record<string, number>;
const offers = (s: GameState) => { const o = observe(s, s.activePlayer), p = prunedActions(o), off = o.legalActions.filter((_, i) => !p.has(i)); return { o, off: off.length ? off : [o.legalActions[0]!] }; };
const step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;

export const counts = { decisions: 0, searched: 0, changed: 0, leaves: 0, failed: 0 };

/** Value for `viewer` of playing `a` in the imagined position and then going on with the network's favourite moves. */
export async function follow(net: Net, s: GameState, a: LegalAction, viewer: PlayerId, own: List, turns: number, cap = 120): Promise<number> {
  const stop = s.turn + turns; s = step(s, a);
  for (let n = 0; ; n++) {
    if (s.phase === "finished") return s.winner === null ? 0 : s.winner === viewer ? 1 : -1;
    const { o, off } = offers(s), mine = s.activePlayer === viewer;
    if (off.length === 1 && n < 400) { s = step(s, off[0]!); continue; }
    const r = await net.score(compactDecision(o, off, net.rows, mine ? { ownDeck: own } : {}));
    if (s.turn >= stop || n >= cap) { counts.leaves++; return mine ? r.value : -r.value; }
    let b = 0; r.probs.forEach((p, i) => { if (p > r.probs[b]!) b = i; });
    s = step(s, off[b]!);
  }
}
export interface Thought { action: LegalAction; offered: LegalAction[]; root?: Score; q?: Map<number, number>; }
export async function think(net: Net, s: GameState, own: List, seed: string, opt: SearchOptions, guess?: HandGuess, legal: LegalAction[] = getLegalActions(s, s.activePlayer)): Promise<Thought> {
  const viewer = s.activePlayer, { o, off } = offers(s); if (off.length === 1) return { action: off[0]!, offered: off };
  const root = await net.score(compactDecision(o, off, net.rows, { ownDeck: own })), order = off.map((_, i) => i).sort((a, b) => root.probs[b]! - root.probs[a]!);
  counts.decisions++;
  const tried = order.slice(0, opt.moves).filter((i, k) => k < 1 || root.probs[i]! >= opt.floor);
  if (root.probs[order[0]!]! >= opt.sure || tried.length < 2 || s.phase === "mulligan") return { action: off[order[0]!]!, offered: off, root };
  counts.searched++;
  const k = knowledge(s, viewer, legal), w = listWeights(s.players[viewer === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen);
  const sum = new Map(tried.map((i) => [i, 0])); let done = 0;
  await Promise.all(Array.from({ length: opt.worlds }, async (_, m) => {
    let vs: number[];
    try {
      const z = imagine(s, viewer, legal, `${seed}/${s.revision}/${m}`, k, w, guess), here = getLegalActions(z, viewer);
      const same = tried.map((i) => here.find((a) => a.actionId === off[i]!.actionId)); if (same.some((a) => !a)) { counts.failed++; return; }
      vs = await Promise.all(same.map((a) => follow(net, z, a!, viewer, own, opt.turns)));
    } catch (e) { counts.failed++; if (process.env.STRICT) throw e; return; } // an imagined position the engine cannot play on
    done++; tried.forEach((i, j) => sum.set(i, sum.get(i)! + vs[j]!));
  }));
  if (!done) return { action: off[order[0]!]!, offered: off, root };
  const q = new Map(tried.map((i) => [i, sum.get(i)! / done])); let best = order[0]!, top = -Infinity;
  for (const i of tried) { const v = Math.log(root.probs[i]!) + opt.beta * q.get(i)!; if (v > top) { top = v; best = i; } }
  if (best !== order[0]) counts.changed++;
  return { action: off[best]!, offered: off, root, q };
}
