// Batch B, deck of Franky OP18-021 (green/purple).
import { describe, expect, it } from "vitest";
import { allDon, attack, power } from "./table.js";
import {
  activate,
  aim,
  asked,
  blockers,
  board,
  c,
  canActivate,
  counterIds,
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
  pay,
  pick,
  playAndPay,
  playCard,
  refuseReplacement,
  replaceIt,
  setDon,
  settle,
  swing,
  targetsOf,
  toCounter,
  trash,
  V,
  withDonOnField,
} from "./b-kit.js";

const FRANKY = "OP18-021";
const STAGE5 = "OP18-077";
const KO5 = "OP18-115"; // Event: K.O. a Character with a cost of 5 or less
const BOUNCE6 = "OP17-056"; // Event: rest 5 DON!!, return a Character with a cost of 6 or less
const BLOCKER = "OP17-074";

describe("OP18-021 Franky", () => {
  const defended = (attacker: string, handCard: string, leader = FRANKY) => {
    const g = board("p2", leader)
      .withHand("p1", [h("card", handCard)])
      .withBoard("p2", [c("att", attacker)])
      .build();
    attack(g, "att", "p1-leader");
    toCounter(g);
    return g;
  };
  it("lets a Stage in hand be used as a +3000 counter, for free", () => {
    const g = defended(V.c5p7, STAGE5);
    g.play({ type: "counter", cardInstanceId: "card" });
    finishBattle(g);
    expect(life(g)).toHaveLength(3);
    expect(trash(g)).toEqual(["card"]);
    expect(don(g).active).toBe(10);
  });
  it("+3000 is not enough against 8000", () => {
    const g = defended(V.c6p8, STAGE5);
    g.play({ type: "counter", cardInstanceId: "card" });
    finishBattle(g);
    expect(life(g)).toHaveLength(2);
  });
  it("Events get no counter, and another Leader gives none to Stages", () => {
    expect(counterIds(defended(V.c5p7, "OP18-038"))).toEqual([]);
    expect(counterIds(defended(V.c5p7, STAGE5, "FIX-LEADER-R"))).toEqual([]);
  });
  it("the Stage counter can protect a Character", () => {
    const g = board("p2", FRANKY)
      .withHand("p1", [h("st", STAGE5)])
      .withBoard("p1", [c("ally", V.c3p5, { rested: true })])
      .withBoard("p2", [c("att", V.c5p7)])
      .build();
    attack(g, "att", "ally");
    toCounter(g);
    g.play({ type: "counter", cardInstanceId: "st" });
    finishBattle(g);
    expect(field(g)).toContain("ally");
  });

  const main = (total = 10, stage = STAGE5) =>
    withDonOnField(
      board("p1", FRANKY)
        .withHand("p1", [
          h("st", stage),
          h("st2", "ST31-005"),
          h("chr", V.c1p2),
        ])
        .withStage("p1", h("old", "OP09-080")),
      "p1",
      total,
    ).build();
  it("plays a Stage of cost 5 for one returned DON!!, once per turn", () => {
    const g = main();
    activate(g, "p1-leader");
    pay(g, 1, "active");
    expect(opts(g)).toContain("st");
    expect(opts(g)).toContain("st2");
    expect(opts(g)).not.toContain("chr");
    pick(g, "st");
    allDon(g);
    settle(g);
    expect(g.state.players.p1.stage?.instanceId).toBe("st");
    expect(trash(g)).toEqual(["old"]);
    // one returned, then the Stage's own effect adds one rested
    expect(don(g)).toMatchObject({ active: 9, rested: 1, deck: 0 });
    expect(canActivate(g, "p1-leader")).toBe(false);
  });
  it("a Stage of cost 6 may not be chosen", () => {
    const g = main(10, "OP06-041");
    activate(g, "p1-leader");
    pay(g, 1, "active");
    expect(opts(g)).not.toContain("st");
  });
  it("cannot be used with no DON!! on the field", () => {
    expect(canActivate(main(0), "p1-leader")).toBe(false);
  });
  it("the DON!! may be one given to a Character", () => {
    const g = board("p1", FRANKY)
      .withHand("p1", [h("st", STAGE5)])
      .withBoard("p1", [c("ally", V.c1p2)])
      .withGivenDon("p1", "ally", 1)
      .build();
    activate(g, "p1-leader");
    pay(g, 1, "ally");
    pick(g, "st");
    settle(g);
    expect(onField(g, "ally").attachedDon ?? []).toHaveLength(0);
    expect(don(g).active).toBe(9);
  });
  it("is available again on the next own turn", () => {
    const g = main();
    activate(g, "p1-leader");
    pay(g, 1, "active");
    pick(g, "st");
    settle(g);
    endTurn(g);
    endTurn(g);
    expect(canActivate(g, "p1-leader")).toBe(true);
  });
});

