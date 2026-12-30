// Batch B, deck of Saint Gunko OP18-060 (purple/black).
import { describe, expect, it } from "vitest";
import { validateDeck } from "@one-piece-sim/decks";
import { copies } from "../support/index.js";
import { attack, cost, power } from "./table.js";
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
  life,
  numbers,
  opts,
  pick,
  pickIfAsked,
  playCard,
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

const GUNKO = "OP18-060";
const SLEEP = "OP18-093";
const KILL_P = "OP18-064";
const KILL_B = "OP18-083";
const GUNKO1 = "OP18-084";
const SHAMROCK = "OP18-119";
const SOMMERS = "OP18-088";
const WARCURY = "OP13-089";
const JALMAC = "OP13-085"; // {Celestial Dragons} without effect: cost 2, 4000
const KO5 = "OP18-115"; // K.O. a Character with a cost of 5 or less
const BOUNCE6 = "OP17-056"; // return a Character with a cost of 6 or less
const BLOCKER = "OP17-074";

type Hand = ReturnType<typeof h>[];
const filler = (n: number, prefix = "f") => copies(n, V.c1p2, prefix);
/** p1's card is attacked by a 12000 Character on p2's turn; the battle is over afterwards. */
const beaten = (
  cardNumber: string,
  inHand: Hand,
  inTrash: Hand = [],
  total = 10,
  leader = "FIX-LEADER-R",
) => {
  const g = withDonOnField(
    board("p2", leader)
      .withBoard("p1", [c("me", cardNumber, { rested: true })])
      .withHand("p1", inHand)
      .withTrash("p1", inTrash)
      .withBoard("p2", [c("att", V.c10p12)]),
    "p1",
    total,
  ).build();
  attack(g, "att", "me");
  while (["block", "counter"].includes(g.state.phase) && !asked(g)) g.pass();
  return g;
};
const back = (g: ReturnType<typeof beaten>) =>
  numbers(g.state.players.p1.board);

describe("OP18-060 Saint Gunko", () => {
  const reviving = (leader = GUNKO) =>
    board("p1", leader)
      .withBoard("p1", [c("gu", GUNKO1)])
      .withHand("p1", [h("x", V.c1p2)])
      .withTrash("p1", [h("k1", "OP18-085"), h("k2", "OP18-085")])
      .build();
  const revive = (g: ReturnType<typeof reviving>, id: string) => {
    activate(g, "gu");
    if (opts(g).includes("apply")) pick(g, "apply");
    pick(g, id);
  };
  it("draws 2 and trashes 1 for a Character played from the trash, once per turn", () => {
    const g = reviving();
    revive(g, "k1");
    expect(hand(g)).toHaveLength(3);
    expect(opts(g).sort()).toEqual(["p1-deck-1", "p1-deck-2", "x"]);
    pick(g, "x");
    expect(hand(g)).toEqual(["p1-deck-1", "p1-deck-2"]);
    revive(g, "k2");
    expect(asked(g)).toBe(false);
    expect(hand(g)).toHaveLength(2);
    expect(field(g)).toHaveLength(3);
  });
  it("does not react to a Character from hand, or to the opponent's trash", () => {
    const g = board("p1", GUNKO)
      .withHand("p1", [h("x", V.c1p2)])
      .build();
    playCard(g, "x");
    expect(hand(g)).toEqual([]);
    const theirs = board("p2", GUNKO)
      .withBoard("p2", [c("gu", GUNKO1)])
      .withTrash("p2", [h("k1", "OP18-085")])
      .build();
    activate(theirs, "gu");
    if (opts(theirs).includes("apply")) pick(theirs, "apply");
    pick(theirs, "k1");
    expect(field(theirs, "p2")).toHaveLength(2);
    expect(hand(theirs)).toEqual([]);
  });
  it("reacts on the opponent's turn too", () => {
    const g = beaten(SHAMROCK, [h("x", V.c1p2)], [], 10, GUNKO);
    agree(g, 0);
    pickIfAsked(g, "x");
    expect(back(g)).toEqual([SHAMROCK]);
    expect(hand(g)).toHaveLength(2);
    accept(g);
    expect(hand(g)).toHaveLength(1);
  });

  const main = (
    mine: ReturnType<typeof c>[],
    inHand: Hand = [h("x", V.c1p2)],
    theirs: ReturnType<typeof c>[] = [],
  ) =>
    withDonOnField(
      board("p1", GUNKO)
        .withBoard("p1", mine)
        .withBoard("p2", theirs)
        .withHand("p1", inHand),
      "p1",
      5,
    ).build();
  const useIt = (g: ReturnType<typeof main>) => {
    if (!canActivate(g, "p1-leader")) return;
    activate(g, "p1-leader");
    accept(g);
  };
  it("trashes a card for an active DON!! with a Character of 8000 base power", () => {
    const g = main([c("big", V.c6p8)], [h("x", V.c1p2), h("y", V.c1p2)]);
    useIt(g);
    expect(don(g)).toMatchObject({ active: 6, rested: 0, deck: 4 });
    expect(hand(g)).toHaveLength(1);
    expect(trash(g)).toHaveLength(1);
    expect(canActivate(g, "p1-leader")).toBe(false);
  });
  it("not for 7000 base raised to 8000, an opponent's Character, or an empty hand", () => {
    const raised = main([c("m", V.c5p7)]);
    give(raised, "m");
    expect(power(raised.state, "p1", "m")).toBe(8000);
    const theirs = main([], undefined, [c("big", V.c6p8)]);
    const empty = main([c("big", V.c6p8)], []);
    for (const g of [raised, theirs, empty]) {
      useIt(g);
      expect(don(g).field).toBe(5);
    }
  });
  it("both effects can be used in the same turn", () => {
    const g = board("p1", GUNKO)
      .withBoard("p1", [c("gu", GUNKO1), c("big", V.c6p8)])
      .withHand("p1", [h("x", V.c1p2)])
      .withTrash("p1", [h("k1", "OP18-085")])
      .withDonDeck("p1", 2)
      .build();
    revive(g, "k1");
    accept(g);
    expect(hand(g)).toHaveLength(2);
    activate(g, "p1-leader");
    accept(g);
    expect(don(g).deck).toBe(1);
  });
});

