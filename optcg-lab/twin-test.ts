// twin-test.ts games: moves merged as copies of one another must really be the same move: played, they must leave tables that look the same to the network.
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net, look, table } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng } from "./imagine.js";
const net = await Net.load(process.env.NET ?? process.env.MODEL!, 1, 32); let choices = 0, fewer = 0, gone = 0, forced = 0, bad = 0; const kinds: Record<string, number> = {};
const deck = (l: string, x: any) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k as number).fill(c)) });
for (let g = 0; g < Number(process.argv[2] ?? 40); g++) {
  const r = new Rng(`twin-${g}`), two = [LEADERS[r.int(10)]!, LEADERS[r.int(10)]!], lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]); let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]), p2: deck(two[1]!, lists[1]), seed: `twin-${g}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any);
  while (s.phase !== "finished") {
    const me = s.activePlayer, own = lists[me === "p1" ? 0 : 1]!, legal = getLegalActions(s, me), t = table(observe(s, me, undefined, legal), net.rows, own, legal); choices++;
    if (t.twin?.size) {
      fewer++; gone += t.twin.size; if (!t.d) forced++;
      const after = (id: string) => { const a = legal.find((x) => x.actionId === id)!, z = applyOfferedAction(s, toGameAction(a, s.revision), a).state; if (z.phase === "finished") return "end"; const l = getLegalActions(z, z.activePlayer), d = look(observe(z, z.activePlayer, undefined, l), l, net.rows), c = (i: number) => (i < 0 ? "" : d.cards[i]!.join()); return JSON.stringify([d.global, d.cards.map((x) => x.join()).sort(), d.options.map((x) => [x[0], x[1], c(x[2]!), c(x[3]!), x.slice(4).join()].join()).sort()]); };
      for (const [a, b] of t.twin) if (r.int(4) === 0 && after(a) !== after(b)) { bad++; const x = legal.find((q) => q.actionId === a)!; kinds[`${x.type} ${x.summary!.slice(0, 80)}`] = (kinds[`${x.type} ${x.summary!.slice(0, 80)}`] ?? 0) + 1; }
    }
    let a = t.off[0]!; if (t.d) { const q = await net.score(t.d); let z = r.unit(), i = 0; while (i < t.off.length - 1 && (z -= q.probs[i]!) > 0) i++; a = t.off[i]!; } s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
  }
}
console.log({ choices, fewer, gone, forced, bad }, kinds); process.exit(bad ? 1 : 0);
