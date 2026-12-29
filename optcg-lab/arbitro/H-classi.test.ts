// Referee tests, batch H: cards that shared a fault with one of the cards of batches G01-G20, one describe per card.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import {
  character as c,
  copies,
  instance,
  type Game,
} from "../support/index.js";
import { attack, offers, power, take } from "./table.js";
import {
  accept,
  activate,
  active,
  bare,
  board,
  canActivate,
  canAttack,
  canCounter,
  canDecline,
  cards,
  choose,
  counterEvent,
  deck,
  decline,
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
} from "./C-help.js";

type Setup = ReturnType<typeof bare>;
const ME = "p1-leader";
const FOE = "p2-leader";
const pow = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const settled = (g: Game) => offers(g).length === 0;
const resting = (id: string, card: string) => c(id, card, { rested: true });
const onBoard = (setup: Setup, p: PlayerId, id: string, patch: object): Setup =>
  setup.withState((state) => {
    Object.assign(
      state.players[p].board.find((x) => x.instanceId === id)!,
      patch,
    );
  });
/** Its base power is another one for as long as the test lasts. */
const base = (setup: Setup, p: PlayerId, id: string, value: number) =>
  onBoard(setup, p, id, {
    basePowerOverrides: [{ value, expiresAtTurn: 99 }],
  });
/** Its cost is higher or lower for as long as the test lasts. */
const dearer = (setup: Setup, p: PlayerId, id: string, amount: number) =>
  onBoard(setup, p, id, { costModifiers: [{ amount, expiresAtTurn: 99 }] });
/** Declines whatever can be declined, takes the first answer to the rest. */
const yes = (g: Game) => {
  for (let i = 0; i < 20 && offers(g).length > 0; i += 1)
    take(g, offers(g)[0]!);
};
const faceUpLife = (setup: Setup, ...up: number[]): Setup =>
  setup.withState((state) => {
    for (const i of up)
      (state.players.p1.life[i] as { faceUp?: boolean }).faceUp = true;
  });

// ---- "N base power": the base power an effect has set counts, not the printed one ----

describe("EB03-004 Carina", () => {
  const start = (value?: number) => {
    const setup = bare("p2")
      .withLeader("p1", "OP13-002")
      .withBoard("p1", [c("k", "EB03-004"), c("x", "FIX-001")]);
    return (value ? base(setup, "p1", "x", value) : setup).build();
  };
  it("counts a base power raised to 6000", () => {
    expect(pow(start(), "k")).toBe(6000);
    expect(pow(start(6000), "k")).toBe(2000);
  });
});

describe("EB04-005 Trafalgar Law", () => {
  const start = (value: number) =>
    base(
      bare()
        .withBoard("p1", [c("k", "EB04-005")])
        .withBoard("p2", [c("a", "OP14-008"), c("b", "FIX-001")]),
      "p2",
      "b",
      value,
    ).build();
  it("may attack when a base power was raised to 5000", () => {
    expect(canAttack(start(5000), "k")).toBe(true);
    expect(canAttack(start(4000), "k")).toBe(false);
  });
});

describe("EB04-051 Emet", () => {
  const start = (value: number) =>
    base(
      bare().withBoard("p1", [c("k", "EB04-051"), c("x", "FIX-001")]),
      "p1",
      "x",
      value,
    ).build();
  it("may attack beside a base power raised to 12000", () => {
    expect(canAttack(start(12000), "k")).toBe(true);
    expect(canAttack(start(11000), "k")).toBe(false);
  });
});

describe("OP06-012 Bear.King", () => {
  const start = (value: number) =>
    base(
      bare("p2")
        .withBoard("p1", [resting("k", "OP06-012")])
        .withBoard("p2", [c("big", "EB01-041"), c("x", "FIX-001")]),
      "p2",
      "big",
      value,
    ).build();
  it("survives a battle while a base power of 6000 or more faces it", () => {
    const g = start(9000);
    strike(g, "big", "k");
    expect(board(g, "p1")).toEqual(["k"]);
  });
});

describe("ST21-011 Franky", () => {
  const start = (value?: number) => {
    const setup = bare("p2").withBoard("p1", [
      c("k", "ST21-011"),
      c("x", "OP07-103"),
    ]);
    const given = dons(setup, "p1", { on: { k: 2 } });
    return (value ? base(given, "p1", "x", value) : given).build();
  };
  it("no longer helps a Character whose base power went over 4000", () => {
    expect(pow(start(), "x")).toBe(4000);
    expect(pow(start(5000), "x")).toBe(5000);
  });
});

