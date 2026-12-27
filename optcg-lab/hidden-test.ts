// hidden-test.ts games [seed]: rule 1 of the project, "the bot sees only what a player in its seat would see".
// At every decision the hidden cards (opponent's hand, both decks, face-down Life) are dealt again at random.
// The observation, the legal moves, the network's input and the rules bot's move must not change.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { RegistryRulesAgent, acceptsSimulator } from "@one-piece-sim/agents/local";
import { observe, simulateAction, type GameState } from "@one-piece-sim/engine-core";
import { nextInt, seedRng } from "@one-piece-sim/protocol";
import { compactDecision } from "../../packages/agents/src/scorer/compact.js";
import { deal, legal, step, withOrder } from "./control.js";
import { redeal } from "./hidden.js";
import { LISTS } from "./lists.js";
const n = Number(process.argv[2] ?? 40), prefix = process.argv[3] ?? "hidden", [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
const rows = new Map<string, number>(JSON.parse(readFileSync(process.env.MODEL + "/scorer-model.json", "utf8")).cards.map((c: string, i: number) => [c, i]));
let checked = 0, moved = 0, hands = 0; const leaks: Record<string, { n: number; ex: string }> = {};
const leak = (k: string, ex: string) => { (leaks[k] ??= { n: 0, ex }).n++; };
for (let i = sh; i < n; i += of) {
  const names: [string, string] = i & 1 ? ["BUGGY", "ROCKS"] : ["ROCKS", "BUGGY"], seed = `${prefix}-${i >> 2}`;
  let s: GameState = deal(names, seed, (i >> 1) & 1), r = seedRng(`${seed}/${i}`); const rnd = (k: number) => { const x = nextInt(r, k); r = x.state; return x.value; };
  const bots = names.map((x) => new RegistryRulesAgent(LISTS[x]!.leader));
  const think = async (now: GameState) => { const L = legal(now), p = now.activePlayer, b = bots[p === "p1" ? 0 : 1]!; if (acceptsSimulator(b)) b.useSimulator((id: string) => simulateAction(now, id, p, L)); return (await b.chooseAction(observe(now, p, undefined, L))).actionId; };
  for (let k = 0; s.phase !== "finished"; k++) {
    const p = s.activePlayer, q = p === "p1" ? "p2" : "p1", L = legal(s), z = redeal(s, p, L, `${seed}/${i}/${k}`), at = `game ${i} move ${k}`;
    const see = (x: GameState) => { const { stateHash, ...o } = observe(x, p, undefined, legal(x)) as any; return o; };
    const a = see(s), b = see(z); checked++;
    const h = (x: GameState) => x.players[q].hand.map((c) => c.cardNumber).join(), d = (x: GameState) => x.players[p].deck.map((c) => c.cardNumber).join();
    if (h(s) !== h(z)) hands++; if (h(s) !== h(z) || d(s) !== d(z)) moved++;
    try { assert.deepEqual(b, a); } catch (e) { leak("observation", `${at}: ${(e as Error).message.slice(0, 400)}`); }
    const own = LISTS[names[p === "p1" ? 0 : 1]!]!.cards;
    try { assert.deepEqual(compactDecision(b, legal(z), rows, { ownDeck: own }), compactDecision(a, L, rows, { ownDeck: own })); } catch (e) { leak("network input", `${at}: ${(e as Error).message.slice(0, 300)}`); }
    const m = await think(s); if (L.length > 1) { const w = await think(z); if (w !== m) leak("rules bot move", `${at} (${s.phase}): ${L.find((x) => x.actionId === m)?.summary?.slice(0, 120)} / ${L.find((x) => x.actionId === w)?.summary?.slice(0, 120)}`); }
    s = step(s, withOrder(rnd(4) === 0 ? L[rnd(L.length)]! : L.find((x) => x.actionId === m)!, rnd));
  }
}
console.log(JSON.stringify({ checked, moved, hands, leaks }, null, 1));
process.exit(Object.keys(leaks).length || moved < checked * 0.9 ? 1 : 0);
