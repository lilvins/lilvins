// Batch B, deck of Luffy ST10-002 (red/purple), first half.
import { describe, expect, it } from "vitest";
import { scenario } from "../support/index.js";
import { attack, power } from "./table.js";
import {
  accept,
  activate,
  agree,
  asked,
  blockers,
  board,
  c,
  canActivate,
  deck,
  don,
  endTurn,
  field,
  finishBattle,
  give,
  h,
  hand,
  isRested,
  life,
  opts,
  pay,
  pick,
  pickIfAsked,
  playAndPay,
  playCard,
  setDon,
  settle,
  targetsOf,
  toCounter,
  toTrigger,
  trash,
  useCounterEvent,
  V,
  withDonOnField,
} from "./b-kit.js";

const LUFFY = "ST10-002";
const MONO = "ST21-001";
const LIGHTNING = "OP09-077";
const KNIFE = "OP05-077";

describe("ST10-002 Monkey.D.Luffy", () => {
  const at = (total: number) =>
    withDonOnField(board("p1", LUFFY), "p1", total).build();
  const attempt = (g: ReturnType<typeof at>) => {
    if (!canActivate(g, "p1-leader")) return;
    activate(g, "p1-leader");
    accept(g);
  };
  it("adds an active DON!! with 8 or with none", () => {
    const eight = at(8);
    attempt(eight);
    expect(don(eight)).toMatchObject({ active: 9, rested: 0, deck: 1 });
    const none = at(0);
    attempt(none);
    expect(don(none)).toMatchObject({ active: 1, rested: 0, deck: 9 });
  });
  it("adds nothing with 7 or with 1", () => {
    for (const total of [7, 1]) {
      const g = at(total);
      attempt(g);
      expect(don(g).field).toBe(total);
    }
  });
  it("counts rested and given DON!!", () => {
    const g = withDonOnField(board("p1", LUFFY), "p1", 8, 3)
      .withGivenDon("p1", "p1-leader", 2)
      .build();
    expect(don(g)).toMatchObject({ active: 3, rested: 3, given: 2 });
    attempt(g);
    expect(don(g)).toMatchObject({ active: 4, field: 9 });
  });
  it("works once per turn", () => {
    const g = at(8);
    attempt(g);
    attempt(g);
    expect(don(g).field).toBe(9);
    expect(canActivate(g, "p1-leader")).toBe(false);
  });
  it("gives nothing on the first turn of the game", () => {
    const g = scenario()
      .seed("arbitro")
      .keepBothHands()
      .withLeader("p1", LUFFY)
      .build();
    const before = don(g).field;
    attempt(g);
    expect(don(g).field).toBe(before);
  });
});

describe("EB04-002 Jewelry Bonney", () => {
  it("looks at four cards for either type, but not for another Bonney", () => {
    const g = board()
      .withHand("p1", [h("bon", "EB04-002")])
      .withDeckTop("p1", [
        h("egg", "ST21-013"),
        h("shc", "OP09-063"),
        h("same", "EB04-002"),
        h("no", V.c1p2),
        h("fifth", "OP09-063"),
      ])
      .build();
    playCard(g, "bon");
    expect(opts(g)).toEqual(expect.arrayContaining(["egg", "shc"]));
    for (const id of ["same", "no", "fifth"]) expect(opts(g)).not.toContain(id);
    pick(g, "egg");
    settle(g);
    expect(hand(g)).toEqual(["egg"]);
    expect(deck(g)[0]).toBe("fifth");
    expect(deck(g).slice(-3).sort()).toEqual(["no", "same", "shc"]);
  });
});

