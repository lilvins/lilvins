// Referee tests, batch E3: forty cards of the wider pool. Expectations come from the official texts, Q&A and Comprehensive Rules only.
import { describe, expect, it } from "vitest";
import { cardRegistry } from "@one-piece-sim/cards";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, type Game } from "../support/index.js";
import { attack, offers, power, take } from "./table.js";
import {
  accept,
  activate,
  active,
  bare,
  block,
  board,
  canActivate,
  canAttack,
  canBlock,
  canCounter,
  canDecline,
  canPlay,
  canTrigger,
  cards,
  choose,
  counterEvent,
  deck,
  decline,
  defense,
  dons,
  finish,
  hand,
  hitAndTrigger,
  isRested,
  life,
  lifeOf,
  noDefense,
  order,
  play,
  rested,
  strike,
  targets,
  toCounter,
  trash,
  triggerOn,
  triggerTargets,
  untilTurn,
} from "./C-help.js";

const REST = { rested: true };
const NEW = { playedTurn: 11 };
/** Characters without effect, by cost and power. */
const V = {
  c1p2: "FIX-001",
  c2p4: "FIX-002",
  c3p5: "EB02-029",
  c4p6: "ST12-005",
  c5p6: "EB03-030",
  c5p7: "EB01-032",
  c6p7: "OP11-093",
  c6p8: "EB01-041",
  c7p8: "EB05-026",
  c7p9: "EB02-043",
  c8p10: "OP05-044",
  c10p12: "P-041",
} as const;
const c = (id: string, number: string, more: Partial<BoardCard> = {}) =>
  character(id, number, more);
const changed = (amount: number, until = 11) => ({
  powerModifiers: [{ amount, expiresAtTurn: until }],
});
const pow = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const given = (g: Game, id: string, p: PlayerId = "p1") =>
  id === `${p}-leader`
    ? g.state.players[p].leaderAttachedDon.length
    : g.state.players[p].board.find((x) => x.instanceId === id)!.attachedDon!
        .length;
const donDeck = (g: Game, p: PlayerId = "p1") =>
  g.state.players[p].donDeck.length;
/** Pays "return DON!!" prompts from the pool asked for, as many as wanted. */
const giveBack = (g: Game, n: number, pool = "rested") => {
  for (let i = 0; i < n; i += 1) {
    const asked = offers(g).filter((o) => o.includes("return-don"));
    if (asked.length === 0) return;
    take(g, asked.find((o) => o.endsWith(pool)) ?? asked[0]!);
  }
};
/** Starts a play or an attack whose effect returns `n` DON!!. */
const agree = (g: Game, n: number, pool = "rested") => {
  accept(g);
  giveBack(g, n, pool);
};

describe("printed numbers", () => {
  it.each([
    ["OP05-051", 7, 8000, 0, "Blue"],
    ["OP14-068", 5, 5000, 2000, "Purple"],
    ["OP10-108", 1, 1000, 1000, "Yellow"],
    ["OP10-110", 3, 4000, 1000, "Yellow"],
    ["EB01-003", 4, 5000, 0, "Red"],
    ["EB03-006", 5, 7000, 0, "Red"],
    ["EB01-023", 4, 6000, 0, "Blue"],
    ["OP07-065", 1, 0, 2000, "Purple"],
    ["OP07-051", 6, 8000, 0, "Blue"],
    ["ST37-007", 7, 9000, 0, "Red"],
    ["OP11-029", 3, 4000, 1000, "Green"],
    ["OP16-114", 1, 2000, 1000, "Yellow"],
    ["OP08-023", 5, 6000, 1000, "Green"],
    ["OP07-006", 1, 1000, 1000, "Red"],
    ["OP08-005", 3, 3000, 1000, "Red"],
    ["OP09-073", 6, 7000, 1000, "Purple"],
    ["ST17-002", 4, 5000, 1000, "Blue"],
    ["OP11-035", 6, 7000, 1000, "Green"],
    ["ST13-012", 1, 0, 2000, "Yellow"],
    ["OP08-061", 5, 6000, 1000, "Purple"],
    ["ST13-004", 6, 7000, 1000, "Yellow"],
    ["EB04-005", 3, 5000, 2000, "Red"],
    ["EB05-014", 1, 0, 0, "Green"],
    ["EB02-053", 3, 4000, 1000, "Yellow"],
    ["OP16-055", 2, 1000, 0, "Blue"],
    ["OP06-007", 10, 12000, 0, "Red"],
    ["OP18-009", 4, 5000, 0, "Red"],
    ["OP16-088", 2, 2000, 1000, "Black"],
    ["OP14-105", 6, 5000, 2000, "Yellow"],
    ["OP16-104", 4, 3000, 2000, "Yellow"],
  ] as const)("%s", (number, cost, base, counter, color) => {
    const card = cardRegistry.get(number)!;
    expect(card.cost).toBe(cost);
    expect(card.power ?? 0).toBe(base);
    expect(card.counter ?? 0).toBe(counter);
    expect(card.colors).toEqual([color]);
  });
  it.each([
    ["EB03-020", 1, "Green"],
    ["OP13-019", 1, "Red"],
    ["OP11-039", 1, "Green"],
    ["OP09-117", 3, "Yellow"],
    ["EB05-030", 2, "Blue"],
    ["OP13-059", 4, "Blue"],
    ["ST22-015", 8, "Blue"],
    ["EB04-010", 7, "Red"],
    ["OP12-080", 1, "Purple"],
  ] as const)("%s", (number, cost, color) => {
    expect(cardRegistry.get(number)).toMatchObject({ cost, colors: [color] });
  });
});

describe("OP05-051 Borsalino", () => {
  const start = () => {
    const g = bare()
      .withHand("p1", cards("x:OP05-051"))
      .withBoard("p1", [c("mine", V.c2p4)])
      .withBoard("p2", [c("four", V.c4p6), c("five", V.c5p6)])
      .build();
    play(g, "x");
    return g;
  };
  it("sends a Character of cost 4 or less of either player to the bottom", () => {
    const g = start();
    expect(targets(g)).toEqual(["four", "mine"]);
    take(g, "four");
    finish(g);
    expect(board(g, "p2")).toEqual(["five"]);
    expect(trash(g, "p2")).toEqual([]);
    expect(deck(g, "p2")).toHaveLength(21);
    expect(g.state.players.p2.deck.at(-1)!.cardNumber).toBe(V.c4p6);
  });
  it("one's own goes to one's own deck", () => {
    const g = start();
    take(g, "mine");
    expect(g.state.players.p1.deck.at(-1)!.cardNumber).toBe(V.c2p4);
    expect(board(g, "p1")).toEqual(["x"]);
  });
  it("may choose none", () => {
    const g = start();
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["four", "five"]);
  });
});

describe("OP14-068 Trebol", () => {
  const DOFFY = "OP14-060";
  const foesTurn = (leader = DOFFY) =>
    bare("p2")
      .withLeader("p1", leader)
      .withLeader("p2", "ST30-001")
      .withBoard("p1", [c("t", "OP14-068")])
      .withHand("p2", cards("m1:OP16-074"))
      .build();
  /** p2's Magellan makes p1 return one DON!!. */
  const magellan = (g: Game, id: string) => {
    play(g, id);
    if (g.player === "p1") giveBack(g, 1, "active");
  };
  const addOne = (g: Game) => {
    const yes = targets(g)[0] ?? offers(g).find((o) => o === "apply");
    if (yes) take(g, yes);
  };
  it("replaces, rested, a DON!! that an opponent's effect sent back", () => {
    const g = foesTurn();
    magellan(g, "m1");
    accept(g);
    addOne(g);
    expect(active(g, "p1")).toBe(9);
    expect(rested(g, "p1")).toBe(1);
    expect(donDeck(g)).toBe(0);
  });
  it("only once per turn", () => {
    const g = foesTurn();
    magellan(g, "m1");
    accept(g);
    addOne(g);
    finish(g);
    expect(donDeck(g)).toBe(0);
    attack(g, "p2-leader", "p1-leader");
    agree(g, 1, "active");
    choose(g, "t");
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1") + rested(g, "p1")).toBe(9);
    expect(donDeck(g)).toBe(1);
  });
  it("also when the player's own effect returned it", () => {
    const g = foesTurn();
    attack(g, "p2-leader", "p1-leader");
    agree(g, 1, "active");
    choose(g, "t");
    accept(g);
    addOne(g);
    expect(active(g, "p1")).toBe(9);
    expect(rested(g, "p1")).toBe(1);
  });
  it("may add none", () => {
    const g = foesTurn();
    magellan(g, "m1");
    expect(canDecline(g)).toBe(true);
    decline(g);
    finish(g);
    expect(active(g, "p1") + rested(g, "p1")).toBe(9);
  });
  it("needs a Donquixote Pirates Leader", () => {
    const g = foesTurn("FIX-LEADER-R");
    magellan(g, "m1");
    accept(g);
    addOne(g);
    expect(active(g, "p1") + rested(g, "p1")).toBe(9);
  });
  it("does nothing during one's own turn", () => {
    const g = bare()
      .withLeader("p1", DOFFY)
      .withBoard("p1", [c("t", "OP14-068")])
      .withHand("p1", cards("m:OP13-069"))
      .build();
    play(g, "m");
    agree(g, 1);
    expect(donDeck(g)).toBe(1);
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1") + rested(g, "p1")).toBe(9);
  });
  it("does not react to the opponent's own DON!!", () => {
    const g = bare("p2")
      .withLeader("p1", DOFFY)
      .withBoard("p1", [c("t", "OP14-068")])
      .withHand("p2", cards("s:OP13-069"))
      .build();
    play(g, "s");
    agree(g, 1);
    finish(g);
    expect(donDeck(g, "p2")).toBe(1);
    expect(active(g, "p1")).toBe(10);
  });
});

