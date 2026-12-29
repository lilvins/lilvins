// Ways to play laid over the network: tactics.json says which moves a bot likes more or less, and when. Reads only what the player sees.
import { readFileSync } from "node:fs";
import type { GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
export type Kind = "face" | "board" | "develop" | "guard";
export interface When { /** my Leader */ leader?: string; /** the opponent's Leader */ foe?: string; /** the opponent has at least this much Life */ foeLife?: number; /** I have at least this much Life */ life?: number; turnMin?: number; turnMax?: number; /** I went second */ second?: boolean; /** I still have an attack to make */ canAttack?: boolean }
export interface Tactic { say: string; source: string; when?: When; /** the turn to choose after winning the die roll */ start?: "first" | "second"; /** keep an opening hand only with one of these cards */ keep?: string[]; /** a Kind, or "play:CARD" (put it in play) and "take:CARD" (pick it when an effect offers cards) */ lean: Partial<Record<string, number>> }
export const read = (file: string): Record<string, Tactic> => JSON.parse(readFileSync(file, "utf8")).tactics;
export function kind(a: LegalAction, me: PlayerId): Kind | undefined {
  if (a.type === "attack") return a.targetInstanceId.endsWith("-leader") ? "face" : "board"; if (a.type === "play-card" || a.type === "activate-main") return "develop"; if (a.type === "counter" || a.type === "block" || a.type === "activate-counter-event") return "guard"; return;
}
/** An attack worth waiting for: one that at least equals its target. */
export const strong = (a: LegalAction): boolean => a.type === "attack" && !/attack fails/.test((a as any).summary ?? "");
const name = (s: GameState, me: PlayerId, id: string): string => s.players[me].hand.find((h) => h.instanceId === id)?.cardNumber ?? id;
/** What a tactic can say about this move, besides its kind. */
function card(a: LegalAction, s: GameState, me: PlayerId): string | undefined {
  if (a.type === "play-card") return "play:" + name(s, me, a.cardInstanceId); const x = a as any; return a.type === "resolve-effect" && x.option?.kind === "card" && x.option.owner === "self" ? (x.option.zone === "deck" ? "take:" : x.option.zone === "hand" ? "play:" : "own:") + x.optionCardNumber : undefined;
}
export function holds(w: When | undefined, s: GameState, me: PlayerId, legal: readonly LegalAction[]): boolean {
  if (!w) return true; const p = s.players[me], q = s.players[me === "p1" ? "p2" : "p1"];
  return !(w.leader && w.leader !== p.leaderCardNumber) && !(w.foe && w.foe !== q.leaderCardNumber) && !(w.foeLife !== undefined && q.life.length < w.foeLife) && !(w.life !== undefined && p.life.length < w.life) && !(w.turnMin !== undefined && s.turn < w.turnMin) && !(w.turnMax !== undefined && s.turn > w.turnMax) && !(w.second !== undefined && w.second !== ((s.turnPlayerId === me) === (s.turn % 2 === 0))) && !(w.canAttack && !legal.some(strong));
}
/** The network's liking for each move, leaned by the tactics that hold now. `probs` is not changed. */
export function lean(probs: ArrayLike<number>, off: readonly LegalAction[], s: GameState, me: PlayerId, tactics: readonly Tactic[], legal = off): number[] {
  const on = tactics.filter((t) => holds(t.when, s, me, legal)); if (!on.length) return Array.from(probs);
  const l = off.map((a, i) => { const k = kind(a, me), c = card(a, s, me); return Math.max(probs[i]!, 1e-6) * Math.exp(on.reduce((x, t) => x + ((k && t.lean[k]) || 0) + ((c && t.lean[c]) || 0) + (a.type === "mulligan-decision" && t.keep ? (t.keep.some((y) => s.players[me].hand.some((h) => h.cardNumber === y)) === (a.decision === "keep") ? 9 : -9) : 0), 0)); }), z = l.reduce((a, b) => a + b, 0); return l.map((x) => x / z);
}