/** "You may trash N cards from your hand: play this card from the trash" after a K.O. */
const returns = (cardNumber: string, price: number) => {
  it(`comes back from a K.O. for ${price} card${price > 1 ? "s" : ""} from hand`, () => {
    const g = beaten(cardNumber, filler(price + 1));
    expect(g.player).toBe("p1");
    pick(g, "apply");
    for (let i = 1; i <= price; i += 1) pickIfAsked(g, `f-${i}`);
    expect(back(g)).toEqual([cardNumber]);
    expect(g.state.players.p1.board[0]!.rested).toBe(false);
    expect(hand(g)).toEqual([`f-${price + 1}`]);
    expect(trash(g).sort()).toEqual(
      Array.from({ length: price }, (_, i) => `f-${i + 1}`),
    );
  });
  it("stays in the trash when declined or one card short", () => {
    const g = beaten(cardNumber, filler(price));
    pick(g, "skip");
    expect(back(g)).toEqual([]);
    expect(hand(g)).toHaveLength(price);
    const short = beaten(cardNumber, filler(price - 1));
    expect(asked(short)).toBe(false);
    expect(back(short)).toEqual([]);
    expect(hand(short)).toHaveLength(price - 1);
  });
  it("comes back from a K.O. by an effect, not from a return to hand", () => {
    const hit = (event: string) => {
      const g = board("p2")
        .withBoard("p1", [c("me", cardNumber, { rested: true })])
        .withHand("p1", filler(price))
        .withHand("p2", [h("ev", event)])
        .build();
      playCard(g, "ev");
      if (opts(g).includes("apply")) pick(g, "apply");
      pickIfAsked(g, "opponent");
      pickIfAsked(g, "me");
      return g;
    };
    if (cardNumber === KILL_B) {
      const g = hit(KO5);
      expect(asked(g)).toBe(true);
      accept(g);
      expect(back(g)).toEqual([cardNumber]);
    }
    if (cardNumber !== SHAMROCK) {
      const g = hit(BOUNCE6);
      expect(asked(g)).toBe(false);
      expect(back(g)).toEqual([]);
    }
  });
};

describe("OP18-064 Saint Killingham", () => {
  const start = () => {
    const g = board()
      .withHand("p1", [h("ki", KILL_P)])
      .withBoard("p2", [
        c("x7", V.c5p7),
        c("x5", V.c3p5),
        c("x8", V.c6p8),
        c("bl", BLOCKER),
      ])
      .build();
    playCard(g, "ki");
    return g;
  };
  it("stops one of 7000 and one of 5000 base power from attacking for a turn", () => {
    const g = start();
    agree(g, 1);
    expect(opts(g)).toEqual(expect.arrayContaining(["x7", "x5"]));
    expect(opts(g)).not.toContain("x8");
    pick(g, "x7");
    expect(opts(g)).toContain("x5");
    expect(opts(g)).not.toContain("x7");
    expect(opts(g)).not.toContain("x8");
    pick(g, "x5");
    expect(asked(g)).toBe(false);
    expect(don(g).deck).toBe(1);
    endTurn(g);
    expect(targetsOf(g, "x7")).toEqual([]);
    expect(targetsOf(g, "x5")).toEqual([]);
    expect(targetsOf(g, "x8")).toContain("p1-leader");
    endTurn(g);
    endTurn(g);
    expect(targetsOf(g, "x7")).toContain("p1-leader");
  });
  it("the chosen Character may still block", () => {
    const g = start();
    agree(g, 1);
    pick(g, "bl");
    settle(g);
    attack(g, "p1-leader", "p2-leader");
    expect(blockers(g)).toEqual(["bl"]);
  });
  it("may be declined", () => {
    const g = start();
    pick(g, "skip");
    expect(don(g).field).toBe(10);
    endTurn(g);
    expect(targetsOf(g, "x7")).toContain("p1-leader");
  });
  it("comes back from a K.O. for 1 DON!!, without its [On Play] on the opponent's turn", () => {
    const g = beaten(KILL_P, []);
    agree(g, 1);
    expect(back(g)).toEqual([KILL_P]);
    expect(asked(g)).toBe(false);
    expect(don(g).deck).toBe(1);
  });
  it("stays in the trash when declined or with no DON!!", () => {
    const no = beaten(KILL_P, []);
    pick(no, "skip");
    expect(back(no)).toEqual([]);
    expect(don(no).field).toBe(10);
    const none = beaten(KILL_P, [], [], 0);
    expect(asked(none)).toBe(false);
    expect(back(none)).toEqual([]);
  });
});

