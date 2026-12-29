// Referee tests, batch E1: forty cards of the pool audit. Expectations come from the official texts, Q&A and rules only.
import { cardRegistry } from "@one-piece-sim/cards";
import type { PlayerId } from "@one-piece-sim/protocol";
import { describe, expect, it } from "vitest";
import { character, copies, type Game } from "../support/index.js";
import { accept as yes, pay } from "./b-kit.js";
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
  isRested,
  life,
  lifeOf,
  order,
  play,
  rested,
  strike,
  targets,
  toCounter,
  trash,
  trigger,
  triggerOn,
  triggerTargets,
  untilTurn,
} from "./C-help.js";
import { attack, cost, offers, power, take } from "./table.js";

const REST = { rested: true };
/** Characters played on turn 11, the turn the tests start in. */
const NEW = { playedTurn: 11 };
const KO5 = "OP18-115"; // Event, [Main]: K.O. of one opposing Character, cost 5 or less
const KO_ANY = "EB01-059"; // Event, [Main]: K.O. of one opposing Character
const BLOCKER = "OP14-109"; // cost 3 [Blocker], nothing else on the field
const plus = (amount: number) => ({
  powerModifiers: [{ amount, expiresAtTurn: 99 }],
});
const face = (number: string) => cardRegistry.get(number)!;
const names = (own: readonly { cardNumber: string }[]) =>
  own.map((c) => c.cardNumber);
const field = (g: Game, p: PlayerId) => {
  const s = g.state.players[p];
  return (
    s.activeDon.length +
    s.restedDon.length +
    s.leaderAttachedDon.length +
    s.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0)
  );
};
const has = (g: Game, p: PlayerId, n: number) => {
  const s = g.state.players[p];
  s.life = lifeOf(p, n) as typeof s.life;
};
/** p2 attacks p1's Leader; the Life card on top is the card under test, "t". */
const onTop = (number: string, lifeCount = 3) =>
  bare("p2").withLife("p1", lifeOf("p1", lifeCount, `t:${number}`));
const hit = (g: Game) => {
  strike(g, "p2-leader", "p1-leader");
  return g;
};
/** Ends the battle: no block, no Counter, no [Trigger], nothing chosen. */
const over = (g: Game) => {
  const open = () => g.state.phase !== "main" || offers(g).length > 0;
  for (let i = 0; i < 20 && open(); i += 1) {
    if (g.state.phase === "finished") return;
    if (g.state.phase === "trigger")
      g.play({ type: "resolve-trigger", optionId: "skip" });
    else if (offers(g).length > 0) finish(g);
    else g.pass();
  }
};
/** The answer that keeps the Character on the field ("... instead"), when it is offered. */
const saves = (o: string) =>
  o.startsWith("replace") || o.startsWith("mechanic:");
const saver = (g: Game) => offers(g).find(saves);
const refuse = (g: Game) =>
  take(
    g,
    offers(g).find((o) => !saves(o))!,
  );
/** Activates when the engine lets it, and says yes to everything. */
const tryIt = (g: Game, source: string) => {
  if (!canActivate(g, source)) return;
  activate(g, source);
  yes(g);
};

describe("printed values", () => {
  it.each([
    ["OP11-034", 4, 5000, "Green"],
    ["OP10-088", 2, 0, "Black"],
    ["OP12-109", 4, 5000, "Yellow"],
    ["OP05-010", 1, 2000, "Red"],
    ["OP07-107", 4, 5000, "Yellow"],
    ["OP16-089", 6, 8000, "Black"],
    ["OP18-081", 10, 11000, "Black"],
    ["OP11-119", 8, 9000, "Black"],
    ["OP08-010", 3, 3000, "Red"],
    ["ST22-012", 4, 5000, "Blue"],
    ["EB01-004", 2, 3000, "Red"],
    ["ST37-012", 5, 6000, "Blue"],
    ["OP10-052", 5, 6000, "Blue"],
    ["OP16-052", 2, 3000, "Blue"],
    ["OP17-071", 2, 3000, "Purple"],
    ["OP09-045", 5, 5000, "Blue"],
    ["EB04-031", 6, 7000, "Purple"],
    ["OP09-089", 1, 0, "Black"],
    ["OP13-071", 3, 3000, "Purple"],
    ["OP16-030", 8, 9000, "Green"],
    ["OP07-090", 2, 2000, "Black"],
    ["OP10-100", 4, 5000, "Yellow"],
    ["OP17-033", 4, 5000, "Green"],
    ["ST13-011", 5, 7000, "Yellow"],
    ["EB04-027", 5, 7000, "Blue"],
    ["ST20-003", 3, 3000, "Yellow"],
    ["OP08-084", 7, 8000, "Black"],
    ["EB01-014", 4, 5000, "Green"],
    ["ST29-003", 4, 5000, "Yellow"],
  ])("%s: cost %i, power %i, %s", (number, price, strength, color) => {
    const card = face(number);
    expect([card.cost, card.power ?? 0, card.colors]).toEqual([
      price,
      strength,
      [color],
    ]);
  });

  it.each([
    ["OP09-115", 1],
    ["OP10-115", 2],
    ["OP13-115", 2],
    ["ST13-018", 1],
    ["EB01-038", 1],
    ["OP14-036", 1],
    ["OP10-018", 2],
    ["OP09-041", 1],
    ["OP08-076", 3],
    ["OP05-057", 2],
  ])("%s: an Event of cost %i", (number, price) => {
    expect(face(number)).toMatchObject({ category: "event", cost: price });
  });

  it.each([
    ["OP11-034", 1000],
    ["OP10-088", 1000],
    ["OP12-109", 1000],
    ["OP05-010", 1000],
    ["OP07-107", 2000],
    ["OP16-089", 0],
    ["OP18-081", 0],
    ["OP11-119", 0],
    ["OP08-010", 2000],
    ["ST22-012", 1000],
    ["EB01-004", 1000],
    ["ST37-012", 0],
    ["OP10-052", 0],
    ["OP16-052", 1000],
    ["OP17-071", 1000],
    ["OP09-045", 2000],
    ["EB04-031", 0],
    ["OP09-089", 2000],
    ["OP13-071", 2000],
    ["OP16-030", 0],
    ["OP07-090", 1000],
    ["OP10-100", 1000],
    ["OP17-033", 1000],
    ["ST13-011", 0],
    ["EB04-027", 0],
    ["ST20-003", 2000],
    ["OP08-084", 0],
    ["EB01-014", 2000],
    ["ST29-003", 1000],
  ])("%s: Counter %i", (number, value) => {
    expect(face(number).counter ?? 0).toBe(value);
  });
});

describe("OP11-034 Hatchan", () => {
  const start = (leader = "OP14-040", mine = {}) =>
    bare()
      .withLeader("p1", leader)
      .withBoard("p1", [
        character("x", "OP11-034", mine),
        character("own", "FIX-001"),
      ])
      .withHand("p1", cards("r:EB05-051", "r2:EB05-051"))
      .withBoard("p2", [
        character("c3", "OP18-035"),
        character("wall", BLOCKER),
        character("c4", "OP07-027"),
      ])
      .build();

  it("rests itself and aims at one opposing Character up to cost 3", () => {
    const g = start();
    activate(g, "x");
    accept(g);
    expect(isRested(g, "p1", "x")).toBe(true);
    expect(targets(g)).toEqual(["c3", "wall"]);
    expect(canDecline(g)).toBe(true);
  });

  it("the chosen one does not attack in the opponent's next turn, then it does again", () => {
    const g = start();
    activate(g, "x");
    accept(g);
    take(g, "c3");
    expect(isRested(g, "p2", "c3")).toBe(false);
    untilTurn(g, 12);
    expect(canAttack(g, "c3")).toBe(false);
    expect(canAttack(g, "c4")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "c3")).toBe(true);
  });

  it("nor can it block, nor be rested by another effect", () => {
    const g = start();
    activate(g, "x");
    accept(g);
    take(g, "wall");
    play(g, "r");
    if (offers(g).includes("wall")) take(g, "wall");
    finish(g);
    expect(isRested(g, "p2", "wall")).toBe(false);
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "wall")).toBe(false);
    over(g);
    untilTurn(g, 13);
    play(g, "r2");
    expect(targets(g)).toContain("wall");
  });

  it("Q&A: nor can it rest itself for its own effect", () => {
    for (const aimed of [true, false]) {
      const g = bare()
        .withLeader("p1", "OP14-040")
        .withBoard("p1", [character("x", "OP11-034")])
        .withBoard("p2", [character("bonney", "ST02-007")])
        .build();
      activate(g, "x");
      accept(g);
      if (aimed) take(g, "bonney");
      else decline(g);
      untilTurn(g, 12);
      if (canActivate(g, "bonney")) {
        activate(g, "bonney");
        accept(g);
      }
      expect(isRested(g, "p2", "bonney")).toBe(!aimed);
    }
  });

  it("a Merfolk Leader is fine as well", () => {
    const g = start("OP11-022");
    activate(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["c3", "wall"]);
  });

  it("nothing for another Leader", () => {
    const g = start("FIX-LEADER-R");
    if (canActivate(g, "x")) {
      activate(g, "x");
      accept(g);
      expect(targets(g)).toEqual([]);
    }
    untilTurn(g, 12);
    expect(canAttack(g, "c3")).toBe(true);
  });

  it("not while rested, but at once when just played", () => {
    expect(canActivate(start("OP14-040", REST), "x")).toBe(false);
    expect(canActivate(start("OP14-040", NEW), "x")).toBe(true);
  });

  it("zero targets is allowed", () => {
    const g = start();
    activate(g, "x");
    accept(g);
    decline(g);
    untilTurn(g, 12);
    expect(canAttack(g, "c3")).toBe(true);
  });
});

