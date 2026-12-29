// Referee tests, batch F: cards that shared a fault with one of the cards of batches E1-E3, one describe per card.
import { describe, expect, it } from "vitest";
import { cardRegistry } from "@one-piece-sim/cards";
import type { PlayerId } from "@one-piece-sim/protocol";
import {
  character as c,
  copies,
  instance,
  type Game,
} from "../support/index.js";
import { attack, menu, offers, power, take } from "./table.js";
import {
  accept,
  activate,
  active,
  bare,
  board,
  canActivate,
  canDecline,
  cards,
  choose,
  counterEvent,
  deck,
  decline,
  dons,
  finish,
  hand,
  life,
  lifeOf,
  play,
  rested,
  strike,
  targets,
  toCounter,
  trash,
} from "./C-help.js";

const pow = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const resting = (id: string, card: string) => c(id, card, { rested: true });
const settled = (g: Game) => offers(g).length === 0;
const given = (g: Game, id: string, p: PlayerId = "p1") =>
  id.endsWith("-leader")
    ? g.state.players[p].leaderAttachedDon.length
    : (g.state.players[p].board.find((x) => x.instanceId === id)?.attachedDon
        ?.length ?? 0);
type Setup = ReturnType<typeof bare>;
const stage = (setup: Setup, id: string, card: string): Setup =>
  setup.withState((state) => {
    state.players.p1.stage = instance(id, card) as never;
    (state.players.p1.stage as { rested: boolean }).rested = false;
  });

// ---- [On K.O.] set off by the K.O. of an effect ----

/** p2's turn, with an Event in hand that K.O.s "k" (7000 power or less). */
const doomed = (card: string, ...inHand: string[]) =>
  bare("p2")
    .withBoard("p1", [c("k", card)])
    .withHand("p1", cards(...inHand))
    .withHand("p2", cards("e:ST10-016"));
const koByEffect = (g: Game) => {
  play(g, "e");
  choose(g, "k");
  expect(board(g, "p1")).toEqual([]);
};