describe("OP18-065 Saint Gunko", () => {
  const start = () => {
    const g = board()
      .withHand("p1", [h("gu", "OP18-065")])
      .withTrash("p1", [
        h("k6", KILL_P),
        h("j4", JALMAC),
        h("s9", SHAMROCK),
        h("sl", SLEEP),
        h("cer", "OP18-085"),
        h("ev", "OP18-096"),
        h("no", V.c1p2),
      ])
      .withBoard("p2", [c("x5", V.c3p5)])
      .build();
    playCard(g, "gu");
    return g;
  };
  it("1 DON!! plays a {Celestial Dragons} Character of 6000 or less from the trash", () => {
    const g = start();
    agree(g, 1);
    expect(opts(g)).toEqual(expect.arrayContaining(["k6", "j4"]));
    for (const id of ["s9", "sl", "cer", "ev", "no"])
      expect(opts(g)).not.toContain(id);
    pick(g, "j4");
    expect(back(g)).toEqual(["OP18-065", JALMAC]);
    expect(don(g)).toMatchObject({ active: 0, rested: 9, deck: 1 });
  });
  it("the [On Play] of the Character it brings back works", () => {
    const g = start();
    agree(g, 1);
    pick(g, "k6");
    agree(g, 1);
    expect(opts(g)).toContain("x5");
    expect(don(g).deck).toBe(2);
  });
  it("may be declined", () => {
    const g = start();
    pick(g, "skip");
    expect(back(g)).toEqual(["OP18-065"]);
    expect(don(g).field).toBe(10);
  });
  it("blocks", () => {
    const g = board("p2")
      .withBoard("p1", [c("gu", "OP18-065")])
      .build();
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual(["gu"]);
  });
});

describe("OP18-083 Saint Killingham", () => {
  it("plays a [Sleeptids] from the trash, and nothing else", () => {
    const g = board()
      .withHand("p1", [h("ki", KILL_B)])
      .withTrash("p1", [h("sl", SLEEP), h("j", JALMAC), h("k", KILL_P)])
      .build();
    playCard(g, "ki");
    expect(opts(g)).toContain("sl");
    expect(opts(g)).not.toContain("j");
    expect(opts(g)).not.toContain("k");
    pick(g, "sl");
    expect(back(g)).toEqual([KILL_B, SLEEP]);
    expect(don(g).active).toBe(5);
  });
  it("brought back on the opponent's turn it plays no [Sleeptids]", () => {
    const g = beaten(KILL_B, filler(2), [h("sl", SLEEP)]);
    accept(g);
    expect(back(g)).toEqual([KILL_B]);
  });
  returns(KILL_B, 2);
});

