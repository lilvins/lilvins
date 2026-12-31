// curva-forte.ts FILE.jsonl [...] : the matches of sfida.ts kept with DIARY=1, told as `LOG=1 starve.ts` tells its own, so that curve.py and cardini.py read them: for both sides the opening hand kept (`o`) and what was put in play in each own turn (`c`: Characters from hand or by an effect, Events and Stages from hand). These are matches of the strongest bot, not of the network alone. `face` and `board`: attacks at the Leader and at the Characters in each own turn. A match that does not end as it was written is left out and counted.
import { readFileSync } from "node:fs"; import { gunzipSync } from "node:zlib";
import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
type List = Record<string, number>; const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) }); let bad = 0, n = 0;
for (const f of process.argv.slice(2)) for (const line of (f.endsWith(".gz") ? gunzipSync(readFileSync(f)) : readFileSync(f)).toString().split("\n")) {
  let r: any; try { r = JSON.parse(line); } catch { continue; } if (!r.moves) continue; const two = r.swap ? [r.b, r.a] : [r.a, r.b];
  try {
    let s = createGame({ gameId: "g", p1: deck(two[0], r.lists[0]), p2: deck(two[1], r.lists[1]), seed: r.seed, startingPlayer: r.start ? "p2" : "p1" } as any) as GameState; const o: string[][] = [], c: string[][][] = [[], []], face: number[][] = [[], []], board: number[][] = [[], []];
    for (const m of r.moves) {
      const L = getLegalActions(s, s.activePlayer) as any[], a = typeof m === "number" ? L[m] : L.find((x) => x.actionId === m), me = s.activePlayer, on = s.turnPlayerId, k = on === "p1" ? 0 : 1, own = (s.turn + 1) >> 1, was = new Set(s.players[on].board.map((x) => x.instanceId)), hand = s.players[me].hand.find((h) => h.instanceId === (a.cardInstanceId ?? a.sourceInstanceId)), phase = s.phase;
      const z = applyOfferedAction(s, toGameAction(a, s.revision), a).state; if (phase === "mulligan" && z.phase !== "mulligan") for (const p of ["p1", "p2"] as const) o.push(z.players[p].hand.map((x) => x.cardNumber).sort());
      if (phase !== "mulligan" && s.turn > 0) { while (c[k]!.length < own) { c[k]!.push([]); face[k]!.push(0); board[k]!.push(0); } const put = c[k]![own - 1]!; if (z.turn === s.turn) for (const x of z.players[on].board) if (!was.has(x.instanceId)) put.push(x.cardNumber); if (me === on && hand && phase === "main" && !s.pendingEffect && (a.type === "play-card" || a.type === "activate-main") && !z.players[on].board.some((x) => x.instanceId === hand.instanceId)) put.push(hand.cardNumber); if (a.type === "attack") (String(a.targetInstanceId).endsWith("-leader") ? face : board)[k]![own - 1]!++; }
      s = z;
    }
    const w = s.winner === null || s.phase !== "finished" ? 0.5 : s.winner === "p1" ? 1 : 0; if (w !== (r.swap ? 1 - r.w : r.w)) { bad++; continue; } n++;
    console.log(JSON.stringify({ i: (r.i >> 2) * 4 + r.swap * 2 + r.start, h: two[0], f: two[1], first: !r.start, w, turns: s.turn, o, c, face, board }));
  } catch { bad++; }
}
process.stderr.write(`${n} matches, ${bad} that do not come out as written\n`); await new Promise((ok) => process.stdout.write("", ok as any)); process.exit(0);
