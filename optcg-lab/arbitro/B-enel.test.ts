// Batch B, deck of Enel OP15-058 (purple).
import { describe, expect, it } from "vitest";
import { copies, scenario } from "../support/index.js";
import { allDon, attack, cost, power } from "./table.js";
import {
  accept,
  activate,
  agree,
  aim,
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
  give,
  h,
  hand,
  isRested,
  life,
  mayReplace,
  onField,
  opts,
  orders,
  pick,
  pickIfAsked,
  playCard,
  refuseReplacement,
  replaceIt,
  settle,
  swing,
  targetsOf,
  toCounter,
  toTrigger,
  trash,
  useCounterEvent,
  V,
  withDonOnField,
} from "./b-kit.js";

const ENEL = "OP15-058";
const ENEL_DECK = "(Purple) Enel - Official Feature Deck";
const OTHER_DECK = "(Green) Roronoa Zoro - Starter Deck 32";
const KO5 = "OP18-115"; // K.O. a Character with a cost of 5 or less
const BOUNCE6 = "OP17-056"; // rest 5 DON!!, return a Character with a cost of 6 or less

const drawn = (g: ReturnType<ReturnType<typeof board>["build"]>) =>
  hand(g).filter((id) => id.startsWith("p1-deck")).length;

describe("OP15-058 Enel", () => {
  const real = (turn: number, side: "p1" | "p2" = "p1") =>
    scenario()
      .decks(
        side === "p1" ? ENEL_DECK : OTHER_DECK,
        side === "p1" ? OTHER_DECK : ENEL_DECK,
      )
      .seed("arbitro")
      .atTurn(turn, { active: side });
  const ready = (
    onField: number,
    rested = 0,
    cards = [c("a", V.c1p2), c("b", V.c1p2)],
  ) =>
    withDonOnField(
      real(11)
        .bareTable()
        .withLeader("p1", ENEL)
        .withLeader("p2", "FIX-LEADER-B"),
      "p1",
      onField,
      rested,
    )
      .withState((s) => {
        for (const p of ["p1", "p2"] as const) {
          s.players[p].deck = copies(20, V.c1p2, `${p}-deck`);
          s.players[p].life = copies(3, V.c1p2, `${p}-life`);
        }
      })
      .withBoard("p1", cards)
      .withBoard("p2", [c("foe", V.c1p2)])
      .build();

  it("plays with 6 DON!! in all", () => {
    const g = real(11).build();
    expect(g.state.players.p1.leaderCardNumber).toBe(ENEL);
    expect(don(g)).toMatchObject({ field: 6, deck: 0 });
    expect(don(g, "p2")).toMatchObject({ field: 10, deck: 0 });
  });
  const addsOn = (turn: number, side: "p1" | "p2") => {
    const g = real(turn, side).build();
    const before = don(g, side).field;
    if (canActivate(g, `${side}-leader`)) {
      activate(g, `${side}-leader`);
      accept(g);
    }
    return don(g, side).field - before;
  };
  it("adds nothing on the first own turn, whoever starts", () => {
    expect(addsOn(1, "p1")).toBe(0);
    expect(addsOn(2, "p2")).toBe(0);
  });
  it("works from the second own turn", () => {
    expect(addsOn(3, "p1")).toBe(3);
    expect(addsOn(4, "p2")).toBe(2);
  });
  it("adds 1 active and 4 rested, then gives 4 rested to one Character", () => {
    const g = ready(1);
    activate(g, "p1-leader");
    for (let i = 0; i < 8 && asked(g); i += 1) {
      const o = opts(g);
      expect(o).not.toContain("foe");
      expect(o).not.toContain("p1-leader");
      pick(g, o.includes("a") ? "a" : o.find((x) => x !== "skip")!);
    }
    expect(don(g)).toMatchObject({ active: 2, rested: 0, given: 4, deck: 0 });
    expect(onField(g, "a").attachedDon).toHaveLength(4);
    expect(canActivate(g, "p1-leader")).toBe(false);
  });
  it("only 4 of 5 rested DON!! may be given", () => {
    const g = ready(1, 1);
    activate(g, "p1-leader");
    for (let i = 0; i < 8 && asked(g); i += 1) {
      const o = opts(g);
      pick(g, o.includes("a") ? "a" : o.find((x) => x !== "skip")!);
    }
    expect(don(g)).toMatchObject({ active: 1, rested: 1, given: 4 });
  });
  it("adds them with no Character to give them to", () => {
    const g = ready(1, 0, []);
    activate(g, "p1-leader");
    accept(g);
    expect(don(g)).toMatchObject({ active: 2, rested: 4, given: 0 });
  });
  it("may give none to a Character that is there", () => {
    const g = ready(1);
    activate(g, "p1-leader");
    allDon(g);
    allDon(g);
    settle(g);
    expect(don(g)).toMatchObject({ active: 2, rested: 4, given: 0 });
  });
  it("still gives rested DON!! with an empty DON!! deck", () => {
    const g = ready(6, 3);
    activate(g, "p1-leader");
    for (let i = 0; i < 8 && asked(g); i += 1) {
      const o = opts(g);
      pick(g, o.includes("b") ? "b" : o.find((x) => x !== "skip")!);
    }
    expect(don(g)).toMatchObject({ active: 3, rested: 0, given: 3 });
  });
});