describe("EB02-017 Nami", () => {
  const start = () => {
    const g = board()
      .withHand("p1", [h("nami", "EB02-017")])
      .withDeckTop("p1", [
        h("a", "EB02-017"),
        h("b", "OP01-016"),
        h("c", V.c1p2),
        h("d", "OP09-063"),
        h("e", STAGE5),
        h("f", "OP09-063"),
      ])
      .build();
    playCard(g, "nami");
    return g;
  };
  it("offers the type on any kind of card, but never a [Nami]", () => {
    const g = start();
    expect(opts(g)).toEqual(expect.arrayContaining(["d", "e"]));
    for (const id of ["a", "b", "c", "f"]) expect(opts(g)).not.toContain(id);
  });
  it("puts the four others at the bottom", () => {
    const g = start();
    pick(g, "e");
    settle(g);
    expect(hand(g)).toEqual(["e"]);
    expect(deck(g)[0]).toBe("f");
    expect(deck(g).slice(-4).sort()).toEqual(["a", "b", "c", "d"]);
  });
  it("may add nothing", () => {
    const g = start();
    settle(g);
    expect(hand(g)).toEqual([]);
    expect(deck(g).slice(-5).sort()).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("OP18-027 Zoro & Sogeking", () => {
  const leaderPower = (
    leader: string,
    given: number,
    rested = false,
    turn: "p1" | "p2" = "p2",
  ) => {
    let b = board(turn, leader)
      .withBoard("p1", [c("zs", "OP18-027")])
      .withGivenDon("p1", "p1-leader", given);
    if (rested) b = b.withRestedLeader("p1");
    return power(b.build().state, "p1", "p1-leader");
  };
  it("makes the active [Monkey.D.Luffy] Leader 7000 on the opponent's turn", () => {
    expect(leaderPower("OP18-022", 3)).toBe(7000);
    expect(leaderPower("ST10-002", 4)).toBe(7000);
  });
  it("not with 2 DON!!, not rested, not on the own turn, not another Leader", () => {
    expect(leaderPower("OP18-022", 2)).toBe(5000);
    expect(leaderPower("OP18-022", 3, true)).toBe(5000);
    expect(leaderPower("OP18-022", 3, false, "p1")).toBe(8000);
    expect(leaderPower(FRANKY, 3)).toBe(5000);
  });
  const played = () => {
    const g = board()
      .withHand("p1", [h("zs", "OP18-027")])
      .withBoard("p2", [c("x6", V.c6p8), c("x7", V.c7p9), c("bl", BLOCKER)])
      .build();
    playCard(g, "zs");
    allDon(g);
    return g;
  };
  it("sets 2 DON!! active and only reaches a cost of 6 or less", () => {
    const g = played();
    expect(opts(g)).toEqual(expect.arrayContaining(["x6", "bl"]));
    expect(opts(g)).not.toContain("x7");
    pick(g, "x6");
    settle(g);
    expect(don(g)).toMatchObject({ active: 7, rested: 3 });
    endTurn(g);
    expect(targetsOf(g, "x6")).toEqual([]);
    expect(targetsOf(g, "x7")).toContain("p1-leader");
  });
  it("the chosen Blocker is frozen until the end of the opponent's next turn", () => {
    const g = played();
    pick(g, "bl");
    settle(g);
    attack(g, "p1-leader", "p2-leader");
    expect(blockers(g)).toEqual([]);
    finishBattle(g);
    endTurn(g);
    expect(targetsOf(g, "bl")).toEqual([]);
    endTurn(g);
    attack(g, "p1-leader", "p2-leader");
    expect(blockers(g)).toEqual(["bl"]);
  });
});

describe("OP18-029 Tony Tony.Chopper", () => {
  const ready = (rested: number) =>
    withDonOnField(
      board().withBoard("p1", [c("ch", "OP18-029")]),
      "p1",
      5,
      rested,
    ).build();
  it("attacks the turn it is played, and once more with rested DON!! moved to the Leader", () => {
    const g = board()
      .withHand("p1", [h("ch", "OP18-029")])
      .build();
    playCard(g, "ch");
    attack(g, "ch", "p2-leader");
    for (let i = 0; i < 6 && asked(g); i += 1) {
      const o = opts(g);
      pick(g, o.find((x) => !["skip", "done"].includes(x)) ?? o[0]!);
    }
    finishBattle(g);
    expect(don(g)).toMatchObject({ active: 1, rested: 6, given: 3 });
    expect(g.state.players.p1.leaderAttachedDon).toHaveLength(3);
    expect(isRested(g, "ch")).toBe(false);
    swing(g, "ch", "p2-leader");
    expect(isRested(g, "ch")).toBe(true);
    expect(life(g, "p2")).toHaveLength(1);
  });
  it("is set active even when no rested DON!! exists", () => {
    const g = ready(0);
    swing(g, "ch", "p2-leader");
    expect(don(g).given).toBe(0);
    expect(isRested(g, "ch")).toBe(false);
  });
  it("may give no DON!! and still stand up", () => {
    const g = ready(3);
    swing(g, "ch", "p2-leader");
    expect(don(g)).toMatchObject({ active: 2, rested: 3, given: 0 });
    expect(isRested(g, "ch")).toBe(false);
  });
  it("skips only the next Refresh Phase", () => {
    const g = ready(0);
    swing(g, "ch", "p2-leader");
    swing(g, "ch", "p2-leader");
    endTurn(g);
    endTurn(g);
    expect(isRested(g, "ch")).toBe(true);
    endTurn(g);
    endTurn(g);
    expect(isRested(g, "ch")).toBe(false);
  });
  it("still active at the next own turn, it stays active", () => {
    const g = ready(0);
    swing(g, "ch", "p2-leader");
    endTurn(g);
    endTurn(g);
    expect(isRested(g, "ch")).toBe(false);
  });
});

describe("OP18-031 Nico Robin", () => {
  const threatened = (event: string, robinRested = false) =>
    board("p2")
      .withBoard("p1", [
        c("rob", "OP18-031", { rested: robinRested }),
        c("ally", V.c2p4),
      ])
      .withHand("p2", [h("ev", event)])
      .build();
  it("rests to save another Character from K.O.", () => {
    const g = threatened(KO5);
    aim(g, "ev", "ally");
    expect(g.player).toBe("p1");
    replaceIt(g);
    expect(field(g)).toEqual(["rob", "ally"]);
    expect(isRested(g, "rob")).toBe(true);
  });
  it("may be declined", () => {
    const g = threatened(KO5);
    aim(g, "ev", "ally");
    refuseReplacement(g);
    expect(field(g)).toEqual(["rob"]);
    expect(isRested(g, "rob")).toBe(false);
  });
  it("covers a return to hand, and Robin herself", () => {
    const g = threatened(BOUNCE6);
    aim(g, "ev", "rob");
    replaceIt(g);
    expect(field(g)).toEqual(["rob", "ally"]);
    expect(isRested(g, "rob")).toBe(true);
    expect(hand(g)).toEqual([]);
  });
  it("cannot when already rested", () => {
    const g = threatened(KO5, true);
    aim(g, "ev", "ally");
    expect(asked(g)).toBe(false);
    expect(field(g)).toEqual(["rob"]);
  });
  it("cannot when she may not be rested", () => {
    const g = board("p2")
      .withBoard("p1", [c("rob", "OP18-031"), c("ally", V.c2p4)])
      .withHand("p2", [h("luffy", "OP18-118"), h("ev", KO5)])
      .build();
    playCard(g, "luffy");
    allDon(g);
    pick(g, "rob");
    settle(g);
    aim(g, "ev", "ally");
    expect(asked(g)).toBe(false);
    expect(field(g)).toEqual(["rob"]);
  });
  it("does not replace a K.O. in battle", () => {
    const g = board("p2")
      .withBoard("p1", [
        c("rob", "OP18-031"),
        c("ally", V.c2p4, { rested: true }),
      ])
      .withBoard("p2", [c("att", V.c5p7)])
      .build();
    swing(g, "att", "ally");
    expect(field(g)).toEqual(["rob"]);
    expect(isRested(g, "rob")).toBe(false);
  });
  it("does not work on the own turn", () => {
    const g = board()
      .withBoard("p1", [c("rob", "OP18-031"), c("ally", V.c2p4)])
      .withLife("p2", [h("trg", "OP18-110"), h("l2", V.c1p2)])
      .build();
    attack(g, "p1-leader", "p2-leader");
    for (let i = 0; i < 4 && g.state.phase !== "trigger"; i += 1) g.pass();
    pick(g, "activate");
    pick(g, "ally");
    expect(asked(g)).toBe(false);
    expect(field(g)).toEqual(["rob"]);
  });

  const ending = () =>
    withDonOnField(
      board("p1", FRANKY)
        .withRestedLeader("p1")
        .withBoard("p1", [
          c("rob", "OP18-031", { rested: true }),
          c("w7", "OP18-035", { rested: true }),
          c("no", V.c2p4, { rested: true }),
        ])
        .withBoard("p2", [c("foe", "OP18-035", { rested: true })]),
      "p1",
      5,
      3,
    ).build();
  it("at the end of the turn readies one {Water Seven} card (Leader included) and one DON!!", () => {
    const g = ending();
    g.pass();
    expect(opts(g)).toEqual(expect.arrayContaining(["rob", "w7"]));
    expect(opts(g).some((o) => o.includes("leader"))).toBe(true);
    expect(opts(g)).not.toContain("no");
    expect(opts(g)).not.toContain("foe");
    pick(g, "w7");
    for (let i = 0; i < 3 && asked(g); i += 1)
      pick(
        g,
        opts(g).find((o) => !["skip", "done"].includes(o))!,
      );
    expect(isRested(g, "w7")).toBe(false);
    expect(isRested(g, "rob")).toBe(true);
    expect(don(g)).toMatchObject({ active: 3, rested: 2 });
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = board("p2")
      .withBoard("p1", [c("rob", "OP18-031", { rested: true })])
      .build();
    g.pass();
    expect(g.events.some((e) => e.type === "don-activated")).toBe(false);
    expect(asked(g)).toBe(false);
  });
});

describe("OP18-034 Franky", () => {
  const start = (extra: ReturnType<typeof h>[] = [], stage?: string) => {
    let b = board()
      .withHand("p1", [
        h("fr", "OP18-034"),
        h("shc", "ST14-010"),
        h("fam", "OP18-072"),
        h("big", "OP10-014"),
        h("no", V.c1p2),
        ...extra,
      ])
      .withBoard("p2", [c("x6", V.c6p8), c("x7", V.c7p9)]);
    if (stage) b = b.withStage("p1", h("stage", stage));
    const g = b.build();
    playCard(g, "fr");
    return g;
  };
  it("plays either type up to a cost of 5, for free", () => {
    const g = start();
    expect(opts(g)).toEqual(expect.arrayContaining(["shc", "fam"]));
    expect(opts(g)).not.toContain("big");
    expect(opts(g)).not.toContain("no");
    pick(g, "fam");
    settle(g);
    expect(field(g)).toEqual(["fr", "fam"]);
    expect(don(g).active).toBe(4);
  });
  it("a Stage may be played, and then it counts for the rest effect", () => {
    const g = start([h("st", STAGE5)]);
    pick(g, "st");
    expect(opts(g)).toContain("x6");
    expect(opts(g)).not.toContain("x7");
    pick(g, "x6");
    settle(g);
    expect(isRested(g, "x6")).toBe(true);
  });
  it("still rests a Character when nothing is played", () => {
    const g = start([], STAGE5);
    pick(
      g,
      opts(g).find((o) => ["skip", "done", "none"].includes(o))!,
    );
    pick(g, "x6");
    expect(isRested(g, "x6")).toBe(true);
    expect(field(g)).toEqual(["fr"]);
  });
  it("rests nothing with a cheaper Stage or none", () => {
    for (const stage of ["OP09-080", undefined]) {
      const g = start([], stage);
      pick(g, "shc");
      expect(opts(g)).not.toContain("x6");
      settle(g);
      expect(isRested(g, "x6")).toBe(false);
    }
  });
});

describe("OP18-038 Shoot Down That Flag.", () => {
  const start = () => {
    const g = board()
      .withHand("p1", [h("ev", "OP18-038")])
      .withDeckTop("p1", [
        h("so", "EB02-024"),
        h("sh", "OP09-063"),
        h("same", "OP18-038"),
        h("no", V.c1p2),
        h("w7", "OP18-035"),
        h("sixth", "OP09-063"),
      ])
      .build();
    playCard(g, "ev");
    return g;
  };
  it("finds [Sogeking] or the type, itself included", () => {
    const g = start();
    expect(opts(g)).toEqual(expect.arrayContaining(["so", "sh", "same"]));
    for (const id of ["no", "w7", "sixth"]) expect(opts(g)).not.toContain(id);
    pick(g, "so");
    settle(g);
    expect(hand(g)).toEqual(["so"]);
    expect(deck(g)[0]).toBe("sixth");
    expect(deck(g).slice(-4).sort()).toEqual(["no", "same", "sh", "w7"]);
    expect(trash(g)).toEqual(["ev"]);
  });
  it("[Trigger] draws a card", () => {
    const g = board("p2")
      .withLife("p1", [h("trg", "OP18-038"), h("l2", V.c1p2)])
      .build();
    attack(g, "p2-leader", "p1-leader");
    for (let i = 0; i < 4 && g.state.phase !== "trigger"; i += 1) g.pass();
    pick(g, "activate");
    settle(g);
    expect(hand(g)).toEqual(["p1-deck-1"]);
    expect(trash(g)).toEqual(["trg"]);
  });
});

describe("OP18-061 Iceburg", () => {
  const start = () => {
    const g = board()
      .withHand("p1", [h("ice", "OP18-061")])
      .withDeckTop("p1", [
        h("st", "OP08-020"),
        h("w1", "OP18-035"),
        h("w2", "OP18-038"),
        h("no", V.c1p2),
        h("shc", "OP09-063"),
      ])
      .build();
    playCard(g, "ice");
    return g;
  };
  it("takes any Stage or {Water Seven} card, two in total", () => {
    const g = start();
    expect(opts(g)).toEqual(expect.arrayContaining(["st", "w1", "w2"]));
    expect(opts(g)).not.toContain("no");
    expect(opts(g)).not.toContain("shc");
    pick(g, "st", "w1");
    expect(opts(g)).not.toContain("w2");
    settle(g);
    expect(hand(g).sort()).toEqual(["st", "w1"]);
    expect(deck(g).slice(-3).sort()).toEqual(["no", "shc", "w2"]);
  });
  it("may stop after one", () => {
    const g = start();
    pick(g, "w2");
    settle(g);
    expect(hand(g)).toEqual(["w2"]);
  });
});

describe("OP18-066 Zambai", () => {
  const start = (stage?: string) => {
    let b = board().withHand("p1", [h("zam", "OP18-066")]);
    if (stage) b = b.withStage("p1", h("st", stage));
    const g = b.build();
    playCard(g, "zam");
    settle(g);
    return g;
  };
  it("K.O.s the own Stage to attack on the turn it is played", () => {
    const g = start(STAGE5);
    expect(targetsOf(g, "zam")).toEqual([]);
    activate(g, "zam");
    for (let i = 0; i < 3 && asked(g); i += 1)
      pick(
        g,
        opts(g).find((o) => !["skip", "done"].includes(o))!,
      );
    expect(g.state.players.p1.stage).toBeNull();
    expect(trash(g)).toEqual(["st"]);
    expect(targetsOf(g, "zam")).toEqual(["p2-leader"]);
  });
  it("needs a Stage, with a cost of 5 or less", () => {
    expect(canActivate(start(), "zam")).toBe(false);
    expect(canActivate(start("OP06-041"), "zam")).toBe(false);
  });
});

describe("OP18-070 Tom", () => {
  const start = (rest: ReturnType<typeof h>[]) =>
    board()
      .withHand("p1", [h("tom", "OP18-070"), ...rest])
      .withTrash("p1", [
        h("s1", STAGE5),
        h("s2", "OP06-041"),
        h("s3", "OP09-080"),
        h("ch", V.c1p2),
        h("ev", "OP18-038"),
      ])
      .build();
  it("returns 1 DON!! and trashes a card for two Stages of any cost", () => {
    const g = start([h("x", V.c1p2)]);
    playAndPay(g, "tom", 1);
    if (opts(g).includes("x")) pick(g, "x");
    expect(opts(g)).toEqual(expect.arrayContaining(["s1", "s2", "s3"]));
    expect(opts(g)).not.toContain("ch");
    expect(opts(g)).not.toContain("ev");
    pick(g, "s1", "s2");
    expect(asked(g)).toBe(false);
    expect(hand(g).sort()).toEqual(["s1", "s2"]);
    expect(trash(g)).toContain("x");
    expect(don(g)).toMatchObject({ active: 9, rested: 0, deck: 1 });
  });
  it("a Stage trashed for the cost can be taken back", () => {
    const g = start([h("own", STAGE5)]);
    playAndPay(g, "tom", 1);
    if (opts(g).includes("own")) pick(g, "own");
    pick(g, "own");
    settle(g);
    expect(hand(g)).toEqual(["own"]);
  });
  it("without a card to trash the DON!! cannot be paid either", () => {
    const g = start([]);
    playCard(g, "tom");
    expect(asked(g)).toBe(false);
    expect(don(g).field).toBe(10);
    expect(hand(g)).toEqual([]);
  });
  it("may be declined at no cost", () => {
    const g = start([h("x", V.c1p2)]);
    playCard(g, "tom");
    pick(g, "skip");
    expect(don(g).field).toBe(10);
    expect(hand(g)).toEqual(["x"]);
  });
});

describe("OP18-072 The Franky Family", () => {
  it("blocks", () => {
    const g = board("p2")
      .withBoard("p1", [c("fam", "OP18-072")])
      .build();
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual(["fam"]);
  });
  const start = (playedNow: boolean, stage: string | null = STAGE5) => {
    let b = board()
      .withHand("p1", playedNow ? [h("fam", "OP18-072")] : [])
      .withBoard("p1", playedNow ? [] : [c("fam", "OP18-072")])
      .withBoard("p2", [c("foe", V.c5p7)]);
    if (stage) b = b.withStage("p1", h("st", stage));
    const g = b.build();
    if (playedNow) playCard(g, "fam");
    return g;
  };
  it("K.O.s a Stage for −3000 on the turn it is played, until the turn ends", () => {
    const g = start(true);
    activate(g, "fam");
    for (let i = 0; i < 4 && asked(g); i += 1) {
      const o = opts(g);
      pick(g, o.includes("foe") ? "foe" : o.find((x) => x !== "skip")!);
    }
    expect(trash(g)).toEqual(["st"]);
    expect(power(g.state, "p2", "foe")).toBe(4000);
    expect(canActivate(g, "fam")).toBe(false);
    endTurn(g);
    expect(power(g.state, "p2", "foe")).toBe(7000);
  });
  it("played by Franky's effect also counts as played on this turn", () => {
    const g = board()
      .withHand("p1", [h("fr", "OP18-034"), h("fam", "OP18-072")])
      .withStage("p1", h("st", "OP09-080"))
      .withBoard("p2", [c("foe", V.c5p7)])
      .build();
    playCard(g, "fr");
    pick(g, "fam");
    settle(g);
    activate(g, "fam");
    for (let i = 0; i < 4 && asked(g); i += 1) {
      const o = opts(g);
      pick(g, o.includes("foe") ? "foe" : o.find((y) => y !== "skip")!);
    }
    expect(power(g.state, "p2", "foe")).toBe(4000);
  });
  it("gives nothing when it was played on an earlier turn", () => {
    const g = start(false);
    if (canActivate(g, "fam")) {
      activate(g, "fam");
      for (let i = 0; i < 4 && asked(g); i += 1) {
        const o = opts(g);
        expect(o).not.toContain("foe");
        pick(
          g,
          o.find((x) => x !== "skip")!,
        );
      }
    }
    expect(power(g.state, "p2", "foe")).toBe(7000);
  });
  it("needs a Stage with a cost of 5 or less", () => {
    expect(canActivate(start(true, null), "fam")).toBe(false);
    expect(canActivate(start(true, "OP06-041"), "fam")).toBe(false);
  });
});

describe("OP18-075 Thousand Sunny", () => {
  it("draws, then adds a rested DON!!", () => {
    const g = withDonOnField(
      board().withHand("p1", [h("st", "OP18-075")]),
      "p1",
      8,
    ).build();
    playCard(g, "st");
    allDon(g);
    expect(hand(g)).toEqual(["p1-deck-1"]);
    expect(don(g)).toMatchObject({ active: 3, rested: 6, deck: 1 });
  });
  it("still draws with an empty DON!! deck", () => {
    const g = board()
      .withHand("p1", [h("st", "OP18-075")])
      .build();
    playCard(g, "st");
    settle(g);
    expect(hand(g)).toEqual(["p1-deck-1"]);
    expect(don(g).field).toBe(10);
  });
  const ready = (total = 10, stageRested = false) =>
    withDonOnField(
      board()
        .withStage("p1", { ...h("st", "OP18-075"), rested: stageRested })
        .withBoard("p1", [
          c("s7", "ST14-010", { rested: true }),
          c("s8", "OP10-014", { rested: true }),
          c("no", V.c2p4, { rested: true }),
        ]),
      "p1",
      total,
    ).build();
  it("readies a {Straw Hat Crew} Character of 7000 or less", () => {
    const g = ready();
    activate(g, "st");
    pay(g, 2, "active");
    expect(opts(g)).toContain("s7");
    expect(opts(g)).not.toContain("s8");
    expect(opts(g)).not.toContain("no");
    pick(g, "s7");
    expect(isRested(g, "s7")).toBe(false);
    expect(don(g)).toMatchObject({ field: 8, deck: 2 });
    expect(g.state.players.p1.stage?.rested).toBe(true);
    expect(canActivate(g, "st")).toBe(false);
  });
  it("needs 2 DON!! and an active Stage", () => {
    expect(canActivate(ready(1), "st")).toBe(false);
    expect(canActivate(ready(10, true), "st")).toBe(false);
  });
});

describe("OP18-076 Shark Submerge 3", () => {
  it("draws, then adds a rested DON!!", () => {
    const g = withDonOnField(
      board().withHand("p1", [h("st", "OP18-076")]),
      "p1",
      8,
    ).build();
    playCard(g, "st");
    allDon(g);
    expect(hand(g)).toEqual(["p1-deck-1"]);
    expect(don(g)).toMatchObject({ active: 3, rested: 6, deck: 1 });
  });
  const attacked = (leader = FRANKY, tweak = 0) => {
    const g = board("p2", leader)
      .withStage("p1", h("st", "OP18-076"))
      .withBoard("p1", [c("a", V.c1p2), c("b", V.c1p2), c("d", V.c1p2)])
      .withBoard("p2", [c("att", V.c5p7), c("att2", V.c5p7)])
      .withState((s) => {
        if (tweak !== 0)
          s.players.p1.leaderPowerModifiers = [
            { amount: tweak, expiresAtTurn: s.turn },
          ];
      })
      .build();
    attack(g, "att", "p1-leader");
    return g;
  };
  it("raises the Leader and two Characters for the whole turn", () => {
    const g = attacked();
    expect(g.player).toBe("p1");
    if (opts(g).includes("apply")) pick(g, "apply");
    pick(g, "a", "b");
    expect(opts(g)).not.toContain("d");
    settle(g);
    finishBattle(g);
    expect(g.state.players.p1.stage?.rested).toBe(true);
    expect(power(g.state, "p1", "p1-leader")).toBe(6000);
    expect(power(g.state, "p1", "a")).toBe(3000);
    expect(power(g.state, "p1", "b")).toBe(3000);
    expect(power(g.state, "p1", "d")).toBe(2000);
    endTurn(g);
    expect(power(g.state, "p1", "p1-leader")).toBe(5000);
  });
  it("skips a Leader of 6000, unless its power was lowered to 5000", () => {
    for (const [tweak, expected] of [
      [0, 6000],
      [-1000, 6000],
    ] as const) {
      const g = attacked("ST10-002", tweak);
      if (opts(g).includes("apply")) pick(g, "apply");
      pick(g, "a");
      settle(g);
      expect(power(g.state, "p1", "p1-leader")).toBe(expected);
      expect(power(g.state, "p1", "a")).toBe(3000);
    }
  });
  it("may be declined, and does not react to the own attack", () => {
    const g = attacked();
    pick(g, "skip");
    expect(g.state.players.p1.stage?.rested).toBe(false);
    const mine = board().withStage("p1", h("st", "OP18-076")).build();
    attack(mine, "p1-leader", "p2-leader");
    expect(asked(mine)).toBe(false);
  });
});

describe("OP18-077 White Hobby Horse 1", () => {
  it("draws, then adds a rested DON!!", () => {
    const g = withDonOnField(
      board().withHand("p1", [h("st", "OP18-077")]),
      "p1",
      8,
    ).build();
    playCard(g, "st");
    allDon(g);
    expect(hand(g)).toEqual(["p1-deck-1"]);
    expect(don(g)).toMatchObject({ active: 3, rested: 6, deck: 1 });
  });
  it("lets a fresh {Straw Hat Crew} Character attack Characters, not the Leader", () => {
    const g = board()
      .withStage("p1", h("st", "OP18-077"))
      .withHand("p1", [h("shc", "OP09-063"), h("no", V.c1p2)])
      .withBoard("p2", [c("down", V.c2p4, { rested: true }), c("up", V.c2p4)])
      .build();
    playCard(g, "shc");
    playCard(g, "no");
    expect(targetsOf(g, "shc")).toEqual([]);
    activate(g, "st");
    expect(opts(g)).toContain("shc");
    expect(opts(g)).not.toContain("no");
    pick(g, "shc");
    expect(targetsOf(g, "shc")).toEqual(["down"]);
    expect(g.state.players.p1.stage?.rested).toBe(true);
    expect(canActivate(g, "st")).toBe(false);
  });
});

describe("OP18-078 Mini-Merry", () => {
  it("draws, then adds a rested DON!!", () => {
    const g = withDonOnField(
      board().withHand("p1", [h("st", "OP18-078")]),
      "p1",
      8,
    ).build();
    playCard(g, "st");
    allDon(g);
    expect(hand(g)).toEqual(["p1-deck-1"]);
    expect(don(g)).toMatchObject({ active: 3, rested: 6, deck: 1 });
  });
  const ready = (rested: number) =>
    withDonOnField(
      board()
        .withStage("p1", h("st", "OP18-078"))
        .withBoard("p1", [
          c("a", V.c1p2),
          c("b", V.c1p2),
          c("d", V.c1p2),
          c("e", V.c1p2),
        ]),
      "p1",
      8,
      rested,
    ).build();
  it("gives one rested DON!! each to four cards at most", () => {
    const g = ready(5);
    activate(g, "st");
    if (opts(g).includes("apply")) pick(g, "apply");
    pick(g, "a");
    if (asked(g)) expect(opts(g)).not.toContain("a");
    pick(g, "b", "d", "e");
    settle(g);
    expect(don(g)).toMatchObject({ active: 3, rested: 1, given: 4 });
    for (const id of ["a", "b", "d", "e"])
      expect(onField(g, id).attachedDon).toHaveLength(1);
    expect(g.state.players.p1.leaderAttachedDon).toHaveLength(0);
  });
  it("the Leader may be one of them, and active DON!! are never used", () => {
    const g = ready(2);
    activate(g, "st");
    if (opts(g).includes("apply")) pick(g, "apply");
    pick(
      g,
      opts(g).find((o) => o.includes("leader"))!,
      "a",
    );
    settle(g);
    expect(don(g)).toMatchObject({ active: 6, rested: 0, given: 2 });
    expect(g.state.players.p1.leaderAttachedDon).toHaveLength(1);
  });
});

describe("OP18-118 Monkey.D.Luffy", () => {
  it("sets 3 DON!! active and freezes a Character of any cost", () => {
    const g = board()
      .withHand("p1", [h("lu", "OP18-118")])
      .withBoard("p2", [c("x", V.c10p12), c("y", V.c1p2)])
      .build();
    playCard(g, "lu");
    allDon(g);
    pick(g, "x");
    settle(g);
    expect(don(g)).toMatchObject({ active: 4, rested: 6 });
    endTurn(g);
    expect(targetsOf(g, "x")).toEqual([]);
    expect(targetsOf(g, "y")).toContain("p1-leader");
    endTurn(g);
    endTurn(g);
    expect(targetsOf(g, "x")).toContain("p1-leader");
  });
  it("at the end of the turn readies one {Water Seven} card, himself included", () => {
    const g = board()
      .withBoard("p1", [
        c("lu", "OP18-118", { rested: true }),
        c("w7", "OP18-035", { rested: true }),
        c("no", V.c1p2, { rested: true }),
      ])
      .build();
    g.pass();
    expect(opts(g)).toEqual(expect.arrayContaining(["lu", "w7"]));
    expect(opts(g)).not.toContain("no");
    pick(g, "lu");
    settle(g);
    expect(isRested(g, "lu")).toBe(false);
    expect(isRested(g, "w7")).toBe(true);
  });
});

describe("PRB02-005 Monkey.D.Luffy", () => {
  const start = (leader: string, theirs: number) => {
    const g = board("p1", leader)
      .withHand("p1", [h("lu", "PRB02-005")])
      .withState((s) => {
        setDon(s, "p2", theirs);
      })
      .build();
    playCard(g, "lu");
    settle(g);
    endTurn(g);
    return g;
  };
  it("rests 1 DON!! at the start of the opponent's next Main Phase, even with more by then", () => {
    const g = start(FRANKY, 7);
    expect(don(g, "p2")).toMatchObject({ active: 8, rested: 1 });
    endTurn(g);
    endTurn(g);
    expect(don(g, "p2")).toMatchObject({ rested: 0 });
  });
  it("not against 8 DON!!, not with a one-coloured Leader", () => {
    expect(don(start(FRANKY, 8), "p2")).toMatchObject({ active: 10 });
    expect(don(start("ST21-001", 7), "p2")).toMatchObject({ active: 9 });
  });
});

describe("OP17-074 Yamato", () => {
  it("adds a rested DON!! and can block", () => {
    const g = withDonOnField(
      board().withHand("p1", [h("ya", "OP17-074")]),
      "p1",
      5,
    ).build();
    playCard(g, "ya");
    allDon(g);
    expect(don(g)).toMatchObject({ active: 2, rested: 4 });
    endTurn(g);
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual(["ya"]);
    g.play({ type: "block", blockerInstanceId: "ya" });
    finishBattle(g);
    expect(life(g)).toHaveLength(3);
    expect(field(g)).toEqual([]);
  });
});
