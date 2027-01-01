// One match between two bots of the world. Every bot is the same network with its own list, its own tactics (tactics.json) and its own strength. Nobody sees hidden cards: each choice is made from observe() and from the public table.
// A match is kept as the place of each move among the legal ones: the page plays it again on the engine.
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { table, type Net } from "./net.js";
import { Rng } from "./imagine.js";
import { Clumsy, faultsFor, WHOLE } from "./faults.js";
import { kind, lean, toll, liking, read, strong, type Tactic } from "./tactics.js";
import { pick, type Mind } from "./search.js";
import { PLAN, Planner, type PlanOptions } from "./plan.js"; import { FORTE, ideas, starts as opens } from "./forte.js"; import { advance } from "./memory.js";

export type List = Record<string, number>;
export interface Side { id: string; leader: string; cards: List; /** names in tactics.json, or a way to play written out, as the bots with an agent do (world/live.py) */ tactics: (string | Tactic)[]; /** in what share of its turns it follows its style (the first tactic); always, if left out */ trust?: number; /** plans it only gets as suggestions, one list of tactics each: one more way to play the turn, judged like the others (option `hints` of plan.ts) */ hints?: Tactic[][]; /** its taste: tactics that only settle choices it finds about as good as each other */ taste?: (string | Tactic)[]; level: string; /** its own mistakes (faults.json); drawn from its id if left out */ faults?: string[]; /** a network and a planner of its own, when the two sides are not the same system (cento.py) */ own?: { net?: Net; pilot?: PlanOptions } }
/** The old way of making mistakes, kept only to measure the new one against it: how often a bot plays by feel instead of its favourite move, and how evenly it then picks among all its moves: the power given to the network's probabilities, 1 as they are, 0 all alike. LEVELS adds others for `check`. */
export const SLIP: Record<string, readonly [often: number, power: number]> = { "medio-caso": [0.06, 0.2], "debole-caso": [0.15, 0.2], ...JSON.parse(process.env.LEVELS ?? "{}") };
export const deck = (leader: string, cards: List) => ({ leader, cards: Object.entries(cards).flatMap(([c, k]) => Array<string>(k).fill(c)) });
export const book = read(process.env.LAB_HOME + "/tactics.json");
export const waysOf = (names: readonly (string | Tactic)[]): Tactic[] => names.map((t) => { if (typeof t !== "string") return t; if (!book[t]) throw new Error(`no tactic ${t}`); return book[t]!; });
/** What a bot did in a match, to tell the styles apart by their moves. `soon`: counters and blocks with 3 Life or more. */
const did = () => ({ early: 0, face: 0, board: 0, guard: 0, soon: 0, before: 0, change: 0, curve: {} as Record<string, number> });
/** The winner of the die roll starts, unless one of its tactics or the table of the strongest bot (forte.json) says otherwise for this opponent. */
const begins = (w: Side, o: Side): boolean => !waysOf(w.tactics).some((t) => t.start === "second" && (!t.when?.leader || t.when.leader === w.leader) && (!t.when?.foe || t.when.foe === o.leader)) && opens(w.leader, o.leader);

