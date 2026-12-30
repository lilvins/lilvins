// Referee tests, batch A: red cards shared by several decks.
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

/** Several cards in one go, named h1, h2, ... */
const cards = (...numbers: string[]) =>
  numbers.map((c, i) => instance(`h${i + 1}`, c));

describe("EB05-006 Miss Buckingham Stussy", () => {
  const ready = () =>
    duel()
      .withBoard("p1", [
        character("s", "EB05-006", { playedTurn: 11 }),
        character("mine", "OP12-049"),
      ])
      .withBoard("p2", [character("theirs", "OP12-049")])
      .withLife("p1", [instance("l1", "OP14-019"), fix("l2")]);

  it("shows the Life card before the choice is made, and never its trigger", () => {
    const game = ready().build();
    use(game, "EB05-006");
    if (offers(game).includes("l1")) take(game, "l1");
    expect(hand(game, "p1")).toEqual(["l1"]);
    expect(ids(game.state.players.p1.life)).toEqual(["l2"]);
    expect(offers(game).sort()).toEqual(["minus-4000", "plus-3000"]);
  });

  it.each([
    ["plus-3000", 10000],
    ["minus-4000", 3000],
  ])(
    "%s may go to a Character of either side, for the turn",
    (mode, result) => {
      for (const [side, id] of [
        ["p1", "mine"],
        ["p2", "theirs"],
      ] as const) {
        const game = ready().build();
        use(game, "EB05-006");
        choose(game, "l1", mode);
        expect(targets(game)).toEqual(["mine", "s", "theirs"]);
        take(game, id);
        expect(power(game.state, side, id)).toBe(result);
        game.pass();
        expect(power(game.state, side, id)).toBe(7000);
      }
    },
  );

  it("works once per turn", () => {
    const game = ready().build();
    use(game, "EB05-006");
    choose(game, "l1", "plus-3000", "mine");
    expect(canUse(game, "EB05-006")).toBe(false);
  });

  it("cannot be paid without Life", () => {
    expect(canUse(ready().withLife("p1", []).build(), "EB05-006")).toBe(false);
  });
});

describe("OP07-005 Carina", () => {
  it("takes 2000 from an opposing Character for the turn", () => {
    const game = duel()
      .withHand("p1", [instance("c", "OP07-005")])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [character("x", "OP12-049")])
      .build();
    play(game, "OP07-005");
    expect(targets(game)).toEqual(["x"]);
    take(game, "x");
    expect(power(game.state, "p2", "x")).toBe(5000);
    game.pass();
    expect(power(game.state, "p2", "x")).toBe(7000);
  });

  it("may weaken nobody", () => {
    const game = duel()
      .withHand("p1", [instance("c", "OP07-005")])
      .withBoard("p2", [character("x", "OP12-049")])
      .build();
    play(game, "OP07-005");
    take(
      game,
      offers(game).find((o) => o === "done" || o === "skip")!,
    );
    expect(power(game.state, "p2", "x")).toBe(7000);
  });

  it("blocks", () => {
    const game = duel("p2")
      .withBoard("p1", [character("c", "OP07-005")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "c")).toBe(true);
  });
});

