// The mistakes of the medium and weak bots, as people make them: faults.json says which there are and how often, this file does them. Each works on the network's own likings and only takes away or puts forward some moves, so what is left is still played with sense.
// Reads only what the player sees: its own hand, the table, the battle.
import { readFileSync } from "node:fs";
import { cardRegistry } from "@one-piece-sim/cards";
import { battleAttackPower, currentPower, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { handCounterPower } from "../../packages/engine-core/src/static-abilities.js";
import { Rng } from "./imagine.js";
import { strong } from "./tactics.js";

export interface Fault { it: string; short: string; how: string; rate: Record<string, number> }
export const FAULTS: Record<string, Fault> = JSON.parse(readFileSync(process.env.LAB_HOME + "/faults.json", "utf8")).faults;
/** How many a bot has, by level. */
export const MANY: Record<string, number> = { forte: 0, medio: 2, debole: 3 };
/** Those that last a whole turn: told once. */
export const WHOLE = new Set(["forget-effect", "timid", "miscount"]);
/** Pairs that say the same thing twice. */
const ALIKE = [["miscount", "timid"]];
/** Those that show in nearly every match: a bot has at least one of these. */
const OFTEN = ["cards-first", "extra-don", "forget-effect", "strong-first", "timid"];
/** The faults of a bot that has none written: always the same for the same id. */
export function faultsFor(id: string, level: string): string[] {
  const out: string[] = [], r = new Rng(`difetti/${id}`), all = r.shuffle(Object.keys(FAULTS)), one = all.find((f) => OFTEN.includes(f))!; for (const f of [one, ...all.filter((x) => x !== one)]) if (out.length < (MANY[level] ?? 0) && !ALIKE.some((p) => p.includes(f) && out.some((o) => p.includes(o)))) out.push(f); return out;
}
type Hit = LegalAction & { type: "attack" };
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1"), power = (s: GameState, p: PlayerId, id: string) => currentPower(s, p, id, p === s.turnPlayerId);
const hits = (off: readonly LegalAction[]) => off.filter((a): a is Hit => strong(a)), face = (a: Hit) => a.targetInstanceId.endsWith("-leader");
/** The opponent has no Life left and an attack can end the match: nobody gets this wrong. */
export const won = (s: GameState, me: PlayerId, L: readonly LegalAction[]): boolean => !s.players[other(me)].life.length && hits(L).some(face);
/** Counter still missing to stop the attack in progress (0 or less: stopped, or its target has left the table). A tie hits. */
export const missing = (s: GameState, me: PlayerId): number => (s.activeAttack && s.activeAttack.attackerPlayerId !== me && [`${me}-leader`, ...s.players[me].board.map((c) => c.instanceId)].includes(s.activeAttack.targetInstanceId) ? battleAttackPower(s) - s.activeAttack.counterPower - power(s, me, s.activeAttack.targetInstanceId) + 1000 : 0);
const worth = (s: GameState, me: PlayerId, id: string) => { const c = s.players[me].hand.find((h) => h.instanceId === id); return c ? handCounterPower(s, me, c.cardNumber) : 0; };
const cost = (n: string | undefined) => (n && (cardRegistry.get(n) as any)?.cost) || 0;

/** Where each fault sends the choice: the moves among which it now chooses, or nothing if this is no occasion. `best` is the favourite move, `done` how many times it already happened this turn. */
const DO: Record<string, (s: GameState, me: PlayerId, off: readonly LegalAction[], best: LegalAction, done: number) => LegalAction[] | undefined> = {
  "cards-first": (s, me, off, best) => (hits(off).length && best.type !== "play-card" ? off.filter((a) => a.type === "play-card" && !a.selectsNothing && cardRegistry.get(s.players[me].hand.find((h) => h.instanceId === a.cardInstanceId)?.cardNumber ?? "")?.category === "character") : undefined),
  miscount: (s, me, off, best) => { const n = s.players[other(me)].life.length; return best.type === "attack" && face(best) && n > 0 && n <= 2 ? hits(off).filter((a) => !face(a)) : undefined; },
  "waste-counter": (s, me, off, best) => {
    const w = off.filter((a) => a.type === "counter").map((a) => [a, worth(s, me, (a as any).cardInstanceId)] as const), top = Math.max(0, ...w.map((x) => x[1])), big = w.filter((x) => x[1] === top).map((x) => x[0]), need = missing(s, me); if (best.type === "counter" && top) return big;
    if (s.players[me].life.length < 3 || need <= 0 || s.activeAttack?.targetInstanceId !== `${me}-leader`) return;
    const b = off.filter((a) => a.type === "block"); return b.length ? b : top && w.reduce((n, x) => n + x[1], 0) >= need ? big : undefined;
  },
  "keep-any": (_s, _me, off, best) => (best.type === "mulligan-decision" && best.decision === "mulligan" ? off.filter((a) => a.type === "mulligan-decision" && a.decision === "keep") : undefined),
  "extra-don": (_s, _me, off, best, done) => (best.type === "attack" && strong(best) && done < 2 ? off.filter((a) => a.type === "attach-don" && a.targetInstanceId === best.attackerInstanceId) : undefined),
  "forget-effect": (_s, me, off, best) => (best.type === "activate-main" && best.sourceInstanceId !== `${me}-leader` ? off.filter((a) => a.type !== "activate-main" || a.sourceInstanceId === `${me}-leader`) : undefined),
  "strong-first": (s, me, off, best) => { if (best.type !== "attack" || !strong(best)) return; const same = hits(off).filter((a) => a.targetInstanceId === best.targetInstanceId), top = Math.max(...same.map((a) => power(s, me, a.attackerInstanceId))); return power(s, me, best.attackerInstanceId) < top ? same.filter((a) => power(s, me, a.attackerInstanceId) === top) : undefined; },
  timid: (s, me, off, best) => { if (best.type !== "attack" && best.type !== "attach-don") return; const b = s.players[me].board; if (b.length < 2) return; const top = b.reduce((x, y) => (power(s, me, y.instanceId) > power(s, me, x.instanceId) ? y : x)).instanceId, his = (a: LegalAction) => (a.type === "attack" && a.attackerInstanceId === top) || (a.type === "attach-don" && a.targetInstanceId === top); return his(best) ? off.filter((a) => !his(a)) : undefined; },
  "dear-card": (_s, _me, off, best) => { const of = (a: LegalAction) => (a.type === "resolve-effect" && a.option.kind === "card" && a.option.owner === "self" && a.option.zone === "deck" ? cost(a.optionCardNumber) : -1), top = Math.max(...off.map(of)); return of(best) >= 0 && of(best) < top ? off.filter((a) => of(a) === top) : undefined; },
};
/** The faults of one player through one match. */
export class Clumsy {
  private luck = new Map<string, boolean>(); private times = new Map<string, number>();
  constructor(private seed: string, private names: readonly string[], private level: string) { for (const n of names) if (!FAULTS[n]) throw new Error(`no fault ${n}`); }
  /** The move a fault makes instead of the favourite one, or nothing. Whether a fault is on is drawn once for each turn. */
  slip(probs: readonly number[], off: readonly LegalAction[], s: GameState, me: PlayerId, L: readonly LegalAction[]): { move: LegalAction; fault: string; /** not yet this turn */ first: boolean } | undefined {
    if (s.turnPlayerId === me && s.phase !== "mulligan" && won(s, me, L)) return;
    const best = off[probs.indexOf(Math.max(...probs))]!;
    for (const f of this.names) {
      const k = `${f}/${s.phase === "mulligan" ? 0 : s.turn}`; if (!this.luck.has(k)) this.luck.set(k, new Rng(`${this.seed}/${me}/${k}`).unit() < (FAULTS[f]!.rate[this.level] ?? 0)); if (!this.luck.get(k)) continue;
      const to = DO[f]!(s, me, off, best, this.times.get(k) ?? 0); if (!to?.length) continue;
      const move = to.reduce((x, y) => (probs[off.indexOf(y)]! > probs[off.indexOf(x)]! ? y : x)); if (move.actionId === best.actionId) continue;
      this.times.set(k, (this.times.get(k) ?? 0) + 1); return { move, fault: f, first: this.times.get(k) === 1 };
    }
    return;
  }
}
