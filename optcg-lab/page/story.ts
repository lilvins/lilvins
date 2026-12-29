// The match in words (Italian): one line for each play, what came of it, why, a summary of each turn, the moments worth finding. Card names stay as printed.
// Sentences are templates: a verb or a possessive in braces turns to the second person when its subject is the reader ({you: true}). No line ends with a full stop: card names may.
import { getLegalActions, hasKeyword, playCostFromHand, type GameState } from "@one-piece-sim/engine-core"; import { cards as printed } from "@one-piece-sim/cards"; import type { PublicEvent } from "@one-piece-sim/protocol";
import { across, powerOf, refOf, type Battle, type Beat, type Move, type Play, type Ref, type Seat, type Tale, type Turn } from "./tale.js"; import { cardName } from "./say.js";
/** `you` is the person reading: "attacchi", not "attacca". */
export interface Who { name: string; you?: boolean }
export type Cast = Record<Seat, Who>;
export type Tone = "hit" | "stop" | "win" | "flat"; // the colours of the table: a loss for who defends, an attack that comes to nothing, the victory, the rest
export interface Moment { play: number; kind: "life" | "ko" | "big" | "search" | "trigger" | "end" | "turn" | "extra" | "decisive"; label: string }

// ---- Italian
/** Every word that may stand in braces, with its second person (page/story-test.ts checks that none is missing). */
export const TU: Record<string, string> = {
  aggiunge: "aggiungi", annulla: "annulli", apre: "apri", attacca: "attacchi", attiva: "attivi", blocca: "blocchi", cambia: "cambi", cerca: "cerchi", chiude: "chiudi", cambierà: "cambierai", dà: "dai", era: "eri", aveva: "avevi", gioca: "giochi", gira: "giri", guarda: "guardi", ha: "hai", inizia: "inizi", manda: "mandi", mette: "metti", mostra: "mostri", passa: "passi", permette: "permetti", perde: "perdi", pesca: "peschi", porta: "porti", prende: "prendi", prepara: "prepari", paga: "paghi", può: "puoi", resta: "resti", restituisce: "restituisci", riattiva: "riattivi", rimanda: "rimandi", rimette: "rimetti", riposa: "riposi", riprende: "riprendi", risolve: "risolvi", risponde: "rispondi", scarta: "scarti", sceglie: "scegli", tiene: "tieni", toglie: "togli", usa: "usi", vince: "vinci", è: "sei", suo: "tuo", il_suo: "il tuo",
};
const tell = (w: Who, x: string) => x.replace(/\{([^}]+)\}/g, (_, v: string) => (w.you ? TU[v] ?? v : v).replace("_", " "));
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** A sentence with its subject: "Randa pesca 2 carte", "Peschi 2 carte". */
const by = (c: Cast, s: Seat, x: string) => (c[s].you ? cap(tell(c[s], x)) : `${c[s].name} ${tell(c[s], x)}`);
const to = (n: string) => (/^[aàá]/i.test(n) ? `ad ${n}` : `a ${n}`), and = (xs: string[]) => (xs.length < 2 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} ${/^e/i.test(xs.at(-1)!) ? "ed" : "e"} ${xs.at(-1)}`);
/** Power as a number to read: effects can bring it below zero. */
const pw = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
const lives = (n: number) => (n === 1 ? "1 Vita" : `${n} Vite`), cardsOf = (n: number) => (n === 1 ? "1 carta" : `${n} carte`), more = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const WORDS = ["Nessun", "Un", "Due", "Tre", "Quattro", "Cinque", "Sei", "Sette", "Otto", "Nove", "Dieci"], attacks = (n: number) => `${WORDS[n] ?? n} ${n === 1 ? "attacco" : "attacchi"}`;
/** Names in a row, equal ones counted ("2 Nami"). Beyond `max` names, the rest is a number. */
function row(ns: string[], max = 6): string { const m = new Map<string, number>(); for (const n of ns) m.set(n, (m.get(n) ?? 0) + 1); const xs = [...m].map(([n, k]) => (k > 1 ? `${k} ${n}` : n)); if (xs.length <= max) return and(xs); const left = [...m.values()].slice(max - 1).reduce((a, b) => a + b, 0); return `${xs.slice(0, max - 1).join(", ")} e altre ${left}`; }
/** A Leader by its owner: seen from the play of `who`, "suo Leader" or "Leader"; with no `who`, "Leader di Randa". The reader's is always "tuo Leader". */
const leader = (c: Cast, s: Seat, who: Seat | null) => (c[s].you ? "tuo Leader" : who === null ? `Leader di ${c[s].name}` : s === who ? "suo Leader" : "Leader");
type Thing = Pick<Ref, "card" | "seat" | "leader">;
const the = (c: Cast, r: Thing, who: Seat | null) => (r.leader ? `il ${leader(c, r.seat, who)}` : cardName(r.card)), toThe = (c: Cast, r: Thing, who: Seat | null) => (r.leader ? `al ${leader(c, r.seat, who)}` : to(cardName(r.card)));

// ---- facts: what changed on the table, each with its sentence
interface Raw { key: string; seat: Seat; things: Thing[]; n: number }
/** `seat`: the subject of `say` (null: the sentence stands alone). `head`: the same as something the maker of the play does, for a headline. `w`: how much it matters there. */
interface Fact { seat: Seat | null; say: string; head: string; w: number }
const prior = (p: Play, b: Beat) => p.beats[p.beats.indexOf(b) - 1]?.state ?? p.from;
const cost = (n: string) => printed.get(n)?.cost ?? 0, sort = (n: string) => printed.get(n)?.category;
const isEvent = (p: Play) => p.main !== null && !p.main.leader && sort(p.main.card) === "event";
const paid = (p: Play) => { const m = p.beats[0]?.moves[0]; return p.kind === "card" ? playCostFromHand(p.from, p.who, p.main!.card, cost(p.main!.card)) : m && !m.events.some((e) => e.type.startsWith("don-")) ? Math.max(0, m.before.players[p.who].activeDon.length - m.after.players[p.who].activeDon.length) : 0; };
/** The card on the table an effect was pointed at, when nothing else is seen to change. */
const aimedAt = (ms: readonly Move[]): Thing | null => { for (const m of [...ms].reverse()) { const o = m.action.type === "resolve-effect" ? m.action.option : null; if (o?.kind === "card" && ["board", "leader", "stage"].includes(o.zone)) return refOf(m.after, o.card.instanceId); } return null; };
function raws(p: Play, b: Beat): Raw[] {
  const out: Raw[] = [], add = (key: string, seat: Seat, t: Thing | null, n = 1) => { const x = out.find((r) => r.key === key && r.seat === seat); if (x) { if (t) x.things.push(t); x.n += n; } else out.push({ key, seat, things: t ? [t] : [], n }); };
  const at = (id: string): Thing | null => refOf(b.state, id) ?? refOf(p.from, id), es = b.events, ko = new Set<string>(), room = new Set<string>(), drawn = { p1: 0, p2: 0 }, counters = p.beats.filter((x) => x.kind === "counter"), used = b.kind === "counter" ? p.battle?.counters[counters.indexOf(b)]?.card : undefined;
  for (const e of es) { if (e.type === "character-ko") ko.add(e.cardInstanceId); if (e.type === "character-trashed") room.add(e.cardInstanceId); if (e.type === "cards-drawn") drawn[e.playerId] += e.count; }
  if (p.battle?.outcome === "ko" && b.kind === "result") ko.add(p.battle.target.id);
  const seen = es.filter((e) => e.type === "card-revealed" && e.visibleTo); if (seen.length > 1) add("look", (seen[0] as any).visibleTo, null, seen.length);
  let spent = false; const took = p.looks.flatMap((l) => l.took);
  for (const x of b.shifts) {
    const t: Thing = { card: x.card, seat: x.seat, leader: false }, way = `${x.from}>${x.to}`;
    if (way === "hand>trash" && ((x.id === p.main?.id && isEvent(p)) || (x.card === used && !spent && (spent = true)))) continue;
    if ((way === "hand>board" || way === "hand>stage") && x.id === p.main?.id) continue;
    if (way === "stage>trash" && es.some((e) => e.type === "stage-played" && e.playerId === x.seat)) add("room", x.seat, t);
    else if (way === "board>trash") add(ko.has(x.id) ? "ko" : room.has(x.id) ? "room" : way, x.seat, t);
    else if (way === "deck>hand") { const all = b.shifts.filter((y) => y.from === "deck" && y.to === "hand" && y.seat === x.seat).length, d = drawn[x.seat]; add(p.kind === "turn" && b.kind === "open" && !took.includes(x.card) ? "draw" : !d ? "take" : d >= all || !took.includes(x.card) ? "draw" : "take", x.seat, t); }
    else if (p.battle?.outcome === "life" && b.kind === "result" && x.from === "life" && x.seat !== p.who) add(`hit>${x.to}`, x.seat, t);
    else add(way, x.seat, t);
  }
  for (const m of b.moves) { const o = m.action.type === "resolve-effect" ? m.action.option : null; if (o?.kind === "card" && o.zone === "hand" && o.owner === "self" && [b.state, p.to].every((s) => s.players[m.who].hand.some((x) => x.instanceId === o.card.instanceId))) add("show", m.who, { card: o.card.cardNumber, seat: m.who, leader: false }); } // cards shown to pay for an effect: they never leave the hand
  const given = new Map<string, number>();
  for (const e of es) switch (e.type) {
    case "don-attached": given.set(e.targetInstanceId, (given.get(e.targetInstanceId) ?? 0) + e.count); break;
    case "don-activated": add("don^", e.playerId, null, e.count); break;
    case "don-added": add(e.rested ? "don+rested" : "don+", e.playerId, null, e.count); break;
    case "don-returned": add("don-", e.playerId, null, e.count); break;
    case "power-changed": if (e.amount) add(`power:${e.amount}`, e.playerId, at(e.targetInstanceId)); break;
    case "base-power-set": add(`base:${e.basePower}`, e.playerId, at(e.targetInstanceId)); break;
    case "character-rested": add("rest", e.playerId, at(e.cardInstanceId)); break;
    case "characters-refreshed": if (p.kind !== "turn") for (const id of e.cardInstanceIds) add("ready", e.playerId, at(id)); break;
    case "attack-prevented": add("no-attack", e.playerId, at(e.targetInstanceId)); break;
    case "refresh-prevented": add("no-ready", e.playerId, at(e.targetInstanceId)); break;
    case "rest-prevented": add("no-rest", e.playerId, at(e.targetInstanceId)); break;
    case "effect-negated": add("mute", e.playerId, at(e.targetInstanceId)); break;
    case "keyword-granted": add(`keyword:${e.keyword}`, e.playerId, at(e.targetInstanceId)); break;
    case "attack-active-granted": add("on-active", e.playerId, at(e.targetInstanceId)); break;
    case "attack-redirected": add("redirect", e.playerId, at(e.targetInstanceId)); break;
    case "player-restricted": add(`limit:${e.restriction}`, e.playerId, null); break;
    case "extra-turn-granted": add("extra", e.playerId, null); break;
    case "life-flipped": add(e.faceUp ? "face-up" : "face-down", e.playerId, null); break;
    case "card-moved": if (e.from === "deck" && e.to === "deck") add(`order:${e.position}`, e.playerId, null); break;
  }
  const was = prior(p, b), now = b.state; if (p.kind !== "turn" && was.turn === now.turn) for (const seat of ["p1", "p2"] as const) { // what the engine does without an event: cards turned, costs changed, DON!! rested to pay
    const x = was.players[seat], y = now.players[seat], costs = new Set(b.moves.map((m) => m.before.pendingEffect?.sourceInstanceId)), told = new Set(es.flatMap((e) => (e.type === "characters-refreshed" ? e.cardInstanceIds : e.type === "character-rested" ? [e.cardInstanceId] : []))), own = b.kind === "declare" || (b.kind === "do" && p.kind === "ability") ? p.main?.id : b.kind === "block" ? p.battle?.blocker?.id : "", sum = (z: { costModifiers?: { amount: number }[] }) => (z.costModifiers ?? []).reduce((a, m) => a + m.amount, 0);
    const turned = (id: string, card: string, a: boolean, z: boolean, isLeader = false) => { if (a !== z && !told.has(id) && id !== own && !(z && costs.has(id))) add(z ? "rest" : "ready", seat, { card, seat, leader: isLeader }); };
    turned(`${seat}-leader`, y.leaderCardNumber, x.leaderRested, y.leaderRested, true); if (x.stage && x.stage.instanceId === y.stage?.instanceId) turned(y.stage.instanceId, y.stage.cardNumber, x.stage.rested, y.stage.rested);
    for (const z of y.board) { const o = x.board.find((o) => o.instanceId === z.instanceId); if (!o) continue; turned(z.instanceId, z.cardNumber, o.rested, z.rested); const d = sum(z) - sum(o); if (d) add(`cost:${d}`, seat, { card: z.cardNumber, seat, leader: false }); }
    const pay = x.activeDon.length - y.activeDon.length; if (pay > 0 && y.restedDon.length - x.restedDon.length === pay && !(b.kind === "do" && (p.kind !== "ability" || isEvent(p)))) add("pay", seat, null, pay);
  }
  for (const [id, n] of given) { const t = at(id); if (t) out.push({ key: `give:${id}`, seat: t.seat, things: [t], n }); }
  return out;
}
const KEYWORD: Record<string, string> = { Rush: "Rush", "Rush: Character": "Rush solo contro i Personaggi", Blocker: "Blocker", "Double Attack": "Doppio Attacco", Banish: "Banish", Unblockable: "Imbloccabile" };
const LIMIT: Record<string, string> = { "cannot-play-characters": "non {può} giocare altri Personaggi", "cannot-draw-by-effect": "non {può} pescare con gli effetti", "cannot-play-from-hand": "non {può} giocare carte dalla mano", "cannot-activate-don-by-character": "non {può} riattivare DON!! con i Personaggi", "on-play-negated": "non {può} usare effetti all'entrata in campo", "leader-cannot-attack-characters": "non {può} attaccare i Personaggi con il Leader", "cannot-attack-leaders": "non {può} attaccare i Leader", "cannot-life-to-hand": "non {può} prendere Vite in mano" };
function word(r: Raw, c: Cast, who: Seat): Fact | null {
  const mine = r.seat === who, ns = r.things.map((t) => (t.leader ? the(c, t, null) : cardName(t.card))), names = row(ns), n = r.things.length || r.n, many = n > 1, [key, arg = ""] = r.key.split(/:(.*)/s) as [string, string?], num = Number(arg);
  const all = (f: (t: Thing, w: Seat | null) => string, w: Seat | null) => { const m = new Map<string, number>(); for (const t of r.things) { const x = f(t, w); m.set(x, (m.get(x) ?? 0) + 1); } return and([...m].map(([x, k]) => (k > 1 ? `${x} (${k})` : x))); }, heads = () => (r.things.some((t) => t.leader) ? all((t) => the(c, t, who), who) : names), dat = (w: Seat | null) => all((t, w) => toThe(c, t, w), w);
  const self = (say: string, w: number, head = say): Fact => ({ seat: r.seat, say, head: mine ? head : "", w }), plain = (say: string, w: number, head = ""): Fact => ({ seat: null, say, head, w }), foe = (head: string) => (mine ? "" : head);
  const spots: Record<string, string> = { hand: "dalla mano", deck: "dal mazzo", trash: "dagli scarti", life: "dalle Vite", reveal: "dalle Vite" }, [from, into] = r.key.split(">");
  switch (key) {
    case "look": return self(`{guarda} ${cardsOf(r.n)}`, 1);
    case "show": return self(`{mostra} ${cardsOf(n)} dalla mano`, 1);
    case "draw": return self(`{pesca} ${n > 4 ? cardsOf(n) : names}`, 5, `{pesca} ${n === 1 ? names : cardsOf(n)}`);
    case "take": return self(`{prende} ${names}`, 7);
    case "ko": return plain(`${names} ${many ? "vanno" : "va"} K.O.`, 10, foe(`{manda} K.O. ${names}`));
    case "room": return self(`{manda} ${names} negli scarti per fare posto`, 1, "");
    case "board>trash": case "stage>trash": return mine ? self(`{manda} ${names} negli scarti`, 2) : plain(`${names} ${many ? "finiscono" : "finisce"} negli scarti`, 9, `{manda} negli scarti ${names}`);
    case "board>hand": return plain(`${names} ${many ? "tornano" : "torna"} in mano`, mine ? 3 : 9, `{rimanda} in mano ${names}`);
    case "board>deck": case "stage>deck": return plain(`${names} ${many ? "tornano" : "torna"} nel mazzo`, mine ? 2 : 9, `{rimanda} nel mazzo ${names}`);
    case "board>life": return plain(`${names} ${many ? "vanno" : "va"} tra le Vite`, 8, `{manda} tra le Vite ${names}`);
    case "hand>trash": return self(`{scarta} ${names}`, 3);
    case "hand>deck": return self(`{rimette} ${names} dalla mano nel mazzo`, 1);
    case "trash>deck": return self(`{rimette} ${n > 3 ? cardsOf(n) : names} dagli scarti nel mazzo`, 1);
    case "life>deck": return self(`{rimette} ${lives(n)} nel mazzo`, 4);
    case "trash>hand": return self(`{riprende} ${names} dagli scarti`, 7);
    case "deck>trash": return self(`{manda} ${n > 4 ? cardsOf(n) : names} dal mazzo agli scarti`, 2);
    case "hand>life": case "deck>life": case "trash>life": return self(`{aggiunge} ${lives(n)} ${spots[from!]}`, 8, `{aggiunge} ${lives(n)}`);
    case "life>hand": return self(`{prende} in mano ${lives(n)} (${names})`, 4, `{prende} in mano ${lives(n)}`);
    case "life>trash": return { ...self(`{perde} ${lives(n)}, ${names} ${many ? "vanno" : "va"} negli scarti`, 8, ""), ...(mine ? {} : { head: `{toglie} ${lives(n)}` }) };
    case "hit>hand": return self(`{perde} ${lives(n)} e {prende} ${names}`, 8);
    case "hit>trash": return self(`{perde} ${lives(n)}, ${names} ${many ? "vanno" : "va"} negli scarti`, 8);
    case "hit>reveal": return self(`{perde} ${lives(n)}, esce ${names} con un Trigger`, 8);
    case "reveal>hand": return self(`{prende} ${names} in mano`, 4);
    case "give": return self(`{dà} ${r.n} DON!! ${dat(r.seat)}`, 3);
    case "don^": return self(`{riattiva} ${r.n} DON!!`, 4);
    case "don+": return self(`{aggiunge} ${r.n} DON!! ${r.n > 1 ? "attivi" : "attivo"}`, 5, `{aggiunge} ${r.n} DON!!`);
    case "don+rested": return self(`{aggiunge} ${r.n} DON!! ${r.n > 1 ? "riposati" : "riposato"}`, 5, `{aggiunge} ${r.n} DON!!`);
    case "don-": return self(`{restituisce} ${r.n} DON!!`, 1);
    case "power": return plain(`${more(num)} ${dat(null)}`, mine === num > 0 ? 6 : 1, num > 0 ? `{dà} ${more(num)} ${dat(who)}` : `{toglie} ${-num} ${dat(who)}`);
    case "base": return plain(`${names} ${many ? "hanno" : "ha"} potenza base ${num}`, 4, `{porta} ${heads()} a ${num} di base`);
    case "rest": return plain(`${names} ${many ? "vanno" : "va"} a riposo`, mine ? 1 : 6, `{mette} a riposo ${heads()}`);
    case "pay": return self(`{paga} ${r.n} DON!!`, 0);
    case "cost": return plain(`${more(num)} al costo di ${names.replace(/^il /, "")}`, 3, `{dà} ${more(num)} al costo di ${names.replace(/^il /, "")}`);
    case "ready": return plain(`${names} ${many ? "tornano" : "torna"} in piedi`, 5, `{riattiva} ${heads()}`);
    case "no-attack": return plain(`${names} non ${many ? "possono" : "può"} attaccare`, mine ? 1 : 6, foe(`{blocca} l'attacco di ${names}`));
    case "no-ready": return plain(`${names} non si ${many ? "riattivano" : "riattiva"}`, mine ? 1 : 6, foe(`{tiene} a riposo ${heads()}`));
    case "no-rest": return plain(`${names} non ${many ? "possono" : "può"} andare a riposo`, 5);
    case "mute": return plain(`effetti di ${names.replace(/^il /, "")} annullati`, mine ? 1 : 6, foe(`{annulla} gli effetti di ${names.replace(/^il /, "")}`));
    case "keyword": if (arg === "Rush: Character") return plain(`${names} ${many ? "possono" : "può"} attaccare subito i Personaggi`, 4, `{permette} ${dat(who)} di attaccare subito i Personaggi`); return plain(`${names} ${many ? "ottengono" : "ottiene"} ${KEYWORD[arg] ?? arg}`, 4, `{dà} ${KEYWORD[arg] ?? arg} ${dat(who)}`);
    case "on-active": return plain(`${names} ${many ? "possono" : "può"} attaccare Personaggi attivi`, 3);
    case "redirect": return plain(`l'attacco passa su ${names}`, 6);
    case "limit": return LIMIT[arg] ? self(LIMIT[arg]!, mine ? 0 : 5, "") : null;
    case "extra": return self("{ha} un altro turno dopo questo", 9);
    case "face-up": case "face-down": return self(`{gira} ${lives(r.n)} a faccia ${key === "face-up" ? "in su" : "in giù"}`, 1);
    case "order": return self(`{rimette} ${cardsOf(r.n)} ${arg === "top" ? "in cima" : "in fondo"} al mazzo`, 0);
  }
  return ["board", "stage"].includes(into!) && spots[from!] ? self(`{mette} in campo ${names} ${spots[from!]}`, 8, `{mette} in campo ${names}`) : null; // what is left has no name in the game: a card waiting to be settled
}
/** The card an effect comes from; its Leader is told from a Character of the same name on the table. */
const origin = (s: GameState, n: string, id: string | undefined) => (id?.endsWith("-leader") && (["p1", "p2"] as const).some((q) => s.players[q].board.some((x) => cardName(x.cardNumber) === cardName(n))) ? `Leader ${cardName(n)}` : cardName(n));
/** An effect used that leaves nothing to see: only what it cost, if anything. */
const idle = (p: Play) => p.kind === "ability" && !p.to.winner && !p.looks.length && p.beats.every((b) => raws(p, b).every((r) => r.seat === p.who && ["pay", "don-", "hand>trash", "show"].includes(r.key))), NOTHING = ", senza effetto visibile";
const facts = (p: Play, b: Beat, c: Cast) => raws(p, b).map((r) => word(r, c, p.who)).filter((x) => x !== null);
/** Facts in one sentence; those with the same subject share it. */
function join(fs: Fact[], c: Cast, first = false): string { const out: { seat: Seat | null; xs: string[] }[] = []; for (const f of fs) { const l = out.at(-1); if (l && f.seat && l.seat === f.seat) l.xs.push(tell(c[f.seat], f.say)); else out.push({ seat: f.seat, xs: [f.seat ? tell(c[f.seat], f.say) : f.say] }); } return out.map((o, i) => { const x = and(o.xs); return !o.seat ? x : c[o.seat].you ? (i || !first ? x : cap(x)) : `${c[o.seat].name} ${x}`; }).join("; "); }
const alone = (f: Fact, c: Cast) => (f.seat ? by(c, f.seat, f.say) : cap(f.say));
/** The facts of the whole play, equal kinds put together: drawing 1 card twice is drawing 2 cards. */
function together(p: Play, c: Cast): Fact[] { const all: Raw[] = []; for (const b of p.beats) for (const r of raws(p, b)) { const x = all.find((y) => y.key === r.key && y.seat === r.seat && !/^(power|look)/.test(y.key)); if (x && !r.key.startsWith("give")) { x.things.push(...r.things); x.n += r.n; } else if (x) x.n += r.n; else all.push({ ...r, things: [...r.things] }); } return all.map((r) => word(r, c, p.who)).filter((x) => x !== null); }