describe("OP18-084 Saint Gunko", () => {
  it("looks at four cards for {Holy Knights of God}, and trashes the rest", () => {
    const g = board()
      .withHand("p1", [h("gu", GUNKO1)])
      .withDeckTop("p1", [
        h("cer", "OP18-085"),
        h("ev", "OP18-096"),
        h("cd", JALMAC),
        h("sl", SLEEP),
        h("fifth", KILL_B),
      ])
      .build();
    playCard(g, "gu");
    expect(opts(g)).toEqual(expect.arrayContaining(["cer", "ev"]));
    for (const id of ["cd", "sl", "fifth"]) expect(opts(g)).not.toContain(id);
    pick(g, "ev");
    settle(g);
    expect(hand(g)).toEqual(["ev"]);
    expect(trash(g).sort()).toEqual(["cd", "cer", "sl"]);
    expect(deck(g)[0]).toBe("fifth");
  });
  const ready = (total: number, rested = 0) =>
    withDonOnField(
      board()
        .withBoard("p1", [c("gu", GUNKO1)])
        .withTrash("p1", [
          h("k5", KILL_B),
          h("s6", SOMMERS),
          h("s8", SHAMROCK),
          h("sl", SLEEP),
          h("five", WARCURY),
          h("ev", "OP18-096"),
        ]),
      "p1",
      total,
      rested,
    ).build();
  it("rests 4 DON!! to play one with a cost of 6 or less from the trash, repeatedly", () => {
    const g = ready(8);
    activate(g, "gu");
    if (opts(g).includes("apply")) pick(g, "apply");
    expect(opts(g)).toEqual(expect.arrayContaining(["k5", "s6"]));
    for (const id of ["s8", "sl", "five", "ev"])
      expect(opts(g)).not.toContain(id);
    pick(g, "s6");
    settle(g);
    expect(don(g)).toMatchObject({ active: 4, rested: 4 });
    expect(canActivate(g, "gu")).toBe(true);
    activate(g, "gu");
    if (opts(g).includes("apply")) pick(g, "apply");
    pick(g, "k5");
    settle(g);
    expect(back(g)).toEqual([GUNKO1, SOMMERS, KILL_B]);
    expect(don(g)).toMatchObject({ active: 0, rested: 8 });
  });
  it("needs 4 active DON!!", () => {
    expect(canActivate(ready(3), "gu")).toBe(false);
    expect(canActivate(ready(8, 5), "gu")).toBe(false);
  });
});

describe("OP18-085 Cerberus", () => {
  const start = (shamrockPlayedNow = false) => {
    const g = board()
      .withBoard("p1", [
        c("cer", "OP18-085"),
        c("ki", KILL_B),
        c("sh", SHAMROCK, { playedTurn: shamrockPlayedNow ? 11 : 1 }),
      ])
      .withBoard("p2", [c("bl", BLOCKER)])
      .build();
    activate(g, "cer");
    return g;
  };
  const gain = (
    g: ReturnType<typeof start>,
    keyword: "Rush" | "Banish" | "Unblockable",
  ) => {
    for (let i = 0; i < 4 && asked(g); i += 1) {
      expect(opts(g)).not.toContain("ki");
      const byWord = g
        .legalActions()
        .find(
          (a) =>
            a.type === "resolve-effect" &&
            (a.grants?.keyword === keyword ||
              a.optionId.toLowerCase().includes(keyword.toLowerCase()) ||
              a.summary.includes(keyword)),
        );
      if (byWord) g.submit(byWord);
      else if (opts(g).includes("sh")) pick(g, "sh");
      else pick(g, "apply");
    }
  };
  it("goes back to hand to give [Saint Shamrock] [Rush]", () => {
    const g = start(true);
    gain(g, "Rush");
    expect(hand(g)).toEqual(["cer"]);
    expect(field(g)).toEqual(["ki", "sh"]);
    expect(targetsOf(g, "sh")).toEqual(["p2-leader"]);
  });
  it("or [Banish]: the Life card is trashed", () => {
    const g = start();
    gain(g, "Banish");
    attack(g, "sh", "p2-leader");
    expect(blockers(g)).toEqual(["bl"]);
    finishBattle(g);
    expect(life(g, "p2")).toHaveLength(2);
    expect(hand(g, "p2")).toEqual([]);
    expect(trash(g, "p2")).toEqual(["p2-life-1"]);
  });
  it("or [Unblockable], for this turn only", () => {
    const g = start();
    gain(g, "Unblockable");
    attack(g, "sh", "p2-leader");
    expect(blockers(g)).toEqual([]);
    finishBattle(g);
    expect(hand(g, "p2")).toEqual(["p2-life-1"]);
    endTurn(g);
    endTurn(g);
    attack(g, "sh", "p2-leader");
    expect(blockers(g)).toEqual(["bl"]);
  });
  it("gives only one of the three", () => {
    const g = start();
    gain(g, "Unblockable");
    swing(g, "sh", "p2-leader");
    expect(trash(g, "p2")).toEqual([]);
  });
});

describe("OP18-088 Saint Sommers", () => {
  it("K.O.s a base cost of 4 or less with 6 DON!!, whatever the current cost is", () => {
    const g = board()
      .withHand("p1", [h("so", SOMMERS)])
      .withBoard("p2", [c("x4", V.c4p6), c("x5", V.c5p7), c("re", "OP12-063")])
      .withTrash("p2", copies(4, KO5, "ev"))
      .withBoard("p1", [c("mine", V.c1p2)])
      .build();
    expect(cost(g.state, "p2", "re")).toBe(9);
    playCard(g, "so");
    expect(opts(g)).toEqual(expect.arrayContaining(["x4", "re"]));
    expect(opts(g)).not.toContain("x5");
    expect(opts(g)).not.toContain("mine");
    pick(g, "re");
    expect(field(g, "p2")).toEqual(["x4", "x5"]);
  });
  const fromTrash = (total: number) => {
    const g = withDonOnField(
      board()
        .withBoard("p1", [c("gu", GUNKO1)])
        .withTrash("p1", [h("so", SOMMERS)])
        .withBoard("p2", [c("x4", V.c4p6)]),
      "p1",
      total,
    ).build();
    activate(g, "gu");
    if (opts(g).includes("apply")) pick(g, "apply");
    pick(g, "so");
    return opts(g);
  };
  it("not with 5 DON!!", () => {
    expect(fromTrash(6)).toContain("x4");
    expect(fromTrash(5)).toEqual([]);
  });
  returns(SOMMERS, 2);
});

