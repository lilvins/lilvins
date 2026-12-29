// A match told as whole plays: the saved moves are played again on the engine, then every small choice (order the cards, no block, no more counters) joins the play it belongs to.
// Nothing here touches the page: page/story.ts puts it in words, page/table.ts shows it on the table, page/viewer.ts is what the reader drives.
import { applyOfferedAction, battleAttackPower, createGame, currentPower, donPowerApplies, findOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { cards } from "@one-piece-sim/cards";
import type { LegalAction, PlayerId, PublicEvent } from "@one-piece-sim/protocol";

export type Seat = PlayerId;
export const across = (p: Seat): Seat => (p === "p1" ? "p2" : "p1");
/** One saved move, as the engine took it. `before` and `after` are the engine's own states: read only. */
export interface Move { index: number; who: Seat; turn: number; before: GameState; after: GameState; action: LegalAction; events: readonly PublicEvent[] }
/** A card or a Leader on the table, by the engine's id ("p1-leader", "p1-card-14"). */
export interface Ref { id: string; card: string; seat: Seat; leader: boolean }
export type Zone = "deck" | "hand" | "life" | "board" | "stage" | "trash" | /** a Life card turned up, while its Trigger is being settled */ "reveal";
/** A card that changed place, whatever moved it. */
export interface Shift { id: string; card: string; seat: Seat; from: Zone; to: Zone }
/** A search or a look at hidden cards: what was seen, what could be taken, what was taken (card numbers). */
export interface Look { source: string; seat: Seat; cards: string[]; can: string[]; took: string[] }
export interface Battle {
  attacker: Ref; /** as declared */ aimed: Ref; blocker: Ref | null; /** who was hit in the end: the blocker, or the target after a redirection */ target: Ref;
  /** the attacker's power when declared, and at the end */ declared: number; attack: number;
  /** the target's power with no counters, and at the end */ bare: number; defense: number;
  counters: { card: string; power: number; event: boolean }[];
  /** counter power printed in the defender's hand when it had to answer, and how many cards carry it: both hands are open to who watches */ held: number; holding: number;
  outcome: "stopped" | "ko" | "saved" | "life" | "win" | "void"; /** Life cards lost, in order, and where each went */ lives: { card: string; to: Zone; trigger: boolean }[];
}
/** What a stop of the animation shows. The table must read well on each of them. */
export type BeatKind = "open" | "do" | "effect" | "declare" | "block" | "counter" | "result" | "trigger";
export interface Beat { kind: BeatKind; /** the moves that make it, inclusive */ first: number; last: number; /** the table once it is done */ state: GameState; shifts: Shift[]; events: PublicEvent[]; /** cards to light up */ hot: string[]; /** counters played so far, in a battle */ power?: { attack: number; defense: number } }
export type PlayKind = "start" | "mulligan" | "turn" | "card" | "ability" | "don" | "attack" | "end";
export interface Play {
  n: number; kind: PlayKind; who: Seat; /** 0 before the first turn */ turn: number; first: number; last: number;
  /** the card played, activated, attacking or given DON!! */ main: Ref | null; /** DON!! given by hand in this play, to `main` */ don: number;
  battle: Battle | null; looks: Look[]; shifts: Shift[]; beats: Beat[]; /** the table before and after */ from: GameState; to: GameState;
}
export interface Turn { turn: number; who: Seat; /** indices in plays, inclusive */ first: number; last: number; life: Record<Seat, [before: number, after: number]> }
export interface Tale { moves: Move[]; plays: Play[]; turns: Turn[]; winner: Seat | null; end: GameState }
export interface Setup { p1: { leader: string; cards: readonly string[] }; p2: { leader: string; cards: readonly string[] }; seed: string; startingPlayer: Seat; gameId?: string }

export function rerun(setup: Setup, saved: readonly (number | string)[]): Move[] {
  let s = createGame({ gameId: "g", ...setup } as any) as GameState; const out: Move[] = [];
  for (const [index, x] of saved.entries()) {
    const legal = getLegalActions(s, s.activePlayer), action = typeof x === "number" ? legal[x] : findOfferedAction(legal, x); if (!action) throw new Error(`mossa ${index + 1} sconosciuta`);
    const r = applyOfferedAction(s, toGameAction(action, s.revision), action), after = r.state as GameState; out.push({ index, who: s.activePlayer, turn: s.phase === "mulligan" ? 0 : s.turn, before: s, after, action, events: r.events as readonly PublicEvent[] }); s = after;
  }
  return out;
}
export function refOf(s: GameState, id: string): Ref | null {
  for (const seat of ["p1", "p2"] as const) { const p = s.players[seat]; if (id === `${seat}-leader`) return { id, card: p.leaderCardNumber, seat, leader: true }; for (const c of [...p.board, ...(p.stage ? [p.stage] : []), ...p.hand, ...p.trash, ...p.life, ...p.deck]) if (c.instanceId === id) return { id, card: c.cardNumber, seat, leader: false }; }
  return null;
}
const zones = (s: GameState) => { const at = new Map<string, { zone: Zone; seat: Seat; card: string }>(); for (const seat of ["p1", "p2"] as const) { const p = s.players[seat]; for (const [zone, cs] of [["deck", p.deck], ["hand", p.hand], ["life", p.life], ["board", p.board], ["stage", p.stage ? [p.stage] : []], ["trash", p.trash]] as const) for (const c of cs) at.set(c.instanceId, { zone, seat, card: c.cardNumber }); } const t = s.pendingTrigger; if (t) at.set(t.card.instanceId, { zone: "reveal", seat: t.playerId, card: t.card.cardNumber }); return at; };
export function shiftsOf(a: GameState, b: GameState): Shift[] { const x = zones(a), out: Shift[] = []; for (const [id, t] of zones(b)) { const f = x.get(id); if (f && f.zone !== t.zone) out.push({ id, card: t.card, seat: t.seat, from: f.zone, to: t.zone }); } return out; }
/** Power now, without the counters of the battle in course. DON!! count only in their owner's turn. */
export const powerOf = (s: GameState, r: Pick<Ref, "seat" | "id">) => currentPower(s, r.seat, r.id, donPowerApplies(s, r.seat));
const clash = (s: GameState) => { const a = s.activeAttack!, t = refOf(s, a.targetInstanceId); return { attack: battleAttackPower(s), defense: (t ? powerOf(s, t) : 0) + a.counterPower }; };
const free = (m: Move) => m.before.phase === "main" && !m.before.pendingEffect && m.before.activePlayer === m.before.turnPlayerId && ["play-card", "attach-don", "activate-main", "attack", "pass"].includes(m.action.type);

function beat(kind: BeatKind, ms: Move[], hot: string[]): Beat { const a = ms[0]!, b = ms.at(-1)!; return { kind, first: a.index, last: b.index, state: b.after, shifts: shiftsOf(a.before, b.after), events: ms.flatMap((m) => [...m.events]), hot, ...(b.after.activeAttack ? { power: clash(b.after) } : {}) }; }
const touched = (m: Move): string[] => { const a = m.action as any; return [a.attackerInstanceId, a.targetInstanceId, a.cardInstanceId, a.blockerInstanceId, a.sourceInstanceId, a.eventInstanceId, a.option?.card?.instanceId].filter(Boolean); };
const fromDeck = (a: LegalAction) => (a.type === "resolve-effect" && a.option.kind === "card" && a.option.zone === "deck" ? a.option.card : null);
/** The looks at hidden cards made in these moves (the same reading as page/seen.ts, which works on saved ids). */
function looksOf(ms: Move[]): Look[] {
  const out: Look[] = [];
  ms.forEach((m, i) => {
    const shown = m.events.filter((e) => e.type === "card-revealed" && e.visibleTo) as Extract<PublicEvent, { type: "card-revealed" }>[]; if (!shown.length) return; const source = shown.at(-1)!.sourceCardNumber, seat = shown.at(-1)!.visibleTo!, can = new Map<string, string>(), took: string[] = [];
    for (const n of ms.slice(i + 1)) { if (n.who !== seat || !n.before.pendingEffect) break; const of = getLegalActions(n.before, seat).filter((a) => a.type === "resolve-effect" && a.sourceCardNumber === source); if (!of.length) break; for (const a of of) { const c = fromDeck(a); if (c) can.set(c.instanceId, c.cardNumber); } const c = fromDeck(n.action); if (c) took.push(c.cardNumber); else if (can.size) break; }
    out.push({ source, seat, cards: shown.filter((e) => e.sourceCardNumber === source).map((e) => e.cardNumber), can: [...can.values()], took });
  });
  return out;
}
function fight(ms: Move[], at: number): { battle: Battle; beats: Beat[] } {
  const d = ms[at]!, a = d.action as Extract<LegalAction, { type: "attack" }>, seat = across(d.who), attacker = refOf(d.before, a.attackerInstanceId)!, aimed = refOf(d.before, a.targetInstanceId)!, beats: Beat[] = [], open = clash(d.after), rest = ms.slice(at + 1);
  const b: Battle = { attacker, aimed, blocker: null, target: aimed, declared: open.attack, attack: open.attack, bare: open.defense, defense: open.defense, counters: [], held: 0, holding: 0, outcome: "void", lives: [] };
  beats.push(beat("declare", [d], [attacker.id, aimed.id])); let done = false, asked = false;
  for (const m of rest) {
    const now = m.before.activeAttack, over = m.events.find((e) => e.type === "battle-resolved") as Extract<PublicEvent, { type: "battle-resolved" }> | undefined;
    if (now) { const c = clash(m.before); b.attack = c.attack; b.defense = c.defense; b.bare = c.defense - now.counterPower; b.target = refOf(m.before, now.targetInstanceId) ?? b.target; }
    if (now && !asked && (m.before.phase === "block" || m.before.phase === "counter")) { asked = true; for (const c of m.before.players[seat].hand) { const w = cards.get(c.cardNumber)?.counter ?? 0; if (w) { b.held += w; b.holding++; } } }
    if (m.action.type === "block") { b.blocker = refOf(m.before, m.action.blockerInstanceId); b.target = b.blocker ?? b.target; beats.push(beat("block", [m], [attacker.id, m.action.blockerInstanceId])); }
    else if (m.action.type === "counter" || m.action.type === "activate-counter-event") { const e = m.events.find((e) => e.type === "counter-used") as any, event = m.action.type === "activate-counter-event", card = event ? (m.action as any).sourceCardNumber : refOf(m.before, (m.action as any).cardInstanceId)!.card; b.counters.push({ card, power: e?.power ?? (m.action as any).counterPower ?? 0, event }); beats.push(beat("counter", [m], [b.target.id])); }
    else if (over) { b.attack = over.attackPower; b.defense = over.defensePower; done = true; b.outcome = over.outcome === "defended" ? "stopped" : over.outcome === "character-ko" ? "ko" : over.outcome === "game-win" ? "win" : "life"; beats.push(beat("result", [m], [attacker.id, b.target.id])); }
    else if (m.action.type === "resolve-trigger") beats.push(beat("trigger", [m], touched(m)));
    else if (m.action.type !== "pass") beats.push(beat("effect", [m], touched(m)));
    else { const l = beats.at(-1)!, x = beat(l.kind, ms.slice(l.first - ms[0]!.index, m.index - ms[0]!.index + 1), l.hot); beats[beats.length - 1] = x; } // no block, no more counters: nothing to stop for
  }
  if (done && b.outcome === "ko" && ms.at(-1)!.after.players[b.target.seat].board.some((c) => c.instanceId === b.target.id)) b.outcome = "saved";
  const triggers = new Set(ms.filter((m) => m.action.type === "resolve-trigger" && !/skip/.test(m.action.optionId)).map((m) => m.before.pendingTrigger?.card.instanceId)), seen = new Set<string>(), end = zones(ms.at(-1)!.after), start = zones(d.before);
  if (b.outcome === "life") for (const m of rest) for (const x of shiftsOf(m.before, m.after)) if (x.from === "life" && x.seat === seat && !seen.has(x.id) && start.get(x.id)?.zone === "life") { seen.add(x.id); b.lives.push({ card: x.card, to: end.get(x.id)?.zone ?? x.to, trigger: triggers.has(x.id) }); }
  return { battle: b, beats };
}
export function tale(moves: Move[]): Tale {
  const plays: Play[] = [], first = moves[0]!.before, still = (s: GameState, at: number, kind: BeatKind): Beat => ({ kind, first: at, last: at - 1, state: s, shifts: [], events: [], hot: [] });
  const add = (p: Omit<Play, "n" | "looks" | "shifts" | "from" | "to" | "battle"> & Partial<Play>) => { const ms = moves.slice(p.first, p.last + 1), from = ms[0]?.before ?? p.from!, to = ms.at(-1)?.after ?? p.from!; plays.push({ battle: null, ...p, n: plays.length, looks: looksOf(ms), shifts: shiftsOf(from, to), from, to }); };
  add({ kind: "start", who: first.turnPlayerId, turn: 0, first: 0, last: -1, main: null, don: 0, beats: [still(first, 0, "open")], from: first });
  let i = 0; while (i < moves.length) {
    const m = moves[i]!; if (m.before.phase === "mulligan") { add({ kind: "mulligan", who: m.who, turn: 0, first: i, last: i, main: null, don: 0, beats: [beat("do", [m], [])] }); i++; if (moves[i]?.before.phase !== "mulligan") add({ kind: "turn", who: m.after.turnPlayerId, turn: m.after.turn, first: i, last: i - 1, main: null, don: 0, beats: [still(m.after, i, "open")], from: m.after }); continue; }
    let j = i + 1, don = 0, at = i; const target = m.action.type === "attach-don" ? m.action.targetInstanceId : "", join = () => { while (j < moves.length && !free(moves[j]!)) j++; }; join();
    if (target) { don = 1; for (;;) { const n = moves[j]; if (n && free(n) && n.turn === m.turn && n.action.type === "attach-don" && n.action.targetInstanceId === target) { don++; j++; join(); } else { if (n && free(n) && n.action.type === "attack" && n.action.attackerInstanceId === target) { at = j; j++; join(); } break; } } }
    const ms = moves.slice(i, j), a = moves[at]!.action, last = ms.at(-1)!.after, who = m.who;
    if (a.type === "attack") { const { battle, beats } = fight(ms, at - i); add({ kind: "attack", who, turn: m.turn, first: i, last: j - 1, main: battle.attacker, don, battle, beats: [...(don ? [beat("do", ms.slice(0, at - i), [battle.attacker.id])] : []), ...beats] }); }
    else {
      const id = (a as any).cardInstanceId ?? (a as any).targetInstanceId, kind: PlayKind = a.type === "play-card" ? "card" : a.type === "activate-main" ? "ability" : a.type === "attach-don" ? "don" : last.phase === "finished" ? "end" : "turn";
      const main = kind === "turn" || kind === "end" ? null : refOf(m.before, a.type === "activate-main" ? a.sourceInstanceId : id), whose = kind === "turn" ? last.turnPlayerId : who, turn = kind === "turn" ? last.turn : m.turn;
      add({ kind, who: whose, turn, first: i, last: j - 1, main, don, beats: kind === "don" ? [beat("do", ms, main ? [main.id] : [])] : [beat(kind === "turn" ? "open" : "do", [m], main ? [main.id] : []), ...ms.slice(1).map((x) => beat("effect", [x], touched(x)))] });
    }
    i = j;
  }
  const turns: Turn[] = []; for (const p of plays) { const t = turns.at(-1), n = (s: GameState, q: Seat) => s.players[q].life.length; if (t && p.kind !== "turn") { t.last = p.n; for (const q of ["p1", "p2"] as const) t.life[q][1] = n(p.to, q); } else if (p.kind === "turn") turns.push({ turn: p.turn, who: p.who, first: p.n, last: p.n, life: { p1: [n(p.to, "p1"), n(p.to, "p1")], p2: [n(p.to, "p2"), n(p.to, "p2")] } }); }
  const end = moves.at(-1)!.after; return { moves, plays, turns, winner: end.winner, end };
}
