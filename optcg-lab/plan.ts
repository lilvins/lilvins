// Plans the whole turn: tries several complete ways to play it in one imagined position, keeps the best and tries them again in others, then follows the winner until something unexpected happens.
import { applyOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { Rng, imagine, knowledge, listWeights, type HandGuess, recallOf } from "./imagine.js";
import type { Score } from "./net-core.js"; import { DEFAULTS, follow, offers, pick, swing, think, type Mind, type SearchOptions } from "./search.js";
import type { Player } from "./net-core.js";
import { cardRegistry } from "@one-piece-sim/cards";
import { absurd } from "./absurd.js"; import { Belief, enough, front, look, March, Probe, ready, resist, solve, type Line } from "./lethal.js";

export interface PlanOptions extends SearchOptions {
  /** ways drawn by chance from the network's odds, beyond its favourite one after each of the likeliest first moves */ ways: number;
  /** further imagined positions for the better half, then for the best quarter */ second: number; third: number;
  /** hands to work out a win this turn against (lethal.ts); 0 = never look for one */ kill: number; /** a win this likely is played without asking the network */ force: number;
  /** before anything else in my turn, hands to check a win this turn against: if one line beats nearly all of them (`CERTAIN`) against the best defence, and wins on the engine too, it is played. The first 4 hands are enough to drop nearly every turn, so it costs little. 0 = off */ win: number;
  /** never spend a counter that changes nothing: the attack is already stopped, or the whole hand could not stop it. The best other answer is given instead. 0 = off */ neat: number;
  /** near the end of the game, 0 = off. When one of the two is on `END` Life or fewer the plans are judged in this many times the positions, the network's favourite is never played unasked, and a plan after which the opponent's best attacks get through the hand (`resist`) is worth `GRIM` of its forecast */ end: number; /** 1: in an imagined position a plan does not end the turn if the hand is not the one it was made with; without it a search is judged as if what it finds were never used */ fresh: number; /** turns those choices are played on for; 99 = to the end of the match, no forecast */ far: number;
  /** with `kill`: the answers to my own effects are tried too, up to this many ways a card, and a win is also looked for while an effect waits for an answer. 0 = the network answers them, as it always did */ branch: number;
  /** with `kill`: the line that tries to win now and the best other way are both played to the end of the match in this many new positions, and the one that wins more is played. The forecast at the end of my turn is too hopeful for a side that is about to lose. 0 = off */ last: number;
  /** three corrections from INDAGINE.md, all off at 0. Inside an effect of my turn: positions to choose the best other option in, three turns ahead (as many twice over price it) */ effect: number;
  /** the last three ways are judged again after the opponent's answer, in this many new positions */ late: number; /** the network's favourite is left only if the other way still wins in this many new positions */ proof: number;
  /** when a plan for the turn breaks (another card was drawn, a target is gone), what is left of it is tried again beside the new ways, so that DON!! already given are not forgotten */ carry: number;
  /** an opening hand is kept or changed after playing both to the end of the game with the network, in this many redealt games, three times as many if it is close. 0 = the network's opinion */ open: number;
  /** this many new ways grown from the best ones after the first positions: one of them up to a point, something else there, then what is left of it. A different order, one attack more or less, another target. Judged in the same positions as the others */ grow: number;
  /** in the opponent's turn: imagined positions, turns ahead and further positions of their own; 0 = as in mine */ gworlds: number; gturns: number; gmore: number; /** `beta` for those choices; 0 = the same */ gbeta: number;
  /** the second look of misure/maratona.md, off at 0. Before any move of my turn that is not the network's favourite, the first of a new plan or a later one of a plan being followed: what is left of the plan against the network's own way from there,
   *  in this many new positions and to the end of the opponent's turn (the forecast after my turn weighs 0.3, the one after theirs 0.7). The move is made only if the plan still wins; otherwise the network's favourite is played and the plan is dropped.
   *  `proof` is another thing: only the first move of a new plan, judged at the end of my turn, with the network's odds in the scale. */ look: number;
  /** how many of the plans known for this match (`hint` of the mind) add a way to play this turn, the one each of them would play: suggestions, judged like all the others. 0 = none */ hints: number;
  /** 1: the forecast is asked with the DON!! given to the cards of the player whose turn is over taken back, rested, as they will be anyway: they no longer add power, but the network likes to see them there. 0 = as the table stands */ calm: number;
}
export const PLAN: PlanOptions = { ...DEFAULTS, beta: 40, floor: 0.03, sure: 0.97, moves: 4, worlds: 3, ways: 8, second: 2, third: 4, kill: 0, force: 2, win: 0, neat: 0, branch: 0, last: 0, end: 0, fresh: 0, far: 3, effect: 0, late: 0, proof: 0, carry: 0, open: 0, grow: 0, gworlds: 0, gturns: 0, gmore: 0, gbeta: 0, look: 0, calm: 0, hints: 0 };
/** `f` for 0 to n - 1, begun in order, at most `wide` at a time: what an imagined position takes in memory is let go when it is done with. */
const few = async <T>(n: number, wide: number, f: (i: number) => Promise<T>): Promise<T[]> => { const out = new Array<T>(n); let i = 0; await Promise.all(Array.from({ length: Math.min(n, wide) }, async () => { while (i < n) { const k = i++; out[k] = await f(k); } })); return out; };
const bits = new Float64Array(1), word = new Int32Array(bits.buffer);
/** What the network is shown, as two numbers of 32 bits: the same DON!! given in another order leads to the same position, and there is no need to ask twice. */
const mark = (d: any): string => { let a = 0x811c9dc5, b = 0x1b873593; const put = (v: number) => { bits[0] = v; const x = word[0]! ^ Math.imul(word[1]!, 0x9e3779b1); a = Math.imul(a ^ x, 0x01000193); a ^= a >>> 15; b = Math.imul(b ^ x, 0x85ebca6b); b = (b << 13) | (b >>> 19); }; for (const v of d.global) put(v); put(-1e9); for (const r of d.cards) { for (const v of r) put(v); put(-2e9); } put(-3e9); for (const r of d.options) { for (const v of r) put(v); put(-4e9); } return `${a},${b},${d.cards.length},${d.options.length}`; };
/** positions played on at the same time near the end, where there are many of them and each goes far */ const WIDE = 4;
const END = 1, GRIM = 0.25, CERTAIN = 0.97, WASTE = new Set(["hopeless", "spare"]);
type List = Record<string, number>;
/** A choice of the player in a way to play the turn: what the table looked like, which option was taken, and how much the player likes it. */
interface Point { seen: string; key: string; like: number; /** the hand it was made with */ hand?: string }
const handOf = (s: GameState, me: PlayerId): string => s.players[me].hand.map((c) => c.cardNumber).sort().join();
interface Way { points: Point[]; v: number[]; first: number; /** a cheap card tried first */ start?: string; /** from a suggestion no other way matched */ hint?: true; /** the line that tries to end the game now */ kill?: { first: number; line: Line; before: boolean; say?: string[]; /** its first move, when that is a card or an answer */ open?: LegalAction } }
/** A way to win this turn: the first move, the answers to the effects it opens, then the attacks. */
interface Try { action: LegalAction; before: boolean; line: Line; say?: string[] }
export const planned = { searches: 0, followed: 0, changed: 0, runs: 0, kills: 0, strikes: 0, /** wins that no hand could stop, played at once */ certain: 0, twice: 0, /** questions to the network that had their answer already */ same: 0, /** useless counters not spent */ sober: 0, effects: 0, turned: 0, kept: 0, carried: 0, opened: 0, dealt: 0, grown: 0, bred: 0, /** ways from suggestions, and those played */ hinted: 0, took: 0, again: 0, /** lines weighed to the end of the match, and choices that changed */ judged: 0, overruled: 0, /** second looks, changes they undid, their milliseconds */ looked: 0, undone: 0, lookms: 0, /** ends of a turn in which the hand was weighed against the next attacks, and those it does not live through */ grim: 0, dead: 0, /** ends of a turn a plan no longer decided */ fresh: 0, /** choices near the end made by playing on to my next turn */ last: 0 };
/** Leaders whose [Activate: Main] costs a card of the hand and can be used again and again in one turn: the bot uses it once in each of its turns, unless the rest is part of a win that is certain. Tried on the 65 turns of real matches in which it threw more cards (CHIUSURE.md, last part; una.ts). */
const ONCE = new Set(["OP09-081"]), byLeader = (a: LegalAction, me: PlayerId) => a.type === "activate-main" && a.sourceInstanceId === `${me}-leader`;
const bare = (a: LegalAction) => a.actionId.slice(a.actionId.indexOf(":") + 1), step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
/** An option, by name: the same card in the same place. A card in a deck or in Life goes by what the option says about it, which is all the player knows. */
function keyOf(s: GameState, a: LegalAction): string {
  const x = a as any, id = x.cardInstanceId ?? x.eventInstanceId ?? x.sourceInstanceId ?? x.option?.cardInstanceId, p = s.players[s.activePlayer], c = id && [...p.hand, ...p.board, ...p.trash].find((y) => y.instanceId === id); return `${bare(a)}|${c?.cardNumber ?? (id ? a.summary : "")}`;
}
/** Everything the player sees on the table, in short. */
function table(s: GameState, viewer: PlayerId, off: readonly LegalAction[]): string {
  const side = (p: PlayerId) => { const q = s.players[p] as any, c = (x: any) => [x.instanceId, x.cardNumber, x.rested ? 1 : 0, x.attachedDon?.length ?? x.attachedDon ?? 0]; return [q.board.map(c), q.stage ? c(q.stage) : 0, q.leaderRested ? 1 : 0, q.leaderAttachedDon?.length ?? q.leaderAttachedDon ?? 0, q.activeDon.length, q.restedDon.length, q.life.length, q.trash.length, p === viewer ? q.hand.map((x: any) => x.cardNumber).sort() : q.hand.length]; };
  return JSON.stringify([s.phase, s.turn, side("p1"), side("p2"), off.map((a) => keyOf(s, a))]);
}
/** The same position with the DON!! given to the cards of the player who is not in their turn taken back, rested. */
export function calm(s: GameState): GameState {
  const p = s.turnPlayerId === "p1" ? "p2" : "p1", q = s.players[p]; if (s.phase !== "main" || (!q.leaderAttachedDon.length && !q.board.some((c) => c.attachedDon?.length))) return s; // in a battle they may still count
  const z = structuredClone(s) as any, x = z.players[p]; x.restedDon.push(...x.leaderAttachedDon.splice(0), ...x.board.flatMap((c: any) => c.attachedDon?.splice(0) ?? [])); return z;
}
/** A position reached while playing ahead, kept for as long as the decision lasts: many ways to play a turn start with the same moves, and there the moves on offer, the network's answer and the next position are worked out once. Changes nothing in what is chosen. */
interface Spot { s: GameState; of?: ReturnType<typeof offers>; says?: Promise<Score>; ends?: Promise<Score>; rests?: Promise<Score>; seen?: string; next: Map<string, Spot> }
export class Planner {
  /** ways to play that only a suggestion brought: as long as there are none, this bot plays as it would without suggestions */ fresh = 0; /** those it chose */ took = 0;
  private spots = new WeakMap<GameState, Spot>();
  private spot(s: GameState): Spot { let x = this.spots.get(s); if (!x) this.spots.set(s, (x = { s, next: new Map() })); return x; }
  private go(x: Spot, a: LegalAction): Spot { let y = x.next.get(a.actionId); if (!y) x.next.set(a.actionId, (y = { s: step(x.s, a), next: new Map() })); else planned.again++; return y; }
  /** Told of every choice that was worked out: the network's favourite, the move made and, for each other first move, [option, positions, mean of its difference from the favourite, spread of it], on the scale from -1 to 1, in thousandths. sfida.ts writes them down: they are lessons for the network (learn.py) at no further cost. */
  diary?: (x: { fav: number; best: number; base: number; seen: number[][] }) => void;
  private note(fav: number, best: number, base: readonly number[], others: readonly (readonly [number, readonly number[]])[]) {
    if (!this.diary || !base.length) return; const r = (x: number) => Math.round(1000 * x), mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    this.diary({ fav, best, base: r(mean(base)), seen: others.flatMap(([i, v]) => { const n = Math.min(v.length, base.length); if (!n) return []; const d = v.slice(0, n).map((x, k) => x - base[k]!), m = mean(d); return [[i, n, r(m), n > 1 ? r(Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1))) : 0]]; }) });
  }
  private plan: Point[] = []; private left?: { points: Point[]; turn: number } | undefined; /** a win already proven: its DON!! are given without working it out again, until the attack */ private march?: { on: March; turn: number } | undefined;
  /** what the last search for a win this turn found: odds by the powers, odds on the engine, thousands of counter it asks */ said: { powers: number; engine: number; asks: number } | undefined;
  constructor(readonly net: Player, readonly own: List, readonly opt: PlanOptions, readonly mind?: Mind) {}
  /** the last choice near the end: DON!! given by each way (-1 = one of the network's) and its forecast, -100 to 100 */ sums: { start?: string; then?: string; don: number; v: number }[] | undefined;
  /** set while a search near the end of the game runs: what counters are worth there */ private grim: { probe?: Probe } | undefined;
  /** What the network said in this choice: the same question is asked once. */ private heard = new Map<string, Promise<{ probs: any; value: number }>>();
  private score(d: any) { const k = mark(d); let x = this.heard.get(k); if (x) planned.same++; else this.heard.set(k, (x = this.net.score(d).then(({ probs, value }) => ({ probs, value })))); return x; }
  /** The network's odds; the player's own go through its plans. */
  private async odds(s: GameState, viewer: PlayerId, d: any, off: readonly LegalAction[]) { const r = await this.net.score(d), p = this.spent(this.mind?.odds && s.activePlayer === viewer ? this.mind.odds(r.probs, off, s, viewer) : r.probs, off, s, viewer); return p === r.probs ? r : { ...r, probs: p as any as typeof r.probs }; }
  /** the turn in which the effect of a Leader in ONCE was last used */ private used = -1; /** the last choice was a win that is certain */ private sure = false;
  /** The odds without that effect, in the turn in which it was used already. */
  private spent<T extends ArrayLike<number>>(p: T, off: readonly LegalAction[], s: GameState, viewer: PlayerId): T | number[] {
    if (this.used !== s.turn || s.turnPlayerId !== viewer || s.activePlayer !== viewer || !off.some((a) => byLeader(a, viewer))) return p;
    const q = Array.from(p, (x, i) => (byLeader(off[i]!, viewer) ? 0 : x)), all = q.reduce((a, b) => a + b, 0); return all > 0 ? q.map((x) => x / all) : q.map((_, i) => (byLeader(off[i]!, viewer) ? 0 : 1 / Math.max(1, off.length - 1)));
  }
  /** Plays the turn to its end: along `plan` as long as it can be followed, then with the network's favourite moves, or by chance when `rng` is given. */
  private async run(s: GameState, viewer: PlayerId, theirs: List, plan: readonly Point[] | undefined, first: LegalAction | undefined, rng?: Rng, line?: Line, ahead = this.opt.turns, twist?: { at: number; rng: Rng }, lam?: number, say?: readonly string[], hint?: ReturnType<NonNullable<Mind["hint"]>>): Promise<{ points: Point[]; v: number; now?: boolean }> {
    const turn = s.turn, march = line && new March(line), points: Point[] = [], told = [...(say ?? [])]; let stop = s.turn + ahead, day = s.turn, whose = s.turnPlayerId, thrown = false; let left = [...(plan ?? [])], x = this.spot(s), early: number | undefined, lives = 1, asked = !this.grim; planned.runs++; const worth = (v: number) => (lives < 1 ? (v + 1) * (lives + (1 - lives) * GRIM) - 1 : v);
    for (let n = 0; ; n++) {
      s = x.s; if (s.turn !== day) { if (s.turnPlayerId === whose && line?.then) stop++; day = s.turn; whose = s.turnPlayerId; } // an extra turn is not one of the turns looked ahead
      if (s.phase === "finished") return { points, v: s.winner === null ? 0 : s.winner === viewer ? (s.turn > turn ? worth(1) : 1) : -1, now: s.winner === viewer && s.turn === turn };
      const mine = s.activePlayer === viewer, { d, off } = (x.of ??= offers(s, this.net, mine ? this.own : theirs));
      if (!d) { x = this.go(x, off[0]!); continue; }
      if (!asked && !mine && s.turn > turn && s.turnPlayerId === s.activePlayer && s.phase === "main" && !s.pendingEffect) { asked = true; try { lives = resist(s, s.activePlayer, getLegalActions(s, s.activePlayer), (this.grim!.probe ??= new Probe(ready(s, viewer), s.activePlayer))); planned.grim++; if (lives < 1) planned.dead++; } catch { /* not counted */ } }
      const says = async () => { const r = await (x.says ??= this.score(d)); if (hint && mine && s.turn === turn) return this.spent(hint(r.probs, off, s, viewer), off, s, viewer); return mine ? this.spent(this.mind?.odds ? this.mind.odds(r.probs, off, s, viewer) : r.probs, off, s, viewer) : r.probs; };
      const tells = async () => { const z = this.opt.calm ? calm(s) : s, t = z === s ? undefined : offers(z, this.net, mine ? this.own : theirs).d; if (t) { const v = (await (x.rests ??= (this.net.eye ?? this.net).score(t))).value; return (mine ? v : -v) - (this.mind?.toll?.(s, viewer) ?? 0); }
        const v = (await (this.net.eye ? (x.ends ??= this.net.eye.score(d)) : (x.says ??= this.score(d)))).value; return (mine ? v : -v) - (this.mind?.toll?.(s, viewer) ?? 0); };
      if (lam !== undefined && early === undefined && s.turn > turn && s.turn < stop) early = await tells(); // with `lam`: the forecast when my turn has ended counts too, the last one weighs `lam`
      if (s.turn >= stop || n > 150 * ahead) { const v = await tells(); return { points, v: worth(early === undefined || lam === undefined ? v : (1 - lam) * early + lam * v) }; }
      let a: LegalAction | undefined;
      if (mine && s.turnPlayerId === viewer) {
        // Something else here, by the network's odds flattened; the rest of the plan stays, so a move brought forward is simply not made again later.
        if (twist && s.turn === turn && points.length === twist.at) { const p = await says(), was = left[0]?.key, w = off.map((x, i) => (keyOf(s, x) === was ? 0 : Math.sqrt(Math.max(p[i]!, 1e-4)))); let z = twist.rng.unit() * w.reduce((x, y) => x + y, 0), i = 0; while (i < off.length - 1 && (z -= w[i]!) > 0) i++; a = off[i]!; twist = undefined; if (s.phase !== "main" || s.pendingEffect) left.shift(); }
        if (first && !a) { a = off.find((x) => bare(x) === bare(first!)); first = undefined; }
        if (!a && told.length && s.turn === turn && s.pendingEffect && !s.activeAttack && (a = off.find((x) => bare(x) === told[0]))) told.shift();
        if (!a && march && s.turn === turn && s.phase === "main" && !s.pendingEffect) a = march.next(off, viewer, s) ?? (line!.then && !thrown && (a = off.find((x) => x.type === "play-card" && s.players[viewer].hand.some((h) => h.instanceId === x.cardInstanceId && h.cardNumber === line!.then))) && (thrown = true) ? a : undefined) ?? (line!.stop ? off.find((x) => x.type === "pass") : undefined);
        const keys = left.length ? new Map(off.map((x) => [keyOf(s, x), x])) : undefined;
        // An option that is not there (another card was drawn, a target is gone) is left out of the plan; a question the plan did not expect is answered by the network.
        if (!a && keys) { if (s.phase === "main" && !s.pendingEffect) { while (left.length && !(a = keys.get(left[0]!.key))) left.shift();
          // The plan ends the turn, but with other cards in hand than when it was made (a search found something else): the network goes on from here.
          if (a?.type === "pass" && this.opt.fresh && left[0]!.hand !== undefined && left[0]!.hand !== handOf(s, viewer)) { a = undefined; left = []; planned.fresh++; } else if (a) left.shift(); } else if ((a = keys.get(left[0]!.key))) left.shift(); }
      }
      if (!a) { const p = await says(); let i = 0; if (rng && mine) { let z = rng.unit(); while (i < off.length - 1 && (z -= p[i]!) > 0) i++; } else for (let j = 1; j < p.length; j++) if (p[j]! > p[i]!) i = j; a = off[i]!; }
      if (mine) points.push({ hand: handOf(s, viewer), seen: (x.seen ??= table(s, viewer, off)), key: keyOf(s, a), like: this.mind?.like?.(s, viewer, off)?.(a) ?? 0 }); x = this.go(x, a);
    }
  }
  /** The second look (`look`): what is left of a plan against the network's own way from here, in `n` new positions, to the end of the opponent's turn. False when the plan does not win there. */
  private async holds(points: readonly Point[], viewer: PlayerId, n: number, world: () => { z: GameState; list: List } | undefined): Promise<boolean> {
    const t0 = performance.now(); planned.looked++;
    const d = (await Promise.all(Array.from({ length: n }, async () => { const x = world(); if (!x) return; const r = await Promise.all([points, undefined].map((q) => this.run(x.z, viewer, x.list, q, undefined, undefined, undefined, 2, undefined, 0.7).catch(() => undefined))); return r[0] && r[1] ? r[0].v - r[1].v : undefined; }))).filter((x): x is number => x !== undefined);
    const ok = d.length < 2 || d.reduce((a, b) => a + b, 0) > 0; if (!ok) planned.undone++; planned.lookms += performance.now() - t0; return ok;
  }
  /** New positions of what the player cannot see, for a look outside a search. */
  private deals(s: GameState, viewer: PlayerId, legal: LegalAction[], seed: string, guess: HandGuess | undefined) {
    const foe = s.players[viewer === "p1" ? "p2" : "p1"], k = knowledge(s, viewer, legal, recallOf(this.opt.recall)), w = listWeights(foe.leaderCardNumber, k.seen); let m = 0;
    return () => { try { const z = imagine(s, viewer, legal, `${seed}/${s.revision}/look/${m++}`, k, w, guess), f = z.players[viewer === "p1" ? "p2" : "p1"], list: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) list[c.cardNumber] = (list[c.cardNumber] ?? 0) + 1; return { z, list }; } catch { return; } };
  }
  /** The same ways in new positions; nothing when none could be played on. */
  private async again(ways: Way[], viewer: PlayerId, n: number, ahead: number, world: () => { z: GameState; list: List } | undefined): Promise<number[][] | undefined> {
    const got = (await few(n, this.grim ? WIDE : n, async () => { const x = world(); if (!x) return; const r = await Promise.all(ways.map((y) => this.run(x.z, viewer, x.list, y.kill ? undefined : y.points, y.kill?.open, undefined, y.kill?.line, ahead, undefined, undefined, y.kill?.say).catch(() => undefined))); return r.every((y) => y) ? r.map((y) => y!.v) : undefined; })).filter((x) => x !== undefined);
    return got.length > 1 ? ways.map((_, i) => got.map((v) => v[i]!)) : undefined;
  }
  /** On with the network's favourite moves until the player has a free choice in the main phase again. */
  private async settle(s: GameState, viewer: PlayerId, theirs: List): Promise<GameState> {
    for (let n = 0; n < 40 && s.phase !== "finished" && (s.phase !== "main" || s.pendingEffect || s.activePlayer !== viewer); n++) { const { d, off } = offers(s, this.net, s.activePlayer === viewer ? this.own : theirs); if (!d) { s = step(s, off[0]!); continue; } const p = (await this.net.score(d)).probs; s = step(s, off[p.indexOf(Math.max(...p))]!); }
    return s;
  }
  /** Where my own effects can lead from here, with the answers given on the way: only places where I can act freely in the main phase of this turn. */
  private leads(s: GameState, viewer: PlayerId, turn: number): { s: GameState; say: string[] }[] {
    const out: { s: GameState; say: string[] }[] = []; let next: typeof out = [{ s, say: [] }], n = 0; const most = this.opt.branch * 4;
    while (next.length && out.length < this.opt.branch && n < most) { const now = next; next = []; for (const x of now) {
      if (x.s.phase !== "main" || x.s.turn !== turn || x.s.activePlayer !== viewer || x.s.activeAttack) continue; if (!x.s.pendingEffect) { if (out.length < this.opt.branch) out.push(x); continue; }
      for (const a of getLegalActions(x.s, viewer)) { if (n++ >= most) break; try { next.push({ s: step(x.s, a), say: [...x.say, bare(a)] }); } catch { /* not an answer */ } } } }
    return out;
  }
  /** Lines that may win this turn, best first by the sum on powers: the attacks as they stand, and first a card or an effect that improves them. */
  private async strikes(s: GameState, viewer: PlayerId, theirs: List, b: Belief, d: any, off: LegalAction[]): Promise<Try[]> {
    if (this.opt.branch && s.pendingEffect) { // an effect waits: which answer opens a win?
      const out: Try[] = []; for (const x of this.leads(s, viewer, s.turn)) { const l = look(x.s, viewer, b, 32), a = l && off.find((y) => bare(y) === x.say[0]); if (a) out.push({ action: a, before: true, line: l, say: x.say.slice(1) }); } return out.sort((x, y) => y.line.p - x.line.p || y.line.asks - x.line.asks).slice(0, 6);
    }
    const all = getLegalActions(s, viewer); // `off` has two equal cards once, and they are two attackers
    if (!enough(front(s, viewer, all, b.probe), this.opt.branch ? 2 : 1)) return []; const now = look(s, viewer, b, undefined, all, true), out: Try[] = [];
    for (const l of now ? [now, ...(now.more ?? [])] : []) { const a = new March(l).next(off, viewer, s); if (a) out.push({ action: a, before: false, line: l }); }
    const probs = (await this.net.score(d)).probs, ready = off.map((x, i) => [x, probs[i]!] as const).filter(([x]) => x.type === "play-card" || x.type === "activate-main").sort((x, y) => y[1] - x[1]).slice(0, 6);
    await Promise.all(ready.map(async ([x]) => { try { if (this.opt.branch) { for (const y of this.leads(step(s, x), viewer, s.turn)) { const l = look(y.s, viewer, b, 16); if (l) out.push({ action: x, before: true, line: l, say: y.say }); } return; }
      const t = await this.settle(step(s, x), viewer, theirs); if (t.phase === "finished" || t.turnPlayerId !== viewer || t.turn !== s.turn) return; const l = look(t, viewer, b, 16); if (l) out.push({ action: x, before: true, line: l }); } catch { /* not a way */ } }));
    // A card or an effect first only if it makes the win better than the attacks alone, both asked against the same 16 hands: if not, it would be spent for nothing, and an effect with no limit again and again.
    const bare16 = now && out.some((x) => x.before) ? look(s, viewer, b, 16, all) : undefined, worth = bare16 ? out.filter((x) => !x.before || x.line.p > bare16.p || x.line.asks > bare16.asks) : out;
    return worth.sort((x, y) => y.line.p - x.line.p || y.line.asks - x.line.asks).slice(0, 9);
  }
  /** The same lines played for real on the engine, against hands and Life cards that may be there, Triggers and effects included: how often each one ends the game. */
  private async prove(tries: Try[], off: LegalAction[], viewer: PlayerId, world: (m: number) => { z: GameState; list: List } | undefined, n: number): Promise<{ first: number; line: Line; before: boolean; say?: string[]; p: number } | undefined> {
    let left = tries.map((t) => ({ ...t, first: off.findIndex((a) => bare(a) === bare(t.action)), won: 0, of: 0 })).filter((t) => t.first >= 0), m = 0;
    for (const [part, keep] of [[0.25, 3], [1, 1]] as const) { const upTo = Math.ceil(n * part);
      await Promise.all(Array.from({ length: upTo - m }, async (_, i) => { const x = world(5000 + m + i); if (!x) return; await Promise.all(left.map(async (t) => { const r = await this.run(x.z, viewer, x.list, undefined, t.before ? off[t.first] : undefined, undefined, t.line, undefined, undefined, undefined, t.say).catch(() => undefined); if (r) { t.of++; if (r.now) t.won++; } })); })); m = upTo;
      left.sort((a, b) => b.won / Math.max(1, b.of) - a.won / Math.max(1, a.of) || b.line.p - a.line.p); left = left.slice(0, keep); if (left[0] && left[0].won === left[0].of && left[0].of >= 8) n = Math.min(n, 16);
    }
    const b = left[0]; return b && b.of ? { first: b.first, line: b.line, before: b.before, ...(b.say ? { say: b.say } : {}), p: b.won / b.of } : undefined;
  }
  /** The network's best answer among those that do not throw a counter away. */
  private async sober(s: GameState, legal: LegalAction[], a: LegalAction): Promise<LegalAction> {
    const me = s.activePlayer, { d, off } = offers(s, this.net, this.own), fine = off.filter((x) => !absurd(s, me, legal, x)); if (!d || !fine.length) return a;
    const r = await this.odds(s, me, d, off); planned.sober++; return fine.reduce((x, y) => (r.probs[off.indexOf(y)]! > r.probs[off.indexOf(x)]! ? y : x));
  }
  /** A win this turn whatever the opponent holds: its first move, and the DON!! it gives are then given one after the other. Looked for again after every answer. */
  private async certain(s: GameState, seed: string, guess: HandGuess | undefined, legal: LegalAction[], viewer: PlayerId, d: any, off: LegalAction[]): Promise<LegalAction | undefined> {
    if (!enough(front(s, viewer, legal), 1)) return; if (this.opt.hand && !guess) { const r = await this.net.score(d); if (r.feat) guess = this.net.hands?.guess(r.feat); }
    const deal = this.deals(s, viewer, legal, `${seed}/win`, guess), zs: { z: GameState; list: List }[] = [], more = (n: number) => { for (let i = 0; i < n; i++) { const x = deal(); if (x) zs.push(x); } return Belief.from(zs.map((x) => x.z), viewer); }, few = more(4); if (!zs.length) return;
    const first = (await this.strikes(zs[0]!.z, viewer, zs[0]!.list, few, d, off)).filter((t) => t.line.p === 1); if (!first.length) return;
    const b = more(this.opt.win - 4), tries = (await this.strikes(zs[0]!.z, viewer, zs[0]!.list, b, d, off)).filter((t) => t.line.p >= CERTAIN); if (!tries.length) return;
    const hit = await this.prove(tries, off, viewer, () => deal(), 24); if (!hit || hit.p < CERTAIN) return; planned.certain++; this.sure = true; this.plan = []; this.left = undefined;
    const a = off[hit.first]!; if (!hit.before && a.type === "attach-don") { const on = new March(hit.line); on.next(off, viewer, s); this.march = { on, turn: s.turn }; } return a;
  }
  async choose(s: GameState, seed: string, guess?: HandGuess, legal: LegalAction[] = getLegalActions(s, s.activePlayer)): Promise<LegalAction> {
    this.sure = false; const me = s.activePlayer; let a = await this.pick(s, seed, guess, legal); if (s.turnPlayerId !== me || !ONCE.has(s.players[me].leaderCardNumber) || !byLeader(a, me)) return a;
    if (this.used === s.turn && !this.sure) { const { d, off } = offers(s, this.net, this.own); this.plan = []; this.left = undefined; if (d) { const p = (await this.odds(s, me, d, off)).probs; let b = -1; off.forEach((x, i) => { if (!byLeader(x, me) && (b < 0 || p[i]! > p[b]!)) b = i; }); if (b >= 0) { planned.twice++; a = off[b]!; } } }
    if (byLeader(a, me)) this.used = s.turn; return a;
  }
  private async pick(s: GameState, seed: string, guess: HandGuess | undefined, legal: LegalAction[]): Promise<LegalAction> {
    this.heard.clear(); let a = await this.first(s, seed, guess, legal); if (this.opt.neat && s.turnPlayerId !== s.activePlayer && WASTE.has(absurd(s, s.activePlayer, legal, a) ?? "")) a = await this.sober(s, legal, a); if (!this.opt.effect || !s.pendingEffect || s.turnPlayerId !== s.activePlayer || s.phase === "mulligan") return a;
    const b = await this.weigh(s, seed, a, guess, legal).catch(() => a); if (b !== a) { this.plan = []; planned.turned++; } return b;
  }
  /** An option of an effect against the others, three turns ahead: the best other one is chosen in some imagined positions and has to be better by 2 points of win chance in new ones. */
  private async weigh(s: GameState, seed: string, a: LegalAction, guess: HandGuess | undefined, legal: LegalAction[]): Promise<LegalAction> {
    const viewer = s.activePlayer, { d, off } = offers(s, this.net, this.own), n = this.opt.effect; if (!d) return a; const root = await this.odds(s, viewer, d, off), at = off.findIndex((x) => bare(x) === bare(a)), order = off.map((_, i) => i).sort((x, y) => root.probs[y]! - root.probs[x]!); if (at < 0 || (order[0] === at && root.probs[at]! >= this.opt.sure)) return a;
    const tried = [at, ...order.filter((i) => i !== at && root.probs[i]! >= 0.01).slice(0, 5)]; if (tried.length < 2) return a; planned.effects++; if (this.opt.hand && root.feat) guess ??= this.net.hands?.guess(root.feat);
    const foe = s.players[viewer === "p1" ? "p2" : "p1"], k = knowledge(s, viewer, legal, recallOf(this.opt.recall)), w = listWeights(foe.leaderCardNumber, k.seen), rest = [...this.plan];
    const look = async (which: number[], from: number, to: number) => { const sum = which.map(() => 0); let had = 0; await Promise.all(Array.from({ length: to - from }, async (_, j) => { try { const z = imagine(s, viewer, legal, `${seed}/${s.revision}/effect/${from + j}`, k, w, guess), f = z.players[viewer === "p1" ? "p2" : "p1"], list: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) list[c.cardNumber] = (list[c.cardNumber] ?? 0) + 1;
      const v = await Promise.all(which.map((i) => this.run(z, viewer, list, rest, off[i], undefined, undefined, 3))); had++; v.forEach((x, i) => { sum[i]! += x.v; }); } catch { /* not a position to play on */ } })); return had ? sum.map((x) => x / had) : undefined; };
    const one = await look(tried, 0, n); if (!one) return a; let b = 1; for (let i = 2; i < tried.length; i++) if (one[i]! > one[b]!) b = i; if (one[b]! <= one[0]!) return a;
    const two = await look([at, tried[b]!], n, 3 * n); return two && two[1]! - two[0]! > 0.04 ? off[tried[b]!]! : a;
  }
  /** Keep this opening hand? Both answers are played to the end of the game, on the same redealt cards. */
  private async opening(s: GameState, seed: string, legal: LegalAction[]): Promise<LegalAction | undefined> {
    const me = s.activePlayer, keep = legal.find((x) => x.type === "mulligan-decision" && x.decision === "keep"), change = legal.find((x) => x.type === "mulligan-decision" && x.decision !== "keep"); if (!keep || !change) return;
    const k = knowledge(s, me, legal), w = listWeights(s.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen), d: number[] = []; planned.opened++;
    const deal = async (from: number, to: number) => { await Promise.all(Array.from({ length: to - from }, async (_, i) => { try { const z = imagine(s, me, legal, `${seed}/open/${from + i}`, k, w), v = await Promise.all([keep, change].map((q) => follow(this.net, z, q, me, this.own, 999, 1500))); d.push(v[0]! - v[1]!); } catch { /* a position the engine cannot play on */ } })); };
    const n = this.opt.open; await deal(0, n); if (d.length < 2) return; const mean = () => d.reduce((a, b) => a + b, 0) / d.length; if (Math.abs(mean()) < 2.8 / Math.sqrt(d.length)) await deal(n, 3 * n);
    const { d: t, off } = offers(s, this.net, this.own), p = t ? (await this.net.score(t)).probs : undefined, q = p ? p[off.findIndex((x) => x.actionId === keep.actionId)] ?? 0.5 : 0.5; // as many games' worth of the network's own opinion as 12 redeals, no more
    const a = mean() * d.length + 12 * 0.2 * (2 * q - 1) >= 0 ? keep : change; if ((a === keep) !== q >= 0.5) planned.dealt++; return a;
  }
  private async first(s: GameState, seed: string, guess: HandGuess | undefined, legal: LegalAction[]): Promise<LegalAction> {
    const viewer = s.activePlayer, o = this.opt; if (s.turnPlayerId !== viewer || s.phase === "mulligan") {
      this.plan = []; if (s.phase === "mulligan" && o.open) { const a = await this.opening(s, seed, legal); if (a) return a; }
      const g = o.gworlds || o.gturns || o.gmore || o.gbeta ? { ...o, worlds: o.gworlds || o.worlds, turns: o.gturns || o.turns, more: o.gmore || o.more, beta: o.gbeta || o.beta } : o; const t = await think(this.net, s, this.own, seed, g, guess, legal, this.mind); if (this.diary && t.got && t.root) { let f = 0; t.root.probs.forEach((x, i) => { if (x > t.root!.probs[f]!) f = i; }); this.note(f, t.offered.indexOf(t.action), t.got.get(f) ?? [], [...t.got].filter(([i]) => i !== f)); } return t.action;
    }
    const { d, off } = offers(s, this.net, this.own); if (!d) return off[0]!;
    if (this.march) { const m = this.march, a = m.turn === s.turn && s.phase === "main" && !s.pendingEffect ? m.on.next(off, viewer, s) : undefined; if (a?.type !== "attach-don") this.march = undefined; if (a) return a; }
    if (o.win > 0 && s.phase === "main" && !s.pendingEffect && !s.activeAttack) { const a = await this.certain(s, seed, guess, legal, viewer, d, off).catch(() => undefined); if (a) return a; }
    // With `branch`, a plan is not followed blindly through an effect whose answer may open a win: it is weighed again, beside the plan.
    const opens = o.kill > 0 && o.branch > 0 && s.phase === "main" && !!s.pendingEffect && !s.activeAttack && off.length > 1 && this.leads(s, viewer, s.turn).some((x) => enough(front(x.s, viewer, getLegalActions(x.s, viewer))));
    if (opens && this.plan.length) { this.left = { points: this.plan, turn: s.turn }; this.plan = []; }
    if (this.plan.length) { const next = this.plan.shift()!; if (next.seen === table(s, viewer, off)) { const a = off.find((x) => keyOf(s, x) === next.key);
      if (a && o.look) { const r = await this.odds(s, viewer, d, off); let f = 0; r.probs.forEach((x, j) => { if (x > r.probs[f]!) f = j; }); if (off[f] !== a && !(await this.holds([next, ...this.plan], viewer, o.look, this.deals(s, viewer, legal, seed, guess ?? (o.hand && r.feat ? this.net.hands?.guess(r.feat) : undefined))))) { this.plan = []; return off[f]!; } }
      if (a) { planned.followed++; return a; } } this.left = { points: [next, ...this.plan], turn: s.turn }; this.plan = []; }
    const root = await this.odds(s, viewer, d, off), order = off.map((_, i) => i).sort((a, b) => root.probs[b]! - root.probs[a]!); const near = o.kill > 0 && s.phase === "main" && (s.pendingEffect ? opens : enough(front(s, viewer, legal), o.branch ? 2 : 1));
    const close = o.end > 0 && (s.phase === "main" || !!s.pendingEffect) && s.turnPlayerId === viewer && Math.min(s.players.p1.life.length, s.players.p2.life.length) <= END; this.grim = close ? {} : undefined; const second = o.second * (close ? o.end : 1), third = o.third * (close ? o.end : 1);
    if (!near && root.probs[order[0]!]! >= (close ? 0.999 : o.sure)) return off[order[0]!]!;
    planned.searches++; if (o.hand && root.feat) guess ??= this.net.hands?.guess(root.feat); const foe = s.players[viewer === "p1" ? "p2" : "p1"], k = knowledge(s, viewer, legal, recallOf(o.recall)), w = listWeights(foe.leaderCardNumber, k.seen);
    const dealt = new Map<number, { z: GameState; list: List } | undefined>(), world = (m: number) => { if (!dealt.has(m)) dealt.set(m, deal(m)); return dealt.get(m); }, deal = (m: number) => { try { const z = imagine(s, viewer, legal, `${seed}/${s.revision}/${m}`, k, w, guess), f = z.players[viewer === "p1" ? "p2" : "p1"], list: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) list[c.cardNumber] = (list[c.cardNumber] ?? 0) + 1; return { z, list }; } catch { return; } };
    let ways: Way[] = [], m = 0; const names = off.map((a) => keyOf(s, a));
    while (!ways.length && m < 6) { // all the ways, in the same imagined position
      const x = world(m++); if (!x) continue; const firsts = order.filter((i, j) => j < 1 || (j < o.moves && root.probs[i]! >= o.floor));
      const hinted = new Set<Point[]>(), got = await Promise.all([...firsts.map((i) => this.run(x.z, viewer, x.list, undefined, off[i])), ...((o.carry || opens) && this.left?.turn === s.turn ? [this.run(x.z, viewer, x.list, this.left.points, undefined).then((g) => { planned.carried++; return g; })] : []), ...Array.from({ length: o.ways }, (_, j) => this.run(x.z, viewer, x.list, undefined, undefined, new Rng(`${seed}/${s.revision}/way/${j}`))), ...Array.from({ length: o.hints }, (_, j) => this.mind?.hint?.(j)).filter((h) => h !== undefined).map((h) => this.run(x.z, viewer, x.list, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, h).then((g) => { planned.hinted++; hinted.add(g.points); return g; }))].map((q) => q.catch(() => undefined)));
      const had = new Set<string>(); for (const g of got) if (g?.points.length) { const id = g.points.map((p) => p.key).join(">"), first = names.indexOf(g.points[0]!.key); if (first >= 0 && !had.has(id)) { had.add(id); if (hinted.has(g.points)) this.fresh++; ways.push({ points: g.points, v: [g.v], first, ...(hinted.has(g.points) ? { hint: true } : {}) }); } }
    }
    if (!ways.length) return off[order[0]!]!;
    // A win worked out on the powers joins the other ways, and is judged as they are: played on the engine, in positions of its own.
    let belief: Belief | undefined;
    if (near) {
      const zs = Array.from({ length: o.kill }, (_, i) => { try { return imagine(s, viewer, legal, `${seed}/${s.revision}/kill/${i}`, k, w, guess); } catch { return; } }).filter((z) => z !== undefined), x = world(0); belief = Belief.from(zs, viewer, s.pendingEffect && zs[0] ? this.leads(zs[0], viewer, s.turn)[0]?.s : undefined);
      const tries = x ? (await this.strikes(x.z, viewer, x.list, belief, d, off).catch(() => [])).filter((t) => t.line.p > 0) : [], hit = tries.length ? await this.prove(tries, off, viewer, world, 32) : undefined; this.said = hit && { powers: tries[0]!.line.p, engine: hit.p, asks: hit.line.asks };
      if (hit && hit.p >= o.force) { planned.strikes++; const a = off[hit.first]!; if (!hit.before && a.type === "attach-don") { const on = new March(hit.line); on.next(off, viewer, s); this.march = { on, turn: s.turn }; } return a; }
      if (hit && hit.p >= (o.last ? 0.02 : 0.05)) { const g = await this.run(x!.z, viewer, x!.list, undefined, hit.before ? off[hit.first] : undefined, undefined, hit.line, undefined, undefined, undefined, hit.say).catch(() => undefined); if (g?.points.length) { planned.kills++; ways.push({ points: g.points, v: [g.v], first: hit.first, kill: hit.before ? { ...hit, open: off[hit.first]! } : hit }); } }
      if (!ways.some((y) => y.kill) && root.probs[order[0]!]! >= o.sure) return off[order[0]!]!;
    }
    // Near the end: the same attacks with 0, 1, 2... DON!! kept for the opponent's turn stand beside the other ways (the network's odds hardly ever stop giving DON!! in time).
    const keeps: Way[] = []; if (close && s.phase === "main" && !s.pendingEffect) {
      const zs = Array.from({ length: 64 }, (_, i) => { try { return imagine(s, viewer, legal, `${seed}/${s.revision}/keep/${i}`, k, w, guess); } catch { return; } }).filter((z) => z !== undefined), b = Belief.from(zs, viewer), f = front(s, viewer, legal, b.probe), x = world(0);
      // And: attack with what is there, then play one of the dearest cards of the hand (the 10-cost Luffy OP05-119 without its partner was hardly ever tried).
      if (x) for (const n of [...new Set(s.players[viewer].hand.map((c) => c.cardNumber))].map((n) => [n, (cardRegistry.get(n) as any)] as const).filter(([, c]) => c?.category === "character" && c.cost >= 5 && c.cost <= s.players[viewer].activeDon.length).sort((a, b) => b[1].cost - a[1].cost).slice(0, 3).map(([n]) => n)) {
        const order = f.swings.filter((y) => y.over >= 0 && !y.again).sort((a, b) => b.over - a.over), line: Line = { order, give: order.map(() => 0), p: 0, asks: 0, then: n }, a = (order.length ? new March(line).next(off, viewer, s) : undefined) ?? off.find((y) => y.type === "play-card" && s.players[viewer].hand.some((c) => c.instanceId === y.cardInstanceId && c.cardNumber === n)), first = a ? off.indexOf(a) : -1; if (first < 0) continue;
        const hit = { first, line, before: false, p: 0 }, g = await this.run(x.z, viewer, x.list, undefined, undefined, undefined, line).catch(() => undefined); if (g) keeps.push({ points: g.points, v: [g.v], first, kill: hit });
      }
      // And: a cheap card first (a search may find what the turn needs), then on as the network goes.
      const cheap = new Set<string>(); if (x) for (const [i, y] of off.entries()) if (y.type === "play-card") { const n = s.players[viewer].hand.find((c) => c.instanceId === y.cardInstanceId)?.cardNumber; if (!n || cheap.has(n) || cheap.size > 2 || ((cardRegistry.get(n) as any)?.cost ?? 9) > 2) continue; cheap.add(n); const g = await this.run(x.z, viewer, x.list, undefined, y).catch(() => undefined); if (g?.points.length) keeps.push({ points: g.points, v: [g.v], first: i, start: n }); }
      if (x && enough(f)) { const h = b.holds(s, viewer, 64), had = new Set<string>(); for (let c = 0; c <= Math.min(5, f.don); c++) { const line = solve({ ...f, don: f.don - c }, h); if (!line) continue; line.stop = true; const a = new March(line).next(off, viewer, s), first = a ? off.indexOf(a) : -1, id = line.order.map((y, i) => `${y.id}${y.again ?? ""}${line.give[i]}`).join(); if (first < 0 || had.has(id)) continue; had.add(id); const hit = { first, line, before: false, p: line.p }, g = await this.run(x.z, viewer, x.list, undefined, undefined, undefined, line).catch(() => undefined); if (g) keeps.push({ points: g.points, v: [g.v], first, kill: hit }); } }
    }
    const base = ways[0]!, mean = (x: Way) => { const v = x.v.length > 1 ? x.v.slice(1) : x.v; return v.reduce((a, b) => a + b, 0) / v.length; }; // the first position chose the ways, so it does not judge them
    const worth = (x: Way) => Math.log(Math.max(root.probs[x.kill ? order[0]! : x.first]!, 1e-3)) + o.beta * Math.sqrt(Math.max(1, x.v.length - 1)) * mean(x);
    const all = ways, start = m, grown: Way[] = [];
    for (const [keep, worlds] of [[Math.ceil(ways.length / 2), second], [Math.ceil(ways.length / 4), third]] as const) {
      if (ways.length < 2) break;
      if (o.grow && m > start && !grown.length) { // new ways from the best ones, played in the position that chose the ways and in the ones that judged them
        const parents = [...ways].filter((y) => !y.kill).sort((a, b) => worth(b) - worth(a)).slice(0, 3), used = Array.from({ length: m - start }, (_, i) => start + i), zero = world(start - 1), had = new Set(all.map((y) => y.points.map((p) => p.key).join(">")));
        const got = zero ? await Promise.all(Array.from({ length: o.grow }, (_, j) => { const rng = new Rng(`${seed}/${s.revision}/grow/${j}`), from = parents[j % parents.length]!; return this.run(zero.z, viewer, zero.list, from.points, undefined, undefined, undefined, o.turns, { at: rng.int(from.points.length), rng }).catch(() => undefined); })) : [];
        for (const g of got) if (g?.points.length) { const id = g.points.map((p) => p.key).join(">"), first = names.indexOf(g.points[0]!.key); if (first >= 0 && !had.has(id)) { had.add(id); grown.push({ points: g.points, v: [g.v], first }); } }
        await Promise.all(used.map(async (i) => { const x = world(i); if (!x) return; const r = await Promise.all(grown.map((y) => this.run(x.z, viewer, x.list, y.points, undefined).catch(() => undefined))); grown.forEach((y, k) => { if (r[k]) y.v.push(r[k]!.v); }); }));
        const full = Math.max(...ways.map((y) => y.v.length)); ways = [...ways, ...grown.filter((y) => y.v.length === full)]; planned.grown += grown.length;
      }
      ways = [...ways].sort((a, b) => worth(b) - worth(a)).slice(0, Math.max(2, keep)); if (!ways.includes(base)) ways.push(base); const kill = all.find((y) => y.kill); if (kill && !ways.includes(kill)) ways.push(kill);
      await few(worlds, close ? WIDE : worlds, async () => { const x = o.grow ? world(m++) : deal(m++); if (!x) return; /* `grow` plays new ways in them again */ const r = await Promise.all(ways.map((y) => (y.kill ? this.run(x.z, viewer, x.list, undefined, y.kill.before ? off[y.first] : undefined, undefined, y.kill.line, undefined, undefined, undefined, y.kill.say) : this.run(x.z, viewer, x.list, y.points, undefined)).catch(() => undefined))); if (r.every((y) => y)) ways.forEach((y, i) => y.v.push(r[i]!.v)); });
    }
    if (keeps.length) { // to the end of my next turn, in new positions: does it end now, do I live, do I win then?
      const top = [...ways].sort((a, b) => worth(b) - worth(a)).slice(0, 3), all = [...top, ...keeps], v = await this.again(all, viewer, 8 * o.end, o.far, () => deal(m++));
      if (v) { const avg = v.map((x) => x.reduce((a, b) => a + b, 0) / x.length), i = avg.indexOf(Math.max(...avg)), best = all[i]!; planned.last++; this.sums = all.map((y, j) => ({ ...(y.start ? { start: y.start } : {}), ...(y.kill?.line.then ? { then: y.kill.line.then } : {}), don: y.kill ? y.kill.line.give.reduce((a, b) => a + b, 0) : -1, v: Math.round(100 * avg[j]!) })); const a = off[best.first]!; if (best.first !== order[0]) planned.changed++;
        if (best.kill) { this.plan = []; const on = new March(best.kill.line); on.next(off, viewer, s); if (a.type === "attach-don") this.march = { on, turn: s.turn }; } else this.plan = best.points.slice(1); return a; }
    }
    if (o.late && ways.length > 1) { // the opponent's answer counts too
      ways = [...ways].sort((a, b) => worth(b) - worth(a)).slice(0, 3); if (!ways.includes(base)) ways.push(base); const v = await this.again(ways, viewer, o.late, 2, () => deal(m++)); if (v) ways.forEach((y, i) => { y.v = [y.v[0]!, ...v[i]!]; });
    }
    if (o.proof && ways.length > 1) { const top = ways.reduce((a, b) => (worth(b) > worth(a) ? b : a)); if (!top.kill && top.first !== base.first) { const v = await this.again([base, top], viewer, o.proof, o.late ? 2 : o.turns, () => deal(m++)); if (v) { base.v = [base.v[0]!, ...v[0]!]; top.v = [top.v[0]!, ...v[1]!]; ways = [base, top]; if (worth(base) >= worth(top)) planned.kept++; } } }
    const last = (x: Way) => worth(x) - (o.doubt && x !== base && !x.kill ? o.beta * o.doubt * swing(x.v.slice(1), base.v.slice(1)) : 0);
    let best = ways.reduce((a, b) => (last(b) > last(a) ? b : a)); if (this.mind?.like && !best.kill) { const rest = ways.filter((y) => !y.kill); best = rest[pick(rest.map(last), rest.map((y) => y.points.reduce((n, p) => n + p.like, 0)), this.mind.near)]!; }
    if (o.last && ways.some((y) => y.kill) && ways.some((y) => !y.kill)) { // all in now, or the best other way? To the end of the match
      const all = ways.find((y) => y.kill)!, calm = ways.filter((y) => !y.kill).reduce((a, b) => (worth(b) > worth(a) ? b : a)), v = await this.again([calm, all], viewer, o.last, 60, () => deal(m++));
      if (v) { const d = v[1]!.map((x, i) => x - v[0]![i]!), sum = d.reduce((a, b) => a + b, 0); planned.judged++; if (sum !== 0) { const to = sum > 0 ? all : calm; if (to !== best) planned.overruled++; best = to; } }
    }
    if (this.diary) { const by = new Map<number, Way>(); for (const y of all) if (y !== base && !y.kill && y.first !== base.first && y.v.length > 1) { const z = by.get(y.first); if (!z || y.v.length > z.v.length || (y.v.length === z.v.length && mean(y) > mean(z))) by.set(y.first, y); } if (!best.kill) this.note(order[0]!, best.first, base.v.slice(1), [...by].map(([i, y]) => [i, y.v.slice(1)] as const)); }
    if (o.look && !best.kill && best.first !== order[0] && !(await this.holds(best.points, viewer, o.look, () => world(m++)))) { this.plan = []; return off[order[0]!]!; }
    if (grown.includes(best)) planned.bred++; if (best.hint) { planned.took++; this.took++; } if (best.first !== order[0]) planned.changed++; if (best.kill) planned.strikes++; this.plan = best.kill ? [] : best.points.slice(1); /* the winning line is worked out again after every answer */ return off[best.first]!;
  }
}
