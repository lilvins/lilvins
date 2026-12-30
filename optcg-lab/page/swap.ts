// A match where the person had another card in hand. The position is never edited: the match is played again from the start with two cards of the
// person's deck in each other's place, so everything after it (bot, replay, analysis) works as for any match. The order of the deck goes in config.recordedShuffles.
import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { resolveMatchDecks } from "@one-piece-sim/decks";
import type { PlayerId } from "@one-piece-sim/protocol";
import type { MatchConfig } from "../../../packages/web/src/controller.js";
import { pendingEffectChain } from "../../../packages/engine-core/src/model.js";
import { rerun } from "./tale.js";

type Match = { config: MatchConfig; actions: readonly string[] };
const setup = (c: MatchConfig) => ({ ...resolveMatchDecks(c), seed: c.seed, startingPlayer: c.startingPlayer, ...(c.seedMode ? { seedMode: c.seedMode } : {}), ...(c.timeLimit ? { timeLimit: c.timeLimit } : {}) }) as any;
const SEATS: PlayerId[] = ["p1", "p2"];
type Card = { instanceId: string; cardNumber: string };
/** Every card of a position in a fixed order, also those out of every zone because an effect is showing them. */
function cards(s: GameState): Card[] {
  const out: Card[] = [], walk = (x: unknown) => { if (!x || typeof x !== "object") return; const c = x as Card; if (typeof c.instanceId === "string" && typeof c.cardNumber === "string") out.push(c); for (const v of Object.values(x)) walk(v); };
  walk(s.players); walk(s.pendingEffect); walk(s.pendingTrigger); return out;
}
/** What happened as `seat` was told it: a card taken from the Life cards or looked at by the other player stays unnamed, as in the engine's own view. */
const told = (s: GameState, seat: PlayerId) => (s.events as any[]).filter((e) => e.type !== "card-revealed" || e.visibleTo === undefined || e.visibleTo === seat).map((e) => (e.type === "card-moved" && e.identityVisibleTo !== undefined && e.identityVisibleTo !== seat ? { ...e, cardInstanceId: null, cardNumber: null } : e));
/** The match as `seat` sees it, but for the hands. */
const open = (s: GameState, seat: PlayerId, name: (id: string) => string) => JSON.stringify([s.turn, s.phase, s.activePlayer, s.turnPlayerId, s.winner, told(s, seat), SEATS.map((p) => { const q = s.players[p]; return [q.deck.length, q.hand.length, q.life.length, q.board, q.stage, q.trash, q.donDeck.length, q.activeDon.length, q.restedDon.length, q.leaderAttachedDon.length, q.leaderRested]; })]).replace(/p[12]-card-\d+/g, name);
/** The cards an effect or a Trigger is showing to whoever is choosing. */
const shown = (s: GameState) => JSON.stringify(pendingEffectChain(s.pendingEffect).map((e) => (e as { revealed?: unknown }).revealed ?? null)) + JSON.stringify(s.pendingTrigger);

/** How many copies of each card of the list the person has not seen yet: in the deck or among the Life cards, without saying which. */
export function unseen(m: Match, me: PlayerId): Map<string, number> {
  const s = rerun(setup(m.config), m.actions).at(-1)?.after ?? (createGame({ gameId: "g", ...setup(m.config) }) as GameState), q = s.players[me], out = new Map(Object.keys(m.config[`${me}CustomDeck`]!.cards).map((n) => [n, 0]));
  for (const c of [...q.deck, ...q.life]) out.set(c.cardNumber, (out.get(c.cardNumber) ?? 0) + 1); return out;
}
/** The same match with a copy of `to` in hand in place of the card `from` (an instance id). Throws when no copy will do: one of the two has already been seen, or changed what happened. */
export function swapCard(m: Match, me: PlayerId, from: string, to: string): { config: MatchConfig; actions: string[] } {
  // With no order given, the engine shuffles as it always did and writes down who ended up where.
  const kept = m.config.recordedShuffles ?? { p1: [], p2: [] }, first = createGame({ gameId: "g", ...setup({ ...m.config, recordedShuffles: kept }) }) as GameState, was = [first, ...rerun(setup({ ...m.config, recordedShuffles: kept }), m.actions).map((x) => x.after)];
  const end = was.at(-1)!, mine = end.players[me], dealt = end.recordedShuffles!.dealt[me], name = new Map(cards(first).map((c) => [c.instanceId, c.cardNumber])), old = name.get(from);
  if (!old || !mine.hand.some((c) => c.instanceId === from)) throw new Error("questa carta non è nella tua mano"); if (old === to) throw new Error("è la stessa carta");
  const copies = [...[...mine.deck].reverse(), ...mine.life].filter((c) => c.cardNumber === to).map((c) => c.instanceId); if (!copies.length) throw new Error("non ne restano copie nel mazzo");
  // Better a copy the person has not seen either; if there is none, one they looked at will do. What the opponent was shown can never change.
  for (const strict of [true, false]) for (const other of copies) {
    const at = dealt.findLastIndex((x) => x.includes(from) && x.includes(other)); if (at < 0) continue;
    const orders = dealt.map((ids, i) => ids.map((id) => (i >= at && id === from ? to : i >= at && id === other ? old : name.get(id)!))), config: MatchConfig = { ...m.config, recordedShuffles: { ...kept, [me]: orders } }, actions = again(was, m.actions, config, me, [from, other], strict);
    if (actions) return { config, actions };
  }
  throw new Error("il bot ha già visto una delle due carte, oppure averla avuta prima avrebbe cambiato la partita");
}
/** The same moves on the new order. Cards are matched by where they lie, since a new order gives them new ids; undefined as soon as anything else differs. */
function again(was: GameState[], actions: readonly string[], config: MatchConfig, me: PlayerId, two: string[], strict: boolean): string[] | undefined {
  const out: string[] = [], other = me === "p1" ? "p2" : "p1", seats = strict ? SEATS : [other as PlayerId]; let s = createGame({ gameId: "g", ...setup(config) }) as GameState;
  for (let i = 0; ; i++) {
    const a = was[i]!, to = new Map<string, string>(), pair = new Set(two);
    const x = cards(a), y = cards(s); if (x.length !== y.length) return; for (const [j, c] of x.entries()) { const d = y[j]!; if (c.cardNumber !== d.cardNumber && !pair.has(c.instanceId)) return; to.set(c.instanceId, d.instanceId); }
    const here = (id: string) => to.get(id) ?? id; if (seats.some((p) => open(a, p, here) !== open(s, p, (id) => id)) || (strict && shown(a).replace(/p[12]-card-\d+/g, here) !== shown(s))) return;
    if (i === actions.length) return out;
    const id = actions[i]!.replace(/p[12]-card-\d+/g, here), action = findOfferedAction(getLegalActions(s, s.activePlayer), id); if (!action) return;
    out.push(id); s = applyOfferedAction(s, toGameAction(action, s.revision), action).state as GameState;
  }
}
