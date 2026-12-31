// Puzzles: one turn, a win hidden in it, and an opponent who answers in the worst way for you. Both hands and the opponent's Life are known, so whether a position is won is a fact, not an estimate:
// Solver plays out the turn on the real engine, every line of ours against every answer of theirs. Runs in Node (puzzle-make.ts, puzzle-test.ts) and in the page (page/letale-worker.ts).
import { cardRegistry } from "@one-piece-sim/cards";
import { applyOfferedAction, battleAttackPower, createGame, currentPower, donPowerApplies, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";

export const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
export const step = (s: GameState, a: LegalAction): GameState => applyOfferedAction(s, toGameAction(a, s.revision), a).state as GameState;
/** The attacker of a puzzle is always p1. */
export const ME: PlayerId = "p1";
export const over = (s: GameState): boolean => s.phase === "finished" || s.turnPlayerId !== ME;
/** A choice of the main phase, with nothing pending. */
export const free = (s: GameState): boolean => s.phase === "main" && !s.pendingEffect && !s.pendingTrigger && !s.activeAttack && s.activePlayer === ME && s.turnPlayerId === ME;

const DROP = new Set(["events", "eventSequence", "revision", "rngState", "seed", "gameId", "recordedShuffles", "protocolVersion", "rulesVersion", "timeLimit", "players", "oncePerTurn"]);
const ID = /p[12]-card-\d+/g, decks = new WeakMap<object, string>();
const deckOf = (d: readonly { instanceId: string }[]) => { let x = decks.get(d); if (x === undefined) decks.set(d, (x = `${d.length}${d[0]?.instanceId ?? ""}${d.at(-1)?.instanceId ?? ""}`.replace(/p[12]-card-/g, "."))); return x; };
/** Two positions with the same key are the same position: copies of a card are interchangeable, and so are DON!! cards. */
export function key(s: GameState): string {
  const name = new Map<string, string>(), out: unknown[] = [], once = s.oncePerTurn, a = s.activeAttack;
  for (const q of ["p1", "p2"] as const) {
    const p = s.players[q];
    const board = p.board.map((c) => { const { instanceId: id, attachedDon, ...rest } = c as any; return [`${JSON.stringify(rest)}+${attachedDon?.length ?? 0}${once.filter((x) => x.match(ID)?.includes(id)).map((x) => x.split(id).join("#")).sort().join()}${a?.attackerInstanceId === id ? "A" : ""}${a?.targetInstanceId === id ? "T" : ""}${s.negatedEffects?.some((x) => x.instanceId === id) ? "N" : ""}`, id] as [string, string]; }).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
    let last = "", rank = -1; for (const [d, id] of board) { if (d !== last) { rank++; last = d; } name.set(id, `${q}b${rank}`); }
    for (const [z, cs] of [["h", p.hand], ["l", p.life], ["t", p.trash]] as const) for (const c of cs) name.set(c.instanceId, `${q}${z}${c.cardNumber}`);
    if (p.stage) name.set(p.stage.instanceId, `${q}s`);
    const { deck, hand, life, trash, board: _b, stage, donDeck, activeDon, restedDon, leaderAttachedDon, ...rest } = p as any;
    out.push(board.map((x) => x[0]), hand.map((c: any) => c.cardNumber).sort(), life.map((c: any) => c.cardNumber + (c.faceUp ? "u" : "")), trash.map((c: any) => c.cardNumber).sort(), stage && [stage.cardNumber, stage.rested], deckOf(deck), donDeck.length, activeDon.length, restedDon.length, leaderAttachedDon.length, rest);
  }
  const rest: Record<string, unknown> = {}; for (const k in s) if (!DROP.has(k)) rest[k] = (s as any)[k];
  out.push(rest, once.filter((x) => !/p[12]-card-/.test(x)).slice().sort());
  return JSON.stringify(out).replace(ID, (id) => name.get(id) ?? id).replace(/p[12]-don-\d+/g, "D");
}

/** By how much the attack in course wins (0: it just hits; below: it is stopped). */
export const gap = (s: GameState): number => { const a = s.activeAttack!; return battleAttackPower(s) - currentPower(s, a.defenderPlayerId, a.targetInstanceId, donPowerApplies(s, a.defenderPlayerId)) - a.counterPower; };
export class Spent extends Error {}
export interface SolveOptions { /** positions to look at before giving up (Spent) */ most: number; /** Look at every move of both sides. Without it, two things nobody gains from are left out: DON!! given to a card that does not attack or act next, and a counter that does not stop the attack. */ full?: boolean; until?: () => boolean }
export class Solver {
  readonly known = new Map<string, boolean>(); looked = 0; /** the winning move from a position of ours, the answer that saves them from one of theirs */ readonly best = new Map<string, string>();
  constructor(readonly opt: SolveOptions) {}
  /** What is worth looking at from here, the likeliest first. `load`: the card DON!! have just been given to. */
  moves(s: GameState, load?: string, L: readonly LegalAction[] = getLegalActions(s, s.activePlayer)): LegalAction[] {
    const me = s.activePlayer, full = this.opt.full; if (L.length < 2) return [...L];
    if (me === ME) {
      if (s.phase !== "main" || s.pendingEffect) return [...L];
      const seen = new Set<string>(), keep = L.filter((a) => {
        if (a.type === "pass") return false;
        if (load && !full && !(a.type === "attack" && a.attackerInstanceId === load) && !(a.type === "attach-don" && a.targetInstanceId === load) && !(a.type === "activate-main" && a.sourceInstanceId === load)) return false;
        if (a.type === "attach-don" && !full && !load) { const id = a.targetInstanceId, c = s.players[ME].board.find((x) => x.instanceId === id); if (c ? c.rested : s.players[ME].leaderRested) return L.some((x) => x.type === "activate-main" && x.sourceInstanceId === id); }
        // an attack that cannot win its battle and does nothing by being declared
        if (a.type === "attack" && !full && a.whenAttackingInert && a.attackPower !== undefined && a.attackPower < (a.effectiveTargetPower ?? a.targetPower ?? 0)) return false;
        if (a.type === "play-card") { const n = s.players[ME].hand.find((c) => c.instanceId === a.cardInstanceId)?.cardNumber ?? a.cardInstanceId; if (seen.has(n)) return false; seen.add(n); }
        return true;
      });
      const rank = (a: LegalAction) => (a.type === "attack" ? (a.targetInstanceId.endsWith("leader") ? 2 : 4) : a.type === "activate-main" ? 0 : a.type === "play-card" ? 1 : 3); return keep.sort((a, b) => rank(a) - rank(b));
    }
    if (s.phase === "counter" && s.activeAttack && !s.pendingEffect) {
      const d = gap(s), begun = s.activeAttack.counterPower > 0, seen = new Set<string>(), hand = s.players[me].hand, one = L.filter((a) => { if (a.type !== "counter" && a.type !== "activate-counter-event") return true; const id = a.type === "counter" ? a.cardInstanceId : a.eventInstanceId, k = `${a.type}${hand.find((c) => c.instanceId === id)?.cardNumber}${(a as any).targetInstanceId ?? ""}`; if (seen.has(k)) return false; seen.add(k); return true; });
      if (full) return one;
      const pass = one.filter((a) => a.type === "pass"), rest = one.filter((a) => a.type !== "pass"); if (d < 0) return pass;
      // counters that change nothing are left out; the smallest ones that do the job come first
      const plain = rest.filter((a) => a.type === "counter" && !(a as any).targetInstanceId) as (LegalAction & { counterPower?: number })[], odd = rest.filter((a) => a.type !== "counter"), most = hand.reduce((n, c) => n + Math.max(0, ...L.filter((a) => a.type === "counter" && a.cardInstanceId === c.instanceId).map((a: any) => a.counterPower ?? 0)), 0);
      const able = most > d || odd.length ? plain : []; able.sort((a, b) => { const x = (a.counterPower ?? 0) - d, y = (b.counterPower ?? 0) - d; return (x > 0 ? 0 : 1) - (y > 0 ? 0 : 1) || Math.abs(x) - Math.abs(y); });
      return begun && !odd.length && able.length ? able : [...able, ...odd, ...pass];
    }
    if (s.phase === "block") return [...L].sort((a, b) => (a.type === "pass" ? 1 : 0) - (b.type === "pass" ? 1 : 0));
    return [...L];
  }
  /** Is this position won for p1 within the turn, whatever they answer? */
  wins(s: GameState, load?: string): boolean {
    if (s.phase === "finished") return s.winner === ME; if (s.turnPlayerId !== ME) return false;
    let L: readonly LegalAction[]; for (; (L = getLegalActions(s, s.activePlayer)).length === 1; ) { if (L[0]!.type === "pass" && free(s)) return false; s = step(s, L[0]!); if (s.phase === "finished") return s.winner === ME; if (s.turnPlayerId !== ME) return false; load = undefined; }
    const k = key(s) + (load && !this.opt.full ? `|${s.players[ME].board.findIndex((c) => c.instanceId === load)}` : ""), was = this.known.get(k); if (was !== undefined) return was;
    if (++this.looked > this.opt.most || (this.looked % 256 === 0 && this.opt.until?.())) throw new Spent(); this.known.set(k, false);
    const mine = s.activePlayer === ME; let r = !mine;
    for (const a of this.moves(s, load, L)) { const z = step(s, a), w = this.wins(z, !this.opt.full && a.type === "attach-don" ? a.targetInstanceId : undefined); if (w === mine) { r = mine; this.best.set(k, a.actionId.replace(/^r\d+:/, "")); break; } }
    this.known.set(k, r); return r;
  }
}
/** What a draw gives in a puzzle: a card nobody knows, that does nothing. No solution can rest on it. */
export const UNKNOWN = "X-000";
if (!cardRegistry.has(UNKNOWN)) { const base = [...cardRegistry.values()].find((c) => c.category === "character" && !(c as any).rules.hasPrintedEffect && !(c as any).rules.hasTrigger)!; cardRegistry.set(UNKNOWN, { ...base, cardNumber: UNKNOWN, name: "Carta sconosciuta", category: "event", cost: 10, power: undefined, counter: undefined, colors: [], types: [], attribute: undefined, rules: { ...(base as any).rules, tokens: [], clauses: [], nameAliases: [] } } as any); }
/** A puzzle as it is written down: card numbers only. Board cards may carry "z" (rested), "s" (played this turn), "+n" (n DON!! attached). */
export interface Side { leader: string; /** Leader rested */ tired?: 1; don: number; /** rested DON!! */ spent?: number; life: string[] | number; board: string[]; hand: string[]; stage?: string; trash?: string[] }
export interface Sketch { me: Side; foe: Side }
let bare: GameState | null = null;
export function build(k: Sketch): GameState {
  if (!bare) { const d = { leader: k.me.leader, cards: Array(50).fill(UNKNOWN) }; let s = createGame({ gameId: "g", p1: d, p2: d, seed: "puzzle", startingPlayer: "p1" } as any) as GameState; for (let i = 0; s.turn < 9 && i < 400; i++) { const L = getLegalActions(s, s.activePlayer); s = step(s, L.find((a) => a.type === "pass" || (a.type === "mulligan-decision" && a.decision === "keep")) ?? L[0]!); } bare = clean(s); }
  const s = structuredClone(bare); s.oncePerTurn = [];
  for (const [q, x] of [["p1", k.me], ["p2", k.foe]] as const) {
    let n = 0, d = 0; const p = s.players[q] as any, card = (c: string) => ({ instanceId: `${q}-card-${++n}`, cardNumber: c }), don = (m: number) => Array.from({ length: m }, () => `${q}-don-${++d}`);
    p.leaderCardNumber = x.leader; p.leaderRested = !!x.tired; p.hand = x.hand.map(card); p.life = (typeof x.life === "number" ? Array(x.life).fill(UNKNOWN) : x.life).map(card); p.trash = (x.trash ?? []).map(card); p.stage = x.stage ? { ...card(x.stage), rested: false } : null;
    p.activeDon = don(x.don); p.restedDon = don(x.spent ?? 0); p.leaderAttachedDon = [];
    p.board = x.board.map((c) => { const m = /^([A-Z0-9-]+?)(z?)(s?)(?:\+(\d))?$/.exec(c)!; return { ...card(m[1]!), rested: !!m[2], playedTurn: m[3] ? s.turn : s.turn - 2, ...(m[4] ? { attachedDon: don(Number(m[4])) } : {}) }; });
    p.deck = Array.from({ length: 9 }, () => card(UNKNOWN)); p.donDeck = don(Math.max(0, (donDeck(x.leader)) - d));
  }
  return s;
}
const donDeck = (l: string) => (cardRegistry.get(l) as any)?.rules?.donDeckSize ?? 10;
/** A position without its past: what is left is what a player could see on the table. */
export function clean(s: GameState): GameState { return { ...s, events: [], eventSequence: 0, revision: 0, recordedShuffles: undefined, gameId: "g" } as GameState; }
export const bareId = (a: LegalAction): string => a.actionId.replace(/^r\d+:/, "");
/** A whole decision of ours: DON!! given to a card go with what that card does next. */
export interface Choice { moves: LegalAction[]; to: GameState; /** DON!! given first */ don: number }
/** Every whole decision from here: each attacker with each number of DON!!, each card played, each ability. */
export function choices(s: GameState, v: Solver): Choice[] {
  const out: Choice[] = []; if (s.activePlayer !== ME || over(s)) return out; if (!free(s)) return v.moves(s).map((a) => ({ moves: [a], to: step(s, a), don: 0 }));
  const go = (z: GameState, load: string | undefined, before: LegalAction[]) => { for (const a of v.moves(z, load)) { if (a.type === "attach-don") { if (!load || a.targetInstanceId === load) go(step(z, a), a.targetInstanceId, [...before, a]); } else out.push({ moves: [...before, a], to: step(z, a), don: before.length }); } }; go(s, undefined, []); return out;
}
const eased = new WeakMap<Solver, Map<string, number>>();
/** How easy it is to go on winning from here: 1 is won already, 0 is lost. The best answers of theirs make it small. */
export function ease(s: GameState, v: Solver): number {
  if (over(s)) return s.winner === ME ? 1 : 0; let m = eased.get(v); if (!m) eased.set(v, (m = new Map())); const k = key(s), was = m.get(k); if (was !== undefined) return was; if (!v.wins(s)) { m.set(k, 0); return 0; }
  let r: number; if (s.activePlayer === ME) { const c = choices(s, v); r = c.length === 1 ? ease(c[0]!.to, v) : (c.filter((x) => v.wins(x.to)).length / Math.max(1, c.length)) * 0.9; } else r = Math.min(...v.moves(s).map((a) => ease(step(s, a), v))); m.set(k, r); return r;
}
/** Their answer: one that saves them if there is any, or else the one that leaves the fewest ways to win. */
export function answer(s: GameState, v: Solver): LegalAction { const L = v.moves(s); if (L.length < 2) return L[0] ?? getLegalActions(s, s.activePlayer)[0]!; let best = L[0]!, low = 9; for (const a of L) { const e = ease(step(s, a), v); if (e < low) { low = e; best = a; } if (!e) break; } return best; }
/** The winning choice shown as the solution: of those that win, the one that spends least and leaves the easiest game. */
export function solution(s: GameState, v: Solver): Choice | null { let best: Choice | null = null, top = -1; for (const c of choices(s, v)) { if (!v.wins(c.to)) continue; const last = c.moves.at(-1)!, e = ease(c.to, v) - c.don * 0.01 - (last.type.startsWith("activate") ? 0.1 : 0) + (over(c.to) ? 1 : 0); if (e > top) { top = e; best = c; } } return best; }