describe("OP09-061 Monkey.D.Luffy", () => {
  const L = "OP09-061";
  const start = (split: Parameters<typeof dons>[2], ...mine: string[]) =>
    dons(
      bare()
        .withLeader("p1", L)
        .withHand("p1", cards(...mine)),
      "p1",
      split,
    ).build();
  /** EB05-034 returns two DON!! when played. */
  const sugar = (g: Game, id: string) => {
    play(g, id);
    accept(g);
    pay(g, 2);
  };

  it("with a DON!! the player's Characters cost 1 more, in both turns", () => {
    for (const turn of ["p1", "p2"] as const) {
      const g = dons(
        bare(turn)
          .withLeader("p1", L)
          .withBoard("p1", [character("a", "FIX-001"), character("b", "P-041")])
          .withBoard("p2", [character("f", "FIX-001")]),
        "p1",
        { active: 5, leader: 1 },
      ).build();
      expect(cost(g.state, "p1", "a")).toBe(2);
      expect(cost(g.state, "p1", "b")).toBe(11);
      expect(cost(g.state, "p2", "f")).toBe(1);
    }
  });

  it("without a DON!! the costs are the printed ones", () => {
    const g = bare()
      .withLeader("p1", L)
      .withBoard("p1", [character("a", "FIX-001")])
      .build();
    expect(cost(g.state, "p1", "a")).toBe(1);
  });

  it("two DON!! returned together: one active and one rested come back, once per turn", () => {
    const g = start({ active: 6, rested: 4 }, "s1:EB05-034", "s2:EB05-034");
    sugar(g, "s1");
    yes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 5]);
    sugar(g, "s2");
    yes(g);
    expect(field(g, "p1")).toBe(8);
    expect(active(g, "p1")).toBe(3);
  });

  it("DON!! given to a card count as returned from the field", () => {
    const g = start({ active: 2, leader: 2 }, "s1:EB05-034");
    play(g, "s1");
    accept(g);
    pay(g, 2, "p1-leader");
    yes(g);
    expect(field(g, "p1")).toBe(4);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 3]);
  });

  it("each of the two additions is up to one", () => {
    const g = start({ active: 6, rested: 4 }, "s1:EB05-034");
    sugar(g, "s1");
    finish(g);
    expect(field(g, "p1")).toBeLessThanOrEqual(10);
    expect(field(g, "p1")).toBe(8);
  });

  it("two separate returns of one DON!! do not count", () => {
    const g = start({ active: 6, rested: 4 }, "w1:OP17-071", "w2:OP17-071");
    for (const id of ["w1", "w2"]) {
      play(g, id);
      accept(g);
      pay(g, 1);
      yes(g);
    }
    expect(field(g, "p1")).toBe(8);
  });

  it("nothing in the opponent's turn", () => {
    const g = bare("p2")
      .withLeader("p1", L)
      .withHand("p1", cards("u:OP09-078", "h:FIX-001"))
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    counterEvent(g, "u");
    yes(g);
    expect(trash(g, "p1")).toContain("h");
    expect(field(g, "p1")).toBe(8);
  });

  it("Q&A: the return at the end of the player's own turn counts", () => {
    const g = dons(
      dons(
        bare()
          .withLeader("p1", L)
          .withBoard("p1", [character("m", "OP08-074")]),
        "p1",
        { active: 3 },
      ),
      "p2",
      { active: 3 },
    ).build();
    activate(g, "m");
    yes(g);
    expect(field(g, "p1")).toBe(8);
    g.pass();
    pay(g, 5);
    yes(g);
    expect(field(g, "p1")).toBe(5);
  });
});

describe("OP10-088 Nami", () => {
  const start = (leader: string, stage: string | null, mine = {}) => {
    const setup = bare()
      .withLeader("p1", leader)
      .withBoard("p1", [
        character("x", "OP10-088", mine),
        character("dress", "OP10-089"),
      ])
      .withDeckTop("p1", cards("d1:FIX-002", "d2:FIX-002", "d3:FIX-002"));
    return stage
      ? setup.withStage("p1", { instanceId: "st", cardNumber: stage })
      : setup;
  };

  it("resting itself and the Dressrosa Leader: draws one, then mills two", () => {
    const g = start("EB01-040", null).build();
    activate(g, "x");
    accept(g);
    choose(g, "p1-leader");
    expect(isRested(g, "p1", "x")).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(hand(g, "p1")).toEqual(["d1"]);
    expect(trash(g, "p1").sort()).toEqual(["d2", "d3"]);
    expect(canActivate(g, "x")).toBe(false);
  });

  it("the Leader or the Stage, but not a Character", () => {
    const g = start("EB01-040", "OP04-096").build();
    activate(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["p1-leader", "st"]);
    take(g, "st");
    expect(g.state.players.p1.stage?.rested).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(false);
    expect(isRested(g, "p1", "dress")).toBe(false);
    expect(hand(g, "p1")).toEqual(["d1"]);
  });

  it("a Dressrosa Stage is enough with another Leader", () => {
    const g = start("FIX-LEADER-R", "OP04-096").build();
    activate(g, "x");
    accept(g);
    choose(g, "st");
    expect(g.state.players.p1.stage?.rested).toBe(true);
    expect(hand(g, "p1")).toEqual(["d1"]);
  });

  const unpaid = {
    "no Dressrosa Leader and no Stage": () => start("FIX-LEADER-R", null),
    "a Stage of another type": () => start("FIX-LEADER-R", "FIX-STAGE-ZOU"),
    "a rested Leader": () => start("EB01-040", null).withRestedLeader("p1"),
    "Nami rested": () => start("EB01-040", null, REST),
  };
  it.each(Object.entries(unpaid))(
    "%s: nothing is drawn or milled",
    (_w, make) => {
      const g = make().build();
      tryIt(g, "x");
      expect(hand(g, "p1")).toEqual([]);
      expect(trash(g, "p1")).toEqual([]);
    },
  );

  it.each(Object.entries(unpaid))(
    "%s: a cost that cannot be paid cannot be activated (rule 8-3-1-3)",
    (_w, make) => {
      expect(canActivate(make().build(), "x")).toBe(false);
    },
  );
});

describe("OP12-109 Pacifista", () => {
  const start = () =>
    hit(
      onTop("OP12-109")
        .withBoard("p1", [character("own", "FIX-001")])
        .withBoard("p2", [
          character("c1", "FIX-001"),
          character("c2", "FIX-002"),
        ])
        .build(),
    );

  it("[Trigger]: K.O. of a cost 1, and the card goes to the hand", () => {
    const g = start();
    expect(triggerTargets(g)).toEqual(["c1"]);
    triggerOn(g, "c1");
    expect(trash(g, "p2")).toEqual(["c1"]);
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(trash(g, "p1")).toEqual([]);
  });

  it("[Trigger]: to the hand even without a K.O.", () => {
    const g = hit(onTop("OP12-109").build());
    if (canTrigger(g)) trigger(g);
    over(g);
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(trash(g, "p1")).toEqual([]);
  });

  it("[Trigger]: zero targets is allowed, and the card still goes to the hand", () => {
    const g = start();
    triggerTargets(g);
    over(g);
    expect(board(g, "p2")).toEqual(["c1", "c2"]);
    expect(hand(g, "p1")).toEqual(["t"]);
  });
});

describe("OP05-010 Nico Robin", () => {
  const start = () => {
    const g = bare()
      .withHand("p1", cards("x:OP05-010"))
      .withBoard("p1", [character("own", "OP18-105")])
      .withBoard("p2", [
        character("p1000", "P-069"),
        character("p0", "OP15-106"),
        character("weak", "FIX-001", plus(-1000)),
        character("strong", "P-069", plus(1000)),
        character("p2000", "FIX-001"),
      ])
      .build();
    play(g, "x");
    return g;
  };

  it("K.O.s one opposing Character with 1000 power or less at that moment", () => {
    const g = start();
    expect(targets(g)).toEqual(["p0", "p1000", "weak"]);
    take(g, "weak");
    expect(trash(g, "p2")).toEqual(["weak"]);
    expect(offers(g)).toEqual([]);
  });

  it("or none", () => {
    const g = start();
    decline(g);
    expect(board(g, "p2")).toHaveLength(5);
  });
});