/** Moves this close to the best count as good as it: for the network alone (0.7: at least half as likely) and for the bot that plans whole turns (its score weighs what it saw ahead, so the same gap is a much smaller part of a match). */
export const NEAR = { net: 0.7, plan: 1.5, ...JSON.parse(process.env.NEAR ?? "{}") } as { net: number; plan: number };
export const pilotOf = (text: string): PlanOptions => ({ ...PLAN, ...Object.fromEntries(text.split(",").filter(Boolean).map((x) => { const [k, v] = x.split("="); return [k, Number(v)]; })) });
/** The strongest bot we have (forte.json), unless PILOT says otherwise. Every match is played by it, trials too: that is the user's rule. PILOT=net asks on purpose for the network alone. */
export const STRONG = FORTE.pilot, pilotFor = (text = process.env.PILOT ?? STRONG): PlanOptions | undefined => (text === "net" ? undefined : pilotOf(text || STRONG));
/** `opening`: moves already made, from the `moves` of a match with the same lists and the same `id`: the bots take over after them. With suggestions (`hints`) the result says in `hinted` when one first brought a way to play that nothing else had, [its move or -1, how many, how many were chosen], for each side. `starts` fixes who begins. `pilot`: both plan whole turns (plan.ts) with these options, instead of playing the network's favourite move. `tape` is the table each time it changes: [move, turn, Life of a, Life of b, Characters of a, Characters of b]. `slips`: the moves made by mistake, [move, fault]. */
export async function bout(net: Net, a: Side, b: Side, id: string, starts?: Side, pilot?: PlanOptions, opening: readonly (number | string)[] = []) {
  const r = new Rng(id), who = { p1: a, p2: b } as Record<PlayerId, Side>, die: PlayerId = r.int(2) ? "p2" : "p1", other: PlayerId = die === "p1" ? "p2" : "p1", first = starts ? (starts === a ? "p1" : "p2") : begins(who[die], who[other]) ? die : other;
  const ways = { p1: waysOf(a.tactics), p2: waysOf(b.tactics) }, moves: (number | string)[] = [], tape: number[][] = [], slips: [number, string][] = [], c = { p1: did(), p2: did() };
  const keen = new Map<string, boolean>(), now = (p: PlayerId, turn: number) => { const w = ways[p], k = `${p}${w[0]?.per === "match" ? "" : turn}`, t = who[p].trust; if (t === undefined) return w; if (!keen.has(k)) keen.set(k, new Rng(`${id}/${k}`).unit() < t); return keen.get(k) ? w : w.slice(1); };
  const tastes = { p1: waysOf(a.taste ?? []), p2: waysOf(b.taste ?? []) }, mind = (p: PlayerId): Mind => ({ near: NEAR.plan, nearNet: NEAR.net, ...ideas(who[p].leader, who[p === "p1" ? "p2" : "p1"].leader), ...(who[p].hints?.length ? { hint: (n: number) => { const h = who[p].hints![n]; return h && ((q, off, z, me) => lean(q, off, z, me, h)); } } : {}), ...(ways[p].length ? { odds: (q, off, s, me) => lean(q, off, s, me, now(me, s.turn)), ...(ways[p].some((t) => t.purse) ? { toll: (s, me) => toll(s, me, now(me, s.turn)) } : {}) } : {}), ...(tastes[p].length ? { like: (s, me, off) => liking(s, me, tastes[me], off) } : {}) });
  const heads = pilot && { p1: new Planner(a.own?.net ?? net, a.cards, a.own?.pilot ?? pilot, mind("p1")), p2: new Planner(b.own?.net ?? net, b.cards, b.own?.pilot ?? pilot, mind("p2")) }; const notes = !!pilot && [pilot, a.own?.pilot, b.own?.pilot].some((y) => y && y.recall > 0); // someone keeps cards in mind (memory.ts)
  const clumsy = { p1: new Clumsy(id, a.faults ?? faultsFor(a.id, a.level), a.level), p2: new Clumsy(id, b.faults ?? faultsFor(b.id, b.level), b.level) };
  const hinted = { p1: -1, p2: -1 };
  let s = createGame({ gameId: "g", p1: deck(a.leader, a.cards), p2: deck(b.leader, b.cards), seed: id, startingPlayer: first } as any) as GameState;
  const shot = () => { const { p1, p2 } = s.players, t = [moves.length, s.phase === "mulligan" ? 0 : s.turn, p1.life.length, p2.life.length, p1.board.length, p2.board.length], o = tape.at(-1); if (!o || t.slice(1).some((v, k) => v !== o[k + 1])) tape.push(t); }; shot();
  for (let k = 0; s.phase !== "finished" && k < 1500; k++) {
    const me = s.activePlayer, L = getLegalActions(s, me), t = c[me]; let x = L[0]!;
    if (k < opening.length) x = L.find((y, i) => y.actionId === opening[k] || i === opening[k])!;
    else if (L.length > 1 && heads) { x = await heads[me].choose(s, `${id}/${me}`, undefined, L); if (heads[me].fresh && hinted[me] < 0) hinted[me] = moves.length; }
    else if (L.length > 1) {
      const mine = who[me].own?.net ?? net, { d, off } = table(observe(s, me, undefined, L), mine.rows, who[me].cards, L);
      if (!d) x = off[0]!;
      else {
        let p = lean((await mine.score(d)).probs, off, s, me, now(me, s.turn), L); const [often, power] = SLIP[who[me].level] ?? [0, 1], oops = clumsy[me].slip(p, off, s, me, L);
        if (oops) { x = oops.move; if (oops.first || !WHOLE.has(oops.fault)) slips.push([moves.length, oops.fault]); } else if (r.unit() < often) { p = p.map((q) => q ** power); let z = r.unit() * p.reduce((m, q) => m + q, 0), i = 0; while (i < p.length - 1 && (z -= p[i]!) > 0) i++; x = off[i]!; } else { const like = liking(s, me, tastes[me], L); x = off[like ? pick(p.map((q) => Math.log(Math.max(q, 1e-6))), off.map(like), NEAR.net) : p.indexOf(Math.max(...p))]!; }
      }
    }
    const q = kind(x, me);
    if (q === "face") { t.face++; if (s.turn <= 6) t.early++; }
    if (q === "board") t.board++;
    if (q === "guard") { t.guard++; if (s.players[me].life.length >= 3) t.soon++; }
    if (q === "develop" && L.some(strong)) t.before++;
    if (x.type === "mulligan-decision" && x.decision !== "keep") t.change++;
    if (x.type === "play-card") { const y = `${s.players[me].hand.find((h) => h.instanceId === x.cardInstanceId)!.cardNumber}@${(s.turn + 1) >> 1}`; t.curve[y] = (t.curve[y] ?? 0) + 1; }
    { const hero = s.players[me], own = s.turnPlayerId === me && s.phase === "main", up = hero.board.filter((q: any) => !q.rested).length, has = hero.hand.some((q) => q.cardNumber === "OP01-055"), T = (s.turn + 1) >> 1; if (own && has) t.curve[`HAD@${T}`] = 1; if (own && has && up >= 2 && L.some((y: any) => y.type === "activate-main" && y.sourceCardNumber === "OP01-055")) t.curve[`CAN@${T}`] = 1; if (x.type === "activate-main" && (x as any).sourceCardNumber === "OP01-055") { const y = `SAM@${T}:${Math.min(up, 2)}`; t.curve[y] = (t.curve[y] ?? 0) + 1; } }
    const at = L.findIndex((y) => y.actionId === x.actionId); moves.push(at < 0 ? x.actionId : at); s = notes ? advance(s, x) : applyOfferedAction(s, toGameAction(x, s.revision), x).state; shot();
  }
  return { id, a: a.id, b: b.id, first: who[first].id, won: s.winner ? who[s.winner].id : null, turns: s.turn, life: [s.players.p1.life.length, s.players.p2.life.length], did: [c.p1, c.p2], moves, tape, slips, ...(heads && (a.hints || b.hints) ? { hinted: (["p1", "p2"] as const).map((p) => [hinted[p], heads[p].fresh, heads[p].took] as const) } : {}) };
}