describe("OP08-118 Silvers Rayleigh", () => {
  const entering = () => {
    const game = duel()
      .withHand("p1", [instance("r", "OP08-118")])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [
        character("seven", "OP12-049"),
        character("five", "OP12-112"),
        character("three", "OP18-051"),
        character("four", "FIX-002"),
      ])
      .build();
    play(game, "OP08-118");
    return game;
  };

  it("takes 3000 and 2000 through the opponent's next turn, and may K.O. a third Character", () => {
    const game = entering();
    expect(targets(game)).toEqual(["five", "four", "seven", "three"]);
    choose(game, "seven", "five");
    expect(power(game.state, "p2", "seven")).toBe(4000);
    expect(power(game.state, "p2", "five")).toBe(3000);
    // 3000 or less right now: not the 4000 ones, and never an own Character.
    expect(targets(game)).toEqual(["five", "three"]);
    take(game, "three");
    expect(trash(game, "p2")).toEqual(["three"]);
    game.pass();
    expect(game.player).toBe("p2");
    expect(power(game.state, "p2", "seven")).toBe(4000);
    expect(power(game.state, "p2", "five")).toBe(3000);
    game.pass();
    expect(power(game.state, "p2", "seven")).toBe(7000);
    expect(power(game.state, "p2", "five")).toBe(5000);
  });

  it("may weaken nobody and still K.O.", () => {
    const game = entering();
    // "No more" for the first loss, and for the second if it is asked at all.
    while (targets(game).length > 1) take(game, "done");
    expect(targets(game)).toEqual(["three"]);
    take(game, "three");
    expect(board(game, "p2")).toEqual(["seven", "five", "four"]);
  });

  it("may K.O. nobody", () => {
    const game = entering();
    choose(game, "seven", "five", "done");
    expect(board(game, "p2")).toHaveLength(4);
  });
});

describe("OP09-009 Benn.Beckman", () => {
  const entering = () => {
    const game = duel()
      .withLeader("p2", "OP09-042")
      .withHand("p1", [instance("b", "OP09-009")])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [
        character("six", "OP12-023"),
        character("seven", "OP12-049"),
        character("mohji", "ST25-005"),
      ])
      .build();
    play(game, "OP09-009");
    return game;
  };

  it("trashes an opposing Character up to 6000 power", () => {
    const game = entering();
    expect(targets(game)).toEqual(["mohji", "six"]);
    take(game, "six");
    expect(trash(game, "p2")).toEqual(["six"]);
  });

  it("is not a K.O., so an [On K.O.] stays silent", () => {
    const game = entering();
    take(game, "mohji");
    expect(trash(game, "p2")).toEqual(["mohji"]);
    expect(hand(game, "p2")).toEqual([]);
    expect(game.player).toBe("p1");
  });

  it("may trash nobody", () => {
    const game = entering();
    take(game, "done");
    expect(board(game, "p2")).toHaveLength(3);
  });
});

describe("OP09-118 Gol.D.Roger", () => {
  it("attacks the Leader on the turn it is played", () => {
    const game = duel()
      .withHand("p1", [instance("r", "OP09-118")])
      .build();
    play(game, "OP09-118");
    expect(targetsOf(game, "r")).toEqual(["p2-leader"]);
  });

  const blocked = (mine: number, theirs: number, attacker = "r") => {
    const life = (p: string, n: number) =>
      Array.from({ length: n }, (_, i) => fix(`${p}-l${i}`));
    const game = duel()
      .withBoard("p1", [
        character("r", "OP09-118"),
        character("mate", "OP12-049"),
      ])
      .withBoard("p2", [character("b", "OP17-041")])
      .withLife("p1", life("p1", mine))
      .withLife("p2", life("p2", theirs))
      .build();
    attack(game, attacker, "p2-leader");
    game.play({ type: "block", blockerInstanceId: "b" });
    return game;
  };

  it.each([
    [3, 0],
    [0, 3],
  ])("wins on a block with %i and %i Life cards", (mine, theirs) => {
    const game = blocked(mine, theirs);
    expect(game.state.phase).toBe("finished");
    expect(game.state.winner).toBe("p1");
  });

  it("wins when another card's attack is blocked", () => {
    expect(blocked(1, 0, "mate").state.winner).toBe("p1");
    expect(blocked(1, 0, "p1-leader").state.winner).toBe("p1");
  });

  it("does not win while both have a Life card", () => {
    const game = blocked(1, 1);
    expect(game.state.phase).not.toBe("finished");
    expect(game.state.winner).toBeNull();
  });

  it("does not win on its own controller's block", () => {
    const game = duel("p2")
      .withBoard("p1", [character("r", "OP09-118"), character("b", "OP17-041")])
      .withLife("p1", [])
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.play({ type: "block", blockerInstanceId: "b" });
    expect(game.state.winner).toBeNull();
  });
});

