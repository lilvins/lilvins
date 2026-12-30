// match.ts BOT_A BOT_B games [seed prefix]: A vs B, Rocks vs Buggy. Blocks of 4 games share the shuffles: A plays each deck, first and second.
// bots: random | rules (open-optcg's hand-written agent) | net (open-optcg's trained network) | rust:SPEC (a bot of our Rust engine, e.g. rust:weights/best.tsv). SHARD=i/n plays a part; prints one JSON line.
import { applyOfferedAction, createGame, getLegalActions, observe, ruleChecks, toGameAction, simulateAction, seedRng, nextInt } from "@one-piece-sim/engine-core";
import { RegistryRulesAgent, acceptsSimulator } from "@one-piece-sim/agents/local";
import { cards } from "@one-piece-sim/cards";
import { Net, choose } from "./net.js";
import { LISTS } from "./lists.js";
import { Control } from "./control.js";
import { Follower, Gap } from "./follow.js";
import { RustBot } from "./rust.js";
const [A, B, n0, prefix = "eval"] = process.argv.slice(2) as [string, string, string, string?];
if (A.startsWith("rust:") || B.startsWith("rust:")) ruleChecks.everyChoice = false; // the Rust bots know only the rules of phase 1
const [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], n = Number(n0), par = Number(process.env.PAR ?? 16);
const net = A === "net" || B === "net" ? await Net.load(process.env.MODEL!, 1) : undefined;
const wins: Record<string, [number, number]> = {}; let decisions = 0, unfinished = 0, turns = 0, asked = 0, lost = 0, broken = 0; const t0 = performance.now();
const tables: Control[] = [];
/** Same mulligan rule as `mulligan` in bots.rs (the control only joins once the hands are kept). */
const keep = (s: any, legal: any[]) => {
  const m = s.players[s.activePlayer], h = m.hand.map((c: any) => cards.require(c.cardNumber)), has = (...x: string[]) => h.some((d: any) => x.includes(d.cardNumber));
  const again = m.leaderCardNumber === "OP17-039" ? !h.some((d: any) => d.category === "character" && (d.cost ?? 0) <= 3)
    : !(has("OP09-056", "OP09-057") || has("EB05-021") && h.some((d: any) => d.category === "character" && d.types.includes("Cross Guild") && d.cardNumber !== "EB05-021"));
  return legal.find((a) => a.decision === (again ? "mulligan" : "keep")) ?? legal[0];
};
async function play(i: number) {
  const names = i & 1 ? ["BUGGY", "ROCKS"] : ["ROCKS", "BUGGY"], first = (i >> 1) & 1, seed = `${prefix}-${i >> 2}`, L = names.map((x) => LISTS[x]!);
  const deck = L.map((l) => ({ leader: l.leader, cards: Object.entries(l.cards).flatMap(([c, k]) => Array(k).fill(c)) }));
  let s: any = createGame({ gameId: "g", p1: deck[0], p2: deck[1], seed, startingPlayer: first ? "p2" : "p1" } as any), rng = seedRng(`${seed}-${i}`), steps = 0;
  const kind = [A, B], rules = kind.map((k, j) => (k === "rules" ? new RegistryRulesAgent(L[j]!.leader) : undefined));
  const f = kind.some((k) => k.startsWith("rust:")) ? new Follower(tables.pop() ?? new Control()) : undefined; let on = false;
  const rust = kind.map((k) => (k.startsWith("rust:") ? new RustBot(f!, k.slice(5)) : undefined));
  try {
  while (s.phase !== "finished" && steps++ < 3000) {
    const seat = s.activePlayer, p = seat === "p1" ? 0 : 1, legal = getLegalActions(s, seat); let id: string, given: any;
    if (f && s.phase !== "mulligan") { if (!on) { on = true; await f.start(s); } await f.check(s, legal); }
    if (kind[p] === "random") { const c = nextInt(rng, legal.length); rng = c.state; id = legal[c.value]!.actionId; }
    else if (rust[p]) { given = on ? await rust[p]!.choose(s, legal) : keep(s, legal); id = given.actionId; }
    else {
      const o = observe(s, seat, undefined, legal);
      if (kind[p] === "net") id = (await choose(net!, o, L[p]!.cards)).action.actionId;
      else { const b = rules[p]!, now = s; if (acceptsSimulator(b)) b.useSimulator((a: string) => simulateAction(now, a, seat, legal)); id = (await b.chooseAction(o)).actionId; }
    }
    const a = given ?? legal.find((x) => x.actionId === id); if (!a) throw new Error(`illegal move ${id}`);
    if (f && on) await f.move(s, a, legal);
    s = applyOfferedAction(s, toGameAction(a, s.revision), a).state; decisions++;
  }
  } catch (e) { if (!(e instanceof Gap)) throw e; broken++; console.error(`game ${i}: ${e.message}`.slice(0, 400)); return; } finally { if (f) tables.push(f.c); for (const b of rust) if (b) { asked += b.asked; lost += b.lost; } }
  turns += s.turn; if (s.phase !== "finished") unfinished++;
  const w = (wins[`${names[0]}/${first ? "second" : "first"}`] ??= [0, 0]); w[0] += s.winner === "p1" ? 1 : s.winner ? 0 : 0.5; w[1]++;
}
const todo = Array.from({ length: n }, (_, i) => i).filter((i) => (i >> 2) % of === sh);
await Promise.all(Array.from({ length: par }, async () => { for (let i; (i = todo.shift()) !== undefined; ) await play(i); }));
console.log(JSON.stringify({ A, B, wins, decisions, unfinished, turns, asked, lost, broken, secs: (performance.now() - t0) / 1000, netMs: net ? net.ms / net.scored : 0, batch: net ? net.scored / net.calls : 0 }));
for (const t of tables) t.close();
