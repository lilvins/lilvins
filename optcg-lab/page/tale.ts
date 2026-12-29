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
/** A search or a look at hidden cards: what was seen, what could be taken, what was taken (card numbers). `pick`: the card lets its player take something, even if nothing fitted (`can` empty); without it the cards were only seen, put in order or drawn. */
export interface Look { source: string; seat: Seat; cards: string[]; can: string[]; took: string[]; pick: boolean }
/** A card in hand that could be used as a counter, and what it would give to the card attacked. */
export interface Counter { id: string; card: string; power: number; event: boolean }
export interface Battle {
  attacker: Ref; /** as declared */ aimed: Ref; blocker: Ref | null; /** who was hit in the end: the blocker, or the target after a redirection */ target: Ref;
  /** the attacker's power when declared, and at the end */ declared: number; attack: number;
  /** the target's power at the end without any counter, and with them: bare + the counters' power = defense */ bare: number; defense: number;
  /** what each one really gave to the card attacked: 0 for an event that does something else, or helps another card */ counters: { card: string; power: number; event: boolean }[];
  /** the cards that could really counter when the defender first had to answer: printed or given by an effect, and events its active DON!! could pay, each on its own */ pool: Counter[]; /** their power added up, and how many */ held: number; holding: number;
  /** the most they could give together, the active DON!! and the cards from hand that events ask for being spent once */ reach: number;
  /** saved: it hit, but something took the place of the K.O. or of the damage; void: the attacker or the target left before the end */ outcome: "stopped" | "ko" | "saved" | "life" | "win" | "void";
  /** Life cards lost to the damage, in order; where each went first; whether its Trigger could be used, and was */ lives: { card: string; to: Zone; offered: boolean; trigger: boolean }[];
}
/** What a stop of the animation shows. The table must read well on each of them. A battle has one "result", whatever ended it (unless declaring the attack was enough to end it); a Trigger used and other effects may follow. */
export type BeatKind = "open" | "do" | "effect" | "declare" | "block" | "counter" | "result" | "trigger";
export interface Beat { kind: BeatKind; /** the moves that make it, inclusive (last = first - 1: none) */ first: number; last: number; moves: Move[]; /** the table once it is done */ state: GameState; shifts: Shift[]; events: PublicEvent[]; /** cards to light up */ hot: string[]; /** in a battle, the two powers at this point, counters included */ power?: { attack: number; defense: number }; /** the search or look made here */ look?: Look }
export type PlayKind = "start" | "mulligan" | "turn" | "card" | "ability" | "don" | "attack" | "end";
export interface Play {
  n: number; kind: PlayKind; who: Seat; /** 0 before the first turn */ turn: number; first: number; last: number;
  /** the card played, activated, attacking or given DON!! */ main: Ref | null; /** DON!! given by hand in this play, to `main` */ don: number;
  battle: Battle | null; looks: Look[]; shifts: Shift[]; beats: Beat[]; /** the table before and after */ from: GameState; to: GameState;
  /** Characters K.O.'d, in order (even if they came back) */ ko: Ref[]; /** cards drawn, the turn's own included: not those taken by a search */ drew: Record<Seat, number>;
}
export interface Turn { turn: number; who: Seat; /** the same player's turn came just before */ extra: boolean; /** indices in plays, inclusive */ first: number; last: number; /** when it began and when it ended: what happens while closing a turn still belongs to it */ life: Record<Seat, [before: number, after: number]> }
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
type Places = ReturnType<typeof zones>;
/** Where every card is before each move, and after the last. A card held aside (being looked at, or waiting for room on the table) stays where it was until it lands. */
const follow = (ms: Move[]): Places[] => { const out = [zones(ms[0]!.before)]; for (const m of ms) { const now = zones(m.after); for (const [id, was] of out.at(-1)!) if (!now.has(id)) now.set(id, was); out.push(now); } return out; };
export const shiftsOf = (a: GameState, b: GameState): Shift[] => moved(zones(a), zones(b));
function moved(x: Places, y: Places): Shift[] { const out: Shift[] = []; for (const [id, t] of y) { const f = x.get(id); if (f && f.zone !== t.zone) out.push({ id, card: t.card, seat: t.seat, from: f.zone, to: t.zone }); } return out; }
/** Power now, without the counters of the battle in course. DON!! count only in their owner's turn. */
export const powerOf = (s: GameState, r: Pick<Ref, "seat" | "id">) => currentPower(s, r.seat, r.id, donPowerApplies(s, r.seat));
const onTable = (s: GameState, id: string) => (["p1", "p2"] as const).some((p) => id === `${p}-leader` || s.players[p].board.some((c) => c.instanceId === id));
/** The two powers of the battle in course; null when one of the two cards is no longer there. */
const clash = (s: GameState) => { const a = s.activeAttack; return a && onTable(s, a.attackerInstanceId) && onTable(s, a.targetInstanceId) ? { attack: battleAttackPower(s), defense: powerOf(s, { seat: a.defenderPlayerId, id: a.targetInstanceId }) + a.counterPower } : null; };
const free = (m: Move) => m.before.phase === "main" && !m.before.pendingEffect && m.before.activePlayer === m.before.turnPlayerId && ["play-card", "attach-don", "activate-main", "attack", "pass"].includes(m.action.type);

