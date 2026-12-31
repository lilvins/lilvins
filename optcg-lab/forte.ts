// forte.ts: the strongest bot we have, written in one place, forte.json: `pilot`, the options of plan.ts; `die`, { "ME FOE": -1 } where it goes second when it wins the die; `ideas`, a file of plans for each pairing that it gets as suggestions (option `hints`). The world, the sparring and the trials all take it from here. The page has it inside (page/build.ts).
import { readFileSync } from "node:fs";
import type { Mind } from "./search.js";
import { lean, type Tactic } from "./tactics.js";
export interface Forte { name: string; pilot: string; net: string; weights: string; die: Record<string, number>; ideas: Record<string, Tactic[][]> }
declare const __FORTE__: Forte;
const read = (): Forte => { const at = process.env.LAB_HOME + "/", x = JSON.parse(readFileSync(at + "forte.json", "utf8")); return { ...x, ideas: x.ideas ? JSON.parse(readFileSync(at + x.ideas, "utf8")) : {} }; };
export const FORTE: Forte = typeof __FORTE__ === "undefined" ? read() : __FORTE__;
export const optionsOf = (text: string): Record<string, number> => Object.fromEntries(text.split(",").filter(Boolean).map((x) => { const [k, v] = x.split("="); return [k!, Number(v)]; }));
/** The plans it has for this match, for the planner's mind; nothing when there are none. */
export const ideas = (me: string, foe: string): { hint: NonNullable<Mind["hint"]> } | undefined => { const h = FORTE.ideas[`${me} ${foe}`]; return h?.length ? { hint: (n) => h[n] && ((q, off, z, p) => lean(q, off, z, p, h[n]!)) } : undefined; };
/** Whether the winner of the die begins. */
export const starts = (me: string, foe: string): boolean => !((FORTE.die[`${me} ${foe}`] ?? 1) < 0);
