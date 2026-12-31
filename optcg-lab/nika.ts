// nika.ts FILE.jsonl[.gz] ...: matches of sfida.ts (DIARY=1) between Franky OP18-021 and Luffy ST10-002 played again on the engine, without any network: when OP05-119 comes down, with how many DON!! on Franky's side, whether Robin EB05-033 is played and whether she works, and with how many DON!! Franky ends each of his turns.
// One JSON line a match: nika and robin as [turn, DON!! of both, ...], `ends`: at the end of each turn of Franky [turn, his DON!!, Luffy's DON!!, OP05-119 in Luffy's hand, EB05-033 in Luffy's hand]. Counts only what happened; it judges nothing.
import { readFileSync } from "node:fs"; import { gunzipSync } from "node:zlib";
import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { PlayerId } from "@one-piece-sim/protocol";
import { dons } from "./tactics.js";
const F = "OP18-021", L = "ST10-002", deck = (l: string, x: Record<string, number>) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
for (const f of process.argv.slice(2)) { const raw = readFileSync(f); for (const line of (f.endsWith(".gz") ? gunzipSync(raw) : raw).toString().split("\n").filter(Boolean)) {
  const r = JSON.parse(line); if (r.error || !r.moves || ![r.a, r.b].includes(F) || ![r.a, r.b].includes(L)) continue;
  const two = r.swap ? [r.b, r.a] : [r.a, r.b], me: PlayerId = two[0] === F ? "p1" : "p2", foe: PlayerId = me === "p1" ? "p2" : "p1";
  let s = createGame({ gameId: "g", p1: deck(two[0], r.lists[0]), p2: deck(two[1], r.lists[1]), seed: r.seed, startingPlayer: r.start ? "p2" : "p1" } as any) as GameState;
  const ends: number[][] = [], nika: object[] = [], robin: object[] = [], giant: object[] = []; let turn = s.turn;
  for (const m of r.moves) { const who = s.activePlayer, legal = getLegalActions(s, who), a = typeof m === "number" ? legal[m]! : legal.find((x) => x.actionId === m)!; if (!a) throw new Error("another engine");
    const h = who === foe && a.type === "play-card" ? s.players[foe].hand.find((c) => c.instanceId === (a as any).cardInstanceId)?.cardNumber : undefined, was = [dons(s.players[me]), dons(s.players[foe])], x = a as any;
    if (a.type === "activate-counter-event" && who === me && x.sourceCardNumber === "OP09-078") giant.push({ t: s.turn, don: was[0] });
    const t = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
    if (h === "OP05-119") nika.push({ t: s.turn, franky: was[0], luffy: was[1], robin: s.players[foe].hand.filter((c) => c.cardNumber === "EB05-033").length, life: [s.players[me].life.length, s.players[foe].life.length] });
    if (h === "EB05-033") robin.push({ t: s.turn, franky: was[0], luffy: was[1], works: was[0]! - (was[1]!) >= 6 });
    if (t.turn !== turn || t.phase === "finished") { if (s.turnPlayerId === me) { const p = t.players[foe]; ends.push([turn, dons(t.players[me]), dons(p), p.hand.some((c) => c.cardNumber === "OP05-119") ? 1 : 0, p.hand.some((c) => c.cardNumber === "EB05-033") ? 1 : 0]); } turn = t.turn; }
    s = t; }
  process.stdout.write(JSON.stringify({ i: r.i, won: r.w === 0.5 ? null : (r.a === F) === (r.w === 1), first: (r.a === F) === r.first, turns: s.turn, nika, robin, giant, ends }) + "\n"); } }