/** The protection printed on both Enel Characters. */
const protectedEnel = (cardNumber: string) => {
  it("has 10000 power with 6 DON!!, 8000 with 7", () => {
    for (const [total, expected] of [
      [6, 10000],
      [7, 8000],
    ] as const) {
      const g = withDonOnField(
        board().withBoard("p1", [c("en", cardNumber)]),
        "p1",
        total,
      ).build();
      expect(power(g.state, "p1", "en")).toBe(expected);
    }
  });
  const hit = (total: number) => {
    const g = withDonOnField(
      board("p2")
        .withBoard("p1", [c("en", cardNumber)])
        .withHand("p2", [h("ev", BOUNCE6)]),
      "p1",
      total,
    ).build();
    playCard(g, "ev");
    if (opts(g).includes("apply")) pick(g, "apply");
    pickIfAsked(g, "opponent");
    pickIfAsked(g, "en");
    settle(g);
    return field(g);
  };
  it("an opponent's effect cannot remove it with 6 DON!!, but can with 7", () => {
    expect(hit(6)).toEqual(["en"]);
    expect(hit(7)).toEqual([]);
  });
  it("can be K.O.'d in battle", () => {
    const g = withDonOnField(
      board("p2")
        .withBoard("p1", [c("en", cardNumber, { rested: true })])
        .withBoard("p2", [c("att", V.c8p10)]),
      "p1",
      6,
    ).build();
    swing(g, "att", "en");
    expect(trash(g)).toEqual(["en"]);
  });
  it("can be moved by its own player's effect", () => {
    const g = board()
      .withBoard("p1", [c("en", cardNumber)])
      .withHand("p1", [h("lu", "OP05-119")])
      .build();
    playCard(g, "lu");
    agree(g, 10);
    accept(g);
    expect(field(g)).toEqual(["lu"]);
    expect(deck(g).at(-1)).toBe("en");
  });
};

describe("OP15-060 Enel", () => {
  protectedEnel("OP15-060");
  const start = (cards: ReturnType<typeof h>[]) =>
    withDonOnField(
      board()
        .withBoard("p1", [c("en", "OP15-060")])
        .withHand("p1", cards),
      "p1",
      6,
    ).build();
  it("becomes a [Blocker] through the opponent's next turn, then trashes a card", () => {
    const g = start([h("x", V.c1p2), h("y", V.c1p2)]);
    activate(g, "en");
    agree(g, 1);
    pickIfAsked(g, "x");
    expect(trash(g)).toEqual(["x"]);
    expect(don(g).field).toBe(5);
    endTurn(g);
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual(["en"]);
    finishBattle(g);
    endTurn(g);
    endTurn(g);
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual([]);
  });
  it("works with an empty hand, and more than once per turn", () => {
    const g = start([]);
    activate(g, "en");
    agree(g, 1);
    settle(g);
    expect(canActivate(g, "en")).toBe(true);
    endTurn(g);
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual(["en"]);
  });
  it("cannot be used without a DON!!", () => {
    const g = withDonOnField(
      board().withBoard("p1", [c("en", "OP15-060")]),
      "p1",
      0,
    ).build();
    expect(canActivate(g, "en")).toBe(false);
  });
});

