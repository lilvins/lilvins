// spritz_hand.ts JOBS GAMES: what happened to every copy of `a`'s cards in each match: in the first hand kept, drawn, played from hand, thrown as a counter or as a cost, still in hand at the end. One JSON line a match. Added up by spritz_list.py cards.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, getLegalActions, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction } from "@one-piece-sim/protocol"; import { toGameAction } from "@one-piece-sim/engine-core"; import { deck } from "./bout.js";
const lines = (f: string) => readFileSync(f, "utf8").split("\n").filter((l) => l[0] === "{").map((l) => JSON.parse(l)), [jobFile, gameFile] = process.argv.slice(2) as [string, string], jobs = new Map(lines(jobFile).map((j) => [j.id, j]));
const no = (s: GameState, x: any): string => (typeof x === "string" ? (s as any).cards?.[x]?.cardNumber ?? x : x.cardNumber);
for (const g of lines(gameFile)) {
  const j = jobs.get(g.id); let s = createGame({ gameId: "g", p1: deck(j.a.leader, j.a.cards), p2: deck(j.b.leader, j.b.cards), seed: j.id, startingPlayer: j.first ? "p2" : "p1" } as any) as GameState; const hands: { turn: number; own: boolean; hand: string[] }[] = []; let first: string[] | undefined; const cnt: Record<string, { out: number; drawn: number }> = {};
  const ids = (s: GameState) => new Map((s.players.p1.hand as any[]).map((c) => [c.instanceId ?? c.id, c.cardNumber as string])); let old = ids(s);
  for (const m of g.moves) { const L = getLegalActions(s, s.activePlayer), a = (typeof m === "number" ? L[m] : L.find((y) => y.actionId === m)) as LegalAction; const mull = s.phase === "mulligan"; s = applyOfferedAction(s, toGameAction(a, s.revision), a).state; const now = ids(s); if (mull) { old = now; first = [...now.values()]; continue; }
    for (const [k, c] of now) if (!old.has(k)) (cnt[c] ??= { out: 0, drawn: 0 }).drawn++; for (const [k, c] of old) if (!now.has(k)) (cnt[c] ??= { out: 0, drawn: 0 }).out++; old = now; }
  console.log(JSON.stringify({ id: g.id, foe: j.b.leader, won: g.won === 0, turns: g.turns, first, cnt, left: [...old.values()] }));
}
