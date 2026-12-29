// memory-test.ts games [seed]: what a player keeps in mind (memory.ts), in games played at random, two out of three with Franky or Buggy, who search a lot, against any Leader.
// 1. It is true, and nothing a player put under the deck knowingly is missing. 2. Rule 1: from a position the player cannot tell apart, after a move that looks the same to them, they remember the same; also when the opponent put their cards away in another order.
// 3. A shuffle leaves nothing. 4. The odds of a draw count only the cards that can still come.
// memory-test.ts FILE.json MOVE CARD: a saved match; how often CARD is in the next 5 cards at that move, as imagined with and without memory.
import { strict as assert } from "node:assert"; import { readFileSync } from "node:fs";
import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { resolveMatchDecks } from "@one-piece-sim/decks"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol"; import { FIELD, Rng, imagine, knowledge, memories } from "./imagine.js"; import { advance, remember } from "./memory.js";
const [what = "40", b = "memory", card = ""] = process.argv.slice(2), sides = ["p1", "p2"] as const, step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
/** How often one of `n` cards on top of the deck is `c`, in positions imagined for the player. */
const odds = (s: GameState, v: PlayerId, c: string, n: number, recall: boolean, times: number) => { const L = getLegalActions(s, v), k = knowledge(s, v, L, recall); let hit = 0; for (let i = 0; i < times; i++) if (imagine(s, v, L, `odds${i}`, k).players[v].deck.slice(0, n).some((x) => x.cardNumber === c)) hit++; return hit / times; };
/** The right answer, worked out: a copy the player knows to be on top is certain (they may be looking at it right now, in the middle of a search); otherwise copies among the cards they cannot place, drawn for the places left. */
const exact = (s: GameState, v: PlayerId, c: string, n: number) => {
  const k = knowledge(s, v, getLegalActions(s, v)), p = s.players[v], top = p.deck.slice(0, n), group = (x: { instanceId: string }) => k.mixed.some((g) => g.ids.includes(x.instanceId)); if (top.some(group)) return; if (top.some((x) => k.id.get(x.instanceId) === c)) return 1;
  const out = [...p.deck, ...p.life.filter((x) => !x.faceUp)].filter((x) => !k.id.has(x.instanceId) && !group(x)), copies = out.filter((x) => x.cardNumber === c).length, draws = top.filter((x) => !k.id.has(x.instanceId)).length; let none = 1; for (let i = 0; i < draws; i++) none *= Math.max(0, out.length - copies - i) / (out.length - i); return 1 - none;
};
if (what.endsWith(".json")) {
  const { config, actions } = JSON.parse(readFileSync(what, "utf8")).games[0].save; let s: GameState = createGame({ gameId: "g-1", ...resolveMatchDecks(config), seed: config.seed, startingPlayer: config.startingPlayer } as any);
  for (const id of actions.slice(0, Number(b))) s = advance(s, findOfferedAction(getLegalActions(s, s.activePlayer), id)!);
  const v = s.activePlayer, d = s.players[v].deck, m = memories.get(s)![v]!; console.log(JSON.stringify({ turn: s.turn, player: v, deck: d.length, life: s.players[v].life.length, placed: d.map((x) => (m.id.has(x.instanceId) ? m.id.get(x.instanceId) : "?")).join(" "), without: odds(s, v, card, 5, false, 4000), with: odds(s, v, card, 5, true, 4000), right: exact(s, v, card, 5) }, null, 1)); process.exit(0);
}
const every = Object.keys(FIELD), n = { moves: 0, twins: 0, orders: 0, spied: 0, own: 0, ownKnown: 0, foePublic: 0, taken: 0, copies: 0, dropped: 0, kept: 0, groups: 0, shuffles: 0, odds: 0 }, bad: Record<string, number> = {}, fail = (m: string) => { bad[m.slice(0, 220)] = (bad[m.slice(0, 220)] ?? 0) + 1; };
const deck = (l: string, x: Record<string, number>) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
const view = (s: GameState, v: PlayerId) => { const { stateHash, ...o } = observe(s, v, undefined, getLegalActions(s, v)) as any; return JSON.stringify(o); };
/** What is remembered, by place and not by serial number. */
const told = (s: GameState, v: PlayerId) => { const at = new Map<string, string>(); for (const p of sides) for (const z of ["deck", "life", "hand"] as const) s.players[p][z].forEach((c, i) => at.set(c.instanceId, z === "hand" && p !== v ? `${p} hand` : `${p} ${z} ${i}`)); const m = memories.get(s)![v]!; return JSON.stringify([[...m.id].map(([i, c]) => `${at.get(i)}=${c}`).sort(), m.mixed.map((g) => [g.ids.map((i) => at.get(i)).sort(), g.cards])]); };
{ // The position that showed the mistake, by its numbers: 31 cards in the deck, the last 11 put there by the player with two of the four OP18-027, 3 Life cards. One of the next 5 is an OP18-027 in 39.5% of the cases, not in 49.4%.
  const under = "OP09-078 OP15-078 OP18-027 OP18-027 PRB02-005 OP09-078 OP18-078 OP18-061 OP15-078 PRB02-005 EB02-035".split(" "), L = "OP18-021", g: GameState = createGame({ gameId: "g", p1: deck(L, FIELD[L]![0]![1]), p2: deck(L, FIELD[L]![0]![1]), seed: "case", startingPlayer: "p1" } as any), me = g.players.p1, all = [...me.deck, ...me.hand];
  const face = (i: number) => (i < 11 ? under[i]! : i < 13 ? "OP18-027" : "OP18-034"), c = all.slice(0, 34).map((y, i) => ({ instanceId: y.instanceId, cardNumber: face(i) })), put = (d: typeof c, trash: typeof c) => ({ ...g, phase: "main", activePlayer: "p1", turnPlayerId: "p1", players: { ...g.players, p1: { ...me, hand: [], deck: d, life: c.slice(31), trash } } }) as unknown as GameState;
  const hid = [c[11]!, ...c.slice(13, 31), c[12]!], before = put(hid, c.slice(0, 11)), after = put([...hid, ...c.slice(0, 11)], []); remember(before, after); const w = odds(after, "p1", "OP18-027", 5, true, 4000), o = odds(after, "p1", "OP18-027", 5, false, 4000);
  if (Math.abs(w - 0.395) > 0.03 || Math.abs(o - 0.494) > 0.03) fail(`the case of the 11 cards: ${w} with memory, ${o} without`); console.log(`the 11 cards put under: ${(100 * w).toFixed(1)}% with memory (right: 39.5), ${(100 * o).toFixed(1)}% without (49.4)`);
}
{ // In the middle of a search: the player looks at four cards and one is an OP09-056, so it is certain to be in the next 5; an ST25-005 is not among them, and can only be the fifth.
  const L = "OP09-042", list = deck(L, FIELD[L]![0]![1]); let g: GameState = createGame({ gameId: "g", p1: list, p2: list, seed: "search", startingPlayer: "p1" } as any); while (g.phase !== "main" || g.activePlayer !== "p1") { const A = getLegalActions(g, g.activePlayer); g = advance(g, A.find((a: any) => a.decision === "keep") ?? A[0]!); }
  const looked = ["OP09-056", "EB05-021", "OP09-048", "OP18-059"], me = g.players.p1, z = { ...g, players: { ...g.players, p1: { ...me, hand: me.hand.map((c, i) => (i ? c : { ...c, cardNumber: "OP09-056" })), deck: me.deck.map((c, i) => ({ ...c, cardNumber: looked[i] ?? (i % 5 ? "ST25-004" : "ST25-005") })) } } } as GameState; remember(g, z);
  const t = advance(z, getLegalActions(z, "p1").find((a: any) => a.type === "play-card" && a.cardInstanceId === me.hand[0]!.instanceId)!), w = exact(t, "p1", "ST25-005", 5)!, o = odds(t, "p1", "ST25-005", 5, true, 4000); if (!t.pendingEffect) fail("the search did not start");
  if (exact(t, "p1", "OP09-056", 5) !== 1 || odds(t, "p1", "OP09-056", 5, true, 500) !== 1 || Math.abs(o - w) > 0.03 || w > 0.3) fail(`in the middle of a search: ${o} instead of ${w}`);
}
{ // Two copies in the opponent's hand, one of them known: whichever is thrown away, the player sees the same card go and must be left knowing the same.
  const l = deck("OP18-021", FIELD["OP18-021"]![0]![1]), g: GameState = createGame({ gameId: "g", p1: l, p2: l, seed: "copies", startingPlayer: "p2" } as any), q = g.players.p2, hand = q.hand.map((c, i) => (i < 2 ? { ...c, cardNumber: "OP18-034" } : c)), s = { ...g, phase: "main", activePlayer: "p2", players: { ...g.players, p2: { ...q, hand } } } as GameState;
  memories.set(s, { p1: { id: new Map([[hand[0]!.instanceId, "OP18-034"]]), mixed: [] } }); const left = [0, 1].map((i) => { const t = { ...s, players: { ...s.players, p2: { ...q, hand: hand.filter((_, j) => j !== i), trash: [hand[i]!] } } } as GameState; remember(s, t); return told(t, "p1"); }); if (left[0] !== left[1]) fail(`tells two copies apart: ${left.join(" / ")}`);
}
for (let i = 0; i < Number(what); i++) {
  const r = new Rng(`${b}${i}`), two = [[every[r.int(every.length)]!, "OP18-021", "OP09-042"][i % 3]!, every[r.int(every.length)]!], lists = two.map((l) => FIELD[l]![r.int(FIELD[l]!.length)]![1]); let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: `${b}${i}`, startingPlayer: i & 2 ? "p2" : "p1" } as any);
  for (let k = 0; s.phase !== "finished" && k < 1500; k++) {
    const p = s.activePlayer, L = getLegalActions(s, p), a = L[r.int(L.length)]!, t = advance(s, a); n.moves++;
    for (const v of sides) {
      const m = memories.get(t)![v]!, q = v === "p1" ? "p2" : "p1", real = new Map([...t.players.p1.deck, ...t.players.p2.deck, ...t.players.p1.life, ...t.players.p2.life, ...t.players[q].hand].map((c) => [c.instanceId, c.cardNumber]));
      n.kept += m.id.size; n.groups += m.mixed.length; for (const [x, c] of m.id) if (real.get(x) !== c) fail("remembers the wrong card"); for (const g of m.mixed) if (g.ids.map((x) => real.get(x)).sort().join() !== [...g.cards].sort().join()) fail("remembers the wrong group");
      // The cards this move put under the deck.
      if (s.phase !== "mulligan") { const old = s.players[v].deck.map((c) => c.instanceId), last = old.at(-1), now = t.players[v].deck, from = now.findIndex((c) => c.instanceId === last); if (p === v && from >= 0 && JSON.stringify(s.rngState) === JSON.stringify(t.rngState)) for (const c of now.slice(from + 1)) { n.own++; if (m.id.has(c.instanceId)) n.ownKnown++; else fail(`own card not remembered: ${(a as any).summary?.slice(0, 80)}`); } }
      for (const c of t.players[q].deck) if ([...s.players[q].board, ...s.players[q].trash].some((x) => x.instanceId === c.instanceId)) { n.foePublic++; if (!m.id.has(c.instanceId) && !m.mixed.some((g) => g.ids.includes(c.instanceId))) fail("a card everybody saw go under is not remembered"); }
      if (s.phase === "mulligan") continue;
      // Cards the opponent took face up are still known in hand, unless a copy of them has been played.
      for (const [x, c] of knowledge(t, v, getLegalActions(t, v), false).id) if (t.players[q].hand.some((y) => y.instanceId === x)) { n.taken++; if (!m.id.has(x)) { n.copies++; if (![...t.players[q].board, ...t.players[q].trash].some((y) => y.cardNumber === c) && t.players[q].stage?.cardNumber !== c) { n.dropped++; fail("forgets a card taken face up"); } } }
      // Rule 1: another position that looks the same.
      const seen = view(t, v), mine = told(t, v); if (k % 3 === 0) try { const z = imagine(s, v, getLegalActions(s, v), `${b}${i}/${k}`), y = getLegalActions(z, p).find((x) => x.actionId === a.actionId); if (y) { const u = step(z, y); if (view(u, v) === seen) { n.twins++; remember(z, u); if (told(u, v) !== mine) fail(`depends on hidden cards: ${(a as any).summary?.slice(0, 80)}`); } } } catch (e) { if (!/INVALID|MISSING/.test(String(e))) throw e; }
      // ... and another choice of the opponent that looks the same.
      if (p !== v && s.pendingEffect) for (const y of L.slice(0, 12)) if (y !== a) { const u = step(s, y); if (view(u, v) !== seen) continue; n.orders++; remember(s, u); if (told(u, v) !== mine) fail(`tells the opponent's choices apart: ${(a as any).summary?.slice(0, 80)}`); }
      // ... even for a player who had seen every card the opponent is choosing among.
      if (p !== v && s.pendingEffect) { const was = memories.get(s)!, all = new Map([...s.players[p].deck, ...s.players[p].hand, ...s.players[p].life].map((c) => [c.instanceId, c.cardNumber])); memories.set(s, { ...was, [v]: { id: all, mixed: [] } }); let first: string | undefined; for (const y of [a, ...L.slice(0, 12)]) { const u = step(s, y); if (view(u, v) !== seen) continue; remember(s, u); const now = told(u, v); if (first !== undefined && now !== first) fail(`follows cards nobody could follow: ${(y as any).summary?.slice(0, 80)}`); first ??= now; n.spied++; } memories.set(s, was); }
    }
    if (k % 40 === 39) for (const v of sides) { // a shuffle
      const d = new Rng(`${b}/${i}/${k}`).shuffle([...t.players[v].deck]), had = memories.get(t)![v]!.id.size, u = { ...t, rngState: { ...(t.rngState as any), value: (t.rngState as any).value + 1 }, players: { ...t.players, [v]: { ...t.players[v], deck: d } } } as GameState; remember(t, u); if (had) n.shuffles++; for (const w of sides) if (d.some((c) => memories.get(u)![w]!.id.has(c.instanceId))) fail("remembers through a shuffle");
    }
    if (n.odds < 12 && k % 15 === 0 && s.phase !== "mulligan" && t.phase !== "finished") for (const v of sides) { const known = t.players[v].deck.filter((c) => memories.get(t)![v]!.id.has(c.instanceId)); if (known.length < 5 || t.players[v].deck.length < 12) continue; const c = known[0]!.cardNumber, want = exact(t, v, c, 5); if (want === undefined) continue; const got = odds(t, v, c, 5, true, 2000); n.odds++; if (Math.abs(got - want) > 4.5 * Math.sqrt(Math.max(want * (1 - want), 0.001) / 2000)) fail(`odds ${got} instead of ${want}`); }
    s = t;
  }
}
console.log(JSON.stringify({ ...n, bad }, null, 1)); assert.ok(n.own > 0 && n.twins > 0 && n.shuffles > 0 && n.odds > 0, "nothing was tried"); process.exit(Object.keys(bad).length ? 1 : 0);
