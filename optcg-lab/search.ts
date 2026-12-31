// Looks ahead from the network's favourite moves, in several imagined positions, and picks the move that turns out best.
import { applyOfferedAction, observe, toGameAction, getLegalActions, type GameState } from "@one-piece-sim/engine-core";
import { cardRegistry } from "@one-piece-sim/cards";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { imagine, knowledge, listWeights, type HandGuess, recallOf } from "./imagine.js";
import { table, type Player, type Score } from "./net-core.js";

export interface SearchOptions {
  /** imagined positions for each move at first */ worlds: number; /** moves tried */ moves: number;
  /** turns played out before asking the network who is winning: 0 = right after the move, 1 = until this turn ends, 2 = until the next one ends */ turns: number;
  /** further imagined positions, shared out to the best half of the moves, then to the best quarter ... */ more: number;
  /** weight of the look-ahead against the network's own opinion, for each square root of a position imagined */ beta: number;
  /** another option takes the place of the network's favourite only if it is better by this many standard errors, measured on the same imagined positions: among many options the best one is partly the luckiest. 0 = its bare mean */ doubt: number; /** no search when the network is this sure */ sure: number; /** moves the network finds less likely than this are not tried */ floor: number;
  /** 1 = when the opponent could be beaten this turn, try every move that may do it */ lethal: number;
  /** 1 = deal the opponent the hands they are likelier to hold, not any hand */ hand: number;
  /** 1 = keep in mind the cards put under the deck, or seen and left there (memory.ts). Off: with it the bot won 46.4% ±2.7 against itself without, 720 matches. 2 = only the opponent's cards everybody saw go to their hand, searches above all */ recall: number;
}
/** What makes a bot itself. A plan moves the network's odds, and looking ahead can still overrule it; a taste only settles choices the bot finds about as good as each other. */
export interface Mind {
  /** the odds of my moves, after the plans for this match */ odds?(probs: ArrayLike<number>, off: readonly LegalAction[], s: GameState, me: PlayerId): number[];
  /** how much I like a move, whatever it is worth */ like?(s: GameState, me: PlayerId, off: readonly LegalAction[]): ((a: LegalAction) => number) | undefined;
  /** what my plans take away from a position in which my turn has just ended, on the scale of the network's value */ toll?(s: GameState, me: PlayerId): number;
  /** the odds as the n-th plan known for this match would have them, only to draw one more way to play the turn (`hints` of plan.ts): the bot judges it like the others and is free to leave it. Nothing when there is no such plan */ hint?(n: number): ((probs: ArrayLike<number>, off: readonly LegalAction[], s: GameState, me: PlayerId) => number[]) | undefined;
  /** moves this close to the best after looking ahead, on the scale `worth` gives, are as good */ near: number; /** the same where only the network's odds are read, in natural-log units */ nearNet: number;
}
/** The place of the best score, or of the best liked among those within `near` of it. */
export function pick(score: readonly number[], like: readonly number[] | undefined, near: number): number {
  let b = 0; score.forEach((x, i) => { if (x > score[b]!) b = i; }); if (!like) return b; const top = score[b]!;
  score.forEach((x, i) => { if (x >= top - near && (like[i]! > like[b]! || (like[i] === like[b] && x > score[b]!))) b = i; }); return b;
}
export const DEFAULTS: SearchOptions = { worlds: 3, moves: 4, turns: 1, more: 0, beta: 40, sure: 0.9, floor: 0.03, lethal: 0, hand: 1, recall: 0, doubt: 0 };
type List = Record<string, number>;
export const offers = (s: GameState, net: Player, own: List) => table(observe(s, s.activePlayer), net.rows, own);
const step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;

export const counts = { decisions: 0, searched: 0, changed: 0, leaves: 0, failed: 0, wins: 0 };

