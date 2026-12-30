// blind-test.ts games: choices the network cannot tell apart although they lead to different tables. Whatever is listed here is played at random by the network.
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { prunedActions } from "../../packages/agents/src/scorer/dominance.js";
import { Net, look } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng } from "./imagine.js";
const net = await Net.load(process.env.NET ?? process.env.MODEL!, 1, 32), found: Record<string, [number, number]> = {}; let choices = 0, blind = 0;
const deck = (l: string, x: any) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k as number).fill(c)) });
async function game(g: number) {
  const r = new Rng(`blind-${g}`), two = [LEADERS[g % 10]!, LEADERS[r.int(10)]!], lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]); let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]), p2: deck(two[1]!, lists[1]), seed: `blind-${g}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any);
  while (s.phase !== "finished") {
    const me = s.activePlayer, own = lists[me === "p1" ? 0 : 1]!, legal = getLegalActions(s, me), o = observe(s, me, undefined, legal), pr = prunedActions(o), off = legal.filter((_, i) => !pr.has(i)), t = { off, d: off.length > 1 ? look(o, off, net.rows, own) : undefined }; let a = off[0]!;
    if (t.d) {
      choices++; const c = (i: number) => (i < 0 ? "" : t.d!.cards[i]!.join()), same = new Map<string, number[]>(); t.d.options.forEach((x, i) => { const k = [x[0], x[1], c(x[2]!), c(x[3]!), x.slice(4).join()].join("|"); same.set(k, [...(same.get(k) ?? []), i]); });
      const after = (i: number) => { const b = t.off[i]!, z = applyOfferedAction(s, toGameAction(b, s.revision), b).state, p = (q: any) => JSON.stringify([q.activeDon?.length, q.restedDon?.length, q.hand.map((x: any) => x.cardNumber).sort(), q.board.map((x: any) => [x.cardNumber, x.rested, x.attachedDon?.length]).sort(), q.deck.map((x: any) => x.cardNumber), q.trash.map((x: any) => x.cardNumber).sort(), q.life.map((x: any) => x.cardNumber)]); return p(z.players.p1) + p(z.players.p2) + (z.pendingEffect ? JSON.stringify((z.pendingEffect as any).choice?.kind ?? z.pendingEffect.kind) : ""); };
      for (const g of same.values()) if (g.length > 1 && new Set(g.map(after)).size > 1) { blind++; const b = t.off[g[0]!]! as any, k = `${b.type} ${b.option?.kind ?? ""} ${b.option?.mode ?? ""} ${b.sourceCardNumber ?? ""} "${b.summary.slice(0, 70)}" / "${t.off[g[1]!]!.summary!.slice(0, 70)}"`.replace(/p[12]-[a-z]+-\d+/g, "#"), f = (found[k] ??= [0, 0]); f[0]++; f[1] += g.length; }
      const q = await net.score(t.d); let z = r.unit(), i = 0; while (i < t.off.length - 1 && (z -= q.probs[i]!) > 0) i++; a = t.off[i]!;
    }
    s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
  }
}
const n = Number(process.argv[2] ?? 100); let g = 0; await Promise.all(Array.from({ length: 16 }, async () => { while (g < n) await game(g++); }));
console.log(`${choices} choices, ${blind} (${((100 * blind) / choices).toFixed(1)}%) with moves the network cannot tell apart`); for (const [k, [c, m]] of Object.entries(found).sort((a, b) => b[1][0] - a[1][0]).slice(0, 60)) console.log(`${c} times, ${(m / c).toFixed(1)} alike: ${k}`); process.exit(0);
