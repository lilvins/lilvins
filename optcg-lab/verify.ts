// verify.ts games seed [sim|FILE.json]: the analysis against a slower and surer judge. For each game the old analysis (review-old.ts: `git show 324af3b:optcg-lab/review.ts`, put beside the others in the checkout) and the new one say what the mistakes were;
// then every choice named by either, and a few named by neither, is judged again in new positions, the best turn after each move, played to the END of the game. One JSON line per choice; SHARD=i/n plays a part. `weight`: how many choices of the game a line stands for.
import { readFileSync } from "node:fs";
import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import { resolveMatchDecks } from "@one-piece-sim/decks"; import type { PlayerId } from "@one-piece-sim/protocol";
import { Net, choose, table } from "./net.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng } from "./imagine.js"; import { PLAN as MIND, Planner } from "./plan.js"; import { PLAN, judge, review, type Choice } from "./review.js";
const OLD: any = await import("./review-old.js" as string), [N, seed, from = "sim"] = [Number(process.argv[2]), process.argv[3]!, process.argv[4]], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], W = Number(process.env.WORLDS ?? 200), EXTRA = Number(process.env.EXTRA ?? 4), net = await Net.load(process.env.NET!, 1, 32);
type List = Record<string, number>; const step = (s: GameState, a: any) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
interface Game { name: string; mine: Choice[]; own: List; bad: number[] }
/** A stand-in for a person: whole turns planned with the best bot, or the network's odds with some free choice; now and then a turn is ended early on purpose. */
async function sim(i: number): Promise<Game> {
  const r = new Rng(`${seed}#${i}`), two = [0, 1].map(() => LEADERS[r.int(10)]!), lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]), deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) }), mine: Choice[] = [], bad: number[] = [], planner = i % 2 ? undefined : new Planner(net, lists[0]!, { ...MIND, ways: 12, second: 2, third: 4 });
  let s = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: `${seed}-${i}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any) as GameState;
  for (let k = 0; s.phase !== "finished" && k < 2500; k++) {
    const legal = getLegalActions(s, s.activePlayer); let a = legal[0]!;
    if (legal.length > 1) { if (s.activePlayer === "p2") a = (await choose(net, observe(s, "p2", undefined, legal), lists[1]!)).action; else {
      if (planner) a = await planner.choose(s, `${seed}/${i}/person`, undefined, legal); else { const { d, off } = table(observe(s, "p1", undefined, legal), net.rows, lists[0]!, legal); a = off[0]!; if (d) { const p = [...(await net.score(d)).probs].map((x) => x ** (r.int(5) ? 3 : 0.5)); let z = r.unit() * p.reduce((q, x) => q + x, 0), j = 0; while (j < p.length - 1 && (z -= p[j]!) > 0) j++; a = off[j]!; } }
      if (s.phase === "main" && !s.pendingEffect && s.turn > 3 && a.type !== "pass" && r.int(20) === 0) { const pass = legal.find((x) => x.type === "pass"); if (pass) { a = pass; bad.push(k); } } mine.push({ index: k, state: s, played: a.actionId }); } }
    s = step(s, a);
  }
  return { mine, own: lists[0]!, bad, name: `${seed}#${i}` };
}
function real(i: number): Game { const g = JSON.parse(readFileSync(from!, "utf8")).games[i], c = g.save.config, me: PlayerId = g.me; let s = createGame({ gameId: "g-1", ...resolveMatchDecks(c), seed: c.seed, startingPlayer: c.startingPlayer } as any) as GameState; const mine: Choice[] = [];
  g.save.actions.forEach((id: string, index: number) => { const legal = getLegalActions(s, s.activePlayer), a = findOfferedAction(legal, id)!; if (s.activePlayer === me && legal.length > 1) mine.push({ index, state: s, played: id }); s = step(s, a); }); return { mine, own: c[`${me}CustomDeck`].cards as List, bad: [], name: g.at }; }
const say = (x: any) => x && { cost: x.cost, margin: x.margin, best: x.best.action.summary ?? x.best.action.actionId, rest: x.best.rest, his: x.played.rest, far: x.far };
for (let i = sh; i < N; i += of) {
  const g = from === "sim" ? await sim(i) : real(i), mine = g.mine, hand = (x: Choice) => x.state.phase === "mulligan", t0 = performance.now(), some = mine.filter((x) => !hand(x)), old = await OLD.review(net, some, g.own, `${seed}/${g.name}/old`), t1 = performance.now(), fresh = await review(net, some, g.own, `${seed}/${g.name}/new`, { ...PLAN, far: { ...PLAN.far, time: Infinity } }), t2 = performance.now();
  const has = (v: any[], x: Choice) => v.find((y) => y.index === x.index), named = some.filter((x) => has(old, x) || has(fresh, x) || g.bad.includes(x.index)), r = new Rng(`${seed}/${g.name}/extra`), others: Choice[] = []; let left = 0;
  for (const x of r.shuffle(some.filter((y) => !named.includes(y)))) { const { d } = table(observe(x.state, x.state.activePlayer), net.rows, g.own); if (!d) continue; const p = (await net.score(d)).probs; if (Math.max(...p) > 0.97) continue; left++; if (others.length < EXTRA) others.push(x); }
  console.log(JSON.stringify({ game: g.name, choices: some.length, bad: g.bad, old: old.length, fresh: fresh.length, secs: [t1 - t0, t2 - t1].map((x) => Math.round(x / 1000)) }));
  for (const x of [...named, ...others]) { const v = await judge(net, some, some.indexOf(x), g.own, `${seed}/${g.name}/truth`, { moves: 4, pick: 24, first: 3, price: W, turns: Infinity }); if (!v) continue; console.log(JSON.stringify({ game: g.name, index: x.index, turn: x.state.turn, phase: x.state.phase, bad: g.bad.includes(x.index), weight: named.includes(x) ? 1 : left / others.length, played: (v.played.action as any).summary, truth: say(v), old: say(has(old, x)), fresh: say(has(fresh, x)) })); }
}
process.exit(0);
