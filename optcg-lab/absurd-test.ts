// absurd-test.ts: every kind of absurd.ts on a table laid by hand, next to the look-alikes that must not be named; then, on random games, no error, no unknown name, and no use of what the player cannot see.
import { cardRegistry } from "@one-piece-sim/cards"; import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { absurd, KINDS } from "./absurd.js"; import { FIELD, Rng } from "./imagine.js";
let bad = 0, n = 0; const is = (what: string, got: unknown, want: unknown) => { n++; if (got !== want) { bad++; console.log(`${what}: ${got} instead of ${want}`); } };
const step = (s: GameState, a: LegalAction): GameState => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
const all = [...cardRegistry.values()] as any[], blank = (power: number, counter: number | null = 1000) => all.find((c) => c.category === "character" && c.power === power && (c.counter ?? null) === counter && !c.rules.hasPrintedEffect && !c.rules.hasTrigger)!.cardNumber as string;
const blocker = all.find((c) => c.category === "character" && c.rules.keywords.join() === "Blocker" && c.rules.clauses.join() === "[Blocker]" && !c.rules.hasTrigger && c.power < 5000)!.cardNumber as string, lead = "OP08-001"; // 5000, nothing it does matters here
interface Side { life?: number; hand?: string[]; board?: (string | { card: string; rested?: boolean; fresh?: boolean })[]; don?: number; tired?: boolean }
/** p1 to move on turn 9, with only what is written here on the table; cards are called by player and place (p1-b0). */
function lay(a: Side, b: Side): GameState {
  let s = createGame({ gameId: "g", p1: { leader: lead, cards: Array(50).fill(blank(5000)) }, p2: { leader: lead, cards: Array(50).fill(blank(5000)) }, seed: "absurd", startingPlayer: "p1" } as any) as GameState;
  while (s.phase === "mulligan") s = step(s, getLegalActions(s, s.activePlayer).find((x) => x.type === "mulligan-decision" && x.decision === "keep")!);
  s = structuredClone(s); s.turn = 9; for (const [w, d] of [["p1", a], ["p2", b]] as [PlayerId, Side][]) {
    const p = s.players[w], don = [...p.donDeck, ...p.activeDon, ...p.restedDon]; p.deck.push(...p.life.splice(d.life ?? 3), ...p.hand.splice(0)); p.hand = (d.hand ?? []).map((cardNumber, i) => ({ instanceId: `${w}-h${i}`, cardNumber })); p.leaderRested = !!d.tired;
    p.activeDon = don.slice(0, d.don ?? 0); p.restedDon = don.slice(d.don ?? 0); p.donDeck = []; p.board = (d.board ?? []).map((x, i) => { const c = typeof x === "string" ? { card: x } as { card: string; rested?: boolean; fresh?: boolean } : x; return { instanceId: `${w}-b${i}`, cardNumber: c.card, rested: !!c.rested, playedTurn: c.fresh ? 9 : 5, attachedDon: [], powerModifiers: [] } as any; });
  } return s;
}
const pick = (s: GameState, f: (a: any) => boolean) => { const L = getLegalActions(s, s.activePlayer), x = L.find(f); if (!x) throw new Error("move not on offer: " + L.map((a) => a.summary).join(" | ")); return x; };
const name = (s: GameState, f: (a: any) => boolean) => absurd(s, s.activePlayer, getLegalActions(s, s.activePlayer), pick(s, f));
const pass = (a: any) => a.type === "pass", hit = (by: string, to: string) => (a: any) => a.type === "attack" && a.attackerInstanceId === by && a.targetInstanceId === to, give = (to: string) => (a: any) => a.type === "attach-don" && a.targetInstanceId === to, put = (i: number, on?: string) => (a: any) => a.type === "counter" && a.cardInstanceId === `p2-h${i}` && a.targetInstanceId === on;
/** The attack is on; with `counter`, blocks are over too. */
const under = (s: GameState, by: string, to: string, phase: "block" | "counter" = "counter") => { let z = step(s, pick(s, hit(by, to))); while (z.phase === "main" || (phase === "counter" && z.phase === "block")) z = step(z, pick(z, pass)); if (z.phase !== phase || z.activePlayer !== "p2") throw new Error(`not in ${phase}: ${z.phase}`); return z; };
const big = blank(7000), five = blank(5000), two = blank(2000, 1000), L1 = "p1-leader", L2 = "p2-leader";