describe("OP18-093 Sleeptids", () => {
  it("may be in the deck any number of times, unlike other cards", () => {
    const list = (many: string) => ({
      leader: GUNKO,
      cards: { [many]: 46, [KILL_B]: 4 },
    });
    expect(validateDeck(list(SLEEP)).errors).toEqual([]);
    expect(validateDeck(list(SOMMERS)).errors).not.toEqual([]);
  });
  it("costs 9, blocks, and counters for 2000", () => {
    const g = board()
      .withHand("p1", [h("sl", SLEEP)])
      .build();
    playCard(g, "sl");
    expect(don(g)).toMatchObject({ active: 1, rested: 9 });
    endTurn(g);
    attack(g, "p2-leader", "p1-leader");
    expect(blockers(g)).toEqual(["sl"]);
    const defend = (attacker: string) => {
      const d = board("p2")
        .withHand("p1", [h("sl", SLEEP)])
        .withBoard("p2", [c("att", attacker)])
        .build();
      attack(d, "att", "p1-leader");
      toCounter(d);
      d.play({ type: "counter", cardInstanceId: "sl" });
      finishBattle(d);
      return life(d).length;
    };
    expect(defend(V.c4p6)).toBe(3);
    expect(defend(V.c5p7)).toBe(2);
  });
});

describe("OP18-095 I'm Late, I'm Very Late!!", () => {
  const top = () => [
    h("sl", SLEEP),
    h("cer", "OP18-085"),
    h("same", "OP18-095"),
    h("cd", JALMAC),
    h("no", V.c1p2),
    h("sixth", KILL_B),
  ];
  it("finds [Sleeptids] or {Holy Knights of God} in five cards", () => {
    const g = board("p1", GUNKO)
      .withHand("p1", [h("ev", "OP18-095")])
      .withDeckTop("p1", top())
      .build();
    playCard(g, "ev");
    expect(opts(g)).toEqual(expect.arrayContaining(["sl", "cer", "same"]));
    for (const id of ["cd", "no", "sixth"]) expect(opts(g)).not.toContain(id);
    pick(g, "sl");
    settle(g);
    expect(hand(g)).toEqual(["sl"]);
    expect(trash(g)).toEqual(["ev"]);
    expect(deck(g)[0]).toBe("sixth");
    expect(deck(g).slice(-4).sort()).toEqual(["cd", "cer", "no", "same"]);
  });
  it("finds nothing under another Leader", () => {
    const g = board()
      .withHand("p1", [h("ev", "OP18-095")])
      .withDeckTop("p1", top())
      .build();
    if (canPlay(g, "ev")) {
      playCard(g, "ev");
      accept(g);
    }
    expect(hand(g).filter((id) => id !== "ev")).toEqual([]);
    expect(deck(g).slice(0, 5)).toEqual(["sl", "cer", "same", "cd", "no"]);
  });
  it("[Trigger] does the same search", () => {
    const g = board("p2", GUNKO)
      .withLife("p1", [h("trg", "OP18-095"), h("l", V.c1p2)])
      .withDeckTop("p1", top())
      .build();
    attack(g, "p2-leader", "p1-leader");
    toTrigger(g);
    pick(g, "activate");
    pick(g, "cer");
    settle(g);
    expect(hand(g)).toEqual(["cer"]);
    expect(trash(g)).toEqual(["trg"]);
    expect(don(g).active).toBe(10);
  });
});

