// What each search showed, and what a bot's move looks like from across the table.
import { applyOfferedAction, findOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { cardName, say } from "./say.js";

/** A search: the cards looked at, those the card allowed to take, those taken. Card numbers, in the deck's order. */
export type Look = { source: string; cards: string[]; can: string[]; took: string[] };
const run = (s: GameState, id: string) => { const a = findOfferedAction(getLegalActions(s, s.activePlayer), id)!, r = applyOfferedAction(s, toGameAction(a, s.revision), a); return { a, events: r.events as readonly any[] }; };
const fromDeck = (a: LegalAction) => (a.type === "resolve-effect" && a.option.kind === "card" && a.option.zone === "deck" ? a.option.card : null);
/** The search started by move `i` of a match, if there was one. */
export function lookAt(states: readonly GameState[], actions: readonly string[], i: number): Look | null {
  const s = states[i]!, who = s.activePlayer, { events } = run(s, actions[i]!), shown = events.filter((e) => e.type === "card-revealed" && e.visibleTo && e.sourceCardNumber); if (!shown.length) return null;
  const source: string = shown.at(-1).sourceCardNumber, seat: PlayerId = shown.at(-1).visibleTo, cards = shown.filter((e) => e.sourceCardNumber === source).map((e) => e.cardNumber as string), can = new Map<string, string>(), took: string[] = [];
  for (let j = i + 1; j < actions.length; j++) { // the choices that follow, while they are still about this look
    const t = states[j]!; if (t.activePlayer !== seat || !t.pendingEffect) break; const legal = getLegalActions(t, seat), of = legal.filter((a) => a.type === "resolve-effect" && a.sourceCardNumber === source); if (!of.length) break;
    for (const a of of) { const c = fromDeck(a); if (c) can.set(c.instanceId, c.cardNumber); } const c = fromDeck(findOfferedAction(legal, actions[j]!)!); if (c) took.push(c.cardNumber); else if (can.size) break;
  }
  return who === seat || took.length || can.size ? { source, cards, can: [...can.values()], took } : null;
}
const VERB: Record<string, string> = { tenere: "tiene", prendere: "prende", chiudere: "chiude", dare: "dà", restituire: "restituisce", mettere: "mette", scegliere: "sceglie" };
export const tells = (x: string) => x.replace(/^(non )?(\w+)/, (_, no = "", v: string) => no + (VERB[v] ?? v.replace(/re$/, "")));
/** A move of the bot as the person across may be told it: only what the table shows. `card` is the picture to show, `size` how long it deserves. */
export function publicly(s: GameState, id: string): { text: string; card: string | null; small: boolean; also?: string[] } | null {
  const { a, events } = run(s, id), at = (n: string, small = false) => ({ text: tells(say(s, a, "across")), card: n, small }), me = s.players[s.activePlayer], held = (x: string) => [...me.board, ...(me.stage ? [me.stage] : []), ...me.hand].find((c) => c.instanceId === x)?.cardNumber ?? (x.endsWith("-leader") ? me.leaderCardNumber : null);
  switch (a.type) {
    case "mulligan-decision": case "pass": return s.phase === "main" && a.type === "pass" ? null : { text: tells(say(s, a, "across")), card: null, small: true };
    case "play-card": case "counter": return at(held(a.cardInstanceId)!);
    case "attack": return at(held(a.attackerInstanceId)!);
    case "block": return at(held(a.blockerInstanceId)!);
    case "attach-don": return at(held(a.targetInstanceId)!, true);
    case "activate-main": case "activate-counter-event": case "resolve-trigger": return at(a.sourceCardNumber);
    case "resolve-effect": {
      const put = events.find((e) => e.type === "card-played" && e.playerId === s.activePlayer), [open, ...rest] = events.filter((e) => e.type === "card-revealed" && !e.visibleTo).map((e) => e.cardNumber as string), by = `effetto di ${cardName(a.sourceCardNumber)}: `;
      if (put) return { text: `${by}mette in campo ${cardName(put.cardNumber)}`, card: put.cardNumber, small: false }; if (open) return { text: `${by}mostra ${[open, ...rest].map(cardName).join(" e ")} e ${rest.length ? "le" : "la"} prende`, card: open, small: false, also: rest };
      const o = a.option; if (o.kind === "card" && ["board", "leader", "stage"].includes(o.zone)) return { text: by + tells(say(s, a, "across").slice(by.length)), card: o.card.cardNumber, small: false };
      return null; // hidden cards, or nothing worth a stop
    }
  }
  return null;
}
