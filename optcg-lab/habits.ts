// habits.ts games [LEADER]: how each leader's side uses its cards when the network plays itself: of the turns that begin with the card in hand, in how many is it played; of the games in which it was in hand, in how many was it ever played. Also wins with and without it on the table.
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { cardRegistry } from "@one-piece-sim/cards"; import { Net, choose } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng } from "./imagine.js";
const net = await Net.load(process.env.NET ?? process.env.MODEL!, 2, 64), N = Number(process.argv[2] ?? 100), only = process.argv[3]; type C = { held: number; used: number; gHeld: number; gUsed: number; wUsed: number; wNot: number }; const by: Record<string, Record<string, C>> = {}, don: Record<string, Record<number, [number, number]>> = {}, res: Record<string, [number, number]> = {};
const deck = (l: string, x: any) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k as number).fill(c)) });
async function game(g: number) {
  const r = new Rng(`habits-${g}`), two = [only ?? LEADERS[g % 10]!, LEADERS[r.int(10)]!], lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]); let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]), p2: deck(two[1]!, lists[1]), seed: `habits-${g}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any), turn = -1;
  const held = [new Set<string>(), new Set<string>()], used = [new Set<string>(), new Set<string>()]; let start = new Set<string>(), done = new Set<string>(); const c = (p: number, n: string) => ((by[two[p]!] ??= {})[n] ??= { held: 0, used: 0, gHeld: 0, gUsed: 0, wUsed: 0, wNot: 0 });
  while (s.phase !== "finished") {
    const p = s.activePlayer === "p1" ? 0 : 1, legal = getLegalActions(s, s.activePlayer);
    if (s.phase === "main" && s.turn !== turn && s.turnPlayerId === s.activePlayer) { turn = s.turn; const x = s.players[s.activePlayer] as any; start = new Set(x.hand.map((y: any) => y.cardNumber)); done = new Set(); for (const n of start) { c(p, n).held++; held[p]!.add(n); } const d = ((don[two[p]!] ??= {})[Math.ceil(turn / 2)] ??= [0, 0]); d[0] += x.activeDon.length; d[1]++; }
    const a = legal.length === 1 ? legal[0]! : (await choose(net, observe(s, s.activePlayer, undefined, legal), lists[p]!)).action;
    const n = a.type === "play-card" ? (s.players[s.activePlayer] as any).hand.find((y: any) => y.instanceId === a.cardInstanceId)?.cardNumber : a.type === "activate-main" ? a.sourceCardNumber : undefined; if (n) { used[p]!.add(n); if (start.has(n) && !done.has(n)) { done.add(n); c(p, n).used++; } }
    s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
  }
  for (const p of [0, 1]) { const w = s.winner === (p ? "p2" : "p1") ? 1 : 0, x = (res[two[p]!] ??= [0, 0]); x[0] += w; x[1]++; for (const n of held[p]!) { const k = c(p, n); k.gHeld++; if (used[p]!.has(n)) { k.gUsed++; k.wUsed += w; } else k.wNot += w; } }
}
let g = 0; await Promise.all(Array.from({ length: 48 }, async () => { while (g < N) await game(g++); })); const pc = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-");
for (const l of only ? [only] : LEADERS) {
  console.log(`\n${l} wins ${pc(...res[l]!)} of ${res[l]![1]} | active DON!! as the main phase begins, own turn 1..8: ${Array.from({ length: 8 }, (_, i) => (don[l]?.[i + 1] ? (don[l]![i + 1]![0] / don[l]![i + 1]![1]).toFixed(1) : "-")).join(" ")}`);
  console.log(Object.entries(by[l] ?? {}).filter(([, x]) => x.gHeld >= 12 * (N / 400)).sort((a, b) => a[1].gUsed / a[1].gHeld - b[1].gUsed / b[1].gHeld).map(([n, x]) => { const d = cardRegistry.get(n) as any; return `  ${n} ${d.name.slice(0, 26)} (${d.category[0]}${d.cost ?? ""}): ever played ${pc(x.gUsed, x.gHeld)} of ${x.gHeld} games, ${pc(x.used, x.held)} of turns; wins ${pc(x.wUsed, x.gUsed)} with, ${pc(x.wNot, x.gHeld - x.gUsed)} without`; }).join("\n"));
}
process.exit(0);
