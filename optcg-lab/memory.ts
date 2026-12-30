// What a player still knows about cards that went out of sight: the ones they put under their deck and in which order, the ones they looked at and left on top or in Life, the opponent's that everybody saw go under.
// A shuffle wipes it out. Cards the opponent moves where the player cannot follow them are forgotten (rule 1; checked by memory-test.ts).
import { applyOfferedAction, getLegalActions, searchRevealIsPublic, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { knowledge, memories, type Known, type Memory } from "./imagine.js";

const sides = ["p1", "p2"] as const;
type Spot = { at: string; card: string; hidden: boolean };
/** Every card that is somewhere, and whether `v` can see its face just by looking at the table. */
function spots(s: GameState, v: PlayerId): Map<string, Spot> {
  const m = new Map<string, Spot>();
  for (const p of sides) {
    const q = s.players[p], put = (zone: string, cs: readonly { instanceId: string; cardNumber: string; faceUp?: boolean }[], hidden: boolean) => { for (const c of cs) m.set(c.instanceId, { at: `${p} ${zone}`, card: c.cardNumber, hidden: hidden && !c.faceUp }); };
    put("deck", q.deck, true); put("life", q.life, true); put("hand", q.hand, p !== v); put("board", q.board, false); put("trash", q.trash, false); if (q.stage) put("stage", [q.stage], false);
  }
  return m;
}
/** Cards of `b` that did not keep their place in the line they were in, and whether that is certain: with half of them out of place nobody can say which half moved. */
function movedIn(a: string[], b: string[]): string[] {
  const inA = new Map(a.map((x, i) => [x, i])), at = b.filter((x) => inA.has(x)), n = at.map((x) => inA.get(x)!); if (n.every((x, i) => !i || x > n[i - 1]!)) return [];
  const len = n.map(() => 1), from = n.map(() => -1); let end = 0; n.forEach((x, i) => { for (let j = 0; j < i; j++) if (n[j]! < x && len[j]! + 1 > len[i]!) { len[i] = len[j]! + 1; from[i] = j; } if (len[i]! > len[end]!) end = i; });
  if (len[end]! * 2 <= n.length + 1) return at; const still = new Set<string>(); for (let i = end; i >= 0; i = from[i]!) still.add(at[i]!); return at.filter((x) => !still.has(x));
}
/** Every name written in the question being answered: the cards it is about. */
function named(x: unknown, out = new Set<string>()): Set<string> { if (typeof x === "string") out.add(x); else if (x && typeof x === "object") for (const v of Object.values(x)) named(v, out); return out; }

/** The cards `p` took from the deck with this move and had to show: the engine logs the move face down and says in a line of its own, to everybody, which card it was. Until 30 December 2026 nobody kept them in mind. */
export function searched(s: GameState, t: GameState, p: PlayerId): Map<string, string> {
  const out = new Map<string, string>(), ev = t.events.slice(s.events.length) as any[], shows = (r: any) => r?.type === "card-revealed" && r.playerId === p && r.visibleTo === undefined && searchRevealIsPublic(r.sourceCardNumber);
  ev.forEach((e, i) => { if (e.type === "card-moved" && e.playerId === p && e.from === "deck" && e.to === "hand" && e.identityVisibleTo && shows(ev[i + 1]) && ev[i + 1].cardNumber === e.cardNumber) out.set(e.cardInstanceId, e.cardNumber); });
  // The older searches hold the cards they look at and log no move.
  const e = s.pendingEffect as { playerId?: PlayerId; sourceCardNumber?: string; revealed?: { instanceId: string; cardNumber: string }[] } | undefined;
  if (e?.playerId === p && e.revealed) for (const r of ev) if (shows(r) && r.sourceCardNumber === e.sourceCardNumber) { const c = e.revealed.find((y) => y.cardNumber === r.cardNumber && !out.has(y.instanceId) && t.players[p].hand.some((h) => h.instanceId === y.instanceId)); if (c) out.set(c.instanceId, c.cardNumber); }
  return out;
}

function next(s: GameState, t: GameState, v: PlayerId): Memory {
  const foe: PlayerId = v === "p1" ? "p2" : "p1", old = memories.get(s)?.[v], was = spots(s, v), now = spots(t, v), foeActs = s.activePlayer === foe;
  let k: Known | undefined; const known = () => (k ??= knowledge(s, v, getLegalActions(s, v)));
  // Some searches take the cards they look at out of the deck until the choice is made.
  const e = s.pendingEffect as { playerId?: PlayerId; revealed?: { instanceId: string; cardNumber: string }[] } | undefined, held = new Map((e?.playerId === v ? e.revealed ?? [] : []).map((c) => [c.instanceId, c.cardNumber]));
  const seen = (x: string) => { const w = was.get(x); return w && !w.hidden ? w.card : held.get(x) ?? known().id.get(x); };
  const shown = new Map<string, string>(), lost = new Set<string>(), forget = (test: (x: string, w: Spot) => boolean) => { for (const [x, w] of was) if (test(x, w)) lost.add(x); };
  const ids = (z: GameState, p: PlayerId) => z.players[p].deck.map((c) => c.instanceId);
  for (const p of sides) {
    const a = ids(s, p), b = ids(t, p), moved = movedIn(a, b);
    // Nothing else in a game draws lots and changes the order of a deck. A few cards may come out of a shuffle as they were.
    if (JSON.stringify(s.rngState) !== JSON.stringify(t.rngState) && (moved.length || b.length < 9)) for (const x of [...a, ...b]) lost.add(x);
    else if (moved.length) {
      if (foeActs) for (const x of moved) lost.add(x);
      // Turned over and put away in one go, without a choice: the log says which, from the top.
      const top = s.players[p].deck.slice(0, moved.length), said = (t.events.slice(s.events.length) as any[]).filter((e) => e.type === "card-revealed" && e.playerId === p && (e.visibleTo === undefined || e.visibleTo === v)).map((e) => e.cardNumber);
      if (top.every((c) => moved.includes(c.instanceId)) && said.some((_, i) => top.every((c, j) => said[i + j] === c.cardNumber))) for (const c of top) shown.set(c.instanceId, c.cardNumber);
    }
  }
  // The opponent chose among cards the player could not see: any of them may be the one that went.
  if (foeActs && s.pendingEffect) { const about = named(s.pendingEffect), whole = [(s.pendingEffect as any).choice?.selector?.zone ?? []].flat() as string[]; forget((x, w) => w.hidden && w.at !== `${foe} hand` && (about.has(x) || whole.some((z) => w.at === `${foe} ${z}`))); }
  for (const [x, n] of now) { const w = was.get(x); if (w?.hidden && n.hidden && w.at === `${foe} hand` && n.at !== w.at) forget((_, y) => y.at === w.at); }
  // Cards that joined the opponent's hand for everyone to see.
  const taken = new Map<string, string>(); for (const e of t.events.slice(s.events.length) as any[]) if (e.type === "card-moved" && e.playerId === foe && e.to === "hand" && e.cardNumber && e.cardInstanceId && !e.identityVisibleTo) taken.set(e.cardInstanceId, e.cardNumber);
  for (const [x, c] of searched(s, t, foe)) taken.set(x, c);
  const id = new Map<string, string>(), mixed: Memory["mixed"] = [], under = new Map<string, string[]>();
  if (shown.size > 1 && foeActs) mixed.push({ ids: [...shown.keys()].sort(), cards: [...shown.values()].sort() }); else for (const [x, c] of shown) id.set(x, c);
  for (const [x, c] of old?.id ?? []) if (now.get(x)?.hidden && !lost.has(x)) id.set(x, c);
  for (const [x, n] of now) {
    if (n.at === `${foe} hand` && taken.has(x)) { id.set(x, taken.get(x)!); continue; } if (!n.hidden || lost.has(x) || id.has(x)) continue; const w = was.get(x), came = w?.at !== n.at; if (!came && !s.pendingEffect) continue; if (n.at === `${foe} hand` && w?.hidden !== false) continue;
    const c = seen(x); if (!c) continue; if (came && foeActs && n.at !== `${foe} hand` && w && !w.hidden) under.set(n.at, [...(under.get(n.at) ?? []), x]); else id.set(x, c);
  }
  // A card left the opponent's hand face up. Copies look the same: the player knows how many of those they had seen are left, not whether this was one of them.
  const gone: string[] = []; for (const [x, w] of was) { const n = now.get(x); if (w.at !== `${foe} hand` || !n || n.hidden) continue; gone.push(n.card); if (old?.id.has(x)) continue; const copy = [...old?.id ?? []].find(([y, c]) => c === n.card && id.has(y) && was.get(y)?.at === w.at && now.get(y)?.at === w.at); if (copy) id.delete(copy[0]); }
  // Several cards the opponent put away together: which ones is known, in what order is not.
  for (const g of under.values()) if (g.length > 1) mixed.push({ ids: g.sort(), cards: g.map((x) => seen(x)!).sort() }); else id.set(g[0]!, seen(g[0]!)!);
  for (const g of old?.mixed ?? []) {
    if (g.ids.some((x) => lost.has(x)) || (g.cards.some((c) => gone.includes(c)) && g.ids.some((x) => was.get(x)?.at === `${foe} hand`))) continue; const left = [...g.cards], out = (c: string) => { const i = left.indexOf(c); if (i >= 0) left.splice(i, 1); };
    const rest = g.ids.filter((x) => { const n = now.get(x), c = n && !n.hidden ? n.card : id.get(x); if (c) out(c); return !c; }); if (rest.length === 1) id.set(rest[0]!, left[0]!); else if (rest.length) mixed.push({ ids: rest, cards: left });
  }
  return { id, mixed };
}
/** Notes what each player knows after a move; returns the new position. */
export function remember(s: GameState, t: GameState): GameState { memories.set(t, { p1: next(s, t, "p1"), p2: next(s, t, "p2") }); return t; }
/** A move of a real game. Moves tried in the head do not need it: nobody imagines from there again. */
export const advance = (s: GameState, a: LegalAction): GameState => remember(s, applyOfferedAction(s, toGameAction(a, s.revision), a).state);
