// Plans the whole turn: tries several complete ways to play it in one imagined position, keeps the best and tries them again in others, then follows the winner until something unexpected happens.
import { applyOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { Rng, imagine, knowledge, listWeights, type HandGuess } from "./imagine.js";
import { DEFAULTS, offers, think, type SearchOptions } from "./search.js";
import type { Player } from "./net-core.js";

export interface PlanOptions extends SearchOptions {
  /** ways drawn by chance from the network's odds, beyond its favourite one after each of the likeliest first moves */ ways: number;
  /** further imagined positions for the better half, then for the best quarter */ second: number; third: number;
}
export const PLAN: PlanOptions = { ...DEFAULTS, beta: 40, floor: 0.03, sure: 0.97, moves: 4, worlds: 3, ways: 8, second: 2, third: 4 };
type List = Record<string, number>;
/** A choice of the player in a way to play the turn: what the table looked like, and which option was taken. */
interface Point { seen: string; key: string }
interface Way { points: Point[]; v: number[]; first: number }
export const planned = { searches: 0, followed: 0, changed: 0, runs: 0 };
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
export class Planner {
  private plan: Point[] = [];
  constructor(readonly net: Player, readonly own: List, readonly opt: PlanOptions) {}
  /** Plays the turn to its end: along `plan` as long as it can be followed, then with the network's favourite moves, or by chance when `rng` is given. */
  private async run(s: GameState, viewer: PlayerId, theirs: List, plan: readonly Point[] | undefined, first: LegalAction | undefined, rng?: Rng): Promise<{ points: Point[]; v: number }> {
    const stop = s.turn + this.opt.turns, points: Point[] = []; let left = [...(plan ?? [])]; planned.runs++;
    for (let n = 0; ; n++) {
      if (s.phase === "finished") return { points, v: s.winner === null ? 0 : s.winner === viewer ? 1 : -1 };
      const mine = s.activePlayer === viewer, { d, off } = offers(s, this.net, mine ? this.own : theirs);
      if (!d) { s = step(s, off[0]!); continue; }
      if (s.turn >= stop || n > 150) { const v = (await this.net.score(d)).value; return { points, v: mine ? v : -v }; }
      let a: LegalAction | undefined;
      if (mine && s.turnPlayerId === viewer) {
        if (first) { a = off.find((x) => bare(x) === bare(first!)); first = undefined; }
        const keys = left.length ? new Map(off.map((x) => [keyOf(s, x), x])) : undefined;
        // An option that is not there (another card was drawn, a target is gone) is left out of the plan; a question the plan did not expect is answered by the network.
        if (!a && keys) { if (s.phase === "main" && !s.pendingEffect) { while (left.length && !(a = keys.get(left[0]!.key))) left.shift(); if (a) left.shift(); } else if ((a = keys.get(left[0]!.key))) left.shift(); }
      }
      if (!a) { const p = (await this.net.score(d)).probs; let i = 0; if (rng && mine) { let z = rng.unit(); while (i < off.length - 1 && (z -= p[i]!) > 0) i++; } else p.forEach((x, j) => { if (x > p[i]!) i = j; }); a = off[i]!; }
      if (mine) points.push({ seen: table(s, viewer, off), key: keyOf(s, a) }); s = step(s, a);
    }
  }
  async choose(s: GameState, seed: string, guess?: HandGuess, legal: LegalAction[] = getLegalActions(s, s.activePlayer)): Promise<LegalAction> {
    const viewer = s.activePlayer, o = this.opt; if (s.turnPlayerId !== viewer || s.phase === "mulligan") { this.plan = []; return (await think(this.net, s, this.own, seed, o, guess, legal)).action; }
    const { d, off } = offers(s, this.net, this.own); if (!d) return off[0]!;
    if (this.plan.length) { const next = this.plan.shift()!; if (next.seen === table(s, viewer, off)) { const a = off.find((x) => keyOf(s, x) === next.key); if (a) { planned.followed++; return a; } } this.plan = []; }
    const root = await this.net.score(d), order = off.map((_, i) => i).sort((a, b) => root.probs[b]! - root.probs[a]!); if (root.probs[order[0]!]! >= o.sure) return off[order[0]!]!;
    planned.searches++; if (o.hand && root.feat) guess ??= this.net.hands?.guess(root.feat); const foe = s.players[viewer === "p1" ? "p2" : "p1"], k = knowledge(s, viewer, legal), w = listWeights(foe.leaderCardNumber, k.seen);
    const world = (m: number) => { try { const z = imagine(s, viewer, legal, `${seed}/${s.revision}/${m}`, k, w, guess), f = z.players[viewer === "p1" ? "p2" : "p1"], list: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) list[c.cardNumber] = (list[c.cardNumber] ?? 0) + 1; return { z, list }; } catch { return; } };
    let ways: Way[] = [], m = 0; const names = off.map((a) => keyOf(s, a));
    while (!ways.length && m < 6) { // all the ways, in the same imagined position
      const x = world(m++); if (!x) continue; const firsts = order.filter((i, j) => j < 1 || (j < o.moves && root.probs[i]! >= o.floor));
      const got = await Promise.all([...firsts.map((i) => this.run(x.z, viewer, x.list, undefined, off[i])), ...Array.from({ length: o.ways }, (_, j) => this.run(x.z, viewer, x.list, undefined, undefined, new Rng(`${seed}/${s.revision}/way/${j}`)))].map((q) => q.catch(() => undefined)));
      const had = new Set<string>(); for (const g of got) if (g?.points.length) { const id = g.points.map((p) => p.key).join(">"), first = names.indexOf(g.points[0]!.key); if (first >= 0 && !had.has(id)) { had.add(id); ways.push({ points: g.points, v: [g.v], first }); } }
    }
    if (!ways.length) return off[order[0]!]!;
    const base = ways[0]!, mean = (x: Way) => { const v = x.v.length > 1 ? x.v.slice(1) : x.v; return v.reduce((a, b) => a + b, 0) / v.length; }; // the first position chose the ways, so it does not judge them
    const worth = (x: Way) => Math.log(Math.max(root.probs[x.first]!, 1e-3)) + o.beta * Math.sqrt(Math.max(1, x.v.length - 1)) * mean(x);
    for (const [keep, worlds] of [[Math.ceil(ways.length / 2), o.second], [Math.ceil(ways.length / 4), o.third]] as const) {
      if (ways.length < 2) break; ways = [...ways].sort((a, b) => worth(b) - worth(a)).slice(0, Math.max(2, keep)); if (!ways.includes(base)) ways.push(base);
      await Promise.all(Array.from({ length: worlds }, async () => { const x = world(m++); if (!x) return; const r = await Promise.all(ways.map((y) => this.run(x.z, viewer, x.list, y.points, undefined).catch(() => undefined))); if (r.every((y) => y)) ways.forEach((y, i) => y.v.push(r[i]!.v)); }));
    }
    const best = ways.reduce((a, b) => (worth(b) > worth(a) ? b : a)); if (best.first !== order[0]) planned.changed++; this.plan = best.points.slice(1); return off[best.first]!;
  }
}