const SEATS = ["p1", "p2"] as const, eventsOf = <T extends PublicEvent["type"]>(m: Move, type: T) => m.events.filter((e) => e.type === type) as Extract<PublicEvent, { type: T }>[];
const touched = (m: Move): string[] => { const a = m.action as any; return [a.attackerInstanceId, a.targetInstanceId, a.cardInstanceId, a.blockerInstanceId, a.sourceInstanceId, a.eventInstanceId, a.option?.card?.instanceId].filter(Boolean); };
/** The cards an old kind of search holds aside: the engine shows them in its question, with no event. */
const aside = (s: GameState) => { const e = s.pendingEffect; return e && (e.kind === "search-top-five" || e.kind === "navy-search") ? { source: e.sourceCardNumber, seat: e.playerId, id: e.sourceInstanceId, cards: e.revealed.map((c) => c.cardNumber) } : null; };
/** Hidden cards shown to one player; not the Life card whose Trigger is being offered. */
const shown = (m: Move): { source: string; seat: Seat; card: string }[] => {
  const es = eventsOf(m, "card-revealed").filter((e) => e.visibleTo), t = m.after.pendingTrigger?.card; if (t && t.instanceId !== m.before.pendingTrigger?.card.instanceId) { const i = es.findLastIndex((e) => e.cardNumber === t.cardNumber && e.sourceCardNumber === t.cardNumber); if (i >= 0) es.splice(i, 1); }
  const h = aside(m.after), fresh = h && aside(m.before)?.id !== h.id ? h : null; return [...es.map((e) => ({ source: e.sourceCardNumber, seat: e.visibleTo!, card: e.cardNumber })), ...(fresh ? fresh.cards.map((card) => ({ source: fresh.source, seat: fresh.seat, card })) : [])];
};
/** The card drawn to begin a turn: the engine has no event for it. */
const turnDraw = (m: Move, q: Seat) => (q === m.after.turnPlayerId && (m.after.turn > m.before.turn || m.before.startOfTurnSuspended) && !m.after.startOfTurnSuspended && m.before.players[q].deck.length ? 1 : 0);
/** What a reader sees change on the table with this move, in kinds: cards from one place to another, DON!!, rested, powers, words given to a card. Empty for an order, a "no more", a yes. */
function changes(m: Move, x: Places, y: Places): Set<string> {
  const out = new Set(moved(x, y).map((c) => `${c.seat}:${c.from}>${c.to}`)), a = m.before, b = m.after;
  for (const p of SEATS) {
    const f = a.players[p], t = b.players[p], id = `${p}-leader`, don = (q: typeof f) => [q.activeDon.length, q.restedDon.length, q.donDeck.length, q.leaderAttachedDon.length, ...q.board.map((c) => `${c.instanceId}${c.attachedDon?.length ?? 0}`)].join(); let rest = f.leaderRested !== t.leaderRested || (f.stage && t.stage ? f.stage.rested !== t.stage.rested : false), power = a.turn === b.turn && powerOf(a, { seat: p, id }) !== powerOf(b, { seat: p, id });
    for (const c of t.board) { const o = f.board.find((o) => o.instanceId === c.instanceId); if (!o) continue; rest ||= o.rested !== c.rested; power ||= a.turn === b.turn && powerOf(a, { seat: p, id: c.instanceId }) !== powerOf(b, { seat: p, id: c.instanceId }); }
    if (don(f) !== don(t) && !(f.board.length !== t.board.length && f.activeDon.length === t.activeDon.length && f.restedDon.length === t.restedDon.length && f.donDeck.length === t.donDeck.length && f.leaderAttachedDon.length === t.leaderAttachedDon.length)) out.add(`${p}:don`); if (rest) out.add(`${p}:rest`); if (power) out.add(`${p}:power`);
  }
  const k = clash(a), l = clash(b); if (k && l && (k.attack !== l.attack || k.defense !== l.defense)) out.add("clash"); if (shown(m).length) out.add("look");
  for (const e of m.events) if (["life-flipped", "keyword-granted", "attack-prevented", "refresh-prevented", "rest-prevented", "effect-negated", "attack-active-granted", "player-restricted", "extra-turn-granted", "attack-redirected", "game-ended"].includes(e.type) || (e.type === "card-revealed" && !e.visibleTo && e.cardNumber !== e.sourceCardNumber)) out.add(e.type);
  const o = m.action.type === "resolve-effect" ? m.action.option : null; if (!out.size && o?.kind === "card" && ["board", "leader", "stage"].includes(o.zone)) out.add("pick"); return out;
}
/** One stop being put together: its moves, what is seen in them, the card whose effect it is. */
interface Cut { kind: BeatKind; ms: Move[]; hot: Set<string>; seen: Set<string>; source: string; taking: boolean }
/** Groups the moves of a play into stops, each with something to see. `name` says which moves are a stop in their own right; the others are choices inside an effect. */
function cut(ms: Move[], at: Places[], name: (m: Move) => { kind: BeatKind; hot: string[]; source?: string } | null): Beat[] {
  const out: Cut[] = [];
  for (const m of ms) {
    const l = out.at(-1), given = name(m), seen = changes(m, at[m.index]!, at[m.index + 1]!), effect = m.before.pendingEffect, source = given?.source ?? effect?.sourceInstanceId ?? "", hot = given?.hot ?? (seen.size && effect ? touched(m) : []), option = m.action.type === "resolve-effect" ? m.action.option.kind : "";
    const join = () => { l!.ms.push(m); for (const h of hot) l!.hot.add(h); for (const x of seen) l!.seen.add(x); if (l!.seen.size > 1) l!.seen.delete("pick"); };
    if (l && l.kind === "effect" && !l.seen.size && given) { join(); l.kind = given.kind; l.source = source; continue; }
    if (l && !given) {
      const same = l.source === source, own = l.kind === "do" || l.kind === "effect" || l.kind === "trigger", within = (x: Set<string>, y: Set<string>) => [...x].every((v) => y.has(v)), fromDeck = [...seen].every((x) => /^p\d:deck>/.test(x));
      const cost = same && l.kind === "do" && l.ms[0]!.action.type === "activate-main" && m.who === l.ms[0]!.who && [...l.seen, ...seen].every((x) => [`${m.who}:don`, `${m.who}:rest`, `${m.who}:hand>trash`].includes(x)); // what an ability asks to be paid
      if (cost || !seen.size || m.action.type === "attach-don" || effect?.kind === "character-area-replacement" || m.action.type === "resolve-trigger" || (l.kind === "open" && m.before.startOfTurnSuspended) || (l.kind === "effect" && !l.seen.size)
        || (same && (l.kind === "counter" || (own && (!l.seen.size || option === "don-return" || option === "don-return-count"))))
        || (same && l.kind === "effect" && !(l.seen.has("look") && seen.has("look")) && (l.seen.has("pick") || within(seen, l.seen) || within(l.seen, seen) || (l.taking && fromDeck)))) { join(); continue; }
      out.push({ kind: "effect", ms: [m], hot: new Set(hot), seen, source, taking: fromDeck && same && (l.taking || l.seen.has("look")) }); continue;
    }
    out.push({ kind: given?.kind ?? "effect", ms: [m], hot: new Set(hot), seen, source, taking: false });
  }
  return out.map((c) => { const a = c.ms[0]!, b = c.ms.at(-1)!, power = clash(b.after); return { kind: c.kind, first: a.index, last: b.index, moves: c.ms, state: b.after, shifts: moved(at[a.index]!, at[b.index + 1]!), events: c.ms.flatMap((m) => [...m.events]), hot: [...c.hot], ...(power ? { power } : {}) }; });
}
const fromDeck = (a: LegalAction) => (a.type === "resolve-effect" && a.option.kind === "card" && (a.option.zone === "deck" || a.option.zone === "revealed") ? a.option.card : null);
/** The looks at hidden cards made in these moves (the same reading as page/seen.ts, which works on saved ids), each with its move. */
function looksOf(ms: Move[]): { look: Look; at: number }[] {
  const out: { look: Look; at: number }[] = [];
  ms.forEach((m, i) => {
    const all = shown(m), last = all.at(-1); if (!last) return;
    for (const source of new Set(all.map((e) => e.source))) {
      const mine = all.filter((e) => e.source === source), seat = mine[0]!.seat, can = new Map<string, string>(), took: string[] = [];
      if (source === last.source) for (const n of ms.slice(i + 1)) { if (n.who !== seat || !n.before.pendingEffect || shown(n).length) break; const of = getLegalActions(n.before, seat).filter((a) => a.type === "resolve-effect" && a.sourceCardNumber === source); if (!of.length) break; for (const a of of) { const c = fromDeck(a); if (c) can.set(c.instanceId, c.cardNumber); } const c = fromDeck(n.action); if (c) took.push(c.cardNumber); else if (can.size) break; }
      const e = m.after.pendingEffect, none = e?.kind === "mechanic-choice" && e.sourceCardNumber === source && Object.values((e.choice as any).execution?.bindings ?? {}).some((b: any) => !b.length), over = e?.sourceCardNumber !== source && !eventsOf(m, "cards-drawn").some((e) => e.sourceCardNumber === source); // nothing fitted: the engine says so in its question, or asks nothing at all
      out.push({ at: m.index, look: { source, seat, cards: mine.map((e) => e.card), can: [...can.values()], took, pick: can.size > 0 || none || over || aside(m.after)?.source === source } });
    }
  });
  return out;
}
/** An event used now, its choices made to help the card attacked: what it gives, the active DON!! and the cards from hand it takes. */
function tryEvent(s: GameState, seat: Seat, a: LegalAction): { power: number; don: number; cards: number } {
  const target = s.activeAttack!.targetInstanceId, id = (a as any).eventInstanceId as string, was = clash(s)?.defense ?? 0, next = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a), count = (s: GameState) => s.players[seat].hand.length; let r = next(s, a), power = 0, cards = 0;
  for (let k = 0; ; k++) {
    for (const e of r.events) if (e.type === "power-changed" && e.targetInstanceId === target && e.sourceInstanceId === id) power += e.amount;
    if (power || k > 12 || r.state.pendingEffect?.playerId !== seat || r.state.pendingEffect.sourceInstanceId !== id || r.state.activePlayer !== seat) break;
    const ways = getLegalActions(r.state, seat).filter((a) => a.type === "resolve-effect"), o = (a: LegalAction) => (a as any).option, worth = (a: LegalAction) => { const x = o(a); return x.kind === "skip" || (x.kind === "confirm" && x.choice === "done") ? 9e6 : x.card?.instanceId === target ? -1 : x.kind === "don-return" ? (x.pool === "rested" ? 0 : x.pool === "attached" ? 1 : 2) : x.card ? (printed(x.card.cardNumber) + 1) : 0; };
    const best = ways.sort((a, b) => worth(a) - worth(b))[0]; if (!best) break; const had = count(r.state); r = next(r.state, best); if (o(best).kind === "card" && o(best).zone === "hand" && count(r.state) < had) cards++; // the cheapest card for what it asks
  }
  return { power: power || ((a as any).counterPower ? Math.max(0, (clash(r.state)?.defense ?? was) - was) : 0), don: Math.max(0, s.players[seat].activeDon.length - r.state.players[seat].activeDon.length), cards };
}
const printed = (n: string) => cards.get(n)?.counter ?? 0;
/** The counters in the hand of `seat`, as the engine would offer them in its Counter Step. */
function pool(s: GameState, seat: Seat): { cards: Counter[]; reach: number } {
  if (!s.activeAttack) return { cards: [], reach: 0 };
  const at = { ...s, phase: "counter", activePlayer: seat, pendingEffect: null, pendingTrigger: null } as GameState, hand = s.players[seat].hand, card = (id: string) => hand.find((c) => c.instanceId === id)!.cardNumber, out: Counter[] = [], tried = new Map<string, ReturnType<typeof tryEvent>>(), events: { id: string; power: number; don: number; cards: number }[] = [];
  for (const a of getLegalActions(at, seat)) {
    if (a.type === "counter" && !a.targetInstanceId && a.counterPower) out.push({ id: a.cardInstanceId, card: card(a.cardInstanceId), power: a.counterPower, event: false });
    else if (a.type === "activate-counter-event" && a.counterPower !== 0) { const x = tried.get(a.sourceCardNumber) ?? tryEvent(at, seat, a); tried.set(a.sourceCardNumber, x); if (x.power > 0) { out.push({ id: a.eventInstanceId, card: a.sourceCardNumber, power: x.power, event: true }); events.push({ id: a.eventInstanceId, ...x }); } }
  }
  let reach = 0; const don = s.players[seat].activeDon.length, plain = new Map(out.filter((c) => !c.event).map((c) => [c.id, c.power]));
  for (let set = 0; set < 1 << Math.min(events.length, 10); set++) { const on = events.filter((_, k) => set & (1 << k)), pay = on.reduce((n, e) => n + e.cards, 0); if (on.reduce((n, e) => n + e.don, 0) > don) continue; const left = hand.filter((c) => !on.some((e) => e.id === c.instanceId)).map((c) => plain.get(c.instanceId) ?? 0).sort((x, y) => x - y); if (left.length >= pay) reach = Math.max(reach, on.reduce((n, e) => n + e.power, 0) + left.slice(pay).reduce((n, x) => n + x, 0)); }
  return { cards: out, reach };
}
/** An attack from its declaration on: `ms` starts with the DON!! given to the attacker, `d` is the declaration. */
function fight(ms: Move[], d: Move, places: Places[]): { battle: Battle; beats: Beat[] } {
  const a = d.action as Extract<LegalAction, { type: "attack" }>, seat = across(d.who), attacker = refOf(d.before, a.attackerInstanceId)!, aimed = refOf(d.before, a.targetInstanceId)!, rest = ms.slice(ms.indexOf(d) + 1), open = clash(d.after), declared = eventsOf(d, "attack-declared")[0]!.power;
  const b: Battle = { attacker, aimed, blocker: null, target: aimed, declared, attack: open?.attack ?? declared, bare: 0, defense: open?.defense ?? powerOf(d.before, aimed), counters: [], pool: [], held: 0, holding: 0, reach: 0, outcome: "void", lives: [] };
  const given: { id: string; to: string; of: Battle["counters"][number] }[] = [], hit = ms.find((m) => eventsOf(m, "battle-resolved").length), closing = hit ?? rest.find((m) => m.before.activeAttack && !m.after.activeAttack), lost: { id: string; index: number }[] = []; let end: { attack: number; defense: number } | null = null, asked = false;
  const hand = (s: GameState) => { const p = pool(s, seat); b.pool = p.cards; b.reach = p.reach; b.holding = p.cards.length; b.held = p.cards.reduce((n, c) => n + c.power, 0); };
  for (const m of [d, ...rest]) {
    const now = closing && m.index > closing.index ? null : m.before.activeAttack, before = clash(m.before), over = eventsOf(m, "battle-resolved")[0], x = m.action, target = (m.after.activeAttack ?? now)?.targetInstanceId;
    if (now && !asked && m.who === seat && (m.before.phase === "block" || m.before.phase === "counter")) { asked = true; hand(m.before); }
    if (now && before) { b.attack = before.attack; b.defense = before.defense; }
    if (now) b.target = refOf(m.before, target!) ?? b.target;
    if (x.type === "block") b.blocker = refOf(m.before, x.blockerInstanceId);
    if (x.type === "counter") { const of = { card: refOf(m.before, x.cardInstanceId)!.card, power: x.targetInstanceId ? 0 : (eventsOf(m, "counter-used")[0]?.power ?? 0), event: false }; b.counters.push(of); given.push({ id: x.cardInstanceId, to: target!, of }); }
    if (x.type === "activate-counter-event") { const of = { card: x.sourceCardNumber, power: 0, event: true }; b.counters.push(of); given.push({ id: x.eventInstanceId, to: target!, of }); }
    for (const e of now ? m.events : []) { // what an event gives comes with its choices, often moves later
      const g = e.type === "power-changed" ? given.findLast((g) => g.of.event && (e.sourceInstanceId ? g.id === e.sourceInstanceId : g.of.card === e.sourceCardNumber)) : e.type === "counter-used" ? given.findLast((g) => g.of.event && g.of.card === e.cardNumber) : undefined;
      if (g && e.type === "power-changed" && e.targetInstanceId === target) { g.of.power += e.amount; g.to = target; } else if (g && e.type === "counter-used" && !e.targetInstanceId) { g.of.power += e.power; g.to = target!; }
    }
    if (x.type === "activate-counter-event" && x.counterPower && !m.after.pendingEffect && !given.at(-1)!.of.power && m.after.activeAttack && (clash(m.after)?.defense ?? 0) > (before?.defense ?? 0)) given.at(-1)!.of.power = x.counterPower; // a few events raise the defense at once, without saying so
    if (over) { b.attack = over.attackPower; b.defense = over.defensePower; b.target = refOf(m.before, over.targetInstanceId) ?? b.target; end = { attack: b.attack, defense: b.defense }; b.outcome = over.outcome === "defended" ? (over.attackPower >= over.defensePower ? "saved" : "stopped") : over.outcome === "character-ko" ? "ko" : over.outcome === "game-win" ? "win" : "life"; }
    else if (m === closing) { const k = m.before.pendingEffect?.kind; if (k === "battle-ko-replacement" || k === "damage-replacement") { b.outcome = "saved"; end = before; } else if (m.after.winner === d.who && eventsOf(m, "game-ended").some((e) => e.reason === "card-effect")) b.outcome = "win"; }
    if (over || (m.before.pendingBattleDamage && !m.after.pendingBattleDamage)) m.events.forEach((e, i) => { // each damage, then the card it took: moved at once, or turned up for its Trigger
      if (e.type !== "damage-taken" || e.playerId !== seat) return; const next = m.events.slice(i + 1), stop = next.findIndex((e) => e.type === "damage-taken"), at = (stop < 0 ? next : next.slice(0, stop)).find((e) => e.type === "card-moved" && e.playerId === seat && e.from === "life" && e.cardInstanceId) as Extract<PublicEvent, { type: "card-moved" }> | undefined, id = at?.cardInstanceId ?? m.after.pendingTrigger?.card.instanceId; if (id) lost.push({ id, index: m.index });
    });
  }
  if (!asked) hand(d.after); b.bare = b.defense - given.reduce((n, g) => n + (g.to === b.target.id ? g.of.power : 0), 0);
  for (const { id, index } of lost) { let i = index + 1; const stop = ms.at(-1)!.index + 1, of = (n: number) => places[n]!.get(id)!; while (i < stop && ["reveal", "life"].includes(of(i).zone)) i++; const asks = ms.find((m) => m.action.type === "resolve-trigger" && m.before.pendingTrigger?.card.instanceId === id)?.action; b.lives.push({ card: of(i).card, to: of(i).zone, offered: !!asks, trigger: !!asks && (asks as any).optionId !== "skip" }); }
  const beats = cut(ms, places, (m) => { const x = m.action, on = m.before.activeAttack?.targetInstanceId ?? aimed.id;
    if (m.index < d.index) return x.type === "attach-don" && m === ms[0] ? { kind: "do", hot: [attacker.id], source: attacker.id } : null; if (m === d) return { kind: "declare", hot: [attacker.id, aimed.id], source: attacker.id };
    if (m === closing) return { kind: "result", hot: [attacker.id, on] }; if (x.type === "block") return { kind: "block", hot: [attacker.id, x.blockerInstanceId], source: x.blockerInstanceId };
    if (x.type === "counter") return { kind: "counter", hot: [on], source: x.cardInstanceId }; if (x.type === "activate-counter-event") return { kind: "counter", hot: [on], source: x.eventInstanceId }; return trigger(m); });
  const last = beats.find((x) => x.kind === "result"); if (last && end) last.power = end; return { battle: b, beats };
}
/** A Trigger used is a stop; one left aside is not, unless a second damage comes with the answer. */
const trigger = (m: Move) => (m.action.type === "resolve-trigger" && (m.action.optionId !== "skip" || m.events.some((e) => e.type === "damage-taken")) ? { kind: "trigger" as const, hot: touched(m), source: m.before.pendingTrigger!.card.instanceId } : null);
export function tale(moves: Move[]): Tale {
  const plays: Play[] = [], first = moves[0]!.before, places = follow(moves), still = (s: GameState, at: number): Beat => ({ kind: "open", first: at, last: at - 1, moves: [], state: s, shifts: [], events: [], hot: [] });
  const add = (p: Omit<Play, "n" | "looks" | "shifts" | "from" | "to" | "battle" | "ko" | "drew"> & Partial<Play>) => {
    const ms = moves.slice(p.first, p.last + 1), from = ms[0]?.before ?? p.from!, to = ms.at(-1)?.after ?? p.from!, looks = looksOf(ms), ko: Ref[] = [], drew = { p1: 0, p2: 0 };
    for (const { look, at } of looks) { const b = p.beats.find((b) => b.first <= at && at <= b.last); if (b) b.look = look; }
    for (const m of ms) { for (const e of m.events) if (e.type === "character-ko") ko.push({ id: e.cardInstanceId, card: e.cardNumber, seat: e.playerId, leader: false }); else if (e.type === "cards-drawn") drew[e.playerId] += e.count; for (const q of SEATS) drew[q] += turnDraw(m, q); }
    plays.push({ battle: null, ...p, n: plays.length, looks: looks.map((x) => x.look), shifts: moved(places[p.first]!, places[p.last + 1]!), from, to, ko, drew });
  };
  add({ kind: "start", who: first.turnPlayerId, turn: 0, first: 0, last: -1, main: null, don: 0, beats: [still(first, 0)], from: first });
  let i = 0; while (i < moves.length) {
    const m = moves[i]!; if (m.before.phase === "mulligan") { add({ kind: "mulligan", who: m.who, turn: 0, first: i, last: i, main: null, don: 0, beats: cut([m], places, () => ({ kind: "do", hot: [] })) }); i++; if (moves[i]?.before.phase !== "mulligan") { const at = i; while (i < moves.length && !free(moves[i]!)) i++; add({ kind: "turn", who: m.after.turnPlayerId, turn: m.after.turn, first: at, last: i - 1, main: null, don: 0, beats: [still(m.after, at), ...cut(moves.slice(at, i), places, trigger)], from: m.after }); } continue; }
    let j = i + 1, don = 0, at = i; const target = m.action.type === "attach-don" ? m.action.targetInstanceId : "", join = () => { while (j < moves.length && !free(moves[j]!)) j++; }; join();
    if (target) { don = 1; for (;;) { const n = moves[j]; if (n && free(n) && n.turn === m.turn && n.action.type === "attach-don" && n.action.targetInstanceId === target) { don++; j++; join(); } else { if (n && free(n) && n.action.type === "attack" && n.action.attackerInstanceId === target) { at = j; j++; join(); } break; } } }
    const ms = moves.slice(i, j), a = moves[at]!.action, last = ms.at(-1)!.after, who = m.who;
    if (a.type === "attack") { const { battle, beats } = fight(ms, moves[at]!, places); add({ kind: "attack", who, turn: m.turn, first: i, last: j - 1, main: battle.attacker, don, battle, beats }); }
    else {
      const id = (a as any).cardInstanceId ?? (a as any).targetInstanceId, kind: PlayKind = a.type === "play-card" ? "card" : a.type === "activate-main" ? "ability" : a.type === "attach-don" ? "don" : last.phase === "finished" ? "end" : "turn";
      const main = kind === "turn" || kind === "end" ? null : refOf(m.before, a.type === "activate-main" ? a.sourceInstanceId : id), whose = kind === "turn" ? last.turnPlayerId : who, turn = kind === "turn" ? last.turn : m.turn;
      add({ kind, who: whose, turn, first: i, last: j - 1, main, don, beats: cut(ms, places, kind === "turn" ? (x) => (x.after.turn > x.before.turn ? { kind: "open", hot: [] } : trigger(x)) : (x) => (x === m ? { kind: "do", hot: main ? [main.id] : [], source: main?.id ?? "" } : trigger(x))) });
    }
    i = j;
  }
  const turns: Turn[] = [], n = (s: GameState, q: Seat) => s.players[q].life.length;
  for (const p of plays) {
    const t = turns.at(-1); if (p.kind === "turn") { const s = moves.slice(p.first, p.last + 1).find((m) => m.after.turn > m.before.turn)?.after ?? p.from; if (t) for (const q of SEATS) t.life[q][1] = n(s, q); turns.push({ turn: p.turn, who: p.who, extra: t?.who === p.who, first: p.n, last: p.n, life: { p1: [n(s, "p1"), n(p.to, "p1")], p2: [n(s, "p2"), n(p.to, "p2")] } }); }
    else if (t) { t.last = p.n; for (const q of SEATS) t.life[q][1] = n(p.to, q); }
  }
  const end = moves.at(-1)!.after; return { moves, plays, turns, winner: end.winner, end };
}
/** The tale as if only the first `n` moves had been made, for a match still on air: the plays whole by then ("start" is always there), and nothing of what comes after. The plays are those of `t`: nothing is worked out again on the engine. */
export function upTo(t: Tale, n: number): Tale {
  if (n >= t.moves.length) return t; const cut = t.plays.findIndex((p) => p.last >= n), plays = cut < 0 ? t.plays : t.plays.slice(0, Math.max(1, cut)), z = plays.at(-1)!, now = (q: Seat) => z.to.players[q].life.length;
  const turns = t.turns.filter((x) => x.first <= z.n).map((x): Turn => (x.last < z.n ? x : { ...x, last: z.n, life: { p1: [x.life.p1[0], now("p1")], p2: [x.life.p2[0], now("p2")] } }));
  return { moves: t.moves.slice(0, z.last + 1), plays, turns, winner: null, end: z.to };
}
