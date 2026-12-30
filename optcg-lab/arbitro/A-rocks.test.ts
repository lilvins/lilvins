// Referee tests, batch A: the Rocks.D.Xebec deck and the blue cards around it.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, copies, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, table, take } from "./table.js";

/** Both Leaders without effects, so that only the card under test speaks. */
const duel = (active: PlayerId = "p1") =>
  table(active)
    .withLeader("p1", "FIX-LEADER-R")
    .withLeader("p2", "FIX-LEADER-B");
const rocks = (active: PlayerId = "p1") =>
  duel(active).withLeader("p1", "OP17-039");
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
const canCounter = (game: Game, id: string) =>
  game
    .legalActions()
    .some((a) => a.type === "counter" && a.cardInstanceId === id);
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
/** The Characters that can be reached in all, over both answers to that question. */
const reach = (open: () => Game) => {
  const found = new Set<string>();
  for (const side of ["self", "opponent"] as const) {
    const game = open();
    pick(game, side);
    for (const id of targets(game)) found.add(id);
  }
  return [...found].sort();
};
const fix = (id: string) => instance(id, "FIX-001");
const restDon = (count: number) => ({ rested: count });

describe("OP17-039 Rocks.D.Xebec", () => {
  const swing = (top: string) =>
    rocks()
      .withHand("p1", [fix("h1")])
      .withDeckTop("p1", [instance("t1", top), instance("t2", "FIX-002")])
      .build();

  it("trashes a card, reveals a Rocks card and draws two, the revealed one included", () => {
    const game = swing("OP17-052");
    attack(game, "p1-leader", "p2-leader");
    choose(game, "apply", "h1");
    expect(trash(game, "p1")).toEqual(["h1"]);
    expect(hand(game, "p1").sort()).toEqual(["t1", "t2"]);
  });

  it("counts a former member's type as well", () => {
    const game = swing("OP08-051");
    attack(game, "p1-leader", "p2-leader");
    choose(game, "apply", "h1");
    expect(hand(game, "p1").sort()).toEqual(["t1", "t2"]);
  });

  it("counts a Rocks Event too", () => {
    const game = swing("OP17-056");
    attack(game, "p1-leader", "p2-leader");
    choose(game, "apply", "h1");
    expect(hand(game, "p1").sort()).toEqual(["t1", "t2"]);
  });

  it("puts any other card back on top and draws nothing", () => {
    const game = swing("FIX-002");
    attack(game, "p1-leader", "p2-leader");
    choose(game, "apply", "h1");
    expect(trash(game, "p1")).toEqual(["h1"]);
    expect(hand(game, "p1")).toEqual([]);
    expect(deckTop(game, "p1", 2)).toEqual(["t1", "t2"]);
  });

  it("does nothing when the cost is declined", () => {
    const game = swing("OP17-052");
    attack(game, "p1-leader", "p2-leader");
    take(game, "skip");
    expect(hand(game, "p1")).toEqual(["h1"]);
    expect(deckTop(game, "p1", 1)).toEqual(["t1"]);
  });

  it("cannot be paid with an empty hand", () => {
    const game = rocks()
      .withDeckTop("p1", [instance("t1", "OP17-052")])
      .build();
    attack(game, "p1-leader", "p2-leader");
    expect(offers(game)).toEqual([]);
    expect(deckTop(game, "p1", 1)).toEqual(["t1"]);
  });

  it("stays silent when a Character attacks", () => {
    const game = rocks()
      .withHand("p1", [fix("h1")])
      .withBoard("p1", [character("a", "OP12-049")])
      .build();
    attack(game, "a", "p2-leader");
    expect(offers(game)).toEqual([]);
  });

  it("stays silent when this Leader is the one attacked", () => {
    const game = rocks("p2")
      .withHand("p1", [fix("h1")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(offers(game)).toEqual([]);
  });
});

describe("OP17-040 Edward.Newgate", () => {
  const attacked = (handSize: number) =>
    rocks("p2")
      .withBoard("p1", [character("n", "OP17-040")])
      .withBoard("p2", [character("a", "OP12-049")])
      .withHand(
        "p1",
        Array.from({ length: handSize }, (_, i) => fix(`h${i + 1}`)),
      );

  it("draws one when played", () => {
    const game = duel()
      .withHand("p1", [instance("n", "OP17-040")])
      .build();
    play(game, "OP17-040");
    expect(hand(game, "p1")).toEqual(["p1-deck-1"]);
  });

  it("strengthens the attacked Leader before blockers and counters", () => {
    const game = attacked(1).build();
    attack(game, "a", "p1-leader");
    expect(game.player).toBe("p1");
    choose(game, "apply", "h1");
    expect(game.state.phase).toBe("block");
    expect(finishBattle(game)).toEqual([7000, 8000]);
    expect(game.state.players.p1.life).toHaveLength(3);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("strengthens the Leader when it attacks", () => {
    const game = rocks()
      .withBoard("p1", [character("n", "OP17-040")])
      .withHand("p1", [fix("h1"), fix("h2")])
      .build();
    attack(game, "p1-leader", "p2-leader");
    game.play({
      type: "resolve-effect",
      sourceCardNumber: "OP17-039",
      optionId: "skip",
    });
    game.play({
      type: "resolve-effect",
      sourceCardNumber: "OP17-040",
      optionId: "apply",
    });
    take(game, "h1");
    expect(finishBattle(game)).toEqual([8000, 5000]);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("works once per turn", () => {
    const game = attacked(3).build();
    attack(game, "a", "p1-leader");
    choose(game, "apply", "h1");
    finishBattle(game);
    attack(game, "p2-leader", "p1-leader");
    expect(offers(game)).toEqual([]);
    expect(finishBattle(game)).toEqual([5000, 5000]);
  });

  it("is still available after being declined on the first attack", () => {
    const game = attacked(3).build();
    attack(game, "a", "p1-leader");
    take(game, "skip");
    finishBattle(game);
    attack(game, "p2-leader", "p1-leader");
    choose(game, "apply", "h1");
    expect(finishBattle(game)).toEqual([5000, 8000]);
  });

  it("works once for each copy", () => {
    const game = attacked(2)
      .withBoard("p1", [character("n", "OP17-040"), character("m", "OP17-040")])
      .build();
    attack(game, "a", "p1-leader");
    for (const paid of ["h1", "h2"]) {
      const first = offers(game).find((o) => o.startsWith("reaction"));
      if (first) take(game, first);
      choose(game, "apply", paid);
    }
    expect(finishBattle(game)).toEqual([7000, 11000]);
  });

  it("cannot be paid with an empty hand", () => {
    const game = attacked(0).build();
    attack(game, "a", "p1-leader");
    expect(offers(game)).toEqual([]);
  });

  it("ignores attacks on a Character", () => {
    const game = attacked(1)
      .withBoard("p1", [character("n", "OP17-040", { rested: true })])
      .build();
    attack(game, "a", "n");
    expect(offers(game)).toEqual([]);
  });

  it("ignores a Leader without the Rocks type", () => {
    const game = attacked(1).withLeader("p1", "OP09-042").build();
    attack(game, "a", "p1-leader");
    expect(offers(game)).toEqual([]);
  });
});

describe("OP17-041 Wang Zhi", () => {
  const entering = () =>
    duel()
      .withHand("p1", [instance("w", "OP17-041"), fix("h1")])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [
        character("a", "FIX-001"),
        character("b", "OP17-050"),
        character("c", "FIX-002"),
      ]);

  it("sends every opposing base cost 1 Character under the deck, in their owner's order", () => {
    const game = entering().build();
    play(game, "OP17-041");
    choose(game, "apply", "h1");
    expect(game.player).toBe("p2");
    arrange(game, ["b", "a"]);
    expect(board(game, "p2")).toEqual(["c"]);
    expect(deckBottom(game, "p2", 2)).toEqual(["b", "a"]);
    expect(board(game, "p1").sort()).toEqual(["mine", "w"]);
    expect(trash(game, "p1")).toEqual(["h1"]);
  });

  it("reads the base cost, not the raised one", () => {
    const game = duel("p2")
      .withLeader("p2", "OP15-058")
      .withHand("p1", [instance("w", "OP17-041"), fix("h1")])
      .withHand("p2", [instance("varie", "OP15-074")])
      .withBoard("p2", [character("a", "FIX-001")])
      // That Leader's DON!! deck holds six cards.
      .withState((state) => state.players.p2.activeDon.splice(6))
      .build();
    use(game, "OP15-074");
    if (offers(game).includes("apply")) take(game, "apply");
    if (offers(game).includes("a")) take(game, "a");
    expect(cost(game.state, "p2", "a")).toBe(3);
    game.pass();
    play(game, "OP17-041");
    choose(game, "apply", "h1");
    expect(board(game, "p2")).toEqual([]);
    expect(deckBottom(game, "p2", 1)).toEqual(["a"]);
  });

  it("does nothing when the cost is declined", () => {
    const game = entering().build();
    play(game, "OP17-041");
    take(game, "skip");
    expect(board(game, "p2")).toEqual(["a", "b", "c"]);
    expect(hand(game, "p1")).toEqual(["h1"]);
  });

  it("cannot be paid with an empty hand", () => {
    const game = entering()
      .withHand("p1", [instance("w", "OP17-041")])
      .build();
    play(game, "OP17-041");
    expect(offers(game)).toEqual([]);
    expect(board(game, "p2")).toHaveLength(3);
  });

  it("blocks", () => {
    const game = duel("p2")
      .withBoard("p1", [character("w", "OP17-041")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.play({ type: "block", blockerInstanceId: "w" });
    finishBattle(game);
    expect(game.state.players.p1.life).toHaveLength(3);
    expect(board(game, "p1")).toEqual(["w"]);
  });
});

describe("OP17-042 Kaido", () => {
  const entering = (...cards: string[]) =>
    duel()
      .withHand("p1", [
        instance("k", "OP17-042"),
        ...cards.map((c, i) => instance(`h${i + 1}`, c)),
      ])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [character("a", "OP12-049")])
      .build();

  it("shows three Rocks cards, keeps them, and weakens an opposing Character", () => {
    const game = entering("OP17-050", "OP08-051", "OP17-056");
    play(game, "OP17-042");
    take(game, "apply");
    for (const id of ["h1", "h2", "h3"])
      if (offers(game).includes(id)) take(game, id);
    expect(targets(game)).toEqual(["a"]);
    take(game, "a");
    expect(power(game.state, "p2", "a")).toBe(4000);
    expect(hand(game, "p1")).toEqual(["h1", "h2", "h3"]);
    game.pass();
    expect(power(game.state, "p2", "a")).toBe(7000);
  });

  it("is not payable with only two Rocks cards", () => {
    const game = entering("OP17-050", "OP08-051", "FIX-001");
    play(game, "OP17-042");
    if (offers(game).includes("apply")) take(game, "apply");
    expect(offers(game)).toEqual([]);
    expect(power(game.state, "p2", "a")).toBe(7000);
    expect(hand(game, "p1")).toHaveLength(3);
  });

  it("blocks", () => {
    const game = duel("p2")
      .withBoard("p1", [character("k", "OP17-042")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "k")).toBe(true);
  });
});

describe("OP17-044 Captain John", () => {
  const facing = (rested: boolean, leader = "OP17-039") =>
    duel("p2")
      .withLeader("p1", leader)
      .withBoard("p1", [
        character("j", "OP17-044", { rested }),
        character("other", "FIX-001", { rested: true }),
      ])
      .withBoard("p2", [character("a", "OP12-049")]);

  it("is the only legal target while rested", () => {
    const game = facing(true).build();
    expect(targetsOf(game, "a")).toEqual(["j"]);
    expect(targetsOf(game, "p2-leader")).toEqual(["j"]);
  });

  it("protects nobody while active", () => {
    const game = facing(false).build();
    expect(targetsOf(game, "a")).toEqual(["other", "p1-leader"]);
  });

  it("protects nobody under another Leader", () => {
    const game = facing(true, "OP09-042").build();
    expect(targetsOf(game, "a")).toEqual(["j", "other", "p1-leader"]);
  });

  it("leaves the choice between two rested copies", () => {
    const game = facing(true)
      .withBoard("p1", [
        character("j", "OP17-044", { rested: true }),
        character("k", "OP17-044", { rested: true }),
        character("other", "FIX-001", { rested: true }),
      ])
      .build();
    expect(targetsOf(game, "a")).toEqual(["j", "k"]);
  });

  it("stops protecting once it is gone", () => {
    const game = facing(true).build();
    attack(game, "a", "j");
    finishBattle(game);
    expect(board(game, "p1")).toEqual(["other"]);
    expect(targetsOf(game, "p2-leader")).toEqual(["other", "p1-leader"]);
  });

  it("does not bind its own controller", () => {
    const game = rocks()
      .withBoard("p1", [
        character("j", "OP17-044", { rested: true }),
        character("a", "OP12-049"),
      ])
      .build();
    expect(targetsOf(game, "a")).toEqual(["p2-leader"]);
  });

  it("rests to draw one and then trash one, even from an empty hand", () => {
    const game = duel()
      .withBoard("p1", [character("j", "OP17-044", { playedTurn: 11 })])
      .build();
    use(game, "OP17-044");
    if (offers(game).includes("p1-deck-1")) take(game, "p1-deck-1");
    expect(game.state.players.p1.board[0]!.rested).toBe(true);
    expect(trash(game, "p1")).toEqual(["p1-deck-1"]);
    expect(hand(game, "p1")).toEqual([]);
    expect(canUse(game, "OP17-044")).toBe(false);
  });
});

describe("OP17-045 Kyo", () => {
  const hunted = (handSize: number) =>
    duel("p2")
      .withBoard("p1", [
        character("kyo", "OP17-045"),
        character("ally", "OP12-112"),
      ])
      .withHand(
        "p1",
        Array.from({ length: handSize }, (_, i) => fix(`h${i + 1}`)),
      )
      .withHand("p2", [
        instance("ko1", "OP18-115"),
        instance("ko2", "OP18-115"),
        instance("glo", "OP17-046"),
      ]);
  const save = (game: Game) =>
    take(
      game,
      offers(game).find((o) => o.startsWith("replace"))!,
    );
  const pay = (game: Game, ...cards: string[]) => {
    for (const id of cards) if (offers(game).includes(id)) take(game, id);
  };

  it("draws one when played", () => {
    const game = duel()
      .withHand("p1", [instance("kyo", "OP17-045")])
      .build();
    play(game, "OP17-045");
    expect(hand(game, "p1")).toEqual(["p1-deck-1"]);
  });

  it("trades two cards for an ally about to be K.O.'d", () => {
    const game = hunted(3).build();
    use(game, "OP18-115");
    take(game, "ally");
    expect(game.player).toBe("p1");
    save(game);
    pay(game, "h1", "h2");
    expect(board(game, "p1")).toEqual(["kyo", "ally"]);
    expect(hand(game, "p1")).toEqual(["h3"]);
    expect(game.player).toBe("p2");
  });

  it("protects itself, and again the same turn", () => {
    const game = hunted(4).build();
    use(game, "OP18-115");
    take(game, "kyo");
    save(game);
    pay(game, "h1", "h2");
    use(game, "OP18-115");
    take(game, "ally");
    save(game);
    pay(game, "h3", "h4");
    expect(board(game, "p1")).toEqual(["kyo", "ally"]);
    expect(hand(game, "p1")).toEqual([]);
  });

  it("also stops a trip under the deck", () => {
    const game = hunted(2).build();
    play(game, "OP17-046");
    pick(game, "opponent", "ally");
    save(game);
    pay(game, "h1", "h2");
    expect(board(game, "p1")).toEqual(["kyo", "ally"]);
    expect(hand(game, "p1")).toEqual([]);
  });

  it.each(["OP17-056", "OP09-009"])(
    "also stops a return to hand and a plain trash (%s)",
    (removal) => {
      const game = hunted(2)
        .withHand("p2", [instance("r", removal)])
        .build();
      if (canPlay(game, "r")) play(game, removal);
      else use(game, removal);
      if (offers(game).includes("apply")) take(game, "apply");
      pick(game, "opponent", "ally");
      save(game);
      pay(game, "h1", "h2");
      expect(board(game, "p1")).toEqual(["kyo", "ally"]);
      expect(hand(game, "p1")).toEqual([]);
    },
  );

  it("cannot be used with a single card in hand", () => {
    const game = hunted(1).build();
    use(game, "OP18-115");
    take(game, "ally");
    expect(board(game, "p1")).toEqual(["kyo"]);
    expect(hand(game, "p1")).toEqual(["h1"]);
  });

  it("may be declined", () => {
    const game = hunted(2).build();
    use(game, "OP18-115");
    take(game, "ally");
    take(
      game,
      offers(game).find((o) => !o.startsWith("replace"))!,
    );
    expect(board(game, "p1")).toEqual(["kyo"]);
    expect(hand(game, "p1")).toEqual(["h1", "h2"]);
  });

  it("does not answer a K.O. in battle", () => {
    const game = hunted(2)
      .withBoard("p1", [
        character("kyo", "OP17-045"),
        character("ally", "OP12-112", { rested: true }),
      ])
      .withBoard("p2", [character("a", "OP12-049")])
      .build();
    attack(game, "a", "ally");
    finishBattle(game);
    expect(board(game, "p1")).toEqual(["kyo"]);
    expect(hand(game, "p1")).toEqual(["h1", "h2"]);
  });

  it("does not answer its own controller's effect", () => {
    const game = duel()
      .withBoard("p1", [
        character("kyo", "OP17-045"),
        character("ally", "OP12-112"),
      ])
      .withHand("p1", [instance("glo", "OP17-046"), fix("h1"), fix("h2")])
      .build();
    play(game, "OP17-046");
    pick(game, "self", "ally");
    expect(offers(game)).toEqual([]);
    expect(board(game, "p1").sort()).toEqual(["glo", "kyo"]);
  });
});

describe("OP17-046 Gloriosa", () => {
  const entering = () => {
    const game = duel()
      .withHand("p1", [instance("glo", "OP17-046")])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [
        character("five", "OP12-023"),
        character("six", "OP12-049"),
        // Base cost 4, but worth 9 with four Events in the trash.
        character("raised", "OP12-063"),
      ])
      .withTrash("p2", copies(4, "OP09-057"))
      .build();
    play(game, "OP17-046");
    return game;
  };

  it("reaches both sides and itself, up to a current cost of 5", () => {
    expect(reach(entering)).toEqual(["five", "glo", "mine"]);
  });

  it("sends the chosen Character under its owner's deck", () => {
    const game = entering();
    pick(game, "opponent", "five");
    expect(board(game, "p2")).toEqual(["six", "raised"]);
    expect(deckBottom(game, "p2", 1)).toEqual(["five"]);
  });

  it("may choose nobody", () => {
    const game = entering();
    pick(game, "opponent", "done");
    expect(board(game, "p2")).toHaveLength(3);
    expect(board(game, "p1").sort()).toEqual(["glo", "mine"]);
  });

  it("blocks", () => {
    const game = duel("p2")
      .withBoard("p1", [character("glo", "OP17-046")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "glo")).toBe(true);
  });
});

describe("OP17-048 Shiki", () => {
  it("attacks only rested Characters on the turn it is played", () => {
    const game = duel()
      .withHand("p1", [instance("s", "OP17-048")])
      .withBoard("p2", [
        character("tired", "FIX-001", { rested: true }),
        character("fresh", "FIX-001"),
      ])
      .build();
    play(game, "OP17-048");
    expect(targetsOf(game, "s")).toEqual(["tired"]);
  });

  it("attacks the Leader from the next turn on", () => {
    const game = duel()
      .withBoard("p1", [character("s", "OP17-048")])
      .build();
    expect(targetsOf(game, "s")).toEqual(["p2-leader"]);
  });

  const swinging = (...cards: string[]) =>
    duel()
      .withBoard("p1", [character("s", "OP17-048")])
      .withBoard("p2", [character("a", "OP12-049")])
      .withHand(
        "p1",
        cards.map((c, i) => instance(`h${i + 1}`, c)),
      )
      .build();

  it("pays a Rocks card when attacking to weaken a Character for the turn", () => {
    const game = swinging("OP08-051", "FIX-001");
    attack(game, "s", "p2-leader");
    take(game, "apply");
    if (offers(game).includes("h1")) {
      expect(targets(game)).toEqual(["h1"]);
      take(game, "h1");
    }
    expect(targets(game)).toEqual(["a"]);
    take(game, "a");
    finishBattle(game);
    expect(trash(game, "p1")).toEqual(["h1"]);
    expect(power(game.state, "p2", "a")).toBe(4000);
    game.pass();
    expect(power(game.state, "p2", "a")).toBe(7000);
  });

  it("cannot be paid with other cards", () => {
    const game = swinging("FIX-001", "OP12-049");
    attack(game, "s", "p2-leader");
    expect(offers(game)).toEqual([]);
  });

  it("answers an attack too, once per turn, and the loss outlives the battle", () => {
    const game = duel("p2")
      .withBoard("p1", [character("s", "OP17-048")])
      .withBoard("p2", [character("a", "OP12-049")])
      .withHand("p1", [instance("h1", "OP17-050"), instance("h2", "OP17-050")])
      .build();
    attack(game, "a", "p1-leader");
    take(game, "apply");
    if (offers(game).includes("h1")) take(game, "h1");
    take(game, "a");
    finishBattle(game);
    expect(game.state.players.p1.life).toHaveLength(3);
    expect(power(game.state, "p2", "a")).toBe(4000);
    attack(game, "p2-leader", "p1-leader");
    expect(offers(game)).toEqual([]);
  });

  it("never weakens a Leader", () => {
    const game = duel("p2")
      .withBoard("p1", [character("s", "OP17-048")])
      .withHand("p1", [instance("h1", "OP17-050")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    if (offers(game).includes("apply")) take(game, "apply");
    if (offers(game).includes("h1")) take(game, "h1");
    expect(targets(game)).toEqual([]);
    expect(power(game.state, "p2", "p2-leader")).toBe(5000);
  });
});

describe("OP17-049 Charlotte Linlin", () => {
  const entering = (handSize: number) =>
    duel()
      .withHand("p1", [instance("l", "OP17-049"), fix("mine")])
      .withHand(
        "p2",
        Array.from({ length: handSize }, (_, i) => fix(`x${i + 1}`)),
      )
      .build();

  it("lets the opponent give two cards to its controller", () => {
    const game = entering(2);
    play(game, "OP17-049");
    expect(game.player).toBe("p2");
    take(game, "draw");
    expect(hand(game, "p1")).toEqual(["mine", "p1-deck-1", "p1-deck-2"]);
    expect(hand(game, "p2")).toEqual(["x1", "x2"]);
  });

  it("lets the opponent trash two cards of their own choosing", () => {
    const game = entering(3);
    play(game, "OP17-049");
    take(game, "opponent-discards");
    expect(game.player).toBe("p2");
    choose(game, "x3", "x1");
    expect(hand(game, "p2")).toEqual(["x2"]);
    expect(trash(game, "p2").sort()).toEqual(["x1", "x3"]);
    expect(hand(game, "p1")).toEqual(["mine"]);
  });

  it.each([1, 0])(
    "lets the opponent pick the trash with %i cards in hand",
    (size) => {
      const game = entering(size);
      play(game, "OP17-049");
      take(game, "opponent-discards");
      if (offers(game).includes("x1")) take(game, "x1");
      expect(hand(game, "p2")).toEqual([]);
      expect(trash(game, "p2")).toHaveLength(size);
      expect(hand(game, "p1")).toEqual(["mine"]);
    },
  );

  const defending = (handSize: number) =>
    duel("p2")
      .withBoard("p1", [character("l", "OP17-049")])
      .withBoard("p2", [character("a", "OP12-049")])
      .withHand(
        "p1",
        Array.from({ length: handSize }, (_, i) => fix(`h${i + 1}`)),
      )
      .build();

  it("adds 1000 to the Leader or a Character for one battle, once per turn", () => {
    const game = defending(3);
    attack(game, "p2-leader", "p1-leader");
    choose(game, "apply", "h1");
    expect(targets(game)).toEqual(["l", "p1-leader"]);
    take(game, "p1-leader");
    expect(power(game.state, "p1", "p1-leader")).toBe(6000);
    finishBattle(game);
    expect(game.state.players.p1.life).toHaveLength(3);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
    attack(game, "a", "p1-leader");
    expect(offers(game)).toEqual([]);
  });

  it("cannot be paid with an empty hand", () => {
    const game = defending(0);
    attack(game, "a", "p1-leader");
    expect(offers(game)).toEqual([]);
  });
});

describe("OP17-050 Streusen", () => {
  const entering = () => {
    const game = duel()
      .withHand("p1", [instance("s", "OP17-050")])
      .withDeckTop("p1", [
        instance("t1", "FIX-001"),
        instance("t2", "FIX-002"),
        instance("t3", "OP12-049"),
      ])
      .build();
    play(game, "OP17-050");
    return game;
  };

  it("reorders two cards on top, then draws the first of them", () => {
    const game = entering();
    take(game, "top");
    arrange(game, ["t2", "t1"]);
    expect(hand(game, "p1")).toEqual(["t2"]);
    expect(deckTop(game, "p1", 2)).toEqual(["t1", "t3"]);
  });

  it("puts both under the deck, then draws the third", () => {
    const game = entering();
    take(game, "bottom");
    arrange(game, ["t2", "t1"]);
    expect(hand(game, "p1")).toEqual(["t3"]);
    expect(deckBottom(game, "p1", 2)).toEqual(["t2", "t1"]);
  });

  it("never splits the two cards between top and bottom", () => {
    const game = entering();
    expect(offers(game).sort()).toEqual(["bottom", "top"]);
  });
});

describe("OP17-052 Don Marlon", () => {
  const entering = () => {
    const game = duel()
      .withHand("p1", [instance("d", "OP17-052")])
      .withTrash("p1", [
        instance("free-1", "OP17-055"),
        instance("free-2", "OP18-059"),
        instance("one", "OP09-057"),
        instance("red", "OP04-016"),
        instance("body", "OP17-050"),
      ])
      .withTrash("p2", [instance("theirs", "OP17-055")])
      .build();
    play(game, "OP17-052");
    return game;
  };

  it("finds only blue Events that cost 0 in its own trash", () => {
    const game = entering();
    expect(targets(game)).toEqual(["free-1", "free-2"]);
    take(game, "free-2");
    expect(hand(game, "p1")).toEqual(["free-2"]);
    expect(trash(game, "p1")).not.toContain("free-2");
  });

  it("may take nothing", () => {
    const game = entering();
    take(game, "done");
    expect(hand(game, "p1")).toEqual([]);
  });
});

describe("OP17-054 Miss Buckingham Stussy", () => {
  const entering = () =>
    duel()
      .withHand("p1", [instance("s", "OP17-054")])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [
        character("six", "OP12-049"),
        character("seven", "OP18-111"),
      ]);

  it("holds back a base cost 6 Character through the opponent's next turn only", () => {
    const game = entering().build();
    play(game, "OP17-054");
    expect(targets(game)).toEqual(["six"]);
    take(game, "six");
    game.pass();
    expect(game.player).toBe("p2");
    expect(targetsOf(game, "six")).toEqual([]);
    expect(targetsOf(game, "seven")).toEqual(["p1-leader"]);
    game.pass();
    game.pass();
    expect(game.player).toBe("p2");
    expect(targetsOf(game, "six")).toEqual(["p1-leader"]);
  });

  it("reads the base cost on entering", () => {
    const game = entering()
      .withBoard("p2", [
        character("raised", "OP12-063"),
        character("seven", "OP18-111"),
      ])
      .withTrash("p2", copies(4, "OP09-057"))
      .build();
    expect(cost(game.state, "p2", "raised")).toBe(9);
    play(game, "OP17-054");
    expect(targets(game)).toEqual(["raised"]);
  });

  it("rests three DON!! and itself to hold back a Character of any cost", () => {
    const game = entering()
      .withHand("p1", [])
      .withBoard("p1", [character("s", "OP17-054")])
      .build();
    use(game, "OP17-054");
    expect(targets(game)).toEqual(["seven", "six"]);
    take(game, "seven");
    expect(game.state.players.p1.activeDon).toHaveLength(7);
    expect(game.state.players.p1.board[0]!.rested).toBe(true);
    expect(canUse(game, "OP17-054")).toBe(false);
    game.pass();
    expect(targetsOf(game, "seven")).toEqual([]);
    expect(targetsOf(game, "six")).toContain("p1-leader");
  });

  it("cannot be activated with two active DON!!", () => {
    const game = entering()
      .withHand("p1", [])
      .withBoard("p1", [character("s", "OP17-054")])
      .withDon("p1", restDon(8))
      .build();
    expect(canUse(game, "OP17-054")).toBe(false);
  });

  it("cannot be activated while rested", () => {
    const game = entering()
      .withHand("p1", [])
      .withBoard("p1", [character("s", "OP17-054", { rested: true })])
      .build();
    expect(canUse(game, "OP17-054")).toBe(false);
  });
});

describe("OP17-055 There's No Authority in the World That Lasts Forever!!!", () => {
  const ready = () =>
    rocks()
      .withHand("p1", [instance("e", "OP17-055")])
      .withBoard("p2", [character("b", "OP17-041")]);

  it("makes the Leader unblockable for a DON!!, this turn only", () => {
    const game = ready().build();
    use(game, "OP17-055");
    if (offers(game).includes("apply")) take(game, "apply");
    expect(targets(game)).toEqual(["p1-leader"]);
    take(game, "p1-leader");
    expect(game.state.players.p1.activeDon).toHaveLength(9);
    attack(game, "p1-leader", "p2-leader");
    expect(canBlock(game, "b")).toBe(false);
    finishBattle(game);
    game.pass();
    game.pass();
    attack(game, "p1-leader", "p2-leader");
    if (offers(game).includes("skip")) take(game, "skip");
    expect(canBlock(game, "b")).toBe(true);
  });

  it("may name a Character called Rocks.D.Xebec instead, but nobody else", () => {
    const game = ready()
      .withBoard("p1", [
        character("x", "OP17-118"),
        character("john", "OP17-044"),
      ])
      .build();
    use(game, "OP17-055");
    if (offers(game).includes("apply")) take(game, "apply");
    expect(targets(game)).toEqual(["p1-leader", "x"]);
    take(game, "x");
    attack(game, "x", "p2-leader");
    expect(canBlock(game, "b")).toBe(false);
  });

  it("gives nothing without an active DON!! to pay", () => {
    const game = ready().withDon("p1", restDon(10)).build();
    if (canUse(game, "OP17-055")) use(game, "OP17-055");
    expect(targets(game)).toEqual([]);
    attack(game, "p1-leader", "p2-leader");
    if (offers(game).includes("skip")) take(game, "skip");
    expect(canBlock(game, "b")).toBe(true);
  });

  const defended = (leader: string) => {
    const game = duel("p2")
      .withLeader("p1", leader)
      .withHand("p1", [instance("e", "OP17-055")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    const event = game
      .legalActions()
      .find((a) => a.type === "activate-counter-event");
    if (event) game.submit(event);
    if (offers(game).includes("p1-leader")) take(game, "p1-leader");
    return game;
  };

  it("adds 2000 to a Rocks Leader for the battle, free of charge", () => {
    const game = defended("OP17-039");
    expect(game.state.players.p1.activeDon).toHaveLength(10);
    expect(finishBattle(game)).toEqual([5000, 7000]);
    expect(game.state.players.p1.life).toHaveLength(3);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("adds nothing to a Leader without the type", () => {
    const game = defended("OP09-042");
    expect(finishBattle(game)).toEqual([5000, 5000]);
  });
});

describe("OP17-056 Rocks Pirates", () => {
  const ready = () =>
    duel()
      .withHand("p1", [instance("e", "OP17-056")])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [
        character("six", "OP12-049"),
        character("seven", "OP18-111"),
      ]);

  const paid = () => {
    const game = ready().build();
    use(game, "OP17-056");
    if (offers(game).includes("apply")) take(game, "apply");
    return game;
  };

  it("reaches the Characters of either side costing up to 6", () => {
    expect(reach(paid)).toEqual(["mine", "six"]);
  });

  it("returns one to its owner's hand for five DON!!", () => {
    const game = paid();
    pick(game, "opponent", "six");
    expect(hand(game, "p2")).toEqual(["six"]);
    expect(board(game, "p2")).toEqual(["seven"]);
    expect(game.state.players.p1.activeDon).toHaveLength(5);
  });

  it("gives nothing with four active DON!!", () => {
    const game = ready().withDon("p1", restDon(6)).build();
    if (canUse(game, "OP17-056")) use(game, "OP17-056");
    expect(targets(game)).toEqual([]);
    expect(board(game, "p2")).toEqual(["six", "seven"]);
    expect(game.state.players.p1.activeDon).toHaveLength(4);
  });

  const attacked = (type: string) => {
    const game = duel("p2")
      .withHand("p1", [instance("e", "OP17-056")])
      .withBoard("p1", [character("c", type, { rested: true })])
      .withBoard("p2", [character("a", "OP12-049")])
      .build();
    attack(game, "a", "c");
    game.pass();
    const event = game
      .legalActions()
      .find((a) => a.type === "activate-counter-event");
    if (event) game.submit(event);
    if (offers(game).includes("c")) take(game, "c");
    return game;
  };

  it("adds 2000 to a Rocks Character in its battle", () => {
    const game = attacked("OP17-044");
    expect(finishBattle(game)).toEqual([7000, 8000]);
    expect(board(game, "p1")).toEqual(["c"]);
    expect(power(game.state, "p1", "c")).toBe(6000);
  });

  it("counts a former member's type", () => {
    const game = attacked("OP08-051");
    expect(finishBattle(game)).toEqual([7000, 4000]);
  });

  it("adds nothing to a Character without the type", () => {
    const game = attacked("OP12-112");
    expect(finishBattle(game)).toEqual([7000, 5000]);
  });

  it("may be spent on a card that is not under attack", () => {
    const game = rocks("p2")
      .withHand("p1", [instance("e", "OP17-056")])
      .withBoard("p1", [character("c", "OP17-041")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.play({ type: "activate-counter-event", eventInstanceId: "e" });
    expect(targets(game)).toEqual(["c", "p1-leader"]);
  });
});

describe("OP17-118 Rocks.D.Xebec", () => {
  const defending = (field: string[]) => {
    const game = rocks("p2")
      .withHand("p1", [instance("x", "OP17-118")])
      .withBoard(
        "p1",
        field.map((c, i) => character(`c${i}`, c)),
      )
      // Characters with a Counter outside the Character area do not matter.
      .withTrash("p1", [fix("gone")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    return game;
  };

  it("has a 2000 Counter when no Character on the field has one", () => {
    const game = defending(["OP17-044", "OP17-045"]);
    expect(canCounter(game, "x")).toBe(true);
    game.play({ type: "counter", cardInstanceId: "x" });
    expect(finishBattle(game)).toEqual([5000, 7000]);
  });

  it("has none when one Character has a Counter", () => {
    expect(canCounter(defending(["OP17-044", "FIX-001"]), "x")).toBe(false);
  });

  it("has none with an empty field", () => {
    expect(canCounter(defending([]), "x")).toBe(false);
  });

  const entering = (...cards: string[]) => {
    const game = duel()
      .withHand("p1", [
        instance("x", "OP17-118"),
        ...cards.map((c, i) => instance(`h${i + 1}`, c)),
      ])
      .withDeckTop("p1", [instance("t1", "OP17-052")])
      .build();
    play(game, "OP17-118");
    return game;
  };

  it("draws first, then plays two different names worth nine, the drawn card included", () => {
    const game = entering("OP17-040");
    expect(targets(game)).toEqual(["h1", "t1"]);
    choose(game, "h1", "t1");
    expect(board(game, "p1").sort()).toEqual(["h1", "t1", "x"]);
  });

  it("stops at a total cost of nine", () => {
    const game = entering("OP17-040", "OP17-042");
    take(game, "h1");
    expect(targets(game)).toEqual(["t1"]);
  });

  it("refuses a second card with the same name", () => {
    const game = entering("OP17-050", "OP17-050", "OP17-045");
    take(game, "h1");
    expect(targets(game)).toEqual(["h3", "t1"]);
  });

  it("wants the exact type, so a former member stays in hand", () => {
    const game = entering("OP08-051", "FIX-001");
    expect(targets(game)).toEqual(["t1"]);
  });

  it("speaks of cards, so a Rocks Stage may be played", () => {
    const game = entering("OP17-057");
    expect(targets(game)).toEqual(["h1", "t1"]);
  });

  it("may play a single card, or none", () => {
    const one = entering("OP17-045");
    choose(one, "h1", "done");
    expect(board(one, "p1").sort()).toEqual(["h1", "x"]);
    const none = entering("OP17-045");
    take(none, "done");
    expect(board(none, "p1")).toEqual(["x"]);
    expect(hand(none, "p1").sort()).toEqual(["h1", "t1"]);
  });
});

describe("EB05-028 Boa Hancock", () => {
  const entering = (handSize: number) => {
    const game = duel()
      .withHand("p1", [instance("b", "EB05-028")])
      .withHand(
        "p2",
        Array.from({ length: handSize }, (_, i) => fix(`x${i + 1}`)),
      )
      .build();
    play(game, "EB05-028");
    return game;
  };

  it("makes a hand of nine lose four cards of its owner's choosing", () => {
    const game = entering(9);
    expect(game.player).toBe("p2");
    choose(game, "x9", "x2", "x5", "x1");
    expect(hand(game, "p2")).toEqual(["x3", "x4", "x6", "x7", "x8"]);
    expect(trash(game, "p2").sort()).toEqual(["x1", "x2", "x5", "x9"]);
    expect(game.player).toBe("p1");
  });

  it("leaves a hand of eight alone", () => {
    const game = entering(8);
    expect(game.player).toBe("p1");
    expect(hand(game, "p2")).toHaveLength(8);
  });
});

describe("OP06-058 Gravity Blade Raging Tiger", () => {
  const ready = () =>
    duel()
      .withHand("p1", [instance("e", "OP06-058")])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [
        character("one", "FIX-001"),
        character("six", "OP12-049"),
        character("seven", "OP18-111"),
      ])
      .build();

  it("reaches both sides up to cost 6", () => {
    const game = ready();
    use(game, "OP06-058");
    expect(targets(game)).toEqual(["mine", "one", "six"]);
  });

  it("lets the owner arrange two Characters", () => {
    const game = ready();
    use(game, "OP06-058");
    choose(game, "one", "six");
    expect(game.player).toBe("p2");
    arrange(game, ["six", "one"]);
    expect(board(game, "p2")).toEqual(["seven"]);
    expect(deckBottom(game, "p2", 2)).toEqual(["six", "one"]);
    expect(game.player).toBe("p1");
  });

  it("sends one card of each side to its own deck", () => {
    const game = ready();
    use(game, "OP06-058");
    choose(game, "mine", "six");
    anyOrder(game);
    expect(deckBottom(game, "p1", 1)).toEqual(["mine"]);
    expect(deckBottom(game, "p2", 1)).toEqual(["six"]);
  });

  it("may choose nobody", () => {
    const game = ready();
    use(game, "OP06-058");
    take(game, "done");
    expect(board(game, "p2")).toHaveLength(3);
    expect(trash(game, "p1")).toEqual(["e"]);
  });

  it("reaches both sides up to cost 5 as a trigger", () => {
    const game = duel()
      .withLife("p2", [instance("l1", "OP06-058"), fix("l2")])
      .withBoard("p1", [
        character("five", "OP12-023"),
        character("six", "OP12-049"),
      ])
      .withBoard("p2", [character("theirs", "FIX-001")])
      .build();
    attack(game, "p1-leader", "p2-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    expect(game.player).toBe("p2");
    expect(targets(game)).toEqual(["five", "theirs"]);
    take(game, "five");
    expect(deckBottom(game, "p1", 1)).toEqual(["five"]);
    expect(trash(game, "p2")).toEqual(["l1"]);
  });
});

describe("OP08-051 Buckin", () => {
  it("adds 2000 to one Edward Weevil for the turn", () => {
    const game = duel()
      .withHand("p1", [instance("b", "OP08-051")])
      .withBoard("p1", [
        character("w1", "OP08-042"),
        character("w2", "OP07-039"),
        character("other", "FIX-001"),
      ])
      .withBoard("p2", [character("theirs", "OP08-042")])
      .build();
    play(game, "OP08-051");
    expect(targets(game)).toEqual(["w1", "w2"]);
    take(game, "w2");
    expect(power(game.state, "p1", "w2")).toBe(7000);
    expect(power(game.state, "p1", "w1")).toBe(5000);
    game.pass();
    expect(power(game.state, "p1", "w2")).toBe(5000);
  });

  it("does nothing when it enters on the opponent's turn", () => {
    const game = duel("p2")
      .withLife("p1", [instance("l1", "OP14-104"), fix("l2")])
      .withTrash("p1", [instance("b", "OP08-051")])
      .withBoard("p1", [character("w", "OP08-042")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    take(game, "b");
    expect(board(game, "p1").sort()).toEqual(["b", "w"]);
    expect(offers(game)).toEqual([]);
    expect(power(game.state, "p1", "w")).toBe(5000);
  });
});

describe("ST33-004 Borsalino", () => {
  it("costs three less in the turn its owner trashes a card for an effect", () => {
    const game = rocks()
      .withHand("p1", [instance("b", "ST33-004"), fix("h1")])
      .withDeckTop("p1", [fix("t1")])
      .withDon("p1", restDon(7))
      .build();
    expect(canPlay(game, "b")).toBe(false);
    attack(game, "p1-leader", "p2-leader");
    choose(game, "apply", "h1");
    finishBattle(game);
    expect(canPlay(game, "b")).toBe(true);
    play(game, "ST33-004");
    expect(game.state.players.p1.activeDon).toHaveLength(0);
  });

  it("does not become cheaper than three", () => {
    const game = rocks()
      .withHand("p1", [
        instance("b", "ST33-004"),
        fix("h1"),
        instance("mihawk", "OP09-048"),
      ])
      .withDon("p1", restDon(2))
      .build();
    play(game, "OP09-048");
    take(game, "h1");
    attack(game, "p1-leader", "p2-leader");
    choose(game, "apply", "p1-deck-1");
    finishBattle(game);
    // Two cards were trashed, two DON!! are left: still not enough.
    expect(game.state.players.p1.activeDon).toHaveLength(2);
    expect(canPlay(game, "b")).toBe(false);
  });

  it("also counts a card trashed by the opponent's effect", () => {
    const game = duel()
      .withHand(
        "p1",
        Array.from({ length: 7 }, (_, i) => instance(`b${i}`, "ST33-004")),
      )
      .withLife("p2", [instance("l1", "OP14-104"), fix("l2")])
      .withTrash("p2", [instance("law", "ST10-010")])
      .withDon("p1", restDon(7))
      .build();
    attack(game, "p1-leader", "p2-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    for (let i = 0; i < 6 && game.player === "p2"; i += 1) {
      const wanted =
        offers(game).find((o) => o === "law" || o === "apply") ??
        offers(game).find((o) => o !== "done" && o !== "skip")!;
      take(game, wanted);
    }
    expect(hand(game, "p1")).toHaveLength(5);
    expect(canPlay(game, hand(game, "p1")[0]!)).toBe(true);
  });

  it("does not count an Event leaving the hand as it is activated", () => {
    const game = duel()
      .withHand("p1", [instance("b", "ST33-004"), instance("e", "OP09-057")])
      .withDon("p1", restDon(5))
      .build();
    use(game, "OP09-057");
    anyOrder(game);
    if (offers(game).includes("done")) take(game, "done");
    anyOrder(game);
    expect(trash(game, "p1")).toEqual(["e"]);
    expect(canPlay(game, "b")).toBe(false);
  });

  it("does not count a card the opponent trashes from their own hand", () => {
    const game = duel()
      .withHand("p1", [instance("b", "ST33-004"), instance("l", "OP17-049")])
      .withHand("p2", [fix("x1"), fix("x2")])
      .withDon("p1", restDon(0))
      .build();
    play(game, "OP17-049");
    take(game, "opponent-discards");
    for (const id of ["x1", "x2"])
      if (offers(game).includes(id)) take(game, id);
    expect(trash(game, "p2")).toHaveLength(2);
    expect(game.state.players.p1.activeDon).toHaveLength(5);
    expect(canPlay(game, "b")).toBe(false);
  });

  it("is back to its printed cost on the next turn", () => {
    const game = rocks()
      .withHand("p1", [instance("b", "ST33-004"), fix("h1")])
      .withDeckTop("p1", [fix("t1")])
      .build();
    attack(game, "p1-leader", "p2-leader");
    choose(game, "apply", "h1");
    finishBattle(game);
    game.pass();
    game.pass();
    play(game, "ST33-004");
    expect(game.state.players.p1.activeDon).toHaveLength(4);
  });

  it("blocks", () => {
    const game = duel("p2")
      .withBoard("p1", [character("b", "ST33-004")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "b")).toBe(true);
  });
});

describe("OP18-051 Mr.4 & Miss.MerryChristmas", () => {
  const entering = (rested = 0) =>
    duel()
      .withHand("p1", [instance("m", "OP18-051")])
      .withBoard("p1", [character("mine", "OP14-007")])
      .withBoard("p2", [
        character("six", "OP12-049"),
        character("five", "OP12-023"),
        character("seven", "OP18-111"),
      ])
      .withDon("p1", restDon(rested))
      .build();

  it("takes a cost 6 and a cost 5 Character, whoever owns them", () => {
    const game = entering();
    play(game, "OP18-051");
    take(game, "apply");
    expect(targets(game)).toEqual(["five", "m", "mine", "six"]);
    take(game, "mine");
    expect(targets(game)).toEqual(["five", "m"]);
    take(game, "five");
    anyOrder(game);
    expect(deckBottom(game, "p1", 1)).toEqual(["mine"]);
    expect(deckBottom(game, "p2", 1)).toEqual(["five"]);
    expect(board(game, "p2")).toEqual(["six", "seven"]);
    expect(game.state.players.p1.activeDon).toHaveLength(3);
  });

  it("lets the owner arrange two of their Characters", () => {
    const game = entering();
    play(game, "OP18-051");
    choose(game, "apply", "six", "five");
    expect(game.player).toBe("p2");
    arrange(game, ["five", "six"]);
    expect(deckBottom(game, "p2", 2)).toEqual(["five", "six"]);
  });

  it("may skip the first choice and still take a cost 5 Character", () => {
    const game = entering();
    play(game, "OP18-051");
    choose(game, "apply", "done");
    expect(targets(game)).toEqual(["five", "m"]);
    take(game, "five");
    expect(board(game, "p2")).toEqual(["six", "seven"]);
  });

  it("cannot be paid with four DON!! left", () => {
    const game = entering(4);
    play(game, "OP18-051");
    expect(offers(game)).toEqual([]);
    expect(game.state.players.p1.activeDon).toHaveLength(4);
    expect(board(game, "p2")).toHaveLength(3);
  });

  it("gains 1000 of its own with a DON!!, on both turns", () => {
    const game = duel()
      .withBoard("p1", [
        character("m", "OP18-051"),
        character("bare", "OP18-051"),
      ])
      .withGivenDon("p1", "m", 1)
      .build();
    expect(power(game.state, "p1", "m")).toBe(5000);
    expect(power(game.state, "p1", "bare")).toBe(3000);
    game.pass();
    expect(power(game.state, "p1", "m")).toBe(4000);
  });
});

describe("OP18-053 Mr.7 & Miss.Father'sDay", () => {
  const entering = () => {
    const game = duel()
      .withHand("p1", [instance("m", "OP18-053")])
      .withDeckTop("p1", [
        instance("t1", "FIX-001"),
        instance("t2", "FIX-002"),
        instance("t3", "OP12-049"),
        instance("t4", "OP12-023"),
      ])
      .build();
    play(game, "OP18-053");
    return game;
  };

  it("reorders three cards on top, without drawing", () => {
    const game = entering();
    arrange(game, ["t3", "t1", "t2"], "top");
    expect(deckTop(game, "p1", 4)).toEqual(["t3", "t1", "t2", "t4"]);
    expect(hand(game, "p1")).toEqual([]);
  });

  it("or puts the three under the deck", () => {
    const game = entering();
    arrange(game, ["t2", "t3", "t1"], "bottom");
    expect(deckTop(game, "p1", 1)).toEqual(["t4"]);
    expect(deckBottom(game, "p1", 3)).toEqual(["t2", "t3", "t1"]);
  });

  it("gains 1000 of its own with a DON!!, on both turns", () => {
    const game = duel()
      .withBoard("p1", [character("m", "OP18-053")])
      .build();
    expect(power(game.state, "p1", "m")).toBe(3000);
    game.play({ type: "attach-don", targetInstanceId: "m" });
    expect(power(game.state, "p1", "m")).toBe(5000);
    game.pass();
    expect(power(game.state, "p1", "m")).toBe(4000);
  });
});

describe("OP18-059 I Pray For Your Success.", () => {
  const ready = (rested: number, ...cards: string[]) =>
    duel()
      .withHand("p1", [
        instance("e", "OP18-059"),
        ...cards.map((c, i) => instance(`h${i + 1}`, c)),
      ])
      .withDon("p1", restDon(rested))
      .build();

  it("trades a DON!! and a Baroque Works card, former ones included, for two cards", () => {
    const game = ready(0, "OP09-056", "FIX-001");
    use(game, "OP18-059");
    if (offers(game).includes("apply")) take(game, "apply");
    if (offers(game).includes("h1")) {
      expect(targets(game)).toEqual(["h1"]);
      take(game, "h1");
    }
    expect(hand(game, "p1")).toEqual(["h2", "p1-deck-1", "p1-deck-2"]);
    expect(trash(game, "p1").sort()).toEqual(["e", "h1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(9);
  });

  it("accepts another copy of itself as payment", () => {
    const game = ready(0, "OP18-059");
    game.play({ type: "activate-main", sourceInstanceId: "e" });
    if (offers(game).includes("apply")) take(game, "apply");
    if (offers(game).includes("h1")) take(game, "h1");
    expect(hand(game, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
  });

  it("gives nothing without a Baroque Works card to trash", () => {
    const game = ready(0, "FIX-001", "OP12-049");
    if (canUse(game, "OP18-059")) use(game, "OP18-059");
    expect(hand(game, "p1")).toEqual(expect.arrayContaining(["h1", "h2"]));
    expect(deckTop(game, "p1", 1)).toEqual(["p1-deck-1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(10);
  });

  it("gives nothing without an active DON!!", () => {
    const game = ready(10, "OP09-056");
    if (canUse(game, "OP18-059")) use(game, "OP18-059");
    expect(hand(game, "p1")).toContain("h1");
    expect(deckTop(game, "p1", 1)).toEqual(["p1-deck-1"]);
  });

  const defending = (...cards: string[]) => {
    const game = duel("p2")
      .withHand("p1", [
        instance("e", "OP18-059"),
        ...cards.map((c, i) => instance(`h${i + 1}`, c)),
      ])
      .withBoard("p2", [character("a", "OP12-049")])
      .build();
    attack(game, "a", "p1-leader");
    game.pass();
    return game;
  };

  it("adds 3000 for the battle against any card from hand", () => {
    const game = defending("FIX-001");
    game.play({ type: "activate-counter-event", eventInstanceId: "e" });
    for (const id of ["apply", "h1", "p1-leader"])
      if (offers(game).includes(id)) take(game, id);
    expect(trash(game, "p1").sort()).toEqual(["e", "h1"]);
    expect(finishBattle(game)).toEqual([7000, 8000]);
    expect(game.state.players.p1.life).toHaveLength(3);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("adds nothing as the last card in hand", () => {
    const game = defending();
    const event = game
      .legalActions()
      .find((a) => a.type === "activate-counter-event");
    if (event) game.submit(event);
    expect(offers(game)).not.toContain("apply");
    expect(finishBattle(game)).toEqual([7000, 5000]);
  });
});
