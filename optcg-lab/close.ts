// close.ts GAME.json DEALS: could the bot win on turn 11 (move 199) by playing Linlin and attacking only the Leader, against the best defence?
import { readFileSync } from "node:fs"; import { createGame, findOfferedAction, getLegalActions, applyOfferedAction, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import { resolveMatchDecks } from "@one-piece-sim/decks"; import { say } from "./page/say.js"; import { Rng, imagine, knowledge, listWeights } from "./imagine.js"; import { advance } from "./memory.js";
const { config, actions } = JSON.parse(readFileSync(process.argv[2]!, "utf8")).games[0].save, DEALS = Number(process.argv[3] ?? 0);
let s: GameState = createGame({ gameId: "g-1", ...resolveMatchDecks(config), seed: config.seed, startingPlayer: config.startingPlayer } as any);
const step = (z: GameState, a: any) => applyOfferedAction(z, toGameAction(a, z.revision), a).state, tail = (a: any) => a.actionId.replace(/^r\d+:/, "");
for (const id of actions.slice(0, 199)) s = advance(s, findOfferedAction(getLegalActions(s, s.activePlayer), id)!);
console.log("state keys", Object.keys(s).join(" "));
const J = JSON.stringify, num = new Map<string, string>();
const side = (x: any) => J([x.deck.length, x.hand.map((c: any) => c.cardNumber).sort(), x.life, x.board, x.stage, x.trash.length, x.activeDon.length, x.restedDon.length, x.leaderAttachedDon.length, x.leaderPowerModifiers, x.leaderRested, x.donDeck.length]);
const keyOf = (z: any, i: number) => { const { players, events, revision, eventSequence, rngState, ...rest } = z; return (i + "|" + J(rest) + side(players.p1) + side(players.p2)).replace(/r\d+:/g, "").replace(/"eventId":"[^"]*"/g, ""); };
let nodes = 0; const LIMIT = Number(process.env.LIMIT ?? 60000);
class Big extends Error {}
/** Does p2 win for sure this turn, attacking the Leader in this order of attackers? The defender sees all of its own cards, Life too. line: the defence that holds, if any. */
function wins(start: GameState, order: string[]): { win: boolean; line?: string[] } {
  const memo = new Map<string, any>();
  const go = (z: GameState, i: number): { win: boolean; line?: string[] } => {
    if (z.phase === "finished") return { win: z.winner === "p2" }; if (z.turn !== 11) return { win: false, line: [] };
    const key = keyOf(z, i); const m = memo.get(key); if (m) return m; if (++nodes > LIMIT) throw new Big();
    const L = getLegalActions(z, z.activePlayer); let r: { win: boolean; line?: string[] };
    if (z.activePlayer === "p2") {
      if (z.pendingEffect || z.activeAttack) { r = { win: false, line: ["?"] }; for (const a of L) { r = go(step(z, a), i); if (r.win) break; } }
      else { const id = order[i], a = L.find((x) => tail(x) === `attack:${id}:p1-leader`); r = a ? go(step(z, a), i + 1) : i < order.length ? go(z, i + 1) : { win: false, line: [] }; }
    } else { r = { win: true }; const seen = new Set<string>(); for (const a of L) { const what = say(z, a, 'self'); if (seen.has(what)) continue; seen.add(what); const x = go(step(z, a), i); if (!x.win) { r = { win: false, line: [say(z, a, "self"), ...(x.line ?? [])] }; break; } } }
    memo.set(key, r); return r; };
  return go(start, 0); }
const play = (z: GameState, tails: string[]) => { for (const t of tails) { const a = getLegalActions(z, "p2").find((x) => tail(x) === t || (t.endsWith("*") && tail(x).startsWith(t.slice(0, -1)) && !tail(x).endsWith("done"))); if (!a) throw new Error("no " + t + " in " + getLegalActions(z, "p2").map(tail).join(" ")); z = step(z, a); } return z; };
const chars = ["p2-card-35", "p2-card-29", "p2-card-27", "p2-card-21"], orders: Record<string, string[]> = {}; for (let i = 0; i < 5; i++) orders[`Leader ${i + 1}o`] = [...chars.slice(0, i), "p2-leader", ...chars.slice(i)];
const modes: Record<string, string[]> = { "toglie la Vita": ["play:2:p2-card-41", "effect:p2-card-45", "effect:steal"], "aggiunge la Vita": ["play:2:p2-card-41", "effect:p2-card-45", "effect:life"] };
function settle(z: GameState): GameState { while (z.pendingEffect && z.activePlayer === "p2") { const L = getLegalActions(z, "p2"); z = step(z, L.find((a) => !tail(a).endsWith("done")) ?? L[0]); } return z; }
/** The real table and the real hand of the person; only their Life and deck, which they could not see either, are shuffled again. */
function mine(i: number): GameState { const r = new Rng(`mine/${i}`), p = s.players.p1, pool: any[] = [...p.deck, ...p.life]; for (let j = pool.length - 1; j > 0; j--) { const q = r.int(j + 1); [pool[j], pool[q]] = [pool[q], pool[j]]; } return { ...s, players: { ...s.players, p1: { ...p, life: pool.slice(0, p.life.length), deck: pool.slice(p.life.length) } } } as any; }
const run = (z: GameState, show: boolean) => { const out: Record<string, boolean | null> = {}; for (const [m, t] of Object.entries(modes).filter(([m]) => m.startsWith(process.env.MODE ?? ''))) { const a = settle(play(z, t)); for (const [o, x] of Object.entries(orders).filter(([o]) => o.includes(process.env.ORDER ?? ''))) { nodes = 0; try { const r = wins(a, x); out[`${m}, ${o}`] = r.win; if (show) console.log(`${m}, ${o}: ${r.win ? "VINCE SEMPRE" : "si para: " + r.line!.filter((q) => !/non bloccare/.test(q)).join(" / ")} (${nodes} nodi)`); } catch (e) { if (!(e instanceof Big)) throw e; out[`${m}, ${o}`] = null; if (show) console.log(`${m}, ${o}: troppo grande`); } } } return out; };
if (!DEALS) run(s, true); else { const L = getLegalActions(s, "p2"), k = knowledge(s, "p2", L), w = listWeights(s.players.p1.leaderCardNumber, k.seen), T: Record<string, number[]> = {}; const [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number]; const t0 = Date.now();
  for (let i = sh; i < DEALS && Date.now() - t0 < 80000; i += of) { const r = run(process.env.REAL ? mine(i) : imagine(s, "p2", L, `close/${i}`, k, w), false); console.log("D " + JSON.stringify(r)); } }
process.exit(0);
