// The advisers of whoever plays from the seat Claude is in: the network's odds, the planner at its strongest, and whole lines compared several turns ahead in positions imagined from what that player knows.
// It gives back names (claude-view.ts), never ids, and is worked out from imagined positions only.
import { applyOfferedAction, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { imagine, knowledge, listWeights } from "../imagine.js";
import type { Player } from "../net-core.js";
import { PLAN, Planner } from "../plan.js";
import { describe, offers, type Seen } from "../search.js";
import { options, type Names } from "./claude-view.js";

type List = Record<string, number>;
const ID = /p[12]-(?:card-\d+|leader)/g, NAME = /(?:mia|sua|vista|nuova)\.(?:leader|[A-Z]+\d*-\d+(?:\.\d+)?)/g, foeOf = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
const bare = (a: LegalAction) => a.actionId.slice(a.actionId.indexOf(":") + 1).replace(/^play:\d+:/, "play:"), step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
const cardOf = (s: GameState, id: string): string | undefined => { for (const p of ["p1", "p2"] as const) { const q = s.players[p]; for (const z of [q.hand, q.board, q.deck, q.trash, q.life, q.stage ? [q.stage] : []]) { const c = z.find((x) => x.instanceId === id); if (c) return c.cardNumber; } } return (JSON.stringify(s.pendingEffect ?? null).match(new RegExp(`"instanceId":"${id}","cardNumber":"([^"]+)"`)) ?? [])[1]; };
/** Is `a`, on offer in the imagined position `s`, the move called `key`? */
function meant(s: GameState, a: LegalAction, key: string, ids: Map<string, string>): boolean {
  const b = bare(a), k = key.replace(/~\d+$/, ""); if (b.replace(ID, "@") !== k.replace(NAME, "@")) return false; const x = b.match(ID) ?? [], y = k.match(NAME) ?? [];
  return x.every((id, i) => { const n = y[i]!, at = ids.get(n); return at ? at === id : cardOf(s, id) === /[A-Z]+\d*-\d+/.exec(n)?.[0]; });
}
export interface Line { /** the moves by name; when they run out the network goes on */ mosse: string[]; /** the chance to win as the network sees it at the end of this turn, of the next one, and so on */ v: number[]; /** its margin against the first line, in the same positions */ diff: [number, number][]; /** games already won or lost by then */ finite: [number, number]; /** the table at the end of this turn, on average */ fine: Record<string, number>; mondi: number }
export interface Asked { lines: string[][]; turns: number; worlds: number; /** no new positions after this many ms */ ms: number }

/** Plays a line in an imagined position, then goes on with the network's favourite moves for both, and says how it stands at the end of each turn. */
async function run(net: Player, z: GameState, line: readonly string[], me: PlayerId, own: List, ids: Map<string, string>, turns: number): Promise<{ v: number[]; end: number; seen: Seen }> {
  const f = z.players[foeOf(me)], theirs: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) theirs[c.cardNumber] = (theirs[c.cardNumber] ?? 0) + 1;
  const from = z.turn, v: number[] = [], left = [...line]; let seen: Seen | undefined, s = z;
  for (let n = 0; n < 150 * turns; n++) {
    if (s.phase === "finished") { const w = s.winner === null ? 0 : s.winner === me ? 1 : -1; while (v.length < turns) v.push(w); return { v, end: w, seen: seen ?? describe(s, me) }; }
    const mine = s.activePlayer === me; if (s.turn > from) seen ??= describe(s, me); const { d, off } = offers(s, net, mine ? own : theirs); let a: LegalAction | undefined;
    if (d) { const r = await net.score(d); if (s.turn - from > v.length) { const e = net.eye ? await net.eye.score(d) : r; while (v.length < s.turn - from) v.push(mine ? e.value : -e.value); if (v.length >= turns) return { v: v.slice(0, turns), end: 0, seen: seen! }; }
      if (mine && left.length && s.turn === from) { const all = observe(s, me).legalActions; if (s.phase === "main" && !s.pendingEffect) { while (left.length && !(a = all.find((x) => meant(s, x, left[0]!, ids)))) left.shift(); if (a) left.shift(); } else if ((a = all.find((x) => meant(s, x, left[0]!, ids)))) left.shift(); }
      if (!a) { let b = 0; r.probs.forEach((p, i) => { if (p > r.probs[b]!) b = i; }); a = off[b]!; }
    } else { a = off[0]!; if (mine && left.length && meant(s, a, left[0]!, ids)) left.shift(); }
    s = step(s, a);
  }
  throw new Error("troppo lunga");
}
const half = (x: number) => Math.round(500 * (x + 1)) / 10, mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
/** Several lines in the same imagined positions. */
export async function compare(net: Player, s: GameState, me: PlayerId, own: List, names: Names, seed: string, q: Asked, stop: () => boolean = () => false): Promise<Line[]> {
  const { legalActions: legal } = observe(s, me), k = knowledge(s, me, legal), w = listWeights(s.players[foeOf(me)].leaderCardNumber, k.seen), ids = new Map([...names].map(([a, b]) => [b, a])), d = offers(s, net, own).d, feat = d ? (await net.score(d)).feat : undefined, guess = feat ? net.hands?.guess(feat) : undefined;
  const got: Awaited<ReturnType<typeof run>>[][] = [], t0 = performance.now();
  for (let i = 0; i < q.worlds && !stop() && (i === 0 || performance.now() - t0 < q.ms); i += 4) got.push(...(await Promise.all(Array.from({ length: Math.min(4, q.worlds - i) }, async (_, j) => { try { const z = imagine(s, me, legal, `${seed}/far/${i + j}`, k, w, guess); return await Promise.all(q.lines.map((l) => run(net, z, l, me, own, ids, q.turns))); } catch { return undefined; } }))).filter((x) => x !== undefined));
  if (!got.length) return [];
  return q.lines.map((mosse, i) => { const r = got.map((g) => g[i]!), base = got.map((g) => g[0]!), T = Array.from({ length: q.turns }, (_, t) => t);
    return { mosse, v: T.map((t) => half(mean(r.map((x) => x.v[t]!)))), diff: i ? T.map((t): [number, number] => { const e = r.map((x, j) => 50 * (x.v[t]! - base[j]!.v[t]!)), m = mean(e), sd = Math.sqrt(mean(e.map((x) => (x - m) ** 2)) / Math.max(1, e.length - 1)); return [Math.round(10 * m) / 10, Math.round(10 * sd) / 10]; }) : [], finite: [r.filter((x) => x.end > 0).length, r.filter((x) => x.end < 0).length], fine: Object.fromEntries((["life", "hand", "board", "theirLife", "theirHand", "theirBoard"] as const).map((x) => [x, Math.round(10 * mean(r.map((y) => y.seen[x]))) / 10])), mondi: r.length }; });
}
/** A planner's way, by name. Cards it imagined drawing are "nuova.<number>". */
const told = (keys: readonly string[], names: Names) => keys.slice(0, 16).map((x) => { const [k, card] = x.split("|") as [string, string?], n = /^[A-Z]+\d*-\d+$/.test(card ?? "") ? `nuova.${card}` : "nuova"; return k.replace(/^play:\d+:/, "play:").replace(ID, (id) => names.get(id) ?? n); });
export interface Advice { rete?: [string, number][]; valore?: number; piano?: { scelta: string; letale?: { conti: number; giocata: number; counterServiti: number }; vie: { mosse: string[]; v: number; n: number; letale?: boolean }[]; ms: number }; sguardo?: Line[]; msSguardo?: number }
const LEVEL4 = { ways: 16, second: 3, third: 6, worlds: 4 };
/** All the advice for one choice; `part` is told each piece as it comes. */
export async function advise(net: Player, s: GameState, own: List, names: Names, seed: string, part: (a: Advice) => void, stop: () => boolean = () => false, look = { turns: 5, worlds: 16, ms: 7000 }): Promise<Advice> {
  const me = s.activePlayer, legal = observe(s, me).legalActions as LegalAction[], off = options(s, me, legal, names), key = new Map([...off].map(([k, a]) => [a.actionId, k])), out: Advice = {}, { d, off: table } = offers(s, net, own); if (!d) { out.rete = [[key.get(table[0]!.actionId) ?? "?", 1]]; out.sguardo = []; part(out); return out; } // the others change nothing, or are copies of it
  const r = await net.score(d); out.rete = table.map((a, i): [string, number] => [key.get(a.actionId) ?? "?", Math.round(1000 * r.probs[i]!) / 1000]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).filter(([, p], i) => i < 1 || p >= 0.005).slice(0, 14); out.valore = half(r.value); part(out); if (stop()) return out;
  const t0 = performance.now(), p = new Planner(net, own, { ...PLAN, ...LEVEL4, kill: 24 }), a = await p.choose(s, seed, undefined, legal), first = key.get(a.actionId) ?? "?";
  const ways = p.weighed.slice(0, 6).map((y) => ({ mosse: told(y.keys, names), v: half(y.v), n: y.n, ...(y.kill ? { letale: true } : {}) }));
  out.piano = { scelta: first, ...(p.said ? { letale: { conti: Math.round(100 * p.said.powers), giocata: Math.round(100 * p.said.engine), counterServiti: p.said.asks } } : {}), vie: ways, ms: Math.round(performance.now() - t0) }; part(out); if (stop()) return out;
  const lines: string[][] = [], had = new Set<string>(), add = (l: string[]) => { const x = l.join(">"); if (!had.has(x)) { had.add(x); lines.push(l); } };
  add(ways[0]?.mosse.length ? ways[0].mosse : [first]); for (const y of ways.slice(1, 4)) add(y.mosse); for (const [k, q] of out.rete.slice(0, 5)) if (q >= 0.03 && k !== "?") add([k]); if (lines.length < 2) { out.sguardo = []; part(out); return out; }
  const t1 = performance.now(); out.sguardo = await compare(net, s, me, own, names, seed, { lines, ...look }, stop); out.msSguardo = Math.round(performance.now() - t1); part(out); return out;
}
