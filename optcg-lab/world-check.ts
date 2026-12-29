// world-check.ts OUT_DIR: plays again the matches written by world/tick.py from what the site will have (w_play, w_decks) and checks that they end as recorded.
import { readFileSync, readdirSync } from "node:fs"; import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { deck } from "./bout.js"; const dir = process.argv[2]!, docs = (p: string) => readdirSync(dir).filter((f) => f.startsWith(p)).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8"))), lists = Object.assign({}, ...docs("w_decks").map((d) => d.decks)); let ok = 0; const bad: string[] = [];
for (const g of docs("w_play").flatMap((d) => d.games)) {
  const a = lists[g.la], b = lists[g.lb]; if (!a || !b) { bad.push(`${g.id}: no list`); continue; } let s = createGame({ gameId: "g", p1: deck(a.leader, a.cards), p2: deck(b.leader, b.cards), seed: g.id, startingPlayer: g.first ? "p2" : "p1" } as any) as GameState;
  try { for (const x of JSON.parse(g.moves)) { const L = getLegalActions(s, s.activePlayer), m = typeof x === "number" ? L[x]! : findOfferedAction(L, x)!; s = applyOfferedAction(s, toGameAction(m, s.revision), m).state; } } catch (e) { bad.push(`${g.id}: ${e}`); continue; }
  const last = JSON.parse(g.tape).at(-1), won = s.winner === "p1" ? 0 : s.winner === "p2" ? 1 : null; if (won === g.won && s.turn === g.turns && last[2] === s.players.p1.life.length && last[3] === s.players.p2.life.length) ok++; else bad.push(`${g.id}: ends differently`);
}
console.log(`${ok} matches end as recorded, ${bad.length} do not`, bad.slice(0, 5)); process.exit(bad.length ? 1 : 0);