describe("ST34-001 Charlotte Katakuri", () => {
  it("[On K.O.] by an effect: plays a Character up to 8000 power, or none", () => {
    const start = () =>
      doomed("ST34-001", "a:EB05-026", "b:EB02-043", "z:OP12-036").build();
    const g = start();
    koByEffect(g);
    expect(targets(g)).toEqual(["a"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["a"]);
    const none = start();
    koByEffect(none);
    decline(none);
    expect(board(none, "p1")).toEqual([]);
    expect(none.state.activePlayer).toBe("p2");
  });
  const returned = (leader: string) => {
    const g = dons(
      bare()
        .withLeader("p1", leader)
        .withBoard("p1", [c("k", "ST34-001"), c("x", "OP15-118")]),
      "p1",
      { active: 5 },
    ).build();
    attack(g, "p1-leader", "p2-leader");
    if (leader === "OP11-062") take(g, "apply");
    return g;
  };
  it("a returned DON!!: two, one or none come back, once", () => {
    const g = returned("OP11-062");
    expect(targets(g)).toEqual(["don-1", "don-2"]);
    expect(canDecline(g)).toBe(true);
    take(g, "don-1");
    expect(active(g, "p1")).toBe(4);
    expect(rested(g, "p1")).toBe(1);
    expect(settled(g)).toBe(true);
    expect(pow(g, "p1-leader") + g.state.activeAttack!.battleAttackBonus).toBe(
      6000,
    );
    const none = returned("OP11-062");
    decline(none);
    expect(rested(none, "p1")).toBe(0);
  });
});

describe("P-090 Charlotte Smoothie", () => {
  const start = () =>
    doomed("P-090", "m:ST20-003", "s:OP18-067", "x:FIX-001").build();
  it("[On K.O.] by an effect: a DON!! buys a Big Mom Pirates Character, never another Smoothie", () => {
    const g = start();
    koByEffect(g);
    accept(g);
    expect(targets(g)).toEqual(["m"]);
    take(g, "m");
    expect(board(g, "p1")).toEqual(["m"]);
    expect(active(g, "p1")).toBe(9);
  });
  it("the DON!! may be kept", () => {
    const g = start();
    koByEffect(g);
    decline(g);
    expect(active(g, "p1")).toBe(10);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("ST33-002 Sakazuki", () => {
  it("[On K.O.] by an effect: plays a Navy Character up to cost 4 of any color", () => {
    const g = doomed(
      "ST33-002",
      "a:OP05-030",
      "b:OP06-049",
      "x:FIX-001",
    ).build();
    koByEffect(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["a"]);
  });
});

describe("ST36-001 Cavendish", () => {
  const start = () => doomed("ST36-001", "x:FIX-001", "y:FIX-002").build();
  it("[On K.O.] by an effect: a trashed card buys the top card of the deck for the Life", () => {
    const g = start();
    koByEffect(g);
    accept(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    expect(menu(g).join()).not.toContain("FIX-001");
    if (!settled(g)) take(g, targets(g)[0]!);
    expect(life(g, "p1")).toHaveLength(4);
    expect(trash(g, "p1").sort()).toEqual(["k", "y"]);
  });
  it("may be refused", () => {
    const g = start();
    koByEffect(g);
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(hand(g, "p1")).toEqual(["x", "y"]);
  });
});

describe("OP10-109 Basil Hawkins", () => {
  it("[On K.O.] by an effect: trashes the top card of the opponent's Life, or none", () => {
    const g = doomed("OP10-109").build();
    koByEffect(g);
    expect(canDecline(g)).toBe(true);
    take(g, targets(g)[0]!);
    expect(life(g, "p2")).toEqual(["p2-life-2", "p2-life-3"]);
    expect(trash(g, "p2")).toContain("p2-life-1");
  });
});

describe("OP12-113 Roronoa Zoro", () => {
  it("[On K.O.] by an effect: plays a Supernovas Character rested, not the one no effect can play", () => {
    const g = doomed("OP12-113", "a:EB01-015", "z:OP12-036")
      .withLeader("p1", "OP12-020")
      .build();
    koByEffect(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(g.state.players.p1.board[0]!.rested).toBe(true);
    const other = doomed("OP12-113", "a:EB01-015").build();
    koByEffect(other);
    expect(settled(other)).toBe(true);
  });
});

describe("ST31-001 Sanji", () => {
  it("[On Play] cannot play the card that no effect can play", () => {
    const g = bare().withHand("p1", cards("s:ST31-001", "z:OP12-036")).build();
    play(g, "s");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p1")).toEqual(["s"]);
  });
});

// ---- "If X, A. Then, B" with X unmet: neither A nor B (rule 4-10-2) ----

describe("OP11-082 Aramaki", () => {
  const start = (leader: string) => {
    const g = bare()
      .withLeader("p1", leader)
      .withBoard("p1", [c("k", "OP11-082")])
      .build();
    activate(g, "k");
    accept(g);
    finish(g);
    expect(trash(g, "p1")).toContain("k");
    return g;
  };
  it("the deck is trashed from only behind a Navy Leader", () => {
    expect(deck(start("OP16-060"), "p1")).toHaveLength(18);
    expect(deck(start("FIX-LEADER-R"), "p1")).toHaveLength(20);
  });
});

describe("OP09-019 Nobody Hurts a Friend of Mine!!!!", () => {
  const start = (leader: string) => {
    const g = bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("e:OP09-019"))
      .withBoard("p2", [c("b", "OP07-044")])
      .build();
    play(g, "e");
    finish(g);
    return g;
  };
  it("draws only behind a Red-Haired Pirates Leader", () => {
    expect(hand(start("OP09-001"), "p1")).toHaveLength(1);
    expect(hand(start("FIX-LEADER-R"), "p1")).toHaveLength(0);
  });
});

describe("OP16-116 Zehahahahaha!", () => {
  const start = (total: number) => {
    const g = dons(bare().withHand("p1", cards("e:OP16-116")), "p1", {
      active: total,
    }).build();
    play(g, "e");
    return g;
  };
  it("the opponent's Life moves only with 10 DON!!", () => {
    const ten = start(10);
    take(ten, targets(ten)[0]!);
    expect(life(ten, "p2")).toHaveLength(2);
    expect(hand(ten, "p2")).toHaveLength(1);
    const nine = start(9);
    expect(settled(nine)).toBe(true);
    expect(life(nine, "p2")).toHaveLength(3);
  });
});

describe("OP05-059 Let Us Begin the World of Violence!!!", () => {
  const start = (leader: string) => {
    const g = bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("e:OP05-059"))
      .withBoard("p2", [c("b", "FIX-002")])
      .build();
    play(g, "e");
    return g;
  };
  it("draws and returns a Character behind a multicolored Leader only", () => {
    const two = start("EB05-010");
    take(two, "b");
    expect(board(two, "p2")).toEqual([]);
    expect(hand(two, "p1")).toHaveLength(1);
    const one = start("FIX-LEADER-R");
    expect(settled(one)).toBe(true);
    expect(board(one, "p2")).toEqual(["b"]);
  });
});

describe("OP17-060 Ulti & Page One", () => {
  const start = (leader: string) => {
    const g = dons(
      bare()
        .withLeader("p1", leader)
        .withHand("p1", cards("u:OP17-060"))
        .withBoard("p2", [c("b", "FIX-001")]),
      "p1",
      { active: 8 },
    ).build();
    play(g, "u");
    return g;
  };
  it("K.O.s only behind an Animal Kingdom Pirates Leader", () => {
    const g = start("OP17-058");
    take(g, "don-1");
    take(g, "b");
    expect(board(g, "p2")).toEqual([]);
    const other = start("FIX-LEADER-R");
    expect(settled(other)).toBe(true);
    expect(board(other, "p2")).toEqual(["b"]);
  });
});

describe("ST34-002 Charlotte Cracker", () => {
  const start = (leader: string) => {
    const g = dons(
      bare()
        .withLeader("p1", leader)
        .withHand("p1", cards("k:ST34-002"))
        .withBoard("p2", [c("b", "FIX-002"), c("big", "EB02-029")]),
      "p1",
      { active: 6 },
    ).build();
    play(g, "k");
    return g;
  };
  it("behind a Big Mom Pirates Leader: a DON!! or none, then a K.O. or none", () => {
    const g = start("OP08-058");
    expect(targets(g)).toEqual(["don-1"]);
    decline(g);
    expect(rested(g, "p1")).toBe(4);
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect(board(g, "p2")).toEqual(["big"]);
  });
  it("behind another Leader: nothing", () => {
    const g = start("FIX-LEADER-R");
    expect(settled(g)).toBe(true);
    expect(board(g, "p2")).toEqual(["b", "big"]);
  });
});

describe("ST24-005 X.Drake", () => {
  const start = (leader: string) => {
    const g = bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("d:ST24-005"))
      .withBoard("p2", [c("b", "FIX-002"), c("big", "OP07-044")])
      .build();
    play(g, "d");
    return g;
  };
  it("behind a Supernovas Leader: rests one, and a DON!! at the end of the turn", () => {
    const g = start("OP12-020");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect(g.state.players.p2.board[0]!.rested).toBe(true);
    expect(rested(g, "p1")).toBe(5);
    g.pass();
    take(g, "don-1");
    expect(rested(g, "p1")).toBe(4);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("behind another Leader: nothing, at the end of the turn either", () => {
    const g = start("FIX-LEADER-R");
    expect(settled(g)).toBe(true);
    g.pass();
    expect(rested(g, "p1")).toBe(5);
    expect(g.state.turnPlayerId).toBe("p2");
  });
});

// ---- "That card gains an additional": the card already chosen ----

const eight = (setup: Setup) => dons(setup, "p1", { active: 2, rested: 8 });
const three = [c("m", "FIX-001"), c("n", "FIX-001")];
const more: [string, number, (setup: Setup) => Setup][] = [
  ["OP05-114 El Thor", 4000, (s) => s.withLife("p2", lifeOf("p2", 2))],
  ["OP06-038 The Billion-fold World Trichiliocosm", 4000, eight],
  [
    "OP07-035 Karmic Punishment",
    3000,
    (s) => s.withBoard("p1", [c("v", "FIX-001"), ...three]),
  ],
  [
    "OP07-095 Iron Body",
    6000,
    (s) => s.withTrash("p1", copies(10, "FIX-001", "gone")),
  ],
  ["OP11-059 Gum-Gum King Cobra", 4000, (s) => s],
  [
    "OP12-098 Hair Removal Fist",
    4000,
    (s) => s.withBoard("p1", [c("v", "FIX-001"), c("m", "OP07-118")]),
  ],
  ["OP14-078 Bullet String", 4000, (s) => s.withLeader("p1", "OP12-061")],
];
for (const [name, total, prepare] of more) {
  describe(name, () => {
    const start = () => {
      const number = name.split(" ")[0]!;
      const g = prepare(
        bare("p2")
          .withBoard("p1", [c("v", "FIX-001")])
          .withHand("p1", cards(`e:${number}`)),
      ).build();
      attack(g, "p2-leader", "p1-leader");
      toCounter(g);
      counterEvent(g, "e");
      accept(g);
      const pay = offers(g).find((o) => o.startsWith("return-don"));
      if (pay) take(g, pay);
      return g;
    };
    it("asks once: everything goes to the card chosen, in the battle or not", () => {
      const g = start();
      const before = pow(g, "v");
      take(g, "v");
      expect(settled(g)).toBe(true);
      expect(pow(g, "v")).toBe(before + total);
      expect(pow(g, "p1-leader")).toBe(5000);
      expect(g.state.activeAttack!.counterPower).toBe(0);
    });
    it("nobody chosen, nobody gains", () => {
      const g = start();
      decline(g);
      expect(settled(g)).toBe(true);
      expect(pow(g, "p1-leader")).toBe(5000);
      expect(pow(g, "v")).toBe(2000);
    });
  });
}

// ---- "Look at up to 1": none ----

describe("OP10-116 Damned Punk", () => {
  it("no Life card has to be looked at", () => {
    const g = bare().withHand("p1", cards("e:OP10-116")).build();
    play(g, "e");
    expect(targets(g)).toEqual(["opponent-life", "own-life"]);
    decline(g);
    expect(life(g, "p1")).toEqual(["p1-life-1", "p1-life-2", "p1-life-3"]);
  });
});

describe("EB02-053 Myskina Olga", () => {
  it("[On K.O.]: no Life card has to be looked at", () => {
    const g = doomed("EB02-053").build();
    koByEffect(g);
    decline(g);
    expect(settled(g)).toBe(true);
  });
});

// ---- Power set to 0: minus the power of that moment ----

describe("OP07-002 Ain", () => {
  const start = (amount: number) => {
    const g = bare()
      .withHand("p1", cards("a:OP07-002"))
      .withBoard("p2", [
        c("b", "FIX-002", {
          powerModifiers: [
            {
              amount,
              expiresAtTurn: 14,
              sourceCardNumber: "FIX-001",
              sourceInstanceId: "s",
            },
          ],
        }),
      ])
      .build();
    play(g, "a");
    take(g, "b");
    return g;
  };
  it("takes away what the card has, and nothing from a power below 0", () => {
    const up = start(3000);
    expect(pow(up, "b", "p2")).toBe(0);
    up.pass();
    expect(pow(up, "b", "p2")).toBe(7000);
    expect(pow(start(-5000), "b", "p2")).toBe(-1000);
  });
});

// ---- "Up to N rested DON!! each": who, and how many ----

describe("EB03-026 Boa Hancock", () => {
  const start = (split: Parameters<typeof dons>[2]) => {
    const g = dons(
      bare().withBoard("p1", [c("h", "EB03-026"), c("x", "FIX-001")]),
      "p1",
      split,
    ).build();
    activate(g, "h");
    choose(g, "x");
    return g;
  };
  it("the Leader may be passed over, and the Character still gets one", () => {
    const g = start({ active: 5, rested: 1 });
    decline(g);
    take(g, "h");
    expect(given(g, "h")).toBe(1);
    expect(given(g, "p1-leader")).toBe(0);
  });
  it("can be activated with no rested DON!!", () => {
    const g = start({ active: 5 });
    finish(g);
    expect(board(g, "p1")).toEqual(["h"]);
  });
});

describe("OP13-042 Edward.Newgate", () => {
  const start = () => {
    const g = bare().withHand("p1", cards("w:OP13-042", "x:FIX-001")).build();
    play(g, "w");
    take(g, "x");
    return g;
  };
  it("asks how many for the Leader, then for one Character", () => {
    const g = start();
    expect(targets(g)).toEqual(["give-1", "give-2"]);
    take(g, "give-1");
    take(g, "w");
    expect(targets(g)).toEqual(["give-1", "give-2"]);
    take(g, "give-2");
    expect([given(g, "p1-leader"), given(g, "w")]).toEqual([1, 2]);
    const none = start();
    decline(none);
    decline(none);
    expect(rested(none, "p1")).toBe(10);
  });
});

describe("ST30-014 Mr.3(Galdino)", () => {
  const start = (split: Parameters<typeof dons>[2]) => {
    const g = dons(
      bare().withBoard("p1", [
        c("m", "ST30-014"),
        c("a", "OP07-027"),
        c("b", "OP07-027"),
      ]),
      "p1",
      split,
    ).build();
    activate(g, "m");
    accept(g);
    return g;
  };
  it("asks how many for each of the two", () => {
    const g = start({ active: 2, rested: 3 });
    take(g, "a");
    take(g, "b");
    if (offers(g).includes("done")) take(g, "done");
    take(g, "give-1");
    take(g, "give-2");
    expect([given(g, "a"), given(g, "b")]).toEqual([1, 2]);
  });
  it("can be activated with no rested DON!!", () => {
    const g = start({ active: 2 });
    finish(g);
    expect(g.state.players.p1.board[0]!.rested).toBe(true);
  });
});

// ---- When a DON!! is returned ----

describe("OP17-062 Kaido", () => {
  const start = () => {
    const g = dons(
      bare()
        .withLeader("p1", "OP11-062")
        .withBoard("p1", [c("k", "OP17-062")]),
      "p1",
      { active: 3, rested: 2 },
    ).build();
    attack(g, "p1-leader", "p2-leader");
    take(g, "apply");
    const pay = offers(g).find((o) => o === "return-don:active");
    if (pay) take(g, pay);
    return g;
  };
  it("adds one or none, then sets one active or none", () => {
    const both = start();
    take(both, "don-1");
    take(both, "don-1");
    expect([active(both, "p1"), rested(both, "p1")]).toEqual([4, 1]);
    const none = start();
    decline(none);
    decline(none);
    expect([active(none, "p1"), rested(none, "p1")]).toEqual([2, 2]);
  });
});

describe("OP08-067 Charlotte Pudding", () => {
  it("reacts to a DON!! returned by the Leader too", () => {
    const g = dons(
      bare()
        .withLeader("p1", "OP11-062")
        .withBoard("p1", [c("k", "OP08-067")]),
      "p1",
      { active: 3 },
    ).build();
    attack(g, "p1-leader", "p2-leader");
    take(g, "apply");
    take(g, "don-1");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
  });
});

// ---- Replacement in battle ----

describe("OP13-046 Vista", () => {
  it("a trashed card saves him from a K.O. in battle, once in a turn", () => {
    const g = bare("p2")
      .withBoard("p1", [resting("v", "OP13-046")])
      .withHand("p1", cards("al:EB01-005", "a2:EB01-005"))
      .withBoard("p2", [c("b", "OP07-044"), c("b2", "OP07-044")])
      .build();
    strike(g, "b", "v");
    take(
      g,
      offers(g).find((o) => o !== "skip")!,
    );
    choose(g, "al");
    expect(board(g, "p1")).toEqual(["v"]);
    expect(trash(g, "p1")).toEqual(["al"]);
    strike(g, "b2", "v");
    expect(board(g, "p1")).toEqual([]);
  });
});

// ---- A cost that cannot be paid (rule 8-3-1-3) ----

const faceUp = (up: boolean) => (s: Setup) =>
  s.withState((state) => {
    for (const card of state.players.p1.life) card.faceUp = up;
  });
const onBoard =
  (id: string, card: string, extra: object = {}) =>
  (s: Setup) =>
    s.withBoard("p1", [c("k", id), c("paid", card, extra)]);
const inTrash =
  (...numbers: string[]) =>
  (s: Setup) =>
    s.withTrash("p1", cards(...numbers.map((n, i) => `t${String(i)}:${n}`)));
const withStage = (card: string) => (s: Setup) => stage(s, "st", card);
const MORIA = "OP14-102";

/** The card, where it is, what makes the cost payable, and what must not be enough. */
const costs: [
  string,
  "board" | "stage" | "leader",
  (s: Setup) => Setup,
  (s: Setup) => Setup,
  string?,
][] = [
  [
    "OP06-011 Tot Musica",
    "board",
    onBoard("OP06-011", "OP09-002"),
    onBoard("OP06-011", "OP09-002", { rested: true }),
  ],
  [
    "OP06-015 Lily Carnation",
    "board",
    onBoard("OP06-015", "OP07-027"),
    onBoard("OP06-015", "FIX-001"),
  ],
  ["OP06-102 Kamakiri", "board", withStage("OP05-097"), withStage("EB02-060")],
  ["OP06-111 Braham", "board", withStage("OP05-097"), withStage("EB02-060")],
  [
    "OP06-117 The Ark Maxim",
    "stage",
    (s) => s.withBoard("p1", [c("paid", "OP10-025")]),
    (s) => s.withBoard("p1", [c("paid", "OP10-025", { rested: true })]),
  ],
  [
    "OP07-083 Gecko Moria",
    "board",
    inTrash(MORIA, MORIA, MORIA, MORIA),
    inTrash(MORIA, MORIA, MORIA, "FIX-001"),
  ],
  [
    "OP10-083 Kouzuki Momonosuke",
    "board",
    withStage("OP15-057"),
    withStage("OP05-097"),
  ],
  [
    "OP10-087 Tony Tony.Chopper",
    "board",
    withStage("OP15-057"),
    withStage("OP05-097"),
  ],
  ["OP10-091 Brook", "board", withStage("OP15-057"), withStage("OP05-097")],
  [
    "OP10-092 Perona",
    "board",
    inTrash(MORIA, MORIA),
    inTrash(MORIA, "FIX-001"),
  ],
  [
    "OP11-103 Long-Jaw Neptunian",
    "board",
    faceUp(true),
    faceUp(false),
    "OP11-022",
  ],
  [
    "OP11-107 Topknot Neptunian",
    "board",
    faceUp(true),
    faceUp(false),
    "OP11-022",
  ],
  [
    "OP11-117 Fish-Man Island",
    "stage",
    faceUp(false),
    faceUp(true),
    "OP11-022",
  ],
  [
    "OP13-079 Imu",
    "leader",
    (s) => s.withHand("p1", cards("x:FIX-001")),
    (s) => s.withBoard("p1", [c("x", "FIX-001")]),
    "OP13-079",
  ],
  ["OP15-099 Urouge", "board", faceUp(true), faceUp(false)],
  [
    "EB01-011 Mini-Merry",
    "stage",
    (s) => s.withBoard("p1", [c("paid", "EB01-015")]),
    (s) => s.withBoard("p1", [c("paid", "FIX-001")]),
  ],
  [
    "EB01-040 Kyros",
    "leader",
    (s) => faceUp(false)(s).withHand("p1", cards("r:OP15-039")),
    faceUp(true),
    "EB01-040",
  ],
  ["EB02-060 Merry Go", "stage", faceUp(false), faceUp(true)],
  ["ST20-001 Charlotte Katakuri", "board", faceUp(false), faceUp(true)],
  [
    "ST38-001 Mr.0(Crocodile)",
    "leader",
    (s) => s.withBoard("p1", [c("paid", "OP14-095")]),
    (s) => s.withBoard("p1", [c("paid", "OP07-027")]),
    "ST38-001",
  ],
  [
    "ST38-012 Mr.4(Babe)",
    "board",
    inTrash("OP14-095", "OP18-043"),
    inTrash("OP14-095", "FIX-001"),
  ],
];
for (const [name, place, payable, short, leader] of costs) {
  describe(name, () => {
    const number = name.split(" ")[0]!;
    const source = { board: "k", stage: "stage", leader: "p1-leader" }[place];
    const start = (prepare: (s: Setup) => Setup) => {
      let setup = bare();
      if (leader) setup = setup.withLeader("p1", leader);
      if (place === "board") setup = setup.withBoard("p1", [c("k", number)]);
      if (place === "stage") setup = stage(setup, "stage", number);
      return prepare(setup).build();
    };
    it("is offered only when its cost can be paid", () => {
      expect(canActivate(start(payable), source)).toBe(true);
      expect(canActivate(start(short), source)).toBe(false);
    });
  });
}

// ---- Card data ----

describe("ST23-004 Monkey.D.Luffy", () => {
  it("has the types of the official card list", () => {
    expect(cardRegistry.get("ST23-004")!.types).toEqual([
      "FILM",
      "Supernovas",
      "Straw Hat Crew",
    ]);
  });
});
