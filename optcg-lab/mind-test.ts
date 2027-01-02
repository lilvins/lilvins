// mind-test.ts games [seed]: rule 1 for the bot that looks ahead. The same planner plays from the true position and from one where every card its player cannot see has been dealt again, from another likely list too: the moves must be the same, all game long.
// env DECKS="OP09-081,OP17-039": always these two Leaders, for a rule that belongs to one of them. env PILOT ("look=4,late=6"): the options of the planner to test, as in arena.ts. env HINTS: a file of suggestions for each pairing (idee.py), with the option hints=N.
// Hidden cards keep their serial numbers, which the bot never reads as information: a deal that changes those too (hidden.ts) makes it lose the thread of a plan now and then, about 1 move in 200.
import { readFileSync } from "node:fs"; import { lean, type Tactic } from "./tactics.js";
import { createGame, getLegalActions, type GameState } from "@one-piece-sim/engine-core";
import { advance } from "./memory.js";
import { Net } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng, imagine, knowledge } from "./imagine.js"; import { PLAN, planned, Planner } from "./plan.js";
const [games = "10", seed = "mind"] = process.argv.slice(2), ideas = process.env.HINTS ? JSON.parse(readFileSync(process.env.HINTS, "utf8")) as Record<string, Tactic[][]> : {}, net = await Net.load(process.env.NET ?? process.env.MODEL!, 1, 32); let checked = 0, moved = 0, broken = 0; const leaks: string[] = [], pilot = Object.fromEntries((process.env.PILOT ?? "").split(",").filter(Boolean).map((x) => { const [k, v] = x.split("="); if (!(k! in PLAN)) throw new Error(`no option ${k}`); return [k, Number(v)]; }));
async function play(g: number) {
  const two = process.env.DECKS?.split(",") ?? [LEADERS[g % LEADERS.length]!, LEADERS[(g * 3 + 1 + Math.floor(g / 10)) % LEADERS.length]!], r = new Rng(`${seed}-${g}`), lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]), deck = (l: string, x: any) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
  const pair = () => lists.map((l, i) => { const h = ideas[`${two[i]} ${two[1 - i]}`]; return new Planner(net, l, { ...PLAN, ways: 4, second: 1, third: 2, ...pilot }, h && { near: 0, nearNet: 0, hint: (n) => h[n] && ((q, off, z, me) => lean(q, off, z, me, h[n]!)) }); }), A = pair(), B = pair(); let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]), p2: deck(two[1]!, lists[1]), seed: `${seed}-${g}`, startingPlayer: g & 1 ? "p2" : "p1" } as any);
  for (let k = 0; s.phase !== "finished" && k < 1500; k++) {
    const p = s.activePlayer, q = p === "p1" ? "p2" : "p1", at = p === "p1" ? 0 : 1, L = getLegalActions(s, p); let a = L[0]!;
    if (L.length > 1) {
      const z = imagine(s, p, L, `${seed}/${g}/${k}`), [x, y] = await Promise.all([A[at]!.choose(s, "m"), B[at]!.choose(z, "m")]), hid = (t: GameState) => [t.players[q].hand, t.players[p].deck, t.players[q].deck].flat().map((c) => c.cardNumber).join(); checked++; if (hid(s) !== hid(z)) moved++;
      const known = [...knowledge(s, p, L).id].filter(([id, c]) => [...z.players[q].hand, ...z.players[q].deck, ...z.players[q].life, ...z.players[p].deck, ...z.players[p].life].some((v) => v.instanceId === id && v.cardNumber !== c)).length; if (known) broken++;
      if (x.actionId !== y.actionId) leaks.push(`${known ? `${known} KNOWN CARDS CHANGED ` : ""}game ${g} move ${k} (${s.phase}): ${x.summary?.slice(0, 90)} / ${y.summary?.slice(0, 90)}`); a = x;
    }
    s = advance(s, a);
  }
}
const todo = Array.from({ length: Number(games) }, (_, i) => i); await Promise.all(Array.from({ length: 4 }, async () => { for (let g; (g = todo.shift()) !== undefined; ) await play(g); }));
console.log(JSON.stringify({ pilot, looked: planned.looked, hinted: planned.hinted, took: planned.took, undone: planned.undone, checked, moved, knownCardsChanged: broken, leaks: leaks.length, examples: leaks.slice(0, 8) }, null, 1)); process.exit(leaks.length || moved < checked * 0.9 ? 1 : 0);
