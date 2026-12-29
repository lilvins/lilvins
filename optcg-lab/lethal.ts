// Can this turn win? Attacks, their order and the DON!! behind them, against the best defence of every hand the opponent may hold.
// The sum is done on powers alone, many times a second; the line it finds is then played on the real engine by plan.ts, next to the others, so effects, Triggers and what happens if it fails still count.
import { cardRegistry } from "@one-piece-sim/cards";
import { currentPower, getLegalActions, hasKeyword, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { canBlock, counterEventForecastPower } from "../../packages/engine-core/src/board.js";
import { getCounterEventProgram } from "../../packages/engine-core/src/card-mechanics.js";
import { handCounterPower } from "../../packages/engine-core/src/static-abilities.js";
import { Rng } from "./imagine.js";

/** One card as a defence: thousands of counter from the hand, and an Event's thousands with its cost. */
interface Guard { plain: number; event: number; cost: number }
/** An attacker: thousands above the Leader's power (0 = just hits), Life it takes, whether it can be blocked, whether the Life goes to the trash. */
export interface Swing { id: string; over: number; double: boolean; sure: boolean; banish: boolean }
export interface Front { swings: Swing[]; don: number; life: number; blockers: number; theirDon: number }
/** A hand and the Life cards under it, top first. */
export interface Hold { hand: Guard[]; life: Guard[] }
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");

/** What is on the table, as far as ending the game goes. */
export function front(s: GameState, me: PlayerId, legal: readonly LegalAction[]): Front {
  const foe = other(me), f = s.players[foe], goal = `${foe}-leader`, wall = currentPower(s, foe, goal, false), swings: Swing[] = [];
  for (const a of legal) if (a.type === "attack" && a.targetInstanceId === goal && !swings.some((x) => x.id === a.attackerInstanceId)) {
    const id = a.attackerInstanceId, has = (k: "Double Attack" | "Unblockable" | "Banish") => hasKeyword(s, me, id, k);
    swings.push({ id, over: Math.floor((currentPower(s, me, id, true) - wall) / 1000), double: has("Double Attack"), sure: has("Unblockable"), banish: has("Banish") });
  }
  return { swings, don: s.players[me].activeDon.length, life: f.life.length, blockers: f.board.filter((c) => canBlock(s, foe, c)).length, theirDon: f.activeDon.length };
}
/** What each card is worth as a defence for the opponent in this position. */
export function guards(s: GameState, me: PlayerId): (card: string) => Guard {
  const foe = other(me), known = new Map<string, Guard>(), z = { ...s, activeAttack: { attackerPlayerId: me, defenderPlayerId: foe, attackerInstanceId: `${me}-leader`, targetInstanceId: `${foe}-leader`, battleAttackBonus: 0, counterPower: 0 } } as GameState;
  return (n) => {
    let g = known.get(n); if (g) return g; const c = cardRegistry.get(n) as any; let event = 0, cost = 0;
    if (c?.category === "event") { try { event = Math.floor((counterEventForecastPower(z, foe, n) ?? 0) / 1000); } catch { event = 0; } cost = getCounterEventProgram(n)?.cost ?? c.cost ?? 0; }
    g = { plain: Math.floor(((c?.counter ?? 0) + handCounterPower(z, foe, n)) / 1000), event: Math.max(0, event), cost }; known.set(n, g); return g;
  };
}

/** Does this hand live through these attacks? The defender is given the best of it: they know every attack to come and their own Life cards. */
export function survives(line: readonly Swing[], f: Front, h: Hold): boolean {
  const memo = new Set<string>(); // positions already found lost
  const go = (i: number, taken: number, blockers: number, don: number, plain: number[], events: Guard[]): boolean => {
    while (i < line.length && line[i]!.over < 0) i++; const life = f.life - taken; if (i === line.length) return true;
    if (line.length - i <= life && line.slice(i).every((x) => !x.double)) return true;
    const key = `${i},${taken},${blockers},${don},${plain.join("")}|${events.map((e) => `${e.event}.${e.cost}.${e.plain}`).join()}`; if (memo.has(key)) return false;
    const a = line[i]!, need = a.over + 1;
    if (blockers && !a.sure && go(i + 1, taken, blockers - 1, don, plain, events)) return true;
    if (life > 0) { // take it, and pick up the Life cards
      const n = Math.min(life, a.double ? 2 : 1), up = a.banish ? [] : h.life.slice(taken, taken + n), p = [...plain], e = [...events]; for (const g of up) { if (g.event) e.push(g); else if (g.plain) p[g.plain] = (p[g.plain] ?? 0) + 1; }
      if (go(i + 1, taken + n, blockers, don, p, e)) return true;
    }
    // Stop it with cards: every smallest set that is enough.
    const pay = (left: number, from: number, p: number[], ev: Guard[], d: number): boolean => {
      if (left <= 0) return go(i + 1, taken, blockers, d, p, ev);
      for (let j = 0; j < ev.length; j++) { const g = ev[j]!, rest = ev.filter((_, k) => k !== j); if (g.cost <= d && pay(left - g.event, from, p, rest, d - g.cost)) return true; if (g.plain && pay(left - g.plain, from, p, rest, d)) return true; }
      for (let v = from; v > 0; v--) if (p[v]) { const q = [...p]; q[v]!--; if (pay(left - v, v, q, ev, d)) return true; }
      return false;
    };
    if (plain.reduce((x, n, v) => x + n * v, 0) + events.reduce((x, g) => x + Math.max(g.event, g.plain), 0) >= need && pay(need, plain.length - 1, plain, events, don)) return true;
    memo.add(key); return false;
  };
  const plain: number[] = [0, 0, 0, 0, 0], events: Guard[] = []; for (const g of h.hand) { if (g.event) events.push(g); else if (g.plain) plain[g.plain] = (plain[g.plain] ?? 0) + 1; }
  return go(0, 0, f.blockers, f.theirDon, plain, events);
}
export interface Line { order: Swing[]; give: number[]; p: number }
/** Hits the opponent must let through before the game can end: with fewer attacks than this there is nothing to work out. */
export const enough = (f: Front, extra = 0) => { const n = f.swings.filter((x) => x.over + f.don >= 0), big = n.filter((x) => x.double).length; return n.length + Math.min(big, Math.floor(f.life / 2)) + extra > f.life; };
/** The attacks that win against most hands. `p` is the share of the hands beaten. */
export function solve(f: Front, holds: readonly Hold[]): Line | undefined {
  if (!enough(f) || !holds.length) return; const seen = new Set<string>(); let lines: { order: Swing[]; give: number[]; won: number }[] = [];
  const sw = [...f.swings].sort((a, b) => b.over - a.over).slice(0, 7), n = sw.length;
  const add = (g: number[]) => {
    const all = sw.map((x, i) => ({ x: { ...x, over: x.over + g[i]! }, g: g[i]! })).filter((y) => y.x.over >= 0); if (!all.length) return;
    const up = [...all].sort((a, b) => a.x.over - b.x.over), down = [...up].reverse(), twice = [...down].sort((a, b) => Number(b.x.double) - Number(a.x.double)), last = [...down].sort((a, b) => Number(a.x.sure) - Number(b.x.sure));
    for (const o of [up, down, twice, last]) { const k = o.map((y) => `${y.x.over}${y.x.double ? "d" : ""}${y.x.sure ? "u" : ""}${y.x.banish ? "b" : ""}`).join(); if (!seen.has(k)) { seen.add(k); lines.push({ order: o.map((y) => y.x), give: o.map((y) => y.g), won: 0 }); } }
  };
  const share = (i: number, left: number, g: number[]) => { if (seen.size > 6000) return; if (i === n - 1) return add([...g, left]); for (let k = 0; k <= left; k++) share(i + 1, left - k, [...g, k]); }; share(0, f.don, []);
  let from = 0; for (const [upTo, keep] of [[Math.min(4, holds.length), 60], [Math.min(16, holds.length), 8], [holds.length, 1]] as const) {
    for (const l of lines) for (let j = from; j < upTo; j++) if (!survives(l.order, f, holds[j]!)) l.won++; from = upTo;
    // Among equals: the fewest DON!! moved, so more is left if something goes wrong.
    lines.sort((a, b) => b.won - a.won || a.give.reduce((x, y) => x + (y ? 1 : 0), 0) - b.give.reduce((x, y) => x + (y ? 1 : 0), 0)); lines = lines.slice(0, keep);
  }
  const b = lines[0]; return b && { order: b.order, give: b.give, p: b.won / holds.length };
}
/** The next move of a line: the DON!! its first attacker still needs, or the attack. */
export function firstMove(l: Line, legal: readonly LegalAction[], me: PlayerId): LegalAction | undefined {
  const id = l.order[0]!.id; return l.give[0]! > 0 ? legal.find((a) => a.type === "attach-don" && a.targetInstanceId === id) : legal.find((a) => a.type === "attack" && a.attackerInstanceId === id && a.targetInstanceId === `${other(me)}-leader`);
}
/** The hands the player thinks possible, as card numbers; later in the turn the same ones, cut or filled to the size the hand has now. */
export class Belief {
  constructor(readonly deals: { hand: string[]; life: string[]; deck: string[] }[]) {}
  static from(worlds: readonly GameState[], me: PlayerId): Belief { return new Belief(worlds.map((z) => { const f = z.players[other(me)], n = (cs: readonly { cardNumber: string }[]) => cs.map((c) => c.cardNumber); return { hand: n(f.hand), life: n(f.life), deck: n(f.deck) }; })); }
  holds(s: GameState, me: PlayerId, most = 64): Hold[] {
    const f = s.players[other(me)], g = guards(s, me); return this.deals.slice(0, most).map((d, i) => { const h = d.hand.length === f.hand.length ? d.hand : new Rng(`belief/${i}/${f.hand.length}/${f.life.length}`).shuffle([...d.hand, ...d.deck.slice(0, Math.max(0, f.hand.length - d.hand.length))]).slice(0, f.hand.length); return { hand: h.map(g), life: d.life.slice(-f.life.length || d.life.length).map(g) }; });
  }
}
/** The best line from here and its odds. */
export const look = (s: GameState, me: PlayerId, b: Belief, most?: number, legal = getLegalActions(s, me)) => { const f = front(s, me, legal); return enough(f) ? solve(f, b.holds(s, me, most)) : undefined; };