describe("ST30-001 Luffy & Ace", () => {
  const start = (value: number) =>
    base(
      bare()
        .withLeader("p1", "ST30-001")
        .withBoard("p1", [c("x", "FIX-001")]),
      "p1",
      "x",
      value,
    ).build();
  it("loses 2000 beside a base power raised to 7000", () => {
    expect(pow(start(7000), ME)).toBe(4000);
    expect(pow(start(6000), ME)).toBe(6000);
  });
});

describe("ST30-003 Edward.Newgate", () => {
  const start = (value: number) =>
    base(
      bare().withBoard("p1", [c("k", "ST30-003"), c("x", "FIX-001")]),
      "p1",
      "x",
      value,
    ).build();
  it("helps a Character whose base power became 6000", () => {
    expect(pow(start(6000), "x")).toBe(7000);
    expect(pow(start(5000), "x")).toBe(5000);
  });
});

describe("ST26-001 Soba Mask", () => {
  const start = (value: number) =>
    dons(
      base(
        bare()
          .withHand("p1", cards("k:ST26-001"))
          .withBoard("p1", [c("s", "ST31-001")]),
        "p1",
        "s",
        value,
      ),
      "p1",
      { active: 2 },
    ).build();
  const canPlay = (g: Game) =>
    g
      .legalActions("p1")
      .some((a) => a.type === "play-card" && a.cardInstanceId === "k");
  it("costs 5 less beside a Sanji whose base power became 7000", () => {
    expect(canPlay(start(7000))).toBe(true);
    expect(canPlay(start(6000))).toBe(false);
  });
});

describe("ST35-001 Hack", () => {
  it("K.O.s by the base power of the moment", () => {
    const setup = bare()
      .withHand("p1", cards("k:ST35-001"))
      .withBoard("p2", [c("low", "EB01-041"), c("high", "OP07-099")]);
    const g = base(base(setup, "p2", "low", 1000), "p2", "high", 5000).build();
    play(g, "k");
    expect(targets(g)).toEqual(["low"]);
  });
});

// ---- "a cost of N": the cost of the moment ----

describe("OP07-033 Monkey.D.Luffy", () => {
  const start = (amount: number) =>
    dearer(
      bare("p2")
        .withBoard("p1", [
          c("k", "OP07-033"),
          c("x", "FIX-001"),
          c("y", "FIX-001"),
        ])
        .withHand("p2", cards("e:ST10-016")),
      "p1",
      "x",
      amount,
    ).build();
  it("protects by the cost of the moment", () => {
    const g = start(0);
    play(g, "e");
    choose(g, "x");
    expect(board(g, "p1")).toEqual(["k", "x", "y"]);
    const dear = start(5);
    play(dear, "e");
    choose(dear, "x");
    expect(board(dear, "p1")).toEqual(["k", "y"]);
  });
});

describe("OP08-029 Pekoms", () => {
  const start = (by: PlayerId, amount = 0) =>
    dearer(
      bare(by)
        .withBoard("p1", [c("k", "OP08-029"), c("x", "OP08-027")])
        .withHand(by, cards("e:ST10-016")),
      "p1",
      "x",
      amount,
    ).build();
  it("protects a Minks Character by the cost of the moment", () => {
    const g = start("p2");
    play(g, "e");
    choose(g, "x");
    expect(board(g, "p1")).toEqual(["k", "x"]);
    const dear = start("p2", 5);
    play(dear, "e");
    choose(dear, "x");
    expect(board(dear, "p1")).toEqual(["k"]);
  });
});

describe('OP10-099 Eustass"Captain"Kid', () => {
  const start = (amount: number) =>
    dearer(
      bare()
        .withLeader("p1", "OP10-099")
        .withBoard("p1", [resting("x", "OP14-008")]),
      "p1",
      "x",
      amount,
    ).build();
  it("sets active a Supernovas Character by the cost of the moment", () => {
    const g = start(0);
    g.pass();
    expect(settled(g)).toBe(false);
    const cheap = start(-2);
    cheap.pass();
    expect(settled(cheap)).toBe(true);
  });
});

// ---- "a type including": the "Former" ones too ----

