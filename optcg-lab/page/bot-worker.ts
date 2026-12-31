// The bot, off the page's own thread. The same file runs as the bot (which plays the engine) and as each of its helpers (which only run the network).
import { createGame, findOfferedAction, getLegalActions, type GameState } from "@one-piece-sim/engine-core";
import { advance } from "../memory.js";
import { resolveMatchDecks } from "@one-piece-sim/decks";
import type { PlayerId } from "@one-piece-sim/protocol";
import type { CompactDecision } from "../../../packages/agents/src/scorer/compact.js";
import { WasmNet, flatten, rowsOf, scores, widths, type Pack, type Player, type Score } from "../net-core.js";
import { HandModel, Rng } from "../imagine.js";
import { offers } from "../search.js";
import { PLAN, Planner } from "../plan.js"; import { FORTE, ideas, optionsOf } from "../forte.js";
import { REVIEW, review, type Stage, type Verdict } from "../review.js";
import { say, why, type Told } from "./say.js";
import { lookAt, publicly } from "./seen.js";

/** Shares the decisions out among the helpers, a few at a time. */
class PoolNet implements Player {
  private queue: { d: CompactDecision; ok: (s: Score) => void }[] = []; private idle: MessagePort[]; private soon = false;
  constructor(ports: MessagePort[], readonly rows: Map<string, number>, private w: number[], readonly hands?: HandModel) { this.idle = [...ports]; }
  score(d: CompactDecision): Promise<Score> { return new Promise((ok) => { this.queue.push({ d, ok }); if (!this.soon) { this.soon = true; setTimeout(() => { this.soon = false; this.flush(); }, 0); } }); }
  private flush() {
    while (this.idle.length && this.queue.length) {
      const q = this.queue.splice(0, Math.min(8, Math.ceil(this.queue.length / this.idle.length))), port = this.idle.pop()!, b = flatten(q.map((x) => x.d), this.w);
      port.onmessage = ({ data }) => { this.idle.push(port); scores(b, data.logits, data.value, data.feat).forEach((s, i) => q[i]!.ok(s)); this.flush(); }; port.postMessage(b);
    }
  }
}
let net: PoolNet; /** networks some decks play with instead of the common one (world/nets.json), once they have been fetched */ const nets = new Map<string, PoolNet>();
/** The game as far as it has been told, move by move. */
let told: { key: string; actions: string[]; states: GameState[] } | undefined;
function follow(save: { config: any; actions: readonly string[] }): GameState[] {
  const { config } = save, key = JSON.stringify([config.seed, config.startingPlayer, config.p1CustomDeck, config.p2CustomDeck, config.recordedShuffles]);
  if (told?.key !== key) told = { key, actions: [], states: [createGame({ gameId: "g-1", ...resolveMatchDecks(config), seed: config.seed, startingPlayer: config.startingPlayer } as any)] };
  let same = 0; while (same < told.actions.length && same < save.actions.length && told.actions[same] === save.actions[same]) same++;
  told.actions.length = same; told.states.length = same + 1;
  for (const id of save.actions.slice(same)) { const s = told.states.at(-1)!, a = findOfferedAction(getLegalActions(s, s.activePlayer), id); /* any order of the cards, not only the one offered */ if (!a) throw new Error(`mossa sconosciuta: ${id}`); told.states.push(advance(s, a)); told.actions.push(id); }
  return told.states;
}
const list = (config: any, p: PlayerId): Record<string, number> => config[p === "p1" ? "p1CustomDeck" : "p2CustomDeck"].cards;
const leaderOf = (config: any, p: PlayerId): string => config[p === "p1" ? "p1CustomDeck" : "p2CustomDeck"].leader;
/** Level 1 and 2 play by chance, following the network's odds; 3 plays its favourite move; 4 tries whole turns before it plays one. */
let mind: { key: string; /** the moves it had seen: if they are not the beginning of the new ones, the person went back, and its plan is of no use */ seen: readonly string[]; planner: Planner } | undefined;
async function move(save: any, level: number, name?: string): Promise<string> {
  const net = name ? nets.get(name) : common(); if (!net) throw new Error(`rete ${name} non caricata`);
  const s = follow(save).at(-1)!, own = list(save.config, s.activePlayer), seed = `${save.config.seed}/bot`;
  if (level >= 4) { const key = `${name ?? ""}/${seed}/${s.activePlayer}/${JSON.stringify(save.config.recordedShuffles ?? "")}`; const same = mind?.key === key && mind.seen.length <= save.actions.length && mind.seen.every((x, i) => x === save.actions[i]); const known = ideas(leaderOf(save.config, s.activePlayer), leaderOf(save.config, s.activePlayer === "p1" ? "p2" : "p1")); if (!same) mind = { key, seen: [], planner: new Planner(net, own, { ...PLAN, ...LEVEL4 }, known && { near: 0, nearNet: 0, ...known }) }; mind!.seen = [...save.actions]; return (await mind!.planner.choose(s, seed)).actionId; }
  const { d, off } = offers(s, net, own); if (!d) return off[0]!.actionId;
  const r = await net.score(d); if (level === 3) return off[r.probs.indexOf(Math.max(...r.probs))]!.actionId;
  const p = [...r.probs].map((x) => x ** (level === 1 ? 0.5 : 1)); let z = new Rng(`${seed}/${s.revision}`).unit() * p.reduce((a, b) => a + b, 0), i = 0; while (i < p.length - 1 && (z -= p[i]!) > 0) i++; return off[i]!.actionId;
}
const common = () => net;
/** The strongest bot (forte.json). */
const LEVEL4 = optionsOf(FORTE.pilot);
/** After the match only: every choice made in it, with the hand held at that moment by the player at `seat` (the bot). */
function openHand(save: any, seat: PlayerId) {
  const states = follow(save), other: PlayerId = seat === "p1" ? "p2" : "p1"; if (states.at(-1)!.phase !== "finished") throw new Error("la partita non è finita");
  return save.actions.flatMap((id: string, index: number) => {
    const s = states[index]!, legal = getLegalActions(s, s.activePlayer), look = lookAt(states, save.actions, index); if (legal.length < 2 && !look) return []; const bot = s.activePlayer === seat, p = s.players[seat];
    return [{ index, turn: s.turn, bot, text: say(s, findOfferedAction(legal, id)!, bot ? "across" : "self"), hand: p.hand.map((c) => c.cardNumber), don: p.activeDon.length, life: [p.life.length, s.players[other].life.length], look }];
  });
}
async function judge(save: any, seat: PlayerId, id: number, told: Told) {
  const states = follow(save), mine = save.actions.map((played: string, index: number) => ({ index, state: states[index]!, played })).filter((x: any) => x.state.activePlayer === seat && getLegalActions(x.state, seat).length > 1);
  const report = (v: Verdict[], stage?: Stage) => ({ ...(stage ? { stage } : { v: REVIEW }), mistakes: v.map((x) => { const s = states[x.index]!; return { index: x.index, turn: x.turn, phase: s.phase, played: say(s, x.played.action, told), best: say(s, x.best.action, told), before: x.best.win, after: x.best.win - x.cost, cost: x.cost, margin: x.margin, why: why(s, x.played.action, x.best.action, x.played.after, x.best.after), ...(s.turnPlayerId === seat && s.phase !== "mulligan" ? { rest: x.best.rest } : {}), ...(x.far ? { far: x.far } : x.turns > 99 ? { far: { cost: x.cost, margin: x.margin, worlds: x.worlds } } : {}) }; }), choices: mine.map((x: any) => { const s: GameState = x.state, a = findOfferedAction(getLegalActions(s, seat), x.played)!; return { index: x.index, turn: s.turn, text: say(s, a, told) }; }) });
  return report(await review(calm, mine, list(save.config, seat), `${save.config.seed}/review`, undefined, (done, of) => self.postMessage({ id, done, of }), (v, stage) => self.postMessage({ id, part: report(v, stage) })));
}
/** The network for an analysis: it waits while the bot has a move to make in a match. */
let moving: Promise<unknown> | undefined;
const calm: Player = { get rows() { return net.rows; }, get hands() { return net.hands; }, async score(d) { while (moving) await moving; return net.score(d); } };
async function answer(m: any) { const due = move(m.save, m.level, m.net), wait = (moving = due.catch(() => undefined)); let actionId: string; try { actionId = await due; } finally { if (moving === wait) moving = undefined; } return { id: m.id, actionId, told: publicly(follow(m.save).at(-1)!, actionId) }; }
self.onmessage = async ({ data: m }: MessageEvent) => {
  if (m.kind === "helper") { const w = await WasmNet.load(m.wasm, m.pack, m.raw), port: MessagePort = m.port; port.onmessage = ({ data }) => port.postMessage(w.runBatch(data)); port.postMessage("ready"); return; }
  if (m.kind === "bot") { await Promise.all(m.ports.map((p: MessagePort) => new Promise<void>((ok) => (p.onmessage = () => ok())))); const x = new PoolNet(m.ports, rowsOf(m.pack as Pack), widths(m.pack), m.hands ? new HandModel(m.hands) : undefined); if (m.name) nets.set(m.name, x); else net = x; self.postMessage({ ready: m.ports.length, name: m.name }); return; }
  try { self.postMessage(m.kind === "hands" ? { id: m.id, review: openHand(m.save, m.seat) } : m.kind === "review" ? { id: m.id, review: await judge(m.save, m.seat, m.id, m.told ?? "self") } : await answer(m)); }
  catch (e) { self.postMessage({ id: m.id, error: e instanceof Error ? e.message : String(e) }); }
};