describe("OP18-096 I'll Make the Call", () => {
  const start = (total: number) => {
    const g = withDonOnField(
      board()
        .withHand("p1", [h("ev", "OP18-096")])
        .withTrash("p1", [
          h("k5", KILL_B),
          h("s6", SOMMERS),
          h("s8", SHAMROCK),
          h("sl", SLEEP),
        ]),
      "p1",
      total,
    ).build();
    if (canPlay(g, "ev")) playCard(g, "ev");
    if (opts(g).includes("apply")) pick(g, "apply");
    return g;
  };
  it("rests 3 more DON!! to play one with a cost of 6 or less from the trash", () => {
    const g = start(4);
    expect(opts(g)).toEqual(expect.arrayContaining(["k5", "s6"]));
    expect(opts(g)).not.toContain("s8");
    expect(opts(g)).not.toContain("sl");
    pick(g, "s6");
    settle(g);
    expect(back(g)).toEqual([SOMMERS]);
    expect(don(g)).toMatchObject({ active: 0, rested: 4 });
  });
  it("plays nothing with 3 DON!!", () => {
    const g = start(3);
    expect(opts(g)).not.toContain("s6");
    settle(g);
    expect(back(g)).toEqual([]);
  });
  const defend = (inTrash: number, attacker: string) => {
    const g = board("p2")
      .withHand("p1", [h("ev", "OP18-096")])
      .withTrash("p1", filler(inTrash))
      .withBoard("p2", [c("att", attacker)])
      .build();
    attack(g, "att", "p1-leader");
    toCounter(g);
    if (counterEvents(g).includes("ev")) {
      useCounterEvent(g, "ev");
      pickIfAsked(g, "p1-leader");
      settle(g);
    }
    finishBattle(g);
    return life(g).length;
  };
  it("[Counter] +4000 with 10 cards in the trash", () => {
    expect(defend(10, V.c6p8)).toBe(3);
    expect(defend(10, V.c7p9)).toBe(2);
    expect(defend(8, V.c6p8)).toBe(2);
  });
  it("[Counter] the Event itself is already the tenth card", () => {
    expect(defend(9, V.c6p8)).toBe(3);
  });
});

describe("OP18-097 Abyss Pentagram", () => {
  it("draws a card and trashes the next two of the deck", () => {
    const g = board("p1", GUNKO)
      .withHand("p1", [h("st", "OP18-097")])
      .build();
    playCard(g, "st");
    expect(hand(g)).toEqual(["p1-deck-1"]);
    expect(trash(g).sort()).toEqual(["p1-deck-2", "p1-deck-3"]);
  });
  const spent = (cardNumber: string, leader = GUNKO, total = 10) => {
    const g = withDonOnField(
      board("p1", leader)
        .withStage("p1", h("st", "OP18-097"))
        .withHand("p1", [h("x", cardNumber)]),
      "p1",
      total,
    ).build();
    if (!canPlay(g, "x")) return null;
    playCard(g, "x");
    if (opts(g).includes("skip")) pick(g, "skip");
    return don(g).rested;
  };
  it("{Holy Knights of God} and {Five Elders} Characters cost 1 less from hand", () => {
    expect(spent(KILL_B)).toBe(4);
    expect(spent(WARCURY)).toBe(3);
    expect(spent(KILL_B, GUNKO, 4)).toBe(4);
    expect(spent(KILL_B, GUNKO, 3)).toBeNull();
  });
  it("not a cost of 1, another type, an Event, or under another Leader", () => {
    expect(spent(GUNKO1)).toBe(1);
    expect(spent(JALMAC)).toBe(2);
    expect(spent("OP18-095")).toBe(1);
    expect(spent(KILL_B, "FIX-LEADER-R")).toBe(5);
  });
});

describe("OP18-119 Saint Shamrock", () => {
  returns(SHAMROCK, 1);
  const played = (now: boolean) => {
    const g = board()
      .withHand("p1", now ? [h("sh", SHAMROCK)] : [])
      .withBoard("p1", now ? [] : [c("sh", SHAMROCK)])
      .withTrash("p1", [
        h("k5", KILL_B),
        h("s6", SOMMERS),
        h("s8", SHAMROCK),
        h("sl", SLEEP),
      ])
      .build();
    if (now) playCard(g, "sh");
    return g;
  };
  it("on the turn it is played brings back one with a cost of 6 or less, once", () => {
    const g = played(true);
    activate(g, "sh");
    if (opts(g).includes("apply")) pick(g, "apply");
    expect(opts(g)).toEqual(expect.arrayContaining(["k5", "s6"]));
    expect(opts(g)).not.toContain("s8");
    expect(opts(g)).not.toContain("sl");
    pick(g, "s6");
    settle(g);
    expect(back(g)).toEqual([SHAMROCK, SOMMERS]);
    expect(don(g).active).toBe(2);
    expect(canActivate(g, "sh")).toBe(false);
  });
  it("not on a later turn", () => {
    const g = played(false);
    if (canActivate(g, "sh")) {
      activate(g, "sh");
      accept(g);
    }
    expect(back(g)).toEqual([SHAMROCK]);
  });
  it("K.O.'d and back on the own turn, it is a new card and may use its [Activate: Main] again", () => {
    const g = board()
      .withHand("p1", [h("sh", SHAMROCK), h("x", V.c1p2)])
      .withBoard("p1", [c("a", V.c6p8)])
      .withTrash("p1", [h("k5", KILL_P), h("s6", SOMMERS)])
      .withBoard("p2", [c("big", V.c10p12, { rested: true })])
      .withLife("p2", [
        h("t1", "ST21-017"),
        h("t2", "ST21-017"),
        h("l", V.c1p2),
      ])
      .build();
    playCard(g, "sh");
    activate(g, "sh");
    if (opts(g).includes("apply")) pick(g, "apply");
    pick(g, "s6");
    settle(g);
    for (const attacker of ["p1-leader", "a"]) {
      attack(g, attacker, "p2-leader");
      toTrigger(g);
      pick(g, "activate", "sh");
      if (g.player === "p2" && opts(g).includes("sh")) pick(g, "sh");
    }
    expect(g.player).toBe("p1");
    pick(g, "apply");
    pickIfAsked(g, "x");
    expect(back(g)).toEqual([V.c6p8, SOMMERS, SHAMROCK]);
    const again = g.state.players.p1.board.at(-1)!.instanceId;
    expect(canActivate(g, again)).toBe(true);
    activate(g, again);
    if (opts(g).includes("apply")) pick(g, "apply");
    pick(g, "k5");
    settle(g);
    expect(back(g)).toEqual([V.c6p8, SOMMERS, SHAMROCK, KILL_P]);
  });
});

