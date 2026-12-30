// Referee tests, batch A: the Trafalgar Law deck.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, offers, power, table, take } from "./table.js";

/** Both Leaders without effects, so that only the card under test speaks. */
const duel = (active: PlayerId = "p1") =>
  table(active)
    .withLeader("p1", "FIX-LEADER-R")
    .withLeader("p2", "FIX-LEADER-B");
const play = (game: Game, cardNumber: string) =>
  game.play({ type: "play-card", cardNumber });
const use = (game: Game, cardNumber: string) =>
  game.play({ type: "activate-main", sourceCardNumber: cardNumber });
const canUse = (game: Game, cardNumber: string) =>
  game
    .legalActions()
    .some(
      (a) => a.type === "activate-main" && a.sourceCardNumber === cardNumber,
    );
const ids = (cards: readonly { instanceId: string }[]) =>
  cards.map((c) => c.instanceId);
const hand = (game: Game, p: PlayerId) => ids(game.state.players[p].hand);
const board = (game: Game, p: PlayerId) => ids(game.state.players[p].board);
const trash = (game: Game, p: PlayerId) => ids(game.state.players[p].trash);
const deckTop = (game: Game, p: PlayerId, n: number) =>
  ids(game.state.players[p].deck.slice(0, n));
const deckBottom = (game: Game, p: PlayerId, n: number) =>
  ids(game.state.players[p].deck.slice(-n));
/** The cards on offer, without the "no card" answers. */
const targets = (game: Game) =>
  offers(game)
    .filter((o) => o !== "done" && o !== "skip")
    .sort();
const choose = (game: Game, ...options: string[]) => {
  for (const option of options) take(game, option);
};
/** Accepts the order offered, when one is asked for. */
const anyOrder = (game: Game) => {
  const asked = offers(game).find((o) => o.startsWith("order:"));
  if (asked) take(game, asked);
};
/** Answers an order question with the cards in the wanted order, first one on top. */
const arrange = (game: Game, wanted: string[], where?: "top" | "bottom") => {
  const asked = game.action(
    (a) => a.type === "resolve-effect" && a.option.kind === "order",
  );
  if (asked.type !== "resolve-effect" || asked.option.kind !== "order") return;
  // The option names the cards in the order they are laid down: on top of the deck the last one ends up first.
  const onTop = where
    ? where === "top"
    : /top/.test(asked.option.destination ?? "");
  const laid = onTop ? [...wanted].reverse() : wanted;
  const cards = ids(asked.option.cards);
  const split = where
    ? `|${where === "top" ? cards.length : 0}`
    : (/\|\d+$/.exec(asked.optionId)?.[0] ?? "");
  const optionId = `order:${laid.map((id) => cards.indexOf(id)).join(",")}${split}`;
  game.submit({
    ...asked,
    optionId,
    actionId: asked.actionId.replace(asked.optionId, optionId),
  });
};
const targetsOf = (game: Game, attacker: string) =>
  game
    .legalActions()
    .flatMap((a) =>
      a.type === "attack" && a.attackerInstanceId === attacker
        ? [a.targetInstanceId]
        : [],
    )
    .sort();
const canBlock = (game: Game, id: string) =>
  game
    .legalActions()
    .some((a) => a.type === "block" && a.blockerInstanceId === id);
/** Lets the battle run without block, counter or trigger, and returns the two powers compared. */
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
/** Some choices ask first whose Character it is; this walks through that question. */
const pick = (game: Game, side: "self" | "opponent", id?: string) => {
  if (offers(game).includes(side)) take(game, side);
  if (id !== undefined) take(game, id);
};
const fix = (id: string) => instance(id, "FIX-001");
const restDon = (count: number) => ({ rested: count });

const law = (active: PlayerId = "p1") =>
  duel(active).withLeader("p1", "OP14-001");
/** Several cards in one go, named h1, h2, ... */
const cards = (...numbers: string[]) =>
  numbers.map((c, i) => instance(`h${i + 1}`, c));