// ---- the play
const LONG = 70;
/** The play in one line, without its subject's name: the page shows who beside it. */
export function headline(p: Play, c: Cast): string {
  const w = c[p.who], m = p.main, name = m ? cardName(m.card) : "", fit = (base: string) => { const s = together(p, c).filter((f) => f.head && f.w > 1).sort((a, b) => b.w - a.w); const out = tell(w, base); if (idle(p)) return out + NOTHING; const own = (h: string) => h === `{permette} ${to(name)} di attaccare subito i Personaggi`;
    for (const f of s) { const x = own(f.head) ? `${out}: può attaccare subito i Personaggi` : `${out} e ${tell(w, f.head)}`; if (x.length <= LONG) return x; } if (p.kind === "ability" && !isEvent(p) && s[0]) { const x = `con ${m!.leader ? "il Leader" : name} ${tell(w, s[0].head)}`; if (x.length <= LONG) return x; } return out; };
  switch (p.kind) {
    case "start": return tell(w, "{inizia} la partita");
    case "mulligan": return tell(w, p.beats[0]!.events.some((e) => e.type === "mulligan-decided" && e.decision === "mulligan") ? "{cambia} la mano" : "{tiene} la mano");
    case "turn": { const d = together(p, c).find((f) => f.seat === p.who && f.say.startsWith("{pesca}")), n = p.to.players[p.who].activeDon.length; return tell(w, d ? `${d.say}, {ha} ${n} DON!!` : `{apre} il turno con ${n} DON!!`); }
    case "don": return tell(w, `{dà} ${p.don} DON!! ${toThe(c, m!, p.who)}`);
    case "card": return fit(`{gioca} ${name}`);
    case "ability": { const on = together(p, c).some((f) => f.head && f.w > 1) ? null : aimedAt(p.beats.flatMap((b) => b.moves)); return fit(isEvent(p) ? `{gioca} ${name}` : m!.leader ? `{usa} l'effetto del {suo} Leader${on ? ` su ${the(c, on, p.who)}` : ""}` : `{usa} l'effetto di ${name}${on ? ` su ${the(c, on, p.who)}` : ""}`); }
    case "attack": { const b = p.battle!, at = the(c, b.aimed, p.who) + (m!.leader && b.aimed.leader && !c[b.aimed.seat].you ? " avversario" : ""), power = b.declared, short = tell(w, `{attacca} ${at} con ${m!.leader ? "{il_suo} Leader" : name}, ${power}`), long = tell(w, `{dà} ${p.don} DON!! ${toThe(c, m!, p.who)} e {attacca} ${at}, ${power}`); return p.don && long.length <= LONG ? long : short; }
    case "end": return tell(w, "{chiude} il turno");
  }
}
/** What came of it, in two or three words, for a badge: "−1 Vita a Randa", "Fermato", "K.O.". Null when there is nothing to say. With a beat, only what that beat did. */
export function outcome(p: Play, c: Cast, only?: Beat): { text: string; tone: Tone } | null {
  if (p.to.winner && p.kind !== "start" && (!only || only.state.winner)) return p.to.winner === p.who ? { text: "Vittoria", tone: "win" } : { text: "Sconfitta", tone: "hit" };
  const lost = (n: number, s: Seat) => ({ text: `−${lives(n)} ${c[s].you ? "a te" : to(c[s].name)}`, tone: "hit" as const });
  if (p.battle && only && only.kind !== "result") return null; if (p.battle) { const b = p.battle; switch (b.outcome) {
    case "stopped": return { text: b.blocker ? "Bloccato" : "Fermato", tone: "stop" };
    case "ko": return { text: b.blocker ? "K.O. al blocker" : "K.O.", tone: "hit" };
    case "life": return b.lives.length ? lost(b.lives.length, b.target.seat) : { text: "A segno", tone: "hit" };
    case "saved": return { text: "Resta in campo", tone: "stop" };
    case "void": return { text: "Annullato", tone: "stop" };
    case "win": return { text: "Vittoria", tone: "win" };
  } }
  if (p.kind !== "card" && p.kind !== "ability") return null;
  const rs = (only ? [only] : p.beats).flatMap((b) => raws(p, b)), n = (seat: Seat, ...ks: string[]) => rs.filter((r) => r.seat === seat && ks.includes(r.key)).reduce((a, r) => a + r.n, 0), me = p.who, foe = across(me), good = (text: string) => ({ text, tone: "flat" as const }), hits = (text: string) => ({ text, tone: "hit" as const });
  const ko = n(foe, "ko"); if (ko) return hits(ko > 1 ? `${ko} K.O.` : "K.O."); const hit = n(foe, "life>trash", "life>hand"); if (hit) return lost(hit, foe); const heal = n(me, "deck>life", "hand>life", "trash>life"); if (heal) return good(`+${lives(heal)}`);
  const gone = n(foe, "board>trash", "board>hand", "board>deck", "board>life"); if (gone) return hits(`Via ${gone > 1 ? `${gone} carte` : "1 carta"}`);
  const down = rs.filter((r) => r.seat === foe && r.key.startsWith("power:-")).map((r) => Number(r.key.slice(6))); if (down.length) return good(`${more(Math.min(...down))} di potenza`);
  const took = n(me, "take", "trash>hand"); if (took) return good(took > 1 ? `${took} carte prese` : "1 carta presa"); const drew = n(me, "draw"); if (drew) return good(drew > 1 ? `${drew} carte pescate` : "1 carta pescata");
  const put = rs.filter((r) => r.seat === me && />(board|stage)$/.test(r.key)).reduce((a, r) => a + r.n, 0); if (put) return good(`+${cardsOf(put)} in campo`); const rest = n(foe, "rest"); if (rest) return good(`${rest} a riposo`); const don = n(me, "don+", "don+rested") - n(me, "don-"); if (don > 0) return good(`+${don} DON!!`);
  if ((only ? (only === p.beats.at(-1) || only.look ? p.looks : []) : p.looks).some((l) => l.pick && !l.took.length)) return { text: "Nessuna presa", tone: "flat" };
  return null;
}
const clash = (x: { attack: number; defense: number }) => `${pw(x.attack)} contro ${pw(x.defense)}`;
/** The line under the table while a beat is on: three things at most, the rest is in the details. */
export const beatLine = (p: Play, b: Beat, c: Cast): string => line(p, b, c, 3);
const top = (fs: Fact[], n: number) => { const best = [...fs].sort((x, y) => y.w - x.w).slice(0, n); return fs.filter((f) => best.includes(f)); };
function line(p: Play, b: Beat, c: Cast, max: number): string {
  const was = prior(p, b), k = p.battle, foe = across(p.who), name = p.main ? cardName(p.main.card) : "", every = facts(p, b, c), lean = (every.length > 1 || b.kind === "do") && max < 9 && gist(p, b, c)?.includes("DON!!") ? every.filter((f) => !f.say.startsWith("{restituisce}")) : every, fs = top(lean, b.kind === "effect" ? max : max - 1), tail = (x: string, s: Seat | null = null, ys = fs) => { const own = ys.filter((f) => s && f.seat === s), rest = ys.filter((f) => !own.includes(f)), a = own.map((f) => tell(c[s!], f.say)); return `${x}${a.length ? `, ${a.join(", ")}` : ""}${rest.length ? `; ${join(rest, c)}` : ""}`; }, before = p.beats[p.beats.indexOf(b) - 1]?.power;
  const swing = b.power && before ? (b.power.defense !== before.defense ? `: difesa ${b.power.defense} contro ${b.power.attack}` : b.power.attack !== before.attack ? `: attacco ${clash(b.power)}` : "") : "";
  switch (b.kind) {
    case "open": {
      if (p.kind === "start") return `${by(c, p.who, "{inizia} la partita")} contro ${c[foe].you ? "di te" : c[foe].name}`;
      const d = fs.find((f) => f.seat === p.who && f.say.startsWith("{pesca}")), others = fs.filter((f) => f !== d), n = p.to.players[p.who].activeDon.length; return tail(`Turno ${p.turn}: ${c[p.who].you ? "" : `${c[p.who].name} `}${tell(c[p.who], `${d ? `${d.say} e ` : ""}{ha} ${n} DON!! ${n === 1 ? "attivo" : "attivi"}`)}`, p.who, others);
    }
    case "do": {
      if (p.kind === "end") return tail(by(c, p.who, "{chiude} il turno"), p.who) + (p.to.winner ? `: ${ending(p.to, c)}` : ""); if (p.kind === "mulligan") return by(c, p.who, headline(p, { p1: { name: "" }, p2: { name: "" } }).replace(/^\S+/, (v) => `{${v}}`));
      if (p.kind === "don" || p.kind === "attack") return `${by(c, p.who, `{dà} ${attached(b)} DON!! ${toThe(c, p.main!, p.who)}`)}: ora ${powerOf(b.state, p.main!)}`;
      const n = p.kind === "card" || isEvent(p) ? paid(p) : 0, on = !fs.length ? aimedAt(b.moves) : null; return tail(by(c, p.who, p.kind === "card" || isEvent(p) ? `{gioca} ${name}${n ? ` per ${n} DON!!` : ""}` : p.main!.leader ? "{usa} l'effetto del {suo} Leader" : `{usa} l'effetto di ${name}`) + (on ? ` su ${the(c, on, null)}` : ""), p.who) + (idle(p) ? NOTHING : "") + (b.state.winner ? `: ${ending(b.state, c)}` : "");
    }
    case "declare": return tail(`${by(c, p.who, `{attacca} ${k!.aimed.leader ? `il ${leader(c, foe, null)}` : cardName(k!.aimed.card)} con ${p.main!.leader ? "{il_suo} Leader" : name}`)}: ${k!.declared} contro ${b.power?.defense ?? k!.bare}`);
    case "block": { const x = k!.blocker!; return tail(`${by(c, foe, `{blocca} con ${x.leader ? "{il_suo} Leader" : cardName(x.card)}`)}${b.power ? `: ${clash(b.power)}` : ""}`); }
    case "counter": {
      const x = k!.counters[p.beats.filter((y) => y.kind === "counter").indexOf(b)]!; if (x.event) return tail(`${by(c, foe, `{gioca} il counter ${cardName(x.card)}`)}${swing}`, null, fs.filter((f) => !(swing && f.say.startsWith("+") && k!.counters.length)));
      return tail(`${by(c, foe, `{risponde} con ${cardName(x.card)}`)}, +${x.power}${b.power ? `: difesa ${b.power.defense} contro ${b.power.attack}` : ""}`);
    }
    case "result": {
      const hit = k!.target.leader ? "" : cardName(k!.target.card), left = b.state.players[foe].life.length, got = raws(p, b).filter((r) => r.key.startsWith("hit")).map((r) => word(r, c, p.who)!), rest = fs.filter((f) => !(k!.outcome === "ko" && f.say.endsWith("K.O.")) && !got.some((g) => g.say === f.say));
      if (b.state.winner) return `${k!.attack} contro ${k!.defense}: ${ending(b.state, c)}`;
      if (k!.outcome === "stopped") return tail(`Attacco fermato: difesa ${k!.defense} contro ${k!.attack}`); if (k!.outcome === "ko") return tail(`${clash(k!)}: ${hit} va K.O.`, null, rest); if (k!.outcome === "saved" && hit) return tail(`${clash(k!)}: colpo a segno, ma ${hit} resta in campo`);
      if (k!.outcome === "void") return tail("L'attacco finisce nel nulla: una delle due carte non c'è più"); const damage = join(got, c); return tail(`${clash(k!)}: ${damage ? damage : k!.outcome === "saved" ? "colpo a segno, ma il danno non passa" : "colpo a segno"}, ${left === 0 ? tell(c[foe], "non {ha} più Vite") : left === 1 ? "resta 1 Vita" : `restano ${left} Vite`}`, null, rest);
    }
    case "trigger": {
      const card = was.pendingTrigger?.card.cardNumber, seat = was.pendingTrigger?.playerId ?? foe, used = !b.moves.some((m) => m.action.type === "resolve-trigger" && m.action.optionId === "skip"), kept = fs.filter((f) => !(card && !used && f.say.includes("in mano"))); if (!card) return tail("Trigger");
      return used ? tail(by(c, seat, `{attiva} il Trigger di ${cardName(card)}`), seat) + (swing || (!fs.length && b === p.beats.at(-1) && !b.state.winner ? NOTHING : "")) : tail(by(c, seat, `non {usa} il Trigger e {prende} ${cardName(card)} in mano`), seat, kept);
    }
    case "effect": {
      const first = b.moves[0]!, last = b.moves.at(-1)!.action, asked = b.moves.find((m) => m.before.pendingEffect) ?? first, from: string | undefined = (asked.action as any).sourceCardNumber ?? asked.before.pendingEffect?.sourceCardNumber, seat = asked.who, end = b.state.winner ? `: ${ending(b.state, c)}` : "", src = from ? origin(asked.before, from, (asked.action as any).sourceInstanceId ?? asked.before.pendingEffect?.sourceInstanceId) : "", more = attached(b);
      if (first.action.type === "attach-don") return `Altri ${more} DON!! ${toThe(c, p.main!, null)}: ora ${powerOf(b.state, p.main!)}`.replace(/^Altri 1 /, "Un altro ");
      if (fs.length) return `${src ? `${src}: ` : ""}${join(fs, c)}${swing}${end}`; const of = src ? ` l'effetto di ${src}` : " l'effetto", o = last.type === "resolve-effect" ? last.option : null;
      if (swing || end) return `${src || "Effetto"}${swing}${end}`; const one = o?.kind === "card" ? refOf(b.state, o.card.instanceId) ?? refOf(was, o.card.instanceId) : null; if (one) return by(c, seat, `{sceglie} ${the(c, one, null)}${src ? ` per${of}` : ""}`);
      return by(c, seat, `${o?.kind === "skip" ? "non {usa}" : "{usa}"}${of}`);
    }
  }
}
/** What a beat visibly does, in one to five words, for the band on the table: "Pesca 2, scarta 1". Null when another beat says it, or there is nothing to say. */
export function gist(p: Play, b: Beat, c: Cast): string | null {
  if (!["do", "effect", "trigger"].includes(b.kind)) return null; const first = b.moves[0], asked = b.moves.find((m) => m.before.pendingEffect) ?? first, n = attached(b); if (!first || p.kind === "end" || p.kind === "mulligan") return null; if (first.action.type === "attach-don") return `+${n} DON!!`;
  const src = asked!.before.pendingEffect?.sourceInstanceId, owner = b.kind === "do" ? p.who : b.kind === "trigger" ? first.before.pendingTrigger?.playerId ?? first.who : (src && refOf(asked!.before, src)?.seat) || asked!.who, rs: Raw[] = [];
  for (const r of raws(p, b)) { const kind = (k: string) => k.replace("+rested", "+").replace(/^give:.*/, "give"), x = /^(don\+|give:)/.test(r.key) ? rs.find((y) => kind(y.key) === kind(r.key) && y.seat === r.seat) : undefined; if (x) { x.n += r.n; x.things.push(...r.things); } else rs.push({ ...r, things: [...r.things] }); } // DON!! are counted together
  const said = rs.map((r) => ({ x: short(r, c, owner), w: r.key === "don-" ? 3.5 : word(r, c, p.who)?.w ?? 0 })).filter((y): y is { x: string; w: number } => y.x !== null).sort((x, y) => y.w - x.w);
  if (said.length && b.kind === "do" && idle(p)) return `${said[0]!.x}, nessun effetto`; if (said.length) { const [x, y] = said, two = y ? `${x!.x}, ${/^(K\.O\.|DON)/.test(y.x) || c[across(owner)].name && y.x.startsWith(c[across(owner)].name) ? y.x : /^(Pesc|Scart|Riattiv|Riprend|Prend|Mostr|Guard|Pag|Effetti)/.test(y.x) ? y.x.charAt(0).toLowerCase() + y.x.slice(1) : y.x}` : ""; return y && y.w > 0 && two.split(" ").length <= 5 && two.length <= 34 ? two : x!.x; }
  if (rs.some((r) => word(r, c, p.who))) return null; if (b.kind === "do" && idle(p)) return "Nessun effetto visibile"; const last = b.moves.at(-1)!.action, o = last.type === "resolve-effect" ? last.option : null;
  if (o?.kind === "card") { const one = refOf(b.state, o.card.instanceId) ?? refOf(prior(p, b), o.card.instanceId); if (one) return cap(tell(c[asked!.who], `{sceglie} ${one.leader ? "il Leader" : clip(cardName(one.card))}`)); }
  if (b.kind === "effect" && o?.kind === "skip") return "Effetto non usato"; if (b.kind === "trigger" && first.action.type === "resolve-trigger" && first.action.optionId === "skip") return "Trigger non usato";
  return (b.kind !== "do" && p.beats.slice(p.beats.indexOf(b) + 1).every((x) => !["effect", "result"].includes(x.kind)) && b === p.beats.at(-1)) ? "Nessun effetto visibile" : null;
}
/** A name in two words at most. */
const clip = (full: string) => { const n = full.replace(/\(.*\)$/, "").replace(/ & /g, "\u00a0&\u00a0"), xs = n.split(" "), x = xs.slice(0, 2).join(" "); return x.length > 20 ? `${n.slice(0, 18).trim()}…` : xs.length > 2 ? `${x.replace(/[\s,.&]+$/, "")}…` : x; };
function short(r: Raw, c: Cast, owner: Seat): string | null {
  const n = r.things.length || r.n, one = r.things[0], many = n > 1, nm = !one || many ? `${n} carte` : one.leader ? "Leader" : clip(cardName(one.card)), dat = many ? `a ${nm}` : one?.leader ? "al Leader" : to(nm), [key, arg = ""] = r.key.split(/:(.*)/s) as [string, string?], num = Number(arg), into = r.key.split(">")[1];
  const does = (x: string) => (r.seat === owner ? cap(tell(c[r.seat], x)) : by(c, r.seat, x)), has = (x: string) => (r.seat === owner ? x : `${c[r.seat].you ? "Tu" : c[r.seat].name} ${x}`);
  switch (key) {
    case "look": return does(`{guarda} ${cardsOf(r.n)}`); case "show": return does(`{mostra} ${cardsOf(n)}`); case "draw": return does(`{pesca} ${n}`); case "take": return does(`{prende} ${nm}`); case "trash>hand": return does(`{riprende} ${nm}`); case "hand>trash": return does(`{scarta} ${n}`);
    case "ko": return many ? `${n} K.O.` : `K.O. di ${nm}`; case "board>trash": case "stage>trash": return `${nm} negli scarti`; case "board>hand": return `${nm} ${many ? "tornano" : "torna"} in mano`; case "board>deck": case "stage>deck": return `${nm} nel mazzo`; case "board>life": return `${nm} tra le Vite`;
    case "hand>deck": case "trash>deck": return `${cardsOf(n)} nel mazzo`; case "deck>trash": return `${cardsOf(n)} dal mazzo agli scarti`; case "hand>life": case "deck>life": case "trash>life": return has(`+${lives(n)}`); case "life>hand": case "life>trash": case "life>deck": return has(`−${lives(n)}`);
    case "give": return many ? `+${r.n} DON!!` : `+${r.n} DON!! ${dat}`; case "don^": return does(`{riattiva} ${r.n} DON!!`); case "don+": case "don+rested": return has(`+${r.n} DON!!`); case "don-": return has(`−${r.n} DON!!`); case "pay": return does(`{paga} ${r.n} DON!!`);
    case "power": return `${more(num)} ${dat}`; case "base": return `${nm} a ${num} di base`; case "cost": return `${more(num)} al costo`; case "rest": return `${nm} a riposo`; case "ready": return does(`{riattiva} ${one?.leader && !many ? "il Leader" : nm}`);
    case "no-attack": return `${nm} non ${many ? "possono" : "può"} attaccare`; case "no-rest": return `${nm} non ${many ? "vanno" : "va"} a riposo`; case "no-ready": return `${nm} non si ${many ? "riattivano" : "riattiva"}`; case "mute": return `Effetti di ${nm} annullati`; case "keyword": return arg === "Rush: Character" ? "Può attaccare subito Personaggi" : `${KEYWORD[arg] ?? arg} ${dat}`; case "on-active": return "Può attaccare Personaggi attivi";
    case "redirect": return "Cambia il bersaglio"; case "extra": return "Turno extra";
  }
  return ["board", "stage"].includes(into!) ? `In campo: ${nm}` : null;
}
/** DON!! given by hand in this beat. */
const attached = (b: Beat) => b.moves.filter((m) => m.action.type === "attach-don").length;
/** How the match ended, as a sentence that can follow a colon. */
function ending(s: GameState, c: Cast): string { const w = s.winner!, l = across(w), wins = c[w].you ? "vinci" : `vince ${c[w].name}`; if (s.resultReason === "deck-exhaustion") { const dry = (["p1", "p2"] as const).filter((q) => !s.players[q].deck.length); return `mazzo finito${dry.length === 1 && !c[dry[0]!].you ? ` per ${c[dry[0]!].name}` : ""}, ${wins}`; } if (s.resultReason === "life") return `${c[l].you ? "eri" : `${c[l].name} era`} a 0 Vite, ${wins}`; return wins; }
/** Everything that happened inside the play, one short line each, in order (on request). */
export function details(p: Play, c: Cast): string[] {
  const out: string[] = [], put = (x: string) => { if (x && !out.includes(x)) out.push(x); }, seen = p.looks.filter((l) => l.cards.length > 1).map((l) => { const got = l.took.length ? ` e {prende} ${row(l.took.map(cardName))}` : l.pick ? " e non {prende} nulla" : ""; return { l, say: `${by(c, l.seat, `{guarda} ${cardsOf(l.cards.length)}`)}: ${row(l.cards.map(cardName), 9)}`, got: got ? by(c, l.seat, got.slice(3)) : "" }; });
  if (p.kind === "mulligan") { put(`Nuova mano: ${row(p.to.players[p.who].hand.map((x) => cardName(x.cardNumber)), 9)}`); if (!p.shifts.some((x) => x.seat === p.who && x.from === "hand")) out[0] = out[0]!.replace("Nuova mano", "Mano"); return out; }
  const looked = () => { for (const x of seen) { put(x.say); if (!x.l.took.length) put(x.got); } };
  if (p.battle) for (const b of p.beats) { if (b.kind === "effect") for (const f of facts(p, b, c)) { if (!f.say.startsWith("{guarda}")) put(alone(f, c)); } else if (b.kind === "declare" || b.kind === "result") { const [a, ...rest] = line(p, b, c, 99).split("; "); put(a!); for (const x of rest) put(cap(x)); } else put(line(p, b, c, 99)); }
  else { if ((p.kind === "card" || isEvent(p)) && paid(p)) put(`Costa ${paid(p)} DON!!`); looked(); for (const f of together(p, c)) if (!f.say.startsWith("{guarda}")) put(alone(f, c)); }
  if (p.battle) looked(); for (const l of p.battle?.lives ?? []) if (l.offered && !l.trigger) put(`Trigger di ${cardName(l.card)} non usato`);
  if (!p.battle && p.to.winner) put(cap(ending(p.to, c)));
  return out;
}