/** [On Play] DON!! −1: draw 1 card, shared by the three priests. */
const priest = (cardNumber: string) => {
  const start = () => {
    const g = board()
      .withHand("p1", [h("pr", cardNumber)])
      .build();
    playCard(g, "pr");
    return g;
  };
  it("draws for 1 returned DON!!, or not at all", () => {
    const g = start();
    agree(g, 1);
    expect(hand(g)).toEqual(["p1-deck-1"]);
    expect(don(g)).toMatchObject({ active: 9, rested: 0, deck: 1 });
    const no = start();
    pick(no, "skip");
    expect(hand(no)).toEqual([]);
    expect(don(no).field).toBe(10);
  });
};

describe("OP15-061 Ohm", () => {
  priest("OP15-061");
  const swings = (total: number) => {
    const g = withDonOnField(
      board()
        .withBoard("p1", [c("ohm", "OP15-061"), c("mine", V.c1p2)])
        .withBoard("p2", [c("foe", V.c2p4)]),
      "p1",
      total,
    ).build();
    attack(g, "ohm", "p2-leader");
    return g;
  };
  it("−1000 on attack with 6 DON!!, for the turn", () => {
    const g = swings(6);
    expect(opts(g)).toContain("foe");
    expect(opts(g)).not.toContain("mine");
    pick(g, "foe");
    expect(power(g.state, "p2", "foe")).toBe(3000);
    finishBattle(g);
    expect(power(g.state, "p2", "foe")).toBe(3000);
    endTurn(g);
    expect(power(g.state, "p2", "foe")).toBe(4000);
  });
  it("nothing with 7", () => {
    expect(asked(swings(7))).toBe(false);
  });
});

describe("OP15-066 Satori", () => {
  priest("OP15-066");
  const swings = (total: number) => {
    const g = withDonOnField(
      board().withBoard("p1", [c("sa", "OP15-066")]),
      "p1",
      total,
    ).build();
    attack(g, "sa", "p2-leader");
    return g;
  };
  it("puts both cards on top or both at the bottom, in any order, never one each", () => {
    const first = swings(6);
    const answers = orders(first);
    const reached = answers.map((answer) => {
      const g = swings(6);
      g.submit(answer);
      const d = deck(g).map((id) => id.replace("p1-deck-", ""));
      return `${d.slice(0, 2).join()}..${d.slice(-2).join()}`;
    });
    expect(reached.sort()).toEqual([
      "1,2..19,20",
      "2,1..19,20",
      "3,4..1,2",
      "3,4..2,1",
    ]);
    const split = {
      ...answers[0]!,
      actionId: answers[0]!.actionId.replace(/\|\d$/, "|1"),
      optionId: answers[0]!.optionId.replace(/\|\d$/, "|1"),
    };
    expect(() => first.submit(split)).toThrow();
  });
  it("does not look with 7 DON!!", () => {
    expect(asked(swings(7))).toBe(false);
  });
});

describe("OP15-067 Shura", () => {
  priest("OP15-067");
  const start = (total: number, paying: boolean) => {
    const g = withDonOnField(
      board().withHand("p1", [h("sh", "OP15-067")]),
      "p1",
      total,
    ).build();
    playCard(g, "sh");
    if (paying) agree(g, 1);
    else pick(g, "skip");
    return targetsOf(g, "sh");
  };
  it("rushes with 6 DON!!, also when paying brought them down to 6", () => {
    expect(start(6, false)).toEqual(["p2-leader"]);
    expect(start(7, true)).toEqual(["p2-leader"]);
  });
  it("not with 7", () => {
    expect(start(7, false)).toEqual([]);
    expect(start(8, true)).toEqual([]);
  });
});

