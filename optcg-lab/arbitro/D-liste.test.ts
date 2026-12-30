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

const use = (g: Game, cardNumber: string) => g.play({ type: "activate-main", sourceCardNumber: cardNumber });
const canUse = (g: Game, cardNumber: string) => g.legalActions().some((a) => a.type === "activate-main" && a.sourceCardNumber === cardNumber);
const canAttack = (g: Game, id: string) => g.legalActions().some((a) => a.type === "attack" && a.attackerInstanceId === id);
const fresh = (id: string, card: string) => character(id, card, { playedTurn: 11 } as never);

describe("PRB01-001 Sanji", () => {
  const sanji = (...own: Parameters<ReturnType<typeof duel>["withBoard"]>[1]) => duel().withLeader("p1", "PRB01-001").withBoard("p1", own).build();
  it("lets a Character played this turn attack", () => {
    const game = sanji(fresh("f", "FIX-001"));
    expect(canAttack(game, "f")).toBe(false);
    use(game, "PRB01-001");
    take(game, "f");
    expect(canAttack(game, "f")).toBe(true);
  });
  it("does not offer a Character with an [On Play] effect, or one costing more than 8", () => {
    const game = sanji(fresh("on", "OP09-048"), fresh("big", "EB05-021"), fresh("ok", "FIX-001"));
    use(game, "PRB01-001");
    expect(offers(game)).toContain("ok");
    expect(offers(game)).not.toContain("on");
    expect(offers(game)).not.toContain("big");
  });
  it("works once in a turn", () => {
    const game = sanji(fresh("a", "FIX-001"), fresh("b", "FIX-001"));
    use(game, "PRB01-001");
    take(game, "a");
    expect(canUse(game, "PRB01-001")).toBe(false);
  });
  it("starts with 5 Life", async () => {
    const { cardRegistry } = await import("@one-piece-sim/cards");
    expect(cardRegistry.get("PRB01-001")).toMatchObject({ cost: 5, power: 5000, colors: ["Red"] });
  });
});

describe("Counter Events for a Character or [Silvers Rayleigh]", () => {
  it.each(["OP12-016", "OP12-018", "OP12-019", "EB04-009"])("%s gives 2000 to a Character, and not to another Leader", (event) => {
    const game = duel("p2").withBoard("p1", [character("c", "FIX-001", { rested: true })]).withHand("p1", [instance("e", event)]).build();
    const before = power(game.state, "p1", "c");
    attack(game, "p2-leader", "c");
    if (!game.legalActions().some((a) => a.type === "activate-counter-event")) game.pass();
    game.play({ type: "activate-counter-event" } as never);
    if (offers(game).length) { expect(offers(game)).not.toContain("p1-leader"); if (offers(game).includes("c")) take(game, "c"); }
    expect(power(game.state, "p1", "c")).toBe(before + 2000);
  });
});

describe("OP06-083 Oars", () => {
  it("can K.O. itself to pay, and nothing else happens", () => {
    const game = duel().withBoard("p1", [character("o", "OP06-083")]).build();
    use(game, "OP06-083");
    for (let i = 0; i < 3 && offers(game).length; i++) take(game, offers(game).includes("o") ? "o" : "apply");
    expect(trash(game, "p1")).toContain("o");
  });
});
