// watch.ts LEADER FOE seed: a game of the network against itself, the choices of LEADER's side written out with their odds.
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net, choose } from "./net.js"; import { META } from "./meta.js";
const [A, B, seed = "w1", first = "p1"] = process.argv.slice(2) as [string, string, string?, string?], net = await Net.load(process.env.NET ?? process.env.MODEL!, 1, 32), deck = (l: string) => ({ leader: l, cards: Object.entries(META[l]!.list).flatMap(([c, k]) => Array(k as number).fill(c)) });
let s: GameState = createGame({ gameId: "g", p1: deck(A), p2: deck(B), seed, startingPlayer: first } as any), turn = -1; const both = !!process.env.BOTH;
while (s.phase !== "finished") {
  const legal = getLegalActions(s, s.activePlayer), me = s.activePlayer; let a = legal[0]!, t = "";
  if (legal.length > 1) { const c = await choose(net, observe(s, me, undefined, legal), META[me === "p1" ? A : B]!.list); a = c.action; if (c.score) t = [...c.score.probs].map((p, i) => [p, c.offered[i]!] as const).filter(([p, x]) => x.actionId !== a.actionId && p > 0.05).sort((x, y) => y[0] - x[0]).slice(0, 3).map(([p, x]) => `${(100 * p).toFixed(0)}% ${x.summary!.slice(0, 70)}`).join(" | "), t = `(win ${(50 + 50 * c.score.value).toFixed(0)}%, ${(100 * Math.max(...c.score.probs)).toFixed(0)}%) ${t ? "else " + t : ""}`; }
  if (s.turn !== turn) { turn = s.turn; const d = (p: "p1" | "p2") => { const x = s.players[p] as any; return `${p} life ${x.life.length} hand ${x.hand.map((c: any) => c.cardNumber).join(",")} don ${x.activeDon.length}+${x.restedDon.length} board ${x.board.map((c: any) => c.cardNumber + (c.rested ? "r" : "")).join(",")}`; }; console.log(`\n== turn ${turn}, ${s.turnPlayerId}'s | ${d("p1")} | ${d("p2")}`); }
  if (me === "p1" || both) console.log(`${me} ${s.phase}: ${a.summary!.slice(0, 150)} ${t}`); s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
}
console.log("winner", s.winner); process.exit(0);
