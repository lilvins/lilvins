// swap-test.ts [GAMES=40] [seed]: matches between two players moving at random; at random points a card in p1's or p2's hand is changed, and nothing else may be: same moves, same table, same order of everything else, also in what comes later.
import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { resolveMatchDecks } from "@one-piece-sim/decks";
import { META } from "../meta.js"; import { Rng } from "../imagine.js"; import { rerun } from "./tale.js"; import { swapCard, unseen } from "./swap.js";
const [n = "40", seed = "swap"] = process.argv.slice(2), L = Object.keys(META); let tries = 0, done = 0, twice = 0, bad = 0, ms = 0; const why = new Map<string, number>();
for (let g = 0; g < Number(n); g++) {
  const r = new Rng(`${seed}/${g}`), pick = <T>(a: readonly T[]) => a[Math.floor(r.unit() * a.length)]!, deck = (id: string) => { const l = pick(L); return { id, leader: l, cards: (META as any)[l].list }; };
  const config: any = { p1Deck: "A", p2Deck: "B", p1CustomDeck: deck("A"), p2CustomDeck: deck("B"), p1Controller: "human", p2Controller: "scorer", seed: `${seed}/${g}`, startingPlayer: pick(["p1", "p2"]) };
  const all: string[] = []; let s = createGame({ gameId: "g", ...resolveMatchDecks(config), seed: config.seed, startingPlayer: config.startingPlayer } as any) as GameState;
  while (s.phase !== "finished" && all.length < 400) { const a = pick(getLegalActions(s, s.activePlayer)); all.push(a.actionId); s = applyOfferedAction(s, toGameAction(a, s.revision), a).state as GameState; }
  for (let k = 0; k < 6; k++) {
    const actions = all.slice(0, Math.floor(r.unit() * all.length)), at = (m: any) => m.actions.length ? rerun({ ...resolveMatchDecks(m.config), seed: config.seed, startingPlayer: config.startingPlayer } as any, m.actions).at(-1)!.after : createGame({ gameId: "g", ...resolveMatchDecks(m.config), seed: config.seed, startingPlayer: config.startingPlayer } as any) as GameState;
    const me = pick(["p1", "p2"] as const), m = { config, actions }, a = at(m), hand = a.players[me].hand; if (!hand.length || a.phase === "finished") continue;
    const from = pick(hand), can = [...unseen(m, me)].filter(([c, k]) => k && c !== from.cardNumber); if (!can.length) continue; const to = pick(can)[0]; tries++; const t = performance.now();
    let x; try { x = swapCard(m, me, from.instanceId, to); } catch (e) { const w = (e as Error).message; why.set(w, (why.get(w) ?? 0) + 1); continue; } finally { ms = Math.max(ms, performance.now() - t); }
    done++; const b = at(x), i = hand.indexOf(from), nums = (s: GameState) => (["p1", "p2"] as const).map((p) => { const q = s.players[p]; return { hand: q.hand.map((c) => c.cardNumber), deck: q.deck.map((c) => c.cardNumber), life: q.life.map((c) => c.cardNumber), board: q.board.map((c) => c.cardNumber), trash: q.trash.map((c) => c.cardNumber), don: [q.activeDon.length, q.restedDon.length] }; }), A = nums(a), B = nums(b), pi = me === "p1" ? 0 : 1;
    const diff = JSON.stringify(A[1 - pi]) === JSON.stringify(B[1 - pi]) && B[pi]!.hand[i] === to && [...A[pi]!.deck, ...A[pi]!.life].filter((c, j) => c !== [...B[pi]!.deck, ...B[pi]!.life][j]).length === 1 && A[pi]!.hand.filter((c, j) => c !== B[pi]!.hand[j]).length === 1 && JSON.stringify([A[pi]!.board, A[pi]!.trash, A[pi]!.don]) === JSON.stringify([B[pi]!.board, B[pi]!.trash, B[pi]!.don]) && JSON.stringify(a.rngState) === JSON.stringify(b.rngState);
    if (!diff) { bad++; console.log("WRONG", g, actions.length, me, from.cardNumber, to); }
    // and back again
    try { const y = swapCard(x, me, b.players[me].hand[i]!.instanceId, from.cardNumber), c = nums(at(y)); if (JSON.stringify(c[pi]!.hand) === JSON.stringify(A[pi]!.hand)) twice++; else { bad++; console.log("BACK WRONG", g); } } catch (e) { bad++; console.log("BACK", g, actions.length, (e as Error).message); }
  }
}
console.log({ tries, done, back: twice, bad, slowest_ms: Math.round(ms) }, Object.fromEntries(why)); process.exit(bad ? 1 : 0);
