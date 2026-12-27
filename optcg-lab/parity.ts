// Does the ONNX port choose the same moves as open-optcg's own JavaScript model? parity.ts [decisions]
import { readFileSync } from "node:fs";
import { createGame, getLegalActions, observe, applyOfferedAction, toGameAction } from "@one-piece-sim/engine-core";
import { loadCompact } from "@one-piece-sim/agents/scorer";
import { compactDecision } from "../../packages/agents/src/scorer/compact.js";
import { prunedActions } from "../../packages/agents/src/scorer/dominance.js";
import { Net } from "./net.js"; import { WasmNet } from "./net-core.js";
import { LISTS } from "./lists.js";
const js = loadCompact(JSON.parse(readFileSync(process.env.MODEL + "/scorer-model.json", "utf8")));
const net = await Net.load(process.env.MODEL!, 1), want = Number(process.argv[2] ?? 100);
const deck = (x: string) => ({ leader: LISTS[x]!.leader, cards: Object.entries(LISTS[x]!.cards).flatMap(([c, k]) => Array(k).fill(c)) });
const ds: any[] = [], ref: any[] = [];
for (let g = 0; ds.length < want; g++) {
  const n = g & 1 ? ["BUGGY", "ROCKS"] : ["ROCKS", "BUGGY"];
  let s: any = createGame({ gameId: "g", p1: deck(n[0]!), p2: deck(n[1]!), seed: `par${g}`, startingPlayer: "p1" } as any);
  while (s.phase !== "finished" && ds.length < want) {
    const o = observe(s, s.activePlayer), pr = prunedActions(o), off = o.legalActions.filter((_, i) => !pr.has(i)); let pick = off[0] ?? o.legalActions[0]!;
    if (off.length > 1) {
      const d = compactDecision(o, off, js.rows, { ownDeck: LISTS[n[s.activePlayer === "p1" ? 0 : 1]!]!.cards }), r = js.score(d);
      ds.push(d); ref.push(r); pick = off[r.probs.indexOf(Math.max(...r.probs))]!;
    }
    s = applyOfferedAction(s, toGameAction(getLegalActions(s, s.activePlayer).find((x) => x.actionId === pick.actionId)!, s.revision), pick).state;
  }
}
let same = 0, dp = 0, dv = 0; const out: any[] = [];
for (let i = 0; i < ds.length; i += 16) out.push(...await net.run(ds.slice(i, i + 16)));
out.forEach((r, i) => { const q = ref[i]; const a = q.probs.indexOf(Math.max(...q.probs)), b = Array.from(r.probs as Float32Array).indexOf(Math.max(...r.probs)); same += +(a === b); q.probs.forEach((p: number, k: number) => (dp = Math.max(dp, Math.abs(p - r.probs[k])))); dv = Math.max(dv, Math.abs(q.value - r.value)); });
console.log(`${same}/${ds.length} same move, largest gap: probability ${dp.toExponential(1)}, value ${dv.toExponential(1)}; ${(net.ms / net.scored).toFixed(1)} ms per decision in batches of 16`);
if (process.argv[3]) { // the WebAssembly version against the one we train and play with: parity.ts N net.wasm
  const pack = JSON.parse(readFileSync(process.env.MODEL + "/scorer-model.json", "utf8")), w = await WasmNet.load(readFileSync(process.argv[3]), pack, Buffer.from(pack.data, "base64")), res: any[] = [], t = performance.now();
  for (let i = 0; i < ds.length; i += 8) res.push(...w.run(ds.slice(i, i + 8))); const ms = performance.now() - t; let p = 0, v = 0, f = 0;
  res.forEach((r, i) => { const q = out[i]; r.probs.forEach((x: number, k: number) => (p = Math.max(p, Math.abs(x - q.probs[k])))); v = Math.max(v, Math.abs(r.value - q.value)); if (q.feat) r.feat.forEach((x: number, k: number) => (f = Math.max(f, Math.abs(x - q.feat[k])))); });
  console.log(`WebAssembly: largest gap: probability ${p.toExponential(1)}, value ${v.toExponential(1)}, view ${f.toExponential(1)}; ${(ms / ds.length).toFixed(1)} ms per decision`);
}
