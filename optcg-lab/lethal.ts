// Can this turn win? Attacks, their order and the DON!! behind them, against the best defence of every hand the opponent may hold.
// The sum is done on powers alone, many times a second; the line it finds is then played on the real engine by plan.ts, next to the others, so effects, Triggers and what happens if it fails still count.
import { cardRegistry } from "@one-piece-sim/cards";
import { applyOfferedAction, battleAttackPower, currentPower, getLegalActions, hasKeyword, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { canBlock, counterEventForecastPower } from "../../packages/engine-core/src/board.js";
import { getCounterEventProgram } from "../../packages/engine-core/src/card-mechanics.js";
import { handCounterPower } from "../../packages/engine-core/src/static-abilities.js";
import { Rng } from "./imagine.js";

/** One card as a defence: thousands of counter from the hand, and an Event's thousands with its cost. */
interface Guard { plain: number; event: number; cost: number; /** cards the hand gains when the Event is used, itself and what it throws away counted (OP09-078: 1). Only `resist` counts them */ draw?: number }
/** An attacker: thousands above the Leader's power (0 = just hits), Life it takes, whether it can be blocked, whether the Life goes to the trash. */
export interface Swing { id: string; over: number; double: boolean; sure: boolean; banish: boolean; /** what stands this attacker up again: the move to make once it has attacked */ again?: string; /** Characters with the same kind are the same attacker twice */ kind?: string }
export interface Front { swings: Swing[]; don: number; life: number; blockers: number; theirDon: number }
/** A hand and the Life cards under it, top first. */
export interface Hold { hand: Guard[]; life: Guard[]; /** the top of the deck, for Events that draw. Left out: draws are not counted */ deck?: Guard[] }
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");

const step = (s: GameState, a: LegalAction): GameState => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
/** Every way the open questions of an effect can end, a few dozen at most. */
function ends(s: GameState, most = 60): GameState[] {
  const out: GameState[] = []; let n = 0; const go = (z: GameState) => { if (!z.pendingEffect || n > most) { if (!z.pendingEffect) out.push(z); return; } for (const a of getLegalActions(z, z.activePlayer)) { if (n++ > most) return; try { go(step(z, a)); } catch { /* not a way */ } } }; go(s); return out;
}
/** Thousands by which the attack in progress beats the opponent's Leader (0 = just hits). */
const gap = (z: GameState, foe: PlayerId) => (z.activeAttack ? Math.floor((battleAttackPower(z) - currentPower(z, foe, `${foe}-leader`, false) - z.activeAttack.counterPower) / 1000) : -99);
/** What effects do in a battle, tried on the engine in an imagined position: powers alone miss "on your opponent's attack", "when attacking" and Events that work out their power as they resolve. */
export class Probe {
  /** Events met so far, by card number */ readonly events = new Map<string, Guard>(); /** thousands an attacker gains by attacking */ readonly mine = new Map<string, number>(); /** attackers an effect can stand up again, with that move and the DON!! it takes */ readonly again: { id: string; key: string; don: number }[] = [];
  private battle?: GameState;
  constructor(z: GameState, readonly me: PlayerId) {
    const foe = other(me), legal = getLegalActions(z, me).filter((a) => a.type === "attack" && a.targetInstanceId === `${foe}-leader`) as (LegalAction & { attackerInstanceId: string })[], wall = currentPower(z, foe, `${foe}-leader`, false);
    for (const a of legal) try {
      const flat = Math.floor((currentPower(z, me, a.attackerInstanceId, true) - wall) / 1000); let s = step(z, a), best = -99; if (s.pendingEffect && s.activePlayer === me) for (const e of ends(s, 30)) { const g = gap(e, foe); if (g > best && e.activeAttack) { best = g; s = e; } } const got = gap(s, foe);
      if (s.activeAttack && s.activePlayer === foe && !s.pendingEffect && got > flat) this.mine.set(a.attackerInstanceId, got - flat); if (s.activeAttack && (!this.battle || got > gap(this.battle, foe))) this.battle = s;
    } catch { /* leave it as printed */ }
    // Everyone rested: which effects stand one up?
    const tired = { ...z, players: { ...z.players, [me]: { ...z.players[me], board: z.players[me].board.map((c) => ({ ...c, rested: true })) } } } as GameState;
    if (legal.length) for (const a of getLegalActions(tired, me).filter((x) => x.type === "activate-main")) try { for (const e of ends(step(tired, a), 40)) for (const c of e.players[me].board) if (!c.rested && legal.some((l) => l.attackerInstanceId === c.instanceId) && !this.again.some((x) => x.id === c.instanceId && x.key === a.actionId.replace(/^r\d+:/, ""))) this.again.push({ id: c.instanceId, key: a.actionId.replace(/^r\d+:/, ""), don: Math.max(0, z.players[me].activeDon.length - e.players[me].activeDon.length) }); } catch { /* not an effect to count on */ }
  }
  /** What the opponent's cards on the table can answer an attack with. */
  answers(z: GameState, a: LegalAction | undefined): Guard[] {
    const foe = other(this.me); if (!a) return []; try {
      let s = step(z, a); if (s.pendingEffect && s.activePlayer === this.me) s = ends(s, 20)[0] ?? s; if (!s.pendingEffect || s.activePlayer !== foe) return []; const g0 = Math.max(...ends(s, 60).map((e) => gap(e, foe))), best = new Map<number, number>();
      for (const e of ends(s, 60)) { const gain = e.activeAttack ? g0 - gap(e, foe) : 5, d = Math.max(0, z.players[foe].activeDon.length - e.players[foe].activeDon.length); if (gain > (best.get(d) ?? 0)) best.set(d, gain); }
      const out: Guard[] = []; let had = 0, paid = 0; for (const [d, gain] of [...best].sort((x, y) => x[0] - y[0])) if (gain > had) { out.push({ plain: 0, event: gain - had, cost: d - paid }); had = gain; paid = d; } return out;
    } catch { return []; }
  }
  event(n: string): Guard | undefined {
    const had = this.events.get(n); if (had) return had; if (!this.battle) return; const foe = other(this.me), f = this.battle.players[foe], mine = { instanceId: "probe-card", cardNumber: n } as (typeof f.hand)[number];
    try {
      let s = { ...this.battle, players: { ...this.battle.players, [foe]: { ...f, hand: [mine, ...f.hand.slice(0, 4)] } } } as GameState; if (s.pendingEffect) s = ends(s, 40).sort((a, b) => gap(b, foe) - gap(a, foe))[0] ?? s;
      for (let k = 0; k < 2 && !getLegalActions(s, foe).some((x) => x.type === "counter" || x.type === "activate-counter-event"); k++) { const p = getLegalActions(s, foe).find((x) => x.type === "pass"); if (!p) break; s = step(s, p); if (!s.activeAttack) return; }
      const from = gap(s, foe); let g: Guard = { plain: 0, event: 0, cost: getCounterEventProgram(n)?.cost ?? (cardRegistry.get(n) as any)?.cost ?? 0 }, any = false;
      for (const a of getLegalActions(s, foe)) if (a.type === "activate-counter-event" && JSON.stringify(a).includes("probe-card")) { any = true; for (const e of ends(step(s, a), 60)) { const gain = e.activeAttack ? from - gap(e, foe) : 5; if (gain > g.event) g = { ...g, event: gain, cost: Math.max(0, s.players[foe].activeDon.length - e.players[foe].activeDon.length), draw: Math.max(0, e.players[foe].hand.length - s.players[foe].hand.length + 1) }; } }
      if (!any) return; this.events.set(n, g); return g;
    } catch { return; }
  }
}

const bare = (a: LegalAction) => a.actionId.replace(/^r\d+:/, "");
/** An attacker that has already attacked and could be stood up. */
const back = (s: GameState, me: PlayerId, id: string, wall: number): Swing | undefined => (s.players[me].board.some((c) => c.instanceId === id) ? { id, over: Math.floor((currentPower(s, me, id, true) - wall) / 1000), double: hasKeyword(s, me, id, "Double Attack"), sure: hasKeyword(s, me, id, "Unblockable"), banish: hasKeyword(s, me, id, "Banish") } : undefined);
/** What is on the table, as far as ending the game goes. */
export function front(s: GameState, me: PlayerId, legal: readonly LegalAction[], probe?: Probe): Front {
  const foe = other(me), f = s.players[foe], goal = `${foe}-leader`, wall = currentPower(s, foe, goal, false), swings: Swing[] = [];
  for (const a of legal) if (a.type === "attack" && a.targetInstanceId === goal && !swings.some((x) => x.id === a.attackerInstanceId)) {
    const id = a.attackerInstanceId, c = s.players[me].board.find((x) => x.instanceId === id), has = (k: "Double Attack" | "Unblockable" | "Banish") => hasKeyword(s, me, id, k);
    swings.push({ id, over: Math.floor((currentPower(s, me, id, true) - wall) / 1000) + (probe?.mine.get(id) ?? 0), double: has("Double Attack"), sure: has("Unblockable"), banish: has("Banish") }); if (c) { const y = swings.at(-1)!; y.kind = `${c.cardNumber}|${c.attachedDon?.length ?? 0}|${y.over}${y.double}${y.sure}${y.banish}`; }
  }
  for (const x of probe?.again ?? []) { const y = swings.find((z) => z.id === x.id && !z.again) ?? back(s, me, x.id, wall); if (y && !swings.some((z) => z.again === x.key) && legal.some((a) => bare(a) === x.key)) swings.push({ ...y, again: x.key }); }
  return { swings, don: s.players[me].activeDon.length, life: f.life.length, blockers: f.board.filter((c) => canBlock(s, foe, c)).length, theirDon: f.activeDon.length };
}
/** What each card is worth as a defence for the opponent in this position. */
export function guards(s: GameState, me: PlayerId, probe?: Probe): (card: string) => Guard {
  const foe = other(me), known = new Map<string, Guard>(), z = { ...s, activeAttack: { attackerPlayerId: me, defenderPlayerId: foe, attackerInstanceId: `${me}-leader`, targetInstanceId: `${foe}-leader`, battleAttackBonus: 0, counterPower: 0 } } as GameState;
  return (n) => {
    let g = known.get(n); if (g) return g; const c = cardRegistry.get(n) as any; let event = 0, cost = 0; const tried = c?.category === "event" ? probe?.event(n) : undefined;
    if (c?.category === "event") { try { event = Math.floor((counterEventForecastPower(z, foe, n) ?? 0) / 1000); } catch { event = 0; } cost = getCounterEventProgram(n)?.cost ?? c.cost ?? 0; if (tried) { event = tried.event; cost = tried.cost; } }
    g = { plain: Math.floor(((c?.counter ?? 0) + handCounterPower(z, foe, n)) / 1000), event: Math.max(0, event), cost, ...(tried?.draw ? { draw: tried.draw } : {}) }; known.set(n, g); return g;
  };
}

/** Does this hand live through these attacks? The defender is given the best of it: they know every attack to come and their own Life cards. */
export function survives(line: readonly Swing[], f: Front, h: Hold): boolean {
  const memo = new Set<string>(); // positions already found lost
  const go = (i: number, taken: number, blockers: number, don: number, plain: number[], events: Guard[], drew = 0): boolean => {
    while (i < line.length && line[i]!.over < 0) i++; const life = f.life - taken; if (i === line.length) return true;
    if (line.length - i <= life && line.slice(i).every((x) => !x.double)) return true;
    const key = `${i},${taken},${blockers},${don},${drew},${plain.join("")}|${events.map((e) => `${e.event}.${e.cost}.${e.plain}`).join()}`; if (memo.has(key)) return false;
    const a = line[i]!, need = a.over + 1;
    if (blockers && !a.sure && go(i + 1, taken, blockers - 1, don, plain, events, drew)) return true;
    if (life > 0) { // take it, and pick up the Life cards
      const n = Math.min(life, a.double ? 2 : 1), up = a.banish ? [] : h.life.slice(taken, taken + n), p = [...plain], e = [...events]; for (const g of up) { if (g.event) e.push(g); else if (g.plain) p[g.plain] = (p[g.plain] ?? 0) + 1; }
      if (go(i + 1, taken + n, blockers, don, p, e, drew)) return true;
    }
    // Stop it with cards: every smallest set that is enough. The same cards spent in another order leave the same position: `dead` keeps the ones that already failed, or a hand full of Events takes hours.
    const dead = new Set<string>(), pay = (left: number, from: number, p: number[], ev: Guard[], d: number, w = drew): boolean => {
      if (left <= 0) return go(i + 1, taken, blockers, d, p, ev, w);
      const was = ev.length < 3 ? "" : `${left},${from},${d},${w},${p.join()}|${ev.map((e) => `${e.event}.${e.cost}.${e.plain}.${e.draw ?? 0}`).join()}`; if (was && dead.has(was)) return false;
      for (let j = 0; j < ev.length; j++) { const g = ev[j]!, rest = ev.filter((_, k) => k !== j); if (g.cost <= d) { const up = g.draw && h.deck ? h.deck.slice(w, w + g.draw) : []; if (!up.length) { if (pay(left - g.event, from, p, rest, d - g.cost, w)) return true; } else { const q = [...p]; for (const c of up) if (c.plain && !c.event) q[c.plain] = (q[c.plain] ?? 0) + 1; if (pay(left - g.event, q.length - 1, q, [...rest, ...up.filter((c) => c.event)], d - g.cost, w + up.length)) return true; } } if (g.plain && pay(left - g.plain, from, p, rest, d, w)) return true; }
      for (let v = from; v > 0; v--) if (p[v]) { const q = [...p]; q[v]!--; if (pay(left - v, v, q, ev, d, w)) return true; }
      if (was) dead.add(was); return false;
    };
    if (plain.reduce((x, n, v) => x + n * v, 0) + events.reduce((x, g) => x + Math.max(g.event, g.plain), 0) + (h.deck ? events.reduce((x, g) => x + 5 * (g.draw ?? 0), 0) : 0) >= need && pay(need, plain.length - 1, plain, events, don)) return true;
    memo.add(key); return false;
  };
  const plain: number[] = [0, 0, 0, 0, 0], events: Guard[] = []; for (const g of h.hand) { if (g.event) events.push(g); else if (g.plain) plain[g.plain] = (plain[g.plain] ?? 0) + 1; }
  return go(0, 0, f.blockers, f.theirDon, plain, events);
}
export interface Line { order: Swing[]; give: number[]; p: number; /** thousands of counter it takes to live through it */ asks: number; /** after its attacks the turn is ended, so that the DON!! not given stay active */ stop?: boolean; /** after its attacks this card of the hand is played */ then?: string; /** the next best lines */ more?: Line[] }
/** The least counter, in thousands, that lives through these attacks: Life and blockers go where they save the most. 99 = none is enough. */
export function asks(line: readonly Swing[], f: Front): number {
  const memo = new Map<string, number>(), go = (i: number, taken: number, bl: number): number => {
    if (i === line.length) return 0; const k = `${i},${taken},${bl}`, had = memo.get(k); if (had !== undefined) return had; const a = line[i]!, life = f.life - taken; if (a.over < 0) return go(i + 1, taken, bl);
    let least = a.over + 1 + go(i + 1, taken, bl); if (bl && !a.sure) least = Math.min(least, go(i + 1, taken, bl - 1)); if (life > 0) least = Math.min(least, go(i + 1, taken + Math.min(life, a.double ? 2 : 1), bl)); memo.set(k, least); return least;
  }; return go(0, 0, f.blockers);
}
/** The same table with 3 DON!! of `p` active and all the others rested: an Event is worth what it does when it can be paid, and DON!! to give back are found among the rested ones. */
export const ready = (s: GameState, p: PlayerId): GameState => { const q = s.players[p], all = [...q.activeDon, ...q.restedDon, ...q.leaderAttachedDon, ...q.board.flatMap((c) => c.attachedDon ?? [])]; return { ...s, players: { ...s.players, [p]: { ...q, activeDon: all.slice(0, 3), restedDon: all.slice(3), leaderAttachedDon: [], board: q.board.map((c) => ({ ...c, attachedDon: [] })) } } } as GameState; };
/** The other side of the sum, asked for by the user: how much of the opponent's next turn a hand lives through. `s` is the table as that turn's attacks can begin, `me` the one who attacks.
 *  The attacker does not know the hand: they share out their DON!! and order their attacks so that the most counter is asked for, and `ways` such lines are tried. The defender answers each as well as the hand allows, with the cards its Events draw. 1 = lives through them all. */
export function resist(s: GameState, me: PlayerId, legal: readonly LegalAction[], probe?: Probe, ways = 6): number {
  const f = front(s, me, legal, probe); if (!enough(f)) return 1; const foe = s.players[other(me)], g = guards(s, me, probe), hold: Hold = { hand: foe.hand.map((c) => g(c.cardNumber)), life: foe.life.map((c) => g(c.cardNumber)), deck: foe.deck.slice(0, 8).map((c) => g(c.cardNumber)) };
  const sw = [...f.swings].sort((a, b) => b.over - a.over).slice(0, 6), seen = new Set<string>(), lines: { order: Swing[]; ask: number }[] = [];
  const add = (give: number[]) => { const all = sw.map((x, i) => ({ ...x, over: x.over + give[i]! })).filter((x) => x.over >= 0).sort((a, b) => Number(!!a.again) - Number(!!b.again) || a.over - b.over), k = all.map((x) => `${x.over}${x.double}${x.sure}`).join(); if (all.length && !seen.has(k)) { seen.add(k); lines.push({ order: all, ask: asks(all, f) }); } };
  const share = (i: number, left: number, give: number[]) => { if (seen.size > 1500) return; if (i === sw.length - 1) return add([...give, left]); for (let k = 0; k <= left; k++) share(i + 1, left - k, [...give, k]); }; share(0, f.don, []);
  const top = lines.sort((a, b) => b.ask - a.ask).slice(0, ways); return top.length ? top.filter((l) => survives(l.order, f, hold)).length / top.length : 1;
}
/** Every order of these attacks that is really different, second attacks after the first. */
function orders(at: { x: Swing; g: number }[], most: number): { x: Swing; g: number }[][] {
  const out: { x: Swing; g: number }[][] = [], face = (y: Swing) => `${y.over}${y.double}${y.sure}${y.banish}${y.again ? y.id : ""}`, go = (left: typeof at, had: typeof at) => { if (out.length >= most) return; if (!left.length) { out.push(had); return; } const tried = new Set<string>(); for (const y of left) { if (tried.has(face(y.x)) || (y.x.again && left.some((z) => z.x.id === y.x.id && !z.x.again))) continue; tried.add(face(y.x)); go(left.filter((z) => z !== y), [...had, y]); } }; go(at, []); return out;
}
/** Hits the opponent must let through before the game can end: with fewer attacks than this there is nothing to work out. */
export const enough = (f: Front, extra = 0) => { const n = f.swings.filter((x) => x.over + f.don >= 0), big = n.filter((x) => x.double).length; return n.length + Math.min(big, Math.floor(f.life / 2)) + extra > f.life; };
/** Equal attackers are one choice for the network, which is offered only the first of them (net-core.ts, `table`): in a line the first of them to move is the first on the table, so that its move is there to be chosen. */
function tidy(order: Swing[], all: readonly Swing[]): Swing[] {
  const up = new Set(all.filter((x) => x.again).map((x) => x.id)), ids = new Map<string, string[]>(); for (const x of all) if (x.kind && !up.has(x.id)) ids.set(x.kind, [...(ids.get(x.kind) ?? []), x.id]);
  return order.map((x) => { const id = x.kind && !up.has(x.id) ? ids.get(x.kind)?.shift() : undefined; return id && id !== x.id ? { ...x, id } : x; });
}
/** The attacks that win against most hands. `p` is the share of the hands beaten. */
export function solve(f: Front, holds: readonly Hold[], every = true): Line | undefined {
  if (!enough(f) || !holds.length) return; const seen = new Set<string>(); let lines: { order: Swing[]; give: number[]; won: number; ask?: number }[] = [], next: typeof lines = [];
  const sw = [...f.swings].sort((a, b) => b.over - a.over).slice(0, 7), n = sw.length;
  const add = (g: number[]) => {
    const all = sw.map((x, i) => ({ x: { ...x, over: x.over + g[i]! }, g: g[i]! })).filter((y) => y.x.over >= 0); if (!all.length) return;
    const up = [...all].sort((a, b) => a.x.over - b.x.over), down = [...up].reverse(), twice = [...down].sort((a, b) => Number(b.x.double) - Number(a.x.double)), last = [...down].sort((a, b) => Number(a.x.sure) - Number(b.x.sure));
    for (const o of [up, down, twice, last]) { o.sort((a, b) => Number(!!a.x.again) - Number(!!b.x.again)); const k = o.map((y) => `${y.x.over}${y.x.double ? "d" : ""}${y.x.sure ? "u" : ""}${y.x.banish ? "b" : ""}`).join(); if (!seen.has(k)) { seen.add(k); lines.push({ order: o.map((y) => y.x), give: o.map((y) => y.g), won: 0 }); } }
  };
  const share = (i: number, left: number, g: number[]) => { if (seen.size > 6000) return; if (i === n - 1) return add([...g, left]); for (let k = 0; k <= left; k++) share(i + 1, left - k, [...g, k]); }; share(0, f.don, []);
  const ask = (l: (typeof lines)[number]) => (l.ask ??= asks(l.order, f)), wide = every ? 120 : 8;
  let from = 0; for (const [upTo, keep] of [[Math.min(4, holds.length), 60], [Math.min(16, holds.length), wide], [holds.length, 1]] as const) {
    for (const l of lines) for (let j = from; j < upTo; j++) if (!survives(l.order, f, holds[j]!)) l.won++; from = upTo;
    // Among equals: the most counter asked, then the fewest DON!! moved, so more is left if something goes wrong.
    lines.sort((a, b) => b.won - a.won || ask(b) - ask(a) || a.give.reduce((x, y) => x + (y ? 1 : 0), 0) - b.give.reduce((x, y) => x + (y ? 1 : 0), 0)); lines = lines.slice(0, keep); if (keep === wide) next = lines.slice(0, 6).map((l) => ({ ...l })); // copies: the count goes on for those that stay
    if (every && from < holds.length && keep === 60) { // every order of the best dozen ways to give out the DON!!
      const best = lines.slice(0, 12), now = new Set(lines.map((l) => l.order.map((x) => `${x.id}${x.again ?? ""}${x.over}`).join())); for (const b of best) for (const o of orders(b.order.map((x, i) => ({ x, g: b.give[i]! })), 240)) { const k = o.map((y) => `${y.x.id}${y.x.again ?? ""}${y.x.over}`).join(); if (now.has(k)) continue; now.add(k); const l = { order: o.map((y) => y.x), give: o.map((y) => y.g), won: 0 }; for (let j = 0; j < from; j++) if (!survives(l.order, f, holds[j]!)) l.won++; lines.push(l); }
    }
  }
  const b = lines[0], more = next.filter((l) => l.order !== b?.order).slice(0, 5).map((l) => ({ order: tidy(l.order, f.swings), give: l.give, p: l.won / Math.min(16, holds.length), asks: ask(l) })); return b && { order: tidy(b.order, f.swings), give: b.give, p: b.won / holds.length, asks: ask(b), more };
}
/** The next move of a line: the DON!! its first attacker still needs, or the attack. */
export function firstMove(l: Line, legal: readonly LegalAction[], me: PlayerId): LegalAction | undefined {
  const id = l.order[0]!.id, up = l.order[0]!.again; if (up && !legal.some((a) => a.type === "attack" && a.attackerInstanceId === id)) return legal.find((a) => bare(a) === up); return l.give[0]! > 0 ? legal.find((a) => a.type === "attach-don" && a.targetInstanceId === id) : legal.find((a) => a.type === "attack" && a.attackerInstanceId === id && a.targetInstanceId === `${other(me)}-leader`);
}
/** Plays a line on the engine, one move at a time; an attack that is no longer there is left out. */
export class March {
  private at = 0; private paid = 0;
  constructor(readonly line: Line) {}
  /** `s`: the table now. An attack too weak to reach the Leader is not offered until the DON!! make it strong enough, so with an attacker still standing the DON!! come first. */
  next(legal: readonly LegalAction[], me: PlayerId, s?: GameState): LegalAction | undefined {
    const q = s?.players[me], up = (id: string) => !!q && (id === `${me}-leader` ? !q.leaderRested : q.board.some((c) => c.instanceId === id && !c.rested));
    for (; this.at < this.line.order.length; this.at++, this.paid = 0) {
      const w = this.line.order[this.at]!, hit = legal.find((a) => a.type === "attack" && a.attackerInstanceId === w.id && a.targetInstanceId === `${other(me)}-leader`);
      if (!hit && w.again) { const up = legal.find((a) => bare(a) === w.again); if (up) return up; } if (!hit && !(this.paid < this.line.give[this.at]! && up(w.id))) continue;
      if (this.paid < this.line.give[this.at]!) { this.paid++; const d = legal.find((a) => a.type === "attach-don" && a.targetInstanceId === w.id); if (d) return d; if (!hit) continue; }
      this.at++; this.paid = 0; return hit;
    } return;
  }
}
/** The hands the player thinks possible, as card numbers; later in the turn the same ones, cut or filled to the size the hand has now. */
export class Belief {
  constructor(readonly deals: { hand: string[]; life: string[]; deck: string[] }[], readonly probe?: Probe) {}
  static from(worlds: readonly GameState[], me: PlayerId, table = worlds[0]): Belief { return new Belief(worlds.map((z) => { const f = z.players[other(me)], n = (cs: readonly { cardNumber: string }[]) => cs.map((c) => c.cardNumber); return { hand: n(f.hand), life: n(f.life), deck: n(f.deck) }; }), table && new Probe(table, me)); }
  holds(s: GameState, me: PlayerId, most = 64, answers: readonly Guard[] = []): Hold[] {
    const f = s.players[other(me)], g = guards(s, me, this.probe); return this.deals.slice(0, most).map((d, i) => { const h = d.hand.length === f.hand.length ? d.hand : new Rng(`belief/${i}/${f.hand.length}/${f.life.length}`).shuffle([...d.hand, ...d.deck.slice(0, Math.max(0, f.hand.length - d.hand.length))]).slice(0, f.hand.length); return { hand: [...h.map(g), ...answers], life: d.life.slice(-f.life.length || d.life.length).map(g), deck: d.deck.slice(-8).map(g) }; });
  }
}
/** The best line from here and its odds. */
export const look = (s: GameState, me: PlayerId, b: Belief, most?: number, legal = getLegalActions(s, me), every = false) => { const f = front(s, me, legal, b.probe); if (!enough(f)) return; const top = f.swings.filter((x) => !x.again).sort((x, y) => y.over - x.over)[0]; return solve(f, b.holds(s, me, most, top && b.probe?.answers(s, legal.find((a) => a.type === "attack" && a.attackerInstanceId === top.id && a.targetInstanceId === `${other(me)}-leader`))), every); };