describe("OP15-069 Nola", () => {
  const hit = (
    target: string,
    event = KO5,
    ally: string = V.c5p7,
    total = 10,
  ) => {
    const g = withDonOnField(
      board("p2")
        .withBoard("p1", [c("no", "OP15-069"), c("ally", ally)])
        .withHand("p2", [h("ev", event)]),
      "p1",
      total,
    ).build();
    aim(g, "ev", target);
    return g;
  };
  it("returns a DON!! to save a Character with 7000 base power", () => {
    const g = hit("ally");
    expect(g.player).toBe("p1");
    replaceIt(g);
    settle(g);
    expect(field(g)).toEqual(["no", "ally"]);
    expect(don(g)).toMatchObject({ field: 9, deck: 1 });
  });
  it("saves herself, and from a return to hand", () => {
    const g = hit("no", BOUNCE6);
    replaceIt(g);
    settle(g);
    expect(field(g)).toEqual(["no", "ally"]);
    expect(hand(g)).toEqual([]);
    expect(don(g).deck).toBe(1);
  });
  it("may be declined", () => {
    const g = hit("ally");
    refuseReplacement(g);
    expect(field(g)).toEqual(["no"]);
    expect(don(g).field).toBe(10);
  });
  it("not for 8000 base power, not without DON!!", () => {
    const big = hit("ally", BOUNCE6, V.c6p8);
    expect(mayReplace(big)).toBe(false);
    expect(field(big)).toEqual(["no"]);
    const poor = hit("ally", KO5, V.c5p7, 0);
    expect(mayReplace(poor)).toBe(false);
    expect(field(poor)).toEqual(["no"]);
  });
  it("one DON!! saves two Characters removed together", () => {
    const g = board("p2")
      .withBoard("p1", [c("no", "OP15-069"), c("a", V.c1p2), c("b", V.c1p2)])
      .withHand("p2", [h("rak", "OP17-016")])
      .build();
    playCard(g, "rak");
    pick(g, "a", "b");
    replaceIt(g);
    settle(g);
    expect(don(g).field).toBe(9);
    expect(field(g)).toEqual(["no", "a", "b"]);
  });
  it("does not stop a K.O. in battle", () => {
    const g = board("p2")
      .withBoard("p1", [
        c("no", "OP15-069"),
        c("ally", V.c1p2, { rested: true }),
      ])
      .withBoard("p2", [c("att", V.c5p7)])
      .build();
    swing(g, "att", "ally");
    expect(field(g)).toEqual(["no"]);
    expect(don(g).field).toBe(10);
  });
  it("works on the own turn against an opponent's [Trigger]", () => {
    const g = board()
      .withBoard("p1", [c("no", "OP15-069"), c("ally", V.c1p2)])
      .withLife("p2", [h("trg", "OP18-110"), h("l", V.c1p2)])
      .build();
    attack(g, "p1-leader", "p2-leader");
    toTrigger(g);
    pick(g, "activate");
    pick(g, "ally");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    settle(g);
    expect(field(g)).toEqual(["no", "ally"]);
  });
});

describe("OP15-071 Holly", () => {
  const start = (turn: "p1" | "p2") =>
    board(turn)
      .withBoard("p1", [
        c("ho", "OP15-071"),
        c("ohm", "OP15-061"),
        c("ohm2", "OP05-101"),
        c("no", V.c3p5),
      ])
      .withBoard("p2", [c("theirs", "OP15-061")])
      .build();
  const damage = (id: string, extra: number) => {
    const g = start("p1");
    give(g, id, extra);
    attack(g, id, "p2-leader");
    settle(g);
    finishBattle(g);
    return 3 - life(g, "p2").length;
  };
  it("gives [Double Attack] to itself and every [Ohm]", () => {
    expect(damage("ho", 1)).toBe(2);
    expect(damage("ohm", 3)).toBe(2);
    expect(damage("ohm2", 0)).toBe(2);
    expect(damage("no", 0)).toBe(1);
  });
  it("a Leader that has every card name counts as an [Ohm]", () => {
    const wild = (turn: "p1" | "p2") =>
      board(turn, "SEALED-LUFFY")
        .withBoard("p1", [c("ho", "OP15-071")])
        .build();
    expect(power(wild("p2").state, "p1", "p1-leader")).toBe(6000);
    const g = wild("p1");
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
    swing(g, "p1-leader", "p2-leader");
    expect(life(g, "p2")).toHaveLength(1);
  });
  it("base power 6000 on the opponent's turn only", () => {
    const theirs = start("p2");
    const mine = start("p1");
    for (const [id, printed] of [
      ["ho", 4000],
      ["ohm", 2000],
    ] as const) {
      expect(power(theirs.state, "p1", id)).toBe(6000);
      expect(power(mine.state, "p1", id)).toBe(printed);
    }
    expect(power(theirs.state, "p1", "no")).toBe(5000);
    expect(power(theirs.state, "p2", "theirs")).toBe(2000);
    expect(power(mine.state, "p2", "theirs")).toBe(2000);
  });
});