describe("OP13-007 Ace & Sabo & Luffy", () => {
  const ready = () =>
    duel()
      .withBoard("p1", [
        character("asl", "OP13-007", { playedTurn: 11 }),
        character("mate", "FIX-001"),
      ])
      .withBoard("p2", [character("x", "OP12-049")]);

  it("gives an active DON!! and leaves, to take 3000 from an opposing Character for the turn", () => {
    const game = ready().build();
    use(game, "OP13-007");
    expect(targets(game)).toEqual(["asl", "mate", "p1-leader"]);
    take(game, "mate");
    expect(targets(game)).toEqual(["x"]);
    take(game, "x");
    expect(power(game.state, "p1", "mate")).toBe(3000);
    expect(power(game.state, "p2", "x")).toBe(4000);
    expect(trash(game, "p1")).toEqual(["asl"]);
    expect(game.state.players.p1.activeDon).toHaveLength(9);
    expect(game.state.players.p1.restedDon).toHaveLength(0);
    game.pass();
    expect(power(game.state, "p2", "x")).toBe(7000);
  });

  it("gives nothing when no DON!! is given", () => {
    const game = ready().build();
    use(game, "OP13-007");
    // Both parts of the cost are required.
    if (offers(game).includes("skip")) take(game, "skip");
    expect(targets(game)).not.toContain("x");
  });

  it("cannot be paid without an active DON!!", () => {
    const game = ready().withDon("p1", restDon(10)).build();
    expect(canUse(game, "OP13-007")).toBe(false);
  });
});

