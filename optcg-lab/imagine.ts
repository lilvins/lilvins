// A position a player could be in for all they know: the cards they cannot see are replaced by cards from a likely list.
// Nothing about the real hidden cards is used, not even which list the opponent brought (rule 1; checked by imagine-test.ts).
import { readFileSync } from "node:fs";
import { observe, type GameState } from "@one-piece-sim/engine-core";
import { cardRegistry } from "@one-piece-sim/cards";
import { nextInt, seedRng, type LegalAction, type PlayerId } from "@one-piece-sim/protocol";

type List = Record<string, number>;
/** field.json: for each leader, tournament lists with how many times each was seen. */
export const FIELD: Record<string, [number, List][]> = JSON.parse(readFileSync(process.env.FIELD_FILE ?? process.env.LAB_HOME + "/field.json", "utf8"));

export class Rng {
  private s; constructor(seed: string) { this.s = seedRng(seed); }
  int(n: number): number { const x = nextInt(this.s, n); this.s = x.state; return x.value; }
  unit(): number { return this.int(1 << 24) / (1 << 24); }
  shuffle<T>(a: T[]): T[] { for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; }
}

/** Cards out of sight that a player still knows (memory.ts): card by card, and groups of which only the order is unknown. */
export interface Memory { id: Map<string, string>; mixed: { ids: string[]; cards: string[] }[] }
/** What each player remembers in a position of a real game. A position without a note is played as if nothing had been kept in mind. */
export const memories = new WeakMap<GameState, Partial<Record<PlayerId, Memory>>>();
export interface Known extends Memory { seen: List; /** how far the opponent's list may be from the known ones: 0 = it is one of them */ brew?: number }
/** `recall`: also the cards put under a deck, or seen and left there. Off: with it the bot won 46.4% ±2.7 against itself without (STATO.md). The opponent's hand is then read from the log.
 * What `viewer` can name: instance -> card for every hidden-zone card they have been shown, and how many copies of each card the opponent has shown in all. */
