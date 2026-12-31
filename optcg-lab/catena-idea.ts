// catena-idea.ts: the combo of Luffy & Ace (ST30-001) as something to try in training, never as a rule: the red Luffy (OP12-015, 4 DON!!) reveals two Events and brings Sanji (ST31-001), who brings the green Luffy (ST21-014) or the one of cost 4 (ST30-012).
// The player who asked for it, 31 December: keep a hand for the combo and the searchers, play searchers on the first turns and take what is missing, the combo at 4 or 5 DON!! and then again whenever it comes; without it at 4 DON!!, never the red Luffy but the green one of 6000 (ST30-012) and pass, or else go on searching, and at 6 DON!! two searchers and the combo; searchers go on every turn after the first combo too, because the next one needs its pieces; after it leave DON!! active for the Events that defend, and attack the Leader.
// In a share of its self-play games (selfplay.ts, `combo`) the learner leans towards what makes the combo come: which opening hand to keep, what to search, which Events not to spend, when to wait. Whether that was right is told only by how the game ends. Reads only what the player sees.
import type { GameState } from "@one-piece-sim/engine-core"; import type { LegalAction } from "@one-piece-sim/protocol"; import { cardRegistry } from "@one-piece-sim/cards"; import type { Rng } from "./imagine.js";
export const RED = "OP12-015", SANJI = "ST31-001", BIG = ["ST21-014", "ST30-012"], SEARCH = ["OP01-016", "EB02-017", "EB04-002", "ST31-005", "OP18-038"], isEvent = (c?: string): boolean => (cardRegistry.get(c ?? "") as any)?.category === "event";
/** How much the idea likes a move, in natural-log units. */
export function like(s: GameState, a: LegalAction): number {
  const x = a as any, me = s.activePlayer, p = s.players[me], hand = p.hand.map((h) => h.cardNumber), red = hand.includes(RED), sanji = hand.includes(SANJI), events = hand.filter(isEvent).length, of = (id: string) => p.hand.find((h) => h.instanceId === id)?.cardNumber;
  if (a.type === "mulligan-decision") { const good = red || hand.some((c) => SEARCH.includes(c)); return ((a as any).decision === "keep") === good ? 1.5 : -1.5; }
  /** What this move does to a card that the combo needs: spending the last copy or one of the last two Events is disliked. */
  const spend = (c?: string): number => (c === RED || c === SANJI ? (hand.filter((h) => h === c).length > 1 ? -0.5 : -2) : isEvent(c) && events <= 2 && (red || sanji) ? -2 : 0);
  const lacking = !red || !sanji || events < 2, finder = hand.some((c) => SEARCH.includes(c)), shield = p.hand.some((h) => (cardRegistry.get(h.cardNumber) as any)?.rules?.hasCounterEvent);
  if (a.type === "attach-don") return (lacking && finder && p.activeDon.length <= 2 ? -0.7 : 0) + (shield && !lacking && p.activeDon.length <= 2 ? -0.7 : 0);
  if (a.type === "attack") return x.targetInstanceId.endsWith("-leader") && p.board.some((c) => BIG.includes(c.cardNumber)) ? 0.4 : 0;
  if (a.type === "counter") return spend(of(x.cardInstanceId)); if (a.type === "activate-counter-event") return spend(x.sourceCardNumber); if (a.type === "activate-main") { const c = of(x.sourceInstanceId); return !c ? 0 : c === "OP18-038" && (!red || !sanji) ? 2 : spend(c); }
  if (a.type === "play-card") { const c = of(a.cardInstanceId); return c === RED ? (sanji && events >= 2 ? 3 : -2.5) : c === SANJI ? (red ? -2.5 : -0.5) : c === "ST30-012" ? (lacking && p.activeDon.length >= 4 && p.activeDon.length <= 5 ? 2 : 0) : SEARCH.includes(c!) && lacking ? 2 : 0; }
  if (a.type !== "resolve-effect" || x.option?.kind !== "card" || x.option.owner !== "self") return 0; const c = x.optionCardNumber as string;
  if (x.option.zone === "deck" || x.option.zone === "revealed") { if (x.destination?.zone === "deck") return 0; return c === RED ? (red ? 0.5 : 3) : c === SANJI ? (sanji ? 0.5 : 3) : isEvent(c) && events < 2 ? 2 : BIG.includes(c) && !hand.some((h) => BIG.includes(h)) ? 2 : lacking && SEARCH.includes(c) ? 1 : 0; }
  return x.option.zone === "hand" ? (x.destination?.zone === "trash" ? spend(c) : c === SANJI ? 3 : BIG.includes(c) ? 2 : 0) : 0;
}
/** The idea for one game: how strongly, and until which turn. */
export const CATENA = (r: Rng) => { const k = 0.3 + 0.9 * r.unit(), until = 6 + r.int(12); return { idea: true as const, until, like: (s: GameState, a: LegalAction) => k * like(s, a) }; };
/** Did this move bring Sanji into play through an effect? That is one combo. */
export const chained = (was: GameState, a: LegalAction, s: GameState): boolean => { if (a.type === "play-card") return false; const me = was.turnPlayerId, had = new Set(was.players[me].board.map((x) => x.instanceId)); return s.players[me].board.some((x) => x.cardNumber === SANJI && !had.has(x.instanceId)); };
