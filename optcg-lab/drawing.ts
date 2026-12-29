// Decks as they turn up in the world of bots: which Leaders meet, with which lists, and how much the lists have been changed.
import { cardRegistry } from "@one-piece-sim/cards"; import { validateDeck } from "@one-piece-sim/decks";
import { ALL } from "./leaders.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng } from "./imagine.js";
export type List = Record<string, number>;
export const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k).fill(c)) });
const OTHERS = ALL.filter((l) => !LEADERS.includes(l)), pools = new Map<string, [own: string[], near: string[]]>();
/** `common` of the seats go to the ten Leaders everybody plays, the rest to the other 98. */
export const pickLeader = (r: Rng, common = 0.5): string => { const from = r.unit() < common ? LEADERS : OTHERS; return from[r.int(from.length)]!; };
/** Cards a deck builder would try: those of the Leader's own lists, and those of the lists of Leaders that share a colour. */
function pool(l: string): [string[], string[]] {
  let p = pools.get(l); if (p) return p; const col = (x: string) => (cardRegistry.get(x) as any).colors as string[], mine = new Set(FIELD[l]!.flatMap(([, x]) => Object.keys(x)));
  const near = new Set(ALL.filter((k) => k !== l && col(k).some((c) => col(l).includes(c))).flatMap((k) => FIELD[k]!.flatMap(([, x]) => Object.keys(x)))), ok = (c: string) => !validateDeck({ leader: l, cards: { [c]: 1 } }).errors.some((e) => !/exactly 50/.test(e));
  p = [[...mine], [...near].filter((c) => !mine.has(c) && ok(c))]; pools.set(l, p); return p;
}
/** A tournament list, drawn as often as it was seen; with chance `twist`, one to `most` of its cards are changed for others and the deck stays legal. */
export function pickList(l: string, r: Rng, twist = 0, most = 8): List {
  const f = FIELD[l]!; let u = r.int(f.reduce((a, x) => a + x[0], 0)); let x = { ...f.find(([n]) => (u -= n) < 0)![1] }; if (r.unit() >= twist) return x; const [own, near] = pool(l);
  for (let k = 1 + r.int(most), tries = 40; k && tries; tries--) { const from = near.length && (r.unit() < 0.3 || own.length < 20) ? near : own, into = from[r.int(from.length)]!, cs = Object.keys(x), out = cs[r.int(cs.length)]!; if (into === out) continue; const y = { ...x }; if (!--y[out]!) delete y[out]; y[into] = (y[into] ?? 0) + 1; if (validateDeck({ leader: l, cards: y }).errors.length) continue; x = y; k--; }
  return x;
}
