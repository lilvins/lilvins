// What Claude is told when it sits across the table: the position as a player in its seat sees it, written out field by field.
// Nothing is copied whole from the engine: ids, hashes, revision, seed and the names of hidden cards never get in (checked by claude-test.ts).
import { findOfferedAction, observe, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { knowledge, listWeights } from "../imagine.js";
import { cardName, say } from "./say.js";
import { publicly } from "./seen.js";

const ID = /p[12]-(?:card-\d+|leader)/g, foeOf = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
/** Short names for the cards in sight: "mia.OP09-051.1". A card that goes out of sight loses its name, and gets a new one if it comes back. */
export type Names = Map<string, string>;
type Card = { instanceId: string; cardNumber: string; faceUp?: boolean };
const sight = (s: GameState, me: PlayerId): [string, Card][] => { const a = s.players[me], b = s.players[foeOf(me)]; return [...[...a.hand, ...a.board, ...(a.stage ? [a.stage] : []), ...a.trash, ...a.life.filter((c) => c.faceUp)].map((c) => ["mia", c] as [string, Card]), ...[...b.board, ...(b.stage ? [b.stage] : []), ...b.trash, ...b.life.filter((c) => c.faceUp)].map((c) => ["sua", c] as [string, Card])]; };
const start = (me: PlayerId): Names => new Map([[`${me}-leader`, "mia.leader"], [`${foeOf(me)}-leader`, "sua.leader"]]);

/** The names on the options of a question: cards of a deck or of a hand that only the question puts in sight. Copies are told apart by a number that says nothing about where they lie. */
function asked(s: GameState, legal: readonly LegalAction[], me: PlayerId, names: Names): Names {
  const all: Names = new Map(names), used = new Map<string, number>();
  for (const a of legal) if (a.type === "resolve-effect") for (const c of a.option.kind === "card" ? [a.option.card] : a.option.kind === "order" ? a.option.cards : []) if (!all.has(c.instanceId)) { const k = `vista.${c.cardNumber}`, n = (used.get(k) ?? 0) + 1; used.set(k, n); all.set(c.instanceId, `${k}.${n}`); }
  const f = s.players[foeOf(me)], m = s.players[me]; for (const [z, cs] of [["sua-mano", f.hand], ["sua-vita", f.life], ["mia-vita", m.life], ["mio-mazzo", m.deck], ["suo-mazzo", f.deck]] as const) cs.forEach((c, i) => { if (!all.has(c.instanceId)) all.set(c.instanceId, `${z}.${i + 1}`); });
  return all;
}
/** The options with the name Claude calls them by. `play:3:<id>` loses the place in the hand. */
export function options(s: GameState, me: PlayerId, legal: readonly LegalAction[], names: Names): Map<string, LegalAction> {
  const all = asked(s, legal, me, names), out = new Map<string, LegalAction>();
  for (const a of legal) { const k = a.actionId.slice(a.actionId.indexOf(":") + 1).replace(/^play:\d+:/, "play:").replace(ID, (x) => all.get(x) ?? "carta"); let u = k; for (let i = 2; out.has(u); i++) u = `${k}~${i}`; out.set(u, a); }
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
/** The option Claude meant. The cards of an "in this order" question may be put in any order. */
export function choose(s: GameState, off: Map<string, LegalAction>, legal: LegalAction[], key: string): string | undefined {
  const a = off.get(key); if (a) return a.actionId; const cut = key.lastIndexOf(":"), head = key.slice(0, cut);
  for (const [k, b] of off) if (b.type === "resolve-effect" && b.option.kind === "order" && k.slice(0, k.lastIndexOf(":")) === head) { const id = b.actionId.slice(0, b.actionId.lastIndexOf(":") + 1) + key.slice(cut + 1); try { if (findOfferedAction(legal, id)) return id; } catch { /* not an order of these cards */ } }
  return undefined;
}

const WHERE: Record<string, string> = { deck: "mazzo", hand: "mano", life: "Vita", board: "campo", stage: "Stage", trash: "scarti", leader: "Leader" };
/** One line of the public story, or nothing. Events come from `observe`, which has already taken out what the viewer may not know. */
function line(e: any, me: PlayerId, name: (id: string | null | undefined) => string): string | null {
  const who = e.playerId === me ? "io" : "lui", n = e.cardNumber ? cardName(e.cardNumber) : "", by = e.sourceCardNumber ? ` [${cardName(e.sourceCardNumber)}]` : "", c = (x: string) => `${cardName(x)} ${x}`;
  switch (e.type) {
    case "mulligan-decided": return `${who}: ${e.decision === "keep" ? "tiene la mano" : "cambia la mano"}`;
    case "card-played": case "stage-played": return `${who}: gioca ${c(e.cardNumber)}`;
    case "event-activated": return `${who}: usa ${c(e.cardNumber)}`;
    case "counter-used": return `${who}: counter ${c(e.cardNumber)} +${e.power}`;
    case "attack-declared": return `${who}: attacca ${name(e.targetInstanceId)} con ${name(e.attackerInstanceId)} (${e.power})`;
    case "attack-blocked": return `${who}: blocca con ${name(e.blockerInstanceId)}`;
    case "attack-redirected": return `attacco spostato su ${name(e.targetInstanceId)}${by}`;
    case "battle-resolved": return `esito: ${e.attackPower} contro ${e.defensePower}, ${({ defended: "parato", "character-ko": "K.O.", damage: "colpito", "game-win": "vittoria" } as any)[e.outcome]}`;
    case "damage-taken": return `${who}: resta a ${e.lifeRemaining} Vite`;
    case "cards-drawn": return `${who}: pesca ${e.count}${by}`;
    case "card-revealed": return `${who}: ${e.visibleTo ? "guarda" : "mostra"} ${c(e.cardNumber)}${by}`;
    case "card-moved": return `${who}: ${n ? c(e.cardNumber) : "una carta"} da ${WHERE[e.from] ?? e.from} a ${WHERE[e.to] ?? e.to}${e.position ? (e.position === "top" ? " in cima" : " in fondo") : ""}${by}`;
    case "life-flipped": return `${who}: gira una Vita${n ? ` (${c(e.cardNumber)})` : ""}${by}`;
    case "character-ko": return `K.O.: ${c(e.cardNumber)} (${who})${by}`;
    case "character-trashed": return `${who}: scarta dal campo ${c(e.cardNumber)}`;
    case "character-rested": return `riposata: ${c(e.cardNumber)} (${who})${by}`;
    case "don-attached": return `${who}: ${e.count} DON!! a ${name(e.targetInstanceId)}${by}`;
    case "don-activated": case "don-added": case "don-returned": return `${who}: ${e.count} DON!! ${({ "don-activated": "riattivati", "don-added": e.rested ? "aggiunti riposati" : "aggiunti attivi", "don-returned": "restituiti" } as any)[e.type]}${by}`;
    case "ability-activated": case "ability-triggered": return `${who}: effetto di ${c(e.sourceCardNumber)}`;
    case "power-changed": return `${name(e.targetInstanceId)} ${e.amount > 0 ? "+" : ""}${e.amount}${by}`;
    case "base-power-set": return `${name(e.targetInstanceId)} forza base ${e.basePower}${by}`;
    case "attack-prevented": case "refresh-prevented": case "rest-prevented": case "effect-negated": case "keyword-granted": case "attack-active-granted": return `${name(e.targetInstanceId)}: ${({ "attack-prevented": "non può attaccare", "refresh-prevented": "non si riattiva", "rest-prevented": "non può essere riposata", "effect-negated": "effetto annullato", "keyword-granted": e.keyword, "attack-active-granted": "può attaccare gli attivi" } as any)[e.type]} fino al turno ${e.expiresAtTurn}${by}`;
    case "player-restricted": return `${who}: limite ${JSON.stringify(e.restriction)} fino al turno ${e.untilTurn}${by}`;
    case "extra-turn-granted": return `${who}: turno in più${by}`;
    case "turn-ended": return `--- fine turno ${e.playerId === me ? "mio" : "suo"}`;
    case "game-ended": return `fine: vince ${e.winner === me ? "io" : "lui"} (${e.reason})`;
    default: return null; // game-created, setup-complete, characters-refreshed, time-called
  }
}

const card = (c: any, name: string) => ({ id: name, nome: c.name, ...(c.currentPower === undefined ? {} : { forza: c.currentPower }), ...(c.currentCost === undefined ? {} : { costo: c.currentCost }), ...(c.rested ? { riposata: true } : {}), ...(c.attachedDon ? { don: c.attachedDon } : {}), ...(c.blocker ? { blocker: true } : {}), ...(c.summoningSick ? { appenaGiocata: true } : {}), ...(c.effectiveKeywords?.length ? { parole: [...c.effectiveKeywords] } : {}), ...(c.negated ? { annullata: true } : {}), ...(c.cannotAttackUntilTurn ? { nonAttaccaFino: c.cannotAttackUntilTurn } : {}), ...(c.cannotRefreshUntilTurn ? { nonSiRiattivaFino: c.cannotRefreshUntilTurn } : {}), ...(c.cannotRestUntilTurn ? { nonRiposabileFino: c.cannotRestUntilTurn } : {}), ...(c.leaderReactionSpent ? { effettoUsato: true } : {}) });
const count = (cs: readonly string[]) => { const m: Record<string, number> = {}; for (const c of [...cs].sort()) m[c] = (m[c] ?? 0) + 1; return m; };

/** Is there anything to decide? A question about the order of some cards has one option on paper and many in fact. */
export const free = (legal: readonly LegalAction[]) => legal.length > 1 || legal.some((a) => a.type === "resolve-effect" && a.option.kind === "order" && a.option.cards.length > 1);

/** Follows a match from one seat: names, public story, and what is new since that player last chose. */
export class Watcher {
  names: Names; story: string[] = []; at = 0; private logged = 0;
  /** news since the last choice: true when something happened that could change a plan already made */ fresh = false; /** choices made so far from this seat, those without a choice left out */ turns = 0;
  constructor(readonly me: PlayerId, first: GameState) { this.names = start(me); this.look(first); this.log(first, this.names); }
  private look(s: GameState) {
    const now = new Set<string>();
    for (const [side, c] of sight(s, this.me)) { now.add(c.instanceId); if (!this.names.has(c.instanceId)) { const k = `${side}.${c.cardNumber}`, n = (this.most.get(k) ?? 0) + 1; this.most.set(k, n); this.names.set(c.instanceId, `${k}.${n}`); this.fresh = true; } }
    return now;
  }
  private most = new Map<string, number>();
  private log(s: GameState, old: Names) {
    const o = observe(s, this.me, undefined, []), ev = o.publicEvents.slice(this.logged); this.logged = o.publicEvents.length; const name = (id: string | null | undefined) => (id ? this.names.get(id) ?? old.get(id) ?? "una carta" : "una carta");
    for (const e of ev) { const x = line(e, this.me, name); if (x) this.story.push(x); if (e.type === "card-revealed") this.fresh = true; }
  }
  /** After move `a` took the match from `s` to `t`. */
  step(s: GameState, a: LegalAction, t: GameState) {
    const mine = s.activePlayer === this.me; if (mine) { this.fresh = false; if (free(observe(s, this.me).legalActions)) this.turns++; }
    const old = new Map(this.names), now = this.look(t); this.log(t, old); for (const id of [...this.names.keys()]) if (!now.has(id) && !id.endsWith("-leader")) this.names.delete(id); this.at++;
    // A Trigger that was not used is told to nobody, so it does not count as news.
    if (!mine && a.type !== "pass" && !(a.type === "resolve-trigger" && /skip/.test(a.optionId)) && a.type !== "mulligan-decision") this.fresh = true;
  }
}

/** The whole document. `list`: Claude's own list. */
export function view(w: Watcher, s: GameState, list: Record<string, number>, match: string) {
  const me = w.me, foe = foeOf(me), o = observe(s, me), legal = o.legalActions, off = options(s, me, legal, w.names), k = knowledge(s, me, legal), nm = (id: string) => w.names.get(id) ?? "carta", f = s.players[foe], m = s.players[me];
  // `say` looks cards up in both hands: it gets a table without the other one.
  const blind = { ...s, players: { ...s.players, [foe]: { ...f, hand: [], deck: [], life: [] } } } as GameState;
  const zone = (cs: readonly Card[]) => cs.flatMap((c, i) => (k.id.has(c.instanceId) ? [{ carta: k.id.get(c.instanceId)!, dallaCima: i + 1, dalFondo: cs.length - i }] : [])), group = (cs: readonly Card[]) => k.mixed.filter((g) => cs.some((c) => c.instanceId === g.ids[0])).map((g) => ({ carte: [...g.cards].sort(), posti: g.ids.map((x) => cs.findIndex((c) => c.instanceId === x) + 1).sort((a, b) => a - b) }));
  const side = (p: typeof o.self | typeof o.opponent, q: typeof m) => ({ leader: { carta: p.leader.cardNumber, ...card(p.leader, nm(`${q === m ? me : foe}-leader`)) }, vite: p.lifeCount, ...(p.life.some((c) => c.faceUp) ? { viteScoperte: p.life.map((c) => (c.faceUp ? c.cardNumber! : "?")) } : {}), don: { attivi: p.activeDon, riposati: p.restedDon, nelMazzo: p.donDeckCount }, campo: p.board.map((c) => card(c, nm(c.instanceId))), ...(p.stage ? { stage: card(p.stage, nm(p.stage.instanceId)) } : {}), scarti: count(p.trash.map((c) => c.cardNumber)), mazzo: p.deckCount, ...(p.onPlayNegated ? { onPlayAnnullati: true } : {}), ...(p.extraTurns ? { turniExtra: p.extraTurns } : {}) });
  const b = o.activeBattle, out: Record<string, number> = {}; for (const [c, n] of Object.entries(list)) out[c] = n; for (const c of [...m.hand, ...m.board, ...(m.stage ? [m.stage] : []), ...m.trash, ...m.life.filter((c) => c.faceUp)]) if (out[c.cardNumber]) out[c.cardNumber]!--;
  const weights = listWeights(f.leaderCardNumber, k.seen), doc = {
    v: 1, partita: match, n: w.turns + 1, turno: o.turn, fase: o.phase, turnoDi: o.turnPlayer === me ? "mio" : "suo",
    io: { ...side(o.self, m), mano: o.self.hand.map((c) => ({ id: nm(c.instanceId), nome: c.name, costo: c.currentCost, ...(c.currentCounter ? { counter: c.currentCounter } : {}) })), nonViste: Object.fromEntries(Object.entries(out).filter(([, n]) => n > 0)), so: { mazzo: zone(m.deck), vite: zone(m.life.filter((c) => !c.faceUp)), gruppi: group([...m.deck]) } },
    lui: { ...side(o.opponent, f), mano: o.opponent.handCount, so: { mano: f.hand.flatMap((c) => (k.id.has(c.instanceId) ? [k.id.get(c.instanceId)!] : [])).sort(), mazzo: zone(f.deck), gruppi: group([...f.deck]) }, mostrate: Object.fromEntries(Object.entries(k.seen).sort(([a], [b]) => (a < b ? -1 : 1))), liste: weights.map((p, i) => [i, Math.round(1000 * p) / 1000] as [number, number]).filter(([, p]) => p >= 0.02).sort((a, b) => b[1] - a[1]).slice(0, 5) },
    ...(b ? { battaglia: { attacca: nm(b.attackerInstanceId), bersaglio: nm(b.targetInstanceId), attacco: b.attackPower, difesa: b.targetPower + b.counterPower, mancano: b.counterShortfall, vitePerse: b.lifeCost } } : {}), ...(o.pendingTriggerCardNumber ? { trigger: o.pendingTriggerCardNumber } : {}),
    mosse: [...off].map(([key, a]) => [key, say(blind, a, "self")] as [string, string]), storia: w.story.slice(-140),
  };
  return { doc, off, legal: legal as LegalAction[] };
}
/** What must never be in a document for Claude. */
export function clean(x: unknown): void { const t = JSON.stringify(x); if (/p[12]-(card-|leader)|stateHash|rngState|revision|"seed"|r\d+:/.test(t)) throw new Error("nel documento per Claude è finito un dato interno"); }
/** Where everything of a move of the other seat stays public for the line on the table: a Trigger that was not used is not named. */
export const across = (s: GameState, id: string) => { const a = findOfferedAction(observe(s, s.activePlayer).legalActions, id); return a?.type === "resolve-trigger" && /skip/.test(a.optionId) ? null : publicly(s, id); };
