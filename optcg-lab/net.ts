// Runs open-optcg's network through onnxruntime, batching the decisions of many games.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { GameObservation, LegalAction } from "@one-piece-sim/protocol";
import { compactDecision, type CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { prunedActions } from "../../packages/agents/src/scorer/dominance.js";
import { roundHalf } from "../../packages/agents/src/scorer/compact-model.js";
const ort = createRequire(process.env.LAB_NODE_MODULES! + "/x.js")("onnxruntime-node");

export interface Score { probs: Float32Array; value: number }
export class Net {
  queue: { d: CompactDecision; ok: (s: Score) => void }[] = [];
  busy = false; calls = 0; scored = 0; ms = 0;
  constructor(readonly session: any, readonly rows: Map<string, number>, readonly widths: number[], readonly maxBatch: number) {}
  static async load(dir: string, threads = 1, maxBatch = 32): Promise<Net> {
    const pack = JSON.parse(readFileSync(`${dir}/scorer-model.json`, "utf8"));
    const w = ["glob", "card_num", "option_num"].map((k) => pack.tensors[`${k}.layers.0.w`].shape[0]);
    const s = await ort.InferenceSession.create(`${dir}/net.onnx`, { intraOpNumThreads: threads, interOpNumThreads: 1, graphOptimizationLevel: "all" });
    return new Net(s, new Map(pack.cards.map((c: string, i: number) => [c, i])), w, maxBatch);
  }
  score(d: CompactDecision): Promise<Score> {
    return new Promise((ok) => { this.queue.push({ d, ok }); if (!this.busy) { this.busy = true; setImmediate(() => void this.flush()); } });
  }
  async flush() {
    while (this.queue.length) {
      const q = this.queue.splice(0, this.maxBatch);
      const out = await this.run(q.map((x) => x.d)); q.forEach((x, i) => x.ok(out[i]!));
      await new Promise((r) => setImmediate(r)); // let the games queue their next decision
    }
    this.busy = false;
  }
  async run(ds: CompactDecision[]): Promise<Score[]> {
    const [G, CN, ON] = this.widths as [number, number, number], B = ds.length;
    const C = Math.max(1, ...ds.map((d) => d.cards.length)), K = Math.max(...ds.map((d) => d.options.length));
    const glob = new Float32Array(B * G), cn = new Float32Array(B * C * CN), on = new Float32Array(B * K * ON);
    const ci = new BigInt64Array(B * C).fill(-1n), cz = new BigInt64Array(B * C).fill(-1n), oi = new BigInt64Array(B * K * 6).fill(-1n);
    ds.forEach((d, b) => {
      if (d.global.length !== G) throw new Error(`global width ${d.global.length} != ${G}`);
      d.global.forEach((v, i) => (glob[b * G + i] = roundHalf(v)));
      d.cards.forEach((r, c) => {
        if (r.length !== CN + 2) throw new Error(`card width ${r.length - 2} != ${CN}`);
        ci[b * C + c] = BigInt(r[0]!); cz[b * C + c] = BigInt(Math.max(r[1]!, 0));
        for (let i = 0; i < CN; i++) cn[(b * C + c) * CN + i] = roundHalf(r[2 + i]!);
      });
      d.options.forEach((r, k) => {
        if (r.length !== ON + 5) throw new Error(`option width ${r.length - 5} != ${ON}`);
        const o = (b * K + k) * 6;
        oi[o] = BigInt(Math.max(r[0]!, 0)); for (let i = 1; i < 5; i++) oi[o + i] = BigInt(r[i]!);
        oi[o + 5] = BigInt(r[27]!);
        for (let i = 0; i < ON; i++) on[(b * K + k) * ON + i] = i === 22 ? 0 : roundHalf(r[5 + i]!);
      });
    });
    const t = performance.now(), X = (type: string, data: any, dims: number[]) => new ort.Tensor(type, data, dims);
    const r = await this.session.run({ glob: X("float32", glob, [B, G]), card_id: X("int64", ci, [B, C]), card_zone: X("int64", cz, [B, C]), card_num: X("float32", cn, [B, C, CN]), opt_i: X("int64", oi, [B, K, 6]), opt_num: X("float32", on, [B, K, ON]) });
    this.ms += performance.now() - t; this.calls++; this.scored += B;
    return ds.map((d, b) => {
      const l = r.logits.data.slice(b * K, b * K + d.options.length) as Float32Array; let m = -Infinity, s = 0;
      for (const v of l) if (v > m) m = v;
      for (let i = 0; i < l.length; i++) s += l[i] = Math.exp(l[i]! - m);
      for (let i = 0; i < l.length; i++) l[i]! /= s;
      return { probs: l, value: r.value.data[b] };
    });
  }
}
/** Same choice rule as open-optcg's CompactScorerAgent, on top of `Net`. */
export async function choose(net: Net, o: GameObservation, ownDeck: Record<string, number>): Promise<{ action: LegalAction; score?: Score; offered: LegalAction[] }> {
  const pruned = prunedActions(o), offered = o.legalActions.filter((_, i) => !pruned.has(i));
  if (o.legalActions.length === 1 || offered.length === 1) return { action: (o.legalActions.length === 1 ? o.legalActions : offered)[0]!, offered };
  const score = await net.score(compactDecision(o, offered, net.rows, { ownDeck })); let best = 0;
  score.probs.forEach((p, i) => { if (p > score.probs[best]!) best = i; });
  return { action: offered[best]!, score, offered };
}
