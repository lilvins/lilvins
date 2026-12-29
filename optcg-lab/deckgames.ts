// deckgames.ts: a worker of decks.py. Reads one JSON order per line and answers with one line of results.
// order: {net, foe?, leader, lists: [[50 card numbers], ...], from, to, prefix, field?}. Opponents are the ten Leaders of META, weighted by share.json; with field "world" they are the bots of world/bots.json, all alike, and the answer names the bot by its place there. Game i has the same opponent, opponent's list, starting player and shuffles for every list:
// lists that differ in few places (same card in the same place otherwise) draw nearly the same cards, so their difference shows with far fewer games.
import { createInterface } from "node:readline";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { readFileSync } from "node:fs";
import { Net, choose } from "./net.js";
import { LEADERS } from "./meta.js";
import { FIELD, Rng } from "./imagine.js";
type List = Record<string, number>;
const SHARE: Record<string, number> = JSON.parse(readFileSync(process.env.LAB_HOME + "/share.json", "utf8")), par = Number(process.env.PAR ?? 32);
const count = (x: string[]) => x.reduce<List>((a, c) => ((a[c] = (a[c] ?? 0) + 1), a), {}), spread = (x: List) => Object.entries(x).flatMap(([c, k]) => Array(k).fill(c) as string[]);
let bots: { leader: string; list: number }[] | undefined; const world = () => (bots ??= JSON.parse(readFileSync(process.env.LAB_HOME + "/world/bots.json", "utf8")).bots as { leader: string; list: number }[]);
const nets = new Map<string, Net>(), load = async (d: string) => { if (!nets.has(d)) nets.set(d, await Net.load(d, 1, 32)); return nets.get(d)!; };
const draw = <T>(r: Rng, xs: readonly T[], w: (x: T) => number) => { let u = r.unit() * xs.reduce((a, x) => a + w(x), 0); for (const x of xs) if ((u -= w(x)) < 0) return x; return xs[xs.length - 1]!; };
async function game(o: any, me: Net, foe: Net, list: string[], own: List, i: number): Promise<[number, number]> {
  const r = new Rng(`${o.prefix}#${i >> 1}`), bot = o.field === "world" ? r.int(world().length) : -1, lead = bot < 0 ? draw(r, LEADERS, (l) => SHARE[l] ?? 0) : world()[bot]!.leader, F = FIELD[lead]!, theirs = bot < 0 ? draw(r, F, (x) => x[0])[1] : F[world()[bot]!.list % F.length]![1];
  let s: GameState = createGame({ gameId: "g", p1: { leader: o.leader, cards: list }, p2: { leader: lead, cards: spread(theirs) }, seed: `${o.prefix}-${i >> 1}`, startingPlayer: i & 1 ? "p2" : "p1" } as any);
  if (!s.pendingEffect) for (const p of ["p1", "p2"] as const) if (s.players[p].hand.length !== 5) throw new Error(`${p} starts with ${s.players[p].hand.length} cards in hand`); // happened once, and the results looked plausible
  for (let k = 0; s.phase !== "finished" && k < 3000; k++) {
    const p = s.activePlayer, legal = getLegalActions(s, p), a = legal.length === 1 ? legal[0]! : (await choose(p === "p1" ? me : foe, observe(s, p, undefined, legal), p === "p1" ? own : theirs)).action, m = legal.find((x) => x.actionId === a.actionId)!;
    s = applyOfferedAction(s, toGameAction(m, s.revision), m).state;
  }
  return [bot < 0 ? LEADERS.indexOf(lead) : bot, s.winner === "p1" ? 1 : s.winner === "p2" ? 0 : 0.5];
}
for await (const line of createInterface({ input: process.stdin })) {
  const o = JSON.parse(line), me = await load(o.net), foe = await load(o.foe ?? o.net), out: number[][] = [], owns = o.lists.map(count), todo: [number, number][] = [];
  for (let i = o.from; i < o.to; i++) for (let l = 0; l < o.lists.length; l++) todo.push([l, i]);
  let at = 0; await Promise.all(Array.from({ length: par }, async () => { while (at < todo.length) { const [l, i] = todo[at++]!; out.push([l, i, ...(await game(o, me, foe, o.lists[l], owns[l], i))]); } }));
  console.log(JSON.stringify(out));
}
