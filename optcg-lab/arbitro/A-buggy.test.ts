// Referee tests, batch A: the Buggy deck.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, table, take } from "./table.js";

/** Both Leaders without effects, so that only the card under test speaks. */
const duel = (active: PlayerId = "p1") =>
  table(active)
    .withLeader("p1", "FIX-LEADER-R")
    .withLeader("p2", "FIX-LEADER-B");
const play = (game: Game, cardNumber: string) =>
  game.play({ type: "play-card", cardNumber });
const canPlay = (game: Game, id: string) =>
  game
    .legalActions()
    .some((a) => a.type === "play-card" && a.cardInstanceId === id);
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
const fix = (id: string) => instance(id, "FIX-001");
const restDon = (count: number) => ({ rested: count });

const buggy = (active: PlayerId = "p1") =>
  duel(active).withLeader("p1", "OP09-042");
/** Several cards in one go: hand("OP09-057", ...) gives h1, h2, ... */
const cards = (...numbers: string[]) =>
  numbers.map((c, i) => instance(`h${i + 1}`, c));

describe("OP09-042 Buggy", () => {
  const ready = (...numbers: string[]) =>
    buggy().withHand("p1", cards(...numbers));

  it("rests five DON!! and trashes a card to play a Cross Guild Character of any cost", () => {
    const game = ready("FIX-001", "EB05-021", "OP12-112", "OP09-057").build();
    use(game, "OP09-042");
    take(game, "h1");
    expect(targets(game)).toEqual(["h2"]);
    take(game, "h2");
    expect(board(game, "p1")).toEqual(["h2"]);
    expect(trash(game, "p1")).toContain("h1");
    expect(game.state.players.p1.activeDon).toHaveLength(5);
  });

  it("starts the [On Play] of the Character it plays", () => {
    const game = ready("FIX-001", "OP09-048").build();
    use(game, "OP09-042");
    choose(game, "h1", "h2");
    expect(targets(game)).toEqual(["p1-deck-1", "p1-deck-2"]);
    take(game, "p1-deck-1");
    expect(hand(game, "p1")).toEqual(["p1-deck-2"]);
  });

  it("cannot be paid with four active DON!!", () => {
    const game = ready("FIX-001", "OP12-049").withDon("p1", restDon(6)).build();
    expect(canUse(game, "OP09-042")).toBe(false);
  });

  it("cannot be paid with an empty hand", () => {
    expect(canUse(ready().build(), "OP09-042")).toBe(false);
  });

  it("may spend the last card in hand and play nothing", () => {
    const game = ready("OP12-049").build();
    use(game, "OP09-042");
    if (offers(game).includes("h1")) take(game, "h1");
    expect(targets(game)).toEqual([]);
    expect(trash(game, "p1")).toEqual(["h1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(5);
    expect(board(game, "p1")).toEqual([]);
  });

  it("is not limited to once per turn", () => {
    const game = ready("FIX-001", "FIX-001", "OP12-049", "OP12-042").build();
    use(game, "OP09-042");
    choose(game, "h1", "h3");
    use(game, "OP09-042");
    take(game, "h2");
    expect(targets(game)).toEqual(["h4"]);
    take(game, "h4");
    expect(board(game, "p1")).toEqual(["h3", "h4"]);
    expect(game.state.players.p1.activeDon).toHaveLength(0);
  });

  it("makes room on a full field without a K.O.", () => {
    const game = ready("FIX-001", "OP12-049")
      .withBoard("p1", [
        ...[1, 2, 3, 4].map((i) => character(`c${i}`, "FIX-002")),
        character("mohji", "ST25-005"),
      ])
      .build();
    use(game, "OP09-042");
    choose(game, "h1", "h2", "mohji");
    expect(board(game, "p1")).toEqual(["c1", "c2", "c3", "c4", "h2"]);
    expect(trash(game, "p1").sort()).toEqual(["h1", "mohji"]);
    expect(hand(game, "p1")).toEqual([]);
  });
});

describe("EB05-021 Alvida", () => {
  const entering = (...numbers: string[]) => {
    const game = duel()
      .withHand("p1", [instance("a", "EB05-021"), ...cards(...numbers)])
      .build();
    play(game, "EB05-021");
    return game;
  };

  it("draws two and offers Cross Guild Characters up to cost 8", () => {
    const game = entering(
      "ST25-003",
      "EB05-021",
      "OP09-056",
      "OP09-057",
      "FIX-001",
    );
    expect(hand(game, "p1")).toHaveLength(7);
    expect(targets(game)).toEqual(["h1", "h3"]);
  });

  it("then closes the hand to Characters, but not to a Stage", () => {
    const game = entering("OP12-042", "FIX-001", "OP09-060");
    take(game, "h1");
    expect(board(game, "p1")).toEqual(["a", "h1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(1);
    expect(canPlay(game, "h2")).toBe(false);
    expect(canPlay(game, "h3")).toBe(true);
  });

  it("closes the hand even when nobody was played", () => {
    const game = entering("OP12-042", "FIX-001");
    take(game, "done");
    expect(canPlay(game, "h2")).toBe(false);
  });

  it("stops the second Character of the one it plays", () => {
    const game = entering("ST25-003", "ST25-002");
    take(game, "h1");
    // Draw two, trash one, and then nobody may follow.
    take(game, "p1-deck-1");
    expect(targets(game)).toEqual([]);
    expect(board(game, "p1")).toEqual(["a", "h1"]);
    expect(hand(game, "p1")).toContain("h2");
    expect(hand(game, "p1")).toHaveLength(4);
  });

  it("stops effects that play Characters as well", () => {
    const game = buggy()
      .withHand("p1", cards("EB05-021", "FIX-001", "FIX-001", "OP12-049"))
      .build();
    use(game, "OP09-042");
    choose(game, "h2", "h1", "done");
    expect(board(game, "p1")).toEqual(["h1"]);
    if (canUse(game, "OP09-042")) {
      use(game, "OP09-042");
      take(game, "h3");
      expect(targets(game)).toEqual([]);
    }
    expect(board(game, "p1")).toEqual(["h1"]);
  });

  it("opens the hand again on the next turn", () => {
    const game = entering("FIX-001");
    if (offers(game).includes("done")) take(game, "done");
    game.pass();
    game.pass();
    expect(canPlay(game, "h1")).toBe(true);
  });

  const swinging = (...field: ReturnType<typeof character>[]) => {
    const game = duel()
      .withLeader("p2", "OP09-042")
      .withBoard("p1", [character("a", "EB05-021")])
      .withBoard("p2", field)
      .build();
    return game;
  };

  it("takes the [Blocker] of an opposing Character away for the turn", () => {
    const game = swinging(character("b", "OP17-041"));
    attack(game, "a", "p2-leader");
    expect(targets(game)).toEqual(["b"]);
    take(game, "b");
    expect(canBlock(game, "b")).toBe(false);
    finishBattle(game);
    attack(game, "p1-leader", "p2-leader");
    expect(canBlock(game, "b")).toBe(false);
    finishBattle(game);
    game.pass();
    game.pass();
    attack(game, "p1-leader", "p2-leader");
    expect(canBlock(game, "b")).toBe(true);
  });

  it("switches off a constant power bonus and an [On K.O.]", () => {
    const game = swinging(
      character("cabaji", "ST25-002"),
      character("mohji", "ST25-005", { rested: true }),
    );
    expect(power(game.state, "p2", "cabaji")).toBe(6000);
    attack(game, "a", "mohji");
    take(game, "mohji");
    finishBattle(game);
    expect(trash(game, "p2")).toEqual(["mohji"]);
    expect(hand(game, "p2")).toEqual([]);
    const other = swinging(character("cabaji", "ST25-002"));
    attack(other, "a", "p2-leader");
    take(other, "cabaji");
    expect(power(other.state, "p2", "cabaji")).toBe(1000);
  });

  it("may negate nobody", () => {
    const game = swinging(character("b", "OP17-041"));
    attack(game, "a", "p2-leader");
    take(game, "done");
    expect(canBlock(game, "b")).toBe(true);
  });
});

describe("OP09-048 Dracule Mihawk", () => {
  it("draws two and must trash one, any card", () => {
    const game = duel().withHand("p1", cards("OP09-048", "FIX-001")).build();
    play(game, "OP09-048");
    expect(offers(game).sort()).toEqual(["h2", "p1-deck-1", "p1-deck-2"]);
    take(game, "p1-deck-2");
    expect(hand(game, "p1")).toEqual(["h2", "p1-deck-1"]);
    expect(trash(game, "p1")).toEqual(["p1-deck-2"]);
  });

  it("blocks", () => {
    const game = duel("p2")
      .withBoard("p1", [character("m", "OP09-048")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "m")).toBe(true);
  });
});

describe("OP09-051 Buggy", () => {
  const entering = (...others: string[]) => {
    const game = duel()
      .withHand("p1", [instance("b", "OP09-051")])
      .withBoard(
        "p1",
        others.map((c, i) => character(`c${i + 1}`, c)),
      )
      .withBoard("p2", [character("x", "OP17-112"), character("y", "FIX-001")])
      .build();
    play(game, "OP09-051");
    return game;
  };
  const five = "OP12-023";

  it("sends an opposing Character of any cost under the deck and stays as the fifth of cost 5", () => {
    const game = entering(five, five, five, five);
    expect(targets(game)).toEqual(["x", "y"]);
    take(game, "x");
    expect(board(game, "p2")).toEqual(["y"]);
    expect(deckBottom(game, "p2", 1)).toEqual(["x"]);
    expect(board(game, "p1")).toContain("b");
  });

  it("follows under its own deck when one of the five is too cheap", () => {
    const game = entering(five, five, five, "OP12-112");
    take(game, "x");
    expect(board(game, "p1")).toEqual(["c1", "c2", "c3", "c4"]);
    expect(deckBottom(game, "p1", 1)).toEqual(["b"]);
  });

  it("leaves as well when nobody was chosen", () => {
    const game = entering();
    take(game, "done");
    expect(board(game, "p2")).toEqual(["x", "y"]);
    expect(board(game, "p1")).toEqual([]);
    expect(deckBottom(game, "p1", 1)).toEqual(["b"]);
  });

  it("counts the current cost", () => {
    // ST25-001 costs 4, and 5 beside two Characters with a base cost of 5.
    const game = entering(five, five, five, "ST25-001");
    take(game, "x");
    expect(board(game, "p1")).toContain("b");
  });
});

describe("OP09-056 Mr.3(Galdino)", () => {
  const entering = () => {
    const game = duel()
      .withHand("p1", [instance("m", "OP09-056")])
      .withDeckTop("p1", [
        instance("event", "OP09-057"),
        instance("baroque", "OP18-059"),
        instance("same", "OP16-056"),
        instance("none", "FIX-001"),
        instance("fifth", "OP12-049"),
      ])
      .build();
    play(game, "OP09-056");
    return game;
  };

  it("finds Cross Guild and Baroque Works cards of any kind among four, except its own name", () => {
    expect(targets(entering())).toEqual(["baroque", "event"]);
  });

  it("puts the rest under the deck in the chosen order", () => {
    const game = entering();
    take(game, "baroque");
    arrange(game, ["none", "event", "same"]);
    expect(hand(game, "p1")).toEqual(["baroque"]);
    expect(deckTop(game, "p1", 1)).toEqual(["fifth"]);
    expect(deckBottom(game, "p1", 3)).toEqual(["none", "event", "same"]);
  });

  it("may take nothing", () => {
    const game = entering();
    take(game, "done");
    anyOrder(game);
    expect(hand(game, "p1")).toEqual([]);
    expect(deckBottom(game, "p1", 4).sort()).toEqual([
      "baroque",
      "event",
      "none",
      "same",
    ]);
  });
});

describe("OP09-057 Cross Guild", () => {
  const top = () => [
    instance("event", "OP09-057"),
    instance("baroque", "OP18-059"),
    instance("body", "OP09-056"),
    instance("none", "FIX-001"),
    instance("fifth", "OP12-049"),
  ];

  it("finds Cross Guild cards only, another copy of itself included", () => {
    const game = duel()
      .withHand("p1", [instance("e", "OP09-057")])
      .withDeckTop("p1", top())
      .build();
    use(game, "OP09-057");
    expect(targets(game)).toEqual(["body", "event"]);
    take(game, "body");
    arrange(game, ["none", "baroque", "event"]);
    expect(hand(game, "p1")).toEqual(["body"]);
    expect(deckBottom(game, "p1", 3)).toEqual(["none", "baroque", "event"]);
    expect(deckTop(game, "p1", 1)).toEqual(["fifth"]);
    expect(game.state.players.p1.activeDon).toHaveLength(9);
  });

  it("does the same as a trigger, for free", () => {
    const game = duel("p2")
      .withLife("p1", [instance("l1", "OP09-057"), fix("l2")])
      .withDeckTop("p1", top())
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    expect(targets(game)).toEqual(["body", "event"]);
    take(game, "event");
    anyOrder(game);
    expect(hand(game, "p1")).toEqual(["event"]);
    expect(trash(game, "p1")).toEqual(["l1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(10);
  });
});

describe("OP09-060 Emptee Bluffs Island", () => {
  const ready = (rested = false) =>
    buggy()
      .withStage("p1", { ...instance("st", "OP09-060"), rested })
      .withHand("p1", cards("FIX-001", "FIX-002", "OP12-049"));

  it("trades two cards under the deck for two new ones", () => {
    const game = ready().build();
    use(game, "OP09-060");
    choose(game, "h3", "h1");
    arrange(game, ["h1", "h3"]);
    expect(hand(game, "p1")).toEqual(["h2", "p1-deck-1", "p1-deck-2"]);
    expect(deckBottom(game, "p1", 2)).toEqual(["h1", "h3"]);
    expect(game.state.players.p1.stage!.rested).toBe(true);
    expect(canUse(game, "OP09-060")).toBe(false);
  });

  it("cannot be paid with a single card in hand", () => {
    const game = ready().withHand("p1", cards("FIX-001")).build();
    expect(canUse(game, "OP09-060")).toBe(false);
  });

  it("cannot be used while rested", () => {
    expect(canUse(ready(true).build(), "OP09-060")).toBe(false);
  });

  it("draws nothing under another Leader", () => {
    const game = ready().withLeader("p1", "FIX-LEADER-R").build();
    if (canUse(game, "OP09-060")) {
      use(game, "OP09-060");
      for (const id of ["h1", "h2"])
        if (offers(game).includes(id)) take(game, id);
      anyOrder(game);
    }
    expect(hand(game, "p1")).not.toContain("p1-deck-1");
  });

  it("is played for one DON!! and replaces the Stage in play", () => {
    const game = ready()
      .withHand("p1", [instance("new", "OP09-060")])
      .build();
    play(game, "OP09-060");
    expect(game.state.players.p1.stage!.instanceId).toBe("new");
    expect(trash(game, "p1")).toEqual(["st"]);
    expect(game.state.players.p1.activeDon).toHaveLength(9);
  });
});

describe("OP12-049 Buggy", () => {
  it("is played for six DON!! and counters for 2000", () => {
    const game = duel()
      .withHand("p1", [instance("b1", "OP12-049"), instance("b2", "OP12-049")])
      .build();
    play(game, "OP12-049");
    expect(game.state.players.p1.activeDon).toHaveLength(4);
    expect(board(game, "p1")).toHaveLength(1);
    game.pass();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.play({ type: "counter", cardInstanceId: "b2" });
    expect(finishBattle(game)).toEqual([5000, 7000]);
  });
});

describe("OP16-051 Mohji & Cabaji", () => {
  it.each([
    [5, 2],
    [6, 0],
  ])("with %i cards left in hand draws %i", (left, drawn) => {
    const game = duel()
      .withHand("p1", [
        instance("m", "OP16-051"),
        ...cards(...Array.from({ length: left }, () => "FIX-001")),
      ])
      .build();
    play(game, "OP16-051");
    expect(hand(game, "p1")).toHaveLength(left + drawn);
  });
});

describe("OP16-056 Mr.3(Galdino)", () => {
  const ready = () =>
    duel()
      // It may leave on the turn it was played.
      .withBoard("p1", [character("m", "OP16-056", { playedTurn: 11 })])
      .withBoard("p2", [
        character("nine", "OP18-118"),
        character("ten", "OP17-112"),
      ]);

  it("leaves to draw two and hold back a cost 9 Character through the next opposing turn", () => {
    const game = ready().build();
    use(game, "OP16-056");
    expect(targets(game)).toEqual(["nine"]);
    take(game, "nine");
    expect(trash(game, "p1")).toEqual(["m"]);
    expect(hand(game, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    game.pass();
    expect(targetsOf(game, "nine")).toEqual([]);
    expect(targetsOf(game, "ten")).toEqual(["p1-leader"]);
    game.pass();
    game.pass();
    expect(game.player).toBe("p2");
    expect(targetsOf(game, "nine")).toEqual(["p1-leader"]);
  });

  it("draws two without anyone to hold back", () => {
    const game = ready().withBoard("p2", []).build();
    use(game, "OP16-056");
    if (offers(game).includes("done")) take(game, "done");
    expect(hand(game, "p1")).toHaveLength(2);
    expect(board(game, "p1")).toEqual([]);
  });

  it("can be used while rested", () => {
    const game = ready()
      .withBoard("p1", [character("m", "OP16-056", { rested: true })])
      .build();
    expect(canUse(game, "OP16-056")).toBe(true);
  });
});

describe("OP16-058 The Prisoners Are Rioting!!", () => {
  const ready = () =>
    duel()
      .withHand("p1", [instance("e", "OP16-058")])
      .withBoard("p1", [
        character("p", "OP16-042"),
        character("q", "OP16-042"),
        character("other", "OP12-023"),
      ])
      .withBoard("p2", [character("theirs", "OP16-042")]);

  it("counts given and rested DON!! and sets every own Prisoner's base power for the turn", () => {
    const game = ready()
      .withGivenDon("p1", "p", 2)
      .withDon("p1", restDon(4))
      .build();
    use(game, "OP16-058");
    expect(power(game.state, "p1", "p")).toBe(9000);
    expect(power(game.state, "p1", "q")).toBe(7000);
    expect(power(game.state, "p1", "other")).toBe(6000);
    expect(power(game.state, "p2", "theirs")).toBe(6000);
    game.pass();
    expect(power(game.state, "p1", "q")).toBe(6000);
  });

  it("does nothing with nine DON!!", () => {
    const game = ready().withDonDeck("p1", 1).build();
    if (canUse(game, "OP16-058")) use(game, "OP16-058");
    expect(power(game.state, "p1", "q")).toBe(6000);
  });

  const defending = (leader: string, target: string) => {
    const game = duel("p2")
      .withLeader("p1", leader)
      .withHand("p1", [instance("e", "OP16-058")])
      .withBoard("p1", [
        character("b", "OP12-049", { rested: true }),
        character("other", "OP14-007", { rested: true }),
      ])
      .withBoard("p2", [character("a", "OP17-112")])
      .build();
    attack(game, "a", target);
    game.pass();
    const event = game
      .legalActions()
      .find((a) => a.type === "activate-counter-event");
    if (event) game.submit(event);
    if (offers(game).includes(target)) take(game, target);
    if (offers(game).includes("done")) take(game, "done");
    return finishBattle(game);
  };

  it("adds 4000 to a Buggy, Leader or Character, for the battle", () => {
    expect(defending("OP09-042", "p1-leader")).toEqual([12000, 9000]);
    expect(defending("FIX-LEADER-R", "b")).toEqual([12000, 11000]);
  });

  it("adds nothing to anyone else", () => {
    expect(defending("FIX-LEADER-R", "p1-leader")).toEqual([12000, 5000]);
    expect(defending("OP09-042", "other")).toEqual([12000, 7000]);
  });
});

describe("OP18-047 Mr.1(Daz.Bonez)", () => {
  const entered = (leader: string) => {
    const game = duel()
      .withLeader("p1", leader)
      .withHand("p1", [instance("m", "OP18-047")])
      .withBoard("p1", [character("mate", "OP12-049")])
      .withBoard("p2", [character("b", "OP17-041")])
      .build();
    play(game, "OP18-047");
    return game;
  };

  it.each(["OP09-042", "OP18-041"])(
    "makes the Leader %s unblockable this turn",
    (leader) => {
      const game = entered(leader);
      attack(game, "p1-leader", "p2-leader");
      while (offers(game).includes("skip")) take(game, "skip");
      expect(canBlock(game, "b")).toBe(false);
      finishBattle(game);
      game.pass();
      game.pass();
      attack(game, "p1-leader", "p2-leader");
      while (offers(game).includes("skip")) take(game, "skip");
      expect(canBlock(game, "b")).toBe(true);
    },
  );

  it("does nothing for another Leader", () => {
    const game = entered("OP17-039");
    attack(game, "p1-leader", "p2-leader");
    while (offers(game).includes("skip")) take(game, "skip");
    expect(canBlock(game, "b")).toBe(true);
  });

  it("does nothing for a Character", () => {
    const game = entered("OP09-042");
    attack(game, "mate", "p2-leader");
    expect(canBlock(game, "b")).toBe(true);
  });
});

describe("P-084 Buggy", () => {
  const field = (side: string) => [
    character(`${side}2`, "FIX-002"),
    character(`${side}3`, "OP17-107"),
    character(`${side}4`, "OP12-112"),
    character(`${side}5`, "OP12-023"),
  ];
  const facing = (active: PlayerId, leader: string) =>
    duel(active)
      .withLeader("p1", leader)
      .withBoard("p1", [character("b", "P-084"), ...field("m")])
      .withBoard("p2", field("t"));
  const attackers = (game: Game) => [
    ...new Set(
      game
        .legalActions()
        .flatMap((a) => (a.type === "attack" ? [a.attackerInstanceId] : [])),
    ),
  ];

  it("never attacks itself", () => {
    const game = facing("p1", "FIX-LEADER-R").build();
    expect(attackers(game).sort()).toEqual([
      "m2",
      "m3",
      "m4",
      "m5",
      "p1-leader",
    ]);
  });

  it("stops the cost 3 and 4 Characters of both sides under a Buggy Leader", () => {
    const mine = facing("p1", "OP09-042").build();
    expect(attackers(mine).sort()).toEqual(["m2", "m5", "p1-leader"]);
    const theirs = facing("p2", "OP09-042").build();
    expect(attackers(theirs).sort()).toEqual(["p2-leader", "t2", "t5"]);
  });

  it("goes by the Leader's name, not by its type", () => {
    const game = facing("p2", "OP16-041").build();
    expect(attackers(game).sort()).toEqual(["p2-leader", "t2", "t5"]);
  });

  it("stops nobody else under another Leader", () => {
    const game = facing("p2", "OP17-039").build();
    expect(attackers(game)).toHaveLength(5);
  });

  it("goes by the current cost", () => {
    // ST25-001 is worth 5 next to two Characters with a base cost of 5 or more.
    const game = facing("p1", "OP09-042")
      .withBoard("p1", [
        character("b", "P-084"),
        character("m5", "OP12-023"),
        character("raised", "ST25-001"),
      ])
      .build();
    expect(attackers(game).sort()).toEqual(["m5", "p1-leader", "raised"]);
  });

  it("brings a Cross Guild Character up to cost 6 along", () => {
    const game = duel()
      .withHand("p1", [
        instance("b", "P-084"),
        ...cards("OP12-049", "OP09-046", "OP12-112", "OP09-057"),
      ])
      .build();
    play(game, "P-084");
    expect(targets(game)).toEqual(["h1"]);
    take(game, "h1");
    expect(board(game, "p1")).toEqual(["b", "h1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(3);
  });
});

describe("ST25-001 Alvida", () => {
  const beside = (...others: string[]) =>
    duel()
      .withBoard("p1", [
        character("a", "ST25-001"),
        ...others.map((c, i) => character(`c${i}`, c)),
      ])
      .withBoard("p2", [character("t", "OP12-049"), character("u", "OP12-049")])
      .build();

  it("costs one more beside two own Characters with a base cost of 5", () => {
    expect(cost(beside("OP12-023", "OP12-049").state, "p1", "a")).toBe(5);
  });

  it("does not with only one, whatever the opponent has", () => {
    expect(cost(beside("OP12-023", "OP12-112").state, "p1", "a")).toBe(4);
  });

  it("does not count raised costs", () => {
    expect(cost(beside("OP12-023", "ST25-001").state, "p1", "a")).toBe(4);
  });

  const entering = (leader: string) => {
    const game = duel()
      .withLeader("p1", leader)
      .withHand("p1", [instance("a", "ST25-001"), fix("h1")])
      .build();
    play(game, "ST25-001");
    return game;
  };

  it("draws three and trashes two under a Buggy Leader", () => {
    const game = entering("OP09-042");
    expect(targets(game)).toHaveLength(4);
    choose(game, "h1", "p1-deck-2");
    expect(hand(game, "p1")).toEqual(["p1-deck-1", "p1-deck-3"]);
    expect(trash(game, "p1").sort()).toEqual(["h1", "p1-deck-2"]);
  });

  it("does nothing under another Leader", () => {
    const game = entering("OP17-039");
    expect(offers(game)).toEqual([]);
    expect(hand(game, "p1")).toEqual(["h1"]);
  });
});

/** ST25-002 and ST25-005 share their first line. */
const guarding = (guard: string, ...others: string[]) =>
  duel("p2")
    .withBoard("p1", [
      character("g", guard),
      ...others.map((c, i) => character(`c${i}`, c)),
    ])
    .build();

describe("ST25-002 Cabaji", () => {
  it("blocks and costs one more beside two base cost 5 Characters", () => {
    const game = guarding("ST25-002", "OP12-023", "OP12-049");
    expect(cost(game.state, "p1", "g")).toBe(5);
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "g")).toBe(true);
  });

  it("does neither beside one", () => {
    const game = guarding("ST25-002", "OP12-023", "OP12-112");
    expect(cost(game.state, "p1", "g")).toBe(4);
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "g")).toBe(false);
  });

  it("has 6000 power on the opponent's turn only", () => {
    const game = guarding("ST25-002");
    expect(power(game.state, "p1", "g")).toBe(6000);
    game.pass();
    expect(power(game.state, "p1", "g")).toBe(1000);
  });
});

describe("ST25-003 Crocodile & Mihawk", () => {
  it("draws two, trashes one, then plays a Cross Guild Character up to cost 4", () => {
    const game = duel()
      .withHand("p1", [
        instance("c", "ST25-003"),
        ...cards("OP12-055", "OP12-112", "FIX-001"),
      ])
      .withDeckTop("p1", [instance("t1", "ST25-002"), fix("t2")])
      .build();
    play(game, "ST25-003");
    expect(targets(game)).toEqual(["h1", "h2", "h3", "t1", "t2"]);
    take(game, "h3");
    expect(targets(game)).toEqual(["t1"]);
    take(game, "t1");
    expect(board(game, "p1")).toEqual(["c", "t1"]);
    expect(hand(game, "p1").sort()).toEqual(["h1", "h2", "t2"]);
  });

  const hunted = (handSize: number) =>
    duel("p2")
      .withBoard("p1", [
        character("c", "ST25-003"),
        character("ally", "OP12-042"),
        character("other", "OP12-112"),
      ])
      .withHand(
        "p1",
        Array.from({ length: handSize }, (_, i) => fix(`h${i + 1}`)),
      )
      .withHand("p2", [instance("k1", "OP18-115"), instance("k2", "OP18-115")]);
  const save = (game: Game, paid: string) => {
    take(
      game,
      offers(game).find((o) => o.startsWith("replace"))!,
    );
    if (offers(game).includes(paid)) take(game, paid);
  };

  it("trades a card for a Cross Guild Character, once per turn", () => {
    const game = hunted(2).build();
    use(game, "OP18-115");
    take(game, "ally");
    expect(game.player).toBe("p1");
    save(game, "h1");
    expect(board(game, "p1")).toEqual(["c", "ally", "other"]);
    expect(trash(game, "p1")).toEqual(["h1"]);
    use(game, "OP18-115");
    take(game, "ally");
    expect(board(game, "p1")).toEqual(["c", "other"]);
    expect(hand(game, "p1")).toEqual(["h2"]);
  });

  it("does not cover other types", () => {
    const game = hunted(2).build();
    use(game, "OP18-115");
    take(game, "other");
    expect(board(game, "p1")).toEqual(["c", "ally"]);
    expect(hand(game, "p1")).toHaveLength(2);
  });

  it("cannot be paid with an empty hand", () => {
    const game = hunted(0).build();
    use(game, "OP18-115");
    take(game, "ally");
    expect(board(game, "p1")).toEqual(["c", "other"]);
  });

  it("does not answer a K.O. in battle", () => {
    const game = hunted(1)
      .withBoard("p1", [
        character("c", "ST25-003"),
        character("ally", "OP12-042", { rested: true }),
      ])
      .withBoard("p2", [character("a", "OP12-049")])
      .build();
    attack(game, "a", "ally");
    finishBattle(game);
    expect(board(game, "p1")).toEqual(["c"]);
    expect(hand(game, "p1")).toEqual(["h1"]);
  });

  it("does not answer its own controller's effect", () => {
    const game = duel()
      .withBoard("p1", [
        character("c", "ST25-003"),
        character("ally", "OP12-042"),
      ])
      .withHand("p1", [instance("e", "OP06-058"), fix("h1")])
      .build();
    use(game, "OP06-058");
    take(game, "ally");
    expect(offers(game)).toEqual([]);
    expect(board(game, "p1")).toEqual(["c"]);
    expect(hand(game, "p1")).toEqual(["h1"]);
  });

  it("saves itself and another Cross Guild Character together for one card", () => {
    const game = hunted(1)
      .withLeader("p2", "OP18-079")
      .withHand("p2", [instance("all", "OP18-117")])
      .build();
    use(game, "OP18-117");
    if (offers(game).includes("apply")) take(game, "apply");
    expect(game.player).toBe("p1");
    save(game, "h1");
    expect(board(game, "p1")).toEqual(["c", "ally"]);
    expect(trash(game, "p1").sort()).toEqual(["h1", "other"]);
  });
});

describe("ST25-004 Buggy", () => {
  const ready = (leader: string, ...numbers: string[]) =>
    duel()
      .withLeader("p1", leader)
      .withBoard("p1", [character("b", "ST25-004", { playedTurn: 11 })])
      .withHand("p1", cards(...numbers))
      .build();

  it("trades itself and a card for a Cross Guild Character up to cost 6", () => {
    const game = ready(
      "OP09-042",
      "FIX-001",
      "OP12-049",
      "OP09-046",
      "OP12-112",
    );
    use(game, "ST25-004");
    take(game, "h1");
    expect(targets(game)).toEqual(["h2"]);
    take(game, "h2");
    expect(board(game, "p1")).toEqual(["h2"]);
    expect(trash(game, "p1").sort()).toEqual(["b", "h1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(10);
  });

  it("accepts any Leader called Buggy", () => {
    const game = ready("OP16-041", "FIX-001", "OP12-049");
    use(game, "ST25-004");
    take(game, "h1");
    expect(targets(game)).toEqual(["h2"]);
  });

  it("cannot be paid with an empty hand", () => {
    expect(canUse(ready("OP09-042"), "ST25-004")).toBe(false);
  });

  it("plays nobody under another Leader", () => {
    const game = ready("OP17-039", "FIX-001", "OP12-049");
    if (canUse(game, "ST25-004")) {
      use(game, "ST25-004");
      if (offers(game).includes("h1")) take(game, "h1");
      expect(targets(game)).toEqual([]);
    }
    expect(board(game, "p1")).not.toContain("h2");
  });
});

describe("ST25-005 Mohji", () => {
  it("blocks and costs one more beside two base cost 5 Characters", () => {
    const game = guarding("ST25-005", "OP12-023", "OP12-049");
    expect(cost(game.state, "p1", "g")).toBe(5);
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "g")).toBe(true);
  });

  it("does neither beside one", () => {
    const game = guarding("ST25-005", "OP12-023", "OP12-112");
    expect(cost(game.state, "p1", "g")).toBe(4);
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "g")).toBe(false);
  });

  const lost = (leader: string, handSize: number, removal = "OP18-115") => {
    const game = duel("p2")
      .withLeader("p1", leader)
      .withBoard("p1", [character("m", "ST25-005", { rested: true })])
      .withHand(
        "p1",
        Array.from({ length: handSize }, (_, i) => fix(`h${i + 1}`)),
      )
      .withHand("p2", [instance("r", removal)])
      .build();
    if (canPlay(game, "r")) play(game, removal);
    else use(game, removal);
    take(game, "m");
    expect(board(game, "p1")).toEqual([]);
    return game;
  };

  it("draws one when K.O.'d with three cards in hand", () => {
    expect(hand(lost("OP09-042", 3), "p1")).toHaveLength(4);
  });

  it("draws nothing with four cards in hand", () => {
    expect(hand(lost("OP09-042", 4), "p1")).toHaveLength(4);
  });

  it("draws nothing under another Leader", () => {
    expect(hand(lost("OP17-039", 0), "p1")).toHaveLength(0);
  });

  it("draws nothing when it is trashed instead of K.O.'d", () => {
    expect(hand(lost("OP09-042", 0, "OP09-009"), "p1")).toHaveLength(0);
  });

  it("draws when it is lost in battle", () => {
    const game = duel("p2")
      .withLeader("p1", "OP09-042")
      .withBoard("p1", [character("m", "ST25-005", { rested: true })])
      .build();
    attack(game, "p2-leader", "m");
    finishBattle(game);
    expect(board(game, "p1")).toEqual([]);
    expect(hand(game, "p1")).toEqual(["p1-deck-1"]);
  });
});

describe("EB02-031 Hope", () => {
  // Costs 4, 9, 2 and 1, then a fifth card that must stay unseen.
  const top = () => [
    instance("four", "OP16-056"),
    instance("nine", "EB05-021"),
    instance("two", "OP18-047"),
    instance("one", "OP09-056"),
    instance("fifth", "EB05-021"),
  ];

  it("looks at four cards and takes one with a cost of 4 or more", () => {
    const game = duel()
      .withHand("p1", [instance("e", "EB02-031")])
      .withDeckTop("p1", top())
      .build();
    use(game, "EB02-031");
    expect(targets(game)).toEqual(["four", "nine"]);
    take(game, "nine");
    arrange(game, ["one", "four", "two"]);
    expect(hand(game, "p1")).toEqual(["nine"]);
    expect(deckBottom(game, "p1", 3)).toEqual(["one", "four", "two"]);
    expect(deckTop(game, "p1", 1)).toEqual(["fifth"]);
    expect(trash(game, "p1")).toEqual(["e"]);
    expect(game.state.players.p1.activeDon).toHaveLength(8);
  });

  it("may take nothing", () => {
    const game = duel()
      .withHand("p1", [instance("e", "EB02-031")])
      .withDeckTop("p1", top())
      .build();
    use(game, "EB02-031");
    take(game, "done");
    anyOrder(game);
    expect(hand(game, "p1")).toEqual([]);
  });

  it("does the same as a trigger, for free", () => {
    const game = duel("p2")
      .withLife("p1", [instance("l1", "EB02-031"), fix("l2")])
      .withDeckTop("p1", top())
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    expect(targets(game)).toEqual(["four", "nine"]);
    take(game, "four");
    anyOrder(game);
    expect(hand(game, "p1")).toEqual(["four"]);
    expect(trash(game, "p1")).toEqual(["l1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(10);
  });
});
