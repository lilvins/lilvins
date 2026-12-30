// Referee tests, batch C: the Spandam (OP18-079) deck. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import { character, copies, type Game } from "../support/index.js";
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
const SPANDAM = "OP18-079";
const CP9 = () => bare().withLeader("p1", SPANDAM);
/** p1's Life starts with the card under test; p2 attacks with its Character `atk`. */
const onTop = (number: string, leader = SPANDAM) =>
  bare("p2")
    .withLeader("p1", leader)
    .withLife("p1", lifeOf("p1", 3, `t:${number}`));
const newInHand = (g: Game) => hand(g, "p1").filter((id) => id !== "t");
/** For "add up to 1 card from the top of ...": takes the single card on offer. */
const takeTop = (g: Game) => {
  const top = targets(g);
  if (top.length > 0) take(g, top[0]!);
};

/** Kaku, Jabra, Lucci and Ten Finger Pistol share their [Trigger], up to the cost. */
const bottomTrigger = (number: string, limit: 7 | 8) => {
  const start = (leader = SPANDAM) =>
    onTop(number, leader)
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [
        character("atk", "P-041"),
        character("c7", "P-021"),
        character("c8", "P-061"),
        character("c9", "OP14-112"),
      ])
      .build();

  it(`[Trigger]: draws, then any player's Character up to cost ${limit} goes below its owner's deck`, () => {
    const g = start();
    strike(g, "atk", "p1-leader");
    expect(triggerTargets(g)).toEqual(
      limit === 8 ? ["c7", "c8", "own"] : ["c7", "own"],
    );
    expect(canDecline(g)).toBe(true);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    triggerOn(g, "c7");
    expect(deck(g, "p2").at(-1)).toBe("c7");
    expect(board(g, "p2")).not.toContain("c7");
    expect(trash(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: the player's own Character goes below their own deck", () => {
    const g = start();
    strike(g, "atk", "p1-leader");
    triggerTargets(g);
    triggerOn(g, "own");
    expect(deck(g, "p1").at(-1)).toBe("own");
  });

  it("[Trigger]: nothing without a CP Leader", () => {
    const g = start("FIX-LEADER-R");
    strike(g, "atk", "p1-leader");
    if (canTrigger(g)) {
      triggerTargets(g);
      finish(g);
    }
    expect(newInHand(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(4);
    expect(board(g, "p1")).toEqual(["own"]);
  });
};

describe("OP18-079 Spandam", () => {
  const start = (split: Parameters<typeof dons>[2], ...myHand: string[]) =>
    dons(
      CP9()
        .withHand("p1", cards(...myHand))
        .withDeckTop("p1", cards("top:FIX-002")),
      "p1",
      split,
    );

  it("two DON!!, the Leader rested and a CP card trashed: one Life card", () => {
    const g = start({ active: 2, rested: 8 }, "cp:OP18-110").build();
    activate(g, "p1-leader");
    accept(g);
    choose(g, "cp");
    expect(canDecline(g)).toBe(true);
    takeTop(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 10]);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(trash(g, "p1")).toEqual(["cp"]);
    expect(life(g, "p1")[0]).toBe("top");
    expect(life(g, "p1")).toHaveLength(4);
    expect(g.state.players.p1.life[0]?.faceUp ?? false).toBe(false);
    expect(canActivate(g, "p1-leader")).toBe(false);
  });

  it("any type including CP pays, whatever the card category", () => {
    const g = start(
      { active: 10 },
      "cp9:OP18-113",
      "cp6:OP18-102",
      "cp0:OP07-093",
      "event:OP18-116",
      "call:OP18-117",
      "navy:OP18-098",
      "fix:FIX-001",
    ).build();
    activate(g, "p1-leader");
    accept(g);
    expect(targets(g)).toEqual(["call", "cp0", "cp6", "cp9", "event"]);
  });

  it("not with one DON!!, a rested Leader or no CP card", () => {
    const poor = start({ active: 1, rested: 9 }, "cp:OP18-110").build();
    expect(canActivate(poor, "p1-leader")).toBe(false);
    const tired = start({ active: 10 }, "cp:OP18-110")
      .withRestedLeader("p1")
      .build();
    expect(canActivate(tired, "p1-leader")).toBe(false);
    const none = start({ active: 10 }, "navy:OP18-098").build();
    expect(canActivate(none, "p1-leader")).toBe(false);
  });
});

describe("OP18-098 Onigumo", () => {
  it("cannot be blocked, unlike another attacker", () => {
    const g = bare()
      .withBoard("p1", [
        character("x", "OP18-098"),
        character("other", "OP18-104"),
      ])
      .withBoard("p2", [character("wall", "OP18-112")])
      .build();
    attack(g, "x", "p2-leader");
    expect(canBlock(g, "wall")).toBe(false);
    noDefense(g);
    expect(life(g, "p2")).toHaveLength(2);
    attack(g, "other", "p2-leader");
    expect(canBlock(g, "wall")).toBe(true);
  });

  it("cannot attack on the turn it is played", () => {
    const g = bare().withHand("p1", cards("x:OP18-098")).build();
    play(g, "x");
    expect(active(g, "p1")).toBe(3);
    expect(canAttack(g, "x")).toBe(false);
  });
});

describe("OP18-099 Kaku", () => {
  const start = () => {
    const g = CP9()
      .withHand(
        "p1",
        cards("x:OP18-099", "cp:OP18-113", "ev:OP18-116", "navy:OP18-098"),
      )
      .build();
    play(g, "x");
    return g;
  };

  it("a CP card from the hand goes face-up on top of the Life", () => {
    const g = start();
    expect(targets(g)).toEqual(["cp", "ev"]);
    expect(canDecline(g)).toBe(true);
    take(g, "cp");
    take(g, "life-top");
    expect(g.state.players.p1.life[0]).toMatchObject({
      instanceId: "cp",
      faceUp: true,
    });
    expect(life(g, "p1")).toHaveLength(4);
    expect(hand(g, "p1").sort()).toEqual(["ev", "navy"]);
  });

  it("or face-up at the bottom, Events included", () => {
    const g = start();
    take(g, "ev");
    take(g, "life-bottom");
    expect(g.state.players.p1.life.at(-1)).toMatchObject({
      instanceId: "ev",
      faceUp: true,
    });
    expect(life(g, "p1")).toHaveLength(4);
  });

  it("works with any Leader, and adds nothing when declined", () => {
    const g = bare().withHand("p1", cards("x:OP18-099", "cp:OP18-113")).build();
    play(g, "x");
    expect(targets(g)).toEqual(["cp"]);
    finish(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(hand(g, "p1")).toEqual(["cp"]);
  });

  bottomTrigger("OP18-099", 8);
});

describe("OP18-100 Kalifa", () => {
  it("draws first, so the drawn CP card can go to the Life", () => {
    const g = CP9()
      .withHand("p1", cards("x:OP18-100", "navy:OP18-098"))
      .withDeckTop("p1", cards("drawn:OP18-113"))
      .build();
    play(g, "x");
    expect(hand(g, "p1").sort()).toEqual(["drawn", "navy"]);
    expect(targets(g)).toEqual(["drawn"]);
    expect(canDecline(g)).toBe(true);
    take(g, "drawn");
    take(g, "life-top");
    expect(g.state.players.p1.life[0]).toMatchObject({
      instanceId: "drawn",
      faceUp: true,
    });
    expect(hand(g, "p1")).toEqual(["navy"]);
  });

  it("the bottom of the Life is possible too", () => {
    const g = CP9().withHand("p1", cards("x:OP18-100", "cp:OP18-110")).build();
    play(g, "x");
    take(g, "cp");
    take(g, "life-bottom");
    expect(g.state.players.p1.life.at(-1)).toMatchObject({
      instanceId: "cp",
      faceUp: true,
    });
  });

  it("the draw comes even without a CP card", () => {
    const g = CP9().withHand("p1", cards("x:OP18-100")).build();
    play(g, "x");
    finish(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(life(g, "p1")).toHaveLength(3);
  });

  const hit = (leader = SPANDAM) => {
    const g = onTop("OP18-100", leader)
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [character("atk", "P-061"), character("big", "P-041")])
      .build();
    strike(g, "atk", "p1-leader");
    return g;
  };

  it("[Trigger]: draws and rests the opponent's Leader", () => {
    const g = hit();
    const options = triggerTargets(g);
    expect(options).toEqual(expect.arrayContaining(["big", "p2-leader"]));
    expect(options).not.toContain("own");
    triggerOn(g, "p2-leader");
    expect(g.state.players.p2.leaderRested).toBe(true);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(canAttack(g, "p2-leader")).toBe(false);
  });

  it("[Trigger]: or a Character of any cost", () => {
    const g = hit();
    triggerTargets(g);
    triggerOn(g, "big");
    expect(isRested(g, "p2", "big")).toBe(true);
  });

  it("[Trigger]: nothing without a CP Leader", () => {
    const g = hit("FIX-LEADER-R");
    if (canTrigger(g)) {
      triggerTargets(g);
      finish(g);
    }
    expect(newInHand(g)).toEqual([]);
    expect(g.state.players.p2.leaderRested).toBe(false);
  });
});

describe("OP18-103 Jabra", () => {
  const start = () => {
    const g = bare("p2")
      .withBoard("p1", [character("x", "OP18-103", REST)])
      .withBoard("p2", [character("atk", "P-061")])
      .withLife("p2", lifeOf("p2", 3, "trig:OP17-107"))
      .withDeckTop("p1", cards("top:FIX-002"))
      .build();
    strike(g, "atk", "x");
    return g;
  };

  it("[On K.O.]: one Life card gained, then the opponent's top one trashed", () => {
    const g = start();
    expect(canDecline(g)).toBe(true);
    takeTop(g);
    expect(life(g, "p1")[0]).toBe("top");
    expect(life(g, "p1")).toHaveLength(4);
    takeTop(g);
    expect(life(g, "p2")).toHaveLength(2);
    expect(trash(g, "p2")).toEqual(["trig"]);
    expect(board(g, "p2")).toEqual(["atk"]);
    expect(offers(g)).toEqual([]);
  });

  it("[On K.O.]: with no Life card gained, 'then' the other half still comes", () => {
    const g = start();
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
    takeTop(g);
    expect(trash(g, "p2")).toEqual(["trig"]);
  });

  it("[On K.O.]: the opponent's Life card may be left alone", () => {
    const g = start();
    takeTop(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p2")).toHaveLength(3);
  });

  bottomTrigger("OP18-103", 8);
});

describe("OP18-104 Strawberry", () => {
  it("[Banish]: the Life card is trashed without its [Trigger]", () => {
    const g = bare()
      .withBoard("p1", [character("x", "OP18-104")])
      .withLife("p2", lifeOf("p2", 3, "trig:OP17-107"))
      .build();
    strike(g, "x", "p2-leader");
    expect(g.state.phase).toBe("main");
    expect(trash(g, "p2")).toEqual(["trig"]);
    expect(hand(g, "p2")).toEqual([]);
    expect(board(g, "p2")).toEqual([]);
    expect(life(g, "p2")).toHaveLength(2);
  });
});

describe("OP18-105 Spandam", () => {
  const hit = (leader: string, ...myHand: string[]) => {
    const g = onTop("OP18-105", leader)
      .withHand("p1", cards(...myHand))
      .withBoard("p2", [character("a", "FIX-002"), character("b", "EB01-025")])
      .build();
    hitAndTrigger(g);
    return g;
  };

  it("[Trigger]: uses the [Trigger] of a CP card in the hand; FAQ: that card goes back", () => {
    const g = hit(
      SPANDAM,
      "blueno:OP18-110",
      "twin:OP18-105",
      "cp0:OP07-086",
      "none:OP17-107",
    );
    expect(targets(g)).toContain("blueno");
    for (const id of ["twin", "cp0", "none"])
      expect(offers(g)).not.toContain(id);
    expect(canDecline(g)).toBe(true);
    take(g, "blueno");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(hand(g, "p1").sort()).toEqual([
      "blueno",
      "cp0",
      "none",
      "p1-deck-1",
      "twin",
    ]);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(board(g, "p1")).toEqual([]);
  });

  it("[Trigger]: an Event shown this way also stays in the hand", () => {
    const g = hit(SPANDAM, "ev:OP18-115");
    take(g, "ev");
    choose(g, "b");
    expect(deck(g, "p2").at(-1)).toBe("b");
    expect(hand(g, "p1").sort()).toEqual(["ev", "p1-deck-1"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: nothing without a CP Leader", () => {
    const g = hit("FIX-LEADER-R", "blueno:OP18-110");
    finish(g);
    expect(newInHand(g)).toEqual(["blueno"]);
    expect(board(g, "p2")).toHaveLength(2);
  });

  it("counters for 2000", () => {
    const d = bare("p2").withHand("p1", cards("x:OP18-105")).build();
    attack(d, "p2-leader", "p1-leader");
    toCounter(d);
    d.play({ type: "counter", cardInstanceId: "x" });
    expect(defense(d)).toBe(7000);
  });
});

describe("OP18-106 Doberman", () => {
  const hit = (count: number, ...top: string[]) => {
    const g = bare()
      .withBoard("p1", [character("x", "OP18-106")])
      .withLife("p2", lifeOf("p2", count, ...top))
      .build();
    strike(g, "x", "p2-leader");
    return g;
  };

  it("[Double Attack]: two Life cards go to the hand", () => {
    const g = hit(3);
    expect(life(g, "p2")).toHaveLength(1);
    expect(hand(g, "p2")).toHaveLength(2);
  });

  it("FAQ (keywords): two damage on one Life card do not win the game", () => {
    const g = hit(1);
    expect(life(g, "p2")).toEqual([]);
    expect(g.state.winner).toBeNull();
    expect(g.state.phase).toBe("main");
  });

  it("FAQ (keywords): the first [Trigger] resolves before the second damage", () => {
    const g = hit(2, "trig:OP17-107", "trig2:OP17-107");
    expect(life(g, "p2")).toEqual(["trig2"]);
    g.play({ type: "resolve-trigger", optionId: "activate" });
    expect(board(g, "p2")).toEqual(["trig"]);
    g.play({ type: "resolve-trigger", optionId: "activate" });
    expect(board(g, "p2")).toEqual(["trig", "trig2"]);
    expect(g.state.winner).toBeNull();
  });
});

describe("OP18-108 Funkfreed", () => {
  it("[On Play]: a CP card trashed draws two", () => {
    const g = bare()
      .withHand("p1", cards("x:OP18-108", "cp:OP18-116", "n:OP18-098"))
      .build();
    play(g, "x");
    accept(g);
    expect(offers(g)).not.toContain("n");
    choose(g, "cp");
    expect(trash(g, "p1")).toEqual(["cp"]);
    expect(hand(g, "p1")).toEqual(["n", "p1-deck-1", "p1-deck-2"]);
  });

  it("[On Play]: no draw when declined or without a CP card", () => {
    const d = bare().withHand("p1", cards("x:OP18-108", "cp:OP18-116")).build();
    play(d, "x");
    decline(d);
    finish(d);
    expect(hand(d, "p1")).toEqual(["cp"]);
    const n = bare().withHand("p1", cards("x:OP18-108", "n:OP18-098")).build();
    play(n, "x");
    accept(n);
    finish(n);
    expect(hand(n, "p1")).toEqual(["n"]);
  });

  const main = (state: object = {}) =>
    CP9()
      .withBoard("p1", [
        character("x", "OP18-108", { playedTurn: 11, ...state }),
        character("sp", "OP18-105"),
        character("cp0", "OP07-086"),
        character("no", "OP18-110"),
      ])
      .withBoard("p2", [character("foe", "OP18-105")])
      .build();

  it("[Activate: Main]: a Spandam, Leader or Character, gains 1000 this turn", () => {
    const g = main();
    activate(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["cp0", "p1-leader", "sp"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(isRested(g, "p1", "x")).toBe(true);
    expect(power(g.state, "p1", "p1-leader")).toBe(6000);
    untilTurn(g, 12);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("[Activate: Main]: not while it is rested", () => {
    expect(canActivate(main(REST), "x")).toBe(false);
  });
});

describe("OP18-109 Fukurou", () => {
  const hit = (leader = SPANDAM) => {
    const g = onTop("OP18-109", leader)
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [character("c6", "OP12-049"), character("c7", "P-021")])
      .build();
    hitAndTrigger(g);
    return g;
  };

  it("[Trigger]: K.O.s a Character of cost 6, not of cost 7", () => {
    const g = hit();
    take(g, "ko");
    expect(targets(g)).toEqual(["c6"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c6");
    expect(trash(g, "p2")).toEqual(["c6"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: or only rests it", () => {
    const g = hit();
    take(g, "rest");
    expect(targets(g)).toEqual(["c6"]);
    take(g, "c6");
    expect(isRested(g, "p2", "c6")).toBe(true);
  });

  it("[Trigger]: nothing without a CP Leader", () => {
    const g = hit("FIX-LEADER-R");
    finish(g);
    expect(board(g, "p2")).toHaveLength(2);
    expect(isRested(g, "p2", "c6")).toBe(false);
  });

  it("has [Blocker]", () => {
    const g = bare("p2")
      .withBoard("p1", [
        character("x", "OP18-109"),
        character("r", "OP18-109", REST),
      ])
      .build();
    attack(g, "p2-leader", "p1-leader");
    expect(canBlock(g, "r")).toBe(false);
    block(g, "x");
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(trash(g, "p1")).toEqual(["x"]);
  });
});

describe("OP18-110 Blueno", () => {
  it("takes a CP card out of four, but no Blueno", () => {
    const g = bare()
      .withHand("p1", cards("x:OP18-110"))
      .withDeckTop(
        "p1",
        cards(
          "ev:OP18-117",
          "twin:OP18-110",
          "old:EB02-047",
          "cp6:OP18-102",
          "fifth:OP18-113",
        ),
      )
      .build();
    play(g, "x");
    expect(targets(g)).toEqual(["cp6", "ev"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ev");
    order(g, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(deck(g, "p1")[0]).toBe("fifth");
    expect(deck(g, "p1").slice(-3)).toEqual(["cp6", "old", "twin"]);
  });

  it("[Trigger]: draws and K.O.s a Character of cost 2, with any Leader", () => {
    const g = onTop("OP18-110", "FIX-LEADER-R")
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [
        character("c2", "FIX-002"),
        character("c3", "EB01-025"),
      ])
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["c2"]);
    triggerOn(g, "c2");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p2")).toEqual(["c2"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: draws even with nobody to K.O.", () => {
    const g = onTop("OP18-110").build();
    hitAndTrigger(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
});

describe("OP18-111 Momonga", () => {
  it("[Rush]: attacks on the turn it is played", () => {
    const g = bare().withHand("p1", cards("x:OP18-111")).build();
    play(g, "x");
    expect(active(g, "p1")).toBe(3);
    strike(g, "x", "p2-leader");
    expect(life(g, "p2")).toHaveLength(2);
    expect(isRested(g, "p1", "x")).toBe(true);
  });
});

describe("OP18-112 Yamakaji", () => {
  it("[Blocker]: takes the attack in place of the Leader, only while active", () => {
    const g = bare("p2")
      .withBoard("p1", [
        character("x", "OP18-112"),
        character("r", "OP18-112", REST),
      ])
      .build();
    attack(g, "p2-leader", "p1-leader");
    expect(canBlock(g, "r")).toBe(false);
    block(g, "x");
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(board(g, "p1")).toContain("x");
    expect(isRested(g, "p1", "x")).toBe(true);
  });

  it("counters for 2000", () => {
    const d = bare("p2").withHand("p1", cards("x:OP18-112")).build();
    attack(d, "p2-leader", "p1-leader");
    toCounter(d);
    d.play({ type: "counter", cardInstanceId: "x" });
    expect(defense(d)).toBe(7000);
  });
});

describe("OP18-113 Rob Lucci", () => {
  it("[On Play]: trashes the opponent's top Life card without its [Trigger]", () => {
    const g = bare()
      .withHand("p1", cards("x:OP18-113"))
      .withLife("p2", lifeOf("p2", 3, "trig:OP17-107"))
      .build();
    play(g, "x");
    expect(canDecline(g)).toBe(true);
    takeTop(g);
    expect(life(g, "p2")).toHaveLength(2);
    expect(trash(g, "p2")).toEqual(["trig"]);
    expect(board(g, "p2")).toEqual([]);
    expect(g.player).toBe("p1");
  });

  it("[On Play]: with no Life left opposite nothing happens and nobody wins", () => {
    const g = bare()
      .withHand("p1", cards("x:OP18-113"))
      .withLife("p2", [])
      .build();
    play(g, "x");
    finish(g);
    expect(g.state.winner).toBeNull();
    expect(board(g, "p1")).toEqual(["x"]);
  });

  it("[On K.O.]: by an effect as in battle", () => {
    const g = bare("p2")
      .withLeader("p1", SPANDAM)
      .withBoard("p1", [character("x", "OP18-113", REST)])
      .withBoard("p2", [character("atk", "P-061")])
      .build();
    strike(g, "atk", "x");
    takeTop(g);
    expect(life(g, "p2")).toHaveLength(2);
    expect(trash(g, "p1")).toEqual(["x"]);
    const e = bare("p2")
      .withHand("p2", cards("dk:OP06-033", "ark:OP06-041"))
      .withBoard("p1", [character("x", "OP18-113", REST)])
      .build();
    play(e, "dk");
    accept(e);
    choose(e, "ark");
    take(e, "x");
    takeTop(e);
    expect(life(e, "p2")).toHaveLength(2);
  });

  bottomTrigger("OP18-113", 8);
});

describe("OP18-115 Ten Finger Pistol", () => {
  it("[Main]: K.O.s a Character of cost 5, not of cost 6, active or rested", () => {
    const g = bare()
      .withHand("p1", cards("e:OP18-115"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [
        character("c5", "OP12-023"),
        character("low", "FIX-001", REST),
        character("c6", "OP12-049"),
      ])
      .build();
    play(g, "e");
    expect(targets(g)).toEqual(["c5", "low"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c5");
    expect(trash(g, "p2")).toEqual(["c5"]);
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(active(g, "p1")).toBe(6);
  });

  it("is not a [Counter]", () => {
    const g = bare("p2").withHand("p1", cards("e:OP18-115")).build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    expect(canCounter(g, "e")).toBe(false);
  });

  bottomTrigger("OP18-115", 7);
});

describe("OP18-116 Iron Body Empty Tree", () => {
  const defend = (...myHand: string[]) => {
    const g = bare("p2")
      .withHand("p1", cards("e:OP18-116", ...myHand))
      .withBoard("p2", [character("mid", "OP12-049")])
      .build();
    attack(g, "mid", "p1-leader");
    toCounter(g);
    return g;
  };

  it("[Counter]: a trashed card gives 3000 for the battle, for no DON!!", () => {
    const g = defend("f:FIX-001");
    counterEvent(g, "e");
    accept(g);
    choose(g, "f");
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    expect(defense(g)).toBe(8000);
    expect(active(g, "p1")).toBe(10);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("[Counter]: no power without a trashed card", () => {
    const g = defend("f:FIX-001");
    counterEvent(g, "e");
    take(g, "skip");
    finish(g);
    expect(defense(g)).toBe(5000);
    expect(hand(g, "p1")).toEqual(["f"]);
    const n = defend();
    if (canCounter(n, "e")) {
      counterEvent(n, "e");
      accept(n);
      finish(n);
    }
    expect(defense(n)).toBe(5000);
  });

  const hit = (leader = SPANDAM) => {
    const g = onTop("OP18-116", leader)
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [character("atk", "P-061"), character("big", "P-041")])
      .build();
    strike(g, "atk", "p1-leader");
    return g;
  };

  it("[Trigger]: rests a Character of the opponent, not the Leader", () => {
    const g = hit();
    const options = triggerTargets(g);
    expect(options).toContain("big");
    expect(options).not.toContain("p2-leader");
    expect(options).not.toContain("own");
    triggerOn(g, "big");
    expect(isRested(g, "p2", "big")).toBe(true);
  });

  it("[Trigger]: nothing without a CP Leader", () => {
    const g = hit("FIX-LEADER-R");
    if (canTrigger(g)) {
      triggerTargets(g);
      finish(g);
    }
    expect(isRested(g, "p2", "big")).toBe(false);
  });
});

describe("OP18-117 Buster Call", () => {
  const start = (leader = SPANDAM, lifeCount = 2) =>
    bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("e:OP18-117"))
      .withLife("p1", lifeOf("p1", lifeCount))
      .withBoard("p1", [character("own", "FIX-001")])
      .withTrash("p1", cards("oni:OP18-098", "straw:OP18-104", "cp:OP18-113"))
      .withDeckTop(
        "p1",
        cards(
          "momo:OP18-111",
          "momo2:OP18-111",
          "dober:OP18-106",
          "navy:OP16-028",
        ),
      )
      .withState((s) => {
        s.players.p1.deck.push(...cards("yama:OP18-112"));
      })
      .withBoard("p2", [
        character("jabra", "OP18-103"),
        character("big", "P-041"),
      ]);

  it("trashes the Life and every Character, then plays five from deck and trash", () => {
    const g = start().build();
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual([
      "dober",
      "momo",
      "momo2",
      "oni",
      "straw",
      "yama",
    ]);
    expect(canDecline(g)).toBe(true);
    take(g, "momo");
    expect(offers(g)).not.toContain("momo2");
    for (const id of ["dober", "oni", "straw", "yama"]) take(g, id);
    finish(g);
    expect(board(g, "p1").sort()).toEqual([
      "dober",
      "momo",
      "oni",
      "straw",
      "yama",
    ]);
    expect(board(g, "p1").some((id) => isRested(g, "p1", id))).toBe(false);
    expect(life(g, "p1")).toEqual([]);
    expect(trash(g, "p1").sort()).toEqual([
      "cp",
      "e",
      "own",
      "p1-l-1",
      "p1-l-2",
    ]);
    expect(board(g, "p2")).toEqual([]);
    expect(active(g, "p1")).toBe(0);
    expect(canAttack(g, "momo")).toBe(true);
    expect(canAttack(g, "oni")).toBe(false);
  });

  it("being trashed is not a K.O.: Jabra's [On K.O.] stays silent", () => {
    const g = start().build();
    play(g, "e");
    accept(g);
    finish(g);
    expect(trash(g, "p2").sort()).toEqual(["big", "jabra"]);
    expect(life(g, "p2")).toHaveLength(3);
    expect(offers(g)).toEqual([]);
  });

  it("'up to' five: nobody has to be played, and the deck is shuffled", () => {
    const g = start().build();
    const before = deck(g, "p1");
    play(g, "e");
    accept(g);
    finish(g);
    expect(board(g, "p1")).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(before.length);
    expect(deck(g, "p1")).not.toEqual(before);
  });

  it("a Character that effects of the opponent cannot remove stays", () => {
    const g = start()
      .withBoard("p2", [
        character("elder", "OP13-089"),
        character("a", "FIX-001"),
      ])
      .withTrash("p2", copies(7, "FIX-001", "g"))
      .build();
    play(g, "e");
    accept(g);
    finish(g);
    expect(board(g, "p2")).toEqual(["elder"]);
  });

  it("with another Leader nobody is trashed or played", () => {
    const g = start("OP13-100").build();
    if (canPlay(g, "e")) {
      play(g, "e");
      accept(g);
      finish(g);
    }
    expect(board(g, "p1")).toEqual(["own"]);
    expect(board(g, "p2")).toHaveLength(2);
  });

  it("FAQ: with no Life cards it can be used, but nothing happens", () => {
    const g = start(SPANDAM, 0).build();
    expect(canPlay(g, "e")).toBe(true);
    play(g, "e");
    accept(g);
    finish(g);
    expect(trash(g, "p1")).toContain("e");
    expect(board(g, "p1")).toEqual(["own"]);
    expect(board(g, "p2")).toHaveLength(2);
  });

  it("may be declined, keeping the Life", () => {
    const g = start().build();
    play(g, "e");
    decline(g);
    finish(g);
    expect(life(g, "p1")).toHaveLength(2);
    expect(board(g, "p2")).toHaveLength(2);
  });
});
