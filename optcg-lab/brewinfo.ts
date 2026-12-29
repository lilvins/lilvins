// brewinfo.ts: for brew.py. One JSON order per line, one answer per line.
// The types and names a card speaks of are read from the engine's definition of its effect: there is no text in the repository.
// {leader}: what is known of the cards this Leader may play. {leader, lists: [{CARD: copies}, ...]}: is each list legal today?
import { createInterface } from "node:readline"; import { readdirSync, readFileSync } from "node:fs";
import { cardRegistry } from "@one-piece-sim/cards"; import { copyLimit, validateDeck } from "@one-piece-sim/decks";
import { META } from "./meta.js"; import { FIELD } from "./imagine.js"; import { ALL, BUILT, usual } from "./leaders.js";
type L = Record<string, number>; const info = (c: string) => cardRegistry.get(c) as any, checked = new Set(Object.values(META).flatMap((x) => [...x.pool, ...Object.keys(x.list)]));
const TYPES = new Set<string>(), NAMES = new Set<string>(); for (const c of cardRegistry.values() as any) { c.types.forEach((t: string) => TYPES.add(t)); NAMES.add(c.name); }
const M = process.env.OPEN_OPTCG + "/packages/engine-core/src/mechanics", speaks = new Map<string, Set<string>>();
for (const f of readdirSync(M)) if (f.endsWith(".ts")) for (const b of readFileSync(`${M}/${f}`, "utf8").split(/(?=cardNumber: "|^ {2,8}"[A-Z]+\d*-\d{3}",$)/m)) { // two ways of writing: cardNumber: "X", and "X" alone on a line, first argument of a call
  const n = /^(?:cardNumber:)?\s*"([A-Z]+\d*-\d{3})"/.exec(b)?.[1]; if (!n) continue; if (!speaks.has(n)) speaks.set(n, new Set()); for (const [, w] of b.matchAll(/"([^"\n]+)"/g)) if (TYPES.has(w!) || NAMES.has(w!)) speaks.get(n)!.add(w!);
}
const fits = (leader: string, cards: L) => !validateDeck({ leader, cards }).errors.some((e) => !e.startsWith("The deck must contain")), both = (a: string[], b: string[]) => a.filter((x) => b.includes(x)).length;
const same = (a: L, b: L) => Object.entries(a).reduce((s, [c, n]) => s + Math.min(n, b[c] ?? 0), 0);
function about(leader: string) {
  const me = info(leader), start = usual(leader), says = speaks.get(leader) ?? new Set<string>(), plans = [...says].filter((x) => TYPES.has(x)), pool: Record<string, any> = {};
  // Lists that say something about this Leader: its own, then those of Leaders that share colours, nearer when they share types, name or many cards.
  const near = ALL.filter((l) => l !== leader && both(info(l).colors, me.colors)).map((l) => ({ l, w: both(info(l).colors, me.colors) + 1.5 * both(info(l).types, me.types) + (info(l).name === me.name ? 1.5 : 0) + same(start, usual(l)) / 12 })).sort((a, b) => b.w - a.w).slice(0, 14);
  const lists = [...(BUILT.has(leader) ? [] : FIELD[leader]!.map((x) => ({ l: leader, w: 8 / FIELD[leader]!.length, cards: x[1] }))), ...near.filter((n) => !BUILT.has(n.l)).flatMap((n) => FIELD[n.l]!.slice(0, 5).map((x, _, a) => ({ l: n.l, w: n.w / 2 / a.length, cards: x[1] })))];
  for (const c of cardRegistry.values() as any) {
    if (c.category === "leader" || !fits(leader, { [c.cardNumber]: 1 })) continue;
    const met = lists.filter((x) => x.cards[c.cardNumber]), named = c.types.some((t: string) => plans.includes(t)) || says.has(c.name) || !!speaks.get(c.cardNumber)?.has(me.name);
    pool[c.cardNumber] = { own: BUILT.has(leader) ? 0 : FIELD[leader]!.reduce((s, x) => s + (x[1][c.cardNumber] ?? 0), 0) / FIELD[leader]!.length, near: met.reduce((s, x) => s + x.w * x.cards[c.cardNumber]!, 0) / lists.reduce((s, x) => s + x.w, 0), met: met.length, named, most: Math.min(50, copyLimit(c)), cost: c.cost ?? 0, counter: c.counter ?? 0, kind: c.category, types: c.types, checked: checked.has(c.cardNumber) };
  }
  const legal = lists.map((x) => ({ from: x.l, w: x.w, cards: Object.fromEntries(Object.entries(x.cards).filter(([c]) => pool[c])) }));
  return { leader, built: BUILT.has(leader), plans: plans.length ? plans : me.types, start, pool, lists: legal };
}
for await (const line of createInterface({ input: process.stdin })) {
  const o = JSON.parse(line); console.log(JSON.stringify(o.lists ? o.lists.map((cards: L) => !validateDeck({ leader: o.leader, cards }).errors.length) : o.leader ? about(o.leader) : { all: ALL, built: [...BUILT] }));
}