export function knowledge(s: GameState, viewer: PlayerId, legal: readonly LegalAction[], recall = false): Known {
  const o = observe(s, viewer, undefined, [...legal]), id = new Map<string, string>(), foe = viewer === "p1" ? "p2" : "p1";
  const { publicEvents, cardFacts, ...now } = o as any;
  const walk = (x: any) => { if (!x || typeof x !== "object") return; if (typeof x.instanceId === "string" && typeof x.cardNumber === "string") id.set(x.instanceId, x.cardNumber); for (const v of Array.isArray(x) ? x : Object.values(x)) walk(v); };
  walk({ ...now, stateHash: undefined });
  // Cards that went to the opponent's hand face up stay known until they leave it. With a memory of the game this comes from there: the log alone cannot tell when one of two copies has gone.
  const held = new Map<string, string>(), kept = recall ? memories.get(s)?.[viewer] : undefined;
  if (!kept) for (const e of publicEvents) {
    if (e.type === "card-moved" && e.playerId === foe) {
      if (e.to === "hand" && e.cardNumber && e.cardInstanceId && !e.identityVisibleTo) held.set(e.cardInstanceId, e.cardNumber);
      // Copies look the same: when one goes, it counts as the known one. A card that goes unseen could be any of them.
      else if (e.from === "hand" && (!e.cardNumber || e.identityVisibleTo)) held.clear(); else if (e.from === "hand" && !held.delete(e.cardInstanceId)) { const twin = [...held].find(([, c]) => c === e.cardNumber); if (twin) held.delete(twin[0]); }
    }
  }
  // Cards being looked at right now: the log says which, in order, to the player who looks; the pending effect says where they are.
  const f = s.players[foe], recent = publicEvents.slice(-40).filter((e: any) => e.type === "card-revealed");
  const zone = new Map([...s.players[viewer].deck, ...s.players[viewer].life, ...f.deck, ...f.life].map((c) => [c.instanceId, c.cardNumber]));
  const looked = (x: any) => {
    if (!x || typeof x !== "object") return;
    const from = x.context?.source?.cardNumber, shown = from ? recent.filter((e: any) => e.sourceCardNumber === from).map((e: any) => e.cardNumber) : [];
    if (x.bindings && x.context?.sourcePlayerId === viewer) for (const ids of Object.values(x.bindings) as string[][]) {
      const ns = ids.map((i) => zone.get(i)); if (!ns.length || ns.some((n) => !n) || ids.every((i) => id.has(i))) continue;
      for (let a = shown.length - ns.length; a >= 0; a--) if (ns.every((n, j) => shown[a + j] === n)) { ids.forEach((i, j) => id.set(i, ns[j]!)); break; }
    }
    for (const v of Object.values(x)) looked(v);
  };
  if (s.pendingEffect) looked(s.pendingEffect);
  // Cards picked one by one while searching the own deck: they were on offer with their names, and are no longer once picked.
  const pick = (s.pendingEffect as any)?.playerId === viewer ? (s.pendingEffect as any).choice : undefined, own = new Set(s.players[viewer].deck.map((c) => c.instanceId));
  if (pick?.kind === "cards" && pick.selector?.player === "self" && [pick.selector.zone].flat().includes("deck")) for (const i of pick.selected ?? []) if (own.has(i)) id.set(i, zone.get(i)!);
  for (const c of f.hand) if (held.has(c.instanceId)) id.set(c.instanceId, held.get(c.instanceId)!);
  const mixed: Memory["mixed"] = []; for (const [i, c] of kept?.id ?? []) if (!id.has(i)) id.set(i, c);
  for (const g of kept?.mixed ?? []) { const cards = [...g.cards], ids = g.ids.filter((i) => { const c = id.get(i); if (c) cards.splice(cards.indexOf(c), 1); return !c; }); if (ids.length) mixed.push({ ids, cards }); }
  const seen: List = {}, add = (n: string) => { seen[n] = (seen[n] ?? 0) + 1; };
  for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash]) add(c.cardNumber);
  for (const c of [...f.hand, ...f.life, ...f.deck]) if (id.has(c.instanceId)) add(id.get(c.instanceId)!);
  const theirs = new Set([...f.hand, ...f.life, ...f.deck].map((c) => c.instanceId)); for (const g of mixed) if (theirs.has(g.ids[0]!)) g.cards.forEach(add);
  return { id, mixed, seen };
}

