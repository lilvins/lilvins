// piano-test.ts checks [seed]: rule 1 for the bot that plans whole turns, with every option on (PILOT, a second network as judge in EYE). At choices taken by chance the cards the player cannot see (the other hand, both decks, Life) are dealt again at random:
// ONLY=mulligan|defence|"own turn" asks only there. The bot, asked the same question in the two positions, must give the same answer, down to every imagined position it asked the network about. Exit 1 if anything differs, or if too few of the hidden cards were moved to mean something.
import { createGame, getLegalActions, observe, type GameState } from "@one-piece-sim/engine-core"; import { advance } from "./memory.js"; import { redeal } from "./hidden.js";
import { Net, table } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng } from "./imagine.js"; import { PLAN, Planner, type PlanOptions } from "./plan.js";
const want = Number(process.argv[2] ?? 24), seed = process.argv[3] ?? "piano", [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32), eye = process.env.EYE ? await Net.load(process.env.EYE, 1, 32) : net;
const opt = { ...PLAN, ...Object.fromEntries((process.env.PILOT ?? "ways=8,sure=0.97,carry=1,late=4,proof=4,grow=6,open=3,effect=3,gworlds=6,gturns=2").split(",").map((x) => { const [k, v] = x.split("="); if (!(k! in PLAN)) throw new Error(`no option ${k}`); return [k, Number(v)]; })) } as PlanOptions;
const deck = (l: string, x: Record<string, number>) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) }), hidden = (s: GameState, p: "p1" | "p2") => { const q = s.players[p === "p1" ? "p2" : "p1"], c = (x: any[]) => x.map((y) => y.cardNumber).join(); return `${c(q.hand)}|${c(q.deck)}|${c(q.life)}|${c(s.players[p].deck)}|${c(s.players[p].life)}`; };
let checked = 0, moved = 0; const wrong: string[] = [], kinds: Record<string, number> = {};
for (let g = sh; checked < want / of; g += of) {
  const r = new Rng(`${seed}#${g}`), two = [LEADERS[r.int(10)]!, LEADERS[r.int(10)]!], lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]); let s = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: `${seed}-${g}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any) as GameState;
  for (let k = 0, had = 0; s.phase !== "finished" && had < 4; k++) {
    const me = s.activePlayer, L = getLegalActions(s, me), own = lists[me === "p1" ? 0 : 1]!; if (L.length === 1) { s = advance(s, L[0]!); continue; }
    const { d, off } = table(observe(s, me, undefined, L), net.rows, own, L), v = d && (await net.score(d)), top = v ? off[v.probs.indexOf(Math.max(...v.probs))]! : off[0]!, where = s.phase === "mulligan" ? "mulligan" : s.turnPlayerId === me ? "own turn" : "defence", open = v && Math.max(...v.probs) < 0.9;
    if (process.env.ONLY ? where === process.env.ONLY : where === "mulligan" ? r.unit() < 0.25 : open && r.unit() < 0.12) {
      const ask = async (z: GameState) => { const asked: string[] = [], spy = (n: Net) => ({ rows: n.rows, hands: n.hands, score: (x: any) => { asked.push(JSON.stringify(x)); return n.score(x); } }), a = await new Planner({ ...spy(net), eye: spy(eye) } as any, own, opt).choose(z, `${seed}/${g}/${k}`, undefined, getLegalActions(z, me)); return [a.actionId, asked.sort()] as const; };
      const z = redeal(s, me, L, `${seed}/${g}/${k}/deal`), [a, qa] = await ask(s), [b, qb] = await ask(z); checked++; had++; kinds[where] = (kinds[where] ?? 0) + 1; if (hidden(s, me) !== hidden(z, me)) moved++;
      if (a !== b || qa.length !== qb.length || qa.some((x, i) => x !== qb[i])) wrong.push(`game ${g} move ${k}, ${where}: ${a} / ${b}, ${qa.length} and ${qb.length} questions`);
    }
    s = advance(s, top);
  }
}
console.log(JSON.stringify({ checked, moved, kinds, wrong })); process.exit(wrong.length || moved < checked * 0.9 ? 1 : 0);