describe("OP10-108 Scratchmen Apoo", () => {
  const blocks = (
    mine: string[],
    theirs: string[] = [],
    leader = "FIX-LEADER-R",
  ) => {
    const g = bare("p2")
      .withLeader("p1", leader)
      .withBoard("p1", [
        c("apoo", "OP10-108"),
        ...mine.map((n, i) => c(`m${i}`, n)),
      ])
      .withBoard(
        "p2",
        theirs.map((n, i) => c(`t${i}`, n)),
      )
      .build();
    attack(g, "p2-leader", "p1-leader");
    finish(g);
    return canBlock(g, "apoo");
  };
  it("blocks beside a yellow Supernovas Character", () => {
    expect(blocks(["OP10-101"])).toBe(true);
  });
  it("not alone, nor beside another Apoo", () => {
    expect(blocks([])).toBe(false);
    expect(blocks(["ST36-003"])).toBe(false);
    expect(blocks(["OP10-108"])).toBe(false);
  });
  it("not beside another colour, another type, or an opponent's card", () => {
    expect(blocks(["OP14-007"])).toBe(false);
    expect(blocks(["OP08-099"])).toBe(false);
    expect(blocks([], ["OP10-101"])).toBe(false);
  });
  it("a yellow Supernovas Leader is no Character", () => {
    expect(blocks([], [], "OP10-099")).toBe(false);
  });
});