describe("OP02-013 Portgas.D.Ace", () => {
  it("gains [Rush] under a Whitebeard Pirates Leader only", () => {
    for (const [leader, rush] of [
      ["OP13-002", true],
      ["FIX-LEADER-R", false],
    ] as const) {
      const g = bare()
        .withLeader("p1", leader)
        .withHand("p1", cards("k:OP02-013"))
        .build();
      play(g, "k");
      finish(g);
      expect(canAttack(g, "k")).toBe(rush);
    }
  });
});

// ---- "from the top of your Life cards": never the bottom one ----

describe("EB03-054 Nico Robin", () => {
  it("trashes the top Life card, then adds the top of the deck, or not", () => {
    const g = bare().withHand("p1", cards("k:EB03-054")).build();
    play(g, "k");
    accept(g);
    if (targets(g).length > 0 && !canDecline(g)) {
      expect(targets(g)).toEqual(["p1-life-1"]);
      take(g, "p1-life-1");
    }
    expect(trash(g, "p1")).toEqual(["p1-life-1"]);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toEqual(["p1-life-2", "p1-life-3"]);
  });
  it("cannot be paid without Life", () => {
    const g = bare()
      .withLife("p1", [])
      .withHand("p1", cards("k:EB03-054"))
      .build();
    play(g, "k");
    yes(g);
    expect(life(g, "p1")).toEqual([]);
  });
});

describe("OP15-033 Hody Jones", () => {
  it("takes the top Life card, never the bottom one", () => {
    const g = bare().withHand("p1", cards("k:OP15-033")).build();
    play(g, "k");
    expect(offers(g)).not.toContain("p1-life-3");
    yes(g);
    expect(hand(g, "p1")).toEqual(["p1-life-1"]);
    expect(life(g, "p1")).toEqual(["p1-life-2", "p1-life-3"]);
  });
});

describe("OP15-115 Impact Dial", () => {
  it("takes the top Life card, never the bottom one", () => {
    const g = bare().withHand("p1", cards("e:OP15-115")).build();
    play(g, "e");
    expect(offers(g)).not.toContain("p1-life-3");
    yes(g);
    expect(hand(g, "p1")).toEqual(["p1-life-1"]);
  });
});

// ---- [Your Turn] [On Play] ----

describe("P-082 Crocodile", () => {
  it("bottom-decks 2000 power or less in its player's turn, under the right Leader", () => {
    const start = (leader: string) =>
      bare()
        .withLeader("p1", leader)
        .withHand("p1", cards("k:P-082"))
        .withBoard("p2", [c("x", "OP07-099"), c("y", "EB01-041")])
        .build();
    const g = start("ST38-001");
    play(g, "k");
    expect(targets(g)).toEqual(["x"]);
    expect(canDecline(g)).toBe(true);
    const other = start("FIX-LEADER-R");
    play(other, "k");
    expect(settled(other)).toBe(true);
  });
  it("does nothing when an effect plays it in the opponent's turn", () => {
    const g = bare("p2")
      .withLeader("p1", "ST38-001")
      .withBoard("p1", [c("m", "ST34-001")])
      .withHand("p1", cards("k:P-082"))
      .withBoard("p2", [c("x", "OP07-099")])
      .withHand("p2", cards("e:ST10-016"))
      .build();
    play(g, "e");
    choose(g, "m");
    choose(g, "k");
    expect(board(g, "p1")).toEqual(["k"]);
    expect(settled(g)).toBe(true);
  });
});

// ---- A cost of two parts is one cost ----

describe("OP08-082 Sasaki", () => {
  const start = (rest = false) =>
    bare()
      .withBoard("p1", [rest ? resting("k", "OP08-082") : c("k", "OP08-082")])
      .withBoard("p2", [c("x", "EB01-041")])
      .build();
  it("rests the DON!! and itself, or nothing", () => {
    const g = start();
    activate(g, "k");
    accept(g);
    expect([active(g, "p1"), isRested(g, "p1", "k")]).toEqual([9, true]);
    take(g, "x");
    const none = start();
    activate(none, "k");
    accept(none);
    decline(none);
    expect(settled(none)).toBe(true);
  });
  it("cannot be paid while it is rested", () => {
    expect(canActivate(start(true), "k")).toBe(false);
  });
});

