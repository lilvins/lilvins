// The rest of a turn as the person really played it, tried again in imagined positions (review.ts).
import { applyOfferedAction, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { table, type Player } from "./net-core.js";
import { describe, type Seen } from "./search.js";

type List = Record<string, number>;
/** A choice by name: the very same card, or failing that another copy of it (in an imagined position the cards drawn are others). */
export interface Key { same: string; like: string }
/** A free choice of the main phase, with the answers to the questions it raised. */
export interface Step { key: Key; pass: boolean; then: Key[] }
/** What is left of the turn: the answers still due to the move being made, then the free choices in order. */
export interface Rest { now: Key[]; steps: Step[] }
const free = (s: GameState) => s.phase === "main" && !s.pendingEffect;
/** Card numbers only where the player at `me` can read them. */
export function namer(s: GameState, me: PlayerId): (a: LegalAction) => Key {
  let names: Map<string, string> | undefined; const all = () => { const m = new Map<string, string>(); for (const p of ["p1", "p2"] as PlayerId[]) { const q = s.players[p]; for (const c of [...q.board, ...(q.stage ? [q.stage] : []), ...q.trash, ...(p === me ? [...q.hand, ...q.deck] : [])]) m.set(c.instanceId, c.cardNumber); } return m; };
  return (a) => { names ??= all(); const from = (a as any).sourceCardNumber ?? "", id = a.actionId.slice(a.actionId.indexOf(":") + 1), put = (keep: boolean) => `${from}|${id.replace(/p[12]-card-\d+/g, (x) => (keep ? `${x}=` : x.slice(0, 2)) + (names!.get(x) ?? "?"))}`; return { same: put(true), like: put(false) }; };
}
/** The person's own turn after the choice at `i` of `mine` (their choices in order, each with the position it was made in). Nothing for a choice made in the other player's turn. */
export function restOf(mine: readonly { state: GameState; played: string }[], i: number, me: PlayerId): Rest | undefined {
  const s = mine[i]!.state; if (s.turnPlayerId !== me || s.phase === "mulligan") return; const r: Rest = { now: [], steps: [] };
  for (let j = i + 1; j < mine.length; j++) {
    const { state: t, played } = mine[j]!; if (t.turn !== s.turn || t.turnPlayerId !== me) break; const a = getLegalActions(t, me).find((x) => x.actionId === played); if (!a) break; const key = namer(t, me)(a);
    if (free(t)) r.steps.push({ key, pass: a.type === "pass", then: [] }); else (r.steps.at(-1)?.then ?? r.now).push(key);
  }
  return r;
}
/** The same turn with `b` in place of `a`: whatever else the person did stays, `a` included if it can still be done. */
export function instead(s: GameState, me: PlayerId, a: LegalAction, b: LegalAction, r: Rest): Rest {
  if (!free(s)) return r; const k = namer(s, me), kb = k(b), steps = [{ key: k(a), pass: a.type === "pass", then: r.now }, ...r.steps], at = steps.findIndex((x) => x.key.same === kb.same), hit = at < 0 ? undefined : steps.splice(at, 1)[0]!; return { now: hit?.then ?? [], steps };
}
/** Plays `a`, then the turn's `rest` as far as the position allows, then the network's favourite moves for both. `at[k]` is what the position is worth to `me` k turns later (at[0] is not used), 1 won, -1 lost; the last one is where it stops: after `turns` turns or at the end of the game. */
export async function playOn(net: Player, s: GameState, a: LegalAction, me: PlayerId, own: List, theirs: List, turns: number, rest?: Rest, seen?: Seen, cap = 1500): Promise<number[]> {
  const start = s.turn, at: number[] = [0], act = (x: LegalAction) => { s = applyOfferedAction(s, toGameAction(x, s.revision), x).state; }; let steps = rest ? [...rest.steps] : [], due = rest ? [...rest.now] : [], whole = true; act(a);
  for (let n = 0; ; n++) {
    if (s.phase === "finished") { const v = s.winner === null ? 0 : s.winner === me ? 1 : -1; while (at.length <= Math.min(turns, 60)) at.push(v); if (seen && !("life" in seen)) Object.assign(seen, describe(s, me)); return at; }
    const p = s.activePlayer, mine = p === me, legal = getLegalActions(s, p); if (legal.length === 1) { act(legal[0]!); continue; }
    if (mine && s.turn === start && (steps.length || due.length)) {
      const k = namer(s, me), find = (x: Key, ks: { a: LegalAction; k: Key }[]) => ks.find((y) => y.k.same === x.same) ?? ks.find((y) => y.k.like === x.like), ks = legal.map((q) => ({ a: q, k: k(q) })); let hit: LegalAction | undefined;
      if (free(s)) { due = []; for (let i = 0; i < steps.length && !hit; i++) { const x = steps[i]!; if (x.pass) { if (steps.length === 1 && whole) hit = find(x.key, ks)?.a; break; } const f = find(x.key, ks); if (f) { hit = f.a; due = [...x.then]; steps.splice(i, 1); } } if (!hit) steps = []; /* nothing left of it can be done: the network goes on from here, and does not close the turn just because the person had nothing else to do */ }
      else if (due.length) { hit = find(due[0]!, ks)?.a; if (hit) due.shift(); else { due = []; whole = false; } }
      if (hit) { act(hit); continue; }
    }
    const o = observe(s, p, undefined, legal), { d, off } = table(o, net.rows, mine ? own : theirs, legal); if (!d) { act(off[0]!); continue; }
    const r = await net.score(d), v = mine ? r.value : -r.value; while (at.length <= s.turn - start && at.length <= turns) { if (at.length === 1 && seen) Object.assign(seen, describe(s, me)); at.push(v); }
    if (at.length > turns || n >= cap) { while (at.length <= Math.min(turns, 60)) at.push(v); return at; }
    let b = 0; r.probs.forEach((x, i) => { if (x > r.probs[b]!) b = i; }); act(off[b]!);
  }
}
/** The list the other player holds in an imagined position: they know their own. */
export function listOf(s: GameState, p: PlayerId): List { const f = s.players[p], l: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) l[c.cardNumber] = (l[c.cardNumber] ?? 0) + 1; return l; }