describe("OP14-001 Trafalgar Law", () => {
  const ready = () =>
    law()
      .withBoard("p1", [
        character("zero", "OP14-013"),
        character("seven", "OP14-007"),
        character("heart", "ST10-010"),
        character("other", "FIX-002"),
      ])
      .withBoard("p2", [character("theirs", "OP14-007")]);

  it("swaps two base powers for the turn, once", () => {
    const game = ready().build();
    use(game, "OP14-001");
    choose(game, "zero", "seven");
    expect(power(game.state, "p1", "zero")).toBe(7000);
    expect(power(game.state, "p1", "seven")).toBe(0);
    expect(canUse(game, "OP14-001")).toBe(false);
    game.pass();
    expect(power(game.state, "p1", "zero")).toBe(0);
    expect(power(game.state, "p1", "seven")).toBe(7000);
  });

  it("selects only own Supernovas or Heart Pirates Characters", () => {
    const game = ready().build();
    use(game, "OP14-001");
    expect(targets(game)).toEqual(["heart", "seven", "zero"]);
    take(game, "heart");
    expect(targets(game)).toEqual(["seven", "zero"]);
  });

  it("does nothing with a single Character to select", () => {
    const game = ready()
      .withBoard("p1", [
        character("seven", "OP14-007"),
        character("other", "FIX-002"),
      ])
      .build();
    if (canUse(game, "OP14-001")) {
      use(game, "OP14-001");
      if (offers(game).includes("seven")) take(game, "seven");
      expect(targets(game)).toEqual([]);
    }
    expect(power(game.state, "p1", "seven")).toBe(7000);
    expect(power(game.state, "p1", "other")).toBe(4000);
  });

  it("keeps the swapped value when the other Character leaves", () => {
    const game = ready()
      .withHand("p1", [instance("e", "OP06-058")])
      .build();
    use(game, "OP14-001");
    choose(game, "zero", "seven");
    use(game, "OP06-058");
    choose(game, "seven", "done");
    expect(board(game, "p1")).not.toContain("seven");
    expect(power(game.state, "p1", "zero")).toBe(7000);
  });

  it("swaps base powers only: losses and DON!! stay where they are", () => {
    const game = law()
      .withBoard("p1", [
        character("zero", "OP14-013"),
        character("seven", "OP14-007"),
        character("stussy", "EB05-006"),
      ])
      .withGivenDon("p1", "zero", 1)
      .build();
    use(game, "EB05-006");
    choose(game, "p1-life-1", "minus-4000", "seven");
    expect(power(game.state, "p1", "seven")).toBe(3000);
    use(game, "OP14-001");
    choose(game, "zero", "seven");
    expect(power(game.state, "p1", "seven")).toBe(-4000);
    expect(power(game.state, "p1", "zero")).toBe(8000);
  });

  it("can be used on a Character played this turn", () => {
    const game = law()
      .withHand("p1", [instance("cav", "OP14-004")])
      .withBoard("p1", [character("seven", "OP14-007")])
      .build();
    play(game, "OP14-004");
    expect(targetsOf(game, "cav")).toEqual([]);
    use(game, "OP14-001");
    choose(game, "cav", "seven");
    // With 7000 base power Cavendish has [Rush].
    expect(targetsOf(game, "cav")).toEqual(["p2-leader"]);
  });
});

describe("OP14-002 Urouge", () => {
  const swing = (don: number) => {
    const game = duel()
      .withHand("p1", [instance("carina", "OP07-005")])
      .withBoard("p1", [character("u", "OP14-002")])
      .withGivenDon("p1", "u", don)
      .withBoard("p2", [
        character("three", "OP18-051"),
        character("raised", "ST25-002"),
        character("four", "FIX-002"),
      ])
      .build();
    // FIX-002 is down to 2000 power, but its base power is still 4000.
    play(game, "OP07-005");
    take(game, "four");
    attack(game, "u", "p2-leader");
    return game;
  };

  it("draws and K.O.'s a base power 3000 Character at exactly 5000 power", () => {
    const game = swing(3);
    expect(hand(game, "p1")).toEqual(["p1-deck-1"]);
    expect(targets(game)).toEqual(["raised", "three"]);
    take(game, "three");
    expect(trash(game, "p2")).toEqual(["three"]);
  });

  it("does nothing at 4000 power", () => {
    const game = swing(2);
    expect(offers(game)).toEqual([]);
    expect(hand(game, "p1")).toEqual([]);
    expect(board(game, "p2")).toHaveLength(3);
  });

  it("draws even when nobody is chosen", () => {
    const game = swing(3);
    take(game, "done");
    expect(hand(game, "p1")).toEqual(["p1-deck-1"]);
    expect(board(game, "p2")).toHaveLength(3);
  });
});

