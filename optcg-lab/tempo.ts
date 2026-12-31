// tempo.ts GAMES.jsonl: who has the tempo and the pressure, turn by turn. Plays recorded matches of side a again; at the first free choice of every turn writes the network's forecast for a (NET), the power on each table, hands, Life and DON!!; and for each turn what was spent, played and attacked. One JSON line per match.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import { cardRegistry } from "@one-piece-sim/cards";
import { deck } from "./bout.js"; import { Net } from "./net.js"; import { offers } from "./search.js";
const net = await Net.load(process.env.NET!, 1, 32), P = (c: any) => (cardRegistry.get(c.cardNumber) as any).power ?? 0, C = (c: string) => (cardRegistry.get(c) as any).cost ?? 0;
for (const g of readFileSync(process.argv[2]!, "utf8").trim().split("\n").map((l) => JSON.parse(l))) {
  let s = createGame({ gameId: "g", p1: deck(g.a.leader, g.a.cards), p2: deck(g.b.leader, g.b.cards), seed: g.seed ?? g.id, startingPlayer: g.first ? "p2" : "p1" } as any) as GameState, seen = 0, t: any; const T: any[] = [], own = { p1: g.a.cards, p2: g.b.cards };
  for (const x of g.moves) {
    if (s.phase === "main" && !s.pendingEffect && s.activePlayer === s.turnPlayerId && t?.n !== s.turn) { const { d } = offers(s, net, own[s.activePlayer]); const v = d ? (await net.score(d)).value : NaN, q = [s.players.p1, s.players.p2]; t = { n: s.turn, me: s.turnPlayerId === "p1", v: s.activePlayer === "p1" ? v : -v, pow: q.map((p) => p.board.reduce((n, c) => n + P(c), 0) / 1000), chars: q.map((p) => p.board.length), hand: q.map((p) => p.hand.length), life: q.map((p) => p.life.length), don: s.players[s.turnPlayerId].activeDon.length, played: [] as string[], paid: 0, face: 0, board: 0, faceHit: 0, boardHit: 0, foeCards: 0 }; T.push(t); }
    const L = getLegalActions(s, s.activePlayer), a = (typeof x === "number" ? L[x] : findOfferedAction(L, x)) as any; if (!a) throw new Error("other rules " + g.id);
    if (t && a.type === "play-card" && s.activePlayer === s.turnPlayerId) { const c = s.players[s.activePlayer].hand.find((h) => h.instanceId === a.cardInstanceId)!.cardNumber; t.played.push(c); t.paid += C(c); }
    if (t && a.type === "end-turn") t.left = s.players[s.activePlayer].activeDon.length;
    const other = t && s.players[s.turnPlayerId === "p1" ? "p2" : "p1"].hand.length; const turn = s.turn; s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
    if (t && s.turn === turn && s.phase !== "finished") t.foeCards += Math.max(0, other - s.players[s.turnPlayerId === "p1" ? "p2" : "p1"].hand.length);
    for (const e of s.events.slice(seen) as any[]) if (t && e.type === "battle-resolved") { const f = e.targetInstanceId.endsWith("-leader"), hit = e.outcome !== "defended"; t[f ? "face" : "board"]++; if (hit) t[f ? "faceHit" : "boardHit"]++; } seen = s.events.length;
  }
  if (s.turn !== g.turns) throw new Error("not the same end " + g.id); process.stdout.write(JSON.stringify({ id: g.id, first: g.first === 0, won: g.won === 0, T }) + "\n");
}
process.exit(0);