/** The table seen from one side: Life, hand, Characters and their power, DON!!; mine and theirs. */
export interface Seen { life: number; hand: number; board: number; power: number; theirLife: number; theirHand: number; theirBoard: number; theirPower: number; won: number }
export function describe(s: GameState, viewer: PlayerId): Seen {
  const me = s.players[viewer], f = s.players[viewer === "p1" ? "p2" : "p1"], power = (p: typeof me) => p.board.reduce((a, c) => a + ((cardRegistry.get(c.cardNumber) as any)?.power ?? 0), 0);
  return { life: me.life.length, hand: me.hand.length, board: me.board.length, power: power(me), theirLife: f.life.length, theirHand: f.hand.length, theirBoard: f.board.length, theirPower: power(f), won: s.phase === "finished" ? (s.winner === viewer ? 1 : -1) : 0 };
}
/** Value for `viewer` of playing `a` in the imagined position and then going on with the network's favourite moves. */
export async function follow(net: Player, s: GameState, a: LegalAction, viewer: PlayerId, own: List, turns: number, cap = 120, seen?: Seen): Promise<number> {
  const f = s.players[viewer === "p1" ? "p2" : "p1"], theirs: List = {}; // the opponent knows their own list: in this position, the imagined one
  for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) theirs[c.cardNumber] = (theirs[c.cardNumber] ?? 0) + 1;
  const stop = s.turn + turns; s = step(s, a);
  for (let n = 0; ; n++) {
    if (s.phase === "finished") { if (seen) Object.assign(seen, describe(s, viewer)); return s.winner === null ? 0 : s.winner === viewer ? 1 : -1; }
    const mine = s.activePlayer === viewer, { d, off } = offers(s, net, mine ? own : theirs);
    if (!d) { s = step(s, off[0]!); continue; }
    const end = s.turn >= stop || n >= cap, r = await ((end && net.eye) || net).score(d);
    if (end) { counts.leaves++; if (seen) Object.assign(seen, describe(s, viewer)); return mine ? r.value : -r.value; }
    let b = 0; r.probs.forEach((p, i) => { if (p > r.probs[b]!) b = i; });
    s = step(s, off[b]!);
  }
}
export interface Thought { action: LegalAction; offered: LegalAction[]; root?: Score; q?: Map<number, number>; /** the same, position by position */ got?: Map<number, number[]> }
/** What `doubt` takes off an option: how much its difference from the favourite swings from one imagined position to the next, on the positions both were judged in. */
export function swing(v: readonly number[], base: readonly number[]): number {
  const n = Math.min(v.length, base.length); if (n < 2) return 0; let m = 0, q = 0; for (let i = 0; i < n; i++) m += (v[i]! - base[i]!) / n; for (let i = 0; i < n; i++) q += (v[i]! - base[i]! - m) ** 2; return Math.sqrt(q / (n - 1));
}
export async function think(net: Player, s: GameState, own: List, seed: string, opt: SearchOptions, guess?: HandGuess, legal: LegalAction[] = getLegalActions(s, s.activePlayer), mind?: Mind): Promise<Thought> {
  const viewer = s.activePlayer, { d, off } = offers(s, net, own); if (!d) return { action: off[0]!, offered: off };
  const raw = await net.score(d), root = mind?.odds ? { ...raw, probs: mind.odds(raw.probs, off, s, viewer) as any as typeof raw.probs } : raw, like = mind?.like?.(s, viewer, off), order = off.map((_, i) => i).sort((a, b) => root.probs[b]! - root.probs[a]!);
  counts.decisions++; const best0 = order[0]!, foe = s.players[viewer === "p1" ? "p2" : "p1"], me = s.players[viewer];
  // Enough attackers to end the game now? Then every attack, and every move that may prepare one, is worth a look.
  const near = opt.lethal > 0 && s.phase === "main" && s.turnPlayerId === viewer && me.board.filter((c) => !c.rested).length + (me.leaderRested ? 0 : 1) > foe.life.length;
  const tried = order.filter((i, k) => k < 1 || (k < opt.moves && root.probs[i]! >= opt.floor));
  const others = near ? order.filter((i) => !tried.includes(i) && off[i]!.type !== "pass") : [];
  if (s.phase === "mulligan" || tried.length + others.length < 2 || (!near && root.probs[best0]! >= opt.sure)) return { action: off[like ? pick(Array.from(root.probs, (p) => Math.log(Math.max(p, 1e-6))), off.map(like), mind!.nearNet) : best0]!, offered: off, root };
  counts.searched++; if (opt.hand && root.feat) guess ??= net.hands?.guess(root.feat);
  const k = knowledge(s, viewer, legal, recallOf(opt.recall)), w = listWeights(foe.leaderCardNumber, k.seen), got = new Map([...tried, ...others].map((i) => [i, [] as number[]])); let world = 0;
  const look1 = async (which: number[], n: number) => {
    await Promise.all(Array.from({ length: n }, async () => {
      const m = world++;
      try {
        const z = imagine(s, viewer, legal, `${seed}/${s.revision}/${m}`, k, w, guess), here = getLegalActions(z, viewer);
        const same = which.map((i) => here.find((a) => a.actionId === off[i]!.actionId)); if (same.some((a) => !a)) { counts.failed++; return; }
        const vs = await Promise.all(same.map((a) => follow(net, z, a!, viewer, own, opt.turns))); which.forEach((i, j) => got.get(i)!.push(vs[j]!));
      } catch (e) { counts.failed++; if (process.env.STRICT) throw e; } // an imagined position the engine cannot play on
    }));
  };
  const mean = (i: number) => { const v = got.get(i)!; return v.reduce((a, b) => a + b, 0) / v.length; };
  /** The network's opinion and what was seen; the more was seen, the more it counts. */
  const worth = (i: number) => Math.log(Math.max(root.probs[i]!, 1e-4)) + opt.beta * Math.sqrt(got.get(i)!.length) * mean(i);
  await look1(tried, opt.worlds); const wins = (i: number) => got.get(i)!.length > 0 && mean(i) === 1;
  if (others.length && !tried.some(wins)) { await look1(others, 1); const hope = others.filter(wins); if (hope.length) await look1(hope, Math.max(1, opt.worlds - 1)); tried.push(...hope.filter(wins)); }
  let alive = tried.filter((i) => got.get(i)!.length); if (!alive.length) return { action: off[best0]!, offered: off, root };
  for (let left = opt.more; left > 0 && alive.length > 1; ) {
    alive.sort((a, b) => worth(b) - worth(a)); alive = alive.slice(0, Math.max(2, Math.ceil(alive.length / 2)));
    const n = Math.max(1, alive.length === 2 ? left : Math.ceil(left / 2)); await look1(alive, n); left -= n;
  }
  const q = new Map(tried.filter((i) => got.get(i)!.length).map((i) => [i, mean(i)])); const last = (i: number) => worth(i) - (opt.doubt && i !== best0 ? opt.beta * opt.doubt * swing(got.get(i)!, got.get(best0)!) : 0); let best = alive[pick(alive.map(last), like && alive.map((i) => like(off[i]!)), mind?.near ?? 0)]!;
  // A move that won at once in every position imagined is played even if the network does not think much of it.
  const won = [...q].filter(([i, v]) => v === 1 && got.get(i)!.length >= opt.worlds).map(([i]) => i); if (won.length) { counts.wins++; best = won.reduce((a, b) => (root.probs[b]! > root.probs[a]! ? b : a)); }
  if (best !== best0) counts.changed++;
  return { action: off[best]!, offered: off, root, q, got };
}