describe("OP14-004 Cavendish", () => {
  it.each([
    [3, ["p2-leader"]],
    [2, []],
  ])("with %i DON!! on the turn it is played may attack %j", (don, reached) => {
    const game = duel()
      .withHand("p1", [instance("c", "OP14-004")])
      .build();
    play(game, "OP14-004");
    for (let i = 0; i < don; i += 1)
      game.play({ type: "attach-don", targetInstanceId: "c" });
    expect(power(game.state, "p1", "c")).toBe(2000 + don * 1000);
    expect(targetsOf(game, "c")).toEqual(reached);
  });

  it("attacks normally from the next turn on", () => {
    const game = duel()
      .withBoard("p1", [character("c", "OP14-004")])
      .build();
    expect(targetsOf(game, "c")).toEqual(["p2-leader"]);
  });
});

describe("OP14-005 Killer", () => {
  const ready = (rested: number) =>
    duel()
      .withBoard("p1", [
        character("k", "OP14-005", { playedTurn: 11 }),
        character("mate", "FIX-001"),
      ])
      .withBoard("p2", [character("theirs", "FIX-001")])
      .withDon("p1", restDon(rested))
      .build();

  it("gives one rested DON!! to the Leader or a Character, once per turn", () => {
    const game = ready(2);
    use(game, "OP14-005");
    expect(targets(game)).toEqual(["k", "mate", "p1-leader"]);
    take(game, "mate");
    expect(power(game.state, "p1", "mate")).toBe(3000);
    expect(game.state.players.p1.restedDon).toHaveLength(1);
    expect(game.state.players.p1.activeDon).toHaveLength(8);
    expect(canUse(game, "OP14-005")).toBe(false);
  });

  it("never touches active DON!!", () => {
    const game = ready(0);
    if (canUse(game, "OP14-005")) {
      use(game, "OP14-005");
      expect(targets(game)).toEqual([]);
    }
    expect(game.state.players.p1.activeDon).toHaveLength(10);
  });
});

describe("OP14-007 Jewelry Bonney", () => {
  it("is played for six DON!! and counters for 2000", () => {
    const game = duel()
      .withHand("p1", [instance("b1", "OP14-007"), instance("b2", "OP14-007")])
      .build();
    play(game, "OP14-007");
    expect(game.state.players.p1.activeDon).toHaveLength(4);
    game.pass();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.play({ type: "counter", cardInstanceId: "b2" });
    expect(finishBattle(game)).toEqual([5000, 7000]);
  });
});