describe("OP17-078 Drunken Dragon Bagua", () => {
  it("costs two cards: with one in hand no DON!! is rested nor added", () => {
    for (const [inHand, count] of [
      [["a:FIX-001"], 0],
      [["a:FIX-001", "b:FIX-002"], 2],
    ] as const) {
      const g = dons(
        bare()
          .withLeader("p1", "OP17-058")
          .withHand("p1", cards("e:OP17-078", ...inHand)),
        "p1",
        { active: 6 },
      ).build();
      play(g, "e");
      accept(g);
      if (count === 0) {
        yes(g);
        expect(hand(g, "p1")).toEqual(["a"]);
        expect(active(g, "p1") + rested(g, "p1")).toBe(6);
      } else {
        choose(g, "a", "b");
        expect(trash(g, "p1").sort()).toEqual(["a", "b", "e"]);
      }
    }
  });
});

// ---- A Counter whose condition was never read ----

for (const [name, good, bad] of [
  ["OP17-018 The Power to Destroy the World", "EB01-041", "OP14-008"],
  ["OP17-116 Fulgora", "OP12-113", "FIX-001"],
] as const) {
  describe(name, () => {
    const start = (...own: string[]) => {
      const g = bare("p2")
        .withBoard(
          "p1",
          own.map((n, i) => c(`c${i}`, n)),
        )
        .withHand("p1", cards(`e:${name.split(" ")[0]!}`))
        .build();
      attack(g, FOE, ME);
      toCounter(g);
      counterEvent(g, "e");
      return g;
    };
    it("gives 4000 to the card chosen, or to nobody, with two such Characters", () => {
      const g = start(good, good);
      expect(targets(g)).toEqual(["c0", "c1", ME].sort());
      expect(canDecline(g)).toBe(true);
      take(g, ME);
      expect(pow(g, ME) + g.state.activeAttack!.counterPower).toBe(9000);
    });
    it("gives nothing with one", () => {
      const g = start(good, bad);
      finish(g);
      expect(pow(g, ME) + g.state.activeAttack!.counterPower).toBe(5000);
    });
  });
}

// ---- "This Character's base power becomes the same as ...", for the turn ----

describe("OP16-036 Mr.2.Bon.Kurei(Bentham)", () => {
  it("keeps the opposing Leader's power after the battle, until the turn ends", () => {
    const g = bare()
      .withBoard("p1", [c("k", "OP16-036")])
      .build();
    expect(pow(g, "k")).toBe(1000);
    strike(g, "k", FOE);
    finish(g);
    expect(pow(g, "k")).toBe(5000);
    g.pass();
    expect(pow(g, "k")).toBe(1000);
  });
});

// ---- [On Play] as printed ----

