// imagine-test.ts games: rule 1 for the look-ahead. The real position is replaced by another one the player could not tell apart, with another opponent's list too:
// what the bot imagines, and so what it plays, must be exactly the same. Also checks that every card it has been shown stays where it is.
import { strict as assert } from "node:assert";
import { createGame, getLegalActions, observe, type GameState } from "@one-piece-sim/engine-core";
import { advance } from "./memory.js";
import { LEADERS, META } from "./meta.js";
import { FIELD, imagine, knowledge, Rng } from "./imagine.js"; import { DEFAULTS } from "./search.js";
import { compactDecision } from "../../packages/agents/src/scorer/compact.js";
const BREW = Number(process.env.BREW ?? DEFAULTS.brew), n = Number(process.argv[2] ?? 40), [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
let checked = 0, other = 0, known = 0, failed = 0, offers = 0; const bad: Record<string, number> = {}, rows = new Map<string, number>();
const deck = (l: string, x: Record<string, number>) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
for (let i = sh; i < n; i += of) {
  const r = new Rng(`imagine${i}`), ls = [LEADERS[r.int(LEADERS.length)]!, LEADERS[r.int(LEADERS.length)]!], lists = ls.map((l, j) => (j ? META[l]!.list : FIELD[l]![r.int(FIELD[l]!.length)]![1]));
  let s: GameState = createGame({ gameId: "g", p1: deck(ls[0]!, lists[0]!), p2: deck(ls[1]!, lists[1]!), seed: `i${i}`, startingPlayer: i & 1 ? "p2" : "p1" } as any);
  for (let k = 0; s.phase !== "finished" && k < 3000; k++) {
    const p = s.activePlayer, q = p === "p1" ? "p2" : "p1", legal = getLegalActions(s, p);
    if (s.phase !== "mulligan" && legal.length > 1) {
      checked++; const kn = knowledge(s, p, legal); let z: GameState;
      try { z = imagine(s, p, legal, `a${k}`); } catch (e) { failed++; bad[String((e as Error).message).slice(0, 90)] = (bad[String((e as Error).message).slice(0, 90)] ?? 0) + 1; break; }
      const zl = getLegalActions(z, p), strip = (x: GameState, l: any) => { const { stateHash, ...o } = observe(x, p, undefined, l) as any; return o; };
      try { assert.deepEqual(strip(z, zl), strip(s, legal)); } catch (e) { offers++; const m = "seen differently: " + (e as Error).message.split("\n").filter((l) => /^[+-]/.test(l)).slice(0, 4).join(" ").slice(0, 200); bad[m] = (bad[m] ?? 0) + 1; }
      const x = imagine(z, p, zl, `b${k}`, { ...knowledge(z, p, zl), brew: BREW }), y = imagine(s, p, legal, `b${k}`, { ...kn, brew: BREW }), flat = (g: GameState) => (["p1", "p2"] as const).flatMap((w) => [...g.players[w].hand, ...g.players[w].deck, ...g.players[w].life].map((c) => `${w === p ? "own" : "foe"} ${c.instanceId}=${c.cardNumber}`));
      if (process.env.DEBUG) { const a = flat(x), b = flat(y), d = a.filter((v, j) => v !== b[j]); if (d.length) { const kz = knowledge(z, p, zl); console.log(`game ${i} step ${k} phase ${s.phase} differs: ${d.length}`, d.slice(0, 3), [...kn.id].length, [...kz.id].length, JSON.stringify(kn.seen) === JSON.stringify(kz.seen), [...kn.id].join(" "), "|", [...kz.id].join(" "), JSON.stringify(s.pendingEffect)?.slice(0, 300), legal.map((a) => a.summary).slice(0, 5), zl.map((a) => a.summary).slice(0, 5)); process.exit(1); } }
      assert.deepEqual(x, y);
      const all = (x: GameState) => new Map([...x.players[q].hand, ...x.players[q].deck, ...x.players[q].life, ...x.players[p].deck, ...x.players[p].life].map((c) => [c.instanceId, c.cardNumber]));
      const a = all(s), b = all(z); for (const [id, c] of kn.id) if (b.has(id)) { known++; assert.equal(b.get(id), c); assert.equal(a.get(id), c); }
      const count = (x: GameState) => [...x.players[q].hand, ...x.players[q].deck, ...x.players[q].life].map((c) => c.cardNumber).sort().join(); if (count(s) !== count(z)) other++;
    }
    const a = legal[r.int(legal.length)]!; s = advance(s, a);
  }
}
console.log(JSON.stringify({ checked, withAnotherList: other, shownCardsKept: known, failed, seenDifferently: offers, bad }, null, 1)); process.exit(failed || offers ? 1 : 0);
