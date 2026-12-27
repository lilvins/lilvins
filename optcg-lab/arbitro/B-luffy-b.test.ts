// Batch B, deck of Luffy ST10-002 (red/purple), second half.
import { describe, expect, it } from "vitest";
import { allDon, attack, power } from "./table.js";
import {
  accept,
  activate,
  agree,
  asked,
  blockers,
  board,
  c,
  canActivate,
  canPlay,
  counterEvents,
  deck,
  don,
  endTurn,
  field,
  finishBattle,
  h,
  hand,
  isRested,
  life,
  onField,
  opts,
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
const LIGHTNING = "OP09-077";
const KNIFE = "OP05-077";
const GIANT = "OP09-078";
const KO5 = "OP18-115";

describe("OP08-067 Charlotte Pudding", () => {
  const start = (total: number, copiesOnField = 1) =>
    withDonOnField(
      board()
        .withBoard(
          "p1",
          Array.from({ length: copiesOnField }, (_, i) =>
            c(`pud${i + 1}`, "OP08-067"),
          ),
        )
        .withBoard("p2", [c("foe", V.c10p12)])
        .withHand("p1", [h("ev1", KNIFE), h("ev2", KNIFE)]),
      "p1",
      total,
    ).build();
  const knife = (g: ReturnType<typeof start>, id: string) => {
    playCard(g, id);
    agree(g, 1);
    pick(g, "foe");
    accept(g);
  };
  it("replaces a returned DON!! by a rested one, once per turn", () => {
    const g = start(8);
    knife(g, "ev1");
    expect(don(g)).toMatchObject({ active: 6, rested: 2, deck: 2 });
    knife(g, "ev2");
    expect(don(g)).toMatchObject({ active: 4, rested: 3, deck: 3 });
  });
  it("two copies both react to the same return", () => {
    const g = start(8, 2);
    knife(g, "ev1");
    expect(don(g).field).toBe(9);
  });
  it("two copies with only one DON!! to add: the second is spent too", () => {
    const g = start(10, 2);
    knife(g, "ev1");
    expect(don(g).field).toBe(10);
    knife(g, "ev2");
    expect(don(g).field).toBe(9);
  });
  it("does nothing on the opponent's turn", () => {
    const g = board("p2", LUFFY)
      .withBoard("p1", [c("pud", "OP08-067")])
      .withHand("p1", [h("gi", GIANT), h("x", V.c1p2)])
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    useCounterEvent(g, "gi");
    accept(g);
    expect(don(g).deck).toBe(2);
  });
});

describe("OP09-069 Trafalgar Law", () => {
  it("looks at four cards for either type with a cost of 2 or more", () => {
    const g = board()
      .withHand("p1", [h("law", "OP09-069")])
      .withDeckTop("p1", [
        h("heart", KNIFE),
        h("shc", "OP09-063"),
        h("cheap", "OP09-080"),
        h("same", "OP09-069"),
        h("fifth", "OP09-063"),
      ])
      .build();
    playCard(g, "law");
    expect(opts(g)).toEqual(expect.arrayContaining(["heart", "shc"]));
    for (const id of ["cheap", "same", "fifth"])
      expect(opts(g)).not.toContain(id);
    pick(g, "heart");
    settle(g);
    expect(hand(g)).toEqual(["heart"]);
    expect(deck(g)[0]).toBe("fifth");
    expect(deck(g).slice(-3).sort()).toEqual(["cheap", "same", "shc"]);
  });
});

describe("OP09-072 Franky", () => {
  const start = (rest: ReturnType<typeof h>[]) => {
    const g = board()
      .withHand("p1", [h("fr", "OP09-072"), ...rest])
      .build();
    playCard(g, "fr");
    return g;
  };
  it("pays 2 DON!! and a card to draw 2", () => {
    const g = start([h("x", V.c1p2), h("y", V.c1p2)]);
    agree(g, 2);
    pick(g, "x");
    expect(hand(g)).toEqual(["y", "p1-deck-1", "p1-deck-2"]);
    expect(trash(g)).toEqual(["x"]);
    expect(don(g)).toMatchObject({ active: 6, rested: 2, deck: 2 });
  });
  it("without a card to trash nothing can be paid", () => {
    const g = start([]);
    expect(asked(g)).toBe(false);
    expect(don(g).field).toBe(10);
    expect(hand(g)).toEqual([]);
  });
  it("may be declined", () => {
    const g = start([h("x", V.c1p2)]);
    pick(g, "skip");
    expect(hand(g)).toEqual(["x"]);
    expect(don(g).field).toBe(10);
  });
  it("blocks while active only", () => {
    for (const rested of [false, true]) {
      const g = board("p2")
        .withBoard("p1", [c("fr", "OP09-072", { rested })])
        .build();
      attack(g, "p2-leader", "p1-leader");
      expect(blockers(g)).toEqual(rested ? [] : ["fr"]);
    }
  });
});

describe("OP09-077 Gum-Gum Lightning", () => {
  const start = (total = 10) =>
    withDonOnField(
      board()
        .withHand("p1", [h("ev", LIGHTNING), h("kn", KNIFE)])
        .withBoard("p1", [c("mine", V.c1p2)])
        .withBoard("p2", [c("x6", V.c4p6), c("x7", V.c5p7)]),
      "p1",
      total,
    ).build();
  it("K.O.s an opponent's Character with 6000 power, not 7000", () => {
    const g = start();
    playAndPay(g, "ev", 2);
    expect(opts(g)).toContain("x6");
    expect(opts(g)).not.toContain("x7");
    expect(opts(g)).not.toContain("mine");
    pick(g, "x6");
    expect(field(g, "p2")).toEqual(["x7"]);
    expect(don(g)).toMatchObject({ active: 8, rested: 0, deck: 2 });
  });
  it("looks at the current power", () => {
    const g = start();
    playCard(g, "kn");
    agree(g, 1);
    pick(g, "x7");
    playAndPay(g, "ev", 2);
    pick(g, "x7");
    expect(field(g, "p2")).toEqual(["x6"]);
  });
  it("K.O.s nothing when only 1 DON!! is left to return", () => {
    const g = start(2);
    g.state.players.p1.donDeck.push(g.state.players.p1.activeDon.pop()!);
    if (canPlay(g, "ev")) {
      playCard(g, "ev");
      accept(g);
    }
    expect(field(g, "p2")).toEqual(["x6", "x7"]);
  });
  it("[Trigger] adds an active DON!!", () => {
    const g = withDonOnField(
      board("p2").withLife("p1", [h("trg", LIGHTNING), h("l", V.c1p2)]),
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

describe("OP09-078 Gum-Gum Giant", () => {
  const start = (
    leader: string,
    rest: ReturnType<typeof h>[],
    attacker: string = V.c7p9,
  ) => {
    const g = board("p2", leader)
      .withHand("p1", [h("gi", GIANT), ...rest])
      .withBoard("p2", [c("att", attacker)])
      .build();
    attack(g, "att", "p1-leader");
    toCounter(g);
    return g;
  };
  const useIt = (g: ReturnType<typeof start>) => {
    if (!counterEvents(g).includes("gi")) return;
    useCounterEvent(g, "gi");
    agree(g, 2);
    pickIfAsked(g, "x");
    pickIfAsked(g, "p1-leader");
    settle(g);
  };
  it("+4000 stops 9000 against a 6000 Leader, then draws 2", () => {
    const g = start(LUFFY, [h("x", V.c1p2)]);
    useIt(g);
    expect(hand(g)).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(trash(g).sort()).toEqual(["gi", "x"]);
    expect(don(g)).toMatchObject({ field: 8, deck: 2 });
    finishBattle(g);
    expect(life(g)).toHaveLength(3);
    expect(power(g.state, "p1", "p1-leader")).toBe(6000);
  });
  it("+4000 does not stop 10000", () => {
    const g = start(LUFFY, [h("x", V.c1p2)], V.c8p10);
    useIt(g);
    finishBattle(g);
    expect(life(g)).toHaveLength(2);
  });
  it("with another Leader type neither the power nor the cards", () => {
    const g = start("FIX-LEADER-R", [h("x", V.c1p2)], V.c6p8);
    useIt(g);
    expect(hand(g).some((id) => id.startsWith("p1-deck"))).toBe(false);
    finishBattle(g);
    expect(life(g)).toHaveLength(2);
  });
  it("without a second card in hand the cost cannot be paid", () => {
    const g = start(LUFFY, []);
    useIt(g);
    expect(don(g).deck).toBe(0);
    expect(hand(g).some((id) => id.startsWith("p1-deck"))).toBe(false);
    finishBattle(g);
    expect(life(g)).toHaveLength(2);
  });
});

describe("OP10-067 Senor Pink", () => {
  const start = (cards: ReturnType<typeof h>[]) => {
    const g = board()
      .withHand("p1", [h("pink", "OP10-067")])
      .withTrash("p1", cards)
      .build();
    playCard(g, "pink");
    return g;
  };
  it("returns a purple Event of cost 5 or less, then readies a DON!!", () => {
    const g = start([
      h("ev", LIGHTNING),
      h("ev2", KNIFE),
      h("yellow", KO5),
      h("six", "OP11-081"),
      h("chr", "OP09-063"),
      h("st", "OP09-080"),
    ]);
    agree(g, 1);
    expect(opts(g)).toEqual(expect.arrayContaining(["ev", "ev2"]));
    for (const id of ["yellow", "six", "chr", "st"])
      expect(opts(g)).not.toContain(id);
    pick(g, "ev");
    accept(g);
    expect(hand(g)).toEqual(["ev"]);
    expect(don(g)).toMatchObject({ active: 6, rested: 3, deck: 1 });
  });
  it("readies the DON!! even with no Event to take", () => {
    const g = start([]);
    agree(g, 1);
    accept(g);
    expect(don(g)).toMatchObject({ active: 6, rested: 3, deck: 1 });
  });
  it("declined, neither happens", () => {
    const g = start([h("ev", LIGHTNING)]);
    pick(g, "skip");
    expect(hand(g)).toEqual([]);
    expect(don(g)).toMatchObject({ active: 5, rested: 5 });
  });
});

describe("OP13-076 Divine Departure", () => {
  const start = (total: number, given: boolean) => {
    let b = withDonOnField(
      board()
        .withHand("p1", [h("ev", "OP13-076")])
        .withBoard("p1", [c("mine", V.c1p2)])
        .withBoard("p2", [c("foe", V.c10p12)]),
      "p1",
      total,
    );
    if (given) b = b.withGivenDon("p1", "mine", 1);
    return b.build();
  };
  it("rests 5 DON!! for −8000 when some DON!! is given", () => {
    const g = start(6, true);
    playCard(g, "ev");
    if (opts(g).includes("apply")) pick(g, "apply");
    expect(opts(g)).not.toContain("mine");
    pick(g, "foe");
    expect(don(g)).toMatchObject({ active: 0, rested: 5, given: 1 });
    expect(power(g.state, "p2", "foe")).toBe(4000);
    endTurn(g);
    expect(power(g.state, "p2", "foe")).toBe(12000);
  });
  it("nothing with no DON!! given, nor with 4 active DON!!", () => {
    for (const g of [start(5, false), start(5, true)]) {
      if (canPlay(g, "ev")) {
        playCard(g, "ev");
        accept(g);
      }
      expect(power(g.state, "p2", "foe")).toBe(12000);
    }
  });
  const attacked = (
    rest: ReturnType<typeof h>[],
    attacker: string = V.c5p7,
  ) => {
    const g = board("p2")
      .withHand("p1", [h("ev", "OP13-076"), ...rest])
      .withBoard("p2", [c("att", attacker)])
      .build();
    attack(g, "att", "p1-leader");
    toCounter(g);
    return g;
  };
  it("as a [Counter] trashes a card for +3000 and costs no DON!!", () => {
    const g = attacked([h("x", V.c1p2)]);
    useCounterEvent(g, "ev");
    if (opts(g).includes("apply")) pick(g, "apply");
    pickIfAsked(g, "x");
    pickIfAsked(g, "p1-leader");
    settle(g);
    finishBattle(g);
    expect(life(g)).toHaveLength(3);
    expect(trash(g).sort()).toEqual(["ev", "x"]);
    expect(don(g).active).toBe(10);
  });
  it("+3000 does not stop 8000", () => {
    const g = attacked([h("x", V.c1p2)], V.c6p8);
    useCounterEvent(g, "ev");
    accept(g);
    finishBattle(g);
    expect(life(g)).toHaveLength(2);
  });
  it("gives no power without another card to trash", () => {
    const g = attacked([]);
    if (counterEvents(g).includes("ev")) {
      useCounterEvent(g, "ev");
      accept(g);
    }
    finishBattle(g);
    expect(life(g)).toHaveLength(2);
  });
});

describe("P-107 Gol.D.Roger", () => {
  const start = (mine: number, theirs: number) => {
    const g = withDonOnField(
      board()
        .withHand("p1", [h("ro", "P-107")])
        .withState((s) => {
          setDon(s, "p2", theirs);
        }),
      "p1",
      mine,
    ).build();
    playCard(g, "ro");
    return g;
  };
  it("either player's 10 DON!! give the Leader +2000 through the opponent's turn", () => {
    for (const g of [start(10, 5), start(8, 10)]) {
      expect(power(g.state, "p1", "p1-leader")).toBe(7000);
      endTurn(g);
      expect(power(g.state, "p1", "p1-leader")).toBe(7000);
      endTurn(g);
      expect(power(g.state, "p1", "p1-leader")).toBe(5000);
    }
  });
  it("9 on both sides give nothing", () => {
    expect(power(start(9, 9).state, "p1", "p1-leader")).toBe(5000);
  });
});

describe("ST18-001 Uso-Hachi", () => {
  const start = (total: number, frozen = false) => {
    const g = withDonOnField(
      board()
        .withHand("p1", [h("us", "ST18-001"), h("lu", "OP18-118")])
        .withBoard("p1", [c("mine", V.c1p2)])
        .withBoard("p2", [c("x5", V.c5p7), c("x6", V.c6p8)]),
      "p1",
      total,
    ).build();
    if (frozen) {
      playCard(g, "lu");
      allDon(g);
      pick(g, "x5");
      settle(g);
    }
    playCard(g, "us");
    return g;
  };
  it("with 8 DON!! rests an opponent's Character of cost 5 or less", () => {
    const g = start(8);
    expect(opts(g)).toContain("x5");
    expect(opts(g)).not.toContain("x6");
    expect(opts(g)).not.toContain("mine");
    pick(g, "x5");
    expect(isRested(g, "x5")).toBe(true);
  });
  it("not with 7", () => {
    const g = start(7);
    expect(opts(g)).not.toContain("x5");
    settle(g);
    expect(isRested(g, "x5")).toBe(false);
  });
  it("cannot rest a Character that may not be rested", () => {
    const g = start(10, true);
    pickIfAsked(g, "x5");
    settle(g);
    expect(isRested(g, "x5")).toBe(false);
  });
});

describe("ST18-004 Zoro-Juurou", () => {
  it("finds purple {Straw Hat Crew} cards of any kind, itself included", () => {
    const g = board()
      .withHand("p1", [h("zj", "ST18-004")])
      .withDeckTop("p1", [
        h("same", "ST18-004"),
        h("stage", "OP09-080"),
        h("red", "ST21-005"),
        h("purple", "OP10-068"),
        h("ev", LIGHTNING),
        h("sixth", "OP09-063"),
      ])
      .build();
    playCard(g, "zj");
    expect(opts(g)).toEqual(expect.arrayContaining(["same", "stage", "ev"]));
    for (const id of ["red", "purple", "sixth"])
      expect(opts(g)).not.toContain(id);
    pick(g, "ev");
    settle(g);
    expect(hand(g)).toEqual(["ev"]);
    expect(deck(g)[0]).toBe("sixth");
    expect(deck(g).slice(-4).sort()).toEqual([
      "purple",
      "red",
      "same",
      "stage",
    ]);
  });
});

describe("ST21-003 Sanji", () => {
  const start = () => {
    const g = board()
      .withHand("p1", [h("sa", "ST21-003")])
      .withBoard("p1", [
        c("a6", "OP09-063"),
        c("a4", "ST21-005"),
        c("no", V.c6p8),
      ])
      .withBoard("p2", [c("bl", "OP17-074")])
      .build();
    playCard(g, "sa");
    return g;
  };
  it("only the selected Character's attacks cannot be blocked", () => {
    const g = start();
    expect(opts(g)).toContain("a6");
    for (const id of ["a4", "no", "sa"]) expect(opts(g)).not.toContain(id);
    pick(g, "a6");
    attack(g, "a6", "p2-leader");
    expect(blockers(g)).toEqual([]);
    finishBattle(g);
    attack(g, "no", "p2-leader");
    expect(blockers(g)).toEqual(["bl"]);
  });
  it("lasts only this turn, and may select nobody", () => {
    const g = start();
    pick(g, "a6");
    endTurn(g);
    endTurn(g);
    attack(g, "a6", "p2-leader");
    expect(blockers(g)).toEqual(["bl"]);
    const none = start();
    settle(none);
    attack(none, "a6", "p2-leader");
    expect(blockers(none)).toEqual(["bl"]);
  });
});

describe("ST31-004 Monkey.D.Luffy", () => {
  const start = (onLeader: number, leader = LUFFY) => {
    const g = board("p1", leader)
      .withHand("p1", [h("lu", "ST31-004")])
      .withBoard("p1", [c("shc", "OP09-063"), c("no", V.c1p2)])
      .withStage("p1", h("st", "ST31-005"))
      .withBoard("p2", [c("foe", V.c10p12), c("theirs", "OP09-063")])
      .withGivenDon("p1", "p1-leader", onLeader)
      .withGivenDon("p1", "no", 1)
      .build();
    playCard(g, "lu");
    return g;
  };
  it("rushes with 3 DON!! given in all, wherever they are", () => {
    const three = start(2);
    settle(three);
    expect(targetsOf(three, "lu")).toEqual(["p2-leader"]);
    const two = start(1);
    settle(two);
    expect(targetsOf(two, "lu")).toEqual([]);
  });
  const total = (g: ReturnType<typeof start>) => {
    expect(opts(g)).not.toContain("shc");
    for (let i = 0; i < 6 && opts(g).includes("foe"); i += 1) pick(g, "foe");
    settle(g);
    return power(g.state, "p2", "foe");
  };
  it("−1000 for each own {Straw Hat Crew} card, Leader and Stage included", () => {
    expect(total(start(1))).toBe(8000);
    expect(total(start(1, "FIX-LEADER-R"))).toBe(9000);
  });
});

describe("ST31-005 Thousand Sunny", () => {
  it("finds a {Straw Hat Crew} card, another copy included", () => {
    const g = board()
      .withHand("p1", [h("st", "ST31-005")])
      .withDeckTop("p1", [
        h("same", "ST31-005"),
        h("shc", "OP09-063"),
        h("no", V.c1p2),
        h("w7", "OP18-035"),
        h("ev", LIGHTNING),
        h("sixth", "OP09-063"),
      ])
      .build();
    playCard(g, "st");
    expect(opts(g)).toEqual(expect.arrayContaining(["same", "shc", "ev"]));
    for (const id of ["no", "w7", "sixth"]) expect(opts(g)).not.toContain(id);
    pick(g, "same");
    settle(g);
    expect(hand(g)).toEqual(["same"]);
    expect(deck(g).slice(-4).sort()).toEqual(["ev", "no", "shc", "w7"]);
  });
  const ready = (leader: string, rested: number) =>
    withDonOnField(
      board("p1", leader)
        .withStage("p1", h("st", "ST31-005"))
        .withBoard("p1", [c("lu", "P-022"), c("no", "OP09-063")]),
      "p1",
      5,
      rested,
    ).build();
  it("gives one rested DON!! to a [Monkey.D.Luffy], Leader or Character", () => {
    const g = ready(LUFFY, 2);
    activate(g, "st");
    if (opts(g).includes("apply")) pick(g, "apply");
    expect(opts(g)).toContain("lu");
    expect(opts(g)).toContain("p1-leader");
    expect(opts(g)).not.toContain("no");
    pick(g, "lu");
    settle(g);
    expect(onField(g, "lu").attachedDon).toHaveLength(1);
    expect(don(g)).toMatchObject({ active: 3, rested: 1, given: 1 });
    expect(g.state.players.p1.stage?.rested).toBe(true);
    expect(canActivate(g, "st")).toBe(false);
  });
  it("never uses an active DON!!, nor another Leader", () => {
    const g = ready("FIX-LEADER-R", 0);
    if (canActivate(g, "st")) {
      activate(g, "st");
      accept(g);
    }
    expect(don(g)).toMatchObject({ active: 5, given: 0 });
    const one = ready("FIX-LEADER-R", 1);
    activate(one, "st");
    accept(one);
    expect(one.state.players.p1.leaderAttachedDon).toHaveLength(0);
    expect(onField(one, "lu").attachedDon).toHaveLength(1);
  });
});

describe("ST34-004 Charlotte Linlin", () => {
  const start = (rest: ReturnType<typeof h>[], foe: string = V.c10p12) => {
    const g = board()
      .withHand("p1", [h("lin", "ST34-004"), ...rest])
      .withBoard("p1", [c("mine", V.c1p2)])
      .withBoard("p2", [c("foe", foe)])
      .build();
    playCard(g, "lin");
    return g;
  };
  const pays = (g: ReturnType<typeof start>) => {
    agree(g, 4);
    pickIfAsked(g, "x");
  };
  it("puts the top card of the deck on top of the Life, then sets a base power to 0", () => {
    const g = start([h("x", V.c1p2)]);
    pays(g);
    while (asked(g) && !opts(g).includes("foe"))
      pick(
        g,
        opts(g).find((o) => !["skip", "done"].includes(o))!,
      );
    expect(opts(g)).not.toContain("mine");
    pick(g, "foe");
    settle(g);
    expect(life(g)).toEqual([
      "p1-deck-1",
      "p1-life-1",
      "p1-life-2",
      "p1-life-3",
    ]);
    expect(g.state.players.p1.life[0]?.faceUp ?? false).toBe(false);
    expect(don(g)).toMatchObject({ field: 6, deck: 4 });
    expect(trash(g)).toEqual(["x"]);
    expect(power(g.state, "p2", "foe")).toBe(0);
    endTurn(g);
    expect(power(g.state, "p2", "foe")).toBe(12000);
  });
  it("a higher base power set by another effect wins", () => {
    const g = start([h("x", V.c1p2)], "OP15-071");
    expect(power(g.state, "p2", "foe")).toBe(6000);
    pays(g);
    while (asked(g) && !opts(g).includes("foe"))
      pick(
        g,
        opts(g).find((o) => !["skip", "done"].includes(o))!,
      );
    pick(g, "foe");
    expect(power(g.state, "p2", "foe")).toBe(6000);
  });
  it("may be declined", () => {
    const g = start([h("x", V.c1p2)]);
    pick(g, "skip");
    expect(don(g).field).toBe(10);
    expect(hand(g)).toEqual(["x"]);
    expect(life(g)).toHaveLength(3);
  });
  it("as the only card in hand it cannot return the DON!! either", () => {
    const g = start([]);
    expect(asked(g)).toBe(false);
    expect(don(g).field).toBe(10);
    expect(life(g)).toHaveLength(3);
  });
});