is("turn ended on a winning attack", name(lay({}, { life: 0 }), pass), "win");
is("turn ended when no attack reaches", name(lay({ tired: true, board: [two] }, { life: 0 }), pass), undefined);
is("only a Blocker could win", name(lay({ tired: true, board: [all.find((c) => c.rules.keywords.join() === "Blocker" && c.power >= 5000 && c.rules.clauses.join() === "[Blocker]" && c.rules.donRequirement === 0)!.cardNumber] }, { life: 0 }), pass), undefined);
is("two attackers left idle", name(lay({ board: [big] }, {}), pass), "idle"); is("one attack left", name(lay({}, {}), pass), undefined); is("all rested", name(lay({ tired: true, board: [{ card: big, rested: true }] }, {}), pass), undefined);
is("a Character that cannot reach", name(lay({ board: [two] }, {}), hit("p1-b0", L2)), "dud"); is("one that can", name(lay({ board: [big] }, {}), hit("p1-b0", L2)), undefined);
is("Leader on a bigger target, its Leader in reach", name(lay({}, { board: [{ card: big, rested: true }] }), hit(L1, "p2-b0")), "dud");
is("DON!! on a rested card", name(lay({ don: 2, board: [{ card: big, rested: true }] }, {}), give("p1-b0")), "don"); is("DON!! on a card just played", name(lay({ don: 2, board: [{ card: big, fresh: true }] }, {}), give("p1-b0")), "don");
is("DON!! on an attacker", name(lay({ don: 2, board: [big] }, {}), give("p1-b0")), undefined); is("DON!! when attacks are over", name(lay({ don: 2, tired: true, board: [{ card: big, rested: true }] }, {}), give("p1-b0")), undefined);
{ const s = under(lay({ board: [big] }, { life: 0, hand: [five, five, five] }), "p1-b0", L2); is("dies with the counter in hand", name(s, pass), "die"); is("uses it", name(s, put(0)), undefined); is("puts it on another card", name(under(lay({ board: [big] }, { hand: [five], board: [five] }), "p1-b0", L2), put(0, "p2-b0")), "spare"); }
is("dies one counter short", name(under(lay({ board: [big] }, { life: 0, hand: [five] }), "p1-b0", L2), pass), undefined); is("last counter of a lost game", name(under(lay({ board: [big] }, { life: 0, hand: [five] }), "p1-b0", L2), put(0)), undefined);
is("takes a hit with Life left", name(under(lay({ board: [big] }, { life: 2, hand: [five, five, five] }), "p1-b0", L2), pass), undefined);
is("a counter that cannot be enough", name(under(lay({ board: [big] }, { hand: [five] }), "p1-b0", L2), put(0)), "hopeless"); is("the first of three that are", name(under(lay({ board: [big] }, { hand: [five, five, five] }), "p1-b0", L2), put(0)), undefined);
{ let s = under(lay({}, { hand: [five, five] }), L1, L2); is("the counter that stops it", name(s, put(0)), undefined); s = step(s, pick(s, put(0))); const more = getLegalActions(s, "p2").find(put(1)); if (more) is("one more, already stopped", absurd(s, "p2", getLegalActions(s, "p2"), more), "spare"); }
is("does not block the last blow", name(under(lay({ board: [big] }, { life: 0, board: [blocker] }), "p1-b0", L2, "block"), pass), "die"); is("keeps the Blocker, has the counters", name(under(lay({ board: [big] }, { life: 0, board: [blocker], hand: [five, five, five] }), "p1-b0", L2, "block"), pass), undefined); is("keeps the Blocker, has Life", name(under(lay({ board: [big] }, { life: 1, board: [blocker] }), "p1-b0", L2, "block"), pass), undefined);
{ // Gravity Blade puts Characters under the deck, of either player.
  let s = lay({ don: 10, hand: ["OP06-058"], board: [two] }, { board: [two] }); const at = (o: string) => (a: any) => a.type === "resolve-effect" && a.option.kind === "card" && a.option.owner === o; for (let k = 0; k < 4 && !getLegalActions(s, "p1").some(at("opponent")); k++) s = step(s, pick(s, (a) => a.type === "resolve-effect" || JSON.stringify(a).includes("p1-h0")));
  is("own card under the deck", name(s, at("self")), "side"); is("their card under the deck", name(s, at("opponent")), undefined);
}
// Random games: the answer must not change when the cards out of the player's sight are swapped.
const r = new Rng("absurd"), leads = Object.keys(FIELD), seen: Record<string, number> = {}; let choices = 0, leaks = 0;
for (let g = 0; g < 12; g++) {
  const d = () => { const l = leads[r.int(leads.length)]!; return { leader: l, cards: Object.entries(FIELD[l]![0]![1]).flatMap(([c, k]) => Array<string>(k).fill(c)) }; }; let s = createGame({ gameId: "g", p1: d(), p2: d(), seed: `absurd/${g}`, startingPlayer: "p1" } as any) as GameState;
  for (let k = 0; k < 400 && s.phase !== "finished"; k++) {
    const me = s.activePlayer, L = getLegalActions(s, me), x = L[r.int(L.length)]!; if (L.length > 1) {
      choices++; const a = absurd(s, me, L, x); if (a) { seen[a] = (seen[a] ?? 0) + 1; if (!KINDS[a]) is("name", a, "one of KINDS"); }
      const z = structuredClone(s), f = z.players[me === "p1" ? "p2" : "p1"], hid = [...f.hand, ...f.deck], nums = r.shuffle(hid.map((c) => c.cardNumber)); hid.forEach((c, i) => { c.cardNumber = nums[i]!; }); if (absurd(z, me, L, x) !== a) leaks++;
    } s = step(s, x);
  }
}
is("answers changed by hidden cards", leaks, 0); console.log(`${n} checks, ${bad} wrong; ${choices} random choices, absurd: ${JSON.stringify(seen)}`); process.exit(bad ? 1 : 0);
