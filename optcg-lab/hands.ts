// hands.ts games out.bin [seed]: what the opponent really held, next to what the player could see: data for hands.py. The real cards are only ever used as the answers to learn from.
// Row: 256 numbers of the network, hidden cards in all, how many of them are in hand, then for each hidden card its row in the network's list, negative (-1 - row) when it is in hand; padded to 60.
import { closeSync, openSync, writeSync } from "node:fs";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net, table } from "./net.js"; import { META, LEADERS } from "./meta.js"; import { FIELD, Rng, knowledge } from "./imagine.js";
const [games, out, seed = "hands"] = process.argv.slice(2) as [string, string, string?], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], every = Number(process.env.EVERY ?? 6);
const net = await Net.load(process.env.NET ?? process.env.MODEL!, 1, 32), f = openSync(out, "w"); let rows = 0;
async function play(i: number) {
  const r = new Rng(`${seed}-${i}`), two = [0, 1].map(() => LEADERS[r.int(LEADERS.length)]!), lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]), deck = (l: string, x: any) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k as number).fill(c)) });
  let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]), p2: deck(two[1]!, lists[1]), seed: `${seed}-${i}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any);
  for (let k = 0; s.phase !== "finished" && k < 2500; k++) {
    const me = s.activePlayer, legal = getLegalActions(s, me), o = observe(s, me, undefined, legal), { d, off } = table(o, net.rows, lists[me === "p1" ? 0 : 1]!, legal); let a = off[0]!;
    if (d) {
      const q = await net.score(d); let pick = 0, z = r.unit(); while (pick < off.length - 1 && (z -= q.probs[pick]!) > 0) pick++; a = off[pick]!;
      if (r.int(every) === 0 && s.phase !== "mulligan") {
        const foe = s.players[me === "p1" ? "p2" : "p1"], known = knowledge(s, me, legal).id, hid = (cs: readonly any[]) => cs.filter((c) => !known.has(c.instanceId)).map((c) => net.rows.get(c.cardNumber) ?? net.rows.size), h = hid(foe.hand), rest = [...hid(foe.deck), ...hid(foe.life)];
        if (h.length && rest.length && h.length + rest.length <= 60) { const x = new Float32Array(256 + 2 + 60); x.set(q.feat!); x[256] = h.length + rest.length; x[257] = h.length; [...h.map((c) => -1 - c), ...rest].forEach((c, j) => (x[258 + j] = c)); writeSync(f, new Uint8Array(x.buffer)); rows++; }
      }
    }
    s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
  }
}
const todo = Array.from({ length: Number(games) }, (_, i) => i).filter((i) => i % of === sh); await Promise.all(Array.from({ length: 16 }, async () => { for (let i; (i = todo.shift()) !== undefined; ) await play(i); })); closeSync(f); console.log(rows);