/** The Main effect of the zero-cost Events; the Leader is the yellow or purple [Enel], or somebody else. */
const mainEvent = (
  event: string,
  leader = "OP05-098",
  mine: ReturnType<typeof c>[] = [],
  theirs: ReturnType<typeof c>[] = [],
) => {
  const g = board("p1", leader)
    .withHand("p1", [h("ev", event)])
    .withBoard("p1", mine)
    .withBoard("p2", theirs)
    .build();
  if (canPlay(g, "ev")) playCard(g, "ev");
  return g;
};
/** The [Counter] shared by three of them: +2000 to an [Enel] card. */
const enelCounter = (event: string) => {
  const defend = (leader: string, attacker: string) => {
    const g = board("p2", leader)
      .withHand("p1", [h("ev", event)])
      .withBoard("p1", [c("ally", V.c1p2)])
      .withBoard("p2", [c("att", attacker)])
      .build();
    attack(g, "att", "p1-leader");
    toCounter(g);
    if (counterEvents(g).includes("ev")) {
      useCounterEvent(g, "ev");
      expect(opts(g)).not.toContain("ally");
      pickIfAsked(g, "p1-leader");
      settle(g);
    }
    finishBattle(g);
    expect(don(g).active).toBe(10);
    return life(g).length;
  };
  it("[Counter] +2000 for an [Enel] Leader, nobody else", () => {
    expect(defend("OP05-098", V.c4p6)).toBe(3);
    expect(defend("OP05-098", V.c5p7)).toBe(2);
    expect(defend("FIX-LEADER-R", V.c4p6)).toBe(2);
  });
  it("[Counter] can protect an [Enel] Character", () => {
    const g = board("p2")
      .withHand("p1", [h("ev", event)])
      .withBoard("p1", [c("en", "OP10-025", { rested: true })])
      .withBoard("p2", [c("att", V.c5p7)])
      .build();
    attack(g, "att", "en");
    toCounter(g);
    useCounterEvent(g, "ev");
    pickIfAsked(g, "en");
    settle(g);
    finishBattle(g);
    expect(field(g)).toEqual(["en"]);
  });
};
const needsDon = (event: string, total: number) => {
  it(`does nothing with fewer than ${total} DON!! on the field`, () => {
    const g = withDonOnField(
      board("p1", "OP05-098")
        .withHand("p1", [h("ev", event)])
        .withBoard("p2", [c("foe", V.c1p2, { rested: true })]),
      "p1",
      total - 1,
    ).build();
    if (canPlay(g, "ev")) {
      playCard(g, "ev");
      accept(g);
    }
    expect(drawn(g)).toBe(0);
    expect(don(g).field).toBe(total - 1);
    expect(power(g.state, "p2", "foe")).toBe(2000);
  });
};

/** With active, rested and given DON!! on the field the player says which ones go back. */
const choosesDon = (event: string, price: number) => {
  it(`the player chooses the ${price} DON!! to return, given ones included`, () => {
    for (const [pool, expected] of [
      ["m", { active: 5, rested: 3, given: 2 - price }],
      ["rested", { active: 5, rested: 3 - price, given: 2 }],
      ["active", { active: 5 - price, rested: 3, given: 2 }],
    ] as const) {
      const g = withDonOnField(
        board("p1", "OP05-098")
          .withHand("p1", [h("ev", event)])
          .withBoard("p1", [c("m", V.c1p2)]),
        "p1",
        10,
        3,
      )
        .withGivenDon("p1", "m", 2)
        .build();
      playCard(g, "ev");
      agree(g, price, pool);
      settle(g);
      expect(don(g)).toMatchObject({ ...expected, deck: price });
      if (event !== "OP15-075") expect(drawn(g)).toBe(1);
    }
  });
};

