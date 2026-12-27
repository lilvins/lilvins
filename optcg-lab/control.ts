// The Rust engine as an independent control: follows a game played on open-optcg and compares what each says.
import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import { applyOfferedAction, battleAttackPower, createGame, currentPower, effectiveCost, getLegalActions, hasKeyword, reorderAction, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { LISTS } from "./lists.js";

export const LEADER: Record<string, number> = { "OP17-039": 0, "OP09-042": 1 };
const P = ["p1", "p2"] as const, seatOf = (p: string) => (p === "p1" ? 0 : 1);
export interface View { who: number; stage: string; opts: string[]; battle: string; snap: string }

export class Control {
  proc: ChildProcess; wait: ((l: string) => void)[] = [];
  constructor(bin = process.env.CONTROL!) {
    this.proc = spawn(bin, ["serve"], { stdio: ["pipe", "pipe", "inherit"] });
    createInterface({ input: this.proc.stdout! }).on("line", (l) => this.wait.shift()!(l));
    this.proc.on("exit", (c) => { if (c) { console.error("control exited", c); process.exit(1); } });
  }
  ask(cmd: string): Promise<string> { return new Promise((ok) => { this.wait.push(ok); this.proc.stdin!.write(cmd + "\n"); }); }
  async view(cmd: string): Promise<View> { const [who, stage, opts, battle, snap] = (await this.ask(cmd)).split("\t") as string[]; return { who: Number(who), stage: stage!, opts: opts ? opts.split(" ") : [], battle: battle!, snap: snap! }; }
  close() { this.proc.stdin!.end(); }
}

export function deal(names: [string, string], seed: string, first: number): GameState {
  const deck = names.map((x) => ({ leader: LISTS[x]!.leader, cards: Object.entries(LISTS[x]!.cards).flatMap(([c, k]) => Array(k).fill(c)) }));
  return createGame({ gameId: "g", p1: deck[0]!, p2: deck[1]!, seed, startingPlayer: P[first]! });
}
const ids = (v: { cardNumber: string }[], sort = false) => { const r = v.map((c) => c.cardNumber); return (sort ? r.sort() : r).join(","); };
export function startCommand(s: GameState): string {
  return ["new", seatOf(s.turnPlayerId), ...P.map((p) => LEADER[s.players[p].leaderCardNumber]), ...P.flatMap((p) => { const m = s.players[p]; return [ids(m.hand), ids(m.life), ids(m.deck)]; })].join(" ");
}
export function snapshot(s: GameState): string {
  const side = (p: PlayerId) => {
    const m = s.players[p], mine = s.turnPlayerId === p;
    const pow = (id: string) => currentPower(s, p, id, mine);
    const b = m.board.map((c) => `${c.cardNumber} ${c.rested ? "rested" : "active"} don${(c.attachedDon ?? []).length} pow${pow(c.instanceId)} cost${effectiveCost(s, p, c)}${hasKeyword(s, p, c.instanceId, "Blocker") ? " blocker" : ""}`);
    // open-optcg hands the second player the first DON!! of turn 2 at the start of the game; nobody can use it on turn 1.
    const early = s.turn === 1 && !mine ? 1 : 0;
    return `hand=${ids(m.hand, true)}|life=${ids(m.life)}|deck=${ids(m.deck)}|trash=${ids(m.trash, true)}|don=${m.activeDon.length - early}/${m.restedDon.length}/${m.donDeck.length + early}|leader=${m.leaderRested ? "rested" : "active"} don${m.leaderAttachedDon.length} pow${pow(`${p}-leader`)}|board=${b.join(";")}`;
  };
  return `turn=${s.turn} player=${seatOf(s.turnPlayerId)} winner=${s.winner ? seatOf(s.winner) : "-"}#${side("p1")}#${side("p2")}`;
}
export const place = (s: GameState, id: string): string => {
  if (id.endsWith("-leader")) return `L${seatOf(id.slice(0, 2))}`;
  for (const p of P) { const i = s.players[p].board.findIndex((c) => c.instanceId === id); if (i >= 0) return `${seatOf(p)}:${i}`; }
  return "?";
};
const cardOf = (s: GameState, id: string): string => {
  for (const p of P) { const m = s.players[p]; for (const z of [m.hand, m.deck, m.trash, m.life, m.board]) { const c = z.find((x) => x.instanceId === id); if (c) return c.cardNumber; } }
  throw new Error(`no card ${id}`);
};

/** One open-optcg action in the control's words. Words starting with "~" have no move of their own there. */
export function word(s: GameState, a: LegalAction): string {
  const x = a as any, e = s.pendingEffect as any;
  switch (a.type) {
    case "play-card": return `play:${cardOf(s, x.cardInstanceId)}`;
    case "activate-main": { const id = String(x.optionId).split(":")[1]!; return String(x.optionId).startsWith("mechanic-event") ? `play:${cardOf(s, id)}` : `use:${place(s, id)}`; }
    case "attach-don": return `don:${place(s, x.targetInstanceId)}`;
    case "attack": return `atk:${place(s, x.attackerInstanceId)}>${place(s, x.targetInstanceId)}`;
    case "pass": return s.phase === "main" ? "end" : "pass";
    case "block": return `t:${place(s, x.blockerInstanceId)}`;
    case "counter": return `pick:${cardOf(s, x.cardInstanceId)}${x.targetInstanceId ? "@" + place(s, x.targetInstanceId) : ""}`;
    case "activate-counter-event": return `pick:${cardOf(s, x.eventInstanceId)}`;
    case "resolve-trigger": return x.optionId === "activate" ? "opt:1" : "pass";
    case "resolve-effect": break;
    default: throw new Error(`no word for ${a.type}`);
  }
  const o = String(x.optionId), src = place(s, e.sourceInstanceId);
  if (e.kind === "character-area-replacement") return `t:${place(s, o)}`;
  if (o.startsWith("reaction:")) return `~first:${place(s, o.slice(9))}`;
  if (o.startsWith("remove:")) return "pass";
  if (o.startsWith("replace:")) return `use:${place(s, o.slice(8))}`;
  if (o.startsWith("order:")) return `order:${ids(x.option.cards)}`;
  if (o === "top" || o === "bottom") return `~end:${o}`;
  if (o === "self" || o === "opponent") return `~side:${o}`;
  if (o === "draw") return "opt:0"; if (o === "opponent-discards") return "opt:1";
  if (o === "apply") return `~apply:${src}`; if (o === "skip") return `~skip:${src}`; if (o === "done") return "pass";
  const w = place(s, o); return w === "?" ? `pick:${cardOf(s, o)}` : `t:${w}`;
}
/** All the orders a player may really choose; open-optcg offers one and accepts any. */
export function withOrder(a: LegalAction, pick: (n: number) => number): LegalAction {
  const x = a as any; if (a.type !== "resolve-effect" || x.option?.kind !== "order") return a;
  const left = (x.option.cards as any[]).map((_, i) => i), out: number[] = []; while (left.length) out.push(left.splice(pick(left.length), 1)[0]!);
  return reorderAction(a as any, out) as LegalAction;
}
export const step = (s: GameState, a: LegalAction): GameState => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
export const legal = (s: GameState) => getLegalActions(s, s.activePlayer);
export const battleLine = (s: GameState) => { const b = s.activeAttack!; const d = b.targetInstanceId.slice(0, 2) as PlayerId; return `${battleAttackPower(s)}/${currentPower(s, d, b.targetInstanceId, false) + (b.counterPower ?? 0)}`; };
