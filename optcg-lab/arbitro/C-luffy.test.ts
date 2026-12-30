// Referee tests, batch C: the Luffy (OP13-001) deck. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import { character, copies, instance, type Game } from "../support/index.js";
import { allDon, attack, cost, offers, power, take } from "./table.js";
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
const saver = (g: Game) => offers(g).find((o) => o.startsWith("replace"));
/** Some effects on "a Character" ask first whose. */
const theirs = (g: Game) => {
  if (offers(g).includes("opponent")) take(g, "opponent");
};

describe("OP13-001 Monkey.D.Luffy", () => {
  /** p2 attacks; its board: big 10000, mid 7000. */
  const defend = (
    split: Parameters<typeof dons>[2],
    mine = [character("nami", "OP14-031"), character("fix", "FIX-002", REST)],
    myHand: string[] = [],
  ) =>
    dons(
      bare("p2")
        .withLeader("p1", "OP13-001")
        .withBoard("p1", mine)
        .withHand("p1", cards(...myHand))
        .withBoard("p2", [
          character("big", "P-061"),
          character("mid", "OP12-049"),
          character("mid2", "OP12-049"),
        ]),
      "p1",
      split,
    ).build();
  const restDon = (g: Game, n: number, target = "p1-leader") => {
    accept(g);
    take(g, `rest-${n}`);
    if (offers(g).length > 0) take(g, target);
  };

  it("two DON!! rested: +4000 for the battle, the 7000 attack fails", () => {
    const g = defend({ active: 3, rested: 6, leader: 1 });
    attack(g, "mid", "p1-leader");
    restDon(g, 2);
    expect(defense(g)).toBe(9000);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 8]);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("one DON!! rested only ties the 7000 attack, which hits", () => {
    const g = defend({ active: 3, rested: 6, leader: 1 });
    attack(g, "mid", "p1-leader");
    restDon(g, 1);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(2);
  });

  it("five active DON!! is still allowed, and all five can be rested", () => {
    const g = defend({ active: 5, rested: 4, leader: 1 });
    attack(g, "big", "p1-leader");
    restDon(g, 5);
    expect(defense(g)).toBe(15000);
    expect(active(g, "p1")).toBe(0);
  });

  it("nothing with six active DON!!", () => {
    const g = defend({ active: 6, rested: 3, leader: 1 });
    attack(g, "mid", "p1-leader");
    expect(offers(g)).toEqual([]);
  });

  it("FAQ: going from six to five with a [Counter] Event is too late", () => {
    const g = defend({ active: 6, rested: 3, leader: 1 }, [], ["e:OP14-037"]);
    attack(g, "mid", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    expect(active(g, "p1")).toBe(5);
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(8000);
  });

  it("nothing without a DON!! given to the Leader", () => {
    const g = defend({ active: 3, rested: 7 });
    attack(g, "mid", "p1-leader");
    expect(offers(g)).toEqual([]);
  });

  it("no more DON!! than the active ones can be rested, and zero is allowed", () => {
    const g = defend({ active: 2, rested: 7, leader: 1 });
    attack(g, "mid", "p1-leader");
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(offers(g)).not.toContain("rest-3");
    expect(offers(g)).toContain("rest-2");
  });

  it("works again on the next attack of the same turn", () => {
    const g = defend({ active: 4, rested: 5, leader: 1 });
    attack(g, "mid", "p1-leader");
    restDon(g, 2);
    noDefense(g);
    attack(g, "mid2", "p1-leader");
    restDon(g, 2);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(active(g, "p1")).toBe(0);
  });

  it("an attacked Straw Hat Character can take the power instead of the Leader", () => {
    const g = defend({ active: 3, rested: 6, leader: 1 }, [
      character("jinbe", "OP13-029", REST),
    ]);
    attack(g, "mid", "jinbe");
    restDon(g, 1, "jinbe");
    expect(defense(g)).toBe(9000);
    noDefense(g);
    expect(board(g, "p1")).toContain("jinbe");
  });

  it("the power can go to a Straw Hat [Blocker] that then blocks", () => {
    const g = defend({ active: 3, rested: 6, leader: 1 });
    attack(g, "mid", "p1-leader");
    restDon(g, 3, "nami");
    block(g, "nami");
    expect(defense(g)).toBe(8000);
    noDefense(g);
    expect(board(g, "p1")).toContain("nami");
    expect(life(g, "p1")).toHaveLength(3);
  });

  it("a [Blocker] of another type gets nothing, whoever was chosen", () => {
    const g = defend({ active: 3, rested: 6, leader: 1 }, [
      character("wall", "OP18-109"),
    ]);
    attack(g, "mid", "p1-leader");
    restDon(g, 3);
    block(g, "wall");
    expect(defense(g)).toBe(4000);
    noDefense(g);
    expect(board(g, "p1")).toEqual([]);
  });

  it("an attacked Character of another type cannot take the power", () => {
    const g = defend({ active: 3, rested: 6, leader: 1 });
    attack(g, "mid", "fix");
    if (offers(g).length > 0) {
      accept(g);
      take(g, "rest-3");
      expect(offers(g)).not.toContain("fix");
      if (offers(g).length > 0) take(g, "p1-leader");
    }
    expect(defense(g)).toBe(4000);
    noDefense(g);
    expect(board(g, "p1")).not.toContain("fix");
  });

  it("FAQ (keywords): usable whatever the target, so a Straw Hat [Blocker] can step in with the power", () => {
    const g = defend({ active: 3, rested: 6, leader: 1 });
    attack(g, "mid", "fix");
    restDon(g, 3, "nami");
    block(g, "nami");
    expect(defense(g)).toBe(8000);
  });

  it("not on the Leader's own attack", () => {
    const g = dons(bare("p1").withLeader("p1", "OP13-001"), "p1", {
      active: 3,
      rested: 6,
      leader: 1,
    }).build();
    attack(g, "p1-leader", "p2-leader");
    expect(offers(g)).toEqual([]);
  });
});

describe("OP01-055 You Can Be My Samurai!!", () => {
  const start = (...mine: ReturnType<typeof character>[]) =>
    bare().withHand("p1", cards("e:OP01-055")).withBoard("p1", mine).build();

  it("rests two Characters and draws two", () => {
    const g = start(
      character("a", "FIX-001"),
      character("b", "FIX-001"),
      character("c", "FIX-001"),
    );
    play(g, "e");
    accept(g);
    choose(g, "a", "c");
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(["a", "b", "c"].map((id) => isRested(g, "p1", id))).toEqual([
      true,
      false,
      true,
    ]);
    expect(trash(g, "p1")).toContain("e");
    expect(active(g, "p1")).toBe(9);
  });

  it("FAQ: Characters played this turn can be rested for it", () => {
    const g = start(
      character("a", "FIX-001", { playedTurn: 11 }),
      character("b", "FIX-001", { playedTurn: 11 }),
    );
    play(g, "e");
    accept(g);
    choose(g, "a", "b");
    expect(hand(g, "p1")).toHaveLength(2);
  });

  it("FAQ: it can be used without resting anybody, and nothing happens", () => {
    const g = start(character("a", "FIX-001"), character("b", "FIX-001"));
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(isRested(g, "p1", "a")).toBe(false);
    expect(trash(g, "p1")).toContain("e");
  });

  it("one active and one rested Character do not pay, nor does the Leader", () => {
    const g = start(character("a", "FIX-001"), character("b", "FIX-001", REST));
    if (canPlay(g, "e")) {
      play(g, "e");
      accept(g);
      finish(g);
    }
    expect(hand(g, "p1").filter((id) => id !== "e")).toEqual([]);
    expect(isRested(g, "p1", "a")).toBe(false);
    expect(g.state.players.p1.leaderRested).toBe(false);
  });
});

describe("OP04-016 Bad Manners Kick Course", () => {
  const defend = (...myHand: string[]) =>
    bare("p2")
      .withHand("p1", cards("e:OP04-016", ...myHand))
      .withBoard("p1", [character("c", "FIX-002", REST)])
      .withBoard("p2", [character("mid", "OP12-049")])
      .build();

  it("a card trashed: +3000 for this battle only, at no DON!!", () => {
    const g = defend("f:OP12-023");
    attack(g, "mid", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    choose(g, "f");
    if (offers(g).length > 0) take(g, "p1-leader");
    expect(defense(g)).toBe(8000);
    expect(active(g, "p1")).toBe(10);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(trash(g, "p1").sort()).toEqual(["e", "f"]);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("an attacked Character can take the power", () => {
    const g = defend("f:OP12-023");
    attack(g, "p2-leader", "c");
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    choose(g, "f");
    if (offers(g).length > 0) take(g, "c");
    noDefense(g);
    expect(board(g, "p1")).toContain("c");
  });

  it("FAQ: it can be used without trashing, for no power", () => {
    const g = defend("f:OP12-023");
    attack(g, "mid", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    take(g, "skip");
    finish(g);
    expect(defense(g)).toBe(5000);
    expect(hand(g, "p1")).toEqual(["f"]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });

  it("no power when there is no other card to trash", () => {
    const g = defend();
    attack(g, "mid", "p1-leader");
    toCounter(g);
    if (canCounter(g, "e")) {
      counterEvent(g, "e");
      accept(g);
      finish(g);
    }
    expect(defense(g)).toBe(5000);
  });

  it("[Trigger]: -3000 to a Leader or Character of the opponent, for the turn", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP04-016"))
      .withBoard("p1", [character("c", "FIX-002")])
      .withBoard("p2", [character("mid", "OP12-049")])
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["mid", "p2-leader"]);
    triggerOn(g, "p2-leader");
    finish(g);
    expect(power(g.state, "p2", "p2-leader")).toBe(2000);
    expect(trash(g, "p1")).toContain("t");
    untilTurn(g, 13);
    expect(power(g.state, "p2", "p2-leader")).toBe(5000);
  });
});

describe("OP05-038 Charlestone", () => {
  const defend = (myHand: string[], split = { active: 2, rested: 5 }) => {
    const g = dons(
      bare("p2")
        .withHand("p1", cards("e:OP05-038", ...myHand))
        .withBoard("p2", [character("mid", "P-061")]),
      "p1",
      split,
    ).build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    return g;
  };

  it("+4000, then a trashed card sets three DON!! active", () => {
    const g = defend(["f:FIX-001"]);
    counterEvent(g, "e");
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    expect(defense(g)).toBe(9000);
    expect(active(g, "p1")).toBe(0);
    accept(g);
    choose(g, "f");
    allDon(g);
    finish(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 4]);
    expect(trash(g, "p1").sort()).toEqual(["e", "f"]);
  });

  it("'up to' three DON!!: the player may set fewer", () => {
    const g = defend(["f:FIX-001"]);
    counterEvent(g, "e");
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    accept(g);
    choose(g, "f");
    expect(canDecline(g)).toBe(true);
  });

  it("no card trashed: the power stays, no DON!! is set active", () => {
    const g = defend(["f:FIX-001"]);
    counterEvent(g, "e");
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    decline(g);
    finish(g);
    expect(defense(g)).toBe(9000);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 7]);
    expect(hand(g, "p1")).toEqual(["f"]);
  });

  it("with an empty hand it still gives the power, and no DON!!", () => {
    const g = defend([]);
    counterEvent(g, "e");
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    accept(g);
    finish(g);
    expect(defense(g)).toBe(9000);
    expect(active(g, "p1")).toBe(0);
  });

  it("costs two DON!!", () => {
    const g = defend(["f:FIX-001"], { active: 1, rested: 6 });
    expect(canCounter(g, "e")).toBe(false);
  });

  it("[Trigger]: rests the Leader or a Character of cost 3, not of cost 4", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP05-038"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [
        character("atk", "OP12-049"),
        character("c3", "EB01-025"),
        character("c4", "OP06-094"),
      ])
      .build();
    strike(g, "atk", "p1-leader");
    expect(triggerTargets(g)).toEqual(["c3", "p2-leader"]);
    triggerOn(g, "p2-leader");
    finish(g);
    expect(g.state.players.p2.leaderRested).toBe(true);
  });
});