describe("OP15-074 Varie", () => {
  it("draws, then +2 cost through the opponent's next turn", () => {
    const g = mainEvent(
      "OP15-074",
      "OP05-098",
      [c("a", V.c2p4)],
      [c("foe", V.c2p4)],
    );
    agree(g, 1, "active");
    expect(drawn(g)).toBe(1);
    expect(opts(g)).not.toContain("foe");
    pick(g, "a");
    expect(cost(g.state, "p1", "a")).toBe(4);
    expect(don(g)).toMatchObject({ active: 9, deck: 1 });
    endTurn(g);
    expect(cost(g.state, "p1", "a")).toBe(4);
    endTurn(g);
    expect(cost(g.state, "p1", "a")).toBe(2);
  });
  it("draws with no Character on the field", () => {
    const g = mainEvent("OP15-074");
    agree(g, 1, "active");
    expect(drawn(g)).toBe(1);
    expect(don(g).deck).toBe(1);
  });
  it("another Leader gets neither part", () => {
    const g = mainEvent("OP15-074", "FIX-LEADER-R", [c("a", V.c2p4)]);
    accept(g);
    expect(drawn(g)).toBe(0);
    expect(cost(g.state, "p1", "a")).toBe(2);
  });
  needsDon("OP15-074", 1);
  choosesDon("OP15-074", 1);
  enelCounter("OP15-074");
});

describe("OP15-075 El Thor", () => {
  it("+1000 for the turn, then K.O.s 3000 power or less", () => {
    const g = mainEvent(
      "OP15-075",
      "OP05-098",
      [c("a", V.c1p2)],
      [c("x3", V.c1p3), c("x4", V.c2p4)],
    );
    agree(g, 1, "active");
    expect(opts(g)).toContain("p1-leader");
    expect(opts(g)).not.toContain("x3");
    pick(g, "a");
    expect(power(g.state, "p1", "a")).toBe(3000);
    expect(opts(g)).toContain("x3");
    expect(opts(g)).not.toContain("x4");
    expect(opts(g)).not.toContain("a");
    pick(g, "x3");
    expect(field(g, "p2")).toEqual(["x4"]);
    endTurn(g);
    expect(power(g.state, "p1", "a")).toBe(2000);
  });
  it("strengthens even when the opponent has no Character", () => {
    const g = mainEvent("OP15-075");
    agree(g, 1, "active");
    pickIfAsked(g, "p1-leader");
    expect(power(g.state, "p1", "p1-leader")).toBe(6000);
    expect(don(g).deck).toBe(1);
  });
  it("another Leader gets neither part", () => {
    const g = mainEvent(
      "OP15-075",
      "FIX-LEADER-R",
      [c("a", V.c1p2)],
      [c("x3", V.c1p3)],
    );
    accept(g);
    expect(power(g.state, "p1", "a")).toBe(2000);
    expect(field(g, "p2")).toEqual(["x3"]);
  });
  choosesDon("OP15-075", 1);
  enelCounter("OP15-075");
});

describe("OP15-076 Lightning Beast Kiten", () => {
  it("draws, then −1000 for the turn", () => {
    const g = mainEvent(
      "OP15-076",
      "OP05-098",
      [c("a", V.c1p2)],
      [c("foe", V.c2p4)],
    );
    agree(g, 1, "active");
    expect(drawn(g)).toBe(1);
    expect(opts(g)).not.toContain("a");
    pick(g, "foe");
    expect(power(g.state, "p2", "foe")).toBe(3000);
    endTurn(g);
    expect(power(g.state, "p2", "foe")).toBe(4000);
  });
  it("draws with no opponent's Character", () => {
    const g = mainEvent("OP15-076");
    agree(g, 1, "active");
    expect(drawn(g)).toBe(1);
  });
  it("another Leader gets neither part", () => {
    const g = mainEvent("OP15-076", "FIX-LEADER-R", [], [c("foe", V.c2p4)]);
    accept(g);
    expect(drawn(g)).toBe(0);
    expect(power(g.state, "p2", "foe")).toBe(4000);
  });
  needsDon("OP15-076", 1);
  choosesDon("OP15-076", 1);
  enelCounter("OP15-076");
});