describe("OP15-009 Koby", () => {
  const hunted = () =>
    duel("p2")
      .withBoard("p1", [
        character("koby", "OP15-009"),
        character("seven", "OP13-027"),
        character("eight", "OP17-040"),
      ])
      .withHand("p2", [
        instance("k1", "OP18-115"),
        instance("k2", "OP18-115"),
        instance("tiger", "OP06-058"),
      ]);
  const save = (game: Game) =>
    take(
      game,
      offers(game).find((o) => o.startsWith("replace"))!,
    );

  it("lets the Leader pay 2000 for a base power 7000 Character, as often as needed", () => {
    const game = hunted().build();
    use(game, "OP18-115");
    take(game, "seven");
    expect(game.player).toBe("p1");
    save(game);
    expect(power(game.state, "p1", "p1-leader")).toBe(3000);
    use(game, "OP18-115");
    take(game, "seven");
    save(game);
    expect(board(game, "p1")).toEqual(["koby", "seven", "eight"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(1000);
    game.pass();
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("covers itself", () => {
    const game = hunted().build();
    use(game, "OP18-115");
    take(game, "koby");
    save(game);
    expect(board(game, "p1")).toEqual(["koby", "seven", "eight"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(3000);
  });

  it("does not cover a base power of 8000", () => {
    const game = hunted().build();
    use(game, "OP06-058");
    choose(game, "eight", "done");
    expect(board(game, "p1")).toEqual(["koby", "seven"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("reads the base power when the current one is higher", () => {
    const game = hunted()
      .withBoard("p1", [
        character("koby", "OP15-009"),
        // Base power 6000, raised to 8000 by the two others.
        character("karoo", "OP18-003"),
        character("vivi", "OP18-011"),
        character("vivi2", "OP18-011"),
      ])
      .build();
    expect(power(game.state, "p1", "karoo")).toBe(8000);
    use(game, "OP18-115");
    take(game, "karoo");
    save(game);
    expect(board(game, "p1")).toContain("karoo");
  });

  it("keeps two Characters at once for a single payment", () => {
    const game = hunted().build();
    use(game, "OP06-058");
    choose(game, "koby", "seven");
    expect(game.player).toBe("p1");
    anyOrder(game);
    save(game);
    expect(offers(game)).toEqual([]);
    expect(board(game, "p1")).toEqual(["koby", "seven", "eight"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(3000);
  });

  it("keeps only the Character it covers when two would leave at once", () => {
    const game = hunted().build();
    use(game, "OP06-058");
    choose(game, "eight", "seven");
    anyOrder(game);
    save(game);
    anyOrder(game);
    expect(board(game, "p1")).toEqual(["koby", "seven"]);
    expect(deckBottom(game, "p1", 1)).toEqual(["eight"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(3000);
  });

  it.each(["OP17-056", "OP09-009"])(
    "covers a return to hand and a plain trash as well (%s)",
    (removal) => {
      const game = hunted()
        .withBoard("p1", [
          character("koby", "OP15-009"),
          character("weak", "FIX-001"),
        ])
        .withHand("p2", [instance("r", removal)])
        .build();
      if (canPlay(game, "r")) play(game, removal);
      else use(game, removal);
      if (offers(game).includes("apply")) take(game, "apply");
      pick(game, "opponent", "weak");
      save(game);
      expect(board(game, "p1")).toEqual(["koby", "weak"]);
      expect(power(game.state, "p1", "p1-leader")).toBe(3000);
    },
  );

  it("may be declined", () => {
    const game = hunted().build();
    use(game, "OP18-115");
    take(game, "seven");
    take(
      game,
      offers(game).find((o) => !o.startsWith("replace"))!,
    );
    expect(board(game, "p1")).toEqual(["koby", "eight"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("does not answer a K.O. in battle", () => {
    const game = hunted()
      .withBoard("p1", [
        character("koby", "OP15-009"),
        character("weak", "FIX-001", { rested: true }),
      ])
      .build();
    attack(game, "p2-leader", "weak");
    finishBattle(game);
    expect(board(game, "p1")).toEqual(["koby"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("also works on its own controller's turn", () => {
    const game = duel()
      .withBoard("p1", [
        character("koby", "OP15-009"),
        character("weak", "FIX-001"),
      ])
      .withLife("p2", [instance("l1", "OP06-058"), fix("l2")])
      .build();
    attack(game, "p1-leader", "p2-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    pick(game, "opponent", "weak");
    expect(game.player).toBe("p1");
    save(game);
    expect(board(game, "p1")).toEqual(["koby", "weak"]);
    expect(power(game.state, "p1", "p1-leader")).toBe(3000);
  });

  it("does not answer its own controller's effect", () => {
    const game = duel()
      .withBoard("p1", [
        character("koby", "OP15-009"),
        character("weak", "FIX-001"),
      ])
      .withHand("p1", [instance("e", "OP06-058")])
      .build();
    use(game, "OP06-058");
    choose(game, "weak", "done");
    expect(offers(game)).toEqual([]);
    expect(board(game, "p1")).toEqual(["koby"]);
  });
});

describe("OP17-005 Edward.Newgate", () => {
  const ready = (strongest: string) =>
    duel()
      .withLeader("p1", "OP09-042")
      .withHand("p1", [instance("n", "OP17-005")])
      .withBoard("p2", [character("x", strongest)]);

  it("costs four less against a Character with 10000 power", () => {
    const game = ready("OP14-104").withDon("p1", restDon(4)).build();
    play(game, "OP17-005");
    expect(game.state.players.p1.activeDon).toHaveLength(0);
    const short = ready("OP14-104").withDon("p1", restDon(5)).build();
    expect(canPlay(short, "n")).toBe(false);
  });

  it("costs ten against 9000 power, or with an own Character at 10000", () => {
    const game = ready("EB04-007")
      .withBoard("p1", [character("mine", "OP14-104")])
      .withDon("p1", restDon(1))
      .build();
    expect(canPlay(game, "n")).toBe(false);
  });

  it("sets the Leader's base power to 8000 through the opponent's next turn", () => {
    const game = ready("OP14-104").withGivenDon("p1", "p1-leader", 1).build();
    play(game, "OP17-005");
    expect(power(game.state, "p1", "p1-leader")).toBe(9000);
    game.pass();
    expect(power(game.state, "p1", "p1-leader")).toBe(8000);
    game.pass();
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("does nothing for a Leader with two colors", () => {
    const game = ready("FIX-001").withLeader("p1", "OP13-001").build();
    play(game, "OP17-005");
    expect(power(game.state, "p1", "p1-leader")).toBe(5000);
  });

  it("prevails over an effect setting the base power to 7000", () => {
    const game = ready("OP14-104")
      .withLeader("p1", "ST21-001")
      .withBoard("p1", [character("zoro", "OP18-027")])
      .withGivenDon("p1", "p1-leader", 3)
      .build();
    play(game, "OP17-005");
    game.pass();
    expect(game.player).toBe("p2");
    expect(power(game.state, "p1", "p1-leader")).toBe(8000);
  });
});

describe("OP17-016 Rakuyo", () => {
  const entering = () => {
    const game = duel()
      .withHand("p1", [
        instance("carina", "OP07-005"),
        instance("r", "OP17-016"),
      ])
      .withBoard("p1", [character("mine", "FIX-001")])
      .withBoard("p2", [
        character("weak", "FIX-001"),
        character("raised", "ST25-002"),
        character("four", "FIX-002"),
        character("other", "OP17-050"),
      ])
      .build();
    // FIX-002 is down to 2000 power, but its base power is still 4000.
    play(game, "OP07-005");
    take(game, "four");
    play(game, "OP17-016");
    return game;
  };

  it("K.O.'s up to two opposing Characters with 2000 base power", () => {
    const game = entering();
    expect(targets(game)).toEqual(["other", "raised", "weak"]);
    choose(game, "raised", "weak");
    expect(offers(game)).toEqual([]);
    expect(trash(game, "p2").sort()).toEqual(["raised", "weak"]);
    expect(board(game, "p2")).toEqual(["four", "other"]);
  });

  it("may stop at one, or at none", () => {
    const one = entering();
    choose(one, "weak", "done");
    expect(trash(one, "p2")).toEqual(["weak"]);
    const none = entering();
    take(none, "done");
    expect(trash(none, "p2")).toEqual([]);
  });
});

describe("OP18-011 Nefeltari Vivi", () => {
  const field = (active: PlayerId) =>
    duel(active)
      .withBoard("p1", [
        character("vivi", "OP18-011"),
        character("both", "OP18-004"),
        character("animal", "OP15-069"),
      ])
      .withBoard("p2", [character("theirs", "OP18-004")])
      .build();

  it.each(["p1", "p2"] as const)(
    "adds 1000 to own Characters with both types on the turn of %s",
    (active) => {
      const game = field(active);
      expect(power(game.state, "p1", "both")).toBe(5000);
      expect(power(game.state, "p1", "animal")).toBe(2000);
      expect(power(game.state, "p2", "theirs")).toBe(4000);
    },
  );

  it("blocks with 6000 power on the opponent's turn", () => {
    const game = field("p2");
    expect(power(game.state, "p1", "vivi")).toBe(6000);
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "vivi")).toBe(true);
  });

  it("has no power on its own turn", () => {
    expect(power(field("p1").state, "p1", "vivi")).toBe(0);
  });

  it("adds up with a second copy", () => {
    const game = duel()
      .withBoard("p1", [
        character("v1", "OP18-011"),
        character("v2", "OP18-011"),
        character("both", "OP18-004"),
      ])
      .build();
    expect(power(game.state, "p1", "both")).toBe(6000);
  });
});

describe("PRB02-003 Lucky.Roux", () => {
  const entering = (...numbers: string[]) => {
    const game = duel()
      .withHand("p1", [instance("r", "PRB02-003"), ...cards(...numbers)])
      .build();
    play(game, "PRB02-003");
    return game;
  };

  it("trades a Character card with 6000 power for two cards", () => {
    const game = entering("OP12-023", "OP12-112", "OP14-019");
    take(game, "apply");
    if (offers(game).includes("h1")) {
      expect(targets(game)).toEqual(["h1"]);
      take(game, "h1");
    }
    expect(trash(game, "p1")).toEqual(["h1"]);
    expect(hand(game, "p1")).toEqual(["h2", "h3", "p1-deck-1", "p1-deck-2"]);
  });

  it("cannot be paid with weaker cards", () => {
    const game = entering("OP12-112", "OP14-019");
    if (offers(game).includes("apply")) take(game, "apply");
    expect(offers(game)).toEqual([]);
    expect(hand(game, "p1")).toEqual(["h1", "h2"]);
  });

  it("may be declined", () => {
    const game = entering("OP12-023");
    take(game, "skip");
    expect(hand(game, "p1")).toEqual(["h1"]);
  });

  it("blocks", () => {
    const game = duel("p2")
      .withBoard("p1", [character("r", "PRB02-003")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    expect(canBlock(game, "r")).toBe(true);
  });
});

describe("ST21-017 Gum-Gum Mole Pistol", () => {
  const ready = (mine: string, don = 0) =>
    duel()
      .withHand("p1", [instance("e", "ST21-017")])
      .withBoard("p1", [character("m", mine)])
      .withGivenDon("p1", "m", don)
      .withBoard("p2", [
        character("seven", "OP12-049"),
        character("two", "FIX-001"),
        character("three", "OP18-051"),
      ])
      .build();
  const none = (game: Game) =>
    take(
      game,
      offers(game).find((o) => o === "done" || o === "skip")!,
    );

  it("takes 5000 from one Character and may K.O. another with 2000 power", () => {
    const game = ready("OP12-023");
    use(game, "ST21-017");
    expect(targets(game)).toEqual(["seven", "three", "two"]);
    take(game, "seven");
    expect(power(game.state, "p2", "seven")).toBe(2000);
    expect(targets(game)).toEqual(["seven", "two"]);
    take(game, "two");
    expect(trash(game, "p2")).toEqual(["two"]);
    game.pass();
    expect(power(game.state, "p2", "seven")).toBe(7000);
  });

  it("may K.O. without weakening anyone", () => {
    const game = ready("OP12-023");
    use(game, "ST21-017");
    none(game);
    expect(targets(game)).toEqual(["two"]);
    take(game, "two");
    expect(trash(game, "p2")).toEqual(["two"]);
  });

  it("K.O.'s nobody with 5000 power on its side, whatever the Leader has", () => {
    const game = duel()
      .withHand("p1", [instance("e", "ST21-017")])
      .withBoard("p1", [character("m", "OP12-112")])
      .withGivenDon("p1", "p1-leader", 3)
      .withBoard("p2", [character("seven", "OP12-049")])
      .build();
    use(game, "ST21-017");
    take(game, "seven");
    expect(offers(game)).toEqual([]);
    expect(board(game, "p2")).toEqual(["seven"]);
    expect(power(game.state, "p2", "seven")).toBe(2000);
  });

  it("goes by the current power of the own Character", () => {
    const game = ready("OP12-112", 1);
    use(game, "ST21-017");
    take(game, "seven");
    expect(targets(game)).toEqual(["seven", "two"]);
  });

  it("does the same as a trigger, for free", () => {
    const game = duel("p2")
      .withLife("p1", [instance("l1", "ST21-017"), fix("l2")])
      .withBoard("p1", [character("m", "OP12-023")])
      .withBoard("p2", [character("a", "OP12-049")])
      .build();
    attack(game, "p2-leader", "p1-leader");
    game.pass();
    game.pass();
    game.play({ type: "resolve-trigger", optionId: "activate" });
    choose(game, "a", "a");
    expect(trash(game, "p2")).toEqual(["a"]);
    expect(trash(game, "p1")).toEqual(["l1"]);
    expect(game.state.players.p1.activeDon).toHaveLength(10);
  });
});
