// menu.ts: chooses a way to play the whole turn by playing the game TO THE END. At the start of each own turn a few ways are tried in imagined positions (nothing hidden is read), all in the first `worlds`, then the best one against the network's own turn in `more` new ones; the best is kept for the turn. It judges by who wins, not by the network's opinion, because that opinion is what misses these moves.
// A way is a list of tactics for this turn (`turn`) and, for a plan that goes on, for the next ones (`after`). `need`: a card that must be in hand and the active DON!! it takes, or the way is not tried.
// blind() writes the menu with nobody's help: for each card in hand that the network would not play now, "attack first, keep the DON!! for it, then play it and use what it does"; and a few ways that hold for any deck.
import { applyOfferedAction, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol"; import { cardRegistry } from "@one-piece-sim/cards";
import { table, type Net } from "./net.js"; import { imagine, knowledge, listWeights } from "./imagine.js"; import { lean, type Tactic } from "./tactics.js";
type List = Record<string, number>; export interface Way { turn: Tactic[]; after?: Tactic[]; need?: { card: string; don: number } } export interface MenuOptions { worlds: number; more: number; from: number; /** at most this many ways of blind() */ most: number }
export const MENU: MenuOptions = { worlds: 12, more: 20, from: 4, most: 6 }; const step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state, t = (l: Record<string, number>, x: Partial<Tactic> = {}): Tactic => ({ say: "", source: "menu", lean: l, ...x });
/** Attack first, keep `don` active for the card, then play it and use its effect. */
export const late = (card: string, don: number): Tactic[] => [t({}, { save: { card, don, by: 20 } }), t({ ["put:" + card]: 20 }, { when: { active: { min: don }, canAttack: false } }), t({ ["use:" + card]: 20, ["drop:" + card]: -6 })];
export const STYLES: Record<string, Way> = { "leader fermo": { turn: [t({ "leader-face": -16 })] }, "niente faccia": { turn: [t({ face: -16 })] }, "solo personaggi": { turn: [t({ face: -16, board: 6 })] }, "tutto in faccia": { turn: [t({ face: 8, board: -16 })] } };
export async function blind(net: Net, s: GameState, me: PlayerId, own: List, most: number, styles = true): Promise<Record<string, Way>> {
  const L = getLegalActions(s, me), { d, off } = table(observe(s, me, undefined, L), net.rows, own, L), out: Record<string, Way> = styles ? { ...STYLES } : {}; if (!d) return out; const p = (await net.score(d)).probs, x: [string, number, number][] = [];
  off.forEach((a, i) => { if (a.type !== "play-card") return; const c = s.players[me].hand.find((h) => h.instanceId === a.cardInstanceId)!.cardNumber, m = cardRegistry.get(c) as any; if (p[i]! < 0.01 && !x.some((y) => y[0] === c)) x.push([c, Math.min(s.players[me].activeDon.length, (m?.cost ?? 0) + ((a as any).cost?.restsDon ?? 0)), (a as any).cost?.restsDon ? 1 : 0]); });
  for (const [c, don] of x.sort((a, b) => b[2] - a[2] || b[1] - a[1]).slice(0, most)) out["fine:" + c] = { turn: late(c, don) }; return out;
}
/** Wins of the network's own turn and of each way, over it, in the same `n` imagined positions, played to the end with the network on both sides. */
export async function rollouts(net: Net, s: GameState, me: PlayerId, own: List, ways: Record<string, Way>, list: string[], seed: string, from: number, n: number): Promise<{ gain: number[]; ok: number; base: number }> {
  const legal = getLegalActions(s, me), k = knowledge(s, me, legal), foe: PlayerId = me === "p1" ? "p2" : "p1", w = listWeights(s.players[foe].leaderCardNumber, k.seen), now = s.turn;
  const run = async (z: GameState, way?: Way): Promise<number> => {
    const f = z.players[foe], theirs: List = {}; for (const c of [...f.deck, ...f.hand, ...f.life, ...f.board, ...f.trash, ...(f.stage ? [f.stage] : [])]) theirs[c.cardNumber] = (theirs[c.cardNumber] ?? 0) + 1; let x = z;
    for (let i = 0; x.phase !== "finished" && i < 1200; i++) { const p = x.activePlayer, L = getLegalActions(x, p); let a = L[0]!; if (L.length > 1) { const { d, off } = table(observe(x, p, undefined, L), net.rows, p === me ? own : theirs, L); if (!d) a = off[0]!; else { const r = (await net.score(d)).probs, m = way && p === me ? (x.turn === now ? way.turn : way.after) : undefined, v = m?.length ? lean(r, off, x, me, m, L) : r; let b = 0; for (let j = 1; j < v.length; j++) if (v[j]! > v[b]!) b = j; a = off[b]!; } } x = step(x, a); }
    return x.winner === me ? 1 : x.winner ? 0 : 0.5; };
  const sum = list.map(() => 0); let base = 0, ok = 0;
  await Promise.all(Array.from({ length: n }, async (_, i) => { try { const z = imagine(s, me, legal, `${seed}/${now}/${from + i}`, k, w), r = await Promise.all([run(z), ...list.map((y) => run(z, ways[y]))]); ok++; base += r[0]!; list.forEach((_, j) => (sum[j]! += r[j + 1]!)); } catch (e) { if (process.env.DEBUG) console.error(String(e).slice(0, 200)); } }));
  return { gain: sum.map((y) => (y - base) / Math.max(1, ok)), ok, base: base / Math.max(1, ok) };
}
export async function choose(net: Net, s: GameState, me: PlayerId, own: List, ways: Record<string, Way>, seed: string, o: MenuOptions): Promise<{ name: string; turn: Tactic[]; gain?: number }> {
  const q = s.players[me], names = Object.keys(ways).filter((n) => { const w = ways[n]!; return !w.need || (q.activeDon.length >= w.need.don && q.hand.some((h) => h.cardNumber === w.need!.card)); }), plain = { name: "rete", turn: [] as Tactic[] }; if (!names.length || s.turn < o.from) return plain;
  const one = await rollouts(net, s, me, own, ways, names, seed, 0, o.worlds); let b = 0; one.gain.forEach((g, i) => { if (g > one.gain[b]!) b = i; }); if (one.gain[b]! <= 0) return plain;
  const gain = (await rollouts(net, s, me, own, ways, [names[b]!], seed, 1000, o.more)).gain[0]!; if (gain <= 0) return plain; return { name: names[b]!, turn: ways[names[b]!]!.turn, gain };
}
