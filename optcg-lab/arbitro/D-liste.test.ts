// Referee tests, batch D: cards added because a person put them in a list of their own. Written from the official texts.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, offers, power, table, take } from "./table.js";

const duel = (active: PlayerId = "p1") =>
  table(active)
    .withLeader("p1", "FIX-LEADER-R")
    .withLeader("p2", "FIX-LEADER-B");
const ids = (cards: readonly { instanceId: string }[]) => cards.map((c) => c.instanceId);
const hand = (g: Game, p: PlayerId) => ids(g.state.players[p].hand);
const trash = (g: Game, p: PlayerId) => ids(g.state.players[p].trash);
const canBlock = (g: Game, id: string) => g.legalActions().some((a) => a.type === "block" && a.blockerInstanceId === id);
/** Lets the attack through: no block, no Counter, no [Trigger]. */
const finishBattle = (game: Game) => {
  let powers: number[] = [];
  while (game.state.activeAttack) {
    game.pass();
    for (const event of game.events)
      if (event.type === "battle-resolved")
        powers = [event.attackPower, event.defensePower];
  }
  return powers;
};

describe("OP10-045 Cavendish", () => {
  it("attacking, draws two and must trash one, any card", () => {
    const game = duel().withBoard("p1", [character("c", "OP10-045")]).withHand("p1", [instance("h", "FIX-001")]).build();
    attack(game, "c", "p2-leader");
    expect(offers(game).sort()).toEqual(["h", "p1-deck-1", "p1-deck-2"]);
    take(game, "h");
    expect(hand(game, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(trash(game, "p1")).toEqual(["h"]);
  });

  it("does it attacking a Character too, and with an empty hand", () => {
    const game = duel().withBoard("p1", [character("c", "OP10-045")]).withBoard("p2", [character("x", "FIX-001", { rested: true })]).build();
    attack(game, "c", "x");
    expect(offers(game).sort()).toEqual(["p1-deck-1", "p1-deck-2"]);
  });

  it("does nothing when it is played, or when another card attacks", () => {
    const game = duel().withHand("p1", [instance("c", "OP10-045")]).build();
    game.play({ type: "play-card", cardNumber: "OP10-045" });
    expect(hand(game, "p1")).toEqual([]);
    attack(game, "p1-leader", "p2-leader");
    expect(hand(game, "p1")).toEqual([]);
  });

  it("does it only once in a turn, even when it can attack again", () => {
    const game = duel().withBoard("p1", [character("c", "OP10-045")]).build();
    attack(game, "c", "p2-leader");
    take(game, "p1-deck-1");
    finishBattle(game);
    expect(game.state.battle ?? null).toBeNull();
    (game.state.players.p1.board[0] as { rested: boolean }).rested = false;
    attack(game, "c", "p2-leader");
    expect(hand(game, "p1")).toEqual(["p1-deck-2"]);
  });

  it("has 6000 power", () => {
    const game = duel().withBoard("p1", [character("c", "OP10-045")]).build();
    expect(power(game.state, "p1", "c")).toBe(6000);
  });
});

describe("PRB02-008 Marco", () => {
  it("blocks", () => {
    const game = duel("p2").withBoard("p1", [character("m", "PRB02-008")]).build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "m")).toBe(true);
  });

  it("cannot block when rested", () => {
    const game = duel("p2").withBoard("p1", [character("m", "PRB02-008", { rested: true })]).build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "m")).toBe(false);
  });

  it("K.O.'d in battle, draws two", () => {
    const game = duel("p2").withBoard("p1", [character("m", "PRB02-008", { rested: true })]).withBoard("p2", [character("big", "OP09-048")]).build();
    attack(game, "big", "m");
    finishBattle(game);
    expect(trash(game, "p1")).toContain("m");
    expect(hand(game, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
  });

  it("draws nothing when it is trashed without a K.O.", () => {
    const game = duel().withBoard("p1", [character("m", "PRB02-008"), character("b", "FIX-001"), character("d", "FIX-001"), character("e", "FIX-001"), character("f", "FIX-001")]).withHand("p1", [instance("n", "FIX-001")]).build();
    game.play({ type: "play-card", cardNumber: "FIX-001" });
    if (offers(game).includes("m")) take(game, "m"); else game.play(game.legalActions().find((a) => JSON.stringify(a).includes('"m"')) as never);
    expect(trash(game, "p1")).toContain("m");
    expect(hand(game, "p1")).toEqual([]);
  });
});
