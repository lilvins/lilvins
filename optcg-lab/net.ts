// Runs open-optcg's network, batching the decisions of many games: with fastnet/ on processors that have AMX, else (or with SLOWNET=1) with ONNX Runtime.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { GameObservation, LegalAction } from "@one-piece-sim/protocol";
import { compactDecision, type CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { prunedActions } from "../../packages/agents/src/scorer/dominance.js";
import { roundHalf } from "../../packages/agents/src/scorer/compact-model.js";
const ort = createRequire(process.env.LAB_NODE_MODULES! + "/x.js")("onnxruntime-node");

const FAST = process.env.LAB_HOME + "/fastnet/fastnet.node", fast = !process.env.SLOWNET && existsSync(FAST) ? createRequire(import.meta.url)(FAST) : undefined;
/** The order in which fastnet.c reads the tensors. */
const ORDER = (layers: number) => {
  const lin = (x: string) => [`${x}.w`, `${x}.b`], mlp = (x: string) => [...lin(`${x}.layers.0`), ...lin(`${x}.layers.2`)];
  return ["card.weight", "zone.weight", "type.weight", "kind.weight", "norm.weight", "norm.bias", ...["glob", "card_num", "option_num"].flatMap(mlp), ...["ptr1", "ptr2", "option_card", "searched_card", "pool"].flatMap(lin), ...mlp("policy"), ...lin("policy_out"), ...mlp("value"), ...lin("value_out"),
    ...Array.from({ length: layers }, (_, i) => `blocks.${i}.`).flatMap((b) => [`${b}norm1.weight`, `${b}norm1.bias`, `${b}norm2.weight`, `${b}norm2.bias`, ...lin(`${b}adaln`), ...lin(`${b}qkv`), ...lin(`${b}out`), ...mlp(`${b}ff`)])];
};
const unhalf = (h: number) => { const s = h >> 15 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15); };

export interface Score { probs: Float32Array; value: number }
export class Net {
  queue: { d: CompactDecision; ok: (s: Score) => void }[] = [];
  busy = false; calls = 0; scored = 0; ms = 0; tokens = 0;
  constructor(readonly session: any, readonly rows: Map<string, number>, readonly widths: number[], readonly maxBatch: number, readonly amx = false) {}
  static async load(dir: string, threads = 1, maxBatch = 32): Promise<Net> {
    const pack = JSON.parse(readFileSync(`${dir}/scorer-model.json`, "utf8"));
    const w = ["glob", "card_num", "option_num"].map((k) => pack.tensors[`${k}.layers.0.w`].shape[0]);
    const rows = new Map<string, number>(pack.cards.map((c: string, i: number) => [c, i]));
    if (fast?.supported()) {
      const raw = Buffer.from(pack.data, "base64"), h = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), table = Float32Array.from({ length: 65536 }, (_, i) => unhalf(i)), f = new Float32Array(h.length); for (let i = 0; i < h.length; i++) f[i] = table[h[i]!]!;
      const c = pack.config; if (c.d !== 256 || !c.leaderAdaln || !c.oppLeaderAdaln) throw new Error("fastnet: unknown network shape");
      return new Net(fast.load(f, Int32Array.from([...w, pack.tensors["card.weight"].shape[0], c.layers, c.heads]), Int32Array.from(ORDER(c.layers).map((k) => pack.tensors[k].offset))), rows, w, maxBatch, true);
    }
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
    if (this.amx) return this.runFast(ds, G, CN, ON);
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
  runFast(ds: CompactDecision[], G: number, CN: number, ON: number): Score[] {
    const B = ds.length, nc = Int32Array.from(ds, (d) => d.cards.length), no = Int32Array.from(ds, (d) => d.options.length), C = nc.reduce((a, b) => a + b, 0), K = no.reduce((a, b) => a + b, 0);
    const glob = new Float32Array(B * G), ci = new Int32Array(C * 2), cn = new Float32Array(C * CN), oi = new Int32Array(K * 6), on = new Float32Array(K * ON), logits = new Float32Array(K), value = new Float32Array(B);
    let c = 0, k = 0;
    ds.forEach((d, b) => {
      if (d.global.length !== G || d.cards[0]!.length !== CN + 2 || d.options[0]!.length !== ON + 5) throw new Error("fastnet: input width");
      glob.set(d.global, b * G);
      for (const r of d.cards) { ci[2 * c] = r[0]!; ci[2 * c + 1] = r[1]!; const at = c++ * CN; for (let i = 0; i < CN; i++) cn[at + i] = r[i + 2]!; }
      for (const r of d.options) { const o = k * 6; for (let i = 0; i < 5; i++) oi[o + i] = r[i]!; oi[o + 5] = r[27]!; const at = k++ * ON; for (let i = 0; i < ON; i++) on[at + i] = r[i + 5]!; on[at + 22] = 0; }
    });
    const t = performance.now(); fast.run(this.session, glob, nc, ci, cn, no, oi, on, logits, value); this.ms += performance.now() - t; this.calls++; this.scored += B; k = 0;
    return ds.map((d, b) => {
      const l = logits.slice(k, (k += d.options.length)); let m = -Infinity, s = 0;
      for (const v of l) if (v > m) m = v;
      for (let i = 0; i < l.length; i++) s += l[i] = Math.exp(l[i]! - m);
      for (let i = 0; i < l.length; i++) l[i]! /= s;
      return { probs: l, value: value[b]! };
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