describe("OP14-009 Trafalgar Law", () => {
  it("attacks the Leader on the turn it is played", () => {
    const game = duel()
      .withHand("p1", [instance("l", "OP14-009")])
      .build();
    play(game, "OP14-009");
    expect(targetsOf(game, "l")).toEqual(["p2-leader"]);
  });

  const defending = (handSize: number) =>
    duel("p2")
      .withBoard("p1", [
        character("l", "OP14-009"),
        character("other", "FIX-002"),
      ])
      .withBoard("p2", [character("a", "OP12-049")])
      .withHand(
        "p1",
        Array.from({ length: handSize }, (_, i) => fix(`h${i + 1}`)),
      )
      .build();

  it("trades two cards to swap the Leader's base power with a Character's for one battle", () => {
    const game = defending(4);
    attack(game, "a", "p1-leader");
    choose(game, "apply", "h1", "h2");
    expect(targets(game)).toEqual(["l", "other"]);
    take(game, "l");
    expect(power(game.state, "p1", "p1-leader")).toBe(10000);
    expect(power(game.state, "p1", "l")).toBe(5000);
    expect(finishBattle(game)).toEqual([7000, 10000]);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
    expect(power(game.state, "p1", "l")).toBe(10000);
    expect(hand(game, "p1")).toEqual(["h3", "h4"]);
    attack(game, "p2-leader", "p1-leader");
    expect(offers(game)).toEqual([]);
  });

  it("cannot be paid with one card in hand", () => {
    const game = defending(1);
    attack(game, "a", "p1-leader");
    expect(offers(game)).toEqual([]);
  });

  it("may be declined and used on a later attack", () => {
    const game = defending(2);
    attack(game, "a", "p1-leader");
    take(game, "skip");
    finishBattle(game);
    attack(game, "p2-leader", "p1-leader");
    expect(offers(game)).toContain("apply");
  });
});

describe("OP14-010 Basil Hawkins", () => {
  const deck = () => [
    instance("cav", "OP14-004"),
    instance("same", "OP14-010"),
    instance("event", "OP14-019"),
    instance("strong", "OP01-025"),
    instance("plain", "OP17-016"),
    instance("sixth", "OP14-005"),
  ];
  const ready = () =>
    duel("p2")
      .withBoard("p1", [character("h", "OP14-010", { rested: true })])
      .withDeckTop("p1", deck());

  it("K.O.'d in battle, plays a weak Supernovas Character from the top five", () => {
    const game = ready().build();
    attack(game, "p2-leader", "h");
    finishBattle(game);
    expect(targets(game)).toEqual(["cav"]);
    take(game, "cav");
    arrange(game, ["strong", "same", "plain", "event"]);
    expect(board(game, "p1")).toEqual(["cav"]);
    expect(trash(game, "p1")).toEqual(["h"]);
    expect(deckTop(game, "p1", 1)).toEqual(["sixth"]);
    expect(deckBottom(game, "p1", 4)).toEqual([
      "strong",
      "same",
      "plain",
      "event",
    ]);
  });

  it("does the same when K.O.'d by an effect", () => {
    const game = ready()
      .withHand("p2", [instance("e", "OP18-115")])
      .build();
    use(game, "OP18-115");
    take(game, "h");
    expect(game.player).toBe("p1");
    expect(targets(game)).toEqual(["cav"]);
  });

  it("does nothing when it is trashed without a K.O.", () => {
    const game = ready()
      .withHand("p2", [instance("b", "OP09-009")])
      .build();
    play(game, "OP09-009");
    take(game, "h");
    expect(board(game, "p1")).toEqual([]);
    expect(offers(game)).toEqual([]);
    expect(deckTop(game, "p1", 1)).toEqual(["cav"]);
  });
});

describe("OP14-011 Bartolomeo", () => {
  it.each([
    [2, true],
    [1, false],
  ])("with %i DON!! given blocks: %j", (don, blocks) => {
    const game = duel("p2")
      .withBoard("p1", [character("b", "OP14-011")])
      .withGivenDon("p1", "b", don)
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "b")).toBe(blocks);
  });
});

