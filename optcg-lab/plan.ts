// Plans the whole turn: tries several complete ways to play it in one imagined position, keeps the best and tries them again in others, then follows the winner until something unexpected happens.
import { applyOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { Rng, imagine, knowledge, listWeights, type HandGuess, recallOf } from "./imagine.js";
import type { Score } from "./net-core.js"; import { DEFAULTS, follow, offers, pick, swing, think, type Mind, type SearchOptions } from "./search.js";
import type { Player } from "./net-core.js";
import { Belief, enough, front, look, March, type Line } from "./lethal.js";

export interface PlanOptions extends SearchOptions {
  /** ways drawn by chance from the network's odds, beyond its favourite one after each of the likeliest first moves */ ways: number;
  /** further imagined positions for the better half, then for the best quarter */ second: number; third: number;
  /** hands to work out a win this turn against (lethal.ts); 0 = never look for one */ kill: number; /** a win this likely is played without asking the network */ force: number;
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
  /** the way chosen for the turn is put in order before it is played, with the same moves and the same DON!!: an Event that only draws goes first, and attacks that owe nothing to the cards played this turn go before those cards. Attacks go first only if, in this many new positions, that does not come out worse by more than the noise. 0 = off */ tidy: number;
}
export const PLAN: PlanOptions = { ...DEFAULTS, beta: 40, floor: 0.03, sure: 0.97, moves: 4, worlds: 3, ways: 8, second: 2, third: 4, kill: 0, force: 2, branch: 0, last: 0, effect: 0, late: 0, proof: 0, carry: 0, open: 0, grow: 0, gworlds: 0, gturns: 0, gmore: 0, gbeta: 0, look: 0, calm: 0, hints: 0, tidy: 0 };
type List = Record<string, number>;
/** A choice of the player in a way to play the turn: what the table looked like, which option was taken, and how much the player likes it. */
interface Point { seen: string; key: string; like: number; /** a free move of the main phase of this turn: its type */ free?: string }
interface Way { points: Point[]; v: number[]; first: number; /** from a suggestion no other way matched */ hint?: true; /** the line that tries to end the game now */ kill?: { first: number; line: Line; before: boolean; say?: string[]; /** its first move, when that is a card or an answer */ open?: LegalAction } }
/** A way to win this turn: the first move, the answers to the effects it opens, then the attacks. */
interface Try { action: LegalAction; before: boolean; line: Line; say?: string[] }
export const planned = { searches: 0, followed: 0, changed: 0, runs: 0, kills: 0, strikes: 0, effects: 0, turned: 0, kept: 0, carried: 0, opened: 0, dealt: 0, grown: 0, bred: 0, /** ways from suggestions, and those played */ hinted: 0, took: 0, again: 0, /** turns put in order: draws, attacks; attacks left where they were */ drawn: 0, fronted: 0, stayed: 0, /** lines weighed to the end of the match, and choices that changed */ judged: 0, overruled: 0, /** second looks, changes they undid, their milliseconds */ looked: 0, undone: 0, lookms: 0 };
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
  /** The network's odds; the player's own go through its plans. */
  private async odds(s: GameState, viewer: PlayerId, d: any, off: readonly LegalAction[]) { const r = await this.net.score(d); return this.mind?.odds && s.activePlayer === viewer ? { ...r, probs: this.mind.odds(r.probs, off, s, viewer) as any as typeof r.probs } : r; }
  /** Plays the turn to its end: along `plan` as long as it can be followed, then with the network's favourite moves, or by chance when `rng` is given. */
  private async run(s: GameState, viewer: PlayerId, theirs: List, plan: readonly Point[] | undefined, first: LegalAction | undefined, rng?: Rng, line?: Line, ahead = this.opt.turns, twist?: { at: number; rng: Rng }, lam?: number, say?: readonly string[], hint?: ReturnType<NonNullable<Mind["hint"]>>): Promise<{ points: Point[]; v: number; now?: boolean }> {
    const turn = s.turn, march = line && new March(line), stop = s.turn + ahead, points: Point[] = [], told = [...(say ?? [])]; let left = [...(plan ?? [])], x = this.spot(s), early: number | undefined; planned.runs++;
    for (let n = 0; ; n++) {
      s = x.s;
      if (s.phase === "finished") return { points, v: s.winner === null ? 0 : s.winner === viewer ? 1 : -1, now: s.winner === viewer && s.turn === turn };
      const mine = s.activePlayer === viewer, { d, off } = (x.of ??= offers(s, this.net, mine ? this.own : theirs));
      if (!d) { x = this.go(x, off[0]!); continue; }
      const says = async () => { const r = await (x.says ??= this.net.score(d)); if (hint && mine && s.turn === turn) return hint(r.probs, off, s, viewer); return mine && this.mind?.odds ? this.mind.odds(r.probs, off, s, viewer) : r.probs; };
      const tells = async () => { const z = this.opt.calm ? calm(s) : s, t = z === s ? undefined : offers(z, this.net, mine ? this.own : theirs).d; if (t) { const v = (await (x.rests ??= (this.net.eye ?? this.net).score(t))).value; return (mine ? v : -v) - (this.mind?.toll?.(s, viewer) ?? 0); }
        const v = (await (this.net.eye ? (x.ends ??= this.net.eye.score(d)) : (x.says ??= this.net.score(d)))).value; return (mine ? v : -v) - (this.mind?.toll?.(s, viewer) ?? 0); };
      if (lam !== undefined && early === undefined && s.turn > turn && s.turn < stop) early = await tells(); // with `lam`: the forecast when my turn has ended counts too, the last one weighs `lam`
      if (s.turn >= stop || n > 150 * ahead) { const v = await tells(); return { points, v: early === undefined || lam === undefined ? v : (1 - lam) * early + lam * v }; }
      let a: LegalAction | undefined;
      if (mine && s.turnPlayerId === viewer) {
        // Something else here, by the network's odds flattened; the rest of the plan stays, so a move brought forward is simply not made again later.
        if (twist && s.turn === turn && points.length === twist.at) { const p = await says(), was = left[0]?.key, w = off.map((x, i) => (keyOf(s, x) === was ? 0 : Math.sqrt(Math.max(p[i]!, 1e-4)))); let z = twist.rng.unit() * w.reduce((x, y) => x + y, 0), i = 0; while (i < off.length - 1 && (z -= w[i]!) > 0) i++; a = off[i]!; twist = undefined; if (s.phase !== "main" || s.pendingEffect) left.shift(); }
        if (first && !a) { a = off.find((x) => bare(x) === bare(first!)); first = undefined; }
        if (!a && told.length && s.turn === turn && s.pendingEffect && !s.activeAttack && (a = off.find((x) => bare(x) === told[0]))) told.shift();
        if (!a && march && s.turn === turn && s.phase === "main" && !s.pendingEffect) a = march.next(off, viewer);
        const keys = left.length ? new Map(off.map((x) => [keyOf(s, x), x])) : undefined;
        // An option that is not there (another card was drawn, a target is gone) is left out of the plan; a question the plan did not expect is answered by the network.
        if (!a && keys) { if (s.phase === "main" && !s.pendingEffect) { while (left.length && !(a = keys.get(left[0]!.key))) left.shift(); if (a) left.shift(); } else if ((a = keys.get(left[0]!.key))) left.shift(); }
      }
      if (!a) { const p = await says(); let i = 0; if (rng && mine) { let z = rng.unit(); while (i < off.length - 1 && (z -= p[i]!) > 0) i++; } else for (let j = 1; j < p.length; j++) if (p[j]! > p[i]!) i = j; a = off[i]!; }
      if (mine) points.push({ seen: (x.seen ??= table(s, viewer, off)), key: keyOf(s, a), like: this.mind?.like?.(s, viewer, off)?.(a) ?? 0, ...(s.turn === turn && s.turnPlayerId === viewer && s.phase === "main" && !s.pendingEffect && !s.activeAttack ? { free: a.type } : {}) }); x = this.go(x, a);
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
    const got = (await Promise.all(Array.from({ length: n }, async () => { const x = world(); if (!x) return; const r = await Promise.all(ways.map((y) => this.run(x.z, viewer, x.list, y.kill ? undefined : y.points, y.kill?.open, undefined, y.kill?.line, ahead, undefined, undefined, y.kill?.say).catch(() => undefined))); return r.every((y) => y) ? r.map((y) => y!.v) : undefined; }))).filter((x) => x !== undefined);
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
    if (!enough(front(s, viewer, off, b.probe), this.opt.branch ? 2 : 1)) return []; const now = look(s, viewer, b, undefined, off, true), out: Try[] = [];
    for (const l of now ? [now, ...(now.more ?? [])] : []) { const a = new March(l).next(off, viewer); if (a) out.push({ action: a, before: false, line: l }); }
    const probs = (await this.net.score(d)).probs, ready = off.map((x, i) => [x, probs[i]!] as const).filter(([x]) => x.type === "play-card" || x.type === "activate-main").sort((x, y) => y[1] - x[1]).slice(0, 6);
    await Promise.all(ready.map(async ([x]) => { try { if (this.opt.branch) { for (const y of this.leads(step(s, x), viewer, s.turn)) { const l = look(y.s, viewer, b, 16); if (l) out.push({ action: x, before: true, line: l, say: y.say }); } return; }
      const t = await this.settle(step(s, x), viewer, theirs); if (t.phase === "finished" || t.turnPlayerId !== viewer || t.turn !== s.turn) return; const l = look(t, viewer, b, 16); if (l) out.push({ action: x, before: true, line: l }); } catch { /* not a way */ } }));
    return out.sort((x, y) => y.line.p - x.line.p || y.line.asks - x.line.asks).slice(0, 9);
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
  /** An Event that only draws: nothing else on the table changes and no question is asked. */
  private draws(s: GameState, a: LegalAction, me: PlayerId): boolean {
    if (a.type !== "activate-main" || !s.players[me].hand.some((c) => c.instanceId === a.sourceInstanceId)) return false;
    try { const z = step(s, a), foe = me === "p1" ? "p2" : "p1", p = s.players[me], q = z.players[me], f = (x: GameState) => { const y = x.players[foe]; return [y.life.length, y.hand.length, y.trash.length, ...y.board.map((c) => `${c.instanceId}${c.rested}`)].join(); };
      return !z.pendingEffect && z.phase === "main" && z.activePlayer === me && q.hand.length >= p.hand.length && q.deck.length < p.deck.length && q.board.length === p.board.length && q.life.length === p.life.length && f(z) === f(s); } catch { return false; }
  }
  /** The same moves in a better order (`tidy`). */
  private async tidied(best: Way, s: GameState, viewer: PlayerId, off: LegalAction[], names: string[], world: () => { z: GameState; list: List } | undefined): Promise<Way> {
    const end = best.points.findIndex((p, i) => p.free === "pass" || (i > 0 && !p.free && best.points[i - 1]!.free === "pass")), upTo = end < 0 ? best.points.length : end, tail = best.points.slice(upTo), units: { points: Point[]; type: string }[] = []; if (!best.points[0]?.free) return best;
    for (const p of best.points.slice(0, upTo)) { const u = units.at(-1); if (!p.free) { u!.points.push(p); continue; } if (u?.type === "attach-don" && (p.free === "attach-don" || p.free === "attack")) { u.points.push(p); u.type = p.free; } else units.push({ points: [p], type: p.free }); }
    const same = (a: typeof units, b: typeof units) => a.every((u, i) => u === b[i]), flat = (l: typeof units) => [...l.flatMap((u) => u.points), ...tail], opts = new Map(off.map((a, i) => [names[i]!, a]));
    const draw = units.filter((u) => { const a = opts.get(u.points[0]!.key); return a && this.draws(s, a, viewer); }); let order = [...draw, ...units.filter((u) => !draw.includes(u))], from = best;
    const make = async (list: typeof units) => { const x = world(), first = names.indexOf(list[0]!.points[0]!.key); if (!x || first < 0) return; const g = await this.run(x.z, viewer, x.list, flat(list), undefined).catch(() => undefined); return g && g.points[0]?.key === list[0]!.points[0]!.key ? { points: g.points, v: best.v, first } as Way : undefined; };
    if (draw.length) { if (same(order, units)) return best; const w = await make(order); if (w) { planned.drawn++; return w; } return best; } // the rest of the turn is thought again with the new card in hand
    const last = order.map((u) => u.type).lastIndexOf("attack"), head = order.slice(0, last + 1); if (last < 0 || !head.some((u) => u.type === "play-card")) return from;
    const mine = s.players[viewer], here = new Set([`${viewer}-leader`, ...mine.board.map((c) => c.instanceId)]), able = new Set(getLegalActions(s, viewer).flatMap((a) => (a.type === "attack" ? [a.attackerInstanceId] : []))), hits = (u: (typeof units)[number]) => u.type === "attack" && [...here].some((id) => able.has(id) && u.points.some((p) => p.free === "attack" && p.key.includes(id)));
    const cut = head.findIndex((u) => u.type === "play-card"), move = head.slice(cut).filter(hits); if (!move.length) return from; order = [...head.slice(0, cut), ...move, ...head.slice(cut).filter((u) => !move.includes(u)), ...order.slice(last + 1)];
    const w = await make(order); if (!w) return from; const keys = new Set(w.points.map((p) => p.key)); if (order.some((u) => u.type !== "attach-don" && !keys.has(u.points[0]!.key))) return from; // a move got lost on the way
    const v = await this.again([from, w], viewer, this.opt.tidy, this.opt.turns, world); if (!v) return from; const d = v[1]!.map((x, i) => x - v[0]![i]!), m = d.reduce((a, b) => a + b, 0) / d.length, e = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, d.length - 1) / d.length);
    if (m + e < 0) { planned.stayed++; return from; } planned.fronted++; return w;
  }
  async choose(s: GameState, seed: string, guess?: HandGuess, legal: LegalAction[] = getLegalActions(s, s.activePlayer)): Promise<LegalAction> {
    const a = await this.first(s, seed, guess, legal); if (!this.opt.effect || !s.pendingEffect || s.turnPlayerId !== s.activePlayer || s.phase === "mulligan") return a;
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
    if (this.march) { const m = this.march, a = m.turn === s.turn && s.phase === "main" && !s.pendingEffect ? m.on.next(off, viewer) : undefined; if (a?.type !== "attach-don") this.march = undefined; if (a) return a; }
    // With `branch`, a plan is not followed blindly through an effect whose answer may open a win: it is weighed again, beside the plan.
    const opens = o.kill > 0 && o.branch > 0 && s.phase === "main" && !!s.pendingEffect && !s.activeAttack && off.length > 1 && this.leads(s, viewer, s.turn).some((x) => enough(front(x.s, viewer, getLegalActions(x.s, viewer))));
    if (opens && this.plan.length) { this.left = { points: this.plan, turn: s.turn }; this.plan = []; }
    if (this.plan.length) { const next = this.plan.shift()!; if (next.seen === table(s, viewer, off)) { const a = off.find((x) => keyOf(s, x) === next.key);
      if (a && o.look) { const r = await this.odds(s, viewer, d, off); let f = 0; r.probs.forEach((x, j) => { if (x > r.probs[f]!) f = j; }); if (off[f] !== a && !(await this.holds([next, ...this.plan], viewer, o.look, this.deals(s, viewer, legal, seed, guess ?? (o.hand && r.feat ? this.net.hands?.guess(r.feat) : undefined))))) { this.plan = []; return off[f]!; } }
      if (a) { planned.followed++; return a; } } this.left = { points: [next, ...this.plan], turn: s.turn }; this.plan = []; }
    const root = await this.odds(s, viewer, d, off), order = off.map((_, i) => i).sort((a, b) => root.probs[b]! - root.probs[a]!); const near = o.kill > 0 && s.phase === "main" && (s.pendingEffect ? opens : enough(front(s, viewer, off), o.branch ? 2 : 1));
    if (!near && root.probs[order[0]!]! >= o.sure) return off[order[0]!]!;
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
      if (hit && hit.p >= o.force) { planned.strikes++; const a = off[hit.first]!; if (!hit.before && a.type === "attach-don") { const on = new March(hit.line); on.next(off, viewer); this.march = { on, turn: s.turn }; } return a; }
      if (hit && hit.p >= (o.last ? 0.02 : 0.05)) { const g = await this.run(x!.z, viewer, x!.list, undefined, hit.before ? off[hit.first] : undefined, undefined, hit.line, undefined, undefined, undefined, hit.say).catch(() => undefined); if (g?.points.length) { planned.kills++; ways.push({ points: g.points, v: [g.v], first: hit.first, kill: hit.before ? { ...hit, open: off[hit.first]! } : hit }); } }
      if (!ways.some((y) => y.kill) && root.probs[order[0]!]! >= o.sure) return off[order[0]!]!;
    }
    const base = ways[0]!, mean = (x: Way) => { const v = x.v.length > 1 ? x.v.slice(1) : x.v; return v.reduce((a, b) => a + b, 0) / v.length; }; // the first position chose the ways, so it does not judge them
    const worth = (x: Way) => Math.log(Math.max(root.probs[x.kill ? order[0]! : x.first]!, 1e-3)) + o.beta * Math.sqrt(Math.max(1, x.v.length - 1)) * mean(x);
    const all = ways, start = m, grown: Way[] = [];
    for (const [keep, worlds] of [[Math.ceil(ways.length / 2), o.second], [Math.ceil(ways.length / 4), o.third]] as const) {
      if (ways.length < 2) break;
      if (o.grow && m > start && !grown.length) { // new ways from the best ones, played in the position that chose the ways and in the ones that judged them
        const parents = [...ways].filter((y) => !y.kill).sort((a, b) => worth(b) - worth(a)).slice(0, 3), used = Array.from({ length: m - start }, (_, i) => start + i), zero = world(start - 1), had = new Set(all.map((y) => y.points.map((p) => p.key).join(">")));
        const got = zero ? await Promise.all(Array.from({ length: o.grow }, (_, j) => { const rng = new Rng(`${seed}/${s.revision}/grow/${j}`), from = parents[j % parents.length]!; return this.run(zero.z, viewer, zero.list, from.points, undefined, undefined, undefined, o.turns, { at: rng.int(from.points.length), rng }).catch(() => undefined); })) : [];
        for (const g of got) if (g?.points.length) { const id = g.points.map((p) => p.key).join(">"), first = names.indexOf(g.points[0]!.key); if (first >= 0 && !had.has(id)) { had.add(id); grown.push({ points: g.points, v: [g.v], first }); } }
        await Promise.all(used.map(async (i) => { const x = world(i); if (!x) return; const r = await Promise.all(grown.map((y) => this.run(x.z, viewer, x.list, y.points, undefined).catch(() => undefined))); grown.forEach((y, k) => { if (r[k]) y.v.push(r[k]!.v); }); }));
        const full = Math.max(...ways.map((y) => y.v.length)); ways = [...ways, ...grown.filter((y) => y.v.length === full)]; planned.grown += grown.length;
      }
      ways = [...ways].sort((a, b) => worth(b) - worth(a)).slice(0, Math.max(2, keep)); if (!ways.includes(base)) ways.push(base); const kill = all.find((y) => y.kill); if (kill && !ways.includes(kill)) ways.push(kill);
      await Promise.all(Array.from({ length: worlds }, async () => { const x = world(m++); if (!x) return; const r = await Promise.all(ways.map((y) => (y.kill ? this.run(x.z, viewer, x.list, undefined, y.kill.before ? off[y.first] : undefined, undefined, y.kill.line, undefined, undefined, undefined, y.kill.say) : this.run(x.z, viewer, x.list, y.points, undefined)).catch(() => undefined))); if (r.every((y) => y)) ways.forEach((y, i) => y.v.push(r[i]!.v)); }));
    }
    if (o.late && ways.length > 1) { // the opponent's answer counts too
      ways = [...ways].sort((a, b) => worth(b) - worth(a)).slice(0, 3); if (!ways.includes(base)) ways.push(base); const v = await this.again(ways, viewer, o.late, 2, () => world(m++)); if (v) ways.forEach((y, i) => { y.v = [y.v[0]!, ...v[i]!]; });
    }
    if (o.proof && ways.length > 1) { const top = ways.reduce((a, b) => (worth(b) > worth(a) ? b : a)); if (!top.kill && top.first !== base.first) { const v = await this.again([base, top], viewer, o.proof, o.late ? 2 : o.turns, () => world(m++)); if (v) { base.v = [base.v[0]!, ...v[0]!]; top.v = [top.v[0]!, ...v[1]!]; ways = [base, top]; if (worth(base) >= worth(top)) planned.kept++; } } }
    const last = (x: Way) => worth(x) - (o.doubt && x !== base && !x.kill ? o.beta * o.doubt * swing(x.v.slice(1), base.v.slice(1)) : 0);
    let best = ways.reduce((a, b) => (last(b) > last(a) ? b : a)); if (this.mind?.like && !best.kill) { const rest = ways.filter((y) => !y.kill); best = rest[pick(rest.map(last), rest.map((y) => y.points.reduce((n, p) => n + p.like, 0)), this.mind.near)]!; }
    if (o.last && ways.some((y) => y.kill) && ways.some((y) => !y.kill)) { // all in now, or the best other way? To the end of the match
      const all = ways.find((y) => y.kill)!, calm = ways.filter((y) => !y.kill).reduce((a, b) => (worth(b) > worth(a) ? b : a)), v = await this.again([calm, all], viewer, o.last, 60, () => world(m++));
      if (v) { const d = v[1]!.map((x, i) => x - v[0]![i]!), sum = d.reduce((a, b) => a + b, 0); planned.judged++; if (sum !== 0) { const to = sum > 0 ? all : calm; if (to !== best) planned.overruled++; best = to; } }
    }
    if (this.diary) { const by = new Map<number, Way>(); for (const y of all) if (y !== base && !y.kill && y.first !== base.first && y.v.length > 1) { const z = by.get(y.first); if (!z || y.v.length > z.v.length || (y.v.length === z.v.length && mean(y) > mean(z))) by.set(y.first, y); } if (!best.kill) this.note(order[0]!, best.first, base.v.slice(1), [...by].map(([i, y]) => [i, y.v.slice(1)] as const)); }
    if (o.look && !best.kill && best.first !== order[0] && !(await this.holds(best.points, viewer, o.look, () => world(m++)))) { this.plan = []; return off[order[0]!]!; }
    if (o.tidy && !best.kill && s.phase === "main" && !s.pendingEffect && !s.activeAttack) best = await this.tidied(best, s, viewer, off, names, () => world(m++));
    if (grown.includes(best)) planned.bred++; if (best.hint) { planned.took++; this.took++; } if (best.first !== order[0]) planned.changed++; if (best.kill) planned.strikes++; this.plan = best.kill ? [] : best.points.slice(1); /* the winning line is worked out again after every answer */ return off[best.first]!;
  }
}
