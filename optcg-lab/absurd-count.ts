// absurd-count.ts OUT.jsonl IN.jsonl...: how many absurd moves (absurd.ts) the hero of each game of levels.ts made, for every way. The games must have been kept with KEEP=1. SHARD=i/n plays a part. One line per game: {i, WAY: {kind: times}, ...}; levels.py --absurd OUT adds them up.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"; import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import { deck } from "./bout.js"; import { absurd } from "./absurd.js";
const [out, ...files] = process.argv.slice(2) as [string, ...string[]], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number]; writeFileSync(out, "");
for (const l of files.flatMap((f) => readFileSync(f, "utf8").trim().split("\n"))) {
  const g = JSON.parse(l); if (g.i % of !== sh) continue; const row: Record<string, unknown> = { i: g.i };
  for (const w of Object.keys(g).filter((k) => g[k]?.moves)) {
    const n: Record<string, number> = {}; let s = createGame({ gameId: "g", p1: deck(g.me.leader, g.me.cards), p2: deck(g.foe.leader, g.foe.cards), seed: g.seed, startingPlayer: g.first } as any) as GameState;
    for (const x of g[w].moves) { const me = s.activePlayer, L = getLegalActions(s, me), a = typeof x === "number" ? L[x]! : findOfferedAction(L, x)!; if (me === "p1" && L.length > 1) { const k = absurd(s, me, L, a); if (k) n[k] = (n[k] ?? 0) + 1; } s = applyOfferedAction(s, toGameAction(a, s.revision), a).state; }
    if ((s.winner === "p1" ? 1 : s.winner ? 0 : 0.5) !== g[w].won) throw new Error(`game ${g.i} ${w} played again ends differently`); row[w] = n;
  } appendFileSync(out, JSON.stringify(row) + "\n");
} process.exit(0);