describe("OP10-110 Heat & Wire", () => {
  const start = (lives: number) => {
    const g = bare()
      .withHand("p1", cards("x:OP10-110"))
      .withLife("p2", lifeOf("p2", lives))
      .withBoard("p2", [
        c("one", V.c1p2),
        c("two", V.c2p4),
        c("three", V.c3p5),
        c("four", V.c4p6),
      ])
      .build();
    play(g, "x");
    return g;
  };
  it("rests a Character costing up to the opponent's Life", () => {
    const g = start(3);
    expect(targets(g)).toEqual(["one", "three", "two"]);
    expect(canDecline(g)).toBe(true);
    take(g, "three");
    expect(isRested(g, "p2", "three")).toBe(true);
    expect(offers(g)).toEqual([]);
  });
  it("with one Life only cost 1, with none nobody", () => {
    expect(targets(start(1))).toEqual(["one"]);
    expect(targets(start(0))).toEqual([]);
  });
  const hit = (lives: number) =>
    bare("p2")
      .withLife("p1", lifeOf("p1", lives, "x:OP10-110"))
      .withBoard("p2", [c("two", V.c2p4)])
      .build();
  it("[Trigger]: played when two Life cards are left, and its effect works", () => {
    const g = hit(3);
    hitAndTrigger(g);
    choose(g, "two");
    expect(board(g, "p1")).toEqual(["x"]);
    expect(isRested(g, "p2", "two")).toBe(true);
    expect(active(g, "p1")).toBe(10);
  });
  it("[Trigger]: not with three left", () => {
    const g = hit(4);
    hitAndTrigger(g);
    finish(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("EB01-003 Kid & Killer", () => {
  const start = (lives: number) =>
    bare()
      .withBoard("p1", [c("k", "EB01-003")])
      .withBoard("p2", [c("foe", V.c1p2, REST)])
      .withLife("p2", lifeOf("p2", lives))
      .build();
  it("attacks at once", () => {
    const g = bare().withHand("p1", cards("k:EB01-003")).build();
    play(g, "k");
    expect(canAttack(g, "k", "p2-leader")).toBe(true);
  });
  it("against two Life cards has 7000 until the end of the turn", () => {
    const g = start(2);
    attack(g, "k", "foe");
    expect(pow(g, "k")).toBe(7000);
    noDefense(g);
    expect(pow(g, "k")).toBe(7000);
    g.state.players.p2.life.push(...cards("more:FIX-001"));
    expect(pow(g, "k")).toBe(7000);
    g.pass();
    expect(pow(g, "k")).toBe(5000);
  });
  it("nothing against three, or without attacking", () => {
    const g = start(3);
    attack(g, "k", "p2-leader");
    expect(pow(g, "k")).toBe(5000);
    expect(pow(start(2), "k")).toBe(5000);
  });
});

describe("EB03-020 There You Are, Sore Loser!", () => {
  const FILM = ["EB03-002", "OP13-036"];
  const start = (film: number) => {
    const g = bare("p2")
      .withBoard("p1", [
        c("v", V.c1p2, REST),
        ...FILM.slice(0, film).map((n, i) => c(`f${i}`, n)),
      ])
      .withHand("p1", cards("e:EB03-020"))
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 2000 with one FILM Character, 4000 to the same card with two", () => {
    for (const [film, total] of [
      [0, 7000],
      [1, 7000],
      [2, 9000],
    ] as const) {
      const g = start(film);
      take(g, "p1-leader");
      finish(g);
      expect(defense(g)).toBe(total);
      expect(active(g, "p1")).toBe(9);
    }
  });
  it("can go to a card outside the battle, and only one", () => {
    const g = start(2);
    expect(targets(g)).toEqual(["f0", "f1", "p1-leader", "v"]);
    take(g, "v");
    finish(g);
    expect(pow(g, "v")).toBe(6000);
    expect(defense(g)).toBe(5000);
    noDefense(g);
    expect(pow(g, "v")).toBe(2000);
  });
  it("may choose none", () => {
    const g = start(2);
    decline(g);
    finish(g);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger]: stands up one Character, or none", () => {
    const hit = () =>
      bare("p2")
        .withBoard("p1", [c("a", V.c10p12, REST), c("b", V.c1p2, REST)])
        .withLife("p1", lifeOf("p1", 3, "e:EB03-020"))
        .build();
    const g = hit();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g).filter((o) => o !== "e")).toEqual(["a", "b"]);
    triggerOn(g, "a");
    finish(g);
    expect(isRested(g, "p1", "a")).toBe(false);
    expect(isRested(g, "p1", "b")).toBe(true);
  });
});

describe("OP13-019 But Ace Here Said You Deserved It!!", () => {
  const start = (don = 10) => {
    const g = dons(
      bare()
        .withHand("p1", cards("e:OP13-019"))
        .withBoard("p2", [c("p6", V.c4p6), c("p5", V.c3p5), c("p2", V.c1p2)]),
      "p1",
      { active: don, rested: 10 - don },
    ).build();
    return g;
  };
  it("rests four more DON!!, weakens one and K.O.s one of 3000 or less", () => {
    const g = start();
    play(g, "e");
    accept(g);
    expect(active(g, "p1")).toBe(5);
    expect(targets(g)).toEqual(["p2", "p5", "p6"]);
    take(g, "p6");
    expect(pow(g, "p6", "p2")).toBe(3000);
    expect(targets(g)).toEqual(["p2", "p6"]);
    take(g, "p6");
    expect(trash(g, "p2")).toEqual(["p6"]);
  });
  it("the two choices are separate and can be none", () => {
    const g = start();
    play(g, "e");
    accept(g);
    decline(g);
    expect(targets(g)).toEqual(["p2"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["p6", "p5", "p2"]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("the loss lasts until the end of the turn", () => {
    const g = start();
    play(g, "e");
    accept(g);
    take(g, "p5");
    decline(g);
    expect(pow(g, "p5", "p2")).toBe(2000);
    g.pass();
    expect(pow(g, "p5", "p2")).toBe(5000);
  });
  it("refused, or with only three DON!! left, nothing happens", () => {
    const no = start();
    play(no, "e");
    take(no, "skip");
    expect(offers(no)).toEqual([]);
    expect(active(no, "p1")).toBe(9);
    expect(board(no, "p2")).toHaveLength(3);
    const poor = start(4);
    if (canPlay(poor, "e")) {
      play(poor, "e");
      expect(offers(poor)).toEqual([]);
      expect(active(poor, "p1")).toBe(3);
    }
    expect(board(poor, "p2")).toHaveLength(3);
  });
  it("five active DON!! are enough", () => {
    const g = start(5);
    play(g, "e");
    accept(g);
    expect(active(g, "p1")).toBe(0);
    expect(targets(g)).toHaveLength(3);
  });
  it("[Counter]: the Leader alone, 3000, for the battle", () => {
    const g = bare("p2")
      .withBoard("p1", [c("v", V.c1p2, REST)])
      .withHand("p1", cards("e:OP13-019"))
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    expect(targets(g)).not.toContain("v");
    choose(g, "p1-leader");
    expect(defense(g)).toBe(8000);
    expect(active(g, "p1")).toBe(9);
    noDefense(g);
    expect(pow(g, "p1-leader")).toBe(5000);
  });
});

describe("EB03-006 Nami", () => {
  const ALABASTA = "ST37-001";
  const inHand = () => bare().withHand("p1", cards("n:EB03-006"));
  it("weakens the active Leader for the turn to draw one", () => {
    const g = inHand().build();
    play(g, "n");
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "p1-leader");
    expect(pow(g, "p1-leader")).toBe(0);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    g.pass();
    expect(pow(g, "p1-leader")).toBe(5000);
  });
  it("may be refused", () => {
    const g = inHand().build();
    play(g, "n");
    decline(g);
    expect(pow(g, "p1-leader")).toBe(5000);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("Q&A: also from 0 power, but never with a rested Leader", () => {
    const g = inHand()
      .withState((s) => {
        s.players.p1.leaderPowerModifiers = [
          { amount: -6000, expiresAtTurn: 11 },
        ];
      })
      .build();
    play(g, "n");
    accept(g);
    choose(g, "p1-leader");
    expect(pow(g, "p1-leader")).toBe(-6000);
    expect(hand(g, "p1")).toHaveLength(1);
    const down = inHand().withRestedLeader("p1").build();
    play(down, "n");
    expect(offers(down)).toEqual([]);
    expect(hand(down, "p1")).toEqual([]);
    expect(pow(down, "p1-leader")).toBe(5000);
  });
  const onField = (leader: string) =>
    bare()
      .withLeader("p1", leader)
      .withBoard("p1", [c("n", "EB03-006", { ...NEW, ...REST })])
      .withBoard("p2", [c("a", V.c1p2), c("b", V.c10p12)])
      .build();
  it("with an Alabasta Leader takes 1000 from an opposing Character, once per turn", () => {
    const g = onField(ALABASTA);
    activate(g, "n");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect(pow(g, "b", "p2")).toBe(11000);
    expect(canActivate(g, "n")).toBe(false);
    g.pass();
    expect(pow(g, "b", "p2")).toBe(12000);
  });
  it("not with another Leader", () => {
    const g = onField("FIX-LEADER-R");
    if (canActivate(g, "n")) activate(g, "n");
    expect(targets(g)).toEqual([]);
  });
});

describe("EB01-023 Edward Weevil", () => {
  it("draws one when played", () => {
    const g = bare().withHand("p1", cards("w:EB01-023")).build();
    play(g, "w");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(deck(g, "p1")).toHaveLength(19);
  });
});

describe("OP11-039 Vagabond Drill", () => {
  const start = (mine: BoardCard[], leader = "FIX-LEADER-R") => {
    const g = bare("p2")
      .withLeader("p1", leader)
      .withBoard("p1", mine)
      .withBoard("p2", [c("three", V.c3p5), c("four", V.c4p6)])
      .withHand("p1", cards("e:OP11-039"))
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("strengthens a Fish-Man or Merfolk card by 3000, then rests cost 3", () => {
    const g = start(
      [c("fish", "OP07-027"), c("mer", "OP15-030"), c("man", V.c1p2)],
      "OP14-040",
    );
    expect(targets(g)).toEqual(["fish", "mer", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(defense(g)).toBe(8000);
    expect(targets(g)).toEqual(["three"]);
    take(g, "three");
    expect(isRested(g, "p2", "three")).toBe(true);
    noDefense(g);
    expect(pow(g, "p1-leader")).toBe(5000);
  });
  it("still rests when nobody can be strengthened, or none is chosen", () => {
    const g = start([c("man", V.c1p2)]);
    if (!targets(g).includes("three")) decline(g);
    expect(targets(g)).toEqual(["three"]);
    decline(g);
    expect(isRested(g, "p2", "three")).toBe(false);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger]: rests cost 4 or less", () => {
    const g = bare("p2")
      .withBoard("p2", [c("four", V.c4p6), c("five", V.c5p6)])
      .withLife("p1", lifeOf("p1", 3, "e:OP11-039"))
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["four"]);
    triggerOn(g, "four");
    expect(isRested(g, "p2", "four")).toBe(true);
  });
});

describe("OP07-065 Gina", () => {
  const start = (mine: number, theirs: number, leader = "OP07-059") => {
    let setup = bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("x:OP07-065"));
    setup = dons(setup, "p1", { active: mine - 2, rested: 1, leader: 1 });
    setup = dons(setup, "p2", { active: theirs });
    const g = setup.build();
    play(g, "x");
    return g;
  };
  const total = (g: Game) =>
    active(g, "p1") + rested(g, "p1") + given(g, "p1-leader");
  it("adds an active DON!! with as many as the opponent, or fewer", () => {
    for (const [mine, theirs] of [
      [5, 5],
      [4, 6],
    ] as const) {
      const g = start(mine, theirs);
      expect(canDecline(g)).toBe(true);
      take(
        g,
        offers(g).find((o) => !["skip", "done"].includes(o))!,
      );
      expect(total(g)).toBe(mine + 1);
      expect(active(g, "p1")).toBe(mine - 2);
    }
  });
  it("may add none", () => {
    const g = start(5, 5);
    decline(g);
    expect(total(g)).toBe(5);
  });
  it("not with one more than the opponent, nor with another Leader", () => {
    const more = start(6, 5);
    expect(offers(more)).toEqual([]);
    expect(total(more)).toBe(6);
    const other = start(5, 5, "FIX-LEADER-R");
    expect(offers(other)).toEqual([]);
    expect(total(other)).toBe(5);
  });
});

describe("OP07-051 Boa Hancock", () => {
  const start = () => {
    const g = bare()
      .withHand("p1", cards("h:OP07-051"))
      .withBoard("p1", [c("own1", V.c1p2), c("own2", V.c2p4)])
      .withBoard("p2", [
        c("luffy", "P-022"),
        c("big", V.c8p10),
        c("one", V.c1p2),
      ])
      .build();
    play(g, "h");
    return g;
  };
  it("stops an opposing Character other than Luffy through the next turn", () => {
    const g = start();
    expect(targets(g)).toEqual(["big", "one"]);
    take(g, "big");
    decline(g);
    g.pass();
    expect(g.state.turn).toBe(12);
    expect(canAttack(g, "big")).toBe(false);
    expect(canAttack(g, "one")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "big")).toBe(true);
  });
  it("then sends a Character of cost 1 of either side to the bottom", () => {
    const g = start();
    decline(g);
    expect(targets(g)).toEqual(["one", "own1"]);
    take(g, "one");
    expect(board(g, "p2")).toEqual(["luffy", "big"]);
    expect(g.state.players.p2.deck.at(-1)!.cardNumber).toBe(V.c1p2);
    expect(offers(g)).toEqual([]);
  });
  it("the same Character can be chosen twice", () => {
    const g = start();
    take(g, "one");
    expect(targets(g)).toContain("one");
  });
});

describe("OP16-060 Sengoku", () => {
  const KUZAN = "OP16-063";
  const start = (don: Parameters<typeof dons>[2], ...mine: string[]) =>
    dons(
      bare()
        .withLeader("p1", "OP16-060")
        .withHand("p1", cards(...mine)),
      "p1",
      don,
    ).build();
  const pay = (g: Game) => {
    activate(g, "p1-leader");
    agree(g, 8, "active");
  };
  /** Says yes to whatever the Admirals ask when they are played. */
  const yesToAll = (g: Game) => {
    for (let i = 0; i < 20 && offers(g).length > 0; i += 1) {
      const yes = offers(g).filter((o) => !["skip", "done"].includes(o));
      if (yes.length > 0) take(g, yes[0]!);
      else decline(g);
    }
  };
  const three = [
    `k1:${KUZAN}`,
    `k2:${KUZAN}`,
    "b:OP16-073",
    "a:OP17-059",
    "vice:OP18-106",
    "ev:OP16-076",
    "navy:OP05-051",
  ];
  it("returns 8 active DON!! and plays three Admirals of different names", () => {
    const g = start({ active: 9, rested: 1 }, ...three);
    pay(g);
    expect(donDeck(g)).toBe(8);
    expect(active(g, "p1")).toBe(1);
    expect(targets(g)).toEqual(["a", "b", "k1", "k2"]);
    take(g, "k1");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    take(g, "a");
    expect(board(g, "p1").sort()).toEqual(["a", "b", "k1"]);
    yesToAll(g);
    expect(hand(g, "p1").sort()).toEqual([
      "ev",
      "k2",
      "navy",
      "p1-deck-1",
      "vice",
    ]);
  });
  it("Q&A: one alone is allowed, and so is none", () => {
    const g = start({ active: 10 }, ...three);
    pay(g);
    take(g, "k2");
    finish(g);
    expect(board(g, "p1")).toEqual(["k2"]);
    const none = start({ active: 10 }, ...three);
    pay(none);
    decline(none);
    expect(board(none, "p1")).toEqual([]);
    expect(donDeck(none)).toBe(8);
  });
  it("the [On Play] of the Admiral works", () => {
    const g = start({ active: 8 }, `k1:${KUZAN}`);
    pay(g);
    choose(g, "k1");
    yesToAll(g);
    expect(rested(g, "p1")).toBe(2);
  });
  it("rested or given DON!! cannot pay", () => {
    expect(
      canActivate(start({ active: 7, rested: 3 }, ...three), "p1-leader"),
    ).toBe(false);
    expect(
      canActivate(start({ active: 7, leader: 3 }, ...three), "p1-leader"),
    ).toBe(false);
    expect(canActivate(start({ active: 8 }, ...three), "p1-leader")).toBe(true);
  });
});

describe("ST37-007 Monkey.D.Luffy", () => {
  const start = (...mine: string[]) =>
    bare()
      .withHand("p1", cards(...mine))
      .withBoard("p1", [c("lu", "ST37-007")])
      .withBoard("p2", [
        c("block", "OP16-088"),
        c("ten", V.c8p10),
        c("twelve", V.c10p12),
        c("laf", "OP16-114", REST),
      ])
      .build();
  it("attacks at once", () => {
    const g = bare().withHand("p1", cards("lu:ST37-007")).build();
    play(g, "lu");
    expect(canAttack(g, "lu", "p2-leader")).toBe(true);
  });
  const use = (g: Game, card: string) => {
    activate(g, "lu");
    accept(g);
    choose(g, card);
  };
  it("trashes a card and takes [Blocker] away for the turn, once per turn", () => {
    const g = start("h1:FIX-001", "h2:FIX-001");
    use(g, "h1");
    expect(trash(g, "p1")).toEqual(["h1"]);
    expect(targets(g)).toEqual(["block", "laf", "ten"]);
    expect(canDecline(g)).toBe(true);
    take(g, "block");
    expect(canActivate(g, "lu")).toBe(false);
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "block")).toBe(false);
    noDefense(g);
    untilTurn(g, 13);
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "block")).toBe(true);
  });
  it("a negated [On K.O.] does not work", () => {
    const g = start("h1:FIX-001");
    use(g, "h1");
    take(g, "laf");
    strike(g, "lu", "laf");
    expect(trash(g, "p2")).toEqual(["laf"]);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["lu"]);
  });
  it("a boosted Character above 10000 cannot be chosen, a weakened one can", () => {
    const g = bare()
      .withHand("p1", cards("h:FIX-001"))
      .withBoard("p1", [c("lu", "ST37-007")])
      .withBoard("p2", [
        c("up", V.c8p10, changed(1000)),
        c("down", V.c10p12, changed(-2000)),
      ])
      .build();
    use(g, "h");
    expect(targets(g)).toEqual(["down"]);
  });
  it("needs a card in hand", () => {
    expect(canActivate(start(), "lu")).toBe(false);
  });
});

