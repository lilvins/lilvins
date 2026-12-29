// Lists nobody has seen: a tournament list with some cards swapped for others that Leader may play. Used to check how the bot does against deck builders.
import { cardRegistry } from "@one-piece-sim/cards"; import { validateDeck } from "@one-piece-sim/decks"; import { FIELD, type Rng } from "./imagine.js";
type List = Record<string, number>; const pools = new Map<string, string[]>();
/** Every card in field.json. */
export const all = [...new Set(Object.values(FIELD).flatMap((ls) => ls.flatMap(([, l]) => Object.keys(l))))].sort();
const pool = (l: string) => { let p = pools.get(l); if (!p) { const col = (cardRegistry.get(l) as any).colors as string[]; p = all.filter((c) => ((cardRegistry.get(c) as any)?.colors as string[] | undefined)?.some((x) => col.includes(x)) && validateDeck({ leader: l, cards: { [c]: 1 } } as any).errors.length === 1); pools.set(l, p); } return p; };
/** A list like those a deck builder would make: `n` cards out, `n` others of the same colours in, two at a time. */
export function changed(l: string, list: List, n: number, r: Rng): List { const x = { ...list }, p = pool(l).filter((c) => !x[c]); for (let i = 0; i < n; ) { const have = Object.keys(x), out = have[r.int(have.length)]!, k = Math.min(2, x[out]!, n - i), into = p.splice(r.int(p.length), 1)[0]; if (!into) break; if (!(x[out]! -= k)) delete x[out]; x[into] = k; i += k; } return x; }