describe("ST32-005 Roronoa Zoro", () => {
  const start = (leader: string) =>
    bare()
      .withLeader("p1", leader)
      .withHand("p1", cards("k:ST32-005"))
      .withBoard("p2", [c("x", "FIX-001"), c("y", "EB01-041")])
      .build();
  it("rests a Character of cost 2 or less under a <Slash> Leader only", () => {
    const g = start("OP12-020");
    play(g, "k");
    expect(targets(g)).toEqual(["x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(isRested(g, "p2", "x")).toBe(true);
    const other = start("FIX-LEADER-R");
    play(other, "k");
    expect(settled(other)).toBe(true);
  });
});

describe("EB03-032 Charlotte Flampe", () => {
  it("can choose a [Charlotte Katakuri] Character, or nobody", () => {
    const start = () =>
      bare()
        .withHand("p1", cards("k:EB03-032"))
        .withBoard("p1", [c("x", "ST20-001"), c("y", "FIX-001")])
        .build();
    const g = start();
    play(g, "k");
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    expect(pow(g, "x")).toBe(8000);
    const none = start();
    play(none, "k");
    decline(none);
    expect(pow(none, "x")).toBe(6000);
  });
});

// ---- The order of the cards that go to the bottom ----

const TOP = ["OP14-008", "OP07-099", "EB01-041", "OP08-027", "FIX-002"];
for (const [name, found, seen, leader] of [
  ["OP01-016 Nami", "OP07-099", 5],
  ["OP10-111 Monkey.D.Luffy", "OP14-008", 5],
  ["OP12-071 Charlotte Pudding", "ST31-001", 4],
  ["OP16-034 Monkey.D.Luffy", "OP16-023", 3],
  ["ST34-003 Charlotte Brulee", "ST20-001", 3],
  ["OP16-026 Emporio.Ivankov", "OP16-023", 3],
] as [string, string, number, string?][]) {
  describe(name, () => {
    const start = () => {
      const rest = TOP.filter((n) => n !== found).slice(0, seen - 1);
      const setup = leader ? bare().withLeader("p1", leader) : bare();
      const g = setup
        .withDeckTop(
          "p1",
          cards(`f:${found}`, ...rest.map((n, i) => `r${i}:${n}`)),
        )
        .withHand("p1", cards(`k:${name.split(" ")[0]!}`))
        .build();
      play(g, "k");
      return g;
    };
    it("lets the player choose the order", () => {
      const g = start();
      take(
        g,
        offers(g).find((o) => /(^|:)f$/.test(o))!,
      );
      expect(hand(g, "p1")).toContain("f");
      const last = seen - 2;
      const turned = Array.from({ length: seen - 1 }, (_, i) => last - i);
      order(g, ...turned);
      expect(deck(g, "p1").slice(-(seen - 1))).toEqual(
        turned.map((i) => `r${i}`),
      );
    });
  });
}

// ---- "Up to 1": none ----

describe("OP06-112 Raizo", () => {
  const start = () => {
    const g = bare()
      .withBoard("p1", [c("k", "OP06-112")])
      .withHand("p1", cards("x:FIX-001"))
      .build();
    attack(g, "k", FOE);
    accept(g);
    choose(g, "x");
    return g;
  };
  it("rests an opposing DON!!, or none", () => {
    const g = start();
    expect(canDecline(g)).toBe(true);
    take(g, "don-1");
    expect(rested(g, "p2")).toBe(1);
    const none = start();
    decline(none);
    expect(rested(none, "p2")).toBe(0);
  });
});

describe("OP10-033 Nami", () => {
  const start = (...own: string[]) => {
    const g = dons(
      bare()
        .withHand("p1", cards("k:OP10-033"))
        .withBoard(
          "p1",
          own.map((n, i) => resting(`o${i}`, n)),
        ),
      "p2",
      { active: 3, rested: 2 },
    ).build();
    play(g, "k");
    return g;
  };
  it("holds down a rested DON!!, or none", () => {
    const g = start("OP09-031", "OP09-031");
    expect(canDecline(g)).toBe(true);
    take(g, "don-1");
    g.pass();
    expect(rested(g, "p2")).toBe(1);
    const none = start("OP09-031", "OP09-031");
    decline(none);
    none.pass();
    expect(rested(none, "p2")).toBe(0);
    expect(settled(start("OP09-031"))).toBe(true);
  });
});

for (const [name, leader, prepare] of [
  ["OP07-119 Portgas.D.Ace"],
  ["OP15-113 Roronoa Zoro", undefined, ["x:FIX-001"]],
  ["OP12-119 Bartholomew Kuma", undefined, ["x:FIX-001"]],
] as [string, string?, string[]?][]) {
  describe(name, () => {
    const start = () => {
      const setup = leader ? bare().withLeader("p1", leader) : bare();
      const g = setup
        .withHand("p1", cards(`k:${name.split(" ")[0]!}`, ...(prepare ?? [])))
        .build();
      play(g, "k");
      if (prepare) {
        accept(g);
        choose(g, "x");
      }
      return g;
    };
    it("adds the top card of the deck to the Life, or none", () => {
      const g = start();
      expect(canDecline(g)).toBe(true);
      take(g, offers(g)[0]!);
      expect(life(g, "p1")).toHaveLength(4);
      const none = start();
      decline(none);
      expect(life(none, "p1")).toHaveLength(3);
    });
  });
}

describe("OP12-107 Donquixote Doflamingo", () => {
  const start = () => {
    const g = bare("p2")
      .withBoard("p1", [c("k", "OP12-107")])
      .withHand("p2", cards("e:ST10-016"))
      .withState((state) => {
        state.players.p1.board[0]!.powerModifiers = [
          { amount: -2000, expiresAtTurn: 99 },
        ];
      })
      .build();
    play(g, "e");
    choose(g, "k");
    return g;
  };
  it("[On K.O.] adds the top card of the deck to the Life, or none", () => {
    const g = start();
    expect(board(g, "p1")).toEqual([]);
    expect(canDecline(g)).toBe(true);
    take(g, offers(g)[0]!);
    expect(life(g, "p1")).toHaveLength(4);
    const none = start();
    decline(none);
    expect(life(none, "p1")).toHaveLength(3);
  });
});

describe("ST13-009 Shanks", () => {
  it("trashes the top card of the opponent's Life, or none", () => {
    const start = (up = true) => {
      const setup = bare()
        .withHand("p1", cards("k:ST13-009"))
        .withHand(
          "p2",
          cards(...[1, 2, 3, 4, 5, 6, 7].map((i) => `h${i}:FIX-001`)),
        );
      const g = (up ? faceUpLife(setup, 1) : setup).build();
      play(g, "k");
      return g;
    };
    const g = start();
    accept(g);
    if (!canDecline(g)) take(g, offers(g)[0]!);
    decline(g);
    expect(life(g, "p2")).toHaveLength(3);
    expect(settled(start(false))).toBe(true);
  });
});

// ---- The second name of a card ----

describe("OP06-119 Sanji", () => {
  it("does not play a card whose second name is Sanji", () => {
    const start = (top: string) => {
      const g = bare()
        .withDeckTop("p1", cards(`t:${top}`))
        .withHand("p1", cards("k:OP06-119"))
        .build();
      play(g, "k");
      return g;
    };
    expect(targets(start("P-162"))).not.toContain("t");
    expect(targets(start("FIX-001"))).toContain("t");
  });
});

// ---- A Stage kept from standing up ----

describe("OP14-021 Issho", () => {
  it("once rested, can hold a rested opposing Stage for one Refresh Phase", () => {
    const g = bare()
      .withBoard("p1", [c("k", "OP14-021")])
      .withState((state) => {
        state.players.p2.stage = {
          ...instance("s", "EB02-060"),
          rested: true,
        } as never;
      })
      .build();
    attack(g, "k", FOE);
    accept(g);
    if (offers(g).includes("p1-life-1")) take(g, "p1-life-1");
    expect(targets(g)).toEqual(["s"]);
    take(g, "s");
    for (let i = 0; i < 6 && g.state.turn === 11; i += 1) {
      if (!settled(g)) finish(g);
      g.pass();
    }
    expect(g.state.players.p2.stage!.rested).toBe(true);
  });
});

// ---- [Activate: Main] cost first, condition after: the cost can be paid for nothing ----

const unmet: [string, (s: Setup) => Setup, (g: Game) => void][] = [
  [
    "EB03-028 Yu",
    (s) =>
      s.withHand("p1", cards(..."abcde".split("").map((i) => `${i}:FIX-001`))),
    (g) => expect([trash(g, "p1"), hand(g, "p1").length]).toEqual([["k"], 5]),
  ],
  [
    "EB03-052 Shirahoshi",
    (s) => s,
    (g) => expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]),
  ],
  [
    "OP07-073 Monkey.D.Luffy",
    (s) => onBoard(s, "p1", "k", { rested: true }),
    (g) => expect([active(g, "p1"), isRested(g, "p1", "k")]).toEqual([7, true]),
  ],
  [
    "OP07-074 Monda",
    (s) => s,
    (g) =>
      expect([trash(g, "p1"), active(g, "p1") + rested(g, "p1")]).toEqual([
        ["k"],
        10,
      ]),
  ],
  [
    "OP07-109 Monkey.D.Luffy",
    (s) => s,
    (g) =>
      expect([trash(g, "p1"), board(g, "p2"), hand(g, "p1").length]).toEqual([
        ["k"],
        ["x"],
        0,
      ]),
  ],
  [
    "OP10-114 X.Drake",
    (s) => s.withLife("p1", copies(4, "FIX-001", "p1-life")),
    (g) =>
      expect([isRested(g, "p1", "k"), isRested(g, "p2", "x")]).toEqual([
        true,
        false,
      ]),
  ],
  [
    "OP12-028 Kouzuki Hiyori",
    (s) => s,
    (g) =>
      expect([isRested(g, "p1", "k"), active(g, "p1"), hand(g, "p1")]).toEqual([
        true,
        9,
        [],
      ]),
  ],
];
for (const [name, prepare, after] of unmet) {
  describe(name, () => {
    it("[Activate: Main] can be paid while its condition is false", () => {
      const g = prepare(
        bare()
          .withBoard("p1", [c("k", name.split(" ")[0]!)])
          .withBoard("p2", [c("x", "FIX-001")]),
      ).build();
      expect(canActivate(g, "k")).toBe(true);
      activate(g, "k");
      yes(g);
      after(g);
    });
  });
}

