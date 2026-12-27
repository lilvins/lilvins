// truth.ts positions playouts [seed]: is the network right about which move is better? The two best-liked moves of a choice are played on from the same imagined positions, to the end of this turn (what the search asks the network) and to the end of the game (what really happens, with both sides played by the network).
// env LEADER=OP15-058 only that leader's choices; TYPE=activate-main only choices whose first or second move is of that type.
import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net } from "./net.js"; import { META, LEADERS } from "./meta.js"; import { FIELD, Rng, imagine, knowledge, listWeights } from "./imagine.js"; import { follow, offers } from "./search.js";
const [N, K, seed = "truth"] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]], net = await Net.load(process.env.NET ?? process.env.MODEL!, 2, 64), only = process.env.LEADER, type = process.env.TYPE;
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length, out: { t: string; l: string; near: number; far: number; se: number; root: number }[] = []; let game = 0;
async function one() {
  while (out.length < N) {
    const r = new Rng(`${seed}-${game++}`), two = [only ?? LEADERS[r.int(10)]!, LEADERS[r.int(10)]!], lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]), deck = (l: string, x: any) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k as number).fill(c)) });
    let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]), p2: deck(two[1]!, lists[1]), seed: `${seed}-${game}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any); const stop = 2 + r.int(12);
    while (s.phase !== "finished") {
      const me = s.activePlayer, i = me === "p1" ? 0 : 1, own = lists[i]!, legal = getLegalActions(s, me), { d, off } = offers(s, net, own); let a = off[0]!;
      if (d) {
        const q = await net.score(d), by = off.map((_, j) => j).sort((x, y) => q.probs[y]! - q.probs[x]!), [x, y] = [off[by[0]!]!, off[by[1]!]!]; a = x;
        if (s.turn >= stop && (!only || i === 0) && s.phase !== "mulligan" && q.probs[by[1]!]! > 0.05 && (!type || x.type === type || y.type === type)) {
          const k = knowledge(s, me, legal), w = listWeights(s.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen), near: number[] = [], far: number[] = [];
          await Promise.all(Array.from({ length: K }, async (_, m) => { const z = imagine(s, me, legal, `${seed}/${s.revision}/${m}`, k, w, net.hands?.guess(q.feat!)), here = getLegalActions(z, me), two = [x, y].map((e) => here.find((f) => f.actionId === e.actionId)!); if (two.some((e) => !e)) return; const [n1, n2, f1, f2] = await Promise.all([follow(net, z, two[0]!, me, own, 1), follow(net, z, two[1]!, me, own, 1), follow(net, z, two[0]!, me, own, 999, 5000), follow(net, z, two[1]!, me, own, 999, 5000)]); near.push(n1 - n2); far.push(f1 - f2); }));
          const f = mean(far), se = Math.sqrt(mean(far.map((v) => (v - f) ** 2)) / far.length); out.push({ t: `${s.phase}: ${x.summary!.slice(0, 60)} (${(100 * q.probs[by[0]!]!).toFixed(0)}%) or ${y.summary!.slice(0, 60)} (${(100 * q.probs[by[1]!]!).toFixed(0)}%)`, l: two[i]!, near: mean(near), far: f, se, root: q.value }); if (process.env.SHOW) console.log(two[i], `turn ${s.turn} win ${(50 + 50 * q.value).toFixed(0)}%`, `network ${(50 * mean(near)).toFixed(1)} truth ${(50 * f).toFixed(1)} ±${(98 * se).toFixed(1)}`, out.at(-1)!.t); break;
        }
      }
      s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
    }
  }
}
await Promise.all(Array.from({ length: 4 }, one)); const n = out.length, sum = (f: (x: (typeof out)[0]) => number) => out.reduce((a, x) => a + f(x), 0);
// Points of win rate. The noise of the playouts is taken off the spread of the truth.
const vn = sum((x) => x.near ** 2) / n, vf = sum((x) => x.far ** 2 - x.se ** 2) / n, c = sum((x) => x.near * x.far) / n; console.log(`${n} choices, ${K} playouts: the two moves differ by ${(50 * Math.sqrt(vn)).toFixed(1)} points for the network, ${(50 * Math.sqrt(Math.max(vf, 0))).toFixed(1)} in truth; agreement ${(c / Math.sqrt(vn * Math.max(vf, 1e-9))).toFixed(2)}`);
console.log(`playing the network's first choice ${(50 * sum((x) => x.far) / n).toFixed(2)} points better than its second; the one that looks better at the end of the turn: ${(50 * sum((x) => Math.sign(x.near) * x.far) / n).toFixed(2)}`); process.exit(0);