describe("OP02-121 Kuzan", () => {
  it("on the own turn lowers every opponent's Character by 5, never below 0", () => {
    const g = board()
      .withBoard("p1", [c("ku", "OP02-121"), c("mine", V.c5p7)])
      .withBoard("p2", [c("x1", V.c1p2), c("x6", V.c6p8)])
      .withHand("p2", [h("inhand", V.c6p8)])
      .build();
    expect(cost(g.state, "p2", "x1")).toBe(0);
    expect(cost(g.state, "p2", "x6")).toBe(1);
    expect(cost(g.state, "p1", "mine")).toBe(5);
    endTurn(g);
    expect(cost(g.state, "p2", "x1")).toBe(1);
    expect(cost(g.state, "p2", "x6")).toBe(6);
    playCard(g, "inhand");
    expect(don(g, "p2").rested).toBe(6);
  });
  it("K.O.s a cost of 0, counting his own reduction", () => {
    const g = board()
      .withHand("p1", [h("ku", "OP02-121")])
      .withBoard("p2", [c("x5", V.c5p7), c("x6", V.c6p8)])
      .build();
    playCard(g, "ku");
    expect(opts(g)).toContain("x5");
    expect(opts(g)).not.toContain("x6");
    pick(g, "x5");
    expect(field(g, "p2")).toEqual(["x6"]);
  });
  it("adds up with cost increases and with a second Kuzan", () => {
    const g = board()
      .withBoard("p1", [c("ku", "OP02-121")])
      .withBoard("p2", [c("re", "OP12-063")])
      .withTrash("p2", copies(4, KO5, "ev"))
      .build();
    expect(cost(g.state, "p2", "re")).toBe(4);
    const two = board()
      .withBoard("p1", [c("ku", "OP02-121")])
      .withHand("p1", [h("ku2", "OP02-121")])
      .withBoard("p2", [c("x10", V.c10p12)])
      .build();
    playCard(two, "ku2");
    expect(opts(two)).toContain("x10");
  });
});

/** Seven cards in the trash: the opponent's effects cannot remove it, and it is a [Blocker]. */
const elder = (cardNumber: string) => {
  const attacked = (inTrash: number) => {
    const g = board("p2")
      .withBoard("p1", [c("me", cardNumber)])
      .withTrash("p1", filler(inTrash))
      .withHand("p2", [h("ev", BOUNCE6)])
      .build();
    return g;
  };
  it("blocks with 7 cards in the trash, not with 6", () => {
    for (const [n, expected] of [
      [7, ["me"]],
      [6, []],
    ] as const) {
      const g = attacked(n);
      attack(g, "p2-leader", "p1-leader");
      expect(blockers(g)).toEqual(expected);
    }
  });
  it("cannot be returned to hand with 7 cards in the trash, can with 6", () => {
    for (const [n, expected] of [
      [7, ["me"]],
      [6, []],
    ] as const) {
      const g = attacked(n);
      playCard(g, "ev");
      if (opts(g).includes("apply")) pick(g, "apply");
      pickIfAsked(g, "opponent");
      pickIfAsked(g, "me");
      settle(g);
      expect(field(g)).toEqual(expected);
    }
  });
  it("is still K.O.'d in battle, and moved by its own player's effect", () => {
    const g = board("p2")
      .withBoard("p1", [c("me", cardNumber, { rested: true })])
      .withTrash("p1", filler(7))
      .withBoard("p2", [c("att", V.c5p7)])
      .build();
    swing(g, "att", "me");
    expect(field(g)).toEqual([]);
    const own = board()
      .withBoard("p1", [c("me", cardNumber)])
      .withTrash("p1", filler(7))
      .withHand("p1", [h("lu", "OP05-119")])
      .build();
    playCard(own, "lu");
    agree(own, 10);
    accept(own);
    expect(field(own)).toEqual(["lu"]);
  });
};