describe("OP07-107 Franky", () => {
  it("[Trigger] with one Life card left: draws and is played active", () => {
    const g = hit(onTop("OP07-107", 2).build());
    trigger(g);
    yes(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(names(g.state.players.p1.board)).toEqual(["OP07-107"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(false);
    expect(trash(g, "p1")).toEqual([]);
  });

  it("[Trigger] with two Life cards left: only draws", () => {
    const g = hit(onTop("OP07-107", 3).build());
    trigger(g);
    yes(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(board(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP09-115 Ice Block Partisan", () => {
  const start = () => {
    const g = bare()
      .withHand("p1", cards("e:OP09-115"))
      .withBoard("p1", [character("own", "OP18-105")])
      .withBoard("p2", [
        character("t1", "OP18-105"),
        character("t3", "ST20-003"),
        character("t4", "OP12-109"),
        character("plain", "FIX-001"),
      ])
      .build();
    play(g, "e");
    return g;
  };

  it("K.O.s a Character up to cost 3 that has a [Trigger]", () => {
    const g = start();
    expect(targets(g)).toEqual(["t1", "t3"]);
    expect(canDecline(g)).toBe(true);
    take(g, "t3");
    expect(trash(g, "p2")).toEqual(["t3"]);
    expect(active(g, "p1")).toBe(9);
  });

  it("[Trigger]: draws one", () => {
    const g = hit(onTop("OP09-115").build());
    trigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP16-089 Dracule Mihawk", () => {
  const start = () => {
    const g = bare()
      .withHand("p1", cards("x:OP16-089", "h:FIX-001"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [
        character("r", "P-061", REST),
        character("a", "FIX-001"),
      ])
      .build();
    play(g, "x");
    return g;
  };

  it("draws two and trashes two, then takes 4 cost from one opposing Character", () => {
    const g = start();
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2"]);
    expect(canDecline(g)).toBe(false);
    choose(g, "h", "p1-deck-2");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p1").sort()).toEqual(["h", "p1-deck-2"]);
    expect(targets(g)).toEqual(["a", "r"]);
    expect(canDecline(g)).toBe(true);
    take(g, "r");
    expect(cost(g.state, "p2", "r")).toBe(4);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "r")).toBe(8);
  });

  it("attacks rested Characters the turn it is played, and the Leader only later", () => {
    const g = start();
    choose(g, "h", "p1-deck-2");
    finish(g);
    expect(canAttack(g, "x", "r")).toBe(true);
    expect(canAttack(g, "x", "a")).toBe(false);
    expect(canAttack(g, "x", "p2-leader")).toBe(false);
    untilTurn(g, 13);
    expect(canAttack(g, "x", "p2-leader")).toBe(true);
  });
});

describe("OP18-081 Oars", () => {
  const MORIA = "OP16-105";
  const wall = (
    mine: string[],
    leader = "FIX-LEADER-R",
    theirs: string[] = [],
  ) =>
    bare("p2")
      .withLeader("p1", leader)
      .withBoard("p1", [
        character("x", "OP18-081"),
        ...mine.map((n, i) => character(`m${i}`, n)),
      ])
      .withBoard(
        "p2",
        theirs.map((n, i) => character(`f${i}`, n)),
      )
      .build();

  it("blocks only next to a Gecko Moria Character of its own player", () => {
    for (const [g, can] of [
      [wall([MORIA]), true],
      [wall([]), false],
      [wall(["ST12-005"]), false],
      [wall([], "OP14-080"), false],
      [wall([], "FIX-LEADER-R", [MORIA]), false],
    ] as const) {
      attack(g, "p2-leader", "p1-leader");
      finish(g);
      expect(canBlock(g, "x")).toBe(can);
    }
  });

  it.each([
    [[MORIA], 1],
    [[], 2],
  ])("deals two damage only with him (%j)", (mine, left) => {
    const g = bare()
      .withBoard("p1", [
        character("x", "OP18-081"),
        ...(mine as string[]).map((n) => character("m", n)),
      ])
      .build();
    strike(g, "x", "p2-leader");
    expect(life(g, "p2")).toHaveLength(left as number);
  });

  const triggered = () =>
    hit(
      onTop("OP18-081")
        .withTrash(
          "p1",
          cards(
            "c4:ST12-005",
            "c3:OP14-109",
            "c5:OP14-033",
            "other:FIX-001",
            "ev:OP09-115",
          ),
        )
        .build(),
    );

  it("[Trigger]: a Thriller Bark Pirates Character up to cost 4 comes back rested", () => {
    const g = triggered();
    expect(triggerTargets(g)).toEqual(["c3", "c4"]);
    triggerOn(g, "c4");
    expect(names(g.state.players.p1.board)).toEqual(["ST12-005"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(true);
    expect(trash(g, "p1")).toContain("t");
  });

  it("[Trigger]: or none", () => {
    const g = triggered();
    triggerTargets(g);
    over(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP11-119 Koby", () => {
  it("on play one Character of the player may attack active Characters, for the turn", () => {
    const g = bare()
      .withHand("p1", cards("x:OP11-119"))
      .withBoard("p1", [character("a", "FIX-002"), character("b", "FIX-002")])
      .withBoard("p2", [character("up", "FIX-001")])
      .build();
    play(g, "x");
    expect(targets(g).filter((t) => t !== "x")).toEqual(["a", "b"]);
    expect(targets(g)).toContain("x");
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(canAttack(g, "a", "up")).toBe(true);
    expect(canAttack(g, "a", "p2-leader")).toBe(true);
    expect(canAttack(g, "b", "up")).toBe(false);
    expect(canAttack(g, "x")).toBe(false);
    untilTurn(g, 13);
    expect(canAttack(g, "a", "up")).toBe(false);
  });

  it("choosing itself does not let it attack the turn it is played", () => {
    const g = bare()
      .withHand("p1", cards("x:OP11-119"))
      .withBoard("p2", [character("up", "FIX-001")])
      .build();
    play(g, "x");
    choose(g, "x");
    expect(canAttack(g, "x")).toBe(false);
  });

  const swing = (...inTrash: string[]) => {
    const g = bare()
      .withBoard("p1", [
        character("x", "OP11-119"),
        character("own", "FIX-001"),
      ])
      .withBoard("p2", [character("foe", "FIX-001")])
      .withTrash("p1", cards(...inTrash))
      .build();
    attack(g, "x", "p2-leader");
    return g;
  };

  it("attacking, two cards go from the trash below the deck: +1000 until the end of the opponent's next turn", () => {
    const g = swing("t1:FIX-001", "t2:FIX-001", "t3:FIX-001");
    accept(g);
    choose(g, "t3", "t1");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
    expect(trash(g, "p1")).toEqual(["t2"]);
    expect(deck(g, "p1").slice(-2).sort()).toEqual(["t1", "t3"]);
    expect(targets(g)).toEqual(["own", "p1-leader", "x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "own");
    expect(power(g.state, "p1", "own")).toBe(3000);
    over(g);
    untilTurn(g, 12);
    expect(power(g.state, "p1", "own")).toBe(3000);
    untilTurn(g, 13);
    expect(power(g.state, "p1", "own")).toBe(2000);
  });

  it("the Leader can have it", () => {
    const g = swing("t1:FIX-001", "t2:FIX-001");
    accept(g);
    choose(g, "t1", "t2");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
    take(g, "p1-leader");
    expect(power(g.state, "p1", "p1-leader")).toBe(6000);
  });

  it("one card in the trash cannot pay, and paying may be refused", () => {
    const poor = swing("t1:FIX-001");
    expect(offers(poor)).toEqual([]);
    const g = swing("t1:FIX-001", "t2:FIX-001");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["t1", "t2"]);
  });
});

/** p2 attacks p1's Leader with a 10000 power Character; p1 is in the Counter Step with the Event "e". */
const defend = (
  event: string,
  more: (s: ReturnType<typeof bare>) => ReturnType<typeof bare> = (s) => s,
) => {
  const g = more(
    bare("p2")
      .withHand("p1", cards(`e:${event}`))
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [character("atk", "P-061")]),
  ).build();
  attack(g, "atk", "p1-leader");
  toCounter(g);
  return g;
};

describe("OP10-115 Let's Meet Again in the New World", () => {
  it("gives 4000 for the battle, to the Leader or a Character", () => {
    const g = defend("OP10-115");
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["own", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(defense(g)).toBe(9000);
    expect(hand(g, "p1")).toEqual([]);
    expect(active(g, "p1")).toBe(8);
    over(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("draws only with no Life card", () => {
    const g = defend("OP10-115", (s) => s.withLife("p1", []));
    counterEvent(g, "e");
    take(g, "own");
    finish(g);
    expect(power(g.state, "p1", "own")).toBe(6000);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });

  it("draws with no Life card even when no power is given", () => {
    const g = defend("OP10-115", (s) => s.withLife("p1", []));
    counterEvent(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });

  it("[Trigger]: K.O. up to the cost of the opponent's Life cards", () => {
    const g = hit(
      onTop("OP10-115", 3)
        .withLife("p2", 2)
        .withBoard("p1", [character("own", "FIX-001")])
        .withBoard("p2", [
          character("c1", "FIX-001"),
          character("c2", "FIX-002"),
          character("c3", "OP18-035"),
        ])
        .build(),
    );
    expect(triggerTargets(g)).toEqual(["c1", "c2"]);
    triggerOn(g, "c2");
    expect(trash(g, "p2")).toEqual(["c2"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP08-010 Hiking Bear", () => {
  const start = (given: number) =>
    dons(
      bare()
        .withLeader("p1", "OP18-001")
        .withBoard("p1", [
          character("x", "OP08-010"),
          character("bear", "EB01-018"),
          character("bear2", "OP08-010"),
          character("kaido", "EB05-032"),
          character("man", "FIX-001"),
        ])
        .withBoard("p2", [character("foe", "EB01-018")]),
      "p1",
      { active: 5, on: { x: given } },
    ).build();

  it("with a DON!!, one other Animal Character gains 1000 for the turn, once", () => {
    const g = start(1);
    activate(g, "x");
    expect(targets(g)).toEqual(["bear", "bear2"]);
    expect(canDecline(g)).toBe(true);
    take(g, "bear");
    expect(power(g.state, "p1", "bear")).toBe(8000);
    expect(isRested(g, "p1", "x")).toBe(false);
    expect(canActivate(g, "x")).toBe(false);
    untilTurn(g, 12);
    expect(power(g.state, "p1", "bear")).toBe(7000);
  });

  it("not without a DON!!", () => {
    expect(canActivate(start(0), "x")).toBe(false);
  });
});

describe("ST22-012 Marco", () => {
  const hunted = (...mine: string[]) =>
    bare("p2")
      .withBoard("p1", [character("x", "ST22-012")])
      .withHand("p1", cards(...mine))
      .withHand("p2", cards(`k1:${KO5}`, `k2:${KO5}`, "deck:OP17-046"))
      .build();
  const shoot = (g: Game, id: string) => {
    play(g, id);
    if (offers(g).includes("opponent")) take(g, "opponent");
    choose(g, "x");
  };

  it("trashes a card from the hand instead of being K.O.'d by an opposing effect, once per turn", () => {
    const g = hunted("h1:FIX-001", "h2:FIX-001");
    shoot(g, "k1");
    expect(g.player).toBe("p1");
    take(g, saver(g)!);
    choose(g, "h2");
    expect(board(g, "p1")).toEqual(["x"]);
    expect(trash(g, "p1")).toEqual(["h2"]);
    shoot(g, "k2");
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h1"]);
  });

  it("may be refused, and that does not save it", () => {
    const g = hunted("h1:FIX-001");
    shoot(g, "k1");
    refuse(g);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(hand(g, "p1")).toEqual(["h1"]);
  });

  it("not with an empty hand, and not against something else than a K.O.", () => {
    const g = hunted();
    shoot(g, "k1");
    expect(trash(g, "p1")).toEqual(["x"]);
    const b = hunted("h1:FIX-001");
    shoot(b, "deck");
    expect(saver(b)).toBeUndefined();
    expect(deck(b, "p1").at(-1)).toBe("x");
  });

  it("not in battle", () => {
    const g = bare("p2")
      .withBoard("p1", [character("x", "ST22-012", REST)])
      .withHand("p1", cards("h1:FIX-001"))
      .withBoard("p2", [character("atk", "P-061")])
      .build();
    strike(g, "atk", "x");
    expect(saver(g)).toBeUndefined();
    expect(trash(g, "p1")).toEqual(["x"]);
  });

  it("not against the player's own effect", () => {
    const g = bare()
      .withBoard("p1", [
        character("boss", "OP08-119"),
        character("x", "ST22-012"),
      ])
      .withHand("p1", cards("h1:FIX-001"))
      .build();
    attack(g, "boss", "p2-leader");
    accept(g);
    pay(g, 10);
    expect(saver(g)).toBeUndefined();
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(hand(g, "p1")).toEqual(["h1"]);
  });

  it.each([
    ["the type", "ST13-004", 6000],
    ["a type that includes it", "OP16-016", 6000],
    ["an Event of the type", "OP16-019", 6000],
    ["another type", "FIX-002", 5000],
  ])("attacking, reveals %s: %s", (_what, top, result) => {
    const g = bare()
      .withBoard("p1", [character("x", "ST22-012")])
      .withDeckTop("p1", cards(`top:${top}`))
      .build();
    attack(g, "x", "p2-leader");
    finish(g);
    expect(power(g.state, "p1", "x")).toBe(result);
    expect(deck(g, "p1")[0]).toBe("top");
    expect(hand(g, "p1")).toEqual([]);
    over(g);
    untilTurn(g, 12);
    expect(power(g.state, "p1", "x")).toBe(result);
    untilTurn(g, 13);
    expect(power(g.state, "p1", "x")).toBe(5000);
  });
});

describe("EB01-004 Koza", () => {
  const start = () =>
    bare()
      .withBoard("p1", [
        character("x", "EB01-004"),
        character("own", "FIX-001"),
      ])
      .withBoard("p2", [character("a", "P-061"), character("b", "FIX-002")]);

  it("the active Leader pays 5000 power: one opposing Character loses 3000, for the turn", () => {
    const g = start().build();
    attack(g, "x", "p2-leader");
    expect(canDecline(g)).toBe(true);
    accept(g);
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(power(g.state, "p1", "p1-leader")).toBe(0);
    expect(g.state.players.p1.leaderRested).toBe(false);
    expect(power(g.state, "p2", "a")).toBe(7000);
    over(g);
    expect(power(g.state, "p2", "a")).toBe(7000);
    untilTurn(g, 12);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
    expect(power(g.state, "p2", "a")).toBe(10000);
  });

  it("may be refused", () => {
    const g = start().build();
    attack(g, "x", "p2-leader");
    decline(g);
    finish(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
    expect(power(g.state, "p2", "a")).toBe(10000);
  });

  it("a rested Leader cannot pay", () => {
    const g = start().withRestedLeader("p1").build();
    attack(g, "x", "p2-leader");
    expect(offers(g)).toEqual([]);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });
});

describe("ST37-012 Chaka & Pell", () => {
  it("attacks the turn it is played", () => {
    const g = bare().withHand("p1", cards("x:ST37-012")).build();
    play(g, "x");
    expect(canAttack(g, "x", "p2-leader")).toBe(true);
  });

  const start = (leader = "OP18-001", mine = {}, ...inHand: string[]) =>
    bare("p2")
      .withLeader("p1", leader)
      .withBoard("p1", [
        character("x", "ST37-012", mine),
        character("wall", BLOCKER),
      ])
      .withBoard("p2", [character("a", "P-061"), character("b", "P-061")])
      .withHand(
        "p1",
        cards(...(inHand.length > 0 ? inHand : ["h1:FIX-001", "h2:FIX-001"])),
      )
      .build();
  const goal = (g: Game) => g.state.activeAttack!.targetInstanceId;

  it.each([[{}], [REST]])(
    "takes over the attack for a card from the hand, active or rested, once per turn (%j)",
    (mine) => {
      const g = start("OP18-001", { ...mine, ...plus(9000) });
      attack(g, "a", "p1-leader");
      expect(g.player).toBe("p1");
      expect(canDecline(g)).toBe(true);
      accept(g);
      choose(g, "h1");
      expect(trash(g, "p1")).toEqual(["h1"]);
      expect(goal(g)).toBe("x");
      expect(canBlock(g, "wall")).toBe(true);
      over(g);
      expect(board(g, "p1")).toContain("x");
      attack(g, "b", "p1-leader");
      expect(offers(g)).toEqual([]);
      expect(goal(g)).toBe("p1-leader");
    },
  );

  it("refused at the first attack, it is there for the second", () => {
    const g = start();
    attack(g, "a", "p1-leader");
    decline(g);
    over(g);
    expect(life(g, "p1")).toHaveLength(2);
    attack(g, "b", "p1-leader");
    accept(g);
    choose(g, "h1");
    expect(goal(g)).toBe("x");
  });

  it("the attack stays where it was without an Alabasta Leader", () => {
    const g = start("FIX-LEADER-R");
    attack(g, "a", "p1-leader");
    yes(g);
    expect(goal(g)).toBe("p1-leader");
  });

  it("not in the player's own attack", () => {
    const g = bare()
      .withLeader("p1", "EB03-001")
      .withBoard("p1", [character("x", "ST37-012")])
      .withHand("p1", cards("h1:FIX-001"))
      .build();
    attack(g, "p1-leader", "p2-leader");
    expect(offers(g)).toEqual([]);
  });
});

describe("OP10-052 Bartolomeo", () => {
  it("blocks when active, not when rested", () => {
    for (const mine of [false, true]) {
      const g = bare("p2")
        .withBoard("p1", [character("x", "OP10-052", { rested: mine })])
        .build();
      attack(g, "p2-leader", "p1-leader");
      expect(canBlock(g, "x")).toBe(!mine);
      if (mine) continue;
      block(g, "x");
      expect(g.state.activeAttack!.targetInstanceId).toBe("x");
      expect(isRested(g, "p1", "x")).toBe(true);
    }
  });

  const start = () => {
    const g = bare()
      .withHand("p1", cards("x:OP10-052"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [character("c1", "FIX-001"), character("c2", "FIX-002")])
      .build();
    play(g, "x");
    return g;
  };

  it("on play a Character up to cost 1 of either player goes below its owner's deck", () => {
    const g = start();
    expect(targets(g)).toEqual(["c1", "own"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c1");
    expect(deck(g, "p2").at(-1)).toBe("c1");
    const h = start();
    take(h, "own");
    expect(deck(h, "p1").at(-1)).toBe("own");
    expect(board(h, "p2")).toHaveLength(2);
  });
});

describe("OP16-052 Monkey.D.Luffy", () => {
  const start = (split: Parameters<typeof dons>[2], mine = {}) =>
    dons(
      bare()
        .withBoard("p1", [
          character("x", "OP16-052", mine),
          character("own", "FIX-001"),
        ])
        .withBoard("p2", [character("foe", "FIX-001")]),
      "p1",
      split,
    ).build();

  it("gives one rested DON!! to the Leader or a Character, once per turn", () => {
    const g = start({ active: 2, rested: 2 }, NEW);
    activate(g, "x");
    expect(targets(g)).toEqual(["own", "p1-leader", "x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "own");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
    expect(power(g.state, "p1", "own")).toBe(3000);
    expect(canActivate(g, "x")).toBe(false);
  });

  it("the Leader can have it", () => {
    const g = start({ rested: 1 });
    activate(g, "x");
    take(g, "p1-leader");
    expect(g.state.players.p1.leaderAttachedDon).toHaveLength(1);
    expect(rested(g, "p1")).toBe(0);
  });

  it("active DON!! are never given", () => {
    const g = start({ active: 3 });
    tryIt(g, "x");
    expect(active(g, "p1")).toBe(3);
    expect(power(g.state, "p1", "x")).toBe(3000);
  });
});

describe("OP17-071 Who's.Who", () => {
  const foes = [
    character("a", "FIX-001"),
    character("b", "FIX-002"),
    character("c", "FIX-002"),
    character("c3", "OP18-035"),
  ];
  const start = () => {
    const g = bare()
      .withHand("p1", cards("x:OP17-071"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", foes)
      .build();
    play(g, "x");
    return g;
  };

  it("one DON!! returned: K.O. of two Characters up to cost 2", () => {
    const g = start();
    accept(g);
    pay(g, 1);
    expect(field(g, "p1")).toBe(9);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    expect(targets(g)).toEqual(["b", "c"]);
    take(g, "c");
    finish(g);
    expect(trash(g, "p2").sort()).toEqual(["a", "c"]);
    expect(board(g, "p2")).toEqual(["b", "c3"]);
  });

  it("one is enough", () => {
    const g = start();
    accept(g);
    pay(g, 1);
    take(g, "b");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(trash(g, "p2")).toEqual(["b"]);
  });

  it("the DON!! may be kept", () => {
    const g = start();
    decline(g);
    finish(g);
    expect(field(g, "p1")).toBe(10);
    expect(board(g, "p2")).toHaveLength(4);
  });

  it("[Trigger]: is played, and then its own effect is offered", () => {
    const g = hit(onTop("OP17-071").withBoard("p2", foes).build());
    trigger(g);
    expect(names(g.state.players.p1.board)).toEqual(["OP17-071"]);
    accept(g);
    pay(g, 1);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "b");
    finish(g);
    expect(trash(g, "p2")).toEqual(["b"]);
    expect(field(g, "p1")).toBe(9);
  });
});

describe("OP17-071 Who's.Who without DON!!", () => {
  it("[Trigger]: is played, but cannot pay for its own effect", () => {
    const g = dons(
      onTop("OP17-071").withBoard("p2", [character("a", "FIX-001")]),
      "p1",
      {},
    ).build();
    hit(g);
    trigger(g);
    yes(g);
    expect(names(g.state.players.p1.board)).toEqual(["OP17-071"]);
    expect(board(g, "p2")).toEqual(["a"]);
  });
});

describe("OP09-045 Cabaji", () => {
  const start = (
    mine: string[],
    leader = "FIX-LEADER-R",
    theirs: string[] = [],
  ) =>
    bare("p2")
      .withLeader("p1", leader)
      .withBoard("p1", [
        character("x", "OP09-045", REST),
        ...mine.map((n, i) => character(`m${i}`, n)),
      ])
      .withBoard("p2", [
        character("atk", "P-061"),
        ...theirs.map((n, i) => character(`f${i}`, n)),
      ])
      .withHand("p2", cards(`k:${KO5}`))
      .build();

  it.each([
    ["Buggy", ["ST17-003"], "FIX-LEADER-R", [], true],
    ["Mohji", ["OP15-018"], "FIX-LEADER-R", [], true],
    ["nobody", [], "FIX-LEADER-R", [], false],
    ["a Buggy Leader", [], "OP09-042", [], false],
    ["the opponent's Buggy", [], "FIX-LEADER-R", ["ST17-003"], false],
    ["another Cross Guild Character", ["OP09-055"], "FIX-LEADER-R", [], false],
  ])("losing a battle next to %s", (_who, mine, leader, theirs, safe) => {
    const g = start(mine, leader, theirs);
    attack(g, "atk", "x");
    over(g);
    expect(board(g, "p1").includes("x")).toBe(safe);
  });

  it("an effect still K.O.s it", () => {
    const g = start(["ST17-003"]);
    play(g, "k");
    choose(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
  });

  it("the pair [Mohji & Cabaji] is not [Mohji]", () => {
    const g = start(["OP12-055"]);
    attack(g, "atk", "x");
    over(g);
    expect(board(g, "p1")).not.toContain("x");
  });
});

describe("EB04-031 King", () => {
  const hunted = (split: Parameters<typeof dons>[2]) =>
    dons(
      bare("p2")
        .withBoard("p1", [character("x", "EB04-031", REST)])
        .withBoard("p2", [character("atk", "P-061")])
        .withHand("p2", cards(`k:${KO_ANY}`)),
      "p1",
      split,
    ).build();

  it("returns a DON!! instead of being K.O.'d, by effect and then in battle, in the same turn", () => {
    const g = hunted({ active: 2, rested: 1 });
    play(g, "k");
    choose(g, "x");
    expect(g.player).toBe("p1");
    take(g, saver(g)!);
    pay(g, 1);
    expect(board(g, "p1")).toEqual(["x"]);
    expect(field(g, "p1")).toBe(2);
    strike(g, "atk", "x");
    take(g, saver(g)!);
    pay(g, 1);
    over(g);
    expect(board(g, "p1")).toEqual(["x"]);
    expect(field(g, "p1")).toBe(1);
  });

  it("a given DON!! pays too", () => {
    const g = hunted({ on: { x: 1 } });
    play(g, "k");
    choose(g, "x");
    take(g, saver(g)!);
    pay(g, 1);
    expect(board(g, "p1")).toEqual(["x"]);
    expect(field(g, "p1")).toBe(0);
  });

  it("does not cover a trip below the deck", () => {
    const g = dons(
      bare("p2")
        .withBoard("p1", [character("x", "EB04-031")])
        .withHand("p2", cards("tiger:OP06-058")),
      "p1",
      { active: 5 },
    ).build();
    play(g, "tiger");
    choose(g, "x");
    finish(g);
    expect(deck(g, "p1").at(-1)).toBe("x");
    expect(field(g, "p1")).toBe(5);
  });

  it("may be refused, and is not there without DON!!", () => {
    const g = hunted({ active: 1 });
    play(g, "k");
    choose(g, "x");
    refuse(g);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(field(g, "p1")).toBe(1);
    const poor = hunted({});
    play(poor, "k");
    choose(poor, "x");
    expect(trash(poor, "p1")).toEqual(["x"]);
  });

  it("covers the player's own K.O. effect as well", () => {
    const g = bare()
      .withBoard("p1", [
        character("boss", "OP08-119"),
        character("x", "EB04-031"),
      ])
      .withState((s) => {
        // An eleventh DON!!, left over after the ten of the attack.
        s.players.p1.activeDon.push("p1-don-extra");
      })
      .allowPartialState({ exactDonCount: false })
      .build();
    attack(g, "boss", "p2-leader");
    accept(g);
    pay(g, 10);
    expect(saver(g)).toBeDefined();
    take(g, saver(g)!);
    pay(g, 1);
    expect(board(g, "p1")).toEqual(["boss", "x"]);
    expect(field(g, "p1")).toBe(0);
  });

  const ramp = (
    leader: string,
    split: Parameters<typeof dons>[2],
    mine: string[] = [],
    theirs: string[] = [],
  ) =>
    dons(
      bare()
        .withLeader("p1", leader)
        .withBoard("p1", [
          character("x", "EB04-031", NEW),
          ...mine.map((n, i) => character(`m${i}`, n)),
        ])
        .withBoard(
          "p2",
          theirs.map((n, i) => character(`f${i}`, n)),
        ),
      "p1",
      split,
    ).build();

  it("adds one active and one rested DON!!, once per turn", () => {
    const g = ramp("OP17-058", { active: 3, rested: 2 });
    tryIt(g, "x");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 3]);
    expect(isRested(g, "p1", "x")).toBe(false);
    expect(canActivate(g, "x")).toBe(false);
  });

  it("a single DON!! left in the DON!! deck comes active", () => {
    const g = ramp("OP17-058", { active: 5, rested: 4 });
    tryIt(g, "x");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([6, 4]);
  });

  it("not next to another King Character, but the Leader King and the opponent's one do not matter", () => {
    const g = ramp("OP17-058", { active: 3 }, ["OP17-064"]);
    tryIt(g, "x");
    expect(field(g, "p1")).toBe(3);
    const twin = ramp("OP17-058", { active: 3 }, ["EB04-031"]);
    tryIt(twin, "x");
    expect(field(twin, "p1")).toBe(3);
    const fine = ramp("OP08-057", { active: 3 }, [], ["EB04-031"]);
    tryIt(fine, "x");
    expect(field(fine, "p1")).toBe(5);
  });

  it("not with another Leader", () => {
    const g = ramp("FIX-LEADER-R", { active: 3 });
    tryIt(g, "x");
    expect(field(g, "p1")).toBe(3);
  });
});

describe("OP09-089 Stronger", () => {
  const start = (leader: string, ...mine: string[]) =>
    bare()
      .withLeader("p1", leader)
      .withHand("p1", cards(...mine))
      .withBoard("p1", [
        character("x", "OP09-089", { ...REST, ...NEW }),
        character("own", "FIX-001"),
      ])
      .withBoard("p2", [character("foe", "P-061")])
      .build();

  it("pays with a card from the hand and itself, even rested: draws one, then −2 cost for the turn", () => {
    const g = start("OP09-081", "h1:FIX-001", "h2:FIX-001");
    activate(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["h1", "h2"]);
    take(g, "h2");
    expect(trash(g, "p1").sort()).toEqual(["h2", "x"]);
    expect(hand(g, "p1")).toEqual(["h1", "p1-deck-1"]);
    expect(targets(g)).toEqual(["foe"]);
    expect(canDecline(g)).toBe(true);
    take(g, "foe");
    expect(cost(g.state, "p2", "foe")).toBe(6);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "foe")).toBe(8);
  });

  it("not with an empty hand", () => {
    expect(canActivate(start("OP09-081"), "x")).toBe(false);
  });

  it("with another Leader neither the card nor, by rule 4-10-2, the cost reduction", () => {
    const g = start("FIX-LEADER-R", "h1:FIX-001");
    if (canActivate(g, "x")) {
      activate(g, "x");
      accept(g);
      choose(g, "h1");
      expect(targets(g)).toEqual([]);
    }
    expect(hand(g, "p1")).not.toContain("p1-deck-1");
    expect(cost(g.state, "p2", "foe")).toBe(8);
  });
});

describe("OP13-071 Nekomamushi", () => {
  const start = (split: Parameters<typeof dons>[2]) => {
    const g = dons(
      bare()
        .withHand("p1", cards("x:OP13-071"))
        .withBoard("p1", [character("own", "FIX-001")])
        .withBoard("p2", [
          character("b3000", "EB01-005"),
          character("grown", "FIX-001", plus(5000)),
          character("shrunk", "FIX-002", plus(-3000)),
          character("b4000", "FIX-002"),
        ]),
      "p1",
      split,
    ).build();
    play(g, "x");
    return g;
  };

  it("with 8 DON!! on the field, K.O. up to 3000 printed power", () => {
    const g = start({ active: 3, rested: 4, leader: 1 });
    expect(targets(g)).toEqual(["b3000", "grown"]);
    expect(canDecline(g)).toBe(true);
    take(g, "grown");
    expect(trash(g, "p2")).toEqual(["grown"]);
  });

  it("nothing with 7", () => {
    const g = start({ active: 3, rested: 4 });
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(4);
  });
});

describe("OP13-115 Paper Art Afterimage", () => {
  it("3000 for the battle, then 1000 for the turn to any card when the opponent has 2 Life cards", () => {
    const g = defend("OP13-115", (s) => s.withLife("p2", 2));
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["own", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(targets(g)).toEqual(["own", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "own");
    expect(defense(g)).toBe(8000);
    expect(power(g.state, "p1", "own")).toBe(3000);
    over(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
    expect(power(g.state, "p1", "own")).toBe(3000);
    untilTurn(g, 13);
    expect(power(g.state, "p1", "own")).toBe(2000);
  });

  it("both on the same card", () => {
    const g = defend("OP13-115", (s) => s.withLife("p2", 1));
    counterEvent(g, "e");
    take(g, "p1-leader");
    take(g, "p1-leader");
    expect(defense(g)).toBe(9000);
    over(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(6000);
  });

  it("only the first part when the opponent has 3", () => {
    const g = defend("OP13-115");
    counterEvent(g, "e");
    take(g, "p1-leader");
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(8000);
  });

  it("[Trigger]: draws one", () => {
    const g = hit(onTop("OP13-115").build());
    trigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
});

describe("OP16-030 Trafalgar Law", () => {
  it("one rested opposing Character skips the next Refresh Phase only", () => {
    const g = bare()
      .withHand("p1", cards("x:OP16-030"))
      .withBoard("p1", [character("own", "FIX-001", REST)])
      .withBoard("p2", [
        character("r1", "P-041", REST),
        character("r2", "FIX-001", REST),
        character("up", "FIX-001"),
      ])
      .build();
    play(g, "x");
    expect(targets(g)).toEqual(["r1", "r2"]);
    expect(canDecline(g)).toBe(true);
    take(g, "r1");
    untilTurn(g, 12);
    expect(isRested(g, "p2", "r1")).toBe(true);
    expect(isRested(g, "p2", "r2")).toBe(false);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "r1")).toBe(false);
  });

  it("at the end of the player's turn every green Character up to cost 5 becomes active", () => {
    const g = bare()
      .withRestedLeader("p1")
      .withBoard("p1", [
        character("x", "OP16-030", REST),
        character("g5", "EB01-018", REST),
        character("g1", "ST02-007", REST),
        character("g6", "OP12-025", REST),
        character("red", "EB02-001", REST),
      ])
      .withBoard("p2", [character("foe", "EB01-018", REST)])
      .build();
    untilTurn(g, 12);
    expect(
      ["x", "g5", "g1", "g6", "red"].map((id) => isRested(g, "p1", id)),
    ).toEqual([true, false, false, true, true]);
    expect(g.state.players.p1.leaderRested).toBe(true);
  });

  it("not at the end of the opponent's turn", () => {
    const g = bare("p2")
      .withBoard("p1", [
        character("x", "OP16-030"),
        // Kept out of the refresh of turn 13, so that only Law could set it active.
        character("held", "ST02-007", { ...REST, cannotRefreshUntilTurn: 13 }),
      ])
      .build();
    untilTurn(g, 13);
    expect(isRested(g, "p1", "held")).toBe(true);
    untilTurn(g, 14);
    expect(isRested(g, "p1", "held")).toBe(false);
  });
});

describe("OP07-090 Morgans", () => {
  const start = (...theirs: string[]) => {
    const g = bare()
      .withHand("p1", cards("x:OP07-090", "mine:FIX-001"))
      .withHand("p2", cards(...theirs))
      .build();
    play(g, "x");
    return g;
  };

  it("the opponent chooses a card to trash, then draws one", () => {
    const g = start("a:FIX-001", "b:FIX-002", "c:FIX-002");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["a", "b", "c"]);
    expect(canDecline(g)).toBe(false);
    take(g, "b");
    finish(g);
    expect(trash(g, "p2")).toEqual(["b"]);
    expect(hand(g, "p2")).toEqual(["a", "c", "p2-deck-1"]);
    expect(hand(g, "p1")).toEqual(["mine"]);
    expect(g.player).toBe("p1");
  });

  it("the cards left in the hand are shown, and by Q&A the one drawn afterwards is not", () => {
    const g = start("a:EB01-005", "b:OP18-035", "c:FIX-002");
    take(g, "b");
    const seen = g.events.flatMap((e) =>
      e.type === "card-revealed" ? [e.cardNumber] : [],
    );
    expect(seen.sort()).toEqual(["EB01-005", "FIX-002"]);
  });

  it("with one card, that one; with none, only the draw", () => {
    const g = start("a:FIX-001");
    choose(g, "a");
    finish(g);
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(hand(g, "p2")).toEqual(["p2-deck-1"]);
    const none = start();
    finish(none);
    expect(hand(none, "p2")).toEqual(["p2-deck-1"]);
  });
});

describe("ST13-018 Gum-Gum Jet Spear", () => {
  it("2000 for the battle; a card only without Life cards", () => {
    const g = defend("ST13-018");
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["own", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(defense(g)).toBe(7000);
    expect(hand(g, "p1")).toEqual([]);
    over(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
    const empty = defend("ST13-018", (s) => s.withLife("p1", []));
    counterEvent(empty, "e");
    take(empty, "p1-leader");
    expect(hand(empty, "p1")).toEqual(["p1-deck-1"]);
  });

  const start = (lifeCount: number, ...mine: string[]) =>
    hit(
      onTop("ST13-018", lifeCount)
        .withHand("p1", cards(...mine))
        .build(),
    );

  it.each([
    ["life-top", "p1-l-1", "p1-l-2"],
    ["life-bottom", "p1-l-2", "p1-l-1"],
  ])(
    "[Trigger]: %s to the hand, then a card from the hand on top",
    (end, taken, left) => {
      const g = start(3, "h:FIX-002");
      trigger(g);
      accept(g);
      const pick = offers(g).find(
        (o) => o === end || o === taken || o === end.replace("life-", ""),
      );
      expect(pick).toBeDefined();
      take(g, pick!);
      expect(hand(g, "p1").sort()).toEqual(["h", taken]);
      expect(targets(g)).toEqual(["h", taken].sort());
      expect(canDecline(g)).toBe(true);
      take(g, "h");
      expect(life(g, "p1")).toEqual(["h", left]);
      expect(g.state.players.p1.life[0]!.faceUp ?? false).toBe(false);
      expect(trash(g, "p1")).toEqual(["t"]);
    },
  );

  it("[Trigger]: the card taken may stay in the hand, or go back on top", () => {
    const keep = start(3);
    trigger(keep);
    accept(keep);
    take(keep, offers(keep)[0]!);
    expect(targets(keep)).toEqual(["p1-l-1"]);
    decline(keep);
    expect(hand(keep, "p1")).toEqual(["p1-l-1"]);
    expect(life(keep, "p1")).toEqual(["p1-l-2"]);
    const back = start(3);
    trigger(back);
    accept(back);
    take(back, offers(back)[0]!);
    take(back, "p1-l-1");
    expect(life(back, "p1")).toEqual(["p1-l-1", "p1-l-2"]);
  });

  it("[Trigger]: refused, or no Life card to pay with", () => {
    const g = start(2, "h:FIX-002");
    trigger(g);
    decline(g);
    finish(g);
    expect(life(g, "p1")).toHaveLength(1);
    expect(hand(g, "p1")).toEqual(["h"]);
    const poor = start(1, "h:FIX-002");
    if (canTrigger(poor)) trigger(poor);
    yes(poor);
    expect(life(poor, "p1")).toEqual([]);
    expect(hand(poor, "p1")).toContain("h");
  });
});

describe("EB01-038 Oh Come My Way", () => {
  const start = (leader = "OP18-041", total = 10) =>
    dons(
      bare("p2")
        .withLeader("p1", leader)
        .withHand("p1", cards("e:EB01-038"))
        .withBoard("p1", [
          character("up", BLOCKER),
          character("down", "FIX-001", REST),
        ])
        .withBoard("p2", [character("atk", "P-061")]),
      "p1",
      { active: total },
    ).build();
  const goal = (g: Game) => g.state.activeAttack!.targetInstanceId;

  it("one DON!! returned: the attack moves to a chosen Character, active or rested", () => {
    for (const id of ["up", "down"]) {
      const g = start();
      attack(g, "atk", "p1-leader");
      toCounter(g);
      counterEvent(g, "e");
      accept(g);
      pay(g, 1);
      expect(targets(g)).toEqual(["down", "up"]);
      expect(canDecline(g)).toBe(false);
      take(g, id);
      expect(goal(g)).toBe(id);
      expect(field(g, "p1")).toBe(9);
      expect(canBlock(g, "up")).toBe(false);
      over(g);
      expect(trash(g, "p1")).toContain(id);
      expect(life(g, "p1")).toHaveLength(3);
    }
  });

  it("an attack on a Character can move as well", () => {
    const g = start();
    attack(g, "atk", "down");
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    pay(g, 1);
    choose(g, "up");
    expect(goal(g)).toBe("up");
  });

  it("the DON!! that paid for the Event can be the one returned", () => {
    const g = start("OP18-041", 1);
    attack(g, "atk", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    pay(g, 1);
    take(g, "down");
    expect(goal(g)).toBe("down");
    expect(field(g, "p1")).toBe(0);
  });

  it("the DON!! may be kept: nothing moves", () => {
    const g = start();
    attack(g, "atk", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    decline(g);
    finish(g);
    expect(goal(g)).toBe("p1-leader");
    expect(field(g, "p1")).toBe(10);
  });

  it("nothing moves without a Baroque Works Leader", () => {
    const g = start("FIX-LEADER-R");
    attack(g, "atk", "p1-leader");
    toCounter(g);
    if (canCounter(g, "e")) {
      counterEvent(g, "e");
      yes(g);
    }
    expect(goal(g)).toBe("p1-leader");
  });

  it("[Trigger]: returning a DON!! draws two", () => {
    const g = hit(onTop("EB01-038").build());
    trigger(g);
    accept(g);
    pay(g, 1);
    expect(field(g, "p1")).toBe(9);
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
  });

  it("[Trigger]: nothing drawn without a DON!!", () => {
    const g = dons(onTop("EB01-038"), "p1", {}).build();
    hit(g);
    if (canTrigger(g)) {
      trigger(g);
      yes(g);
    }
    expect(hand(g, "p1").filter((id) => id !== "t")).toEqual([]);
  });
});

describe("OP10-100 Inazuma", () => {
  const start = (given: number) => {
    const g = dons(
      bare()
        .withBoard("p1", [
          character("x", "OP10-100"),
          character("own", "FIX-001"),
        ])
        .withLife("p1", 2)
        .withLife("p2", 3)
        .withBoard("p2", [
          character("c5", "EB01-018"),
          character("c6", "EB01-041"),
          character("c1", "FIX-001"),
        ]),
      "p1",
      { active: 3, on: { x: given } },
    ).build();
    attack(g, "x", "p2-leader");
    return g;
  };

  it("attacking with a DON!!, rests a Character up to the Life total of both", () => {
    const g = start(1);
    expect(targets(g)).toEqual(["c1", "c5"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c5");
    expect(isRested(g, "p2", "c5")).toBe(true);
  });

  it("not without a DON!!", () => {
    expect(offers(start(0))).toEqual([]);
  });

  it.each([
    ["five Life cards left", "OP07-001", 3, true],
    ["six Life cards left", "OP07-001", 4, false],
    ["another Leader", "FIX-LEADER-R", 3, false],
  ])("[Trigger] with %s", (_what, leader, own, played) => {
    const g = hit(onTop("OP10-100", own).withLeader("p1", leader).build());
    if (canTrigger(g)) trigger(g);
    over(g);
    expect(names(g.state.players.p1.board)).toEqual(played ? ["OP10-100"] : []);
  });
});

describe("OP17-033 Lucky.Roux", () => {
  const look = () => {
    const g = bare()
      .withHand("p1", cards("x:OP17-033"))
      .withDeckTop(
        "p1",
        cards("no:FIX-002", "rhp:P-021", "ev:FIX-001", "fourth:OP09-006"),
      )
      .build();
    play(g, "x");
    return g;
  };

  it("looks at three, takes one Red-Haired Pirates card, the rest below the deck", () => {
    const g = look();
    expect(targets(g)).toEqual(["rhp"]);
    expect(canDecline(g)).toBe(true);
    take(g, "rhp");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["rhp"]);
    expect(deck(g, "p1").slice(-2)).toEqual(["ev", "no"]);
    expect(deck(g, "p1")[0]).toBe("fourth");
  });

  it("or none", () => {
    const g = look();
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-3).sort()).toEqual(["ev", "no", "rhp"]);
  });

  const start = () =>
    bare("p2")
      .withBoard("p1", [character("x", "OP17-033", REST)])
      .withBoard("p2", [character("atk", "FIX-002"), character("big", "P-041")])
      .build();

  it("in the opponent's attack, trashes itself to rest the Leader or a Character", () => {
    const g = start();
    attack(g, "atk", "p1-leader");
    expect(g.player).toBe("p1");
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(expect.arrayContaining(["big", "p2-leader"]));
    expect(canDecline(g)).toBe(true);
    take(g, "p2-leader");
    expect(g.state.players.p2.leaderRested).toBe(true);
    expect(g.state.activeAttack).not.toBeNull();
    over(g);
    expect(canAttack(g, "p2-leader")).toBe(false);
    expect(canAttack(g, "big")).toBe(true);
  });

  it("attacked itself, it leaves and the battle ends", () => {
    const g = start();
    attack(g, "atk", "x");
    accept(g);
    take(g, "big");
    expect(isRested(g, "p2", "big")).toBe(true);
    expect(g.state.phase).toBe("main");
    expect(g.state.activeAttack).toBeNull();
    expect(life(g, "p1")).toHaveLength(3);
  });

  it("may stay", () => {
    const g = start();
    attack(g, "atk", "p1-leader");
    decline(g);
    expect(board(g, "p1")).toEqual(["x"]);
    expect(g.state.players.p2.leaderRested).toBe(false);
  });
});

describe("ST13-011 Portgas.D.Ace", () => {
  const start = (lives: number) => {
    const g = bare()
      .withLife("p1", lives)
      .withHand("p1", cards("x:ST13-011"))
      .build();
    play(g, "x");
    finish(g);
    return g;
  };

  it("played with 2 Life cards or less it attacks at once", () => {
    expect(canAttack(start(2), "x", "p2-leader")).toBe(true);
    expect(canAttack(start(0), "x", "p2-leader")).toBe(true);
    expect(canAttack(start(3), "x")).toBe(false);
  });

  it("the Life cards are counted when it is played, not later", () => {
    const g = start(2);
    has(g, "p1", 3);
    expect(canAttack(g, "x")).toBe(true);
    const late = start(3);
    has(late, "p1", 2);
    expect(canAttack(late, "x")).toBe(false);
  });
});

describe("EB04-027 Boa Hancock", () => {
  it("draws two and trashes one, any card", () => {
    const g = bare().withHand("p1", cards("x:EB04-027", "h:FIX-001")).build();
    play(g, "x");
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2"]);
    expect(canDecline(g)).toBe(false);
    take(g, "p1-deck-1");
    expect(hand(g, "p1")).toEqual(["h", "p1-deck-2"]);
    expect(trash(g, "p1")).toEqual(["p1-deck-1"]);
    expect(offers(g)).toEqual([]);
  });

  const start = () =>
    hit(
      onTop("EB04-027")
        .withHand(
          "p1",
          cards(
            "yes5:OP12-109",
            "yes0:OP15-106",
            "p6:OP09-105",
            "plain:FIX-001",
            "ev:OP09-115",
          ),
        )
        .build(),
    );

  it("[Trigger]: plays a Character up to 5000 power with a [Trigger] from the hand", () => {
    const g = start();
    expect(triggerTargets(g)).toEqual(["yes0", "yes5"]);
    triggerOn(g, "yes5");
    expect(names(g.state.players.p1.board)).toEqual(["OP12-109"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(false);
    expect(active(g, "p1")).toBe(10);
    expect(trash(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: or none", () => {
    const g = start();
    triggerTargets(g);
    over(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP14-036 Strive to Surpass me, Roronoa Zoro!!!", () => {
  const start = (split: Parameters<typeof dons>[2], tired = false) =>
    defend("OP14-036", (s) => {
      let setup = s
        .withStage("p1", {
          instanceId: "st",
          cardNumber: "FIX-STAGE-ZOU",
          rested: tired,
        })
        .withBoard("p1", [character("own", "FIX-001", { rested: tired })]);
      if (tired) setup = setup.withRestedLeader("p1");
      return dons(setup, "p1", split);
    });

  it("the Leader, a Character, the Stage or a DON!! can be rested", () => {
    const g = start({ active: 2 });
    counterEvent(g, "e");
    accept(g);
    expect(targets(g)).toEqual(
      expect.arrayContaining(["own", "p1-leader", "st"]),
    );
    expect(targets(g).filter((t) => /don/i.test(t)).length).toBeGreaterThan(0);
  });

  it("4000 for the battle to the Leader or a Character", () => {
    const g = start({ active: 1 });
    counterEvent(g, "e");
    accept(g);
    take(g, "own");
    expect(isRested(g, "p1", "own")).toBe(true);
    expect(targets(g)).toEqual(["own", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(defense(g)).toBe(9000);
    over(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("a DON!! alone can pay, over the cost of the Event", () => {
    const g = start({ active: 2 }, true);
    counterEvent(g, "e");
    yes(g);
    expect(active(g, "p1")).toBe(0);
    expect(rested(g, "p1")).toBe(2);
  });

  it("no power when refused, or when nothing active is left", () => {
    const g = start({ active: 2 });
    counterEvent(g, "e");
    decline(g);
    finish(g);
    expect(defense(g)).toBe(5000);
    expect(isRested(g, "p1", "own")).toBe(false);
    const poor = start({ active: 1 }, true);
    if (canCounter(poor, "e")) {
      counterEvent(poor, "e");
      yes(poor);
    }
    expect(defense(poor)).toBe(5000);
  });

  it("[Trigger]: rests one card, then an opposing Character up to 7000 printed power", () => {
    const g = hit(
      onTop("OP14-036")
        .withBoard("p1", [character("own", "FIX-001")])
        .withBoard("p2", [
          character("b7", "EB01-018"),
          character("b8", "EB01-041"),
          character("grown", "FIX-001", plus(9000)),
          character("shrunk", "P-061", plus(-5000)),
        ])
        .build(),
    );
    trigger(g);
    expect(canDecline(g)).toBe(true);
    accept(g);
    take(g, "own");
    expect(isRested(g, "p1", "own")).toBe(true);
    expect(targets(g)).toEqual(["b7", "grown"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b7");
    expect(isRested(g, "p2", "b7")).toBe(true);
  });
});

describe("OP10-018 Ten-Layer Igloo", () => {
  it("3000 for the battle, then −2000 for the turn to the opponent's Leader or a Character", () => {
    const g = defend("OP10-018");
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["own", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(targets(g)).toEqual(["atk", "p2-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "atk");
    expect(defense(g)).toBe(8000);
    expect(power(g.state, "p2", "atk")).toBe(8000);
    over(g);
    expect(life(g, "p1")).toHaveLength(2);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
    expect(power(g.state, "p2", "atk")).toBe(8000);
    untilTurn(g, 13);
    expect(power(g.state, "p2", "atk")).toBe(10000);
  });

  it("the reduction comes even when the first part is given up", () => {
    const g = defend("OP10-018");
    counterEvent(g, "e");
    decline(g);
    take(g, "p2-leader");
    expect(power(g.state, "p2", "p2-leader")).toBe(3000);
  });

  it("[Trigger]: 1000 for the turn", () => {
    const g = hit(
      onTop("OP10-018")
        .withBoard("p1", [character("own", "FIX-001")])
        .build(),
    );
    expect(triggerTargets(g)).toEqual(["own", "p1-leader"]);
    triggerOn(g, "p1-leader");
    expect(power(g.state, "p1", "p1-leader")).toBe(6000);
    untilTurn(g, 13);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });
});

describe("OP09-041 Soul Franky Swing Arm Boxing Solid", () => {
  const start = (leader: string, tired: number) =>
    defend("OP09-041", (s) =>
      s.withLeader("p1", leader).withBoard(
        "p1",
        [0, 1, 2].map((i) =>
          character(`r${i}`, i === 0 ? BLOCKER : "FIX-001", {
            rested: i < tired,
          }),
        ),
      ),
    );

  it("2000 for the battle, then two rested Characters become active", () => {
    const g = start("OP09-022", 3);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["p1-leader", "r0", "r1", "r2"]);
    take(g, "p1-leader");
    expect(targets(g)).toEqual(["r0", "r1", "r2"]);
    expect(canDecline(g)).toBe(true);
    choose(g, "r0", "r2");
    finish(g);
    expect(["r0", "r1", "r2"].map((id) => isRested(g, "p1", id))).toEqual([
      false,
      true,
      false,
    ]);
    expect(defense(g)).toBe(7000);
    expect(canBlock(g, "r0")).toBe(false);
  });

  it.each([
    ["one rested Character", "OP09-022", 1],
    ["another Leader", "FIX-LEADER-R", 3],
  ])("only the power with %s", (_what, leader, tired) => {
    const g = start(leader, tired);
    counterEvent(g, "e");
    take(g, "p1-leader");
    expect(offers(g)).toEqual([]);
    expect(isRested(g, "p1", "r0")).toBe(true);
    expect(defense(g)).toBe(7000);
  });

  it("[Trigger]: rests an opposing Character up to cost 4", () => {
    const g = hit(
      onTop("OP09-041")
        .withBoard("p1", [character("own", "FIX-001")])
        .withBoard("p2", [
          character("c4", "OP07-027"),
          character("c5", "EB01-018"),
        ])
        .build(),
    );
    expect(triggerTargets(g)).toEqual(["c4"]);
    triggerOn(g, "c4");
    expect(isRested(g, "p2", "c4")).toBe(true);
  });
});

describe("OP08-084 Jack", () => {
  it("costs 7 from the hand and 11 on the field", () => {
    const g = dons(bare().withHand("p1", cards("x:OP08-084")), "p1", {
      active: 7,
    }).build();
    expect(canPlay(g, "x")).toBe(true);
    play(g, "x");
    expect(active(g, "p1")).toBe(0);
    expect(cost(g.state, "p1", "x")).toBe(11);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "x")).toBe(11);
  });

  const start = (mine = {}) =>
    bare()
      .withBoard("p1", [
        character("x", "OP08-084", mine),
        character("own", "FIX-001"),
      ])
      .withHand("p1", cards("h:FIX-001"))
      .withBoard("p2", [
        character("c3", "OP18-035"),
        character("c4", "OP07-027"),
      ])
      .build();

  it("rests itself: draws one, trashes one, then K.O. up to cost 3", () => {
    const g = start(NEW);
    activate(g, "x");
    accept(g);
    expect(isRested(g, "p1", "x")).toBe(true);
    expect(targets(g)).toEqual(["h", "p1-deck-1"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(targets(g)).toEqual(["c3"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c3");
    expect(trash(g, "p2")).toEqual(["c3"]);
    expect(canActivate(g, "x")).toBe(false);
  });

  it("not while rested", () => {
    expect(canActivate(start(REST), "x")).toBe(false);
  });
});

describe("OP08-076 It's to Die For...", () => {
  const start = (
    foe: string | null,
    extra = {},
    split: Parameters<typeof dons>[2] = { active: 3, rested: 1 },
  ) => {
    const g = dons(
      bare()
        .withHand("p1", cards("e:OP08-076"))
        .withBoard("p1", [character("own", "P-061")])
        .withBoard("p2", foe ? [character("f", foe, extra)] : [])
        .withState((s) => {
          s.players.p2.leaderPowerModifiers = [
            { amount: 3000, expiresAtTurn: 99 },
          ];
        }),
      "p1",
      split,
    ).build();
    play(g, "e");
    yes(g);
    return g;
  };

  it.each([
    ["a 6000 power Character", "OP07-027", {}, 2],
    ["a Character brought to 6000", "OP12-109", plus(1000), 2],
    ["a Character brought below 6000", "OP07-027", plus(-1000), 1],
    ["5000 power", "OP12-109", {}, 1],
    ["no Character", null, {}, 1],
  ])("adds active DON!! against %s", (_what, foe, extra, added) => {
    const g = start(foe, extra);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([added, 4]);
  });

  it("only one when one is left in the DON!! deck", () => {
    const g = start("OP07-027", {}, { active: 9 });
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([7, 3]);
  });

  it("[Trigger]: one active DON!!", () => {
    const g = dons(
      onTop("OP08-076").withBoard("p2", [character("big", "P-061")]),
      "p1",
      { rested: 4 },
    ).build();
    hit(g);
    trigger(g);
    yes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
  });
});

describe("EB01-014 Sanji", () => {
  const sanji = (split: Parameters<typeof dons>[2], turn: PlayerId = "p1") => {
    const g = dons(
      bare(turn).withBoard("p1", [
        character("x", "EB01-014"),
        character("own", "FIX-001"),
      ]),
      "p1",
      split,
    ).build();
    return power(g.state, "p1", "x");
  };

  it.each([
    [2, 6000],
    [3, 7000],
    [5, 7000],
    [6, 8000],
    [9, 9000],
  ])("with its DON!! and %i rested ones: %i", (down, result) => {
    expect(sanji({ rested: down, on: { x: 1 } })).toBe(result);
  });

  it("active and given DON!! do not count as rested", () => {
    expect(
      sanji({ active: 4, rested: 2, leader: 1, on: { x: 2, own: 1 } }),
    ).toBe(7000);
  });

  it("nothing without a DON!! given to it, nor in the opponent's turn", () => {
    expect(sanji({ rested: 9, leader: 1 })).toBe(5000);
    expect(sanji({ rested: 9, on: { x: 1 } }, "p2")).toBe(5000);
  });
});

describe("ST29-003 Kaku", () => {
  it.each([
    [3, 3, 6000],
    [2, 3, 6000],
    [4, 3, 5000],
    [0, 0, 6000],
  ])("own Life %i against %i: %i power in both turns", (own, foe, result) => {
    for (const turn of ["p1", "p2"] as const) {
      const g = bare(turn)
        .withBoard("p1", [character("x", "ST29-003")])
        .withLife("p1", own)
        .withLife("p2", foe)
        .build();
      expect(power(g.state, "p1", "x")).toBe(result);
    }
  });

  it("[Trigger]: K.O. up to cost 3", () => {
    const g = hit(
      onTop("ST29-003")
        .withBoard("p1", [character("own", "FIX-001")])
        .withBoard("p2", [
          character("c3", "OP18-035"),
          character("c4", "OP07-027"),
        ])
        .build(),
    );
    expect(triggerTargets(g)).toEqual(["c3"]);
    triggerOn(g, "c3");
    expect(trash(g, "p2")).toEqual(["c3"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP05-057 Hound Blaze", () => {
  const start = () => {
    const g = bare()
      .withHand("p1", cards("e:OP05-057"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [
        character("c2", "FIX-002"),
        character("c3", "OP18-035"),
      ])
      .build();
    play(g, "e");
    return g;
  };

  it("3000 for the turn, then a Character up to cost 2 of either player below the deck", () => {
    const g = start();
    expect(targets(g)).toEqual(["own", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(power(g.state, "p1", "p1-leader")).toBe(8000);
    expect(targets(g)).toEqual(["c2", "own"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c2");
    expect(deck(g, "p2").at(-1)).toBe("c2");
    untilTurn(g, 12);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("the second part does not need the first, and can hit the player's own Character", () => {
    const g = start();
    decline(g);
    take(g, "own");
    expect(deck(g, "p1").at(-1)).toBe("own");
  });

  it("[Trigger]: a Character up to cost 3 of either player goes back to its owner's hand", () => {
    for (const [id, owner] of [
      ["c3", "p2"],
      ["own", "p1"],
    ] as const) {
      const g = hit(
        onTop("OP05-057")
          .withBoard("p1", [character("own", "FIX-001")])
          .withBoard("p2", [
            character("c3", "OP18-035"),
            character("c4", "OP07-027"),
          ])
          .build(),
      );
      expect(triggerTargets(g)).toEqual(["c3", "own"]);
      triggerOn(g, id);
      expect(hand(g, owner)).toEqual([id]);
      expect(board(g, owner)).not.toContain(id);
    }
  });
});

describe("ST20-003 Charlotte Brulee", () => {
  const start = (own = 3, foe = 3) =>
    hit(
      onTop("ST20-003", own)
        .withLife("p2", copies(foe, "FIX-002", "q"))
        .build(),
    );

  it.each([
    ["own-life", "top", ["p1-l-1", "p1-l-2"], ["q-1", "q-2", "q-3"]],
    ["own-life", "bottom", ["p1-l-2", "p1-l-1"], ["q-1", "q-2", "q-3"]],
    ["opponent-life", "top", ["p1-l-1", "p1-l-2"], ["q-1", "q-2", "q-3"]],
    ["opponent-life", "bottom", ["p1-l-1", "p1-l-2"], ["q-2", "q-3", "q-1"]],
  ])(
    "[Trigger]: %s, put at the %s, and she goes to the hand",
    (side, end, mine, theirs) => {
      const g = start();
      trigger(g);
      expect(g.player).toBe("p1");
      take(g, side);
      expect(targets(g)).toEqual(["bottom", "top"]);
      take(g, end);
      expect(life(g, "p1")).toEqual(mine);
      expect(life(g, "p2")).toEqual(theirs);
      expect(hand(g, "p1")).toEqual(["t"]);
      expect(trash(g, "p1")).toEqual([]);
    },
  );

  it("[Trigger]: looking at no card is allowed, and she still goes to the hand", () => {
    const g = start();
    trigger(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(hand(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: with no Life card left on the player's side, the opponent's one or nothing", () => {
    const g = start(1);
    trigger(g);
    if (offers(g).includes("own-life")) {
      take(g, "own-life");
      yes(g);
    } else yes(g);
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(life(g, "p1")).toEqual([]);
    expect(life(g, "p2")).toHaveLength(3);
  });

  it("without the [Trigger] she simply goes to the hand", () => {
    const g = start();
    over(g);
    expect(hand(g, "p1")).toEqual(["t"]);
  });
});
