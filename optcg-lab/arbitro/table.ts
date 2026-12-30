// The table used by the referee tests: written from the official texts, FAQs and Comprehensive Rules only.
import {
  currentPower,
  effectiveCost,
  ruleChecks,
  type GameState,
} from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { copies, scenario, type Game } from "../support/index.js";

ruleChecks.emptyDeckLosesAtOnce = true;
ruleChecks.everyChoice = true;

/** Turn 11 (p1) or 12 (p2) with empty boards and hands, 10 active DON!!, 20 deck cards and 3 Life cards each. */
export const table = (active: PlayerId = "p1", seed = "arbitro") =>
  scenario()
    .seed(seed)
    .atTurn(active === "p1" ? 11 : 12, { active })
    .bareTable()
    .withState((state) => {
      for (const id of ["p1", "p2"] as const) {
        state.players[id].deck = copies(20, "FIX-001", `${id}-deck`);
        state.players[id].life = copies(3, "FIX-001", `${id}-life`);
      }
    });

/** Options of the effect being resolved: instance ids, or words such as apply, skip, done. */
export const offers = (game: Game): string[] =>
  game
    .legalActions(game.player)
    .flatMap((a) => (a.type === "resolve-effect" ? [a.optionId] : []));
export const take = (game: Game, optionId: string) =>
  game.play({ type: "resolve-effect", optionId });
export const attack = (game: Game, attacker: string, target: string) =>
  game.play({
    type: "attack",
    attackerInstanceId: attacker,
    targetInstanceId: target,
  });
/** "Up to N DON!!": answers with the most allowed, when the number is asked. */
export const allDon = (game: Game) => {
  const most = offers(game).find((o) => o.startsWith("don-"));
  if (most) take(game, most);
};
/** Every action on offer, in words: use it to find out how a choice is spelled. */
export const menu = (game: Game): string[] =>
  game
    .legalActions(game.player)
    .map((a: LegalAction) => `${a.type} ${a.actionId} :: ${a.summary}`);
export const power = (state: GameState, player: PlayerId, id: string): number =>
  currentPower(state, player, id, state.turnPlayerId === player);
/** Cost of a card on the field, with every effect that changes it. */
export const cost = (state: GameState, player: PlayerId, id: string): number =>
  effectiveCost(
    state,
    player,
    state.players[player].board.find((c) => c.instanceId === id)!,
  );