describe("OP14-013 Monkey.D.Luffy", () => {
  const entering = () => {
    const game = duel()
      .withHand("p1", [instance("l", "OP14-013")])
      .withDeckTop("p1", [
        instance("event", "OP14-018"),
        instance("body", "OP14-007"),
        instance("same", "OP14-013"),
        instance("green", "PRB02-005"),
        instance("none", "OP17-016"),
        instance("sixth", "OP14-005"),
      ])
      .build();
    play(game, "OP14-013");
    return game;
  };

  it("finds a Supernovas card of any kind among five, but no other Luffy", () => {
    const game = entering();
    expect(targets(game)).toEqual(["body", "event"]);
    take(game, "event");
    arrange(game, ["none", "body", "green", "same"]);
    expect(hand(game, "p1")).toEqual(["event"]);
    expect(deckTop(game, "p1", 1)).toEqual(["sixth"]);
    expect(deckBottom(game, "p1", 4)).toEqual([
      "none",
      "body",
      "green",
      "same",
    ]);
  });

  it("may take nothing", () => {
    const game = entering();
    take(game, "done");
    anyOrder(game);
    expect(hand(game, "p1")).toEqual([]);
    expect(deckTop(game, "p1", 1)).toEqual(["sixth"]);
  });

  it("takes 1000 from an opposing Character for the turn when it attacks", () => {
    const game = duel()
      .withBoard("p1", [
        character("l", "OP14-013"),
        character("mate", "FIX-001"),
      ])
      .withBoard("p2", [character("x", "OP12-049")])
      .build();
    attack(game, "l", "p2-leader");
    expect(targets(game)).toEqual(["x"]);
    take(game, "x");
    finishBattle(game);
    expect(power(game.state, "p2", "x")).toBe(6000);
    game.pass();
    expect(power(game.state, "p2", "x")).toBe(7000);
  });
});

