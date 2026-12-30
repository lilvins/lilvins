// Moves and advice in Italian. Card names stay as they are printed.
import { cardRegistry } from "@one-piece-sim/cards";
import type { GameState } from "@one-piece-sim/engine-core";
const leaderInstanceId = (p: PlayerId) => `${p}-leader`;
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import type { Seen } from "../search.js";

export const cardName = (n: string) => cardRegistry.get(n)?.name ?? n;
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
/** Who is being told: the player who moves ("self"), or the person sitting opposite ("across"). */
export type Told = "self" | "across";
function named(s: GameState, id: string, me: PlayerId, told: Told): string {
  for (const p of [me, other(me)]) {
    const x = s.players[p], of = p === me ? "" : told === "self" ? " avversario" : " (tua)";
    if (id === leaderInstanceId(p)) return told === "across" ? (p === me ? "il suo Leader" : "il tuo Leader") : p === me ? "il tuo Leader" : "il Leader avversario";
    const c = [...x.board, ...(x.stage ? [x.stage] : []), ...x.hand, ...x.trash].find((c) => c.instanceId === id); if (c) return `${cardName(c.cardNumber)}${of}`;
  }
  return "una carta";
}
const DON: Record<string, string> = { active: "un DON!! attivo", rested: "un DON!! riposato" };
function option(s: GameState, a: Extract<LegalAction, { type: "resolve-effect" }>, n: (id: string) => string): string {
  const o = a.option;
  switch (o.kind) {
    case "skip": return "non usarlo";
    case "confirm": return o.choice === "done" ? "fermarsi qui" : "usarlo";
    case "card": return `scegliere ${o.zone === "board" || o.zone === "leader" || o.zone === "stage" ? n(o.card.instanceId) : cardName(o.card.cardNumber)}`;
    case "position": return o.position === "top" ? "la carta in cima" : "la carta in fondo";
    case "don-return": return `restituire ${DON[o.pool] ?? `un DON!! dato a ${o.card ? cardName(o.card.cardNumber) : "una carta"}`}`;
    case "don-return-count": return `restituire ${o.count} DON!!`;
    case "order": return `mettere ${o.cards.map((c) => cardName(c.cardNumber)).join(", ")} ${/ top of /.test(a.summary ?? "") ? "in cima" : "in fondo"}, in quest'ordine`;
    case "face-down": return `scegliere la carta coperta ${o.position}`;
    case "mode": { const [name, id] = o.mode.split(":") as [string, string?]; if (name === "return-don") return `restituire ${DON[id!] ?? `un DON!! dato a ${n(id!)}`}`; const k = /^don-(\d+)$/.exec(name); if (k) return `${k[1]} DON!!`; }
  }
  return a.summary ?? "";
}
/** What a move is, said from the side of the player who makes it. */
export function say(s: GameState, a: LegalAction, told: Told = "self"): string {
  const me = s.activePlayer, n = (id: string) => named(s, id, me, told);
  switch (a.type) {
    case "mulligan-decision": return a.decision === "keep" ? "tenere la mano" : "cambiare la mano";
    case "play-card": return `giocare ${n(a.cardInstanceId)}`;
    case "attach-don": return `dare 1 DON!! a ${n(a.targetInstanceId).replace(/^il /, "al ").replace(/^a al/, "al")}`.replace("a al ", "al ");
    case "attack": return `attaccare ${n(a.targetInstanceId)} con ${n(a.attackerInstanceId)}${a.attackPower ? ` (${a.attackPower})` : ""}`;
    case "block": return `bloccare con ${n(a.blockerInstanceId)}`;
    case "counter": return `usare ${n(a.cardInstanceId)} come counter${a.counterPower ? ` (+${a.counterPower})` : ""}`;
    case "activate-counter-event": return `giocare il counter ${cardName(a.sourceCardNumber)}`;
    case "activate-main": return `attivare ${cardName(a.sourceCardNumber)}${a.targetInstanceId ? ` su ${n(a.targetInstanceId)}` : ""}`;
    case "resolve-trigger": return /skip/.test(a.optionId) ? `prendere ${cardName(a.sourceCardNumber)} in mano` : `attivare il Trigger di ${cardName(a.sourceCardNumber)}`;
    case "resolve-effect": return `effetto di ${cardName(a.sourceCardNumber)}: ${option(s, a, n)}`;
    case "pass": return s.phase === "block" ? "non bloccare" : s.phase === "counter" ? "non usare (altri) counter" : "chiudere il turno";
  }
}
const few = (x: number) => x.toFixed(1).replace(".", ",").replace(",0", "");
/** Why the best move was better: first what kind of slip it was, then what differs at the end of the turn, on average over the positions imagined. */
export function why(s: GameState, played: LegalAction, best: LegalAction, a: Seen, b: Seen): string {
  const p = played.type, q = best.type, out: string[] = [];
  if (p === "pass" && s.phase === "main") out.push(q === "attack" ? "Hai chiuso il turno con un attacco ancora utile." : "Hai chiuso il turno con qualcosa di utile ancora da fare.");
  else if ((p === "counter" || p === "activate-counter-event") && q === "pass") out.push("Qui conveniva prendere il colpo e tenere le carte.");
  else if (p === "pass" && s.phase === "counter") out.push("Questo colpo andava fermato.");
  else if (p === "pass" && q === "block") out.push("Qui conveniva bloccare.");
  else if (p === "block" && q === "pass") out.push("Il blocker serviva più avanti.");
  else if (p === "attack" && q === "attack" && played.type === "attack" && best.type === "attack") out.push(played.targetInstanceId !== best.targetInstanceId ? "Il bersaglio giusto era un altro." : "L'ordine o la scelta degli attaccanti conta: era meglio partire con un altro.");
  else if (p === "attack") out.push("Prima di attaccare c'era qualcosa da fare.");
  else if (q === "attack") out.push("Era il momento di attaccare.");
  else if (p === "attach-don" && q === "attach-don") out.push("Il DON!! rendeva di più su un'altra carta.");
  else if (p === "attach-don") out.push("Questo DON!! serviva per altro.");
  else if (p === "play-card" && q === "play-card") out.push("C'era una carta migliore da giocare.");
  else if (p === "mulligan-decision") out.push(played.type === "mulligan-decision" && played.decision === "keep" ? "Mano da cambiare: giocando le partite fino in fondo, con una mano nuova si vince di più." : "Mano da tenere: giocando le partite fino in fondo, si vince di più che con una nuova.");
  if (p === "mulligan-decision") return out.join(" "); // the field at the end of a whole game says nothing about the hand
  const d = (k: keyof Seen) => b[k] - a[k], diff: [number, string][] = []; if (d("won") > 0.05) out.push(`In ${Math.round(50 * d("won"))} casi su 100 in più vinci subito.`);
  const add = (k: keyof Seen, w: number, [one, many]: [string, string], whose: string) => { const x = d(k), t = few(Math.abs(x)); if (Math.abs(x) >= 0.25) diff.push([Math.abs(x) * w, `${t} ${t === "1" ? one : many} in ${x > 0 ? "più" : "meno"} ${whose}`]); };
  const life: [string, string] = ["Vita", "Vite"], card: [string, string] = ["carta", "carte"], body: [string, string] = ["personaggio", "personaggi"];
  add("theirLife", 3, life, "all'avversario"); add("life", 3, life, "a te"); add("theirBoard", 2, body, "sul campo avversario"); add("board", 2, body, "sul tuo campo"); add("hand", 1.5, card, "nella tua mano"); add("theirHand", 1.5, card, "in mano all'avversario");
  if (diff.length) out.push(`Con la mossa migliore, a fine turno trovi in media: ${diff.sort((x, y) => y[0] - x[0]).slice(0, 3).map((x) => x[1]).join(", ")}.`);
  return out.join(" ");
}