describe("OP13-089 St. Topman Warcury", () => {
  elder(WARCURY);
  it("draws when K.O.'d by an effect or in battle, not when returned to hand", () => {
    const hit = (event: string) => {
      const g = board("p2")
        .withBoard("p1", [c("me", WARCURY)])
        .withTrash("p1", filler(6))
        .withHand("p2", [h("ev", event)])
        .build();
      aim(g, "ev", "me");
      accept(g);
      return hand(g);
    };
    expect(hit(KO5)).toEqual(["p1-deck-1"]);
    expect(hit(BOUNCE6)).toEqual(["me"]);
    const g = beaten(WARCURY, [], filler(7));
    accept(g);
    expect(hand(g)).toEqual(["p1-deck-1"]);
  });
});

describe("OP13-091 St. Marcus Mars", () => {
  elder("OP13-091");
  const start = (rest: Hand, mine: ReturnType<typeof c>[] = []) => {
    const g = board()
      .withHand("p1", [h("ma", "OP13-091"), ...rest])
      .withBoard("p1", mine)
      .withBoard("p2", [c("x5", V.c5p7), c("x6", V.c6p8)])
      .build();
    playCard(g, "ma");
    return g;
  };
  const payCard = (g: ReturnType<typeof start>) => {
    pick(g, "apply");
    pickIfAsked(g, "x");
  };
  it("trashes a card to K.O. a base cost of 5 or less", () => {
    const g = start([h("x", V.c1p2)], [c("mine", V.c1p2)]);
    payCard(g);
    expect(opts(g)).toContain("x5");
    expect(opts(g)).not.toContain("x6");
    expect(opts(g)).not.toContain("mine");
    pick(g, "x5");
    expect(field(g, "p2")).toEqual(["x6"]);
    expect(trash(g)).toEqual(["x"]);
  });
  it("a base cost of 4 raised to 9 is within reach: the base counts", () => {
    const g = board()
      .withHand("p1", [h("ma", "OP13-091"), h("x", V.c1p2)])
      .withBoard("p2", [c("re", "OP12-063")])
      .withTrash("p2", copies(4, KO5, "ev"))
      .build();
    expect(cost(g.state, "p2", "re")).toBe(9);
    playCard(g, "ma");
    payCard(g);
    pick(g, "re");
    expect(field(g, "p2")).toEqual([]);
  });
  it("does nothing when declined or with an empty hand", () => {
    const no = start([h("x", V.c1p2)]);
    pick(no, "skip");
    expect(field(no, "p2")).toEqual(["x5", "x6"]);
    expect(hand(no)).toEqual(["x"]);
    const empty = start([]);
    accept(empty);
    expect(field(empty, "p2")).toEqual(["x5", "x6"]);
  });
  it("is not even offered with an empty hand", () => {
    expect(asked(start([]))).toBe(false);
  });
});

describe("OP13-096 The Five Elders Are at Your Service!!!", () => {
  const top = () => [
    h("cd", JALMAC),
    h("same", "OP13-096"),
    h("cer", "OP18-085"),
    h("fourth", WARCURY),
  ];
  it("finds another {Celestial Dragons} card in three, and trashes the rest", () => {
    const g = board()
      .withHand("p1", [h("ev", "OP13-096")])
      .withDeckTop("p1", top())
      .build();
    playCard(g, "ev");
    expect(opts(g)).toContain("cd");
    for (const id of ["same", "cer", "fourth"])
      expect(opts(g)).not.toContain(id);
    pick(g, "cd");
    settle(g);
    expect(hand(g)).toEqual(["cd"]);
    expect(trash(g).sort()).toEqual(["cer", "ev", "same"]);
    expect(deck(g)[0]).toBe("fourth");
  });
  it("may add nothing: all three are trashed", () => {
    const g = board()
      .withHand("p1", [h("ev", "OP13-096")])
      .withDeckTop("p1", top())
      .build();
    playCard(g, "ev");
    settle(g);
    expect(hand(g)).toEqual([]);
    expect(trash(g).sort()).toEqual(["cd", "cer", "ev", "same"]);
  });
  it("[Trigger] does the same search", () => {
    const g = board("p2")
      .withLife("p1", [h("trg", "OP13-096"), h("l", V.c1p2)])
      .withDeckTop("p1", top())
      .build();
    attack(g, "p2-leader", "p1-leader");
    toTrigger(g);
    pick(g, "activate");
    pick(g, "cd");
    settle(g);
    expect(hand(g)).toEqual(["cd"]);
    expect(trash(g).sort()).toEqual(["cer", "same", "trg"]);
  });
});
