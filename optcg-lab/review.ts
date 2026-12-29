// After a game: which of a player's choices cost the most, judged only with what that player could know at that moment.
import { findOfferedAction, getLegalActions, observe, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { imagine, knowledge, listWeights } from "./imagine.js";
import { follow, offers, type Seen } from "./search.js";
import { look, table, type Player } from "./net-core.js";

type List = Record<string, number>;
export interface Line { action: LegalAction; /** chance to win, 0 to 1 */ win: number; /** what the position looks like on average where the look-ahead stops */ after: Seen; /** the network's own liking for the move */ prior: number }
export interface Verdict { index: number; turn: number; player: PlayerId; played: Line; best: Line; /** chance to win given away, and how sure that is (95%) */ cost: number; margin: number; worlds: number }

const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
/** An opening hand is worth its whole curve, not what is on the field a turn later: it is played to the end of the game, in more positions because whole games vary more. */
const whole = (s: GameState) => s.phase === "mulligan";
/** How long a hand may take, in milliseconds: when it is over, the positions finished so far decide, and the margin says how much they are worth. */
const PATIENCE = 60000;
/** Tries the move played and the network's favourites in the same `worlds` imagined positions. Nothing when there was nothing to choose. */
export async function judge(net: Player, s: GameState, played: string, own: List, seed: string, worlds: number, moves: number, turns = 1): Promise<Omit<Verdict, "index"> | undefined> {
  let cap = 120; if (whole(s)) { turns = 999; cap = 1500; worlds *= 3; } const viewer = s.activePlayer, legal = getLegalActions(s, viewer), o = observe(s, viewer, undefined, legal), t = table(o, net.rows, own, legal), off = t.off; played = t.twin?.get(played) ?? played; let d = t.d;
  if (!off.some((a) => a.actionId === played)) { off.push(findOfferedAction(legal, played)!); d = look(o, off, net.rows, own); } if (!d) return; // a move the bot would not even consider
  const root = await net.score(d), at = off.findIndex((a) => a.actionId === played), order = off.map((_, i) => i).sort((a, b) => root.probs[b]! - root.probs[a]!);
  if (order[0] === at && root.probs[at]! > 0.97) return;
  const tried = [...new Set([at, ...order.filter((i, k) => k === 0 || root.probs[i]! >= 0.02).slice(0, moves)])]; if (tried.length < 2) return;
  const k = knowledge(s, viewer, legal), w = listWeights(s.players[viewer === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen), guess = root.feat ? net.hands?.guess(root.feat) : undefined;
  const got = new Map(tried.map((i) => [i, [] as { v: number; z: Seen }[]]));
  let next = 0; const end = whole(s) ? performance.now() + PATIENCE : Infinity;
  await Promise.all(Array.from({ length: whole(s) ? 16 : worlds }, async () => { for (let m; (m = next++) < worlds && performance.now() < end; ) {
    try {
      const z = imagine(s, viewer, legal, `${seed}/${s.revision}/${m}`, k, w, guess), here = getLegalActions(z, viewer), same = tried.map((i) => findOfferedAction(here, off[i]!.actionId)); if (same.some((a) => !a)) continue;
      const r = await Promise.all(same.map(async (a) => { const seen: Seen = {} as Seen; const v = await follow(net, z, a!, viewer, own, turns, cap, seen); return { v, z: seen }; })); tried.forEach((i, j) => got.get(i)!.push(r[j]!));
    } catch { /* an imagined position the engine cannot play on */ }
  } }));
  const n = got.get(at)!.length; if (n < 2) return;
  const line = (i: number): Line => { const g = got.get(i)!, keys = Object.keys(g[0]!.z) as (keyof Seen)[]; return { action: off[i]!, win: (mean(g.map((x) => x.v)) + 1) / 2, after: Object.fromEntries(keys.map((q) => [q, mean(g.map((x) => x.z[q]))])) as unknown as Seen, prior: root.probs[i]! }; };
  // The best is chosen on half of the positions and priced on the other half, or luck would make every move look like a mistake.
  const half = n >> 1, m1 = (i: number) => mean(got.get(i)!.slice(0, half).map((x) => x.v)); const best = tried.reduce((a, b) => (m1(b) > m1(a) ? b : a));
  const diff = got.get(best)!.slice(half).map((x, j) => (x.v - got.get(at)![half + j]!.v) / 2), cost = mean(diff), sd = Math.sqrt(diff.reduce((a, x) => a + (x - cost) ** 2, 0) / Math.max(1, diff.length - 1));
  return { turn: s.turn, player: viewer, played: line(at), best: line(best), cost: best === at ? 0 : cost, margin: best === at ? 0 : (1.96 * sd) / Math.sqrt(diff.length), worlds: n };
}
/** Every choice quickly, then the costliest again with care. The opening hand comes last, because it takes whole games: `early` hears the rest as soon as it is ready. */
export async function review(net: Player, all: { index: number; state: GameState; played: string }[], own: List, seed: string, opt = { quick: 8, moves: 4, again: 12, careful: 64 }, told?: (done: number, of: number) => void, early?: (soFar: Verdict[]) => void): Promise<Verdict[]> {
  const hands = all.filter((x) => whole(x.state)), states = all.filter((x) => !whole(x.state)), clear = (v: Verdict[]) => v.filter((x) => x.cost > x.margin && x.cost > 0.01).sort((a, b) => b.cost - a.cost), first: Verdict[] = []; let done = 0; const of = states.length + opt.again, at = new Map(states.map((x) => [x.index, x]));
  const queue = [...states]; await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = queue.shift()); ) { const v = await judge(net, x.state, x.played, own, `${seed}/quick`, opt.quick, opt.moves); if (v) first.push({ index: x.index, ...v }); told?.(++done, of); } }));
  const last: Verdict[] = []; for (const f of first.filter((v) => v.cost > 0.005).sort((a, b) => b.cost - a.cost).slice(0, opt.again)) { const x = at.get(f.index)!, v = await judge(net, x.state, x.played, own, `${seed}/careful`, opt.careful, opt.moves); if (v) last.push({ index: x.index, ...v }); told?.(Math.min(of, ++done), of); }
  if (hands.length) early?.(clear(last)); for (const x of hands) { const v = await judge(net, x.state, x.played, own, `${seed}/careful`, opt.careful, opt.moves); if (v) last.push({ index: x.index, ...v }); }
  return clear(last);
}