// ---- why
/** Cards of the defender whose effects (not counters) turned the numbers of a battle its way. */
const shields = (p: Play) => [...new Set(p.beats.flatMap((b, i) => { const x = p.beats[i - 1]?.power, y = b.power, m = b.moves.find((m) => m.before.pendingEffect); return b.kind === "effect" && x && y && (y.defense > x.defense || y.attack < x.attack) && m && m.who !== p.who ? [cardName((m.action as { sourceCardNumber?: string }).sourceCardNumber ?? m.before.pendingEffect!.sourceCardNumber)] : []; }))];
/** Counter power that stops an attack, in the thousands printed on cards: the defense must be higher than the attack. */
export const needs = (attack: number, defense: number) => (attack < defense ? 0 : (Math.floor((attack - defense) / 1000) + 1) * 1000);
const attackers = (s: GameState, who: Seat, onLeader = false) => { if (s.winner || s.phase !== "main" || s.pendingEffect || s.activePlayer !== who || s.turnPlayerId !== who) return new Set<string>(); const foe = `${across(who)}-leader`; return new Set(getLegalActions(s, who).flatMap((a) => (a.type === "attack" && (!onLeader || (a.targetInstanceId === foe && (a.attackPower ?? 0) >= (a.effectiveTargetPower ?? a.targetPower ?? 0))) ? [a.attackerInstanceId] : []))); };
const blocker = (s: GameState, r: Pick<Ref, "seat" | "id">) => s.players[r.seat].board.some((x) => x.instanceId === r.id) && hasKeyword(s, r.seat, r.id, "Blocker");
/** Cards that still stand and could hit something, their power being enough. */
const standing = (s: GameState, who: Seat): string[] => { if (s.winner || s.phase !== "main" || s.pendingEffect || s.activePlayer !== who || s.turnPlayerId !== who) return []; return [...new Set(getLegalActions(s, who).flatMap((a) => (a.type === "attack" && (a.attackPower ?? 0) >= (a.effectiveTargetPower ?? a.targetPower ?? 0) ? [a.attackerInstanceId] : [])))]; };
/** What the attack itself sets off for the one who attacks, before any answer: "Shiki: pesca 2, scarta 1". */
function sparks(p: Play, c: Cast): string { const from = p.beats.findIndex((b) => b.kind === "declare"), out: string[] = []; for (const b of p.beats.slice(from + 1)) { if (b.kind !== "effect") break; const m = b.moves.find((m) => m.before.pendingEffect), e = m?.before.pendingEffect, seat = e && refOf(m!.before, e.sourceInstanceId)?.seat; if (seat !== p.who) continue; const xs = raws(p, b).map((r) => short(r, c, p.who)).filter((x) => x !== null).slice(0, 3); if (xs.length) out.push(`${origin(m!.before, e!.sourceCardNumber, e!.sourceInstanceId)}: ${xs.map((x) => x.replace(/^(Pesc|Scart|Riattiv|Riprend|Prend|Mostr|Guard|Pag|Effetti)/, (v) => v.toLowerCase())).join(", ")}`); } return out.slice(0, 2).join("; "); }
const turnOf = (t: Tale, p: Play) => t.turns.find((x) => x.first <= p.n && p.n <= x.last);
/** Why the play makes sense, or what it cost: only facts that can be checked on the table, with both hands open. Often empty. */
export function why(p: Play, t: Tale, c: Cast): string[] {
  const out: string[] = [], me = p.who, foe = across(me), F = c[foe], turn = turnOf(t, p), later = turn ? t.plays.slice(p.n + 1, turn.last + 1) : [], hits = later.filter((x) => x.kind === "attack"), life = p.from.players[foe].life.length, were = (n: number) => by(c, foe, `{era} a ${lives(n)}`);
  if (p.battle) {
    const k = p.battle, start = p.beats.find((b) => b.kind === "declare")?.power?.defense ?? k.bare, bare = k.bare, stopped = k.outcome === "stopped", onLeader = k.target.leader, hand = p.from.players[foe].hand, base = powerOf(p.from, k.attacker), fired = sparks(p, c);
    if (!k.aimed.leader && life === 0) { // the Leader could have been hit instead
      const s = t.moves.slice(p.first, p.last + 1).find((m) => m.action.type === "attack")!.before, a = getLegalActions(s, me).find((a) => a.type === "attack" && a.attackerInstanceId === k.attacker.id && a.targetInstanceId === `${foe}-leader`), hits = a?.type === "attack" ? a.attackPower ?? k.declared : 0, wall = a?.type === "attack" ? a.effectiveTargetPower ?? a.targetPower ?? 0 : 0, walls = s.players[foe].board.filter((y) => !y.rested && blocker(s, { seat: foe, id: y.instanceId })).length;
      if (a && hits >= wall) out.push(`${were(0)}: sul Leader erano ${hits} contro ${wall}, con ${k.reach ? `${k.reach} di counter in mano` : "nessun counter in mano"}${walls ? ` e ${walls > 1 ? `${walls} blocker attivi` : "un blocker attivo"}` : ""}`.replace("con nessun counter", "senza counter"));
    }
    if (onLeader && life === 0 && k.outcome !== "win") out.push(`${were(0)}: se passava, la partita era finita`); if (k.outcome === "win") out.push(`${were(0)}: bastava un colpo a segno`);
    if (!stopped && k.outcome !== "void") {
      const n = needs(k.attack, bare), ask = k.counters.length ? `Servivano almeno ${n} di counter` : k.attack > bare ? `Serviva un counter da almeno ${n}` : "A parità passa l'attacco: bastava un counter da 1000", had = F.you ? "ne avevi" : `${F.name} ne aveva`, after = new Set(later.flatMap((x) => t.moves.slice(x.first, x.last + 1)).flatMap((m) => (m.who !== foe ? [] : m.action.type === "counter" ? [m.action.cardInstanceId] : m.action.type === "activate-counter-event" ? [m.action.eventInstanceId] : []))), // a lack is said only when nothing in that hand could have helped, nor does later in the turn
        event = hand.some((x) => !k.pool.some((y) => y.id === x.instanceId) && (after.has(x.instanceId) || printed.get(x.cardNumber)?.rules.hasCounterEvent));
      const stopper = t.moves.slice(p.first, p.last + 1).find((m) => m.before.phase === "block" && m.action.type === "pass"), able = stopper ? [...new Set(getLegalActions(stopper.before, stopper.who).flatMap((a) => (a.type === "block" ? [refOf(stopper.before, a.blockerInstanceId)!] : [])))] : [];
      if (n > 0) out.push(k.counters.length ? k.defense <= bare ? ask : `${ask}; ${F.you ? "ne hai" : `${F.name} ne ha`} messi ${k.defense - bare}` : k.reach >= n ? `${ask}; ${had} ${k.reach} in mano e non li ${F.you ? "hai" : "ha"} usati` : event ? ask : `${ask}; ${k.reach ? `${had} solo ${k.reach} in mano` : `${F.you ? "non ne avevi" : `${F.name} non ne aveva`} in mano`}`);
      if (able.length) out.push(`${by(c, foe, `{aveva} ${able.length > 1 ? `${able.length} blocker attivi` : "un blocker attivo"}`)} (${row(able.map((r) => (r.leader ? "il Leader" : cardName(r.card))))}) e non ${F.you ? "hai" : "ha"} bloccato`);
    } else if (stopped) {
      const n = needs(k.attack, bare), all = k.defense - bare; if (k.counters.length && n && all > 0) out.push(`Servivano ${n} di counter: ${F.you ? "ne usi" : `${F.name} ne usa`} ${all} con ${cardsOf(k.counters.filter((x) => x.power > 0).length)}`);
      else if (k.counters.length) { /* the counters were not what stopped it */ }
      else if (k.blocker) out.push(`Il blocco basta da solo: ${k.defense} contro ${k.attack}, nessun counter speso`);
      else if (k.declared < start) out.push(`L'attacco partiva già sotto: ${k.declared} contro ${start}${fired ? `, ma fa scattare ${fired.replace(/^Leader /, "il Leader ")}` : ""}`);
      else { const src = shields(p); if (src.length || k.defense > start || k.attack < k.declared) out.push(`Da ${pw(k.declared)} contro ${pw(start)} a ${clash(k)}${src.length ? ` con ${and(src)}` : " con gli effetti"}, senza counter`); }
    }
    if (!k.target.leader && k.target.id === k.aimed.id) {
      const x = p.from.players[foe].board.find((y) => y.instanceId === k.aimed.id), name = cardName(k.aimed.card), i = turn ? t.turns.indexOf(turn) : 0, prev = t.turns[i - 1], had = prev && prev.who === foe && t.plays.slice(prev.first, prev.last + 1).some((y) => y.battle?.attacker.id === k.aimed.id);
      if (x && blocker(p.from, k.aimed) && k.outcome === "ko") out.push(`${name} era un blocker${hits.some((y) => y.battle!.aimed.leader) ? `: dopo ${tell(c[me], "{attacca}")} il Leader` : ""}`); else if (x) out.push(!x.rested ? `${name} era in piedi: si può attaccare solo grazie a un effetto` : had ? `${name} era a riposo: aveva attaccato nel turno prima` : `${name} era a riposo, quindi si poteva attaccare`);
    }
    if (p.don) { const plain = needs(base, start), now = needs(k.declared, start), a = p.don > 1 ? `i ${p.don} DON!!` : "il DON!!"; if (base < start && k.declared >= start) out.push(`Senza ${a} non arrivava: ${base} contro ${start}`); else if (base >= start && now > plain && start === bare && k.attack === k.declared) out.push(`Con ${a} per fermarlo servono ${now} di counter invece di ${plain}`); }
    const left = attackers(p.to, me, true).size, now = p.to.players[foe].life.length; if (left > now) out.push(`${by(c, foe, `{è} a ${lives(now)}`)} e ${c[me].you ? "puoi" : `${c[me].name} può`} attaccare il Leader con altre ${cardsOf(left)}`.replace("altre 1 carta", "un'altra carta"));
    return out.slice(0, 3);
  }
  if (p.kind === "turn") { const n = p.to.players[me].deck.length; if (n <= 5 && !p.to.winner) out.push(`${n === 1 ? "Resta 1 carta" : n ? `Restano ${n} carte` : "Non restano carte"} nel mazzo`); const l = p.to.players[me].life.length; if (l === 0) out.push(`${by(c, me, "{è} a 0 Vite")}: il prossimo colpo al Leader che passa chiude la partita`); return out; }
  if (p.kind === "don") { const next = hits.find((x) => x.main?.id === p.main!.id); if (next) out.push(`${p.main!.leader ? "Il Leader" : cardName(p.main!.card)} attacca più avanti nel turno, a ${next.battle!.declared}`); return out; }
  if (p.kind !== "card" && p.kind !== "ability") return out;
  const gone = p.shifts.filter((x) => x.seat === foe && x.from === "board" && x.to !== "board"), walls = gone.filter((x) => { const y = p.from.players[foe].board.find((z) => z.instanceId === x.id); return y && !y.rested && blocker(p.from, x); });
  if (walls.length) out.push(`Toglie ${walls.length > 1 ? `${walls.length} blocker` : "un blocker"}${hits.length ? " prima di attaccare" : ""}: ${row(walls.map((x) => cardName(x.card)))}`.replace(/^Toglie/, tell(c[me], "{toglie}").replace(/^t/, "T")));
  const weak = new Map<string, number>(); for (const b of p.beats) for (const e of b.events) if (e.type === "power-changed" && e.amount < 0 && e.playerId === foe) weak.set(e.targetInstanceId, (weak.get(e.targetInstanceId) ?? 0) + e.amount);
  for (const [id] of weak) { const r = refOf(p.to, id), x = hits.find((h) => h.battle!.target.id === id && ["ko", "life", "win"].includes(h.battle!.outcome)); if (!r || (!r.leader && !p.to.players[foe].board.some((y) => y.instanceId === id))) continue; const n = powerOf(p.to, r), a = r.leader ? cap(`il ${leader(c, foe, null)}`) : cardName(r.card); const line = `${a} scende a ${pw(n)}${x ? `: nello stesso turno ${r.leader ? `${x.main!.leader ? "il Leader" : cardName(x.main!.card)} va a segno` : `va K.O. contro ${x.main!.leader ? "il Leader" : cardName(x.main!.card)}`}` : ""}`; if (!out.includes(line)) out.push(line); }
  if (p.kind === "card" && !p.to.winner) {
    const m = p.main!, on = p.to.players[me].board.find((x) => x.instanceId === m.id), full = p.beats.flatMap((b) => b.events).find((e) => e.type === "character-trashed" && e.playerId === me), spend = paid(p), mine = p.to.players[me].life.length, next = hits.find((x) => x.main?.id === m.id);
    if (full && full.type === "character-trashed") out.push(`Campo pieno: per fare posto va via ${cardName(full.cardNumber)}`);
    if (on && next) out.push(`Nello stesso turno ${tell(c[me], "{attacca}") === "attacchi" ? "ci attacchi" : "attacca"} ${the(c, next.battle!.aimed, me)}, a ${next.battle!.declared}`);
    if (on && !on.rested && mine <= 2 && blocker(p.to, { seat: me, id: m.id })) out.push(`${by(c, me, `{è} a ${lives(mine)}`)}: ${cardName(m.card)} è un blocker`);
    if (spend >= 5 && p.from.players[me].activeDon.length === spend) out.push(`Costa ${spend} DON!!: tutti quelli attivi`);
  }
  const n = p.to.players[me].deck.length; if (n <= 5 && p.from.players[me].deck.length > n && !p.to.winner) out.push(n === 1 ? "Resta 1 carta nel mazzo" : n ? `Restano ${n} carte nel mazzo` : "Non restano carte nel mazzo");
  return out.slice(0, 3);
}