describe("OP11-029 Charlotte Praline", () => {
  it("rests an opposing Character of cost 1, or none", () => {
    const g = bare()
      .withHand("p1", cards("p:OP11-029"))
      .withBoard("p1", [c("mine", V.c1p2)])
      .withBoard("p2", [c("one", V.c1p2), c("two", V.c2p4)])
      .build();
    play(g, "p");
    expect(targets(g)).toEqual(["one"]);
    expect(canDecline(g)).toBe(true);
    take(g, "one");
    expect(isRested(g, "p2", "one")).toBe(true);
  });
  it("blocks", () => {
    const g = bare("p2")
      .withBoard("p1", [c("p", "OP11-029")])
      .build();
    attack(g, "p2-leader", "p1-leader");
    block(g, "p");
    noDefense(g);
    expect(trash(g, "p1")).toEqual(["p"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("OP16-114 Laffitte", () => {
  const foes = () => [c("four", V.c4p6), c("five", V.c5p7)];
  it("K.O.'d in battle, K.O.s an opposing Character of cost 4 or less", () => {
    const g = bare("p2")
      .withBoard("p1", [c("l", "OP16-114", REST), c("mine", V.c1p2)])
      .withBoard("p2", foes())
      .build();
    strike(g, "p2-leader", "l");
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["four"]);
    expect(canDecline(g)).toBe(true);
    take(g, "four");
    expect(trash(g, "p2")).toEqual(["four"]);
  });
  it("K.O.'d by an effect too, but not when merely trashed", () => {
    const by = (event: string) => {
      const g = bare("p2")
        .withBoard("p1", [c("l", "OP16-114"), c("v", V.c1p2)])
        .withBoard("p2", foes())
        .withHand("p2", cards(`e:${event}`))
        .build();
      play(g, "e");
      take(g, "l");
      expect(trash(g, "p1")).toEqual(["l"]);
      return g;
    };
    expect(targets(by("OP18-115"))).toEqual(["four"]);
    expect(targets(by("OP09-009"))).toEqual([]);
  });
  it("[Trigger]: the same effect", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "l:OP16-114"))
      .withBoard("p2", foes())
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["four"]);
    triggerOn(g, "four");
    finish(g);
    expect(trash(g, "p2")).toEqual(["four"]);
    expect(trash(g, "p1")).toEqual(["l"]);
  });
});

describe("OP08-023 Carrot", () => {
  const foes = () => [
    c("seven", V.c7p9, REST),
    c("eight", V.c8p10, REST),
    c("up", V.c1p2),
    c("low", V.c2p4, REST),
  ];
  const check = (g: Game) => {
    expect(targets(g)).toEqual(["low", "seven"]);
    expect(canDecline(g)).toBe(true);
    take(g, "seven");
    noDefense(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "seven")).toBe(true);
    expect(isRested(g, "p2", "low")).toBe(false);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "seven")).toBe(false);
  };
  it("played, keeps a rested Character of cost 7 down for one Refresh Phase", () => {
    const g = bare()
      .withHand("p1", cards("x:OP08-023"))
      .withBoard("p2", foes())
      .build();
    play(g, "x");
    check(g);
  });
  it("the same when attacking", () => {
    const g = bare()
      .withBoard("p1", [c("x", "OP08-023")])
      .withBoard("p2", foes())
      .build();
    attack(g, "x", "p2-leader");
    check(g);
  });
});

describe("OP09-117 Dereshi!", () => {
  const start = () => {
    const g = bare()
      .withHand("p1", cards("e:OP09-117"))
      .withDeckTop(
        "p1",
        cards(
          "ch:OP16-114",
          "ev:EB03-020",
          "same:OP09-117",
          "no:FIX-001",
          "ch2:OP10-110",
          "sixth:OP10-110",
        ),
      )
      .build();
    play(g, "e");
    return g;
  };
  it("takes up to two of the five top cards with a [Trigger]", () => {
    const g = start();
    expect(targets(g)).toEqual(["ch", "ch2", "ev"]);
    take(g, "ch");
    take(g, "ev");
    expect(hand(g, "p1").sort()).toEqual(["ch", "ev"]);
    order(g, 2, 0, 1);
    expect(deck(g, "p1")[0]).toBe("sixth");
    expect(deck(g, "p1").slice(-3).sort()).toEqual(["ch2", "no", "same"]);
    expect(deck(g, "p1")).toHaveLength(24);
  });
  it("the order at the bottom is free", () => {
    const seen = [
      [0, 1, 2],
      [2, 1, 0],
    ].map((wanted) => {
      const g = start();
      take(g, "ch");
      take(g, "ev");
      order(g, ...wanted);
      return deck(g, "p1").slice(-3);
    });
    expect(seen[0]).toEqual([...seen[1]!].reverse());
  });
  it("one, or none, is fine", () => {
    const one = start();
    take(one, "ch2");
    finish(one);
    expect(hand(one, "p1")).toEqual(["ch2"]);
    const none = start();
    finish(none);
    expect(hand(none, "p1")).toEqual([]);
    expect(deck(none, "p1")[0]).toBe("sixth");
  });
  it("[Trigger]: draws one", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "e:OP09-117"))
      .build();
    hitAndTrigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
});