const logFact = [0]; for (let i = 1; i <= 60; i++) logFact.push(logFact[i - 1]! + Math.log(i));
const logChoose = (n: number, k: number) => logFact[n]! - logFact[k]! - logFact[n - k]!;
/** How likely each list is, given the cards the opponent has shown. A card that is not in the list costs a factor 100 each. */
export function listWeights(leader: string, seen: List): number[] {
  const w = (FIELD[leader] ?? []).map(([n, l]) => Object.entries(seen).reduce((a, [c, k]) => { const have = l[c] ?? 0, fit = Math.min(k, have); return a + logChoose(have, fit) - (k - fit) * Math.log(100); }, Math.log(n)));
  const m = Math.max(...w), e = w.map((x) => Math.exp(x - m)), t = e.reduce((a, b) => a + b, 0); return e.map((x) => x / t);
}
const priors = new Map<string, Map<string, number>>();
/** The opponent's list as the network sees it: the average of the tournament lists, each counted for how well it fits what has been shown. */
export function opponentPrior(leader: string, shown: readonly string[]): Map<string, number> {
  const f = FIELD[leader]; if (!f) return undefined as any; const key = leader + [...shown].sort().join(); let m = priors.get(key); if (m) return m;
  const seen: List = {}; for (const c of shown) seen[c] = (seen[c] ?? 0) + 1; const w = listWeights(leader, seen); m = new Map();
  f.forEach(([, l], i) => { if (w[i]! > 1e-3) for (const [c, n] of Object.entries(l)) m!.set(c, (m!.get(c) ?? 0) + n * w[i]!); });
  if (priors.size > 20000) priors.clear(); priors.set(key, m); return m;
}
const near = new Map<string, [string, number][]>();
/** Cards a deck builder could give this leader: those of its colours in any known list, the most played first in line, the rare ones never out of the question. */
function choices(leader: string): [string, number][] {
  let p = near.get(leader); if (p) return p; const col = (c: string) => ((cardRegistry.get(c) as any)?.colors ?? []) as string[], mine = col(leader), n = new Map<string, number>();
  for (const [l, ls] of Object.entries(FIELD)) for (const c of new Set(ls.flatMap(([, x]) => Object.keys(x)))) if (col(c).some((x) => mine.includes(x))) n.set(c, (n.get(c) ?? 0) + (l === leader ? 3 : 1));
  p = [...n].sort(([a], [b]) => (a < b ? -1 : 1)).map(([c, k]) => [c, 1 + k / 4]); near.set(leader, p); return p;
}
/** Turns some of the cards not seen yet into others the list was not known for. The more of the cards shown were a surprise, the more of the rest are. */
function rebuild(left: string[], leader: string, list: List, seen: List, brew: number, rng: Rng): void {
  const total = Object.values(seen).reduce((a, b) => a + b, 0), odd = Object.entries(seen).flatMap(([c, n]) => (n > (list[c] ?? 0) ? [c] : [])), extra = odd.reduce((a, c) => a + seen[c]! - (list[c] ?? 0), 0);
  // Before anything is shown, 1 list in 2 is taken to be a known one; each surprise speaks against it.
  const known = 0.5 * 0.88 ** -total; if (!extra && rng.unit() < known / (known + 0.5)) return; const share = Math.min(0.5, (brew * 12 + extra) / (12 + total)), pool = choices(leader), sum = pool.reduce((a, [, w]) => a + w, 0), have: List = { ...seen }; for (const c of left) have[c] = (have[c] ?? 0) + 1;
  const put = (i: number, c: string) => { if ((have[c] ?? 0) >= 4) return false; have[left[i]!]!--; have[c] = (have[c] ?? 0) + 1; left[i] = c; return true; };
  for (let i = 0; i < left.length; i++) {
    if (rng.unit() >= share) continue; if (odd.length && rng.unit() < 0.4 && put(i, odd[rng.int(odd.length)]!)) continue;
    let z = rng.unit() * sum, j = 0; while (j < pool.length - 1 && (z -= pool[j]![1]) > 0) j++; put(i, pool[j]![0]);
  }
}
/** `hand(card, copies)`: relative weight of a card being in the opponent's hand rather than in the deck; 1 = no idea. */
export type HandGuess = (card: string) => number;
/** What hands.py learned: with the network's 256 numbers about a position, how much likelier each card is to be in the opponent's hand. */
export class HandModel {
  private rank: number; private view: Float32Array; private cards: Map<string, [number[], number]>;
  constructor(from: string | { rank: number; view: number[]; cards: Record<string, [number[], number]> }) { const m = typeof from === "string" ? JSON.parse(readFileSync(from, "utf8")) : from; this.rank = m.rank; this.view = Float32Array.from(m.view); this.cards = new Map(Object.entries(m.cards)); }
  guess(feat: Float32Array): HandGuess {
    const f = new Float32Array(this.rank), kept = new Map<string, number>(); for (let i = 0; i < feat.length; i++) for (let j = 0; j < this.rank; j++) f[j]! += feat[i]! * this.view[i * this.rank + j]!;
    return (c) => { let g = kept.get(c); if (g === undefined) { const m = this.cards.get(c); g = m ? Math.exp(Math.max(-5, Math.min(5, m[0].reduce((a, x, j) => a + x * f[j]!, m[1])))) : 1; kept.set(c, g); } return g; };
  }
}