/** The reasons that belong to one stop: of a battle at its result, of a card what it cost as it is played, the rest at the end. */
export function whyAt(p: Play, b: Beat, t: Tale, c: Cast): string[] {
  const result = p.beats.find((x) => x.kind === "result"), last = b === p.beats.at(-1); if (p.battle) return (result ? b === result : last) ? why(p, t, c) : [];
  const first = b === p.beats.find((x) => x.kind === "do"); return !first && !last ? [] : why(p, t, c).filter((x) => (/^(Costa |Campo pieno)/.test(x) ? first : last));
}
/** The one thing to know of a battle when there is room for a line only: what the defender could have answered with. */
export const note = (p: Play, c: Cast): string | null => { const k = p.battle, f = k && c[k.target.seat]; return k && f && ["life", "ko", "win"].includes(k.outcome) && !k.counters.length && k.reach >= needs(k.attack, k.bare) && k.reach ? `${f.you ? "Avevi" : `${f.name} aveva`} ${k.reach} di counter in mano` : null; };
/** Who was K.O.'d in a play, and by what. */
export function fallen(p: Play, c: Cast): string {
  const k = p.battle, of = new Map<string, string[]>(), es = p.beats.flatMap((b) => b.events);
  for (const x of p.ko) {
    const e = es.find((e) => e.type === "character-ko" && e.cardInstanceId === x.id), src = e?.type === "character-ko" ? e.sourceCardNumber : undefined, own = x.seat === p.who ? ` ${c[x.seat].you ? "tuo" : `di ${c[x.seat].name}`}` : "";
    const how = k?.outcome === "ko" && k.target.id === x.id ? (k.blocker?.id === x.id ? `, che blocca ${k.attacker.leader ? "il Leader" : cardName(k.attacker.card)}` : ` in attacco con ${k.attacker.leader ? "il Leader" : cardName(k.attacker.card)}`) : src ? ` con l'effetto di ${cardName(src)}` : " con un effetto";
    of.set(how, [...(of.get(how) ?? []), cardName(x.card) + own]);
  }
  return [...of].map(([how, ns]) => `K.O. di ${row(ns, 4)}${how}`).join("; ");
}
/** What a search took, and with which card. */
export function searched(p: Play, c: Cast): string { return cap(p.looks.filter((l) => l.pick).map((l) => tell(c[l.seat], l.took.length ? `{prende} ${row(l.took.map(cardName))} con ${cardName(l.source)}` : `non {prende} nulla con ${cardName(l.source)}`)).join("; ")); }

