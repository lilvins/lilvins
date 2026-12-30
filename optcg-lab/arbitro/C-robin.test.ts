// Referee tests, batch C: the Nico Robin (EB05-010) deck. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import { character, copies, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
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
const ROBIN = "EB05-010";
/** Takes the deck card offered for "add up to 1 card from the top of your deck to your Life". */
const addLife = (g: Game) => {
  const top = targets(g);
  if (top.length > 0) take(g, top[0]!);
};
const replacement = (g: Game) => offers(g).find((o) => o.startsWith("replace"));

describe("EB01-013 Kouzuki Hiyori", () => {
  const start = (...myHand: string[]) =>
    bare()
      .withHand("p1", cards(...myHand))
      .withBoard("p1", [character("h", "EB01-013", REST)])
      .build();

  it("trashes itself, plays a Land of Wano Character of cost 5, draws one", () => {
    const g = start(
      "c5:OP12-023",
      "black:OP16-083",
      "c6:OP12-025",
      "h2:EB01-013",
      "h3:OP12-028",
      "fix:FIX-001",
      "ev:OP01-055",
    );
    activate(g, "h");
    accept(g);
    expect(targets(g)).toEqual(["black", "c5"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c5");
    finish(g);
    expect(board(g, "p1")).toEqual(["c5"]);
    expect(isRested(g, "p1", "c5")).toBe(false);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(hand(g, "p1")).toContain("p1-deck-1");
    expect(hand(g, "p1")).toHaveLength(7);
    expect(active(g, "p1")).toBe(10);
  });

  it("draws one even when nobody is played", () => {
    const g = start();
    activate(g, "h");
    accept(g);
    finish(g);
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
});

describe("EB04-058 Borsalino", () => {
  const start = (count: number) =>
    bare()
      .withHand("p1", cards("x:EB04-058"))
      .withLife("p1", lifeOf("p1", count))
      .withDeckTop("p1", cards("top:FIX-002"))
      .build();

  it("with two Life cards adds the top of the deck on top of the Life", () => {
    const g = start(2);
    play(g, "x");
    addLife(g);
    expect(life(g, "p1")[0]).toBe("top");
    expect(life(g, "p1")).toHaveLength(3);
    expect(g.state.players.p1.life[0]?.faceUp ?? false).toBe(false);
  });

  it("'up to' one: the player may add none", () => {
    const g = start(2);
    play(g, "x");
    expect(canDecline(g)).toBe(true);
  });

  it("nothing with three", () => {
    const g = start(3);
    play(g, "x");
    finish(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(deck(g, "p1")[0]).toBe("top");
  });

  it("has [Blocker]", () => {
    const g = bare("p2")
      .withBoard("p1", [character("x", "EB04-058")])
      .build();
    attack(g, "p2-leader", "p1-leader");
    block(g, "x");
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(board(g, "p1")).toEqual(["x"]);
  });
});

describe("EB05-010 Nico Robin", () => {
  const under = (
    mine: ReturnType<typeof character>[],
    theirHand: string[] = [],
  ) =>
    bare("p2")
      .withLeader("p1", ROBIN)
      .withBoard("p1", mine)
      .withHand("p2", cards(...theirHand))
      .withDeckTop("p1", cards("top:FIX-002"))
      .withBoard("p2", [character("big", "P-061"), character("big2", "P-061")]);

  it("a <Wisdom> Character K.O.'d in battle adds a Life card on top", () => {
    const g = under([character("w", "OP13-107", REST)]).build();
    strike(g, "big", "w");
    expect(canDecline(g)).toBe(true);
    addLife(g);
    expect(life(g, "p1")).toHaveLength(4);
    expect(life(g, "p1")[0]).toBe("top");
  });

  it("a K.O. by an effect counts too, also with a second attribute", () => {
    const g = under([character("w", "OP12-055")], ["e:OP18-115"]).build();
    play(g, "e");
    take(g, "w");
    addLife(g);
    expect(life(g, "p1")).toHaveLength(4);
  });

  it("only once per turn", () => {
    const g = under([
      character("w", "OP13-107", REST),
      character("v", "OP13-107", REST),
    ]).build();
    strike(g, "big", "w");
    addLife(g);
    strike(g, "big2", "v");
    finish(g);
    expect(trash(g, "p1").sort()).toEqual(["v", "w"]);
    expect(life(g, "p1")).toHaveLength(4);
  });

  it("not for another attribute, nor for a <Wisdom> [Blocker]", () => {
    const s = under([character("s", "FIX-002", REST)]).build();
    strike(s, "big", "s");
    expect(offers(s)).toEqual([]);
    expect(life(s, "p1")).toHaveLength(3);
    const b = under([character("b", "OP17-046", REST)]).build();
    strike(b, "big", "b");
    expect(offers(b)).toEqual([]);
    expect(life(b, "p1")).toHaveLength(3);
  });

  it("being trashed is not a K.O.", () => {
    const g = under([character("w", "EB02-034")], ["x:OP09-009"]).build();
    play(g, "x");
    take(g, "w");
    expect(trash(g, "p1")).toEqual(["w"]);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(3);
  });

  it("FAQ: a printed [Blocker] that is negated no longer counts", () => {
    const g = under([character("s", "EB01-057")], ["hole:OP09-098"])
      .withLeader("p2", "OP09-081")
      .build();
    play(g, "hole");
    choose(g, "s");
    expect(trash(g, "p1")).toEqual(["s"]);
    addLife(g);
    expect(life(g, "p1")).toHaveLength(4);
  });

  it("FAQ: Vegapunk with a DON!! has [Blocker], and not once negated", () => {
    const vega = (state: object) =>
      dons(under([character("v", "EB04-057", state)]), "p1", {
        active: 9,
        on: { v: 1 },
      });
    const up = vega({}).build();
    attack(up, "big", "p1-leader");
    expect(canBlock(up, "v")).toBe(true);
    const plain = vega(REST).build();
    strike(plain, "big", "v");
    finish(plain);
    expect(life(plain, "p1")).toHaveLength(3);
    const negated = vega(REST).withNegated("v").build();
    strike(negated, "big", "v");
    addLife(negated);
    expect(life(negated, "p1")).toHaveLength(4);
  });

  it("FAQ: a [Blocker] given by a [Trigger] survives the negation", () => {
    const g = under([character("a", "EB05-050")], ["hole:OP09-098"])
      .withLeader("p2", "OP09-081")
      .withLife("p1", lifeOf("p1", 3, "t:OP07-103"))
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toContain("a");
    triggerOn(g, "a");
    finish(g);
    attack(g, "big", "p1-leader");
    expect(canBlock(g, "a")).toBe(true);
    noDefense(g);
    play(g, "hole");
    choose(g, "a");
    expect(trash(g, "p1")).toContain("a");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(1);
  });

  const mine = () =>
    dons(
      bare()
        .withLeader("p1", ROBIN)
        .withBoard("p1", [
          character("w6", "OP13-101", REST),
          character("dual", "OP12-055", REST),
          character("w6don", "OP13-101", REST),
          character("w7", "OP13-107", REST),
          character("s", "FIX-002", REST),
        ]),
      "p1",
      { active: 9, on: { w6don: 1 } },
    ).build();

  it("[Activate: Main]: a <Wisdom> Character of 6000 current power gets active", () => {
    const g = mine();
    expect(power(g.state, "p1", "w6don")).toBe(7000);
    activate(g, "p1-leader");
    expect(targets(g)).toEqual(["dual", "w6"]);
    expect(canDecline(g)).toBe(true);
    take(g, "w6");
    expect(isRested(g, "p1", "w6")).toBe(false);
    expect(canAttack(g, "w6")).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(false);
  });

  it("[Activate: Main] once per turn", () => {
    const g = mine();
    activate(g, "p1-leader");
    take(g, "w6");
    expect(canActivate(g, "p1-leader")).toBe(false);
    untilTurn(g, 13);
    expect(g.state.oncePerTurn.some((k) => k.includes("p1-leader"))).toBe(
      false,
    );
  });
});

describe("EB05-016 Nico Robin", () => {
  it("plays a <Wisdom> Character of cost 5 from the hand", () => {
    const g = bare()
      .withHand(
        "p1",
        cards(
          "x:EB05-016",
          "w5:OP13-107",
          "dual:OP12-055",
          "w6:OP13-111",
          "s:FIX-001",
        ),
      )
      .build();
    play(g, "x");
    expect(targets(g)).toEqual(["dual", "w5"]);
    expect(canDecline(g)).toBe(true);
    take(g, "w5");
    expect(board(g, "p1").sort()).toEqual(["w5", "x"]);
    expect(isRested(g, "p1", "w5")).toBe(false);
    expect(active(g, "p1")).toBe(4);
  });

  it("nothing when played during the opponent's turn", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:EB05-057"))
      .withHand("p1", cards("x:EB05-016", "w5:OP13-101"))
      .build();
    hitAndTrigger(g);
    if (g.state.phase === "trigger") triggerOn(g, "x");
    else if (offers(g).includes("x")) take(g, "x");
    expect(board(g, "p1")).toEqual(["x"]);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["w5"]);
  });

  it("[Trigger]: rests a Character of cost 6, not of cost 7", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:EB05-016"))
      .withBoard("p2", [character("c6", "OP12-049"), character("c7", "P-021")])
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["c6"]);
    triggerOn(g, "c6");
    expect(isRested(g, "p2", "c6")).toBe(true);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("EB05-050 Atlas", () => {
  const top = ["a:OP13-101", "b:FIX-001", "c:EB05-050", "d:FIX-002"];

  it("takes one <Wisdom> card out of four, another Atlas included", () => {
    const g = bare()
      .withHand("p1", cards("x:EB05-050"))
      .withDeckTop("p1", cards(...top, "fifth:OP13-107"))
      .build();
    play(g, "x");
    expect(targets(g)).toEqual(["a", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c");
    order(g, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(deck(g, "p1")[0]).toBe("fifth");
    expect(deck(g, "p1").slice(-3)).toEqual(["d", "b", "a"]);
  });

  it("[Trigger]: the same effect, and the card goes to the trash", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:EB05-050"))
      .withDeckTop("p1", cards(...top))
      .build();
    hitAndTrigger(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("EB05-051 Ahiru", () => {
  it("rests a Character of cost up to both Life totals together", () => {
    const g = bare()
      .withHand("p1", cards("x:EB05-051"))
      .withLife("p1", lifeOf("p1", 2))
      .withLife("p2", lifeOf("p2", 4))
      .withBoard("p2", [character("c6", "OP12-049"), character("c7", "P-021")])
      .build();
    play(g, "x");
    expect(targets(g)).toEqual(["c6"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c6");
    expect(isRested(g, "p2", "c6")).toBe(true);
  });

  it("[Trigger]: is played, and the Life it came from no longer counts", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:EB05-051"))
      .withBoard("p2", [character("c5", "P-089"), character("c6", "OP12-049")])
      .build();
    hitAndTrigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect(isRested(g, "p1", "t")).toBe(false);
    expect(targets(g)).toEqual(["c5"]);
  });
});

describe("EB05-052 Gloriosa", () => {
  const start = (count: number, attacker = "OP12-049") =>
    bare("p2")
      .withLife("p1", lifeOf("p1", count))
      .withBoard("p1", [character("x", "EB05-052", REST)])
      .withBoard("p2", [character("atk", attacker)])
      .build();

  it("is trashed instead of taking the damage", () => {
    const g = start(3);
    strike(g, "atk", "p1-leader");
    take(g, replacement(g)!);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(life(g, "p1")).toHaveLength(3);
    expect(hand(g, "p1")).toEqual([]);
  });

  it("may be declined", () => {
    const g = start(3);
    strike(g, "atk", "p1-leader");
    decline(g);
    expect(board(g, "p1")).toEqual(["x"]);
    expect(life(g, "p1")).toHaveLength(2);
  });

  it("FAQ: saves the game at zero Life", () => {
    const g = start(0);
    strike(g, "atk", "p1-leader");
    take(g, replacement(g)!);
    expect(g.state.winner).toBeNull();
    expect(g.state.phase).toBe("main");
    expect(trash(g, "p1")).toEqual(["x"]);
  });

  it("FAQ: replaces both damage of a [Double Attack]", () => {
    const g = start(3, "OP18-106");
    strike(g, "atk", "p1-leader");
    take(g, replacement(g)!);
    finish(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(hand(g, "p1")).toEqual([]);
  });

  it("FAQ: replaces damage dealt by an effect", () => {
    const g = bare()
      .withLeader("p2", ROBIN)
      .withBoard("p1", [character("x", "EB05-052"), character("big", "P-041")])
      .withBoard("p2", [character("r", "EB03-055", REST)])
      .build();
    strike(g, "big", "r");
    expect(trash(g, "p2")).toContain("r");
    accept(g);
    expect(g.player).toBe("p1");
    take(g, replacement(g)!);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(life(g, "p1")).toHaveLength(3);
  });

  it("replaces the damage of a [Banish] attack too", () => {
    const g = start(3, "OP18-104");
    strike(g, "atk", "p1-leader");
    take(g, replacement(g)!);
    expect(life(g, "p1")).toHaveLength(3);
    expect(trash(g, "p1")).toEqual(["x"]);
  });

  it("[Trigger]: draws two and trashes one", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:EB05-052"))
      .withHand("p1", cards("f:FIX-002"))
      .build();
    hitAndTrigger(g);
    choose(g, "f");
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(trash(g, "p1").sort()).toEqual(["f", "t"]);
  });
});

describe("EB05-055 Nami", () => {
  const start = (leader: string) =>
    bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("x:EB05-055"))
      .withDeckTop("p1", cards("top:FIX-002"))
      .build();

  it("a <Wisdom> Leader: one Life card from the deck", () => {
    const g = start(ROBIN);
    play(g, "x");
    expect(canDecline(g)).toBe(true);
    addLife(g);
    expect(life(g, "p1")[0]).toBe("top");
    expect(life(g, "p1")).toHaveLength(4);
  });

  it("nothing with a Leader of another attribute", () => {
    const g = start("FIX-LEADER-R");
    play(g, "x");
    finish(g);
    expect(life(g, "p1")).toHaveLength(3);
  });

  const hit = (count: number, ...myHand: string[]) => {
    const g = bare("p2")
      .withLeader("p1", ROBIN)
      .withLife("p1", lifeOf("p1", count, "t:EB05-055"))
      .withHand("p1", cards(...myHand))
      .build();
    hitAndTrigger(g);
    return g;
  };

  it("[Trigger]: a trashed card plays it at two Life left, without its [On Play]", () => {
    const g = hit(3, "f:FIX-001");
    accept(g);
    choose(g, "f");
    expect(board(g, "p1")).toEqual(["t"]);
    expect(trash(g, "p1")).toEqual(["f"]);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(2);
  });

  it("[Trigger]: not played with three Life left", () => {
    const g = hit(4, "f:FIX-001");
    accept(g);
    if (offers(g).includes("f")) take(g, "f");
    finish(g);
    expect(board(g, "p1")).toEqual([]);
  });

  it("[Trigger]: not played without a card to trash, nor when declined", () => {
    const g = hit(3);
    accept(g);
    finish(g);
    expect(board(g, "p1")).toEqual([]);
    const d = hit(3, "f:FIX-001");
    decline(d);
    finish(d);
    expect(board(d, "p1")).toEqual([]);
    expect(hand(d, "p1")).toContain("f");
  });
});

describe("EB05-057 Nojiko", () => {
  const start = (split: Parameters<typeof dons>[2]) =>
    dons(
      bare()
        .withLeader("p1", ROBIN)
        .withBoard("p1", [
          character("x", "EB05-057"),
          character("special", "OP14-111"),
          character("dual", "OP12-055"),
          character("slash", "FIX-002"),
        ])
        .withBoard("p2", [character("foe", "OP13-101")]),
      "p1",
      split,
    ).build();

  it("one rested DON!! to a <Special> or <Wisdom> card, dual attributes included", () => {
    const g = start({ active: 5, rested: 5 });
    activate(g, "x");
    expect(targets(g)).toEqual(["dual", "p1-leader", "special", "x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "dual");
    expect(power(g.state, "p1", "dual")).toBe(7000);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 4]);
    expect(isRested(g, "p1", "x")).toBe(false);
  });

  it("only once per turn", () => {
    const g = start({ active: 5, rested: 5 });
    activate(g, "x");
    take(g, "p1-leader");
    expect(canActivate(g, "x")).toBe(false);
  });

  it("active DON!! cannot be given this way", () => {
    const g = start({ active: 10 });
    if (canActivate(g, "x")) {
      activate(g, "x");
      if (offers(g).includes("p1-leader")) take(g, "p1-leader");
      finish(g);
    }
    expect(active(g, "p1")).toBe(10);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  const hit = (count: number) => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", count, "t:EB05-057"))
      .withHand(
        "p1",
        cards(
          "p6:EB05-052",
          "p7:OP18-100",
          "none:OP12-023",
          "event:OP18-115",
          "p0:OP09-106",
        ),
      )
      .build();
    strike(g, "p2-leader", "p1-leader");
    return g;
  };

  it("[Trigger]: plays a Character up to 6000 that has a [Trigger]", () => {
    const g = hit(3);
    expect(triggerTargets(g)).toEqual(["p0", "p6"]);
    triggerOn(g, "p6");
    finish(g);
    expect(board(g, "p1")).toEqual(["p6"]);
    expect(isRested(g, "p1", "p6")).toBe(false);
    expect(trash(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: nobody with three Life left", () => {
    const g = hit(4);
    if (canTrigger(g)) expect(triggerTargets(g)).not.toContain("p6");
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP06-115 You're the One Who Should Disappear.", () => {
  const defend = (...myHand: string[]) => {
    const g = bare("p2")
      .withHand("p1", cards("e:OP06-115", ...myHand))
      .withBoard("p2", [character("mid", "OP12-049")])
      .build();
    attack(g, "mid", "p1-leader");
    toCounter(g);
    return g;
  };

  it("[Counter]: a trashed card gives 3000 for the battle", () => {
    const g = defend("f:FIX-001");
    counterEvent(g, "e");
    accept(g);
    choose(g, "f");
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    expect(defense(g)).toBe(8000);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("[Counter]: no power without a card to trash", () => {
    const g = defend();
    if (canCounter(g, "e")) {
      counterEvent(g, "e");
      accept(g);
      finish(g);
    }
    expect(defense(g)).toBe(5000);
  });

  const hit = (count: number, ...myHand: string[]) => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", count, "t:OP06-115"))
      .withHand("p1", cards(...myHand))
      .withDeckTop("p1", cards("top:FIX-002"))
      .build();
    hitAndTrigger(g);
    return g;
  };

  it("[Trigger]: the last Life card is replaced, then one card is trashed", () => {
    const g = hit(1, "f:FIX-001", "h:FIX-001");
    accept(g);
    addLife(g);
    expect(life(g, "p1")).toEqual(["top"]);
    choose(g, "f");
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(trash(g, "p1").sort()).toEqual(["f", "t"]);
  });

  it("[Trigger] FAQ: also with an empty hand", () => {
    const g = hit(1);
    accept(g);
    addLife(g);
    finish(g);
    expect(life(g, "p1")).toEqual(["top"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: nothing at all with one Life card left", () => {
    const g = hit(2, "f:FIX-001");
    accept(g);
    finish(g);
    expect(life(g, "p1")).toHaveLength(1);
    expect(deck(g, "p1")[0]).toBe("top");
    expect(hand(g, "p1")).toContain("f");
  });
});

describe("OP09-106 Nico Olvia", () => {
  it("a Nico Robin Leader gains 3000 until the end of the turn", () => {
    const g = bare()
      .withLeader("p1", ROBIN)
      .withHand("p1", cards("x:OP09-106"))
      .build();
    play(g, "x");
    if (offers(g).includes("p1-leader")) take(g, "p1-leader");
    expect(power(g.state, "p1", "p1-leader")).toBe(8000);
    untilTurn(g, 12);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });

  it("not another Leader, nor a Nico Robin Character", () => {
    const g = bare()
      .withHand("p1", cards("x:OP09-106"))
      .withBoard("p1", [character("r", "EB05-016")])
      .build();
    play(g, "x");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
    expect(power(g.state, "p1", "r")).toBe(6000);
  });

  const hit = (leader: string) => {
    const g = bare("p2")
      .withLeader("p1", leader)
      .withLife("p1", lifeOf("p1", 3, "t:OP09-106"))
      .withHand("p1", cards("f:FIX-001"))
      .build();
    hitAndTrigger(g);
    return g;
  };

  it("[Trigger]: draws three and trashes two", () => {
    const g = hit(ROBIN);
    expect(hand(g, "p1")).toHaveLength(4);
    take(g, "f");
    take(g, "p1-deck-2");
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-3"]);
    expect(trash(g, "p1").sort()).toEqual(["f", "p1-deck-2", "t"]);
  });

  it("[Trigger]: no draw with another Leader", () => {
    const g = hit("OP12-020");
    finish(g);
    expect(hand(g, "p1").filter((id) => id !== "t")).toEqual(["f"]);
  });
});

describe("OP12-112 Baby 5", () => {
  it.each([
    [ROBIN, 2],
    ["OP12-020", 0],
  ])("[Trigger] with Leader %s draws %i", (leader, drawn) => {
    const g = bare("p2")
      .withLeader("p1", leader)
      .withLife("p1", lifeOf("p1", 3, "t:OP12-112"))
      .build();
    hitAndTrigger(g);
    finish(g);
    expect(hand(g, "p1").filter((id) => id !== "t")).toHaveLength(drawn);
  });

  it("is played for four and counters for 2000", () => {
    const g = bare().withHand("p1", cards("x:OP12-112")).build();
    play(g, "x");
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1")).toBe(6);
    const d = bare("p2").withHand("p1", cards("x:OP12-112")).build();
    attack(d, "p2-leader", "p1-leader");
    toCounter(d);
    d.play({ type: "counter", cardInstanceId: "x" });
    expect(defense(d)).toBe(7000);
  });
});

describe("OP13-113 Lilith", () => {
  const top = ["ev:OP18-115", "lil:OP13-113", "none:FIX-001", "ch:OP17-107"];

  it("takes a card with a [Trigger], Event or Character, but no Lilith", () => {
    const g = bare()
      .withHand("p1", cards("x:OP13-113"))
      .withDeckTop("p1", cards(...top, "fifth:OP17-107"))
      .build();
    play(g, "x");
    expect(targets(g)).toEqual(["ch", "ev"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ev");
    order(g, 1, 0, 2);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(deck(g, "p1")[0]).toBe("fifth");
    expect(deck(g, "p1").slice(-3)).toEqual(["none", "lil", "ch"]);
  });

  it("[Trigger]: the same effect; FAQ: the card itself is not played", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP13-113"))
      .withDeckTop("p1", cards(...top))
      .build();
    hitAndTrigger(g);
    expect(targets(g)).toEqual(["ch", "ev"]);
    take(g, "ch");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ch"]);
    expect(board(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

/** Trash for the Thriller Bark effects. */
const GRAVE = [
  "lola:OP06-094",
  "perona:ST12-005",
  "kumacy:OP14-102",
  "oars:OP14-101",
  "fix:FIX-001",
  "event:OP06-095",
];

describe.each([
  ["OP14-102", "Kumacy"],
  ["OP14-110", "Dr. Hogback"],
  ["OP14-111", "Perona"],
])("%s %s ([Trigger])", (number) => {
  it("[Trigger]: plays a Thriller Bark Character of cost 4 or less rested", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, `t:${number}`))
      .withTrash("p1", cards(...GRAVE))
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["kumacy", "lola", "perona"]);
    triggerOn(g, "lola");
    finish(g);
    expect(board(g, "p1")).toEqual(["lola"]);
    expect(isRested(g, "p1", "lola")).toBe(true);
    expect(trash(g, "p1")).toContain("t");
  });

  it("[Trigger] FAQ: it cannot play itself", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, `t:${number}`))
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).not.toContain("t");
    finish(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP14-102 Kumacy", () => {
  it("is played for one and counters for 2000", () => {
    const g = bare().withHand("p1", cards("x:OP14-102")).build();
    play(g, "x");
    expect(active(g, "p1")).toBe(9);
    const d = bare("p2").withHand("p1", cards("x:OP14-102")).build();
    attack(d, "p2-leader", "p1-leader");
    toCounter(d);
    d.play({ type: "counter", cardInstanceId: "x" });
    expect(defense(d)).toBe(7000);
  });
});

describe("OP14-104 Gecko Moria", () => {
  const start = () =>
    bare()
      .withHand("p1", cards("x:OP14-104"))
      .withTrash("p1", cards(...GRAVE))
      .build();

  it("plays a Thriller Bark Character of cost 4 from the trash, active", () => {
    const g = start();
    play(g, "x");
    expect(canDecline(g)).toBe(true);
    if (offers(g).includes("play")) take(g, "play");
    expect(targets(g)).toEqual(["kumacy", "lola", "perona"]);
    take(g, "lola");
    if (offers(g).includes("play")) take(g, "play");
    expect(board(g, "p1").sort()).toEqual(["lola", "x"]);
    expect(isRested(g, "p1", "lola")).toBe(false);
  });

  it("or adds it face-up on top of the Life", () => {
    const g = start();
    play(g, "x");
    if (offers(g).includes("life")) take(g, "life");
    expect(targets(g)).toEqual(["kumacy", "lola", "perona"]);
    take(g, "kumacy");
    if (offers(g).includes("life")) take(g, "life");
    expect(life(g, "p1")).toHaveLength(4);
    expect(g.state.players.p1.life[0]).toMatchObject({
      instanceId: "kumacy",
      faceUp: true,
    });
    expect(trash(g, "p1")).not.toContain("kumacy");
  });

  it("FAQ (rules): the face-up Life card can still use its [Trigger]", () => {
    const g = start();
    play(g, "x");
    if (offers(g).includes("life")) take(g, "life");
    take(g, "kumacy");
    if (offers(g).includes("life")) take(g, "life");
    untilTurn(g, 12);
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["lola", "perona"]);
  });

  it("[Trigger]: any Character of cost 4 or less, active", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP14-104"))
      .withTrash("p1", cards(...GRAVE, "c5:OP12-023"))
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["fix", "kumacy", "lola", "perona"]);
    triggerOn(g, "fix");
    expect(board(g, "p1")).toEqual(["fix"]);
    expect(isRested(g, "p1", "fix")).toBe(false);
  });
});

describe("OP14-108 Silvers Rayleigh", () => {
  const foes = [
    character("p7", "OP13-029", {
      powerModifiers: [{ amount: 2000, expiresAtTurn: 12 }],
    }),
    character("p8", "OP10-014", {
      powerModifiers: [{ amount: -4000, expiresAtTurn: 12 }],
    }),
  ];
  const start = (leader: string, count: number) =>
    bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("x:OP14-108"))
      .withLife("p2", lifeOf("p2", count))
      .withBoard("p2", foes)
      .withBoard("p1", [character("own", "FIX-001")])
      .build();

  it("K.O.s by base power, with a two-colour Leader and three Life opposite", () => {
    const g = start(ROBIN, 3);
    play(g, "x");
    expect(targets(g)).toEqual(["p7"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p7");
    expect(trash(g, "p2")).toEqual(["p7"]);
  });

  it("nothing with four Life opposite, or a one-colour Leader", () => {
    const four = start(ROBIN, 4);
    play(four, "x");
    expect(targets(four)).toEqual([]);
    const mono = start("OP12-020", 3);
    play(mono, "x");
    expect(targets(mono)).toEqual([]);
  });

  it("[Trigger]: the same effect", () => {
    const g = bare("p2")
      .withLeader("p1", ROBIN)
      .withLife("p1", lifeOf("p1", 3, "t:OP14-108"))
      .withBoard("p2", foes)
      .build();
    hitAndTrigger(g);
    expect(targets(g)).toEqual(["p7"]);
    take(g, "p7");
    expect(trash(g, "p2")).toEqual(["p7"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP14-110 Dr. Hogback", () => {
  it("[On K.O.]: a Character of cost 4 with a [Trigger], no other Hogback", () => {
    const g = bare("p2")
      .withBoard("p1", [character("x", "OP14-110", REST)])
      .withBoard("p2", [character("big", "P-061")])
      .withTrash(
        "p1",
        cards(
          "daifuku:OP17-107",
          "kumacy:OP14-102",
          "hog:OP14-110",
          "lola:OP06-094",
          "c5:OP18-109",
          "event:OP18-115",
        ),
      )
      .build();
    strike(g, "big", "x");
    expect(targets(g)).toEqual(["daifuku", "kumacy"]);
    expect(canDecline(g)).toBe(true);
    take(g, "daifuku");
    expect(board(g, "p1")).toEqual(["daifuku"]);
    expect(isRested(g, "p1", "daifuku")).toBe(false);
  });

  it("[On K.O.]: not when it is trashed by an effect", () => {
    const g = bare("p2")
      .withHand("p2", cards("e:OP09-009"))
      .withBoard("p1", [character("x", "OP14-110")])
      .withTrash("p1", cards("daifuku:OP17-107"))
      .build();
    play(g, "e");
    take(g, "x");
    expect(trash(g, "p1")).toContain("x");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP14-111 Perona", () => {
  it("[On Play]: a Character of cost 6 cannot attack next turn, only then", () => {
    const g = bare()
      .withHand("p1", cards("x:OP14-111"))
      .withBoard("p2", [character("c6", "OP12-049"), character("c7", "P-021")])
      .build();
    play(g, "x");
    expect(targets(g)).toEqual(["c6"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c6");
    untilTurn(g, 12);
    expect(canAttack(g, "c6")).toBe(false);
    expect(canAttack(g, "c7")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "c6")).toBe(true);
  });

  it("[On Play]: the chosen Character can still block", () => {
    const g = bare()
      .withHand("p1", cards("x:OP14-111"))
      .withBoard("p2", [character("wall", "OP18-109")])
      .build();
    play(g, "x");
    take(g, "wall");
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "wall")).toBe(true);
  });

  it("[On K.O.]: holds for the rest of the turn under way", () => {
    const g = bare("p2")
      .withBoard("p1", [character("x", "OP14-111", REST)])
      .withBoard("p2", [character("a", "OP12-049"), character("b", "OP12-049")])
      .build();
    strike(g, "a", "x");
    take(g, "b");
    expect(canAttack(g, "b")).toBe(false);
    untilTurn(g, 14);
    expect(canAttack(g, "b")).toBe(true);
  });
});

describe("OP14-118 You'll Frighten Me...", () => {
  const defend = (count: number) => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", count))
      .withHand("p1", cards("e:OP14-118"))
      .withBoard("p2", [
        character("up", "P-061"),
        character("down", "FIX-001", REST),
        character("atk", "FIX-001"),
      ])
      .build();
    attack(g, "atk", "p1-leader");
    toCounter(g);
    return g;
  };

  it("[Counter]: with two Life, an active Character cannot attack this turn", () => {
    const g = defend(2);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["up"]);
    expect(canDecline(g)).toBe(true);
    take(g, "up");
    noDefense(g);
    expect(active(g, "p1")).toBe(9);
    expect(canAttack(g, "up")).toBe(false);
    expect(canAttack(g, "p2-leader")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "up")).toBe(true);
  });

  it("[Counter]: nothing with three Life", () => {
    const g = defend(3);
    if (canCounter(g, "e")) {
      counterEvent(g, "e");
      expect(targets(g)).toEqual([]);
      finish(g);
    }
    noDefense(g);
    expect(canAttack(g, "up")).toBe(true);
  });

  it("[Trigger]: plays a Character up to 6000 with a [Trigger], at any Life", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 4, "t:OP14-118"))
      .withHand(
        "p1",
        cards("p6:EB05-052", "p7:OP18-100", "none:FIX-001", "ev:OP18-115"),
      )
      .build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["p6"]);
    triggerOn(g, "p6");
    expect(board(g, "p1")).toEqual(["p6"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP16-119 Marshall.D.Teach", () => {
  const start = () => {
    const g = bare()
      .withHand("p1", cards("x:OP16-119"))
      .withDeckTop(
        "p1",
        cards("a:FIX-001", "b:FIX-002", "c:P-061", "d:FIX-001"),
      )
      .build();
    play(g, "x");
    return g;
  };

  it("one of three cards goes face-down on top of the Life, the rest below the deck", () => {
    const g = start();
    expect(targets(g)).toEqual(["a", "b", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    finish(g);
    expect(life(g, "p1")[0]).toBe("b");
    expect(life(g, "p1")).toHaveLength(4);
    expect(g.state.players.p1.life[0]?.faceUp ?? false).toBe(false);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(deck(g, "p1").slice(-2).sort()).toEqual(["a", "c"]);
  });

  it("none added: all three go below", () => {
    const g = start();
    finish(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(deck(g, "p1").slice(-3).sort()).toEqual(["a", "b", "c"]);
  });

  it("the player chooses the order of the cards placed below the deck", () => {
    const g = start();
    take(g, "b");
    order(g, 1, 0);
    expect(deck(g, "p1").slice(-2)).toEqual(["c", "a"]);
  });

  const hit = (...foes: string[]) => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP16-119"))
      .withTrash("p2", copies(7, "FIX-001", "g"))
      .withBoard(
        "p2",
        foes.map((spec) => {
          const [id, number] = spec.split(":") as [string, string];
          return character(id, number);
        }),
      )
      .build();
    strike(g, "p2-leader", "p1-leader");
    return g;
  };

  it("[Trigger]: a negated 'cannot be removed' Character can then be K.O.'d", () => {
    const g = hit("elder:OP13-089", "c6:OP12-049", "c5:OP12-023");
    expect(triggerTargets(g)).toEqual(["c5", "c6", "elder"]);
    triggerOn(g, "elder");
    expect(targets(g)).toEqual(["c5", "elder"]);
    expect(canDecline(g)).toBe(true);
    take(g, "elder");
    expect(trash(g, "p2")).toContain("elder");
    expect(trash(g, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: without the negation the same Character stays", () => {
    const g = hit("elder:OP13-089", "a:FIX-001");
    triggerTargets(g);
    triggerOn(g, "a");
    if (offers(g).includes("elder")) take(g, "elder");
    finish(g);
    expect(board(g, "p2")).toContain("elder");
  });

  it("[Trigger]: the negation lasts for this turn", () => {
    const g = hit("zoro:OP17-095", "tall:OP17-092");
    expect(cost(g.state, "p2", "tall")).toBeGreaterThanOrEqual(12);
    expect(power(g.state, "p2", "zoro")).toBe(5000);
    triggerTargets(g);
    triggerOn(g, "zoro");
    expect(power(g.state, "p2", "zoro")).toBe(2000);
    finish(g);
    untilTurn(g, 13);
    expect(power(g.state, "p2", "zoro")).toBe(5000);
  });

  it("[Trigger]: 'then' the K.O. also comes with nobody negated", () => {
    const g = hit("a:FIX-001");
    triggerTargets(g);
    decline(g);
    take(g, "a");
    expect(trash(g, "p2")).toContain("a");
  });
});

describe("OP17-107 Charlotte Daifuku", () => {
  it("[Trigger]: is played active", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP17-107"))
      .build();
    hitAndTrigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect(isRested(g, "p1", "t")).toBe(false);
    expect(trash(g, "p1")).toEqual([]);
    expect(active(g, "p1")).toBe(10);
  });

  it("the [Trigger] is optional: the card can go to the hand", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP17-107"))
      .build();
    strike(g, "p2-leader", "p1-leader");
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(hand(g, "p1")).toEqual(["t"]);
  });

  it("is played for three and counters for 2000", () => {
    const g = bare().withHand("p1", cards("x:OP17-107")).build();
    play(g, "x");
    expect(active(g, "p1")).toBe(7);
    const d = bare("p2").withHand("p1", cards("x:OP17-107")).build();
    attack(d, "p2-leader", "p1-leader");
    toCounter(d);
    d.play({ type: "counter", cardInstanceId: "x" });
    expect(defense(d)).toBe(7000);
  });
});

describe("OP17-109 Charlotte Pudding", () => {
  it("a card with a [Trigger] trashed draws three", () => {
    const g = bare()
      .withHand("p1", cards("x:OP17-109", "t:OP18-115", "n:FIX-001"))
      .build();
    play(g, "x");
    accept(g);
    expect(offers(g)).not.toContain("n");
    choose(g, "t");
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(hand(g, "p1")).toHaveLength(4);
  });

  it("no draw without such a card, or when declined", () => {
    const g = bare().withHand("p1", cards("x:OP17-109", "n:FIX-001")).build();
    play(g, "x");
    accept(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["n"]);
    const d = bare().withHand("p1", cards("x:OP17-109", "t:OP18-115")).build();
    play(d, "x");
    decline(d);
    finish(d);
    expect(hand(d, "p1")).toEqual(["t"]);
  });

  it("[Trigger]: a Big Mom Pirates card out of five", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP17-109"))
      .withDeckTop(
        "p1",
        cards(
          "a:OP17-107",
          "b:FIX-001",
          "c:OP17-109",
          "d:FIX-001",
          "e:OP11-105",
          "sixth:OP17-107",
        ),
      )
      .build();
    hitAndTrigger(g);
    expect(targets(g)).toEqual(["a", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "d", "b", "a"]);
  });
});

describe("OP17-112 Charlotte Linlin", () => {
  const field = (turn: "p1" | "p2") =>
    dons(
      bare(turn)
        .withBoard("p1", [
          character("x", "OP17-112"),
          character("four", "OP17-107"),
          character("plain", "FIX-002"),
          character("five", "OP12-112"),
          character("negated", "OP17-107"),
        ])
        .withBoard("p2", [character("foe", "OP17-107")])
        .withNegated("negated"),
      "p1",
      { active: 9, on: { four: turn === "p1" ? 1 : 0 } },
    )
      .allowPartialState()
      .build();

  it("a 4000 base with a [Trigger] becomes 8000 in its own turn", () => {
    const g = field("p1");
    expect(power(g.state, "p1", "four")).toBe(9000);
    expect(power(g.state, "p1", "plain")).toBe(4000);
    expect(power(g.state, "p1", "five")).toBe(5000);
    expect(power(g.state, "p2", "foe")).toBe(4000);
    expect(power(g.state, "p1", "x")).toBe(12000);
  });

  it("FAQ: a negated Character no longer has a [Trigger]", () => {
    expect(power(field("p1").state, "p1", "negated")).toBe(4000);
  });

  it("FAQ: its base power is then 8000, no longer 4000", () => {
    const g = bare()
      .withLeader("p2", ROBIN)
      .withLife("p2", lifeOf("p2", 3, "t:OP14-108"))
      .withBoard("p1", [
        character("x", "OP17-112"),
        character("four", "OP17-107"),
        character("plain", "FIX-002"),
      ])
      .build();
    strike(g, "p1-leader", "p2-leader");
    // The opponent's Rayleigh K.O.s a Character of 7000 base power or less.
    expect(triggerTargets(g)).toEqual(["plain"]);
  });

  it("not in the opponent's turn", () => {
    expect(power(field("p2").state, "p1", "four")).toBe(4000);
  });

  const start = () =>
    bare()
      .withHand("p1", cards("x:OP17-112"))
      .withLife("p2", lifeOf("p2", 3, "trig:OP17-107"))
      .withDeckTop("p1", cards("one:FIX-001", "two:FIX-002"))
      .build();

  it("draws, then can add the next card to its Life", () => {
    const g = start();
    play(g, "x");
    expect(hand(g, "p1")).toEqual(["one"]);
    take(g, "life");
    expect(canDecline(g)).toBe(true);
    addLife(g);
    expect(life(g, "p1")[0]).toBe("two");
    expect(life(g, "p1")).toHaveLength(4);
    expect(life(g, "p2")).toHaveLength(3);
  });

  it("or puts the opponent's top Life card in their hand, without its [Trigger]", () => {
    const g = start();
    play(g, "x");
    take(g, "steal");
    expect(canDecline(g)).toBe(true);
    take(g, targets(g)[0]!);
    expect(hand(g, "p2")).toEqual(["trig"]);
    expect(life(g, "p2")).toHaveLength(2);
    expect(life(g, "p1")).toHaveLength(3);
    expect(g.state.phase).toBe("main");
    expect(g.player).toBe("p1");
  });
});

describe("OP17-114 Sweet 3 Generals", () => {
  const start = (mine: number) =>
    dons(
      bare()
        .withHand("p1", cards("x:OP17-114"))
        .withDeckTop("p1", cards("one:FIX-001", "two:FIX-002"))
        .withBoard("p2", [
          character("a", "P-061"),
          character("b", "OP12-049"),
          character("c", "FIX-001"),
        ]),
      "p1",
      { active: mine, rested: 10 - mine },
    ).build();

  it("two more DON!!: a card, a Life card and -3000 to two Characters", () => {
    const g = start(8);
    play(g, "x");
    accept(g);
    expect(hand(g, "p1")).toEqual(["one"]);
    expect(active(g, "p1")).toBe(0);
    addLife(g);
    expect(life(g, "p1")[0]).toBe("two");
    expect(targets(g)).toEqual(["a", "b", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(offers(g)).not.toContain("a");
    take(g, "c");
    expect(offers(g)).toEqual([]);
    expect(power(g.state, "p2", "a")).toBe(7000);
    expect(power(g.state, "p2", "c")).toBe(-1000);
    expect(board(g, "p2")).toContain("c");
    untilTurn(g, 12);
    expect(power(g.state, "p2", "a")).toBe(10000);
  });

  it("nothing with a single DON!! left", () => {
    const g = start(7);
    play(g, "x");
    accept(g);
    finish(g);
    expect(active(g, "p1")).toBe(1);
    expect(hand(g, "p1")).toEqual([]);
    expect(life(g, "p1")).toHaveLength(3);
    expect(power(g.state, "p2", "a")).toBe(10000);
  });

  it("may be declined", () => {
    const g = start(8);
    play(g, "x");
    decline(g);
    finish(g);
    expect(active(g, "p1")).toBe(2);
    expect(hand(g, "p1")).toEqual([]);
  });

  it("[Trigger]: is played; FAQ: no [On Play] in the opponent's turn", () => {
    const g = bare("p2")
      .withLife("p1", lifeOf("p1", 3, "t:OP17-114"))
      .build();
    hitAndTrigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1")).toBe(10);
    expect(life(g, "p1")).toHaveLength(2);
  });
});
