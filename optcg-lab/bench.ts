// bench.ts: plays matches on order, for world/tick.py. Reads one JSON line per match, {id, a, b, first?, seed?, lean?, pilot?}, with a and b as in bout.ts (first: 0 = a begins, 1 = b; seed: the shuffles, the id if left out; lean: only the result; pilot: options of plan.ts, both sides plan whole turns), and answers with one line each, in the order they end. {id, check: {leader, cards}} asks instead why a list is not legal: null if it is. Leaves at the end of the input.
import { createInterface } from "node:readline"; import { validateDeck } from "@one-piece-sim/decks"; import { Net } from "./net.js"; import { bout, pilotOf, type List, type Side } from "./bout.js";
const illegal = (leader: string, cards: List): string | null => validateDeck({ leader, cards }).errors.map((e: any) => e.message ?? e.code ?? String(e)).join("; ") || null;
const net = await Net.load(process.env.NET!, 1, 32), jobs: { id: string; a: Side; b: Side; first?: 0 | 1; seed?: string; lean?: boolean; pilot?: string; check?: { leader: string; cards: List } }[] = [], wake: (() => void)[] = []; let over = false;
process.stdout.write("ready\n");
const crew = Array.from({ length: Number(process.env.PAR ?? 12) }, async () => { for (;;) {
  const j = jobs.shift(); if (!j) { if (over) return; await new Promise<void>((ok) => wake.push(ok)); continue; }
  try { if (j.check) { process.stdout.write(JSON.stringify({ id: j.id, why: illegal(j.check.leader, j.check.cards) }) + "\n"); continue; } const { did, ...m } = await bout(net, j.a, j.b, j.seed ?? j.id, j.first === undefined ? undefined : j.first ? j.b : j.a, j.pilot === undefined ? undefined : pilotOf(j.pilot)), won = m.won === null ? null : m.won === j.a.id ? 0 : 1, first = m.first === j.a.id ? 0 : 1; process.stdout.write(JSON.stringify(j.lean ? { id: j.id, won, first, turns: m.turns } : { ...m, id: j.id, won, first, did }) + "\n"); }
  catch (e) { process.stdout.write(JSON.stringify({ id: j.id, error: String(e instanceof Error ? e.message : e) }) + "\n"); }
} });
for await (const l of createInterface({ input: process.stdin })) { if (l.trim()) jobs.push(JSON.parse(l)); wake.splice(0).forEach((f) => f()); }
over = true; wake.splice(0).forEach((f) => f()); await Promise.all(crew); await new Promise((ok) => process.stdout.write("", ok)); process.exit(0);