// ---- the turn
/** What the turn got or prevented, read from the table as it ends: cards that cannot attack next, cards left standing, a hand too short for what is coming. */
function gained(x: Turn, t: Tale, c: Cast): string {
  const me = x.who, foe = across(me), i = t.turns.indexOf(x), next = t.turns[i + 1], last = t.plays[x.last]!, s = last.to, out: string[] = [], es = t.plays.slice(x.first + 1, x.last + 1).flatMap((p) => p.beats.flatMap((b) => b.events)); if (s.winner) return "";
  const name = (id: string) => { const r = refOf(s, id)!; return r.leader ? `il ${leader(c, r.seat, null)}` : cardName(r.card); }, his = c[foe].you ? "nel tuo turno" : `nel turno di ${c[foe].name}`, there = (type: string) => [...new Set(es.flatMap((e) => (e.type === type && "expiresAtTurn" in e && "targetInstanceId" in e && e.playerId === foe && Number(e.expiresAtTurn) > x.turn ? [e.targetInstanceId as string] : [])))].filter((id) => refOf(s, id) && (id.endsWith("-leader") || s.players[foe].board.some((y) => y.instanceId === id)));
  if (next?.who === me) out.push(by(c, me, "{ha} un altro turno")); else {
    const ban = there("attack-prevented"), stuck = there("refresh-prevented").filter((id) => !ban.includes(id) && (s.players[foe].board.find((y) => y.instanceId === id)?.rested ?? (id === `${foe}-leader` && s.players[foe].leaderRested)));
    if (ban.length) out.push(`${row(ban.map(name), 4)} non ${ban.length > 1 ? "possono" : "può"} attaccare ${his}`); if (stuck.length) out.push(`${row(stuck.map(name), 4)} non si ${stuck.length > 1 ? "riattivano" : "riattiva"} ${his}`);
  }
  const held = s.players[me].board.filter((y) => !y.rested && (y.cannotAttackUntilTurn ?? -1) >= s.turn && (y.playedTurn ?? 0) < s.turn).map((y) => cardName(y.cardNumber)); if (held.length && s.turn > 2) out.push(by(c, me, `{chiude} senza attaccare con ${row(held, 4)}: un effetto lo impediva`));
  const up = standing(s, me); if (up.length) out.push(`${up.length > 1 ? "restano" : "resta"} in piedi ${row(up.map(name), 4)}: ${up.length > 1 ? "potevano" : "poteva"} attaccare`);
  const reply = next && next.who === foe ? t.plays.slice(next.first, next.last + 1) : [], b = reply.find((p) => p.battle && p.battle.aimed.seat === me), from = b ? attackers(reply[0]!.to, foe).size : 0; // the counters are those of the first answer: the hand must be the same
  if (b && s.players[me].life.length <= 2 && b.battle!.holding < from && s.players[me].hand.length === b.from.players[me].hand.length && s.players[me].hand.every((y, j) => y.instanceId === b.from.players[me].hand[j]!.instanceId)) out.push(by(c, me, `{resta} ${b.battle!.holding ? `con ${b.battle!.holding} counter in mano` : "senza counter in mano"} contro ${from > 1 ? `${from} attaccanti` : "1 attaccante"}`));
  const [a, z] = out, mine = c[me].you ? "" : `${c[me].name} `; return !z ? cap(a ?? "") : cap(`${a}; ${mine && a!.startsWith(mine) && z.startsWith(mine) ? z.slice(mine.length) : c[me].you ? z.charAt(0).toLowerCase() + z.slice(1) : z}`);
}
/** A turn in short: a title, two to five lines, and what the turn was about. */
export function turnStory(x: Turn, t: Tale, c: Cast): { title: string; lines: string[] } {
  const me = x.who, foe = across(me), w = c[me], open = t.plays[x.first]!, ps = t.plays.slice(x.first + 1, x.last + 1), last = t.plays[x.last]!, fights = ps.filter((p) => p.battle), ks = fights.map((p) => p.battle!), won = last.to.winner, lines: string[] = [];
  const rs = ps.flatMap((p) => p.beats.flatMap((b) => raws(p, b))), ko = rs.filter((r) => r.key === "ko" && r.seat === foe).flatMap((r) => r.things.map((y) => cardName(y.card))), moved = (q: Seat, d: "from" | "to") => ps.reduce((a, p) => a + p.beats.reduce((n, b) => n + b.shifts.filter((y) => y.seat === q && y[d] === "life" && y[d === "from" ? "to" : "from"] !== "life").length, 0), 0), lost = moved(foe, "from"), took = x.life[foe][0] - x.life[foe][1], hit = ks.filter((k) => ["life", "ko", "win", "saved"].includes(k.outcome)), stopped = ks.filter((k) => k.outcome === "stopped");
  const inField = ps.flatMap((p) => p.beats.flatMap((b) => b.events)).flatMap((e) => ((e.type === "card-played" || e.type === "stage-played") && e.playerId === me ? [cardName(e.cardNumber)] : [])), events = ps.filter((p) => p.kind === "ability" && isEvent(p)).map((p) => cardName(p.main!.card));
  const gains = [took > 0 ? lives(took) : "", ko.length ? `${ko.length} K.O.` : ""].filter(Boolean).join(" e "), n = ks.length;
  const plainTitle = won === me ? (n ? `${attacks(n)} e vittoria` : "Vittoria") : won ? "Fine della partita" : n ? `${attacks(n)}, ${gains || (lost ? `${lives(lost)} ${lost > 1 ? "tolte" : "tolta"} ma ${lost > 1 ? "recuperate" : "recuperata"}` : stopped.length === n ? (n > 1 ? "tutti fermati" : "fermato") : "nessun danno")}` : ko.length ? `${ko.length} K.O. senza attaccare` : inField.length ? tell(w, "{prepara} il campo") : ps.length && ps.every((p) => p.kind === "don") ? tell(w, `{dà} ${ps.reduce((a, p) => a + p.don, 0)} DON!! e {passa}`) : events.length || ps.length ? "Solo effetti, nessun attacco" : tell(w, "{passa} il turno");
  const did = [inField.length ? `{mette} in campo ${row(inField, 5)}` : "", events.length ? `{gioca} ${row(events, 4)}` : ""].filter(Boolean); if (did.length) lines.push(cap(tell(w, did.join("; ")))); else if (!n && !ps.length) lines.push(cap(tell(w, "non {gioca} e non {attacca}"))); else if (!n) lines.push(cap(tell(w, "non {mette} nulla in campo")));
  const bySide = ps.flatMap((p) => { const k = p.battle ? 0 : p.beats.reduce((a, b) => a + b.shifts.filter((y) => y.seat === foe && y.from === "life" && y.to !== "life").length, 0); return k && p.main ? [`${lives(k)} ${k > 1 ? "tolte" : "tolta"} ${p.main.leader ? "dall'effetto del Leader" : `da ${cardName(p.main.card)}`}`] : []; });
  if (n) {
    const L = ks.filter((k) => k.aimed.leader).length, who = (k: Battle) => `${k.attacker.leader ? "il Leader" : cardName(k.attacker.card)} (${k.attack})`, where = L === n ? " sul Leader" : L ? `, ${L} sul Leader` : n > 1 ? " sui Personaggi" : ` su ${cardName(ks[0]!.aimed.card)}`;
    const res = [hit.length ? hit.length > 4 ? `ne passano ${hit.length}` : `${hit.length > 1 ? "passano" : "passa"} ${and(hit.map(who))}` : "", stopped.length ? (hit.length ? `${stopped.length} ${stopped.length > 1 ? "fermati" : "fermato"}` : n > 1 ? "tutti fermati" : `fermato ${who(ks[0]!)}`) : ""].filter(Boolean).join(", ");
    lines.push(`${n === 1 ? "1 attacco" : `${n} attacchi`}${where}${res ? `: ${res}` : ""}${ko.length ? `; K.O. di ${row(ko, 4)}` : ""}${bySide.length ? `; ${bySide.join(", ")}` : ""}`);
    const cs = ks.flatMap((k) => k.counters), plain = cs.filter((y) => !y.event), evs = cs.filter((y) => y.event).map((y) => cardName(y.card)), walls = ks.flatMap((k) => (k.blocker ? [k.blocker.leader ? "il Leader" : cardName(k.blocker.card)] : [])), parts = [plain.length ? `{usa} ${plain.length} counter per ${plain.reduce((a, y) => a + y.power, 0)}` : "", evs.length ? `{gioca} ${row(evs, 3)}` : "", walls.length ? `{blocca} con ${row(walls, 3)}` : ""].filter(Boolean), held = last.to.players[foe].hand.length, helped = [...new Set(fights.flatMap(shields))]; if (helped.length) parts.push(`{usa} l'effetto di ${row(helped, 3)}`);
    if (won === me) lines.push(parts.length ? by(c, foe, `${and(parts)}, ma non basta`) : by(c, foe, "non {risponde}")); else lines.push(by(c, foe, parts.length ? `${and(parts)}, {resta} con ${held ? cardsOf(held) : "zero carte"} in mano` : hit.length && ks.some((k) => k.reach) ? `non {usa} counter: ne {aveva} ${ks.find((k) => k.reach)!.reach} in mano` : "non {risponde}"));
  } else if (ko.length || bySide.length) lines.push(cap([ko.length ? `K.O. di ${row(ko, 4)}` : "", ...bySide].filter(Boolean).join("; ")));
  const got = gained(x, t, c); if (got) lines.push(got);
  const don = open.to.players[me].activeDon.length, left = last.to.players[me].activeDon.length, L = (q: Seat) => { const [a, b] = x.life[q], nm = c[q].you ? "tu" : c[q].name; const off = moved(q, "from"), on = moved(q, "to"); return a === b ? `${nm} ${a}${off && off === on ? ` (${off} ${off > 1 ? "perse" : "persa"} e ${on} ${on > 1 ? "aggiunte" : "aggiunta"})` : ""}` : `${nm} da ${a} a ${b}`; };
  const used = `${don} DON!!${won ? "" : left ? `, ${left === don ? (don > 1 ? "nessuno usato" : "non usato") : left > 1 ? `${left} non usati` : "1 non usato"}` : don > 1 ? ", tutti usati" : ", usato"}`, now = x.life[foe][1];
  lines.push(won ? `${used}; ${ending(last.to, c)}` : `${used}; Vite: ${L(foe)}, ${L(me)}${x.life[foe][0] > now && now === 0 ? `. Al prossimo colpo a segno ${c[foe].you ? "perdi" : `${c[foe].name} perde`}` : ""}`);
  return { title: x.extra ? `Turno extra: ${plainTitle.charAt(0).toLowerCase()}${plainTitle.slice(1)}` : cap(plainTitle), lines: lines.slice(0, 5) };
}