describe("OP07-006 Sterry", () => {
  const start = (setup = bare()) => {
    const g = setup.withHand("p1", cards("s:OP07-006", "h:FIX-002")).build();
    play(g, "s");
    return g;
  };
  it("weakens the active Leader to draw one and trash one", () => {
    const g = start();
    accept(g);
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    expect(pow(g, "p1-leader")).toBe(0);
    expect(targets(g)).toEqual(["h", "p1-deck-1"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p1")).toEqual(["h"]);
    g.pass();
    expect(pow(g, "p1-leader")).toBe(5000);
  });
  it("may be refused", () => {
    const g = start();
    decline(g);
    expect(pow(g, "p1-leader")).toBe(5000);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  it("not with a rested Leader", () => {
    const g = start(bare().withRestedLeader("p1"));
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
});

describe("OP08-005 Chess", () => {
  const start = (mine: BoardCard[] = []) => {
    const g = bare()
      .withHand("p1", cards("ch:OP08-005", "ku:OP08-004", "other:OP08-005"))
      .withBoard("p1", mine)
      .withBoard("p2", [c("foe", V.c3p5), c("foe2", V.c4p6)])
      .build();
    play(g, "ch");
    return g;
  };
  it("weakens one by 2000, then plays Kuromarimo, whose effect works", () => {
    const g = start();
    expect(targets(g)).toEqual(["foe", "foe2"]);
    take(g, "foe");
    expect(pow(g, "foe", "p2")).toBe(3000);
    expect(targets(g)).toEqual(["ku"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ku");
    choose(g, "foe");
    expect(board(g, "p1")).toEqual(["ch", "ku"]);
    expect(trash(g, "p2")).toEqual(["foe"]);
    expect(active(g, "p1")).toBe(7);
  });
  it("the first part can be skipped, and lasts one turn", () => {
    const g = start();
    decline(g);
    expect(targets(g)).toEqual(["ku"]);
    const h = start();
    take(h, "foe");
    decline(h);
    h.pass();
    expect(pow(h, "foe", "p2")).toBe(5000);
  });
  it("with a Kuromarimo on the field plays no other", () => {
    const g = start([c("k0", "OP08-004")]);
    take(g, "foe");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["ku", "other"]);
  });
});

describe("OP09-073 Brook", () => {
  const start = (don: Parameters<typeof dons>[2] = { active: 5, rested: 5 }) =>
    dons(
      bare()
        .withBoard("p1", [c("b", "OP09-073")])
        .withBoard("p2", [c("x", V.c3p5), c("y", V.c4p6), c("z", V.c7p9)]),
      "p1",
      don,
    ).build();
  const returnSome = (g: Game, n: number) => {
    accept(g);
    take(g, `return:${n}`);
    giveBack(g, n);
  };
  it.each([1, 3])("returning %i DON!!, weakens up to two by 2000", (n) => {
    const g = start();
    attack(g, "b", "p2-leader");
    returnSome(g, n);
    expect(donDeck(g)).toBe(n);
    expect(targets(g)).toEqual(["x", "y", "z"]);
    take(g, "x");
    take(g, "z");
    expect(targets(g)).toEqual([]);
    expect(pow(g, "x", "p2")).toBe(3000);
    expect(pow(g, "y", "p2")).toBe(6000);
    expect(pow(g, "z", "p2")).toBe(7000);
    noDefense(g);
    g.pass();
    expect(pow(g, "x", "p2")).toBe(5000);
  });
  it("may be refused, or used on one Character only", () => {
    const no = start();
    attack(no, "b", "p2-leader");
    decline(no);
    expect(donDeck(no)).toBe(0);
    expect(offers(no)).toEqual([]);
    const one = start();
    attack(one, "b", "p2-leader");
    returnSome(one, 1);
    take(one, "y");
    decline(one);
    expect(pow(one, "y", "p2")).toBe(4000);
  });
  it("impossible without DON!!", () => {
    const g = start({});
    attack(g, "b", "p2-leader");
    expect(offers(g)).toEqual([]);
  });
});

describe("EB05-030 Take Care, Everybody", () => {
  const main = (leader: string) => {
    const g = bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("e:EB05-030"))
      .withBoard("p1", [c("mine", V.c1p2)])
      .withBoard("p2", [c("five", V.c5p7), c("six", V.c6p8)])
      .build();
    if (canPlay(g, "e")) play(g, "e");
    return g;
  };
  it("[Main]: with Nami returns a Character of cost 5 or less of either side", () => {
    const g = main("OP11-041");
    expect(targets(g)).toEqual(["five", "mine"]);
    expect(canDecline(g)).toBe(true);
    take(g, "five");
    expect(board(g, "p2")).toEqual(["six"]);
    expect(g.state.players.p2.hand.map((x) => x.cardNumber)).toEqual([V.c5p7]);
  });
  it("[Main]: nothing with another Leader", () => {
    expect(offers(main("FIX-LEADER-R"))).toEqual([]);
  });
  it("[Counter]: draws, and 1000 for the whole turn, with any Leader", () => {
    const g = bare("p2")
      .withHand("p1", cards("e:EB05-030"))
      .withBoard("p1", [c("mine", V.c1p2)])
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(active(g, "p1")).toBe(8);
    expect(targets(g)).toEqual(["mine", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(defense(g)).toBe(6000);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pow(g, "p1-leader")).toBe(6000);
    g.pass();
    expect(pow(g, "p1-leader")).toBe(5000);
  });
});

describe("ST17-002 Trafalgar Law", () => {
  const start = (leader: string, mine: BoardCard[] = [c("m", V.c10p12)]) => {
    const g = bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("law:ST17-002"))
      .withBoard("p1", mine)
      .withBoard("p2", [c("four", V.c4p6), c("five", V.c5p7)])
      .build();
    play(g, "law");
    return g;
  };
  it("takes back any Character of its own, then cost 4 or less of either side", () => {
    const g = start("OP14-040");
    accept(g);
    expect(targets(g)).toEqual(["law", "m"]);
    take(g, "m");
    expect(targets(g)).toEqual(["four", "law"]);
    expect(canDecline(g)).toBe(true);
    take(g, "four");
    expect(board(g, "p2")).toEqual(["five"]);
    expect(hand(g, "p2")).toHaveLength(1);
    expect(hand(g, "p1")).toHaveLength(1);
  });
  it("can take back itself", () => {
    const g = start("OP14-040", []);
    accept(g);
    choose(g, ...(targets(g).includes("law") ? ["law"] : []));
    expect(board(g, "p1")).toEqual([]);
    expect(targets(g)).toEqual(["four"]);
  });
  it("may be refused", () => {
    const g = start("OP14-040");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["m", "law"]);
  });
  it("Q&A: with another Leader the cost can be paid, for nothing", () => {
    const g = start("FIX-LEADER-R");
    accept(g);
    take(g, "m");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["law"]);
    expect(board(g, "p2")).toHaveLength(2);
  });
});

describe("OP11-035 Fisher Tiger", () => {
  it("played, rests any opposing Character, or none", () => {
    const g = bare()
      .withHand("p1", cards("t:OP11-035"))
      .withBoard("p2", [c("a", V.c10p12), c("b", V.c1p2)])
      .build();
    play(g, "t");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
  });
  const mine = [
    "fish:OP07-027",
    "mer:EB05-012",
    "dear:OP16-046",
    "man:FIX-001",
    "drill:OP11-039",
  ];
  const koBy = (don = 10) => {
    const g = dons(
      bare("p2")
        .withBoard("p1", [c("t", "OP11-035", REST), c("v", V.c1p2)])
        .withHand("p1", cards(...mine))
        .withHand("p2", cards("s:OP06-007")),
      "p1",
      { active: don, rested: 10 - don },
    ).build();
    play(g, "s");
    take(g, "t");
    expect(trash(g, "p1")).toEqual(["t"]);
    return g;
  };
  it("K.O.'d by the opponent's effect, rests a DON!! to play a Fish-Man or Merfolk of cost 4", () => {
    const g = koBy();
    expect(g.player).toBe("p1");
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(rested(g, "p1")).toBe(1);
    expect(targets(g)).toEqual(["fish", "mer"]);
    expect(canDecline(g)).toBe(true);
    take(g, "fish");
    finish(g);
    expect(board(g, "p1")).toEqual(["v", "fish"]);
    expect(active(g, "p1")).toBe(9);
  });
  it("may be refused, and needs an active DON!!", () => {
    const g = koBy();
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1")).toBe(10);
    expect(offers(koBy(0))).toEqual([]);
  });
  it("not when K.O.'d in battle", () => {
    const g = bare("p2")
      .withBoard("p1", [c("t", "OP11-035", REST)])
      .withHand("p1", cards(...mine))
      .withBoard("p2", [c("big", V.c10p12)])
      .build();
    strike(g, "big", "t");
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(offers(g)).toEqual([]);
  });
  it("not when K.O.'d by one's own effect", () => {
    const g = dons(
      bare()
        .withBoard("p1", [c("t", "OP11-035"), c("horse", "OP05-087")])
        .withBoard("p2", [c("foe", V.c1p2)])
        .withHand("p1", cards(...mine)),
      "p1",
      { active: 9, on: { horse: 1 } },
    ).build();
    attack(g, "horse", "p2-leader");
    accept(g);
    choose(g, "t");
    expect(trash(g, "p1")).toEqual(["t"]);
    finish(g);
    expect(active(g, "p1")).toBe(9);
    expect(hand(g, "p1")).toHaveLength(5);
  });
});

describe("ST13-012 Makino", () => {
  const start = (n = 4) => {
    const g = bare()
      .withHand("p1", cards("m:ST13-012"))
      .withLife(
        "p1",
        cards("a:FIX-001", "b:OP09-117", "c:FIX-002", "d:FIX-001").slice(0, n),
      )
      .build();
    if (n > 1) g.state.players.p1.life[1]!.faceUp = true;
    play(g, "m");
    return g;
  };
  const pickSide = (g: Game, side: "top" | "bottom", id: string) => {
    accept(g);
    const found = offers(g).find((o) => o === id || o.endsWith(side));
    if (!found) throw new Error(`${side}: ${offers(g).join(" ")}`);
    take(g, found);
  };
  it("takes the top card, then puts the others back in any order", () => {
    const g = start();
    pickSide(g, "top", "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    order(g, 2, 0, 1);
    expect(life(g, "p1")).toEqual(["d", "b", "c"]);
    expect(offers(g)).toEqual([]);
  });
  it("Q&A: every card keeps its side", () => {
    const g = start();
    pickSide(g, "top", "a");
    order(g, 1, 2, 0);
    expect(
      g.state.players.p1.life.map((x) => [x.instanceId, x.faceUp ?? false]),
    ).toEqual([
      ["c", false],
      ["d", false],
      ["b", true],
    ]);
  });
  it("or takes the bottom card, but none in between", () => {
    const g = start();
    accept(g);
    expect(offers(g)).not.toContain("b");
    expect(offers(g)).not.toContain("c");
    const h = start();
    pickSide(h, "bottom", "d");
    expect(hand(h, "p1")).toEqual(["d"]);
  });
  it("may be refused", () => {
    const g = start();
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toEqual(["a", "b", "c", "d"]);
  });
  it("the last Life card can be taken; without Life nothing", () => {
    const g = start(1);
    accept(g);
    choose(g, ...offers(g).slice(0, 1));
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(life(g, "p1")).toEqual([]);
    expect(offers(start(0))).toEqual([]);
  });
});

describe("OP13-059 Brilliant Punk", () => {
  const start = (mine: BoardCard[]) => {
    const g = bare()
      .withHand("p1", cards("e:OP13-059"))
      .withBoard("p1", mine)
      .withBoard("p2", [c("six", V.c6p8), c("seven", V.c7p8)])
      .build();
    if (canPlay(g, "e")) play(g, "e");
    return g;
  };
  it("takes back one of its own to return cost 6 or less of either side", () => {
    const g = start([c("big", V.c10p12), c("low", V.c1p2)]);
    accept(g);
    expect(targets(g)).toEqual(["big", "low"]);
    take(g, "big");
    expect(targets(g)).toEqual(["low", "six"]);
    expect(canDecline(g)).toBe(true);
    take(g, "six");
    expect(board(g, "p2")).toEqual(["seven"]);
    expect(board(g, "p1")).toEqual(["low"]);
    expect(active(g, "p1")).toBe(6);
  });
  it("refused, or without Characters, returns nothing", () => {
    const g = start([c("low", V.c1p2)]);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["low"]);
    const none = start([]);
    expect(offers(none)).toEqual([]);
    expect(board(none, "p2")).toHaveLength(2);
  });
  it("[Trigger]: draws one", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "e:OP13-059"))
      .build();
    hitAndTrigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
});

describe("OP08-061 Charlotte Oven", () => {
  const start = (
    don: Parameters<typeof dons>[2] = { active: 5, rested: 5 },
  ) => {
    const g = dons(
      bare()
        .withBoard("p1", [c("o", "OP08-061")])
        .withBoard("p2", [c("three", V.c3p5), c("four", V.c4p6)]),
      "p1",
      don,
    ).build();
    attack(g, "o", "p2-leader");
    return g;
  };
  it("returns a DON!! to K.O. a Character of cost 3 or less", () => {
    const g = start();
    agree(g, 1);
    expect(donDeck(g)).toBe(1);
    expect(targets(g)).toEqual(["three"]);
    expect(canDecline(g)).toBe(true);
    take(g, "three");
    expect(trash(g, "p2")).toEqual(["three"]);
  });
  it("may be refused; impossible without DON!!", () => {
    const g = start();
    decline(g);
    expect(donDeck(g)).toBe(0);
    expect(board(g, "p2")).toHaveLength(2);
    expect(offers(start({}))).toEqual([]);
  });
  it("its own given DON!! can pay", () => {
    const g = start({ on: { o: 1 } });
    agree(g, 1);
    expect(donDeck(g)).toBe(10);
    expect(targets(g)).toEqual(["three"]);
  });
});

describe("ST13-004 Edward.Newgate", () => {
  const start = (faceUp = false) => {
    const g = bare()
      .withHand("p1", cards("w:ST13-004"))
      .withLife("p1", cards("a:FIX-001", "b:FIX-002"))
      .withDeckTop("p1", cards("top:OP09-117", "next:FIX-001"))
      .build();
    if (faceUp) for (const x of g.state.players.p1.life) x.faceUp = true;
    play(g, "w");
    return g;
  };
  it("adds the top card, then puts any one Life card on the deck", () => {
    const g = start();
    expect(targets(g).filter((o) => !o.startsWith("order:"))).toEqual([
      "a",
      "b",
      "top",
    ]);
    expect(canDecline(g)).toBe(false);
    take(g, "b");
    order(g, 1, 0);
    expect(life(g, "p1")).toEqual(["a", "top"]);
    expect(deck(g, "p1").slice(0, 2)).toEqual(["b", "next"]);
    expect(offers(g)).toEqual([]);
  });
  it("the added card itself can go back", () => {
    const g = start();
    take(g, "top");
    order(g, 0, 1);
    expect(life(g, "p1")).toEqual(["a", "b"]);
    expect(deck(g, "p1")[0]).toBe("top");
  });
  it("Q&A: the Life keeps its sides, the deck card is face-down", () => {
    const g = start(true);
    take(g, "a");
    order(g, 0, 1);
    expect(g.state.players.p1.deck[0]!.faceUp ?? false).toBe(false);
    const sides = Object.fromEntries(
      g.state.players.p1.life.map((x) => [x.instanceId, x.faceUp ?? false]),
    );
    expect(sides).toEqual({ top: false, b: true });
  });
  it("without Life the same card goes and comes back", () => {
    const g = bare()
      .withHand("p1", cards("w:ST13-004"))
      .withLife("p1", [])
      .withDeckTop("p1", cards("top:OP09-117"))
      .build();
    play(g, "w");
    choose(g, "top");
    expect(life(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("top");
  });
});

describe("EB04-005 Trafalgar Law", () => {
  const free = (theirs: BoardCard[], mine: BoardCard[] = []) =>
    canAttack(
      bare()
        .withBoard("p1", [c("law", "EB04-005"), ...mine])
        .withBoard("p2", theirs)
        .build(),
      "law",
    );
  it("attacks against two Characters of 5000 base power", () => {
    expect(free([c("a", V.c3p5), c("b", V.c10p12)])).toBe(true);
  });
  it("not against one, whatever stands on its own side", () => {
    expect(free([c("a", V.c3p5), c("b", V.c2p4)])).toBe(false);
    expect(free([c("a", V.c3p5)], [c("m", V.c3p5)])).toBe(false);
    expect(free([])).toBe(false);
  });
  it("reads the base power, not the current one", () => {
    expect(free([c("a", V.c3p5), c("b", V.c2p4, changed(3000))])).toBe(false);
    expect(free([c("a", V.c3p5), c("b", V.c3p5, changed(-3000))])).toBe(true);
  });
});

describe("EB05-014 Shirahoshi", () => {
  const start = (...top: string[]) => {
    const g = bare()
      .withHand("p1", cards("s:EB05-014"))
      .withDeckTop("p1", cards(...top))
      .build();
    play(g, "s");
    return g;
  };
  it("takes two in total among Megalo and Neptunian, trashes the rest", () => {
    const g = start(
      "meg:EB04-018",
      "nep:OP13-010",
      "nep2:OP11-026",
      "shira:OP14-047",
      "no:FIX-001",
      "sixth:OP11-026",
    );
    expect(targets(g)).toEqual(["meg", "nep", "nep2"]);
    take(g, "meg");
    take(g, "nep2");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1").sort()).toEqual(["meg", "nep2"]);
    expect(trash(g, "p1").sort()).toEqual(["nep", "no", "shira"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
  });
  it("Q&A: two Megalo are fine; none is too", () => {
    const top = [
      "m1:EB04-018",
      "m2:OP11-112",
      "x:FIX-001",
      "y:FIX-001",
      "z:FIX-001",
    ];
    const g = start(...top);
    take(g, "m1");
    take(g, "m2");
    expect(hand(g, "p1").sort()).toEqual(["m1", "m2"]);
    const none = start(...top);
    decline(none);
    expect(hand(none, "p1")).toEqual([]);
    expect(trash(none, "p1")).toHaveLength(5);
  });
  const field = (more: Partial<BoardCard> = NEW) =>
    bare()
      .withBoard("p1", [
        c("s", "EB05-014", more),
        c("six", "OP11-027", NEW),
        c("seven", "OP11-033", NEW),
        c("man", V.c1p2, NEW),
      ])
      .build();
  it("rests, even on the turn it came, to give a Neptunian of 6000 [Rush]", () => {
    const g = field();
    expect(canAttack(g, "six", "p2-leader")).toBe(false);
    activate(g, "s");
    accept(g);
    expect(isRested(g, "p1", "s")).toBe(true);
    expect(targets(g)).toEqual(["six"]);
    expect(canDecline(g)).toBe(true);
    take(g, "six");
    expect(canAttack(g, "six", "p2-leader")).toBe(true);
    expect(canActivate(g, "s")).toBe(false);
  });
  it("cannot when rested", () => {
    expect(canActivate(field(REST), "s")).toBe(false);
  });
});

describe("ST22-015 I Am Whitebeard!!", () => {
  const start = (leader = "OP17-001", lives = 3) => {
    const g = bare()
      .withLeader("p1", leader)
      .withLife("p1", lifeOf("p1", lives))
      .withHand(
        "p1",
        cards("e:ST22-015", "wb:ST22-003", "kid:EB01-023", "wb5:OP12-002"),
      )
      .build();
    play(g, "e");
    return g;
  };
  const lifeCard = (g: Game, side: "top" | "bottom") => {
    accept(g);
    const id = side === "top" ? "p1-l-1" : "p1-l-3";
    take(
      g,
      offers(g).find((o) => o === id || o.endsWith(side))!,
    );
  };
  it("plays an Edward.Newgate of any cost, then a Life card for 2000", () => {
    const g = start();
    expect(targets(g)).toEqual(["wb", "wb5"]);
    expect(canDecline(g)).toBe(true);
    take(g, "wb5");
    expect(board(g, "p1")).toEqual(["wb5"]);
    expect(active(g, "p1")).toBe(2);
    lifeCard(g, "top");
    choose(g, "p1-leader");
    expect(hand(g, "p1")).toContain("p1-l-1");
    expect(pow(g, "p1-leader")).toBe(7000);
    untilTurn(g, 12);
    expect(pow(g, "p1-leader")).toBe(7000);
    untilTurn(g, 13);
    expect(pow(g, "p1-leader")).toBe(5000);
  });
  it("the Life part works without a Newgate, from the bottom too", () => {
    const g = start();
    decline(g);
    lifeCard(g, "bottom");
    choose(g, "p1-leader");
    expect(life(g, "p1")).toEqual(["p1-l-1", "p1-l-2"]);
    expect(pow(g, "p1-leader")).toBe(7000);
  });
  it("no Life card, no power", () => {
    const no = start();
    decline(no);
    decline(no);
    expect(offers(no)).toEqual([]);
    expect(pow(no, "p1-leader")).toBe(5000);
    expect(life(no, "p1")).toHaveLength(3);
    const zero = start("OP17-001", 0);
    decline(zero);
    expect(offers(zero)).toEqual([]);
    expect(pow(zero, "p1-leader")).toBe(5000);
  });
  it("the [On Play] of the Newgate works", () => {
    const g = start();
    take(g, "wb");
    finish(g);
    expect(board(g, "p1")).toEqual(["wb"]);
  });
  it("nothing at all with another Leader (rule 4-10-2)", () => {
    const g = start("FIX-LEADER-R");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("EB02-053 Myskina Olga", () => {
  const setup = (active: PlayerId = "p1") =>
    bare(active)
      .withLife("p1", cards("a:FIX-001", "b:FIX-001", "c:FIX-001"))
      .withLife("p2", cards("x:FIX-001", "y:FIX-001", "z:FIX-001"));
  const played = () => {
    const g = setup().withHand("p1", cards("o:EB02-053")).build();
    play(g, "o");
    return g;
  };
  const look = (g: Game, whose: "own" | "opponent", side: "top" | "bottom") => {
    take(g, `${whose}-life`);
    take(g, side === "top" ? "order:0|0" : "order:0|1");
  };
  it("sends the opponent's top Life card to the bottom", () => {
    const g = played();
    look(g, "opponent", "bottom");
    expect(life(g, "p2")).toEqual(["y", "z", "x"]);
    expect(life(g, "p1")).toEqual(["a", "b", "c"]);
    expect(offers(g)).toEqual([]);
  });
  it("or its own, or leaves it on top", () => {
    const own = (side: "top" | "bottom") => {
      const g = played();
      look(g, "own", side);
      return life(g, "p1");
    };
    expect(own("bottom")).toEqual(["b", "c", "a"]);
    expect(own("top")).toEqual(["a", "b", "c"]);
  });
  it("may look at none", () => {
    const g = played();
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(offers(g)).toEqual([]);
  });
  it("K.O.'d, does the same", () => {
    const g = setup("p2")
      .withBoard("p1", [c("o", "EB02-053", REST)])
      .build();
    strike(g, "p2-leader", "o");
    expect(trash(g, "p1")).toEqual(["o"]);
    expect(g.player).toBe("p1");
    look(g, "opponent", "bottom");
    expect(life(g, "p2")).toEqual(["y", "z", "x"]);
  });
});

describe("OP16-055 Mr.2.Bon.Kurei(Bentham)", () => {
  it("draws one when played", () => {
    const g = bare().withHand("p1", cards("m:OP16-055")).build();
    play(g, "m");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
  const start = (don: number, theirs = "FIX-LEADER-B", change = 0) => {
    const g = dons(
      bare()
        .withLeader("p2", theirs)
        .withBoard("p1", [c("m", "OP16-055")])
        .withState((s) => {
          if (change !== 0)
            s.players.p2.leaderPowerModifiers = [
              { amount: change, expiresAtTurn: 11 },
            ];
        }),
      "p1",
      { active: 10 - don, on: { m: don } },
    ).build();
    attack(g, "m", "p2-leader");
    return g;
  };
  it("with a DON!! copies the opposing Leader's power as its base", () => {
    expect(pow(start(1), "m")).toBe(6000);
    expect(pow(start(2), "m")).toBe(7000);
    expect(pow(start(1, "ST10-002"), "m")).toBe(7000);
  });
  it("copies the current power, raised or lowered", () => {
    expect(pow(start(1, "FIX-LEADER-B", 2000), "m")).toBe(8000);
    expect(pow(start(1, "FIX-LEADER-B", -2000), "m")).toBe(4000);
  });
  it("not without a DON!!, and only for the turn", () => {
    expect(pow(start(0), "m")).toBe(1000);
    const g = start(1);
    noDefense(g);
    g.pass();
    expect(pow(g, "m")).toBe(1000);
  });
});

describe("EB04-010 Lulucia Kingdom", () => {
  const start = (theirs: BoardCard[]) => {
    const g = bare()
      .withHand("p1", cards("s:EB04-010"))
      .withBoard("p2", theirs)
      .build();
    play(g, "s");
    return g;
  };
  it("played, brings an opposing Character to 0 for the turn", () => {
    const g = start([c("a", V.c10p12), c("b", V.c1p2, changed(3000))]);
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(pow(g, "a", "p2")).toBe(0);
    expect(pow(g, "b", "p2")).toBe(5000);
    g.pass();
    expect(pow(g, "a", "p2")).toBe(12000);
  });
  it("rule 4-12: takes away the current power, a boost included", () => {
    const up = start([c("b", V.c1p2, changed(3000)), c("z", V.c1p2)]);
    take(up, "b");
    expect(pow(up, "b", "p2")).toBe(0);
  });
  it("rule 4-12: negative power stays as it is", () => {
    const low = start([c("n", V.c1p2, changed(-4000)), c("z", V.c1p2)]);
    if (targets(low).includes("n")) take(low, "n");
    expect(pow(low, "n", "p2")).toBe(-2000);
  });
  it("on the opponent's turn gives 5000 to its owner's Characters of base cost 1", () => {
    const at = (who: PlayerId) =>
      bare(who)
        .withStage("p1", cards("s:EB04-010")[0]!)
        .withBoard("p1", [
          c("one", V.c1p2),
          c("cheap", V.c2p4, {
            costModifiers: [{ amount: -1, expiresAtTurn: 12 }],
          }),
          c("dear", V.c1p2, {
            costModifiers: [{ amount: 3, expiresAtTurn: 12 }],
          }),
        ])
        .withBoard("p2", [c("foe", V.c1p2)])
        .build();
    const g = at("p2");
    expect(pow(g, "one")).toBe(7000);
    expect(pow(g, "dear")).toBe(7000);
    expect(pow(g, "cheap")).toBe(4000);
    expect(pow(g, "foe", "p2")).toBe(2000);
    expect(pow(at("p1"), "one")).toBe(2000);
  });
});

describe("OP06-007 Shanks", () => {
  it("K.O.s an opposing Character of 10000 power or less, or none", () => {
    const start = () => {
      const g = bare()
        .withHand("p1", cards("s:OP06-007"))
        .withBoard("p1", [c("mine", V.c1p2)])
        .withBoard("p2", [
          c("ten", V.c8p10),
          c("up", V.c8p10, changed(1000)),
          c("twelve", V.c10p12),
        ])
        .build();
      play(g, "s");
      return g;
    };
    const g = start();
    expect(targets(g)).toEqual(["ten"]);
    take(g, "ten");
    expect(trash(g, "p2")).toEqual(["ten"]);
    const none = start();
    decline(none);
    expect(board(none, "p2")).toHaveLength(3);
  });
});

describe("OP18-009 Super Spot-Billed Duck Troops", () => {
  const start = (don: Parameters<typeof dons>[2]) =>
    dons(
      bare()
        .withHand("p1", cards("k5:EB02-001", "k1:OP18-004", "no:OP18-003"))
        .withBoard("p1", [c("d", "OP18-009", REST)]),
      "p1",
      don,
    ).build();
  it("attacks at once", () => {
    const g = bare().withHand("p1", cards("d:OP18-009")).build();
    play(g, "d");
    expect(canAttack(g, "d", "p2-leader")).toBe(true);
  });
  it("with 9 DON!! on the field trashes itself to play a Karoo", () => {
    const g = start({ active: 3, rested: 5, leader: 1 });
    activate(g, "d");
    accept(g);
    expect(trash(g, "p1")).toEqual(["d"]);
    expect(targets(g)).toEqual(["k1", "k5"]);
    expect(canDecline(g)).toBe(true);
    take(g, "k5");
    expect(board(g, "p1")).toEqual(["k5"]);
    expect(isRested(g, "p1", "k5")).toBe(false);
    expect(active(g, "p1")).toBe(3);
  });
  it("with 8 plays nobody", () => {
    const g = start({ active: 8 });
    if (canActivate(g, "d")) {
      activate(g, "d");
      accept(g);
    }
    expect(targets(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(3);
  });
});

describe("OP16-088 Shimotsuki Ushimaru", () => {
  it("blocks when active only", () => {
    const at = (more: Partial<BoardCard>) => {
      const g = bare("p2")
        .withBoard("p1", [c("u", "OP16-088", more)])
        .build();
      attack(g, "p2-leader", "p1-leader");
      return g;
    };
    expect(canBlock(at(REST), "u")).toBe(false);
    const g = at({});
    block(g, "u");
    noDefense(g);
    expect(trash(g, "p1")).toEqual(["u"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("OP14-105 Gorgon Sisters", () => {
  const HAND = ["a:OP08-048", "k:OP16-112", "g:OP14-105", "no:FIX-001"];
  const start = (mine: string[], restedDon = 5) =>
    dons(
      bare()
        .withHand("p1", cards(...mine))
        .withBoard("p1", [c("x", "OP14-105"), c("v", V.c1p2)]),
      "p1",
      { active: 10 - restedDon, rested: restedDon },
    ).build();
  const reveal = (g: Game) => {
    activate(g, "x");
    accept(g);
    choose(g, "a", "k", "g");
  };
  /** Takes every DON!! that is offered, one card after another. */
  const takeAll = (g: Game) => {
    for (let i = 0; i < 12 && offers(g).length > 0; i += 1) {
      const yes = offers(g).filter((o) => !["skip", "done"].includes(o));
      if (yes.length === 0) return decline(g);
      take(g, yes.at(-1)!);
    }
  };
  it("shows three cards and gives the Leader and every Character a rested DON!!", () => {
    const g = start(HAND);
    reveal(g);
    takeAll(g);
    expect(hand(g, "p1").sort()).toEqual(["a", "g", "k", "no"]);
    expect([given(g, "p1-leader"), given(g, "x"), given(g, "v")]).toEqual([
      1, 1, 1,
    ]);
    expect(rested(g, "p1")).toBe(2);
    expect(active(g, "p1")).toBe(5);
    expect(canActivate(g, "x")).toBe(false);
  });
  it("only rested DON!! are given", () => {
    const g = start(HAND, 2);
    reveal(g);
    takeAll(g);
    expect(given(g, "p1-leader") + given(g, "x") + given(g, "v")).toBe(2);
    expect(active(g, "p1")).toBe(8);
  });
  it("one can go without: every card gets up to one", () => {
    const g = start(HAND);
    reveal(g);
    expect(canDecline(g)).toBe(true);
    finish(g);
    expect(rested(g, "p1")).toBe(5);
  });
  it("with too few rested DON!!, the player chooses who gets them", () => {
    const g = start(HAND, 1);
    reveal(g);
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1) {
      if (offers(g).includes("v")) take(g, "v");
      else if (canDecline(g)) decline(g);
      else break;
    }
    expect(given(g, "v")).toBe(1);
  });
  it("two such cards are not enough", () => {
    const g = start(["a:OP08-048", "k:OP16-112", "no:FIX-001"]);
    expect(canActivate(g, "x")).toBe(false);
  });
  it("[Trigger]: played with a Kuja Pirates Leader only", () => {
    const hit = (leader: string) => {
      const g = bare("p2")
        .withLeader("p1", leader)
        .withLife("p1", lifeOf("p1", 3, "x:OP14-105"))
        .build();
      hitAndTrigger(g);
      finish(g);
      return board(g, "p1");
    };
    expect(hit("OP07-038")).toEqual(["x"]);
    expect(hit("OP14-040")).toEqual([]);
  });
});

describe("OP16-104 Catarina Devon", () => {
  const start = (don = 0) => {
    const g = dons(
      bare()
        .withBoard("p1", [c("d", "OP16-104"), c("mine", V.c1p2)])
        .withBoard("p2", [c("big", V.c10p12), c("up", V.c1p2, changed(3000))]),
      "p1",
      { active: 10 - don, on: { d: don } },
    ).build();
    attack(g, "d", "p2-leader");
    return g;
  };
  it("copies the current power of an opposing Character as its base", () => {
    const g = start();
    expect(targets(g)).toEqual(["big", "up"]);
    take(g, "big");
    expect(pow(g, "d")).toBe(12000);
    noDefense(g);
    expect(pow(g, "d")).toBe(12000);
    g.pass();
    expect(pow(g, "d")).toBe(3000);
    const boosted = start(1);
    take(boosted, "up");
    expect(pow(boosted, "d")).toBe(6000);
  });
  it("may select none", () => {
    const g = start();
    decline(g);
    expect(pow(g, "d")).toBe(3000);
  });
  const hit = (...down: string[]) => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "d:OP16-104"))
      .withTrash("p1", cards(...down))
      .withBoard("p2", [c("foe", V.c1p2)])
      .build();
    hitAndTrigger(g);
    return g;
  };
  it("[Trigger]: draws one and plays a Blackbeard Pirates Character of cost 1 from the trash", () => {
    const g = hit("l:OP16-114", "p:OP16-102", "two:OP09-091", "no:FIX-001");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(targets(g)).toEqual(["l", "p"]);
    expect(canDecline(g)).toBe(true);
    take(g, "l");
    expect(board(g, "p1")).toEqual(["l"]);
    expect(trash(g, "p1").sort()).toEqual(["d", "no", "p", "two"]);
  });
  it("[Trigger]: draws even with nobody to play", () => {
    const g = hit("two:OP09-091");
    finish(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP12-080 Baratie", () => {
  const start = (leader: string) =>
    bare()
      .withLeader("p1", leader)
      .withStage("p1", cards("b:OP12-080")[0]!)
      .withDeckTop(
        "p1",
        cards("ev:OP09-117", "ch:FIX-001", "st:OP08-020", "fourth:OP09-117"),
      )
      .build();
  it("goes under the deck; with Sanji takes an Event among three", () => {
    const g = start("OP12-041");
    activate(g, "b");
    accept(g);
    expect(g.state.players.p1.stage).toBeNull();
    expect(targets(g)).toEqual(["ev"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ev");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(deck(g, "p1")[0]).toBe("fourth");
    expect(g.state.players.p1.deck.slice(-3).map((x) => x.cardNumber)).toEqual([
      "OP12-080",
      "OP08-020",
      "FIX-001",
    ]);
  });
  it("with another Leader looks at nothing", () => {
    const g = start("FIX-LEADER-R");
    if (canActivate(g, "b")) {
      activate(g, "b");
      accept(g);
    }
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("ev");
  });
  it("[Trigger]: is played", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "b:OP12-080"))
      .build();
    hitAndTrigger(g);
    expect(g.state.players.p1.stage?.cardNumber).toBe("OP12-080");
    expect(hand(g, "p1")).toEqual([]);
  });
  it("[Trigger]: may be refused", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "b:OP12-080"))
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(canTrigger(g)).toBe(true);
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(hand(g, "p1")).toEqual(["b"]);
  });
});

describe("Counter Events need their cost", () => {
  it.each([
    ["EB03-020", 1],
    ["OP13-019", 1],
    ["OP11-039", 1],
    ["EB05-030", 2],
  ] as const)("%s", (event, cost) => {
    const at = (don: number) => {
      const g = dons(bare("p2").withHand("p1", cards(`e:${event}`)), "p1", {
        active: don,
        rested: 5,
      }).build();
      attack(g, "p2-leader", "p1-leader");
      toCounter(g);
      return canCounter(g, "e");
    };
    expect(at(cost)).toBe(true);
    expect(at(cost - 1)).toBe(false);
  });
});
