// puzzle-bot.ts : positions for "Batti il bot". The strongest bot plays whole matches against itself; a turn of p1 near the end is kept if, from there, the bot in our seat beats the bot in theirs at least once: `won` of `of` says how hard it is.
// One line per position: { config, actions (the match so far), turn, won, of }. env NET, SHARD, SALT, FOR=seconds, ROLLS (10). The person's seat is always p1.
import { readFileSync } from "node:fs"; import { createGame, findOfferedAction, getLegalActions, type GameState } from "@one-piece-sim/engine-core"; import { resolveMatchDecks } from "@one-piece-sim/decks"; import type { PlayerId } from "@one-piece-sim/protocol";
import { Net } from "./net.js"; import { Rng } from "./imagine.js"; import { pilotOf, STRONG, type List } from "./bout.js"; import { Planner } from "./plan.js"; import { advance } from "./memory.js";
const field = JSON.parse(readFileSync(process.env.LAB_HOME + "/field.json", "utf8")) as Record<string, [number, List][]>, name = `bot-${process.env.SALT ?? ""}-${process.env.SHARD ?? 0}`, r = new Rng(name), net = await Net.load(process.env.NET!, 1, 32), end = Date.now() + Number(process.env.FOR ?? 60) * 1000, ROLLS = Number(process.env.ROLLS ?? 10), tried = process.env.TRIED ? new Set(JSON.parse(readFileSync(process.env.TRIED, "utf8"))) : null;
const TOP = Object.keys(field).slice(0, 26), draw = (): { leader: string; cards: List } => { for (;;) { const leader = TOP[r.int(TOP.length)]!, L = field[leader]!, cards = L[r.int(Math.min(8, L.length))]![1]; if (!tried || Object.keys(cards).every((c) => tried.has(c))) return { leader, cards }; } };
const start = (c: any) => createGame({ gameId: "g-1", ...resolveMatchDecks(c), seed: c.seed, startingPlayer: c.startingPlayer } as any) as GameState;
/** Plays on from `s`; `seed` makes the two bots' own dice. */
async function on(c: any, s: GameState, seed: string, keep?: { actions: string[]; states: GameState[] }): Promise<GameState> {
  const heads = { p1: new Planner(net, c.p1CustomDeck.cards, pilotOf(STRONG)), p2: new Planner(net, c.p2CustomDeck.cards, pilotOf(STRONG)) };
  for (let k = 0; s.phase !== "finished" && k < 1500; k++) { const me: PlayerId = s.activePlayer, L = getLegalActions(s, me), x = L.length > 1 ? await heads[me].choose(s, `${seed}/${me}`, undefined, L) : L[0]!; keep?.states.push(s); keep?.actions.push(x.actionId); s = advance(s, x); }
  return s;
}
let next = 0; const work = async () => { for (let g = next++; Date.now() < end; g = next++) {
  const a = draw(), b = draw(), config = { p1Deck: "custom", p2Deck: "custom", p1CustomDeck: { id: "a", name: "a", ...a }, p2CustomDeck: { id: "b", name: "b", ...b }, seed: `${name}-${g}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any, log = { actions: [] as string[], states: [] as GameState[] };
  const last = await on(config, start(config), `${name}-${g}/x`, log), turns = [...new Set(log.states.map((s) => s.turn))], opens = turns.flatMap((t) => { const i = log.states.findIndex((s) => s.turn === t && s.phase === "main" && !s.pendingEffect && !s.activeAttack && s.turnPlayerId === "p1" && s.activePlayer === "p1"); return i > 0 && t >= 7 && t < last.turn - 1 ? [i] : []; });
  for (const i of opens.slice(-2)) { // its last two turns but one
    const s = log.states[i]!; const roll = async (from: number, n: number) => (await Promise.all(Array.from({ length: n }, (_, k) => on(config, s, `${name}-${g}/${i}/r${from + k}`)))).filter((e) => e.winner === "p1").length; // side by side: the network works in bigger batches
    let won = await roll(0, 4), of = 4; if (won > 0 && won < 4) { won += await roll(4, ROLLS - 4); of = ROLLS; }
    console.error(`${name}-${g} ${a.leader} v ${b.leader} turn ${s.turn}/${last.turn}: ${won}/${of}`); if (won) console.log(JSON.stringify({ config, actions: log.actions.slice(0, i), turn: s.turn, won, of, life: [s.players.p1.life.length, s.players.p2.life.length] }));
  }
} };
await Promise.all(Array.from({ length: Number(process.env.SIDE ?? 2) }, work)); process.exit(0);
