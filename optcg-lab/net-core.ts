// What every way of running the network shares, and the network in WebAssembly (fastnet/wasm.c) for the browser. No Node in here.
import type { GameObservation, LegalAction } from "@one-piece-sim/protocol";
import { compactDecision, type CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { prunedActions } from "../../packages/agents/src/scorer/dominance.js";
import { opponentPrior, type HandModel } from "./imagine.js";

export interface Score { probs: Float32Array; value: number; /** what the last layer says of the position (not with ONNX) */ feat?: Float32Array }
/** Whatever can answer for the network. */
export interface Player { readonly rows: Map<string, number>; /** how to guess the opponent's hand, where hands.py has been run for this network */ hands?: HandModel | undefined; /** another network that says who is winning at the end of a line played ahead (occhio.py); without it, this one does */ eye?: Player | undefined; score(d: CompactDecision): Promise<Score> }
/** What the network is shown: open-optcg's encoding, with the opponent's likely list taken from field.json. */
export const look = (o: GameObservation, offered: readonly LegalAction[], rows: Map<string, number>, ownDeck?: Record<string, number>): CompactDecision => compactDecision(o, offered as any, rows, { ...(ownDeck ? { ownDeck } : {}), opponentPrior });
/** The moves worth choosing among and what the network is shown of them. Moves that are the same one twice (either of two equal cards, any of several DON!!) are one choice: left apart, each copy would have a chance of its own. */
export function table(o: GameObservation, rows: Map<string, number>, ownDeck?: Record<string, number>, legal: readonly LegalAction[] = o.legalActions): { off: LegalAction[]; d?: CompactDecision; /** for a copy left out, the one that stands for it */ twin?: Map<string, string> } {
  const pr = prunedActions(o); let off = legal.filter((_, i) => !pr.has(i)); if (!off.length) off = [legal[0]!]; if (off.length < 2) return { off };
  const d = look(o, off, rows, ownDeck), card = (i: number) => (i < 0 ? "" : d.cards[i]!.join()), seen = new Map<string, string>(), twin = new Map<string, string>(), keep = off.map((a, i) => { const r = d.options[i]!, k = [a.summary, r[0], r[1], card(r[2]!), card(r[3]!), r.slice(4).join()].join("|"); const t = seen.get(k); if (t) twin.set(a.actionId, t); else seen.set(k, a.actionId); return !t; });
  if (seen.size < off.length) { d.options = d.options.filter((_, i) => keep[i]); off = off.filter((_, i) => keep[i]); } return off.length < 2 ? { off, twin } : { off, d, twin };
}
export interface Pack { cards: string[]; config: any; tensors: Record<string, { shape: number[]; offset: number }>; data: string }
/** The matrices in the order in which fastnet/core.h asks for them. */
const ORDER = (layers: number) => {
  const lin = (x: string) => [`${x}.w`, `${x}.b`], mlp = (x: string) => [...lin(`${x}.layers.0`), ...lin(`${x}.layers.2`)];
  return ["card.weight", "zone.weight", "type.weight", "kind.weight", "norm.weight", "norm.bias", ...["glob", "card_num", "option_num"].flatMap(mlp), ...["ptr1", "ptr2", "option_card", "searched_card", "pool"].flatMap(lin), ...mlp("policy"), ...lin("policy_out"), ...mlp("value"), ...lin("value_out"),
    ...Array.from({ length: layers }, (_, i) => `blocks.${i}.`).flatMap((b) => [`${b}norm1.weight`, `${b}norm1.bias`, `${b}norm2.weight`, `${b}norm2.bias`, ...lin(`${b}adaln`), ...lin(`${b}qkv`), ...lin(`${b}out`), ...mlp(`${b}ff`)])];
};
const unhalf = (h: number) => { const s = h >> 15 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15); };
export const widths = (p: Pack) => ["glob", "card_num", "option_num"].map((k) => p.tensors[`${k}.layers.0.w`]!.shape[0]!);
export const rowsOf = (p: Pack) => new Map<string, number>(p.cards.map((c, i) => [c, i]));
/** Weights in float32, the shape of the network, and where each matrix starts. */
export function unpack(p: Pack, raw: Uint8Array): { weights: Float32Array; shape: Int32Array; at: Int32Array } {
  const c = p.config; if (c.d !== 256 || !c.leaderAdaln || !c.oppLeaderAdaln) throw new Error("fastnet: unknown network shape");
  const h = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer), table = Float32Array.from({ length: 65536 }, (_, i) => unhalf(i)), weights = new Float32Array(h.length); for (let i = 0; i < h.length; i++) weights[i] = table[h[i]!]!;
  return { weights, shape: Int32Array.from([...widths(p), p.tensors["card.weight"]!.shape[0]!, c.layers, c.heads]), at: Int32Array.from(ORDER(c.layers).map((k) => p.tensors[k]!.offset)) };
}
export interface Batch { B: number; K: number; glob: Float32Array; nc: Int32Array; ci: Int32Array; cn: Float32Array; no: Int32Array; oi: Int32Array; on: Float32Array }
/** Several decisions, one after the other, in flat arrays. */
export function flatten(ds: readonly CompactDecision[], [G, CN, ON]: readonly number[] | any): Batch {
  const B = ds.length, nc = Int32Array.from(ds, (d) => d.cards.length), no = Int32Array.from(ds, (d) => d.options.length), C = nc.reduce((a, b) => a + b, 0), K = no.reduce((a, b) => a + b, 0);
  const glob = new Float32Array(B * G), ci = new Int32Array(C * 2), cn = new Float32Array(C * CN), oi = new Int32Array(K * 6), on = new Float32Array(K * ON); let c = 0, k = 0;
  ds.forEach((d, b) => {
    if (d.global.length !== G || d.cards[0]!.length !== CN + 2 || d.options[0]!.length !== ON + 5) throw new Error("fastnet: input width");
    glob.set(d.global, b * G);
    for (const r of d.cards) { ci[2 * c] = r[0]!; ci[2 * c + 1] = r[1]!; const at = c++ * CN; for (let i = 0; i < CN; i++) cn[at + i] = r[i + 2]!; }
    for (const r of d.options) { const o = k * 6; for (let i = 0; i < 5; i++) oi[o + i] = r[i]!; oi[o + 5] = r[27]!; const at = k++ * ON; for (let i = 0; i < ON; i++) on[at + i] = r[i + 5]!; on[at + 22] = 0; }
  });
  return { B, K, glob, nc, ci, cn, no, oi, on };
}
export function scores(b: Batch, logits: Float32Array, value: Float32Array, feat: Float32Array): Score[] {
  let k = 0;
  return Array.from(b.no, (n, i) => {
    const l = logits.slice(k, (k += n)); let m = -Infinity, s = 0;
    for (const v of l) if (v > m) m = v;
    for (let i = 0; i < l.length; i++) s += l[i] = Math.exp(l[i]! - m);
    for (let i = 0; i < l.length; i++) l[i]! /= s;
    return { probs: l, value: value[i]!, feat: feat.slice(i * 256, i * 256 + 256) };
  });
}
export class WasmNet {
  private constructor(private x: any, readonly rows: Map<string, number>, readonly widths: number[]) {}
  static async load(code: BufferSource, pack: Pack, raw: Uint8Array): Promise<WasmNet> {
    const no = () => 0, { instance } = await WebAssembly.instantiate(code, { wasi_snapshot_preview1: new Proxy({}, { get: () => no }) as any }) as any, x = instance.exports; x._initialize?.();
    const { weights, shape, at } = unpack(pack, raw), put = (a: Float32Array | Int32Array) => { const p = x.take(a.byteLength); new Uint8Array(x.memory.buffer).set(new Uint8Array(a.buffer), p); return p; };
    if (!x.load(put(weights), put(shape), put(at))) throw new Error("fastnet: unknown network shape"); return new WasmNet(x, rowsOf(pack), widths(pack));
  }
  run(ds: readonly CompactDecision[]): Score[] { const b = flatten(ds, this.widths), r = this.runBatch(b); return scores(b, r.logits, r.value, r.feat); }
  runBatch(b: Batch): { logits: Float32Array; value: Float32Array; feat: Float32Array } {
    const x = this.x, put = (a: Float32Array | Int32Array) => { const p = x.take(a.byteLength || 4); new Uint8Array(x.memory.buffer).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), p); return p; };
    const logits = new Float32Array(b.K), value = new Float32Array(b.B), feat = new Float32Array(b.B * 256), p = [b.glob, b.nc, b.ci, b.cn, b.no, b.oi, b.on, logits, value, feat].map(put);
    x.score(b.B, ...p); [logits, value, feat].forEach((a, i) => a.set(new Float32Array(x.memory.buffer, p[7 + i], a.length))); p.forEach((q) => x.give(q)); return { logits, value, feat };
  }
}