describe("OP06-033 Vander Decken IX", () => {
  const start = (myHand: string[], stage = false) =>
    bare()
      .withHand("p1", cards("x:OP06-033", ...myHand))
      .withStage("p1", stage ? instance("ark", "OP06-041") : null)
      .withBoard("p1", [character("own", "FIX-001", REST)])
      .withBoard("p2", [
        character("big", "P-041", REST),
        character("up", "FIX-001"),
      ])
      .build();

  it("a Fish-Man card from the hand K.O.s any rested Character of the opponent", () => {
    const g = start(["f:OP13-029"]);
    play(g, "x");
    accept(g);
    choose(g, "f");
    expect(targets(g)).toEqual(["big"]);
    expect(canDecline(g)).toBe(true);
    take(g, "big");
    expect(trash(g, "p1")).toEqual(["f"]);
    expect(trash(g, "p2")).toEqual(["big"]);
  });

  it("a Fish-Man Event pays too", () => {
    const g = start(["ev:OP06-040"]);
    play(g, "x");
    accept(g);
    choose(g, "ev");
    take(g, "big");
    expect(trash(g, "p1")).toEqual(["ev"]);
    expect(trash(g, "p2")).toEqual(["big"]);
  });

  it("The Ark Noah pays from the hand", () => {
    const g = start(["ark:OP06-041"]);
    play(g, "x");
    accept(g);
    choose(g, "ark");
    take(g, "big");
    expect(trash(g, "p1")).toEqual(["ark"]);
    expect(trash(g, "p2")).toEqual(["big"]);
  });

  it("The Ark Noah pays from the field", () => {
    const g = start([], true);
    play(g, "x");
    accept(g);
    choose(g, "ark");
    take(g, "big");
    expect(g.state.players.p1.stage).toBeNull();
    expect(trash(g, "p2")).toEqual(["big"]);
  });

  it("a Fish-Man Island card is not a Fish-Man card, and other cards do not pay", () => {
    const g = start(["m:EB04-018", "f:FIX-001"]);
    play(g, "x");
    accept(g);
    expect(offers(g)).not.toContain("m");
    expect(offers(g)).not.toContain("f");
    finish(g);
    expect(hand(g, "p1")).toEqual(["m", "f"]);
    expect(board(g, "p2")).toContain("big");
  });

  it("may be declined", () => {
    const g = start(["f:OP13-029"]);
    play(g, "x");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["f"]);
    expect(board(g, "p2")).toContain("big");
  });
});