// ---- the moments
const brief = (n: string, max = 26) => { if (n.length <= max) return n; const cut = n.slice(0, max - 1), at = cut.lastIndexOf(" "); return `${(at > 8 ? cut.slice(0, at) : cut).replace(/[\s,.&]+$/, "")}…`; };
/** The last turning point, one for a match, by two plain rules; none if neither holds. (1) The last turn is an extra one, and wins: the play that gave it. (2) The match ends by damage: the play that left the loser at 0 Life for good, if the winner was never at 0 from there on. */
function turning(t: Tale): { play: Play; extra: boolean } | null {
  const w = t.winner, x = t.turns.at(-1); if (!w || !x) return null; const l = across(w);
  if (x.extra && x.who === w) { const p = t.plays.findLast((p) => p.n < x.first && p.beats.some((b) => b.events.some((e) => e.type === "extra-turn-granted" && e.playerId === w))); if (p) return { play: p, extra: true }; }
  if (t.end.resultReason !== "life") return null; const p = t.plays.findLast((p) => p.from.players[l].life.length > 0 && p.to.players[l].life.length === 0); return p && !p.to.winner && t.plays.slice(p.n).every((q) => q.to.players[w].life.length > 0) ? { play: p, extra: false } : null;
}
/** How it ended: "vince Randa con Nami (9000)". */
const finish = (p: Play, c: Cast) => { const w = p.to.winner!, how = p.to.resultReason, wins = c[w].you ? "vinci" : `vince ${c[w].name}`, k = p.battle; return how === "deck-exhaustion" ? `mazzo finito, ${wins}` : how === "time" ? `tempo scaduto, ${wins}` : k?.outcome === "win" ? `${wins} con ${k.attacker.leader ? "il Leader" : brief(cardName(k.attacker.card), 20)} (${k.attack})` : p.main && p.who === w ? `${wins} con ${p.main.leader ? "il Leader" : brief(cardName(p.main.card), 20)}` : wins; };
/** Where a reader would want to jump. */
export function moments(t: Tale, c: Cast): Moment[] {
  const all: (Moment & { w: number; lost?: Seat })[] = [], saved = new Map<number, number>(), add = (p: Play, kind: Moment["kind"], label: string, w: number, lost?: Seat) => { const o = all.find((x) => x.play === p.n); if (!o) all.push({ play: p.n, kind, label, w, ...(lost ? { lost } : {}) }); else if (w > o.w) Object.assign(o, { kind, label, w, lost }); };
  const of = (s: Seat, x: string) => cap(`${c[s].you ? "" : `${c[s].name} `}${tell(c[s], x)}`), first = new Set<Seat>();
  for (const p of t.plays) {
    if (p.kind === "start" || p.kind === "mulligan") continue; if (p.to.winner) { add(p, "end", `Fine: ${finish(p, c)}`, 100); continue; }
    for (const s of ["p1", "p2"] as const) { const a = p.from.players[s].life.length, b = p.to.players[s].life.length; if (b >= a) { if (b > a) add(p, "life", of(s, `{aggiunge} ${lives(b - a)}`), 34 + (a === 0 ? 20 : 0)); continue; } const lost = p.battle?.outcome === "life" && p.battle.target.seat === s; if (!first.has(s) && lost) { first.add(s); add(p, "life", c[s].you ? "Perdi la prima Vita" : `Prima Vita persa da ${c[s].name}`, 80, s); } else if (b === 0) add(p, "life", of(s, "{resta} a 0 Vite"), 90, s); else if (lost && a - b > 1) add(p, "life", of(s, `{perde} ${lives(a - b)}`), 60, s); else if (lost) add(p, "life", `${of(s, "{resta}")} a ${lives(b)}`, 20 + 10 / b, s); }
    for (const l of p.battle?.lives ?? []) if (l.trigger) add(p, "trigger", `Trigger: ${brief(cardName(l.card))}`, 55);
    const dead = p.beats.flatMap((b) => raws(p, b)).filter((r) => r.key === "ko").flatMap((r) => r.things); if (dead.length) { const top = dead.sort((a, b) => cost(b.card) - cost(a.card))[0]!; add(p, "ko", dead.length > 1 ? `${dead.length} K.O.: ${brief(cardName(top.card), 20)}${dead.length > 2 ? " e altri" : " e un altro"}` : `K.O. di ${brief(cardName(top.card))}`, 16 + cost(top.card) * 5 + dead.length * 6); }
    if (p.kind === "card" && cost(p.main!.card) >= 5) add(p, "big", of(p.who, `{gioca} ${brief(cardName(p.main!.card))} (${cost(p.main!.card)})`), cost(p.main!.card) * 6);
    const got = p.looks.flatMap((l) => l.took); if (got.length && p.kind !== "attack") add(p, "search", of(p.who, `{cerca} ${brief(cardName(got[0]!))}`), 8 + got.length);
    const k = p.battle; if (k && k.outcome === "stopped" && k.target.leader && p.from.players[k.target.seat].life.length === 0) { const i = all.findIndex((x) => x.play === saved.get(p.turn) && x.w === 62); if (i >= 0) all.splice(i, 1); saved.set(p.turn, p.n); add(p, "turn", c[k.target.seat].you ? "Ti salvi a 0 Vite" : `${c[k.target.seat].name} si salva a 0 Vite`, 62); }
  }
  const key = turning(t); if (key) { const l = across(t.winner!); add(key.play, "decisive", key.extra ? `Svolta: ${c[t.winner!].you ? "hai" : `${c[t.winner!].name} ha`} un turno extra` : `Svolta: ${tell(c[l], c[l].you ? "resti" : `${c[l].name} resta`)} a 0 Vite`, 99, key.extra ? undefined : l); }
  for (const x of t.turns) if (x.extra) add(t.plays[x.first]!, "extra", c[x.who].you ? "Il tuo turno extra" : `Turno extra di ${c[x.who].name}`, 88);
  for (const x of t.turns) { const p = t.plays[x.first]!, f = across(x.who), d = x.life[f][0] - x.life[f][1]; if (d < 2) continue; // the same Life cards are told once: by the attack that stands out, or else by the turn
    const told = all.filter((m) => m.lost === f && m.play >= x.first && m.play <= x.last); if (told.some((m) => m.w >= 60)) continue; for (const m of told) all.splice(all.indexOf(m), 1); add(p, "turn", `Turno ${x.turn}: ${c[f].you ? "perdi" : `${c[f].name} perde`} ${lives(d)}`, 40 + d * 6); }
  for (const x of t.turns) { const p = t.plays[x.first]!; add(p, "turn", `Turno ${x.turn} ${c[x.who].you ? "tuo" : `di ${c[x.who].name}`}`, x.turn / 100); } // only when little else happened
  for (const m of [...all].sort((a, b) => a.play - b.play)) { // the same label twice in a turn is one moment; in a later turn it says so
    const same = all.filter((x) => x.label === m.label).sort((a, b) => a.play - b.play); if (same.length < 2 || m !== same[0]) continue; const by = new Map<number, typeof same>(); for (const x of same) { const n = t.plays[x.play]!.turn; by.set(n, [...(by.get(n) ?? []), x]); }
    let again = 0; for (const xs of by.values()) { again++; for (const x of xs.slice(1)) all.splice(all.indexOf(x), 1); xs[0]!.label += `${xs.length > 1 ? `, ${xs.length} volte` : ""}${again > 2 ? `, per la ${again}ª volta` : again > 1 ? ", di nuovo" : ""}`; }
  }
  const max = Math.min(15, Math.max(8, all.filter((m) => m.w >= 30).length)); return all.sort((a, b) => b.w - a.w || a.play - b.play).slice(0, max).sort((a, b) => a.play - b.play).map(({ play, kind, label }) => ({ play, kind, label }));
}