describe("OP15-077 Lightning Dragon", () => {
  it("draws with any Leader and keeps a rested Character of 6000 down for one Refresh Phase", () => {
    const g = mainEvent(
      "OP15-077",
      "FIX-LEADER-R",
      [],
      [
        c("x6", V.c4p6, { rested: true }),
        c("x7", V.c5p7, { rested: true }),
        c("up", V.c1p2),
      ],
    );
    agree(g, 1, "active");
    expect(drawn(g)).toBe(1);
    expect(opts(g)).toContain("x6");
    expect(opts(g)).not.toContain("x7");
    expect(opts(g)).not.toContain("up");
    pick(g, "x6");
    endTurn(g);
    expect(isRested(g, "x6")).toBe(true);
    expect(isRested(g, "x7")).toBe(false);
    endTurn(g);
    endTurn(g);
    expect(isRested(g, "x6")).toBe(false);
  });
  it("draws with no rested target", () => {
    const g = mainEvent("OP15-077", "OP05-098", [], [c("up", V.c1p2)]);
    agree(g, 1, "active");
    expect(drawn(g)).toBe(1);
    expect(don(g).deck).toBe(1);
  });
  needsDon("OP15-077", 1);
  choosesDon("OP15-077", 1);
  it("has no [Counter]", () => {
    const g = board("p2", "OP05-098")
      .withHand("p1", [h("ev", "OP15-077")])
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    expect(counterEvents(g)).toEqual([]);
  });
});

describe("OP15-078 Mamaragan", () => {
  it("2 DON!! draw a card and rest a Character of 5000 or less", () => {
    const g = mainEvent(
      "OP15-078",
      "FIX-LEADER-R",
      [c("a", V.c1p2)],
      [c("x5", V.c3p5), c("x6", V.c4p6)],
    );
    agree(g, 2, "active");
    expect(drawn(g)).toBe(1);
    expect(opts(g)).toContain("x5");
    expect(opts(g)).not.toContain("x6");
    expect(opts(g)).not.toContain("a");
    pick(g, "x5");
    expect(isRested(g, "x5")).toBe(true);
    expect(don(g)).toMatchObject({ active: 8, deck: 2 });
  });
  it("draws with no fitting target", () => {
    const g = mainEvent("OP15-078", "OP05-098", [], [c("x6", V.c4p6)]);
    agree(g, 2, "active");
    expect(drawn(g)).toBe(1);
  });
  needsDon("OP15-078", 2);
  choosesDon("OP15-078", 2);
  const defend = (attacker: string, total: number) => {
    const g = withDonOnField(
      board("p2")
        .withHand("p1", [h("ev", "OP15-078")])
        .withBoard("p2", [c("att", attacker)]),
      "p1",
      total,
    ).build();
    attack(g, "att", "p1-leader");
    toCounter(g);
    useCounterEvent(g, "ev");
    pickIfAsked(g, "p1-leader");
    settle(g);
    const cards = drawn(g);
    finishBattle(g);
    return [life(g).length, cards];
  };
  it("[Counter] +1000 for anyone; draws with 6 DON!!, not with 7", () => {
    expect(defend(V.c3p5, 6)).toEqual([3, 1]);
    expect(defend(V.c3p5, 7)).toEqual([3, 0]);
    expect(defend(V.c4p6, 6)).toEqual([2, 1]);
  });
});

