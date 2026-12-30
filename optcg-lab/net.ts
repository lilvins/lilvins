// Runs open-optcg's network, batching the decisions of many games: with fastnet/ on processors that have AMX (or, slower, only AVX-512, in 8-bit numbers), else (or with SLOWNET=1) with ONNX Runtime.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { GameObservation, LegalAction } from "@one-piece-sim/protocol";
import type { CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { roundHalf } from "../../packages/agents/src/scorer/compact-model.js";
import { flatten, look, rowsOf, scores, table, unpack, widths, type Player, type Score } from "./net-core.js";
import { HandModel } from "./imagine.js";
export { look, table, type Score };
const ort = createRequire(process.env.LAB_NODE_MODULES! + "/x.js")("onnxruntime-node");

const fast = process.env.SLOWNET ? undefined : ["fastnet", "fastint8"].map((n) => `${process.env.LAB_HOME}/fastnet/${n}.node`).filter((f) => existsSync(f)).map((f) => createRequire(import.meta.url)(f)).find((x) => x.supported());
export class Net implements Player {
  queue: { d: CompactDecision; ok: (s: Score) => void }[] = [];
  busy = false; calls = 0; scored = 0; ms = 0; tokens = 0;
  constructor(readonly session: any, readonly rows: Map<string, number>, readonly widths: number[], readonly maxBatch: number, readonly amx = false) {}
  /** How to guess the opponent's hand, where hands.py has been run for this network. */ hands?: HandModel;
  static async load(dir: string, threads = 1, maxBatch = 32): Promise<Net> {
    const net = await Net.read(dir, threads, maxBatch); if (existsSync(`${dir}/hands.json`)) net.hands = new HandModel(`${dir}/hands.json`); return net;
  }
  private static async read(dir: string, threads: number, maxBatch: number): Promise<Net> {
    const pack = JSON.parse(readFileSync(`${dir}/scorer-model.json`, "utf8"));
    const w = widths(pack), rows = rowsOf(pack);
    if (fast) { const u = unpack(pack, Buffer.from(pack.data, "base64")); return new Net(fast.load(u.weights, u.shape, u.at), rows, w, maxBatch, true); }
    const s = await ort.InferenceSession.create(`${dir}/net.onnx`, { intraOpNumThreads: threads, interOpNumThreads: 1, graphOptimizationLevel: "all" });
    return new Net(s, rows, w, maxBatch);
  }
  score(d: CompactDecision): Promise<Score> {
    return new Promise((ok) => { this.queue.push({ d, ok }); if (!this.busy) { this.busy = true; setImmediate(() => void this.flush()); } });
  }
  /** Waits until every question has its answer. */
  async quiet() { while (this.busy || this.queue.length) await new Promise((r) => setImmediate(r)); }
  /** Gives the memory back; only once quiet. */
  drop() { if (this.amx) fast.drop(this.session); }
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
    if (this.amx) return this.runFast(ds);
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
    // Cards that are tokens of their own: the unseen ones (zones 16 and 17) are summed by the network.
    const own = ds.map((d) => d.cards.flatMap((r, c) => (r[1] === 16 || r[1] === 17 ? [] : [c]))), S = Math.max(1, ...own.map((x) => x.length)), sq = new BigInt64Array(B * S).fill(-1n);
    own.forEach((x, b) => x.forEach((c, i) => (sq[b * S + i] = BigInt(c))));
    this.tokens += B * (3 + S + K);
    const t = performance.now(), X = (type: string, data: any, dims: number[]) => new ort.Tensor(type, data, dims);
    const r = await this.session.run({ glob: X("float32", glob, [B, G]), card_id: X("int64", ci, [B, C]), card_zone: X("int64", cz, [B, C]), card_num: X("float32", cn, [B, C, CN]), seq: X("int64", sq, [B, S]), opt_i: X("int64", oi, [B, K, 6]), opt_num: X("float32", on, [B, K, ON]) });
    this.ms += performance.now() - t; this.calls++; this.scored += B;
    return ds.map((d, b) => {
      const l = r.logits.data.slice(b * K, b * K + d.options.length) as Float32Array; let m = -Infinity, s = 0;
      for (const v of l) if (v > m) m = v;
      for (let i = 0; i < l.length; i++) s += l[i] = Math.exp(l[i]! - m);
      for (let i = 0; i < l.length; i++) l[i]! /= s;
      return { probs: l, value: r.value.data[b] };
    });
  }
  runFast(ds: CompactDecision[]): Score[] {
    const b = flatten(ds, this.widths), logits = new Float32Array(b.K), value = new Float32Array(b.B), feat = new Float32Array(b.B * 256), t = performance.now();
    fast.run(this.session, b.glob, b.nc, b.ci, b.cn, b.no, b.oi, b.on, logits, value, feat); this.ms += performance.now() - t; this.calls++; this.scored += b.B; return scores(b, logits, value, feat);
  }
}
/** Same choice rule as open-optcg's CompactScorerAgent, on top of `Net`. */
export async function choose(net: Net, o: GameObservation, ownDeck: Record<string, number>): Promise<{ action: LegalAction; score?: Score; offered: LegalAction[] }> {
  const { d, off: offered } = table(o, net.rows, ownDeck); if (!d) return { action: offered[0]!, offered };
  const score = await net.score(d); let best = 0;
  score.probs.forEach((p, i) => { if (p > score.probs[best]!) best = i; });
  return { action: offered[best]!, score, offered };
}