describe("OP08-036 Electrical Luna", () => {
  it("rested Characters up to cost 7 skip the next refresh only", () => {
    const g = bare()
      .withHand("p1", cards("e:OP08-036"))
      .withRestedLeader("p2")
      .withBoard("p2", [
        character("c1", "FIX-001", REST),
        character("c7", "P-021", REST),
        character("c8", "P-061", REST),
      ])
      .build();
    play(g, "e");
    finish(g);
    untilTurn(g, 12);
    expect(["c1", "c7", "c8"].map((id) => isRested(g, "p2", id))).toEqual([
      true,
      true,
      false,
    ]);
    expect(g.state.players.p2.leaderRested).toBe(false);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "c1")).toBe(false);
    expect(isRested(g, "p2", "c7")).toBe(false);
  });

  it("FAQ: a Character active now and rested later does refresh", () => {
    const g = bare()
      .withHand("p1", cards("e:OP08-036", "x:EB05-051"))
      .withBoard("p2", [character("a", "FIX-001")])
      .build();
    play(g, "e");
    finish(g);
    play(g, "x");
    choose(g, "a");
    finish(g);
    expect(isRested(g, "p2", "a")).toBe(true);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "a")).toBe(false);
  });

  it("the player's own Characters are not held", () => {
    const g = bare()
      .withHand("p1", cards("e:OP08-036"))
      .withBoard("p1", [character("own", "FIX-001", REST)])
      .build();
    play(g, "e");
    finish(g);
    untilTurn(g, 13);
    expect(isRested(g, "p1", "own")).toBe(false);
  });

  it("[Trigger]: rests one Character of the opponent of any cost", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP08-036"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withBoard("p2", [character("big", "P-041")])
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["big"]);
    triggerOn(g, "big");
    expect(isRested(g, "p2", "big")).toBe(true);
  });
});