describe("OP15-118 Enel", () => {
  protectedEnel("OP15-118");
  const start = (rest: ReturnType<typeof h>[] = []) => {
    const g = withDonOnField(
      board()
        .withHand("p1", [h("en", "OP15-118"), ...rest])
        .withDeckTop("p1", [
          h("a", V.c1p2),
          h("b", KO5),
          h("d", "OP09-080"),
          h("e", V.c2p4),
          h("f", V.c3p5),
          h("sixth", V.c1p2),
        ]),
      "p1",
      7,
    ).build();
    playCard(g, "en");
    return g;
  };
  it("takes any of five cards, bottoms the rest, then trashes a card", () => {
    const g = start([h("x", V.c1p2)]);
    agree(g, 1);
    expect(opts(g)).toEqual(expect.arrayContaining(["a", "b", "d", "e", "f"]));
    expect(opts(g)).not.toContain("sixth");
    pick(g, "b");
    for (let i = 0; i < 4 && asked(g); i += 1) {
      if (opts(g).includes("x")) {
        expect(opts(g)).toContain("b");
        pick(g, "x");
      } else pick(g, opts(g)[0]!);
    }
    expect(hand(g)).toEqual(["b"]);
    expect(trash(g)).toEqual(["x"]);
    expect(deck(g)[0]).toBe("sixth");
    expect(deck(g).slice(-4).sort()).toEqual(["a", "d", "e", "f"]);
    expect(power(g.state, "p1", "en")).toBe(10000);
  });
  it("still trashes a card when none is added", () => {
    const g = start([h("x", V.c1p2)]);
    agree(g, 1);
    pick(
      g,
      opts(g).find((o) => ["skip", "done"].includes(o))!,
    );
    accept(g);
    expect(hand(g)).toEqual([]);
    expect(trash(g)).toEqual(["x"]);
    expect(deck(g).slice(-5).sort()).toEqual(["a", "b", "d", "e", "f"]);
  });
  it("declined, the deck stays as it is", () => {
    const g = start([h("x", V.c1p2)]);
    pick(g, "skip");
    expect(hand(g)).toEqual(["x"]);
    expect(deck(g)[0]).toBe("a");
    expect(don(g).field).toBe(7);
  });
});

describe("OP12-063 Vinsmoke Reiju", () => {
  const start = (events: number) =>
    board("p2")
      .withBoard("p1", [c("re", "OP12-063")])
      .withTrash("p1", [
        ...copies(events, KO5, "ev"),
        ...copies(3, V.c1p2, "chr"),
      ])
      .build();
  it("4 Events in the trash give +2000 power and +5 cost", () => {
    const g = start(4);
    expect(power(g.state, "p1", "re")).toBe(7000);
    expect(cost(g.state, "p1", "re")).toBe(9);
  });
  it("3 Events do not", () => {
    const g = start(3);
    expect(power(g.state, "p1", "re")).toBe(5000);
    expect(cost(g.state, "p1", "re")).toBe(4);
  });
  it("the raised cost keeps her out of reach of a cost-6 effect", () => {
    const g = board("p2")
      .withBoard("p1", [c("re", "OP12-063"), c("other", V.c1p2)])
      .withTrash("p1", copies(4, KO5, "ev"))
      .withHand("p2", [h("ko", KO5)])
      .build();
    playCard(g, "ko");
    expect(opts(g)).toContain("other");
    expect(opts(g)).not.toContain("re");
  });
  it("blocks", () => {
    const g = start(0);
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual(["re"]);
  });
});

describe("OP12-071 Charlotte Pudding", () => {
  it("looks at four cards for a [Sanji] or an Event of any type", () => {
    const g = board()
      .withHand("p1", [h("pu", "OP12-071")])
      .withDeckTop("p1", [
        h("sanji", "ST21-003"),
        h("ev", KO5),
        h("stage", "OP09-080"),
        h("same", "OP12-071"),
        h("fifth", KO5),
      ])
      .build();
    playCard(g, "pu");
    expect(opts(g)).toEqual(expect.arrayContaining(["sanji", "ev"]));
    for (const id of ["stage", "same", "fifth"])
      expect(opts(g)).not.toContain(id);
    pick(g, "ev");
    settle(g);
    expect(hand(g)).toEqual(["ev"]);
    expect(deck(g)[0]).toBe("fifth");
    expect(deck(g).slice(-3).sort()).toEqual(["same", "sanji", "stage"]);
  });
});
