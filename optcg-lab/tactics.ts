// Ways to play laid over the network: tactics.json says which moves a bot likes more or less, and when. Reads only what the player sees.
import { readFileSync } from "node:fs";
import type { GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol"; import { cardRegistry } from "@one-piece-sim/cards"; import { FIELD } from "./imagine.js";
export type Kind = "face" | "board" | "develop" | "guard";
export interface When { /** my Leader */ leader?: string; /** the opponent's Leader */ foe?: string; /** the opponent has at least this much Life */ foeLife?: number; /** I have at least this much Life */ life?: number; turnMin?: number; turnMax?: number; /** I went second */ second?: boolean; /** I still have an attack to make; false: none is left */ canAttack?: boolean; /** my active DON!! cards. Off unless a tactic uses it */ active?: { min?: number; max?: number }; /** all these cards are in my hand */ hand?: string[]; /** none of these cards is in my hand */ lacks?: string[]; /** I have at most this much Life */ lifeMax?: number; /** the opponent has at most this much Life */ foeLifeMax?: number; /** how far ahead I am on the table (`edge`) */ edge?: Edge; /** I have at least `count` Characters of this printed cost or more */ mine?: { cost: number; count: number }; /** DON!! cards on the field, given ones too: I have at least `min`, at most `max`, and at least `behind` fewer than the opponent. Off unless a tactic uses it */ don?: { min?: number; max?: number; behind?: number }; /** the opponent has a Character of this printed power (or cost) or more; with `none`, it has none */ theirs?: { power?: number; cost?: number; none?: true }; /** the opponent has at least this many DON!! cards out */ foeDon?: number; /** and at most this many */ foeDonMax?: number; /** the opponent does not have the DON!! yet for the dearest Character lists of its Leader usually play */ foeShort?: true; /** I have too few attackers ready to end the game this turn: with more of them than the opponent has Life, a plan that holds back lets go */ noKill?: true; /** what the opponent has left to use, Characters in play and cards in hand together (both players can count them): at least `min`, at most `max`. Off unless a tactic uses it */ foeCards?: { min?: number; max?: number }; /** the same for its Characters in play alone */ foeBoard?: { min?: number; max?: number } }
/** Holds while the difference between me and the opponent is between `min` and `max`, in bodies of 5000. The weights say what a point of Life and a card in hand are worth. */
export interface Edge { max?: number; min?: number; life?: number; hand?: number }
export interface Tactic { say: string; source: string; /** never offered to the bots of the world as an idea to try */ off?: true; /** the coin of a bot that follows this only sometimes (`trust`) is thrown once per "match" instead of every turn: a plan is kept or not made at all */ per?: "match"; when?: When; /** the turn to choose after winning the die roll */ start?: "first" | "second"; /** keep an opening hand only with one of these cards */ keep?: string[]; /** a Kind, "leader-face" (my Leader attacks theirs, on top of "face"), or "play:CARD" (put it in play) and "take:CARD" (pick it when an effect offers cards); "put:CARD" and "drop:CARD", see `fate`; "hit:CARD", CARD attacks the Leader, on top of "face"; "attach", give a DON!!; "pass", end the turn; "use:CARD", say yes when CARD asks whether to use its effect; "burn:CARD", CARD as a counter; "act:CARD", the [Activate: Main] of CARD in play or of the Leader; "aim:CARD", an attack on the opponent's Character CARD */ lean: Partial<Record<string, number>>;
  /** stay active instead of attacking: my Characters with at least this printed power (or cost) that a Character or the Leader of the opponent could attack and beat in the next turn with at most `don` DON!! more. `by`: how much less such an attack is liked. `until`: no more once this card is on my side */ spare?: { power?: number; cost?: number; don: number; by: number; until?: string };
  /** keep `don` DON!! active for this card of my hand until I have no attack left: while I could still pay for it, a move that would leave fewer is liked `by` less, and so is the card itself while I can attack. With "put:CARD" it says: attack first, then play it */ save?: { card: string; don: number; by: number };
  /** load attackers and send them at the Leader, one after the other in this order ("leader" is mine): the first that can still attack gets DON!! up to `power`, or as near as the active DON!! allow but not below `least` (default `power`), then attacks. Who cannot reach it is passed over. `by`: how much each of these moves is liked */ arm?: { cards: string[]; power: number; least?: number; by: number };
  /** when this Character of mine is attacked (`leader`: only by the Leader), blocking and countering are liked by `by`; below zero: let it go */ rescue?: { card: string; by: number; leader?: true };
  /** a ceiling on my own DON!! cards: above `max`, giving some back is liked by `by` for each and taking more is disliked as much; a turn that ends above it is worth `worth` less (from -1, lost, to 1, won; only for the bot that plans whole turns). Against cards that need the opponent to be ahead in DON!! */
  purse?: { max: number; by: number; worth: number;
    /** with this counter Event in hand, and an active DON!! to pay for it, the ceiling is `max` instead: used in the opponent's turn it gives DON!! back. Then, on the first attack that comes while I am above the ceiling, using it is liked by `by` */ rescue?: { card: string; max: number; by: number } } }
export const read = (file: string): Record<string, Tactic> => JSON.parse(readFileSync(file, "utf8")).tactics;
export function kind(a: LegalAction, me: PlayerId): Kind | undefined {
  if (a.type === "attack") return a.targetInstanceId.endsWith("-leader") ? "face" : "board"; if (a.type === "play-card" || a.type === "activate-main") return "develop"; if (a.type === "counter" || a.type === "block" || a.type === "activate-counter-event") return "guard"; return;
}
/** An attack worth waiting for: one that at least equals its target. */
export const strong = (a: LegalAction): boolean => a.type === "attack" && !/attack fails/.test((a as any).summary ?? "");
const name = (s: GameState, me: PlayerId, id: string): string => s.players[me].hand.find((h) => h.instanceId === id)?.cardNumber ?? id;
/** What a tactic can say about this move, besides its kind. */
function card(a: LegalAction, s: GameState, me: PlayerId): string | undefined {
  if (a.type === "play-card") return "play:" + name(s, me, a.cardInstanceId); const x = a as any; return a.type === "resolve-effect" && x.option?.kind === "card" && x.option.owner === "self" ? (x.option.zone === "deck" ? "take:" : x.option.zone === "hand" ? "play:" : "own:") + x.optionCardNumber : undefined;
}
/** As `card`, but it tells a card put in play from one thrown away: "play:CARD" also likes discarding CARD when an effect asks for a card from hand. "put:CARD" is only played, "drop:CARD" only discarded. Off unless a tactic uses these names. */
function fate(a: LegalAction, s: GameState, me: PlayerId): string | undefined {
  if (a.type === "play-card") return "put:" + name(s, me, a.cardInstanceId);
  if (a.type === "activate-main") { const h = s.players[me].hand.find((y) => y.instanceId === a.sourceInstanceId); return h && "put:" + h.cardNumber; } // an Event used from hand is an activate-main
  const x = a as any; return a.type === "resolve-effect" && x.option?.kind === "card" && x.option.owner === "self" && x.option.zone === "hand" ? (x.destination?.zone === "trash" ? "drop:" : "put:") + x.optionCardNumber : undefined;
}
/** Moves the other names do not reach. Off unless a tactic uses these names. */
function rest(a: LegalAction, s: GameState, me: PlayerId): string | undefined {
  const x = a as any; if (a.type === "attach-don") return "attach"; if (a.type === "pass" && s.phase === "main" && s.turnPlayerId === me) return "pass"; if (a.type === "counter") return "burn:" + name(s, me, x.cardInstanceId); if (a.type === "activate-main" && !s.players[me].hand.some((h) => h.instanceId === x.sourceInstanceId)) return "act:" + x.sourceCardNumber; if (a.type === "attack" && !x.targetInstanceId.endsWith("-leader")) return "aim:" + s.players[me === "p1" ? "p2" : "p1"].board.find((y) => y.instanceId === x.targetInstanceId)?.cardNumber; return a.type === "resolve-effect" && x.option?.kind === "confirm" && x.option.choice === "apply" ? "use:" + x.sourceCardNumber : undefined;
}
/** What a move of mine costs in active DON!!. */
function price(a: LegalAction, s: GameState, me: PlayerId): number {
  const x = a as any, printed = (c?: string) => (cardRegistry.get(c ?? "") as any)?.cost ?? 0; if (a.type === "attach-don") return 1; if (a.type === "play-card") return printed(name(s, me, a.cardInstanceId)); if (a.type !== "activate-main") return 0;
  return (x.cost?.restsDon ?? 0) + (s.players[me].hand.some((h) => h.instanceId === x.sourceInstanceId) ? printed(x.sourceCardNumber) : 0);
}
function spends(a: LegalAction, s: GameState, me: PlayerId, w: NonNullable<Tactic["save"]>, attack: boolean): boolean {
  const p = s.players[me], n = p.activeDon.length; if (s.phase !== "main" || s.pendingEffect || n < w.don || !p.hand.some((h) => h.cardNumber === w.card)) return false; if (a.type === "play-card" && name(s, me, a.cardInstanceId) === w.card) return attack; return price(a, s, me) > 0 && n - price(a, s, me) < w.don;
}
/** The move `arm` asks for now: a DON!! for the attacker whose turn it is, or its attack on the Leader. */
export function armed(t: NonNullable<Tactic["arm"]>, s: GameState, me: PlayerId, legal: readonly LegalAction[]): ((a: LegalAction) => boolean) | undefined {
  if (s.phase !== "main" || s.turnPlayerId !== me || s.pendingEffect) return; const n = s.players[me].activeDon.length, face = legal.filter((a) => a.type === "attack" && a.targetInstanceId.endsWith("-leader")) as any[];
  for (const c of t.cards) for (const a of face) { if (c !== (a.attackerIsLeader ? "leader" : s.players[me].board.find((y) => y.instanceId === a.attackerInstanceId)?.cardNumber)) continue;
    const goal = Math.min(t.power, a.attackPower + 1000 * n); if (goal < (t.least ?? t.power)) continue; return a.attackPower >= goal ? (x) => x === a || x.actionId === a.actionId : (x) => x.type === "attach-don" && (x as any).targetInstanceId === a.attackerInstanceId; }
  return;
}
/** Bodies in play, Life and cards in hand, mine minus theirs. A body counts by its printed power: 0.4 for a small one, 2 for 10000 or more. Only what both players see. */
export function edge(s: GameState, me: PlayerId, w: Edge = {}): number {
  const side = (p: GameState["players"][PlayerId]) => p.board.reduce((a, c) => a + Math.min(2, Math.max(0.4, ((cardRegistry.get(c.cardNumber) as any)?.power ?? 0) / 5000)), 0) + (w.life ?? 0.5) * p.life.length + (w.hand ?? 0.5) * p.hand.length;
  return side(s.players[me]) - side(s.players[me === "p1" ? "p2" : "p1"]);
}
/** The cost of the dearest Character that lists of this Leader play at least one copy of on average: common knowledge, not this opponent's list. */
const dear = new Map<string, number>(); export function dearest(leader: string): number {
  let x = dear.get(leader); if (x === undefined) { const l = FIELD[leader] ?? [], n = l.reduce((a, [k]) => a + k, 0), c = new Map<string, number>(); for (const [k, y] of l) for (const [i, m] of Object.entries(y)) c.set(i, (c.get(i) ?? 0) + (k * m) / n);
    x = Math.max(0, ...[...c].filter(([i, m]) => m >= 1 && (cardRegistry.get(i) as any)?.category === "character").map(([i]) => (cardRegistry.get(i) as any).cost ?? 0)); dear.set(leader, x); } return x;
}
/** All the DON!! a player has out, wherever they are. */
export const dons = (p: GameState["players"][PlayerId]): number => p.activeDon.length + p.restedDon.length + p.leaderAttachedDon.length + p.board.reduce((a, c) => a + (c.attachedDon?.length ?? 0), 0);
/** How many DON!! cards this move gives back (below zero) or takes from the DON!! deck. */
export function donMove(a: LegalAction): number { const x = a as any; if (x.cost?.returnsDon) return -x.cost.returnsDon; const m = x.option?.kind === "mode" && /^don-(\d+)$/.exec(x.option.mode); return m ? Number(m[1]) : 0; }
const held = (s: GameState, me: PlayerId, n: string): boolean => s.players[me].hand.some((h) => h.cardNumber === n);
/** The ceiling as it stands. In the turn itself the DON!! that will pay for the rescue still has to be left active, which only the end of the turn shows. */
const ceiling = (t: Tactic, s: GameState, me: PlayerId): number => { const { max, rescue: r } = t.purse!; return r && held(s, me, r.card) && s.players[me].activeDon.length > 0 ? Math.max(max, r.max) : max; };
const rescue = (t: Tactic, s: GameState, me: PlayerId, a: LegalAction): number => { const r = t.purse?.rescue; return r && a.type === "activate-counter-event" && a.sourceCardNumber === r.card && s.turnPlayerId !== me && dons(s.players[me]) > t.purse!.max ? r.by : 0; };
const purse = (t: Tactic, s: GameState, me: PlayerId, a: LegalAction): number => { const d = donMove(a); if (!t.purse || !d) return 0; const n = dons(s.players[me]), max = s.turnPlayerId === me ? ceiling(t, s, me) : t.purse.max; return d < 0 ? t.purse.by * Math.min(-d, Math.max(0, n - max)) : -t.purse.by * Math.min(d, Math.max(0, n + d - max)); };
/** What the ceilings that hold now take away from a position in which my turn has just ended. */
export const toll = (s: GameState, me: PlayerId, tactics: readonly Tactic[]): number => (s.turnPlayerId === me ? 0 : tactics.reduce((x, t) => x + (t.purse && dons(s.players[me]) > ceiling(t, s, me) && holds(t.when, s, me, []) ? t.purse.worth : 0), 0));
/** Would the opponent beat this Character of mine in battle, once rested, with at most `don` DON!! more? Read from printed powers, as a player does at a glance. */
export function exposed(s: GameState, me: PlayerId, id: string, w: NonNullable<Tactic["spare"]>): boolean {
  const c = s.players[me].board.find((x) => x.instanceId === id); if (!c || (w.until && s.players[me].board.some((x) => x.cardNumber === w.until))) return false; const of = (n: string) => cardRegistry.get(n) as any, m = of(c.cardNumber), q = s.players[me === "p1" ? "p2" : "p1"]; if ((m?.power ?? 0) < (w.power ?? 0) || (m?.cost ?? 0) < (w.cost ?? 0)) return false;
  return Math.max(of(q.leaderCardNumber)?.power ?? 0, ...q.board.map((x) => of(x.cardNumber)?.power ?? 0)) + 1000 * w.don >= (m?.power ?? 0);
}
export function holds(w: When | undefined, s: GameState, me: PlayerId, legal: readonly LegalAction[]): boolean {
  if (!w) return true; const p = s.players[me], q = s.players[me === "p1" ? "p2" : "p1"];
  if (w.edge) { const e = edge(s, me, w.edge); if ((w.edge.max !== undefined && e > w.edge.max) || (w.edge.min !== undefined && e < w.edge.min)) return false; }
  if (w.mine && p.board.filter((c) => ((cardRegistry.get(c.cardNumber) as any)?.cost ?? 0) >= w.mine!.cost).length < w.mine.count) return false;
  if (w.don) { const has = (x: typeof p) => x.activeDon.length + x.restedDon.length + x.leaderAttachedDon.length + x.board.reduce((a, c) => a + (c.attachedDon?.length ?? 0), 0), d = has(p); if (d < (w.don.min ?? 0) || d > (w.don.max ?? 99) || (w.don.behind !== undefined && has(q) - d < w.don.behind)) return false; }
  if (w.theirs && q.board.some((c) => { const m = cardRegistry.get(c.cardNumber) as any; return (m?.power ?? 0) >= (w.theirs!.power ?? 0) && (m?.cost ?? 0) >= (w.theirs!.cost ?? 0); }) === !!w.theirs.none) return false;
  const has = (n: string) => p.hand.some((h) => h.cardNumber === n); if ((w.hand && !w.hand.every(has)) || w.lacks?.some(has) || (w.lifeMax !== undefined && p.life.length > w.lifeMax) || (w.foeLifeMax !== undefined && q.life.length > w.foeLifeMax)) return false;
  if (w.canAttack === false && legal.some(strong)) return false; if (w.active && (p.activeDon.length < (w.active.min ?? 0) || p.activeDon.length > (w.active.max ?? 99))) return false;
  if (w.foeCards) { const n = q.board.length + q.hand.length; if (n < (w.foeCards.min ?? 0) || n > (w.foeCards.max ?? 99)) return false; } if (w.foeBoard && (q.board.length < (w.foeBoard.min ?? 0) || q.board.length > (w.foeBoard.max ?? 99))) return false;
  if (w.foeDon !== undefined && dons(q) < w.foeDon) return false; if (w.foeDonMax !== undefined && dons(q) > w.foeDonMax) return false; if (w.foeShort && dons(q) >= dearest(q.leaderCardNumber)) return false; if (w.noKill && p.board.filter((c) => !c.rested).length + (p.leaderRested ? 0 : 1) > q.life.length) return false;
  return !(w.leader && w.leader !== p.leaderCardNumber) && !(w.foe && w.foe !== q.leaderCardNumber) && !(w.foeLife !== undefined && q.life.length < w.foeLife) && !(w.life !== undefined && p.life.length < w.life) && !(w.turnMin !== undefined && s.turn < w.turnMin) && !(w.turnMax !== undefined && s.turn > w.turnMax) && !(w.second !== undefined && w.second !== ((s.turnPlayerId === me) === (s.turn % 2 === 0))) && !(w.canAttack && !legal.some(strong));
}
/** How much the tactics that hold now like a move, in natural-log units; nothing if none holds. */
export function liking(s: GameState, me: PlayerId, tactics: readonly Tactic[], legal: readonly LegalAction[]): ((a: LegalAction) => number) | undefined {
  const on = tactics.filter((t) => holds(t.when, s, me, legal)); if (!on.length) return; const attack = on.some((t) => t.save) && legal.some(strong), arms = on.flatMap((t) => { const f = t.arm && armed(t.arm, s, me, legal); return f ? [[f, t.arm!.by] as const] : []; }), hit = (s as any).activeAttack, prey = hit && s.players[me].board.find((c) => c.instanceId === hit.targetInstanceId)?.cardNumber;
  return (a) => { const k = kind(a, me), c = card(a, s, me), f = fate(a, s, me), z = rest(a, s, me); return arms.reduce((x, [f, by]) => x + (f(a) ? by : 0), 0) + on.reduce((x, t) => x + (t.rescue && k === "guard" && prey === t.rescue.card && (!t.rescue.leader || hit.attackerInstanceId.endsWith("-leader")) ? t.rescue.by : 0) + ((k && t.lean[k]) || 0) + ((k === "face" && t.lean["hit:" + s.players[me].board.find((y) => y.instanceId === (a as any).attackerInstanceId)?.cardNumber]) || 0) + ((k === "face" && t.lean["leader-face"] && (a as any).attackerInstanceId.endsWith("-leader") && t.lean["leader-face"]) || 0) + ((c && t.lean[c]) || 0) + ((f && t.lean[f]) || 0) + ((z && t.lean[z]) || 0) + purse(t, s, me, a) + rescue(t, s, me, a) - (t.spare && a.type === "attack" && exposed(s, me, a.attackerInstanceId, t.spare) ? t.spare.by : 0) - (t.save && spends(a, s, me, t.save, attack) ? t.save.by : 0) + (a.type === "mulligan-decision" && t.keep ? (t.keep.some((y) => s.players[me].hand.some((h) => h.cardNumber === y)) === (a.decision === "keep") ? 9 : -9) : 0), 0); };
}
/** The network's liking for each move, leaned by the tactics that hold now. `probs` is not changed. */
export function lean(probs: ArrayLike<number>, off: readonly LegalAction[], s: GameState, me: PlayerId, tactics: readonly Tactic[], legal = off): number[] {
  const like = liking(s, me, tactics, legal); if (!like) return Array.from(probs);
  const l = off.map((a, i) => Math.max(probs[i]!, 1e-6) * Math.exp(like(a))), z = l.reduce((a, b) => a + b, 0); return l.map((x) => x / z);
}