describe("OP10-040 The Weak Do Not Have the Right to Choose How They Die", () => {
  it("[Main]: only rested Characters of the opponent up to cost 7", () => {
    const g = bare()
      .withHand("p1", cards("e:OP10-040"))
      .withBoard("p1", [character("own", "FIX-001", REST)])
      .withBoard("p2", [
        character("c7", "P-021", REST),
        character("c8", "P-061", REST),
        character("up", "FIX-001"),
      ])
      .build();
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["c7"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c7");
    expect(trash(g, "p2")).toEqual(["c7"]);
    expect(active(g, "p1")).toBe(5);
  });

  it("[Counter]: K.O.s the attacker, which ends the battle without damage", () => {
    const g = bare("p2")
      .withHand("p1", cards("e:OP10-040"))
      .withBoard("p2", [character("atk", "P-021")])
      .build();
    attack(g, "atk", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    choose(g, "atk");
    noDefense(g);
    expect(trash(g, "p2")).toEqual(["atk"]);
    expect(life(g, "p1")).toHaveLength(3);
    expect(g.state.phase).toBe("main");
  });

  it("[Counter]: not with four active DON!!", () => {
    const g = dons(bare("p2").withHand("p1", cards("e:OP10-040")), "p1", {
      active: 4,
      rested: 6,
    }).build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    expect(canCounter(g, "e")).toBe(false);
  });
});

describe("OP12-023 Kawamatsu", () => {
  it("is played for five DON!! and counters for 2000", () => {
    const g = dons(bare().withHand("p1", cards("x:OP12-023")), "p1", {
      active: 5,
      rested: 5,
    }).build();
    play(g, "x");
    expect(board(g, "p1")).toEqual(["x"]);
    expect(active(g, "p1")).toBe(0);
    const d = bare("p2").withHand("p1", cards("x:OP12-023")).build();
    attack(d, "p2-leader", "p1-leader");
    toCounter(d);
    d.play({ type: "counter", cardInstanceId: "x" });
    expect(defense(d)).toBe(7000);
    expect(trash(d, "p1")).toEqual(["x"]);
  });

  it("cannot be played with four active DON!!", () => {
    const g = dons(bare().withHand("p1", cards("x:OP12-023")), "p1", {
      active: 4,
      rested: 6,
    }).build();
    expect(canPlay(g, "x")).toBe(false);
  });
});

describe("OP12-037 Demon Aura Nine Sword Style Asura Blades Drawn Dead Man's Game", () => {
  const start = (mine: number) =>
    dons(
      bare()
        .withHand("p1", cards("e:OP12-037"))
        .withBoard("p2", [
          character("a", "P-041"),
          character("b", "FIX-001"),
          character("c", "FIX-001"),
        ]),
      "p1",
      { active: mine, rested: 10 - mine },
    ).build();

  it("three more DON!! rest a Character and a DON!!", () => {
    const g = start(4);
    play(g, "e");
    accept(g);
    expect(offers(g)).not.toContain("p2-leader");
    take(g, "a");
    take(g, "don");
    expect(offers(g)).toEqual([]);
    expect(isRested(g, "p2", "a")).toBe(true);
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([9, 1]);
    expect(active(g, "p1")).toBe(0);
  });

  it("two DON!! or two Characters are also allowed, or a single card", () => {
    const g = start(4);
    play(g, "e");
    accept(g);
    take(g, "don");
    take(g, "don");
    expect(rested(g, "p2")).toBe(2);
    const h = start(4);
    play(h, "e");
    accept(h);
    take(h, "b");
    take(h, "c");
    expect(isRested(h, "p2", "b") && isRested(h, "p2", "c")).toBe(true);
    const i = start(4);
    play(i, "e");
    accept(i);
    take(i, "b");
    decline(i);
    expect(rested(i, "p2")).toBe(0);
  });

  it("nothing is rested when only two DON!! are left for the cost", () => {
    const g = start(3);
    if (canPlay(g, "e")) {
      play(g, "e");
      accept(g);
      finish(g);
    }
    expect(isRested(g, "p2", "a")).toBe(false);
    expect(rested(g, "p2")).toBe(0);
    expect(active(g, "p1")).toBeGreaterThanOrEqual(2);
  });

  it("[Counter]: the Leader gains 3000 for the battle", () => {
    const g = bare("p2")
      .withHand("p1", cards("e:OP12-037"))
      .withBoard("p2", [character("mid", "OP12-049")])
      .build();
    attack(g, "mid", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    finish(g);
    expect(defense(g)).toBe(8000);
    expect(active(g, "p1")).toBe(9);
    noDefense(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });
});

describe("OP13-016 Monkey.D.Garp", () => {
  const top = ["a:OP12-023", "b:FIX-002", "c:OP08-036", "d:FIX-001"];
  const start = (leader: string) =>
    bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("x:OP13-016"))
      .withDeckTop("p1", cards(...top, "fifth:OP13-029"))
      .build();

  it.each(["OP13-001", "ST13-001", "ST13-002"])(
    "with Leader %s: a card of cost 3 or more out of four",
    (leader) => {
      const g = start(leader);
      play(g, "x");
      accept(g);
      expect(targets(g)).toEqual(["a", "c"]);
      expect(canDecline(g)).toBe(true);
      take(g, "c");
      order(g, 2, 0, 1);
      expect(hand(g, "p1")).toEqual(["c"]);
      expect(deck(g, "p1")[0]).toBe("fifth");
      expect(deck(g, "p1").slice(-3)).toEqual(["d", "a", "b"]);
    },
  );

  it("taking nothing puts all four at the bottom", () => {
    const g = start("OP13-001");
    play(g, "x");
    accept(g);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-4).sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("nothing with another Leader", () => {
    const g = start("FIX-LEADER-R");
    play(g, "x");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1").slice(0, 4)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("OP13-027 Sanji", () => {
  /** Whether an effect of p1 has set DON!! active. */
  const setActive = (g: Game) =>
    g.state.events.some(
      (e) => e.type === "don-activated" && e.playerId === "p1",
    );

  it("sets two DON!! active when played", () => {
    const g = dons(bare().withHand("p1", cards("x:OP13-027")), "p1", {
      active: 5,
      rested: 5,
    }).build();
    play(g, "x");
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 8]);
  });

  it("'up to' two: the player may set fewer", () => {
    const g = bare().withHand("p1", cards("x:OP13-027")).build();
    play(g, "x");
    expect(canDecline(g)).toBe(true);
  });

  it.each([
    ["OP13-001", 1],
    ["FIX-LEADER-UTA", 1],
    ["FIX-LEADER-R", 0],
  ] as const)("end of the turn with Leader %s: %i DON!!", (leader, count) => {
    const g = dons(
      bare()
        .withLeader("p1", leader)
        .withBoard("p1", [character("x", "OP13-027")]),
      "p1",
      { active: 0, rested: 10 },
    ).build();
    g.pass();
    if (offers(g).length > 0) take(g, offers(g)[0]!);
    expect(g.state.turn).toBe(12);
    expect(active(g, "p1")).toBe(count);
    expect(setActive(g)).toBe(count === 1);
  });

  it("not at the end of the opponent's turn", () => {
    const g = dons(
      bare("p2")
        .withLeader("p1", "OP13-001")
        .withBoard("p1", [character("x", "OP13-027")]),
      "p1",
      { active: 0, rested: 10 },
    ).build();
    g.pass();
    expect(g.state.turn).toBe(13);
    // The refresh of turn 13 makes them active anyway: only the event would show it.
    expect(setActive(g)).toBe(false);
  });
});

describe("OP13-029 Jinbe", () => {
  it("is played for six DON!! and counters for 2000", () => {
    const g = dons(bare().withHand("p1", cards("x:OP13-029")), "p1", {
      active: 6,
      rested: 4,
    }).build();
    play(g, "x");
    expect(board(g, "p1")).toEqual(["x"]);
    expect(active(g, "p1")).toBe(0);
    const d = bare("p2").withHand("p1", cards("x:OP13-029")).build();
    attack(d, "p2-leader", "p1-leader");
    toCounter(d);
    d.play({ type: "counter", cardInstanceId: "x" });
    expect(defense(d)).toBe(7000);
  });
});

describe("OP13-031 Trafalgar Law", () => {
  const start = (...myHand: string[]) =>
    bare()
      .withHand("p1", cards("x:OP13-031", ...myHand))
      .withBoard("p1", [character("a", "FIX-002")])
      .withBoard("p2", [character("foe", "FIX-001")])
      .build();

  it("returns a Character and plays one of cost 5 rested", () => {
    const g = start("c5:OP12-023", "c6:OP13-029", "ev:OP04-016");
    play(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["a", "x"]);
    take(g, "a");
    expect(targets(g)).toEqual(["a", "c5"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c5");
    expect(isRested(g, "p1", "c5")).toBe(true);
    expect(hand(g, "p1").sort()).toEqual(["a", "c6", "ev"]);
    expect(active(g, "p1")).toBe(4);
  });

  it("FAQ: it can return itself", () => {
    const g = start("c5:OP12-023");
    play(g, "x");
    accept(g);
    take(g, "x");
    take(g, "c5");
    expect(board(g, "p1").sort()).toEqual(["a", "c5"]);
    expect(hand(g, "p1")).toEqual(["x"]);
  });

  it("nobody returned, nobody played", () => {
    const g = start("c5:OP12-023");
    play(g, "x");
    decline(g);
    finish(g);
    expect(board(g, "p1").sort()).toEqual(["a", "x"]);
    expect(hand(g, "p1")).toEqual(["c5"]);
  });

  it.each([
    [0, true],
    [1, true],
    [2, false],
  ])("[Blocker] with %i Life cards: %s", (count, blocks) => {
    const g = bare("p2")
      .withBoard("p1", [character("x", "OP13-031")])
      .withLife("p1", lifeOf("p1", count))
      .build();
    attack(g, "p2-leader", "p1-leader");
    expect(canBlock(g, "x")).toBe(blocks);
  });
});

describe("OP14-031 Nami", () => {
  const start = (split = { active: 6, rested: 4 }) =>
    dons(
      bare()
        .withHand("p1", cards("x:OP14-031"))
        .withBoard("p2", [
          character("a", "P-061"),
          character("b", "FIX-001"),
          character("c9", "OP14-112"),
        ]),
      "p1",
      split,
    ).build();

  it("rests two Characters up to cost 8", () => {
    const g = start();
    play(g, "x");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    take(g, "b");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([
      true,
      true,
    ]);
  });

  it("five DON!! become active at the end of this turn, not before", () => {
    const g = start();
    play(g, "x");
    finish(g);
    expect(active(g, "p1")).toBe(2);
    g.pass();
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1)
      take(
        g,
        offers(g).find((o) => o !== "done" && o !== "skip")!,
      );
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([7, 3]);
  });

  it("they become active even if Nami has left the field by then", () => {
    const g = bare()
      .withHand("p1", cards("x:OP14-031", "law:OP13-031"))
      .build();
    play(g, "x");
    finish(g);
    play(g, "law");
    accept(g);
    take(g, "x");
    finish(g);
    expect(hand(g, "p1")).toEqual(["x"]);
    expect(active(g, "p1")).toBe(0);
    g.pass();
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1)
      take(
        g,
        offers(g).find((o) => o !== "done" && o !== "skip")!,
      );
    expect(active(g, "p1")).toBe(5);
  });

  it("no more than five", () => {
    const g = start({ active: 4, rested: 6 });
    play(g, "x");
    finish(g);
    g.pass();
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1)
      take(
        g,
        offers(g).find((o) => o !== "done" && o !== "skip")!,
      );
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 5]);
  });

  it("FAQ: the player chooses how many, so fewer than five is possible", () => {
    const g = start();
    play(g, "x");
    finish(g);
    g.pass();
    expect(canDecline(g)).toBe(true);
  });

  it("has [Blocker]", () => {
    const g = bare("p2")
      .withBoard("p1", [character("x", "OP14-031")])
      .build();
    attack(g, "p2-leader", "p1-leader");
    block(g, "x");
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(trash(g, "p1")).toEqual(["x"]);
  });
});

describe("OP14-037 For Fun", () => {
  const start = (mine: number) =>
    dons(
      bare()
        .withHand("p1", cards("e:OP14-037"))
        .withBoard("p1", [character("own", "FIX-001")])
        .withStage("p1", instance("ark", "OP06-041"))
        .withBoard("p2", [
          character("p7", "OP12-049", REST),
          character("p8", "OP10-014", REST),
          character("up", "FIX-001"),
        ]),
      "p1",
      { active: mine, rested: 10 - mine },
    ).build();

  it("Leader, Character and Stage can be the three rested cards", () => {
    const g = start(1);
    play(g, "e");
    accept(g);
    choose(g, "p1-leader", "own", "ark");
    expect(targets(g)).toEqual(["p7"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p7");
    expect(trash(g, "p2")).toEqual(["p7"]);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(isRested(g, "p1", "own")).toBe(true);
    expect(g.state.players.p1.stage?.rested).toBe(true);
  });

  it("three DON!! can be the rested cards", () => {
    const g = start(4);
    play(g, "e");
    accept(g);
    for (let i = 0; i < 3; i += 1) {
      const don = offers(g).find((o) => o.includes("don"));
      expect(don).toBeDefined();
      take(g, don!);
    }
    take(g, "p7");
    expect(active(g, "p1")).toBe(0);
    expect(trash(g, "p2")).toEqual(["p7"]);
    expect(isRested(g, "p1", "own")).toBe(false);
  });

  it("not payable with only two cards left to rest", () => {
    const g = dons(
      bare()
        .withHand("p1", cards("e:OP14-037"))
        .withBoard("p2", [character("p7", "OP12-049", REST)]),
      "p1",
      { active: 2, rested: 8 },
    ).build();
    if (canPlay(g, "e")) {
      play(g, "e");
      accept(g);
      finish(g);
    }
    expect(board(g, "p2")).toEqual(["p7"]);
    expect(g.state.players.p1.leaderRested).toBe(false);
  });

  it("it is the base power that counts", () => {
    const g = bare()
      .withHand("p1", cards("e:OP14-037"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withStage("p1", instance("ark", "OP06-041"))
      .withBoard("p2", [
        character("p7", "OP12-049", {
          rested: true,
          powerModifiers: [{ amount: 3000, expiresAtTurn: 11 }],
        }),
        character("p8", "OP10-014", {
          rested: true,
          powerModifiers: [{ amount: -4000, expiresAtTurn: 11 }],
        }),
      ])
      .build();
    expect(power(g.state, "p2", "p7")).toBe(10000);
    expect(power(g.state, "p2", "p8")).toBe(4000);
    play(g, "e");
    accept(g);
    choose(g, "p1-leader", "own", "ark");
    expect(targets(g)).toEqual(["p7"]);
  });

  it("[Counter]: the Leader gains 3000 for the battle", () => {
    const g = bare("p2")
      .withHand("p1", cards("e:OP14-037"))
      .withBoard("p2", [character("mid", "OP12-049")])
      .build();
    attack(g, "mid", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    finish(g);
    expect(defense(g)).toBe(8000);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });
});

describe("OP15-032 Brook", () => {
  const start = () =>
    bare()
      .withHand("p1", cards("x:OP15-032"))
      .withStage("p2", instance("ark", "OP06-041"))
      .withBoard("p2", [character("big", "P-041")])
      .build();

  it("rests any one card of the opponent: Leader, Character, Stage or DON!!", () => {
    const l = start();
    play(l, "x");
    expect(canDecline(l)).toBe(true);
    take(l, "p2-leader");
    expect(l.state.players.p2.leaderRested).toBe(true);
    expect(offers(l)).toEqual([]);
    const c = start();
    play(c, "x");
    take(c, "big");
    expect(isRested(c, "p2", "big")).toBe(true);
    const s = start();
    play(s, "x");
    take(s, "ark");
    expect(s.state.players.p2.stage?.rested).toBe(true);
    const d = start();
    play(d, "x");
    take(
      d,
      offers(d).find((o) => o.includes("don-"))!,
    );
    expect(rested(d, "p2")).toBe(1);
  });

  const main = (leader: string) =>
    bare()
      .withLeader("p1", leader)
      .withBoard("p1", [
        character("x", "OP15-032", REST),
        character("c8", "P-061", REST),
        character("c9", "OP14-112", REST),
      ])
      .build();

  it("trashed, even while rested, it sets a Character of base cost 8 active", () => {
    const g = main("OP13-001");
    activate(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["c8"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c8");
    expect(isRested(g, "p1", "c8")).toBe(false);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(canAttack(g, "c8")).toBe(true);
  });

  it("it is the base cost that counts", () => {
    const g = bare()
      .withLeader("p1", "OP13-001")
      .withBoard("p1", [
        character("x", "OP15-032"),
        character("tall", "OP17-092", REST),
      ])
      .build();
    expect(cost(g.state, "p1", "tall")).toBeGreaterThan(8);
    activate(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["tall"]);
  });

  it("nothing becomes active with a Leader of another type", () => {
    const g = main("FIX-LEADER-R");
    if (canActivate(g, "x")) {
      activate(g, "x");
      accept(g);
      finish(g);
    }
    expect(isRested(g, "p1", "c8")).toBe(true);
  });

  it("can be used on the turn it is played", () => {
    const g = bare()
      .withLeader("p1", "OP13-001")
      .withHand("p1", cards("x:OP15-032"))
      .withBoard("p1", [character("c8", "P-061", REST)])
      .build();
    play(g, "x");
    finish(g);
    activate(g, "x");
    accept(g);
    take(g, "c8");
    expect(isRested(g, "p1", "c8")).toBe(false);
  });
});

describe("OP17-022 Shanks", () => {
  const start = () =>
    bare()
      .withHand("p1", cards("x:OP17-022"))
      .withBoard("p1", [character("own", "FIX-001")])
      .withStage("p2", instance("ark", "OP06-041"))
      .withBoard("p2", [character("a", "FIX-001"), character("big", "P-041")])
      .build();

  it("two DON!! active and every Character of the opponent rested", () => {
    const g = start();
    play(g, "x");
    for (let i = 0; i < 3 && offers(g).length > 0; i += 1)
      take(
        g,
        offers(g).find((o) => o !== "done" && o !== "skip")!,
      );
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 8]);
    expect(isRested(g, "p2", "a") && isRested(g, "p2", "big")).toBe(true);
    expect(g.state.players.p2.leaderRested).toBe(false);
    expect(g.state.players.p2.stage?.rested).toBe(false);
    expect(isRested(g, "p1", "own")).toBe(false);
  });

  it("attacks on the turn it is played", () => {
    const g = start();
    play(g, "x");
    finish(g);
    expect(canAttack(g, "x", "big")).toBe(true);
    expect(canAttack(g, "x", "p2-leader")).toBe(true);
  });

  it("'up to' two DON!!: the player may set fewer", () => {
    const g = start();
    play(g, "x");
    expect(canDecline(g)).toBe(true);
  });
});

describe("OP17-095 Roronoa Zoro", () => {
  it("+3000 with a Character of cost 12 on either side, in either turn", () => {
    const foe = bare()
      .withBoard("p1", [character("z", "OP17-095")])
      .withBoard("p2", [character("b", "OP17-092")])
      .build();
    expect(cost(foe.state, "p2", "b")).toBeGreaterThanOrEqual(12);
    expect(power(foe.state, "p1", "z")).toBe(5000);
    const own = bare("p2")
      .withBoard("p1", [character("z", "OP17-095"), character("b", "OP17-092")])
      .build();
    expect(power(own.state, "p1", "z")).toBe(5000);
  });

  it("no power with a Character of cost 10", () => {
    const g = bare()
      .withBoard("p1", [character("z", "OP17-095")])
      .withBoard("p2", [character("b", "P-041")])
      .build();
    expect(power(g.state, "p1", "z")).toBe(2000);
  });

  const threat = (event: string, trashed: number, extra: string[] = []) =>
    bare("p2")
      .withHand("p2", cards(`e:${event}`, ...extra))
      .withBoard("p1", [
        character("z", "OP17-095"),
        character("c", "FIX-001"),
        character("d", "FIX-002", REST),
      ])
      .withTrash("p1", copies(trashed, "FIX-001", "tr"))
      .build();

  it("three trash cards go to the bottom of the deck instead of a K.O.", () => {
    const g = threat("OP18-115", 4);
    play(g, "e");
    take(g, "c");
    take(g, saver(g)!);
    choose(g, "tr-1", "tr-2", "tr-3");
    finish(g);
    expect(board(g, "p1")).toContain("c");
    expect(trash(g, "p1")).toHaveLength(1);
    expect(deck(g, "p1")).toHaveLength(23);
    expect(
      deck(g, "p1")
        .slice(-3)
        .every((id) => id.startsWith("tr-")),
    ).toBe(true);
  });

  it("the player chooses which three of the four trash cards go", () => {
    const g = threat("OP18-115", 4);
    play(g, "e");
    take(g, "c");
    take(g, saver(g)!);
    expect(targets(g)).toEqual(["tr-1", "tr-2", "tr-3", "tr-4"]);
  });

  it("the player decides their order below the deck", () => {
    const g = threat("OP18-115", 3);
    play(g, "e");
    take(g, "c");
    take(g, saver(g)!);
    choose(g, "tr-3", "tr-1", "tr-2");
    if (offers(g).some((o) => o.startsWith("order:"))) {
      const [asked] = offers(g);
      take(g, asked!);
      expect(deck(g, "p1").slice(-3).sort()).toEqual(["tr-1", "tr-2", "tr-3"]);
    } else {
      expect(deck(g, "p1").slice(-3)).toEqual(["tr-3", "tr-1", "tr-2"]);
    }
  });

  it("two trash cards are not enough", () => {
    const g = threat("OP18-115", 2);
    play(g, "e");
    take(g, "c");
    expect(saver(g)).toBeUndefined();
    expect(board(g, "p1")).not.toContain("c");
    expect(trash(g, "p1")).toHaveLength(3);
  });

  it("may be declined", () => {
    const g = threat("OP18-115", 3);
    play(g, "e");
    take(g, "c");
    take(
      g,
      offers(g).find((o) => !o.startsWith("replace:"))!,
    );
    expect(trash(g, "p1")).toHaveLength(4);
  });

  it("returning to the hand is replaced too, and Zoro can save itself", () => {
    const g = threat("OP17-056", 3);
    play(g, "e");
    accept(g);
    theirs(g);
    take(g, "z");
    take(g, saver(g)!);
    choose(g, "tr-1", "tr-2", "tr-3");
    finish(g);
    expect(board(g, "p1")).toContain("z");
    expect(trash(g, "p1")).toEqual([]);
  });

  it("FAQ: two Characters removed at once cost only three cards", () => {
    const g = threat("OP06-058", 3);
    play(g, "e");
    take(g, "c");
    take(g, "d");
    for (let i = 0; i < 8; i += 1) {
      const next =
        saver(g) ??
        offers(g).find((o) => o.startsWith("tr-") || o.startsWith("order:"));
      if (next) take(g, next);
    }
    expect(board(g, "p1").sort()).toEqual(["c", "d", "z"]);
    expect(trash(g, "p1")).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(23);
  });

  it("a K.O. in battle is not replaced", () => {
    const g = threat("OP18-115", 3);
    strike(g, "p2-leader", "d");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toContain("d");
  });

  it("the player's own effect is not replaced", () => {
    const g = bare()
      .withHand("p1", cards("x:OP13-031"))
      .withBoard("p1", [character("z", "OP17-095"), character("c", "FIX-001")])
      .withTrash("p1", copies(3, "FIX-001", "tr"))
      .build();
    play(g, "x");
    accept(g);
    take(g, "c");
    expect(saver(g)).toBeUndefined();
    expect(hand(g, "p1")).toContain("c");
  });
});

describe("OP18-026 Sanji", () => {
  const threat = () =>
    bare("p2")
      .withHand("p2", cards("e:OP18-115"))
      .withBoard("p1", [
        character("s", "OP18-026"),
        character("hat", "OP10-013", REST),
        character("fix", "FIX-001"),
      ])
      .build();

  it("is trashed instead of another Straw Hat Character", () => {
    const g = threat();
    play(g, "e");
    take(g, "hat");
    take(g, saver(g)!);
    expect(board(g, "p1").sort()).toEqual(["fix", "hat"]);
    expect(trash(g, "p1")).toEqual(["s"]);
  });

  it("does not save a Character of another type", () => {
    const g = threat();
    play(g, "e");
    take(g, "fix");
    expect(saver(g)).toBeUndefined();
    expect(board(g, "p1").sort()).toEqual(["hat", "s"]);
  });

  it("FAQ: it can replace its own removal", () => {
    const g = bare("p2")
      .withHand("p2", cards("e:OP17-056"))
      .withBoard("p1", [character("s", "OP18-026")])
      .build();
    play(g, "e");
    accept(g);
    theirs(g);
    take(g, "s");
    take(g, saver(g)!);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(hand(g, "p1")).toEqual([]);
  });

  it("may be declined, and does nothing in battle", () => {
    const g = threat();
    play(g, "e");
    take(g, "hat");
    take(
      g,
      offers(g).find((o) => !o.startsWith("replace:"))!,
    );
    expect(board(g, "p1").sort()).toEqual(["fix", "s"]);
    const b = bare("p2")
      .withBoard("p1", [
        character("s", "OP18-026"),
        character("hat", "OP10-013", REST),
      ])
      .withBoard("p2", [character("big", "P-061")])
      .build();
    strike(b, "big", "hat");
    expect(offers(b)).toEqual([]);
    expect(trash(b, "p1")).toEqual(["hat"]);
  });
});

describe("EB04-018 Megalo", () => {
  const start = () =>
    bare()
      .withHand("p1", cards("x:EB04-018", "law:OP13-031"))
      .withBoard("p1", [character("own", "FIX-001", REST)])
      .withBoard("p2", [
        character("p8", "OP10-014", REST),
        character("p9", "P-021", REST),
        character("up", "FIX-001"),
      ])
      .build();

  it("rests itself to K.O. a rested Character of 8000 power, not of 9000", () => {
    const g = start();
    play(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["p8"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p8");
    expect(trash(g, "p2")).toEqual(["p8"]);
    expect(isRested(g, "p1", "x")).toBe(true);
  });

  it("the power that counts is the current one", () => {
    const g = bare()
      .withHand("p1", cards("x:EB04-018"))
      .withBoard("p2", [
        character("p8", "OP10-014", {
          rested: true,
          powerModifiers: [{ amount: 1000, expiresAtTurn: 11 }],
        }),
        character("p9", "P-021", {
          rested: true,
          powerModifiers: [{ amount: -1000, expiresAtTurn: 11 }],
        }),
      ])
      .build();
    play(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["p9"]);
  });

  it("may stay active, and then nobody is K.O.'d", () => {
    const g = start();
    play(g, "x");
    decline(g);
    finish(g);
    expect(isRested(g, "p1", "x")).toBe(false);
    expect(trash(g, "p2")).toEqual([]);
  });

  it("FAQ: played rested, it cannot pay", () => {
    const g = start();
    play(g, "law");
    accept(g);
    take(g, "own");
    take(g, "x");
    accept(g);
    finish(g);
    expect(isRested(g, "p1", "x")).toBe(true);
    expect(trash(g, "p2")).toEqual([]);
  });
});

describe("OP07-022 Otama", () => {
  const start = () =>
    bare()
      .withHand("p1", cards("x:OP07-022"))
      .withDeckTop(
        "p1",
        cards(
          "wano:OP12-023",
          "ev:OP01-055",
          "purple:OP17-074",
          "tama:OP07-022",
          "other:OP13-029",
          "sixth:OP12-023",
        ),
      )
      .build();

  it("a green Land of Wano card, no other colour, no Otama", () => {
    const g = start();
    play(g, "x");
    expect(targets(g)).toEqual(["ev", "wano"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ev");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
    expect(deck(g, "p1").slice(-4)).toEqual([
      "other",
      "tama",
      "purple",
      "wano",
    ]);
  });

  it("taking nothing sends all five to the bottom", () => {
    const g = start();
    play(g, "x");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("sixth");
  });

  it("counters for 2000", () => {
    const g = bare("p2").withHand("p1", cards("x:OP07-022")).build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    g.play({ type: "counter", cardInstanceId: "x" });
    expect(defense(g)).toBe(7000);
  });
});

describe("ST30-004 Emporio.Ivankov", () => {
  const start = (...myHand: string[]) =>
    bare()
      .withHand("p1", cards("x:ST30-004", ...myHand))
      .build();

  it("shows two 6000 Characters, draws three and trashes two", () => {
    const g = start("a:OP12-023", "b:OP06-094", "c:OP13-029");
    play(g, "x");
    accept(g);
    choose(g, "a", "b");
    expect(hand(g, "p1")).toHaveLength(6);
    take(g, "a");
    take(g, "c");
    expect(hand(g, "p1").sort()).toEqual([
      "b",
      "p1-deck-1",
      "p1-deck-2",
      "p1-deck-3",
    ]);
    expect(trash(g, "p1").sort()).toEqual(["a", "c"]);
  });

  it("FAQ: exactly 6000 power, so 5000 and 7000 do not count", () => {
    const g = start("a:OP12-023", "low:EB01-025", "high:OP13-029");
    play(g, "x");
    accept(g);
    finish(g);
    expect(hand(g, "p1").sort()).toEqual(["a", "high", "low"]);
    expect(trash(g, "p1")).toEqual([]);
  });

  it("may be declined", () => {
    const g = start("a:OP12-023", "b:OP06-094");
    play(g, "x");
    decline(g);
    finish(g);
    expect(hand(g, "p1").sort()).toEqual(["a", "b"]);
  });
});

describe("ST32-001 Kin'emon", () => {
  const start = (split: Parameters<typeof dons>[2], leaderRested = false) =>
    dons(
      bare()
        .withLeader("p1", "OP12-020")
        .withHand("p1", cards("x:ST32-001", "f:FIX-001"))
        .withState((s) => {
          s.players.p1.leaderRested = leaderRested;
        }),
      "p1",
      split,
    ).build();

  it("rests one DON!! to draw two and trash one", () => {
    const g = start({ active: 2, rested: 8 });
    play(g, "x");
    accept(g);
    take(g, "don");
    expect(active(g, "p1")).toBe(0);
    choose(g, "f");
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(trash(g, "p1")).toEqual(["f"]);
    expect(g.state.players.p1.leaderRested).toBe(false);
  });

  it("rests the <Slash> Leader instead when no DON!! is left", () => {
    const g = start({ active: 1, rested: 9 });
    play(g, "x");
    accept(g);
    expect(offers(g)).not.toContain("don");
    if (offers(g).includes("leader")) take(g, "leader");
    choose(g, "p1-deck-1");
    expect(hand(g, "p1").sort()).toEqual(["f", "p1-deck-2"]);
    expect(g.state.players.p1.leaderRested).toBe(true);
  });

  it("nothing with the Leader rested and no DON!! left", () => {
    const g = start({ active: 1, rested: 9 }, true);
    play(g, "x");
    accept(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["f"]);
    expect(trash(g, "p1")).toEqual([]);
  });

  it("may be declined", () => {
    const g = start({ active: 5, rested: 5 });
    play(g, "x");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["f"]);
    expect(active(g, "p1")).toBe(4);
  });
});

describe("ST32-002 Kouzuki Oden", () => {
  const start = (...theirs: ReturnType<typeof character>[]) =>
    bare()
      .withHand("p1", cards("x:ST32-002", "ahiru:EB05-051"))
      .withBoard("p2", theirs)
      .build();

  it("draws one and holds a Character of base cost 6 or less", () => {
    const g = start(
      character("c6", "OP13-029"),
      character("boosted", "OP17-092"),
      character("c7", "P-021"),
    );
    play(g, "x");
    expect(hand(g, "p1")).toEqual(["ahiru", "p1-deck-1"]);
    expect(targets(g)).toEqual(["boosted", "c6"]);
    expect(canDecline(g)).toBe(true);
  });

  it("the held Character cannot attack next turn, and can the turn after", () => {
    const g = start(character("a", "FIX-002"), character("b", "FIX-002"));
    play(g, "x");
    take(g, "a");
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(false);
    expect(canAttack(g, "b")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });

  it("the held Character cannot block, before or after its turn has ended", () => {
    const g = start(character("a", "OP18-109"), character("b", "OP18-109"));
    play(g, "x");
    take(g, "a");
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "a")).toBe(false);
    expect(canBlock(g, "b")).toBe(true);
    noDefense(g);
    untilTurn(g, 13);
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "a")).toBe(true);
  });

  it("FAQ: effects cannot rest it either", () => {
    const g = start(character("a", "FIX-001"));
    play(g, "x");
    take(g, "a");
    play(g, "ahiru");
    if (targets(g).includes("a")) take(g, "a");
    finish(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });

  it("draws even with nobody to hold", () => {
    const g = start();
    play(g, "x");
    finish(g);
    expect(hand(g, "p1")).toContain("p1-deck-1");
  });
});
