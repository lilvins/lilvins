// claude-test.ts [GAMES=12] [seed] [--advice=N]: rule 1 for Claude's seat (page/claude-view.ts). Two matches that look the same from that seat must give the same document, letter by letter.
// Three ways to make them: every hidden card dealt again now (ids too), every hidden card from another likely list, and the whole match played again with other cards in the opponent's hand since the first deal (swap.ts), so that the story is compared too.
// Then the reverse: no card named in the document may be one the seat has not been shown; and names lead back to the right move. --advice=N: on N choices the advisers too must say the same.
import { strict as assert } from "node:assert";
import { createGame, findOfferedAction, getLegalActions, observe, type GameState } from "@one-piece-sim/engine-core"; import { resolveMatchDecks } from "@one-piece-sim/decks"; import type { PlayerId } from "@one-piece-sim/protocol";
import { redeal } from "./hidden.js"; import { FIELD, Rng, imagine, memories } from "./imagine.js"; import { LEADERS } from "./meta.js"; import { advance } from "./memory.js"; import { withOrder } from "./control.js"; import { cardRegistry } from "@one-piece-sim/cards"; import { Net } from "./net.js"; import { offers } from "./search.js";
import { Watcher, across, choose, clean, free, view } from "./page/claude-view.js"; import { advise } from "./page/claude-advice.js"; import { swapCard, unseen } from "./page/swap.js"; import { publicly } from "./page/seen.js";
const args = process.argv.slice(2), [n = "12", seed = "claude"] = args.filter((a) => !a.startsWith("--")), advice = Number(args.find((a) => a.startsWith("--advice="))?.slice(9) ?? 0), net = await Net.load(process.env.NET ?? process.env.MODEL!, 2, 32);
const seen = { choices: 0, redealt: 0, imagined: 0, swapped: 0, swappedBack: 0, triggerTwins: 0, hiddenDiffer: 0, namesChecked: 0, orders: 0, skippedTriggers: 0, advised: 0, biggest: 0 }, bad: Record<string, { n: number; ex: string }> = {}, fail = (k: string, ex: string) => { (bad[k] ??= { n: 0, ex }).n++; };
const start = (c: any) => createGame({ gameId: "g-1", ...resolveMatchDecks(c), seed: c.seed, startingPlayer: c.startingPlayer } as any) as GameState;
/** The match from `me`'s seat after `actions`; `last` puts another position at the end, story unchanged. */
function told(c: any, actions: readonly string[], me: PlayerId, last?: (s: GameState) => GameState) { let s = start(c); const w = new Watcher(me, s); for (const id of actions) { const a = findOfferedAction(getLegalActions(s, s.activePlayer), id)!, t = advance(s, a); w.step(s, a, t); s = t; } const z = last ? last(s) : s; return { ...view(w, z, c[`${me}CustomDeck`].cards, "m"), w, s: z }; }
const first = (a: string, b: string) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `${a.slice(Math.max(0, i - 60), i + 80)}  <>  ${b.slice(Math.max(0, i - 60), i + 80)}`; };
for (let g = 0; g < Number(n); g++) {
  const r = new Rng(`${seed}/${g}`), pick = <T>(a: readonly T[]) => a[r.int(a.length)]!, deck = (id: string) => { const l = pick(LEADERS); return { id, leader: l, cards: pick(FIELD[l]!)[1] }; };
  const config: any = { p1Deck: "A", p2Deck: "B", p1CustomDeck: deck("A"), p2CustomDeck: deck("B"), p1Controller: "human", p2Controller: "scorer", seed: `${seed}/${g}`, startingPlayer: pick(["p1", "p2"]) }, me: PlayerId = g % 4 === 3 ? "p1" : "p2", foe: PlayerId = me === "p1" ? "p2" : "p1";
  let s = start(config); const w = new Watcher(me, s), actions: string[] = [], known = new Set<string>([config.p1CustomDeck.leader, config.p2CustomDeck.leader, ...Object.keys(config[`${me}CustomDeck`].cards)]), own = config[`${me}CustomDeck`].cards;
  let was: { s: GameState; a: any } | undefined; for (let k = 0; s.phase !== "finished" && k < 500; k++) {
    const p = s.activePlayer, L = getLegalActions(s, p);
    // Everything shown so far, worked out from the engine's own view and not from the document's code.
    for (const t of JSON.stringify((({ cardFacts, stateHash, ...o }) => o)(observe(s, me) as any)).match(/[A-Z]+\d*-\d{3}\b/g) ?? []) known.add(t); for (const c of memories.get(s)?.[me]?.id.values() ?? []) known.add(c); for (const x of memories.get(s)?.[me]?.mixed ?? []) x.cards.forEach((c) => known.add(c));
    if (p === me && free(L)) {
      const at = `game ${g} move ${k} ${s.phase}`, x = view(w, s, own, "m"), text = JSON.stringify(x.doc); seen.choices++; seen.biggest = Math.max(seen.biggest, text.length); try { clean(x.doc); } catch (e) { fail("internal data", `${at}: ${(e as Error).message}`); }
      for (const c of text.match(/[A-Z]+\d*-\d{3}\b/g) ?? []) { seen.namesChecked++; if (!known.has(c)) fail("card never shown", `${at}: ${c}`); }
      const h = (z: GameState) => [z.players[foe].hand, z.players[me].deck, z.players[foe].deck, z.players[me].life].flat().map((c) => c.cardNumber).join();
      for (const [name, z] of [["redealt", redeal(s, me, L, `${seed}/${g}/${k}`)], ["imagined", imagine(s, me, L, `${seed}/i/${g}/${k}`)]] as const) { const kept = memories.get(s)?.[me]; if (name === "imagined" && kept) memories.set(z, { [me]: kept }); if (h(z) !== h(s)) seen.hiddenDiffer++; seen[name]++;
        // A deal that changes serial numbers cannot carry a memory written on them: it is compared where there is none.
        if (name === "redealt" && (kept?.id.size || kept?.mixed.length)) continue; const y = JSON.stringify(view(w, z, own, "m").doc); if (y !== text) fail(name, `${at}: ${first(text, y)}`); }
      if (x.off.size !== L.length) fail("two moves with one name", at); for (const [key, a] of x.off) if (choose(s, x.off, x.legal, key) !== a.actionId) fail("a name leads elsewhere", `${at} ${key}`);
      const o = [...x.off].find(([, a]) => a.type === "resolve-effect" && a.option.kind === "order" && a.option.cards.length > 1); if (o) { const m = /^(.*:)([\d,]+)(\|\d+)?$/.exec(o[0])!, turned = `${m[1]}${m[2]!.split(",").reverse().join()}${m[3] ?? ""}`; seen.orders++; if (!choose(s, x.off, x.legal, turned)) fail("another order refused", `${at} ${turned}`); }
      if (r.int(12) === 0) { // the same match, but the opponent has held other cards all along
        let m: any = { config, actions: [...actions] }, done = 0; for (let j = 0; j < 4; j++) { const hand = told0(m).players[foe].hand, from = pick(hand.length ? hand : [{ instanceId: "", cardNumber: "" }]), can = [...unseen(m, foe)].filter(([c, q]) => q && c !== from.cardNumber); if (!from.instanceId || !can.length) break; try { m = swapCard(m, foe, from.instanceId, pick(can)[0]); done++; } catch { /* already seen */ } }
        if (done) { const y = told(m.config, m.actions, me); seen.swapped++; if (h(y.s) === h(s)) seen.swappedBack++; const b = JSON.stringify(y.doc); if (b !== text) fail("swapped", `${at}: ${first(text, b)}`);
          if (seen.advised < advice) { seen.advised++; const say = async (q: typeof y | typeof x, z: GameState, ww: Watcher) => { const a = await advise(net, z, own, new Map(ww.names), "m/1", () => undefined, undefined, { turns: 3, worlds: 4, ms: 1e9 }); delete a.msSguardo; if (a.piano) a.piano.ms = 0; clean(a); return JSON.stringify(a); }, A = await say(x, s, w), B = await say(y, y.s, y.w); if (A !== B) fail("advice", `${at}: ${first(A, B)}`); } }
      }
    }
    const { d, off } = offers(s, net, config[`${p}CustomDeck`].cards); let a = off[0]!; if (r.int(5) === 0) a = pick(L); else if (d) { const q = (await net.score(d)).probs; a = off[q.indexOf(Math.max(...q))]!; } a = withOrder(a, (n) => r.int(n));
    if (a.type === "resolve-trigger" && /skip/.test(a.optionId)) { seen.skippedTriggers++; const x = across(s, a.actionId); if (x) fail("a Trigger not used is named", JSON.stringify(x)); } else if (JSON.stringify(across(s, a.actionId)) !== JSON.stringify(publicly(s, a.actionId))) fail("line on the table", a.actionId);
    if (p === foe && a.type === "resolve-trigger" && /skip/.test(a.optionId) && was && was.a.type === "pass") {
      // The same blow on a Life card without a Trigger: from across the table nothing may tell the two apart.
      const top = was.s.players[foe].life[0]!, plain = Object.keys(config[`${foe}CustomDeck`].cards).find((c) => !(cardRegistry.get(c) as any)?.trigger && !known.has(c)), z = plain && !top.faceUp ? ({ ...was.s, players: { ...was.s.players, [foe]: { ...was.s.players[foe], life: [{ ...top, cardNumber: plain }, ...was.s.players[foe].life.slice(1)] } } } as GameState) : undefined;
      if (z) { const go = (from: GameState, more: any[]) => { let q = start(config); const v = new Watcher(me, q); actions.slice(0, -1).forEach((id) => { const b = findOfferedAction(getLegalActions(q, q.activePlayer), id)!, t = advance(q, b); v.step(q, b, t); q = t; }); const kept = memories.get(q); q = from; if (kept) memories.set(q, kept); for (const b of more) { const t = advance(q, findOfferedAction(getLegalActions(q, q.activePlayer), b.actionId) ?? getLegalActions(q, q.activePlayer).find((x) => x.type === b.type)!); v.step(q, b, t); q = t; } return { t: JSON.stringify(view(v, q, own, "m").doc), q, fresh: v.fresh }; };
        const A = go(was.s, [was.a, a]), B = go(z, [was.a]); if (!B.q.pendingTrigger && A.q.phase === B.q.phase && A.q.activePlayer === B.q.activePlayer) { seen.triggerTwins++; if (A.t !== B.t || A.fresh !== B.fresh) fail("a Trigger not used shows", `game ${g} move ${k}: ${first(A.t, B.t)}`); } }
    }
    was = { s, a }; const t = advance(s, a); w.step(s, a, t); s = t; actions.push(a.actionId);
  }
}
function told0(m: any): GameState { let s = start(m.config); for (const id of m.actions) s = advance(s, findOfferedAction(getLegalActions(s, s.activePlayer), id)!); return s; }
assert(seen.hiddenDiffer > seen.choices && seen.swapped > 0); console.log(JSON.stringify({ ...seen, bad }, null, 1)); process.exit(Object.keys(bad).length ? 1 : 0);
