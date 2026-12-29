// review-test.ts games: the review of games in which one move was made badly on purpose; does it find it? And how many mistakes does it see in the bot's own games?
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net, choose } from "./net.js"; import { META, LEADERS } from "./meta.js"; import { Rng } from "./imagine.js"; import { review } from "./review.js";
const n = Number(process.argv[2] ?? 4), net = await Net.load(process.env.NET ?? process.env.MODEL!, 1, 32), deck = (l: string) => ({ leader: l, cards: Object.entries(META[l]!.list).flatMap(([c, k]) => Array(k as number).fill(c)) });
for (let i = 0; i < n; i++) {
  const r = new Rng(`rev${i}`), two = [0, 1].map(() => LEADERS[r.int(LEADERS.length)]!); let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!), p2: deck(two[1]!), seed: `rev${i}`, startingPlayer: "p1" } as any); const mine: any[] = [], bad: number[] = [];
  for (let k = 0; s.phase !== "finished" && k < 2500; k++) {
    const legal = getLegalActions(s, s.activePlayer); let a = legal[0]!;
    if (legal.length > 1) { const c = await choose(net, observe(s, s.activePlayer, undefined, legal), META[two[s.activePlayer === "p1" ? 0 : 1]!]!.list); a = c.action; if (s.activePlayer === "p1") { if (s.phase === "main" && s.turn > 3 && r.int(12) === 0) { const pass = legal.find((x) => x.type === "pass"); if (pass && a.type !== "pass") { a = pass; bad.push(k); } } mine.push({ index: k, state: s, played: a.actionId }); } }
    s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
  }
  const t = performance.now(), v = await review(net, mine, META[two[0]!]!.list, `rev${i}`);
  console.log(`game ${i}: ${mine.length} choices, winner ${s.winner}, turns ended early on purpose at ${bad.join()}; ${((performance.now() - t) / 1000).toFixed(0)} s, found:`); for (const x of v.slice(0, 5)) console.log(`  #${x.index}${bad.includes(x.index) ? " (planted)" : ""} turn ${x.turn}: ${x.played.action.type} ${(100 * x.played.win).toFixed(0)}% instead of ${x.best.action.type} ${(100 * x.best.win).toFixed(0)}%, cost ${(100 * x.cost).toFixed(1)} ±${(100 * x.margin).toFixed(1)} points (${x.worlds})${x.far ? `, to the end ${(100 * x.far.cost).toFixed(1)} ±${(100 * x.far.margin).toFixed(1)}` : ""}`);
}
process.exit(0);
