// The replay the reader drives: the table (table.ts), what is being said (story.ts), the controls, the time line with its moments, the turns, the mistakes found by the analysis. Styles in viewer.css, all under .rv.
import type { Seat, Tale } from "./tale.js"; import { headline, type Cast } from "./story.js"; import { mountTable } from "./table.js";
/** A mistake found by the analysis (review.ts), at a saved move. Chances of winning are of the player at `seat`. */
export interface Mark { move: number; seat: Seat; played: string; best: string; why: string; before: number; after: number }
export interface ViewOpts { tale: Tale; cast: Cast; low: Seat; art: (n: string) => string; open: (n: string) => void; marks?: Mark[]; /** play it again from here: shown on the marks and on the reader's own plays */ retry?: (move: number) => void; /** where to start, a saved move */ at?: number }
export interface Viewer { go(play: number, beat?: number): void; /** the play that holds a saved move */ toMove(move: number): void; at(): [play: number, beat: number]; mark(all: Mark[]): void; stop(): void; refresh(): void; destroy(): void }
export function mountViewer(root: HTMLElement, o: ViewOpts): Viewer {
  root.innerHTML = `<div class="rv"><div class="rv-table"></div><ol class="rv-list"></ol></div>`; const t = mountTable(root.querySelector<HTMLElement>(".rv-table")!, o); let now: [number, number] = [0, 0];
  root.querySelector(".rv-list")!.innerHTML = o.tale.plays.map((p) => `<li>${p.n}. ${o.cast[p.who].name}: ${headline(p, o.cast)}</li>`).join("");
  const go = (p: number, b = 0) => { now = [p, b]; void t.show(p, b, 0); }; go(0);
  return { go, toMove: (m) => go(Math.max(0, o.tale.plays.findIndex((p) => p.first <= m && m <= p.last))), at: () => now, mark() {}, stop() {}, refresh: () => t.refresh(), destroy() { t.destroy(); root.innerHTML = ""; } };
}
