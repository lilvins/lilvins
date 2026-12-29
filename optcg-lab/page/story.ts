// The match in words (Italian): one line for each play, what came of it, why, a summary of each turn, the moments worth finding. Card names stay as printed.
import type { Beat, Play, Seat, Tale, Turn } from "./tale.js"; import { cardName } from "./say.js";
/** `you` is the person reading: "attacchi", not "attacca". */
export interface Who { name: string; you?: boolean }
export type Cast = Record<Seat, Who>;
export type Tone = "good" | "bad" | "flat"; // for the one who makes the play
export interface Moment { play: number; kind: "life" | "ko" | "big" | "search" | "trigger" | "end" | "turn"; label: string }
/** The play in one line, without its subject's name: the page shows who beside it. */
export function headline(p: Play, c: Cast): string { return `${p.kind} ${p.main ? cardName(p.main.card) : ""}`; }
/** What came of it, in two or three words, for a badge: "−1 Vita", "Fermato", "K.O.". Null when there is nothing to say. */
export function outcome(p: Play, c: Cast): { text: string; tone: Tone } | null { return p.battle ? { text: p.battle.outcome, tone: "flat" } : null; }
/** The line under the table while a beat is on. */
export function beatLine(p: Play, b: Beat, c: Cast): string { return `${headline(p, c)}: ${b.kind}`; }
/** Everything that happened inside the play, one short line each, in order (on request). */
export function details(p: Play, c: Cast): string[] { return []; }
/** Why the play makes sense, or what it cost: only facts that can be checked on the table, with both hands open. Often empty. */
export function why(p: Play, t: Tale, c: Cast): string[] { return []; }
/** A turn in short: a title, two to four lines, and what the turn was about. */
export function turnStory(x: Turn, t: Tale, c: Cast): { title: string; lines: string[] } { return { title: `Turno ${x.turn}`, lines: [] }; }
/** Where a reader would want to jump. */
export function moments(t: Tale, c: Cast): Moment[] { return []; }
