// lockstep.ts games [seed prefix] [bot]: same games on both engines, state compared after every move. bot: random (default) or rules.
import { ruleChecks } from "@one-piece-sim/engine-core";
import { RegistryRulesAgent, acceptsSimulator } from "@one-piece-sim/agents/local";
import { observe, simulateAction, type GameState } from "@one-piece-sim/engine-core";
import { nextInt, seedRng } from "@one-piece-sim/protocol";
import { Control, deal, legal, step, withOrder, word } from "./control.js";
import { Follower, Gap } from "./follow.js";
import { LISTS } from "./lists.js";
// The control of phase 1 has no exact choices ("up to N", unpaid costs...): twin.ts covers those.
ruleChecks.everyChoice = false;
const n = Number(process.argv[2] ?? 100), prefix = process.argv[3] ?? "lock", bot = process.argv[4] ?? "random";
const [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
const c = new Control(), gaps: Record<string, { n: number; ex: string }> = {}, notes: Record<string, number> = {}; let same = 0, moves = 0;
const used: Record<string, number> = {}; // how often each card was played, activated or asked for a choice
for (let i = sh; i < n; i += of) {
  const names: [string, string] = i & 1 ? ["BUGGY", "ROCKS"] : ["ROCKS", "BUGGY"], seed = `${prefix}-${i >> 2}`;
  let s: GameState = deal(names, seed, (i >> 1) & 1), r = seedRng(`${seed}/${i}`); const rnd = (k: number) => { const x = nextInt(r, k); r = x.state; return x.value; };
  const rules = names.map((x) => new RegistryRulesAgent(LISTS[x]!.leader)), f = new Follower(c); let on = false, k = 0;
  try {
    for (; ; k++) {
      const L = s.phase === "finished" ? [] : legal(s);
      if (!on && s.phase !== "mulligan") { on = true; await f.start(s); }
      if (on) await f.check(s, L);
      if (s.phase === "finished") break;
      let a = L[0]!;
      // "rules" still plays one move in five at random, to reach odd positions with developed boards
      if (bot === "random" || rnd(5) === 0) a = L[rnd(L.length)]!;
      else { const b = rules[s.activePlayer === "p1" ? 0 : 1]!, now = s; if (acceptsSimulator(b)) b.useSimulator((id: string) => simulateAction(now, id, now.activePlayer, L)); const w = await b.chooseAction(observe(s, s.activePlayer, undefined, L)); a = L.find((x) => x.actionId === w.actionId)!; }
      a = withOrder(a, rnd);
      if (on) { const x = (s.pendingEffect as any)?.sourceCardNumber ?? word(s, a).match(/^(?:play|pick):([^@]+)/)?.[1]; if (x) used[x] = (used[x] ?? 0) + 1; await f.move(s, a, L); }
      s = step(s, a); moves++;
    }
    same++;
  } catch (e) { if (!(e instanceof Gap)) throw e; if (process.env.TRACE === String(i)) console.error(f.trace.slice(-9).join("\n"), "\n", e.message); const g = (gaps[e.kind] ??= { n: 0, ex: `game ${i} move ${k} turn ${s.turn}: ${e.detail}\n            after ${f.log.slice(-7).join(" | ")}` }); g.n++; }
  for (const x of f.notes) { notes[x.kind] = (notes[x.kind] ?? 0) + 1; if (x.kind.includes("atk")) console.error(`game ${i}`, x.detail); }
}
c.close(); console.log(JSON.stringify({ same, moves, gaps, notes, used }));