describe("OP07-058 Island of Women", () => {
  it("[Activate: Main] can be paid while its condition is false", () => {
    const start = (leader: string) => {
      const g = bare()
        .withLeader("p1", leader)
        .withBoard("p1", [c("m", "ST17-004")])
        .withHand("p1", cards("x:FIX-001"))
        .withState((state) => {
          state.players.p1.stage = instance("s", "OP07-058") as never;
        })
        .build();
      activate(g, "s");
      if (targets(g).includes("x")) take(g, "x");
      return g;
    };
    const none = start("FIX-LEADER-R");
    expect(settled(none)).toBe(true);
    expect(trash(none, "p1")).toEqual(["x"]);
    expect(targets(start("OP07-038"))).toEqual(["m"]);
  });
});

// ---- A card that left the field before its own effect goes on ----

describe("OP10-047 Koala", () => {
  it("may return herself: nobody gains the power", () => {
    const g = dearer(
      bare().withBoard("p1", [c("k", "OP10-047")]),
      "p1",
      "k",
      1,
    ).build();
    attack(g, "k", FOE);
    accept(g);
    choose(g, "k");
    expect(hand(g, "p1")).toEqual(["k"]);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP13-037 Roronoa Zoro", () => {
  it("K.O.'d by [Birdcage] first, does not stand up again", () => {
    const low = dearer(
      bare()
        .withBoard("p1", [resting("k", "OP13-037")])
        .withState((state) => {
          state.players.p1.stage = instance("s", "OP05-040") as never;
        }),
      "p1",
      "k",
      -9,
    ).build();
    low.pass();
    const birdcage = low
      .legalActions(low.player)
      .find((a) => a.summary.includes("OP05-040"));
    if (birdcage && birdcage.type === "resolve-effect")
      take(low, birdcage.optionId);
    yes(low);
    expect(trash(low, "p1").sort()).toEqual(["k", "s"]);
  });
});

// ---- The cost can be paid with no rested DON!! to give ----

for (const [name, own, inHand, after] of [
  ["ST29-014 Roronoa Zoro", {}, ["t:OP07-099"], (g: Game) => trash(g, "p1")],
  ["OP10-021 Punk Hazard", { stage: true }, [], undefined],
  ["EB03-014 Kuina", {}, [], undefined],
  ["EB03-015 Camie", {}, [], undefined],
  ["EB04-021 Igaram", {}, ["t:FIX-001"], (g: Game) => trash(g, "p1")],
] as [
  string,
  { stage?: boolean },
  string[],
  ((g: Game) => string[]) | undefined,
][]) {
  describe(name, () => {
    it("[Activate: Main] is offered with no rested DON!!", () => {
      const number = name.split(" ")[0]!;
      let setup = bare()
        .withLeader("p1", "OP12-020")
        .withHand("p1", cards(...inHand));
      if (own.stage)
        setup = setup.withState((state) => {
          state.players.p1.stage = instance("k", number) as never;
        });
      else setup = setup.withBoard("p1", [c("k", number)]);
      const g = setup.build();
      expect(rested(g, "p1")).toBe(0);
      expect(canActivate(g, "k")).toBe(true);
      activate(g, "k");
      yes(g);
      if (after) expect(after(g)).toEqual(["t"]);
      expect(settled(g)).toBe(true);
    });
  });
}

// ---- "Your Leader gains power": also when a Character is attacked ----

for (const [name, leader, payment] of [
  ["OP11-049 Carrot", "FIX-LEADER-R", 0],
  ["EB05-013 Shirley", "OP11-022", 1],
  ["EB05-017 Mermaid Cafe Dancers", "OP11-022", 1],
] as const) {
  describe(name, () => {
    it("[On Your Opponent's Attack] can be used when a Character is attacked", () => {
      const g = bare("p2")
        .withLeader("p1", leader)
        .withBoard("p1", [c("k", name.split(" ")[0]!), resting("x", "FIX-001")])
        .build();
      const before = pow(g, ME);
      attack(g, FOE, "x");
      for (let i = 0; i < 5 && !offers(g).includes("apply"); i += 1)
        take(g, offers(g)[0]!);
      accept(g);
      expect(rested(g, "p1")).toBe(payment);
      expect(pow(g, ME)).toBeGreaterThan(before);
      expect(pow(g, "x")).toBe(2000);
    });
  });
}

// ---- "Cannot be K.O.'d": a return to the hand still works ----

describe("OP12-024 Gyukimaru", () => {
  it("is safe from an opposing K.O., not from a return to the hand", () => {
    const hit = (event: string) => {
      const g = bare("p2")
        .withBoard("p1", [c("k", "OP12-024")])
        .withHand("p2", cards(`e:${event}`))
        .build();
      play(g, "e");
      yes(g);
      return g;
    };
    expect(board(hit("ST10-016"), "p1")).toEqual(["k"]);
    expect(board(hit("OP09-058"), "p1")).toEqual([]);
  });
});

// ---- The rest of a cost that can be paid with no rested DON!! ----

describe("OP13-081 Koala", () => {
  it("[Activate: Main] is offered with no rested DON!!, not with an empty trash", () => {
    const start = (...inTrash: string[]) =>
      bare()
        .withBoard("p1", [c("k", "OP13-081")])
        .withTrash("p1", cards(...inTrash))
        .build();
    expect(canActivate(start("t:FIX-001"), "k")).toBe(true);
    expect(canActivate(start(), "k")).toBe(false);
  });
});

describe("ST16-001 Uta", () => {
  it("[Activate: Main] is offered with no rested DON!!, not without the card to trash", () => {
    const start = (inHand: string) =>
      bare()
        .withBoard("p1", [c("k", "ST16-001")])
        .withHand("p1", cards(`t:${inHand}`))
        .build();
    expect(canActivate(start("OP13-037"), "k")).toBe(true);
    expect(canActivate(start("FIX-001"), "k")).toBe(false);
  });
});

// ---- A cost of N cards from the deck: all of them, or it cannot be paid ----

for (const [name, needed] of [
  ["OP11-098 Blue Hole", 3],
  ["EB01-051 Finger Pistol", 2],
] as const) {
  describe(name, () => {
    const start = (inDeck: number) => {
      const g = bare()
        .withState((state) => {
          state.players.p1.deck = copies(inDeck, "FIX-001", "p1-deck");
        })
        .withHand("p1", cards(`e:${name.split(" ")[0]!}`))
        .withBoard("p2", [c("x", "FIX-001")])
        .build();
      play(g, "e");
      yes(g);
      return g;
    };
    it("K.O.s for the whole cost", () => {
      const g = start(9);
      expect(deck(g, "p1")).toHaveLength(9 - needed);
      expect(board(g, "p2")).toEqual([]);
    });
    it("trashes nothing when the deck is too short", () => {
      const g = start(needed - 1);
      expect(deck(g, "p1")).toHaveLength(needed - 1);
      expect(board(g, "p2")).toEqual(["x"]);
    });
  });
}

describe("P-106 Monkey.D.Luffy", () => {
  it("[End of Your Turn] turns the top Life card, only when it is face-down", () => {
    const start = (up: number[]) => {
      const setup = bare().withBoard("p1", [
        c("k", "P-106"),
        resting("e", "OP07-102"),
      ]);
      const g = faceUpLife(setup, ...up).build();
      g.pass();
      yes(g);
      return isRested(g, "p1", "e");
    };
    expect(start([])).toBe(false);
    expect(start([0])).toBe(true);
  });
});

// ---- "Add up to 1 card from the top of your deck": none ----

describe("EB01-050 ...I Want to Live!!", () => {
  const start = (inTrash: number) => {
    const g = bare("p2")
      .withHand("p1", cards("e:EB01-050"))
      .withTrash("p1", copies(inTrash, "FIX-001", "t"))
      .build();
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("adds one with 30 cards in the trash, or none", () => {
    const g = start(30);
    expect(canDecline(g)).toBe(true);
    take(g, offers(g)[0]!);
    expect(life(g, "p1")).toHaveLength(4);
    const none = start(30);
    decline(none);
    expect(life(none, "p1")).toHaveLength(3);
    const short = start(20);
    finish(short);
    expect(life(short, "p1")).toHaveLength(3);
  });
});

for (const [name, leader] of [
  ["OP09-105 Sanji", "OP07-097"],
  ["OP05-115 Two-Hundred Million Volts Amaru", "FIX-LEADER-R"],
] as const) {
  describe(name, () => {
    it("[Trigger] adds a Life card, or none", () => {
      for (const refuse of [false, true]) {
        const number = name.split(" ")[0]!;
        const g = bare("p2")
          .withLeader("p1", leader)
          .withLife("p1", cards(`t:${number}`, "l:FIX-001"))
          .withHand("p1", cards("a:FIX-001", "b:FIX-001"))
          .build();
        strike(g, FOE, ME);
        trigger(g);
        if (number === "OP05-115") {
          accept(g);
          choose(g, "a", "b");
        }
        expect(canDecline(g)).toBe(true);
        if (refuse) decline(g);
        else take(g, offers(g)[0]!);
        expect(life(g, "p1")).toHaveLength(refuse ? 1 : 2);
      }
    });
  });
}