describe('OP14-014 Eustass"Captain"Kid', () => {
  const entering = (leader: string) => {
    const game = duel()
      .withLeader("p1", leader)
      .withHand("p1", [
        instance("k", "OP14-014"),
        ...cards(
          "OP17-016",
          "OP07-005",
          "OP01-025",
          "OP17-050",
          "ST32-001",
          "OP14-019",
        ),
      ])
      .build();
    play(game, "OP14-014");
    return game;
  };

  it("plays a red Character up to 2000 power, whatever its type, under any Supernovas Leader", () => {
    const game = entering("OP12-020");
    expect(targets(game)).toEqual(["h1", "h2"]);
    take(game, "h1");
    expect(board(game, "p1")).toEqual(["k", "h1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(6);
  });

  it("does nothing under another Leader", () => {
    const game = entering("OP09-042");
    expect(offers(game)).toEqual([]);
    expect(hand(game, "p1")).toHaveLength(6);
  });

  it("blocks", () => {
    const game = duel("p2")
      .withBoard("p1", [character("k", "OP14-014")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "k")).toBe(true);
  });
});

describe("OP14-015 Roronoa Zoro", () => {
  it("attacks at once and takes 1000 from an opposing Character for the turn", () => {
    const game = duel()
      .withHand("p1", [instance("z", "OP14-015")])
      .withBoard("p2", [character("x", "OP12-049", { rested: true })])
      .build();
    play(game, "OP14-015");
    expect(targetsOf(game, "z")).toEqual(["p2-leader", "x"]);
    attack(game, "z", "p2-leader");
    expect(targets(game)).toEqual(["x"]);
    take(game, "x");
    finishBattle(game);
    expect(power(game.state, "p2", "x")).toBe(6000);
    game.pass();
    expect(power(game.state, "p2", "x")).toBe(7000);
  });

  it("may weaken nobody", () => {
    const game = duel()
      .withBoard("p1", [character("z", "OP14-015")])
      .withBoard("p2", [character("x", "OP12-049")])
      .build();
    attack(game, "z", "p2-leader");
    take(game, "skip");
    expect(power(game.state, "p2", "x")).toBe(7000);
  });
});

describe("OP14-016 X.Drake", () => {
  const hunted = () =>
    duel("p2")
      .withBoard("p1", [
        character("drake", "OP14-016"),
        character("mate", "OP14-013"),
        character("other", "FIX-001"),
      ])
      .withHand("p2", [
        instance("k1", "OP18-115"),
        instance("k2", "OP18-115"),
        instance("glo", "OP17-046"),
      ]);
  const save = (game: Game) =>
    take(
      game,
      offers(game).find((o) => o.startsWith("replace"))!,
    );

  it("lets the Leader pay 2000 power for a Supernovas Character, once per turn", () => {
    const game = hunted().build();
    use(game, "OP18-115");
    take(game, "mate");
    expect(game.player).toBe("p1");
    save(game);
    expect(board(game, "p1")).toEqual(["drake", "mate", "other"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(3000);
    use(game, "OP18-115");
    take(game, "mate");
    expect(board(game, "p1")).toEqual(["drake", "other"]);
    game.pass();
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("covers itself, and a trip under the deck", () => {
    const game = hunted().build();
    play(game, "OP17-046");
    pick(game, "opponent", "drake");
    save(game);
    expect(board(game, "p1")).toEqual(["drake", "mate", "other"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(3000);
  });

  it("keeps two Supernovas Characters at once for a single payment", () => {
    const game = hunted()
      .withHand("p2", [instance("tiger", "OP06-058")])
      .build();
    use(game, "OP06-058");
    choose(game, "drake", "mate");
    anyOrder(game);
    save(game);
    expect(board(game, "p1")).toEqual(["drake", "mate", "other"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(3000);
  });

  it("may be declined", () => {
    const game = hunted().build();
    use(game, "OP18-115");
    take(game, "mate");
    take(
      game,
      offers(game).find((o) => !o.startsWith("replace"))!,
    );
    expect(board(game, "p1")).toEqual(["drake", "other"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("does not cover other types", () => {
    const game = hunted().build();
    use(game, "OP18-115");
    take(game, "other");
    expect(board(game, "p1")).toEqual(["drake", "mate"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("does not answer a K.O. in battle", () => {
    const game = hunted()
      .withBoard("p1", [
        character("drake", "OP14-016"),
        character("mate", "OP14-013", { rested: true }),
      ])
      .build();
    attack(game, "p2-leader", "mate");
    finishBattle(game);
    expect(board(game, "p1")).toEqual(["drake"]);
  });

  it("does not work on its own controller's turn", () => {
    const game = duel()
      .withBoard("p1", [
        character("drake", "OP14-016"),
        character("mate", "OP14-013"),
      ])
      .withLife("p2", [instance("l1", "OP06-058"), fix("l2")])
      .build();
    attack(game, "p1-leader", "p2-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    pick(game, "opponent", "mate");
    expect(board(game, "p1")).toEqual(["drake"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it.each([1, 0])("with %i DON!! attacking", (don) => {
    const game = duel()
      .withBoard("p1", [character("drake", "OP14-016")])
      .withGivenDon("p1", "drake", don)
      .withBoard("p2", [character("x", "OP12-049")])
      .build();
    attack(game, "drake", "p2-leader");
    expect(targets(game)).toEqual(don === 1 ? ["x"] : []);
    if (don === 1) take(game, "x");
    finishBattle(game);
    expect(power(game.state, "p2", "x")).toBe(don === 1 ? 5000 : 7000);
    game.pass();
    expect(power(game.state, "p2", "x")).toBe(7000);
  });
});

describe("OP14-018 Time for the Counterattack", () => {
  const defending = (mine: string, theirs: string, leaderDon = 0) => {
    const game = duel("p2")
      .withHand("p1", [instance("e", "OP14-018")])
      .withBoard("p1", [character("m", mine)])
      .withBoard("p2", [character("t", theirs)])
      .withGivenDon("p2", "p2-leader", leaderDon)
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    const event = game
      .legalActions()
      .find((a) => a.type === "activate-counter-event");
    if (event) game.submit(event);
    if (offers(game).includes("p1-leader")) take(game, "p1-leader");
    return finishBattle(game);
  };

  it("adds 4000 for the battle with an opposing Character at 8000 power", () => {
    expect(defending("FIX-001", "P-084")).toEqual([5000, 9000]);
  });

  it("counts an own Character too", () => {
    expect(defending("OP17-040", "FIX-001")).toEqual([5000, 9000]);
  });

  it("adds nothing when the strongest Character has 7000", () => {
    expect(defending("FIX-001", "OP12-049")).toEqual([5000, 5000]);
  });

  it("does not count a Leader at 8000 power", () => {
    expect(defending("FIX-001", "FIX-001", 3)).toEqual([8000, 5000]);
  });

  it("as a trigger plays a red Character up to 2000 power from hand", () => {
    const game = duel("p2")
      .withLife("p1", [instance("l1", "OP14-018"), fix("l2")])
      .withHand("p1", cards("OP17-016", "OP14-013", "OP01-025", "OP17-050"))
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    expect(targets(game)).toEqual(["h1", "h2"]);
    take(game, "h1");
    expect(board(game, "p1")).toEqual(["h1"]);
    expect(trash(game, "p1")).toEqual(["l1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(10);
  });
});

describe("OP14-019 I Have a Plan to Take Down One of the Four Emperors!!", () => {
  it("finds a Supernovas or Straw Hat Character card among four, never an Event", () => {
    const game = duel()
      .withHand("p1", [instance("e", "OP14-019")])
      .withDeckTop("p1", [
        instance("nova", "OP14-005"),
        instance("straw", "OP01-016"),
        instance("event", "OP14-018"),
        instance("none", "OP17-016"),
        instance("fifth", "OP14-013"),
      ])
      .build();
    use(game, "OP14-019");
    expect(targets(game)).toEqual(["nova", "straw"]);
    take(game, "straw");
    arrange(game, ["none", "nova", "event"]);
    expect(hand(game, "p1")).toEqual(["straw"]);
    expect(deckTop(game, "p1", 1)).toEqual(["fifth"]);
    expect(deckBottom(game, "p1", 3)).toEqual(["none", "nova", "event"]);
    expect(game.state.players.p1.activeDon).toHaveLength(9);
  });

  it("draws one as a trigger", () => {
    const game = duel("p2")
      .withLife("p1", [instance("l1", "OP14-019"), fix("l2")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    expect(hand(game, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(game, "p1")).toEqual(["l1"]);
  });
});

describe("EB05-001 Jewelry Bonney", () => {
  const entering = (leader: string) => {
    const game = duel()
      .withLeader("p1", leader)
      .withHand("p1", [
        instance("b", "EB05-001"),
        ...cards("OP17-050", "FIX-002", "OP14-013", "OP14-019"),
      ])
      .withDeckTop("p1", [fix("t1"), instance("t2", "OP18-051")])
      .build();
    play(game, "EB05-001");
    return game;
  };

  it("draws two, then plays up to two Characters of 2000 power or less, the drawn ones included", () => {
    const game = entering("OP14-001");
    expect(targets(game)).toEqual(["h1", "h3", "t1"]);
    choose(game, "t1", "h1");
    // OP17-050 looks at the deck on entering; that is not this card's concern.
    if (offers(game).includes("top")) take(game, "top");
    anyOrder(game);
    expect(board(game, "p1").sort()).toEqual(["b", "h1", "t1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(5);
  });

  it("does nothing under another Leader", () => {
    const game = entering("OP09-042");
    expect(offers(game)).toEqual([]);
    expect(hand(game, "p1")).toHaveLength(4);
  });

  const ready = (leader: string) =>
    duel()
      .withLeader("p2", leader)
      .withBoard("p1", [character("b", "EB05-001", { playedTurn: 11 })])
      .withBoard("p2", [
        character("six", "OP12-023"),
        character("five", "OP12-112"),
      ])
      .build();

  it("takes 1000 from a Character with 6000 power until the end of the opponent's next turn", () => {
    const game = ready("FIX-LEADER-B");
    use(game, "EB05-001");
    expect(targets(game)).toEqual(["six"]);
    take(game, "six");
    expect(power(game.state, "p2", "six")).toBe(5000);
    expect(canUse(game, "EB05-001")).toBe(false);
    game.pass();
    expect(power(game.state, "p2", "six")).toBe(5000);
    game.pass();
    expect(power(game.state, "p2", "six")).toBe(6000);
  });

  it("reaches a Leader with 6000 power as well", () => {
    const game = ready("ST10-002");
    use(game, "EB05-001");
    expect(targets(game)).toEqual(["p2-leader", "six"]);
    take(game, "p2-leader");
    expect(power(game.state, "p2", "p2-leader")).toBe(5000);
    game.pass();
    expect(power(game.state, "p2", "p2-leader")).toBe(5000);
    game.pass();
    expect(power(game.state, "p2", "p2-leader")).toBe(6000);
  });
});