describe("EB04-007 Roronoa Zoro", () => {
  const start = (foe: string) => {
    const g = board()
      .withHand("p1", [h("zo", "EB04-007")])
      .withBoard("p2", [c("foe", foe), c("down", V.c1p2, { rested: true })])
      .build();
    playCard(g, "zo");
    return g;
  };
  it("strengthens the Leader through the opponent's next turn", () => {
    const g = start(V.c5p7);
    expect(power(g.state, "p1", "p1-leader")).toBe(7000);
    endTurn(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(7000);
    endTurn(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });
  it("may attack Characters at once when the opponent has 8000 power", () => {
    const g = start(V.c6p8);
    expect(targetsOf(g, "zo")).toEqual([]);
    activate(g, "zo");
    accept(g);
    expect(targetsOf(g, "zo")).toEqual(["down"]);
    expect(canActivate(g, "zo")).toBe(false);
  });
  it("7000 is not enough, and Zoro's own power does not count", () => {
    const g = start(V.c5p7);
    if (canActivate(g, "zo")) {
      activate(g, "zo");
      accept(g);
    }
    expect(targetsOf(g, "zo")).toEqual([]);
  });
});

describe("EB02-061 Monkey.D.Luffy", () => {
  const played = (theirs: number, leader = LUFFY) => {
    const g = board("p1", leader)
      .withHand("p1", [h("lu", "EB02-061")])
      .withState((s) => {
        setDon(s, "p2", theirs);
      })
      .build();
    playCard(g, "lu");
    return g;
  };
  it("rushes with a multicoloured Leader against 5 DON!!", () => {
    expect(targetsOf(played(5), "lu")).toEqual(["p2-leader"]);
    expect(targetsOf(played(4), "lu")).toEqual([]);
    expect(targetsOf(played(5, MONO), "lu")).toEqual([]);
  });
  it("loses it when the opponent drops to 4 DON!!", () => {
    const g = played(5);
    setDon(g.state, "p2", 4);
    expect(targetsOf(g, "lu")).toEqual([]);
  });
  const ready = (total: number, rested: number, lives = 3) =>
    withDonOnField(
      board("p1", LUFFY)
        .withBoard("p1", [c("lu", "EB02-061")])
        .withState((s) => {
          s.players.p1.life.splice(lives);
        }),
      "p1",
      total,
      rested,
    ).build();
  it("returns 2 active DON!! to stand up, then takes the top Life card", () => {
    const g = ready(6, 3);
    attack(g, "lu", "p2-leader");
    pick(g, "apply");
    pay(g, 2, "active");
    accept(g);
    expect(don(g)).toMatchObject({ active: 1, rested: 3, deck: 6 });
    expect(isRested(g, "lu")).toBe(false);
    expect(hand(g)).toEqual(["p1-life-1"]);
    expect(life(g)).toEqual(["p1-life-2", "p1-life-3"]);
  });
  it("the Life card taken this way does not use its [Trigger]", () => {
    const g = ready(6, 0);
    g.state.players.p1.life.unshift(h("trg", "OP18-038"));
    attack(g, "lu", "p2-leader");
    pick(g, "apply");
    pay(g, 2, "active");
    settle(g);
    expect(hand(g)).toEqual(["trg"]);
    expect(trash(g)).toEqual([]);
  });
  it("only once per turn", () => {
    const g = ready(10, 0);
    attack(g, "lu", "p2-leader");
    pick(g, "apply");
    pay(g, 2, "active");
    accept(g);
    finishBattle(g);
    attack(g, "lu", "p2-leader");
    expect(asked(g)).toBe(false);
    expect(don(g).field).toBe(8);
  });
  it("rested or given DON!! cannot pay", () => {
    const g = ready(6, 5);
    attack(g, "lu", "p2-leader");
    expect(asked(g)).toBe(false);
    const given = ready(6, 4);
    give(given, "lu");
    attack(given, "lu", "p2-leader");
    expect(asked(given)).toBe(false);
  });
  it("may be declined, and stands up even with no Life", () => {
    const no = ready(6, 0);
    attack(no, "lu", "p2-leader");
    pick(no, "skip");
    expect(don(no).field).toBe(6);
    expect(isRested(no, "lu")).toBe(true);
    expect(life(no)).toHaveLength(3);
    const g = ready(6, 0, 0);
    attack(g, "lu", "p2-leader");
    pick(g, "apply");
    pay(g, 2, "active");
    accept(g);
    expect(isRested(g, "lu")).toBe(false);
    expect(hand(g)).toEqual([]);
  });
});

describe("EB02-035 Sanji & Pudding", () => {
  const withEvents = (events: string[]) =>
    board()
      .withBoard("p1", [c("sp", "EB02-035")])
      .withBoard("p2", [c("foe", V.c1p2), c("foe2", V.c1p2)])
      .withHand(
        "p1",
        events.map((e, i) => h(`ev${i + 1}`, e)),
      )
      .build();
  const fire = (g: ReturnType<typeof withEvents>, id: string, n: number) => {
    playCard(g, id);
    agree(g, n);
    settle(g);
  };
  it("gives an active DON!! back when 2 return together, once per turn", () => {
    const g = withEvents([LIGHTNING, LIGHTNING]);
    playCard(g, "ev1");
    pick(g, "apply");
    pay(g, 2);
    pick(g, "foe");
    accept(g);
    expect(don(g)).toMatchObject({ active: 9, rested: 0, deck: 1 });
    playCard(g, "ev2");
    pick(g, "apply");
    pay(g, 2);
    pick(g, "foe2");
    accept(g);
    expect(don(g)).toMatchObject({ active: 7, rested: 0, deck: 3 });
  });
  it("two separate single returns do not count", () => {
    const g = withEvents([KNIFE, KNIFE]);
    fire(g, "ev1", 1);
    fire(g, "ev2", 1);
    expect(don(g).deck).toBe(2);
  });
  it("does nothing on the opponent's turn", () => {
    const g = board("p2", LUFFY)
      .withBoard("p1", [c("sp", "EB02-035")])
      .withHand("p1", [h("gi", "OP09-078"), h("x", V.c1p2)])
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    useCounterEvent(g, "gi");
    accept(g);
    expect(don(g).deck).toBe(2);
  });
  const played = (mine: number, theirs: number) => {
    const g = withDonOnField(
      board()
        .withHand("p1", [h("sp", "EB02-035")])
        .withState((s) => {
          setDon(s, "p2", theirs);
        }),
      "p1",
      mine,
    ).build();
    playCard(g, "sp");
    return hand(g).length;
  };
  it("draws on play with as many DON!! or fewer, not with one more", () => {
    expect(played(7, 7)).toBe(1);
    expect(played(6, 7)).toBe(1);
    expect(played(8, 7)).toBe(0);
  });
});

describe("EB05-033 Nico Robin", () => {
  const start = (mine: number, leader = LUFFY) => {
    const g = withDonOnField(
      board("p1", leader).withHand("p1", [
        h("rob", "EB05-033"),
        h("x", V.c1p2),
        h("y", V.c1p2),
      ]),
      "p1",
      mine,
    ).build();
    playCard(g, "rob");
    return g;
  };
  it("6 DON!! behind: draws 3, trashes 2, adds 4 rested", () => {
    const g = start(4);
    expect(hand(g)).toHaveLength(5);
    pick(g, "x", "p1-deck-2");
    accept(g);
    expect(hand(g).sort()).toEqual(["p1-deck-1", "p1-deck-3", "y"]);
    expect(don(g)).toMatchObject({ active: 3, rested: 5, deck: 2 });
  });
  it("5 behind, or without a {Straw Hat Crew} Leader, nothing at all", () => {
    for (const g of [start(5), start(4, "FIX-LEADER-R")]) {
      const before = don(g).field;
      accept(g);
      expect(hand(g).sort()).toEqual(["x", "y"]);
      expect(don(g).field).toBe(before);
    }
  });
  it("may add fewer than 4 DON!!", () => {
    const g = start(4);
    pick(g, "x", "y");
    settle(g);
    expect(don(g).field).toBe(4);
  });
});

describe("EB05-034 Sugar", () => {
  const start = (total: number) => {
    const g = withDonOnField(
      board()
        .withHand("p1", [h("su", "EB05-034")])
        .withBoard("p1", [c("mine", V.c5p7)])
        .withBoard("p2", [c("foe", V.c5p7)]),
      "p1",
      total,
    ).build();
    playAndPay(g, "su", 2);
    return g;
  };
  it("counts the DON!! after paying: 9 gives −4000 for the turn", () => {
    const g = start(9);
    expect(opts(g)).not.toContain("mine");
    pick(g, "foe");
    settle(g);
    expect(don(g).field).toBe(7);
    expect(power(g.state, "p2", "foe")).toBe(3000);
    endTurn(g);
    expect(power(g.state, "p2", "foe")).toBe(7000);
  });
  it("may be declined", () => {
    const g = withDonOnField(
      board()
        .withHand("p1", [h("su", "EB05-034")])
        .withBoard("p2", [c("foe", V.c5p7)]),
      "p1",
      9,
    ).build();
    playCard(g, "su");
    pick(g, "skip");
    expect(don(g).field).toBe(9);
    expect(power(g.state, "p2", "foe")).toBe(7000);
  });
  it("8 is too few", () => {
    const g = start(8);
    expect(opts(g)).not.toContain("foe");
    settle(g);
    expect(power(g.state, "p2", "foe")).toBe(7000);
  });
});

describe("OP01-016 Nami", () => {
  const start = (cards: string[]) => {
    const g = board()
      .withHand("p1", [h("nami", "OP01-016")])
      .withDeckTop(
        "p1",
        cards.map((n, i) => h(`t${i + 1}`, n)),
      )
      .build();
    playCard(g, "nami");
    return g;
  };
  it("finds the type in any colour, but no other [Nami]", () => {
    const g = start([
      "OP09-063",
      "ST31-005",
      "EB02-017",
      "OP01-016",
      V.c1p2,
      "OP09-063",
    ]);
    expect(opts(g)).toEqual(expect.arrayContaining(["t1", "t2"]));
    for (const id of ["t3", "t4", "t5", "t6"])
      expect(opts(g)).not.toContain(id);
    pick(g, "t1");
    settle(g);
    expect(hand(g)).toEqual(["t1"]);
    expect(deck(g)[0]).toBe("t6");
    expect(deck(g).slice(-4).sort()).toEqual(["t2", "t3", "t4", "t5"]);
  });
  it("puts all five at the bottom when none fits", () => {
    const g = start([V.c1p2, V.c1p2, V.c1p2, V.c1p2, "EB02-017", V.c2p4]);
    settle(g);
    expect(hand(g)).toEqual([]);
    expect(deck(g)[0]).toBe("t6");
    expect(deck(g).slice(-5).sort()).toEqual(["t1", "t2", "t3", "t4", "t5"]);
  });
  it("works with a deck of three without losing the game", () => {
    const g = board()
      .withHand("p1", [h("nami", "OP01-016")])
      .withState((s) => {
        s.players.p1.deck = [
          h("a", V.c1p2),
          h("b", "OP09-063"),
          h("d", V.c1p2),
        ];
      })
      .build();
    playCard(g, "nami");
    pick(g, "b");
    settle(g);
    expect(hand(g)).toEqual(["b"]);
    expect(deck(g).sort()).toEqual(["a", "d"]);
    expect(g.state.winner).toBeNull();
  });
});

describe("OP05-067 Zoro-Juurou", () => {
  const start = (lives: number) => {
    const g = withDonOnField(
      board()
        .withBoard("p1", [c("zj", "OP05-067")])
        .withState((s) => {
          s.players.p1.life = Array.from({ length: lives }, (_, i) =>
            h(`l${i}`, V.c1p2),
          );
        }),
      "p1",
      5,
      5,
    ).build();
    attack(g, "zj", "p2-leader");
    accept(g);
    return don(g);
  };
  it("adds an active DON!! with 3 Life, none with 4", () => {
    expect(start(3)).toMatchObject({ active: 1, rested: 5 });
    expect(start(4)).toMatchObject({ active: 0, rested: 5 });
  });
});

describe("OP05-077 Gamma Knife", () => {
  const start = (total: number) => {
    const g = withDonOnField(
      board()
        .withHand("p1", [h("ev", KNIFE)])
        .withBoard("p1", [c("mine", V.c5p7)])
        .withBoard("p2", [c("foe", V.c5p7)]),
      "p1",
      total,
    ).build();
    playCard(g, "ev");
    return g;
  };
  it("−5000 on an opponent's Character; the DON!! just rested may be the one returned", () => {
    const g = start(2);
    agree(g, 1);
    expect(opts(g)).not.toContain("mine");
    pick(g, "foe");
    expect(power(g.state, "p2", "foe")).toBe(2000);
    expect(don(g)).toMatchObject({ active: 0, rested: 1, deck: 9 });
    endTurn(g);
    expect(power(g.state, "p2", "foe")).toBe(7000);
  });
  it("without returning the DON!! it does nothing", () => {
    const g = start(2);
    pick(g, "skip");
    expect(asked(g)).toBe(false);
    expect(power(g.state, "p2", "foe")).toBe(7000);
    expect(don(g).field).toBe(2);
    expect(trash(g)).toEqual(["ev"]);
  });
  it("[Trigger] adds an active DON!!", () => {
    const g = withDonOnField(
      board("p2").withLife("p1", [h("trg", KNIFE), h("l", V.c1p2)]),
      "p1",
      5,
      5,
    ).build();
    attack(g, "p2-leader", "p1-leader");
    toTrigger(g);
    pick(g, "activate");
    accept(g);
    expect(don(g)).toMatchObject({ active: 1, rested: 5 });
    expect(trash(g)).toEqual(["trg"]);
  });
});

describe("OP05-119 Monkey.D.Luffy", () => {
  const start = () => {
    const g = board()
      .withHand("p1", [h("lu", "OP05-119")])
      .withBoard("p1", [c("a", V.c1p2), c("b", V.c2p4)])
      .withBoard("p2", [c("foe", V.c1p2)])
      .withStage("p1", h("st", "ST31-005"))
      .build();
    playCard(g, "lu");
    return g;
  };
  it("returns 10 DON!! to bottom the other own Characters and take one extra turn", () => {
    const g = start();
    pick(g, "apply");
    pay(g, 10);
    accept(g);
    expect(field(g)).toEqual(["lu"]);
    expect(deck(g).slice(-2).sort()).toEqual(["a", "b"]);
    expect(field(g, "p2")).toEqual(["foe"]);
    expect(g.state.players.p1.stage?.instanceId).toBe("st");
    expect(don(g)).toMatchObject({ field: 0, deck: 10 });
    endTurn(g);
    expect(g.state.turnPlayerId).toBe("p1");
    expect(don(g).active).toBe(2);
    expect(targetsOf(g, "lu")).toContain("p2-leader");
    endTurn(g);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("declined, nothing moves and no turn is added", () => {
    const g = start();
    pick(g, "skip");
    expect(field(g)).toEqual(["a", "b", "lu"]);
    expect(don(g).field).toBe(10);
    endTurn(g);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("rests 1 DON!! to add an active one, once per turn", () => {
    const g = withDonOnField(
      board().withBoard("p1", [c("lu", "OP05-119")]),
      "p1",
      5,
    ).build();
    activate(g, "lu");
    accept(g);
    expect(don(g)).toMatchObject({ active: 5, rested: 1 });
    expect(canActivate(g, "lu")).toBe(false);
    const none = withDonOnField(
      board().withBoard("p1", [c("lu", "OP05-119")]),
      "p1",
      5,
      5,
    ).build();
    expect(canActivate(none, "lu")).toBe(false);
  });
});

describe("OP07-076 Slow-Slow Beam Sword", () => {
  const start = (attacker: string) => {
    const g = board("p2")
      .withHand("p1", [h("ev", "OP07-076")])
      .withBoard("p1", [c("ally", V.c2p4)])
      .withBoard("p2", [c("att", attacker), c("foe", V.c10p12)])
      .build();
    attack(g, "att", "p1-leader");
    toCounter(g);
    useCounterEvent(g, "ev");
    return g;
  };
  const resolve = (g: ReturnType<typeof start>) => {
    agree(g, 1);
    pickIfAsked(g, "p1-leader");
  };
  it("+2000 for this battle and rests any opponent's Character", () => {
    const g = start(V.c4p6);
    resolve(g);
    expect(opts(g)).not.toContain("ally");
    pick(g, "foe");
    expect(isRested(g, "foe")).toBe(true);
    finishBattle(g);
    expect(life(g)).toHaveLength(3);
    expect(don(g)).toMatchObject({ active: 8, rested: 1, deck: 1 });
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });
  it("a tie at 7000 still hits; the rest may be declined", () => {
    const g = start(V.c5p7);
    resolve(g);
    settle(g);
    finishBattle(g);
    expect(life(g)).toHaveLength(2);
    expect(isRested(g, "foe")).toBe(false);
  });
  it("the +2000 may go to a card that is not being attacked", () => {
    const g = start(V.c4p6);
    agree(g, 1);
    expect(opts(g)).toContain("ally");
    pick(g, "ally");
    expect(power(g.state, "p1", "ally")).toBe(6000);
  });
  it("cannot be used in the own Main Phase", () => {
    const g = board()
      .withHand("p1", [h("ev", "OP07-076")])
      .build();
    expect(canActivate(g, "ev")).toBe(false);
  });
  it("[Trigger] adds an active DON!!", () => {
    const g = withDonOnField(
      board("p2").withLife("p1", [h("trg", "OP07-076"), h("l", V.c1p2)]),
      "p1",
      5,
      5,
    ).build();
    attack(g, "p2-leader", "p1-leader");
    toTrigger(g);
    pick(g, "activate");
    accept(g);
    expect(don(g)).toMatchObject({ active: 1, rested: 5 });
  });
});

describe("EB01-061 Mr.2.Bon.Kurei(Bentham)", () => {
  it("adds an active DON!! on play", () => {
    const g = withDonOnField(
      board().withHand("p1", [h("bon", "EB01-061")]),
      "p1",
      6,
    ).build();
    playCard(g, "bon");
    accept(g);
    expect(don(g)).toMatchObject({ active: 3, rested: 4 });
  });
  const ready = () =>
    board()
      .withBoard("p1", [c("bon", "EB01-061"), c("mine", V.c10p12)])
      .withBoard("p2", [c("foe", V.c3p5)])
      .withHand("p1", [h("su", "EB05-034")])
      .build();
  it("copies the power as its base: 5000 and one given DON!! make 6000", () => {
    const g = ready();
    give(g, "bon");
    attack(g, "bon", "p2-leader");
    expect(opts(g)).not.toContain("mine");
    pick(g, "foe");
    settle(g);
    expect(power(g.state, "p1", "bon")).toBe(6000);
    finishBattle(g);
    endTurn(g);
    expect(power(g.state, "p1", "bon")).toBe(1000);
  });
  it("copies the current power, not the printed one", () => {
    const g = ready();
    playAndPay(g, "su", 2);
    pick(g, "foe");
    attack(g, "bon", "p2-leader");
    pick(g, "foe");
    expect(power(g.state, "p1", "bon")).toBe(1000);
    expect(power(g.state, "p2", "foe")).toBe(1000);
  });
  it("may select nobody", () => {
    const g = ready();
    attack(g, "bon", "p2-leader");
    settle(g);
    expect(power(g.state, "p1", "bon")).toBe(1000);
  });
});

describe("ST10-010 Trafalgar Law", () => {
  const start = (theirs: number) =>
    board()
      .withHand("p1", [h("law", "ST10-010")])
      .withHand(
        "p2",
        Array.from({ length: theirs }, (_, i) => h(`o${i}`, V.c1p2)),
      )
      .build();
  it("for 1 DON!! trashes 2 cards, chosen face-down, from a hand of 7", () => {
    const g = start(7);
    playAndPay(g, "law", 1);
    for (const a of g.legalActions())
      if (a.type === "resolve-effect") {
        expect(a.option.kind).toBe("face-down");
        expect(a.optionCardNumber).toBeUndefined();
      }
    expect(g.player).toBe("p1");
    accept(g);
    expect(hand(g, "p2")).toHaveLength(5);
    expect(trash(g, "p2")).toHaveLength(2);
    expect(don(g).deck).toBe(1);
  });
  it("leaves a hand of 6 alone", () => {
    const g = start(6);
    playAndPay(g, "law", 1);
    accept(g);
    expect(hand(g, "p2")).toHaveLength(6);
  });
  it("trashes nothing when the DON!! is not returned", () => {
    const g = start(7);
    playCard(g, "law");
    pick(g, "skip");
    expect(hand(g, "p2")).toHaveLength(7);
  });
  it("blocks", () => {
    const g = board("p2")
      .withBoard("p1", [c("law", "ST10-010")])
      .build();
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual(["law"]);
  });
});