export function imagine(s: GameState, viewer: PlayerId, legal: readonly LegalAction[], seed: string, k: Known = knowledge(s, viewer, legal), weights?: number[], guess?: HandGuess): GameState {
  const rng = new Rng(seed), foe: PlayerId = viewer === "p1" ? "p2" : "p1", me = s.players[viewer], op = s.players[foe];
  // Own side: the list is known, the order is not.
  const inGroup = new Set(k.mixed.flatMap((g) => g.ids)), told = (c: { instanceId: string }) => k.id.has(c.instanceId) || inGroup.has(c.instanceId), mine = [...me.deck, ...me.life.filter((c) => !c.faceUp)].filter((c) => !told(c));
  const own = rng.shuffle(mine.map((c) => c.cardNumber).sort()), name = new Map<string, string>(); for (const g of k.mixed) { const c = rng.shuffle([...g.cards]); g.ids.forEach((x, i) => name.set(x, c[i]!)); } mine.forEach((c, i) => name.set(c.instanceId, own[i]!));
  // Opponent's side: draw a list, take away what has been shown, deal the rest.
  const lists = FIELD[op.leaderCardNumber]; if (!lists) throw new Error(`no lists for ${op.leaderCardNumber}`);
  const w = weights ?? listWeights(op.leaderCardNumber, k.seen); let r = rng.unit(), at = 0; while (at < w.length - 1 && (r -= w[at]!) > 0) at++;
  const left: string[] = []; for (const [c, n] of Object.entries(lists[at]![1])) for (let i = k.seen[c] ?? 0; i < n; i++) left.push(c); if (k.brew) rebuild(left, op.leaderCardNumber, lists[at]![1], k.seen, k.brew, rng);
  const hidden = (cs: readonly { instanceId: string }[]) => cs.filter((c) => !told(c)).map((c) => c.instanceId);
  const hand = hidden(op.hand), rest = [...hidden(op.deck), ...hidden(op.life.filter((c) => !c.faceUp))];
  rng.shuffle(left); while (left.length < hand.length + rest.length) left.push(Object.keys(lists[at]![1])[rng.int(Object.keys(lists[at]![1]).length)]!);
  left.length = hand.length + rest.length;
  if (guess && hand.length) { // weighted draw without replacement (exponential keys)
    const key = left.map((c) => -Math.log(1 - rng.unit()) / guess(c)), o = left.map((_, i) => i).sort((a, b) => key[a]! - key[b]!), inHand = new Set(o.slice(0, hand.length));
    const h = o.slice(0, hand.length).map((i) => left[i]!), d = left.filter((_, i) => !inHand.has(i)); left.splice(0, left.length, ...h, ...d);
  }
  [...hand, ...rest].forEach((x, i) => name.set(x, left[i]!));
  const put = <T extends { instanceId: string; cardNumber: string }>(cs: readonly T[]): T[] => cs.map((c) => (name.has(c.instanceId) ? { ...c, cardNumber: name.get(c.instanceId)! } : c));
  const side = (p: typeof me) => { const { knownOwnDeckTop, knownOpponentDeckTop, ...q } = p; return { ...q, hand: put(p.hand), deck: put(p.deck), life: put(p.life) } as typeof me; };
  const a = side(me); if (me.knownOwnDeckTop) a.knownOwnDeckTop = me.knownOwnDeckTop; if (me.knownOpponentDeckTop) a.knownOpponentDeckTop = me.knownOpponentDeckTop;
  // Both decks are in a new order, so the list of moves so far must not say what the opponent drew.
  const events = s.events.map((e: any) => (e.identityVisibleTo !== undefined && e.identityVisibleTo !== viewer ? { ...e, cardInstanceId: null, cardNumber: null } : e));
  const z = { ...s, seed, rngState: seedRng(`${seed}/play`), events, players: { [viewer]: a, [foe]: side(op) } as GameState["players"] }, kept = memories.get(s)?.[viewer];
  if (kept) memories.set(z, { [viewer]: kept }); return z;
}
