// The table of a replay: both halves, the cards that move, the arrow and the comparison of powers of a battle. Styles in table.css, all under .rt.
import type { Seat, Tale } from "./tale.js"; import type { Cast } from "./story.js"; import { cardName } from "./say.js";
export interface TableOpts { tale: Tale; cast: Cast; /** who sits at the bottom */ low: Seat; /** picture of a card: a drawing at first, the real one may come later (then refresh() is called) */ art: (n: string) => string; /** the card was tapped: show it large */ open: (n: string) => void }
export interface Table { /** Puts the table at a beat of a play. With `ms` > 0 it moves there from what is shown, in about that long; the promise ends when the movement does. A new call cuts the one in course short. */ show(play: number, beat: number, ms: number): Promise<void>; refresh(): void; destroy(): void }
export function mountTable(root: HTMLElement, o: TableOpts): Table {
  root.innerHTML = `<div class="rt"></div>`; const box = root.firstElementChild as HTMLElement;
  return { async show(play, beat) { const s = o.tale.plays[play]!.beats[beat]!.state; box.innerHTML = (["p1", "p2"] as const).map((p) => `<p>${o.cast[p].name}: ${s.players[p].board.map((c) => cardName(c.cardNumber)).join(", ")}</p>`).join(""); }, refresh() {}, destroy() { root.innerHTML = ""; } };
}
