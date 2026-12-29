// Referee tests, group G02: 33 Leaders. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import { createGame } from "@one-piece-sim/engine-core";
import { resolveDeck, validateDeck } from "@one-piece-sim/decks";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, copies, Game } from "../support/index.js";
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
  canDecline,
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
  play,
  rested,
  strike,
  targets,
  toCounter,
  trash,
  untilTurn,
} from "./C-help.js";

const REST = { rested: true };
const ME = "p1-leader";
const FOE = "p2-leader";
const lead = (leader: string, turn: PlayerId = "p1") =>
  bare(turn).withLeader("p1", leader);
/** Characters from "id:NUMBER"; a trailing "!" means rested. */
const chars = (...specs: string[]) =>
  specs.map((spec) => {
    const [id, number] = spec.replace("!", "").split(":") as [string, string];
    return character(id, number, spec.endsWith("!") ? REST : {});
  });
const mine = (g: Game) => power(g.state, "p1", ME);
/** Power of the attacker in the battle under way, bonuses of that battle included. */
const attackPower = (g: Game) => {
  const b = g.state.activeAttack!;
  return power(g.state, b.attackerPlayerId, b.attackerInstanceId) + b.battleAttackBonus;
};
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const given = (g: Game, id: string, p: PlayerId = "p1") => {
  const side = g.state.players[p];
  return id === `${p}-leader`
    ? side.leaderAttachedDon.length
    : side.board.find((c) => c.instanceId === id)!.attachedDon.length;
};
/** DON!! on the field: cost area plus given. */
const don = (g: Game, p: PlayerId = "p1") => {
  const side = g.state.players[p];
  return (
    side.activeDon.length +
    side.restedDon.length +
    side.leaderAttachedDon.length +
    side.board.reduce((n, c) => n + c.attachedDon.length, 0)
  );
};
/** Returns DON!! for a "DON!! -X" from one pool, as long as the engine asks which. */
const pay = (g: Game, n: number, pool = "rested") => {
  accept(g);
  for (let i = 0; i < n; i += 1) {
    const asked = offers(g).filter((o) => o.includes("return-don"));
    if (asked.length === 0) return;
    take(g, asked.find((o) => o.endsWith(`:${pool}`)) ?? asked[0]!);
  }
};
/** "Up to N DON!!": the most on offer, when the engine asks. */
const mostDon = (g: Game) => {
  const all = offers(g)
    .filter((o) => /^don-\d+$/.test(o))
    .sort((a, b) => Number(b.slice(4)) - Number(a.slice(4)));
  if (all.length > 0) take(g, all[0]!);
};
const faceUp = (g: Game) =>
  g.state.players.p1.life.filter((c) => c.faceUp).map((c) => c.instanceId);
/** Ends the battle without defending. */
const settle = (g: Game) => {
  for (let i = 0; i < 10 && g.state.phase !== "main"; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger")
      g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
const replacement = (g: Game) => offers(g).find((o) => /^(replace|mechanic)/.test(o));

describe("OP17-001 Edward.Newgate", () => {
  const N = "OP17-001";
  const start = (...h: string[]) =>
    lead(N, "p2")
      .withBoard("p1", chars("c:FIX-001", "r:FIX-001!"))
      .withBoard("p2", chars("x:FIX-001"))
      .withHand("p1", cards(...h))
      .build();

  it("trashes one card for 4000 power on the Leader", () => {
    const g = start("h:FIX-001", "k:FIX-002");
    attack(g, FOE, ME);
    accept(g);
    expect(targets(g)).toEqual(["h", "k"]);
    take(g, "h");
    expect(targets(g)).toEqual(["c", ME, "r"]);
    take(g, ME);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(mine(g)).toBe(5000);
  });

  it("can help a Character, attacked or not", () => {
    const g = start("h:FIX-001");
    const before = 2000;
    attack(g, FOE, "r");
    accept(g);
    choose(g, "h", "r");
    expect(pw(g, "r")).toBe(before + 4000);
    settle(g);
    expect(board(g, "p1")).toContain("r");
    expect(pw(g, "r")).toBe(before);
  });

  it("refused, costs nothing and can still be used against a later attack", () => {
    const g = start("h:FIX-001", "k:FIX-002");
    attack(g, "x", ME);
    decline(g);
    expect(hand(g, "p1")).toEqual(["h", "k"]);
    settle(g);
    attack(g, FOE, ME);
    accept(g);
    choose(g, "h", ME);
    expect(defense(g)).toBe(9000);
  });

  it("works once in a turn", () => {
    const g = start("h:FIX-001", "k:FIX-002");
    attack(g, "x", ME);
    accept(g);
    choose(g, "h", ME);
    settle(g);
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["k"]);
  });

  it("needs a card in hand", () => {
    const g = start();
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(5000);
  });

  it("leaves the 4000 on the Leader when a Character blocks", () => {
    const g = lead(N, "p2").withBoard("p1", chars("b:OP05-113")).withHand("p1", cards("h:FIX-001")).build();
    attack(g, FOE, ME);
    accept(g);
    choose(g, "h", ME);
    block(g, "b");
    expect(defense(g)).toBe(2000);
  });

  it("does nothing on its own attack", () => {
    const g = lead(N).withHand("p1", cards("h:FIX-001")).build();
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });

  it("may choose nobody after the card is trashed", () => {
    const g = start("h:FIX-001");
    attack(g, FOE, ME);
    accept(g);
    choose(g, "h");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP08-058 Charlotte Pudding", () => {
  const start = (lifeCards = lifeOf("p1", 3), leader = "OP08-058") =>
    dons(
      lead(leader).withLife("p1", lifeCards).withBoard("p1", chars("c:FIX-001")),
      "p1",
      { active: 5 },
    ).build();
  const flipBoth = (g: Game) => {
    accept(g);
    for (let i = 0; i < 2 && targets(g).length > 0; i += 1)
      take(g, targets(g)[0]!);
    mostDon(g);
  };

  it("turns the two top Life cards up for one rested DON!!", () => {
    const g = start();
    attack(g, ME, FOE);
    flipBoth(g);
    expect(faceUp(g)).toEqual(["p1-l-1", "p1-l-2"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 1]);
    expect(life(g, "p1")).toHaveLength(3);
  });

  it("never turns the third card instead of one of the top two", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    for (let i = 0; i < 2 && targets(g).length > 0; i += 1) {
      expect(targets(g)).not.toContain("p1-l-3");
      take(g, targets(g).at(-1)!);
    }
    expect(faceUp(g)).toEqual(["p1-l-1", "p1-l-2"]);
  });

  it("cannot be paid when one of the two is already face-up", () => {
    for (const up of [0, 1]) {
      const g = start(
        lifeOf("p1", 4).map((c, i) => (i === up ? { ...c, faceUp: true } : c)),
      );
      attack(g, ME, FOE);
      expect(offers(g)).toEqual([]);
      expect(don(g)).toBe(5);
    }
  });

  it("cannot be paid with one Life card, and can with exactly two", () => {
    const one = start(lifeOf("p1", 1));
    attack(one, ME, FOE);
    expect(offers(one)).toEqual([]);
    const two = start(lifeOf("p1", 2));
    attack(two, ME, FOE);
    flipBoth(two);
    expect(don(two)).toBe(6);
  });

  it("may be refused", () => {
    const g = start();
    attack(g, ME, FOE);
    decline(g);
    expect(faceUp(g)).toEqual([]);
    expect(don(g)).toBe(5);
  });

  it("does nothing when a Character attacks", () => {
    const g = start();
    attack(g, "c", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP10-099 Eustass Kid", () => {
  const start = (lifeCards = lifeOf("p1", 3)) =>
    lead("OP10-099")
      .withLife("p1", lifeCards)
      .withBoard(
        "p1",
        chars("c3:OP14-008!", "c8:OP16-030!", "c2:ST16-005!", "c9:OP14-009!", "x:EB02-029!"),
      )
      .build();
  const stand = (g: Game, id: string) => {
    g.pass();
    accept(g);
    choose(g, id);
  };

  it("offers only its own type with cost 3 to 8", () => {
    const g = lead("OP10-099")
      .withBoard("p1", chars("c3:OP14-008!", "c8:OP10-112!", "c2:ST16-005!", "c9:OP14-009!", "x:EB02-029!"))
      .build();
    g.pass();
    for (let i = 0; i < 4 && !targets(g).includes("c3"); i += 1) {
      if (offers(g).includes("apply")) take(g, "apply");
      else decline(g);
    }
    expect(targets(g).filter((t) => t !== "p1-l-1")).toEqual(["c3", "c8"]);
  });

  it("sets it active and lets it block in the opponent's next turn only", () => {
    const g = lead("OP10-099").withLife("p1", lifeOf("p1", 3)).withBoard("p1", chars("a:OP14-008!")).build();
    stand(g, "a");
    expect(faceUp(g)).toEqual(["p1-l-1"]);
    expect(isRested(g, "p1", "a")).toBe(false);
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(canBlock(g, "a")).toBe(true);
    untilTurn(g, 14);
    attack(g, FOE, ME);
    expect(canBlock(g, "a")).toBe(false);
  });

  it("can give it to a Character that is already active", () => {
    const g = lead("OP10-099").withBoard("p1", chars("a:OP14-008")).build();
    stand(g, "a");
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(canBlock(g, "a")).toBe(true);
  });

  it("cannot be paid with the top Life card face-up, or without Life", () => {
    const up = lifeOf("p1", 3).map((c, i) => (i === 0 ? { ...c, faceUp: true } : c));
    for (const lifeCards of [up, []]) {
      const g = lead("OP10-099").withLife("p1", lifeCards).withBoard("p1", chars("a:OP14-008!")).build();
      g.pass();
      expect(targets(g)).toEqual([]);
      expect(isRested(g, "p1", "a")).toBe(true);
    }
  });

  it("may be refused, and is not asked at the end of the opponent's turn", () => {
    const g = start();
    g.pass();
    for (let i = 0; i < 3 && offers(g).length > 0; i += 1) decline(g);
    expect(faceUp(g)).toEqual([]);
    expect(isRested(g, "p1", "c3")).toBe(true);
    const foe = lead("OP10-099", "p2").withBoard("p1", chars("a:OP14-008!")).build();
    foe.pass();
    expect(offers(foe)).toEqual([]);
    expect(faceUp(foe)).toEqual([]);
  });
});

describe("EB02-010 Monkey.D.Luffy", () => {
  const start = (split: Parameters<typeof dons>[2], ...own: string[]) =>
    dons(lead("EB02-010").withBoard("p1", chars(...own)), "p1", split).build();
  const use = (g: Game, pool = "rested") => {
    activate(g, ME);
    pay(g, 2, pool);
    mostDon(g);
  };

  it("returns two DON!!, stands two up and gains 1000", () => {
    const g = start({ active: 1, rested: 6 }, "s:ST14-005");
    use(g);
    expect([don(g), active(g, "p1"), rested(g, "p1")]).toEqual([5, 3, 2]);
    expect(mine(g)).toBe(6000);
  });

  it("keeps the 1000 through the opponent's next turn, not longer", () => {
    const g = start({ active: 1, rested: 6 }, "s:ST14-005");
    use(g);
    untilTurn(g, 12);
    expect(mine(g)).toBe(6000);
    untilTurn(g, 13);
    expect(mine(g)).toBe(5000);
  });

  it("only returns the DON!! without Characters, or with one of another type", () => {
    for (const own of [[], ["s:ST14-005", "x:EB02-029"]]) {
      const g = start({ active: 1, rested: 6 }, ...own);
      use(g);
      expect([don(g), active(g, "p1")]).toEqual([5, 1]);
      expect(mine(g)).toBe(5000);
    }
  });

  it("needs two DON!! on the field, given ones included", () => {
    expect(canActivate(start({ active: 1 }, "s:ST14-005"), ME)).toBe(false);
    const g = start({ on: { s: 2 } }, "s:ST14-005");
    use(g);
    expect(don(g)).toBe(0);
    expect(mine(g)).toBe(6000);
  });

  it("works once in a turn", () => {
    const g = start({ active: 1, rested: 8 }, "s:ST14-005");
    use(g);
    expect(canActivate(g, ME)).toBe(false);
  });
});

describe("OP10-003 Sugar", () => {
  const ending = (split: Parameters<typeof dons>[2], ...own: string[]) => {
    const g = dons(lead("OP10-003").withBoard("p1", chars(...own)), "p1", split).build();
    g.pass();
    mostDon(g);
    return g;
  };
  it("stands one DON!! up at the end with a 6000 power Donquixote Character", () => {
    expect(active(ending({ rested: 5 }, "d:OP10-073"), "p1")).toBe(1);
  });
  it("counts power gained this turn", () => {
    expect(active(ending({ rested: 5, on: { d: 1 } }, "d:OP05-035"), "p1")).toBe(1);
  });
  it("does not with 5000 power, another type, or nobody", () => {
    for (const own of [["d:OP05-035"], ["x:ST14-013"], []])
      expect(active(ending({ rested: 5 }, ...own), "p1")).toBe(0);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = lead("OP10-003", "p2").withBoard("p1", chars("d:OP10-073")).build();
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(g.state.turn).toBe(13);
  });

  const defending = (...h: string[]) =>
    dons(lead("OP10-003", "p2").withHand("p1", cards(...h)).withBoard("p2", chars("x:FIX-001")), "p1", {
      active: 3,
    }).build();
  const counter = (g: Game, id: string) => {
    toCounter(g);
    counterEvent(g, id);
    if (offers(g).includes("skip") || offers(g).includes("done")) decline(g);
    if (offers(g).includes("apply")) take(g, "apply");
    mostDon(g);
  };

  it("adds one active DON!! for an Event in the opponent's turn, even one refused halfway", () => {
    const g = defending("e:OP04-016", "h:FIX-001");
    attack(g, FOE, ME);
    counter(g, "e");
    finish(g);
    expect(active(g, "p1")).toBe(4);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  it("does it once in a turn", () => {
    const g = defending("e:OP04-016", "f:OP04-016", "h:FIX-001");
    attack(g, FOE, ME);
    counter(g, "e");
    counter(g, "f");
    finish(g);
    expect(active(g, "p1")).toBe(4);
  });
  it("does not for a [Trigger], nor for an Event in its own turn", () => {
    const g = dons(lead("OP10-003", "p2").withLife("p1", lifeOf("p1", 3, "t:OP04-016")), "p1", { active: 3 }).build();
    hitAndTrigger(g);
    finish(g);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(don(g)).toBe(3);
    const own = dons(lead("OP10-003").withHand("p1", cards("e:ST21-016")), "p1", { active: 3 }).build();
    play(own, "e");
    finish(own);
    expect(don(own)).toBe(3);
  });
});

describe("OP14-060 Donquixote Doflamingo", () => {
  const start = (split: Parameters<typeof dons>[2] = { active: 3 }) =>
    dons(
      lead("OP14-060", "p2")
        .withBoard("p1", chars("d:OP05-035", "e:OP14-066!", "x:FIX-001!"))
        .withBoard("p2", chars("foe:FIX-001", "rush:OP16-032")),
      "p1",
      split,
    ).build();

  it("moves the attack to a Character of its type, for one DON!!", () => {
    const g = start();
    attack(g, FOE, ME);
    pay(g, 1);
    expect(targets(g)).toEqual(expect.arrayContaining(["d", "e"]));
    expect(targets(g).filter((t) => !["d", "e", ME].includes(t))).toEqual([]);
    take(g, "e");
    expect(g.state.activeAttack!.targetInstanceId).toBe("e");
    expect(don(g)).toBe(2);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(board(g, "p1")).toContain("e");
  });
  it("can choose an active Character, which is then fought and K.O.'d", () => {
    const g = start();
    attack(g, FOE, ME);
    pay(g, 1);
    take(g, "d");
    settle(g);
    expect(trash(g, "p1")).toEqual(["d"]);
  });
  it("can move an attack from a Character to the Leader, even one that cannot be blocked", () => {
    const g = start();
    attack(g, "rush", "x");
    pay(g, 1);
    take(g, ME);
    settle(g);
    expect(board(g, "p1")).toContain("x");
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("works once in a turn, and may be refused", () => {
    const g = start();
    attack(g, "foe", ME);
    decline(g);
    expect(don(g)).toBe(3);
    settle(g);
    attack(g, FOE, ME);
    pay(g, 1);
    take(g, "e");
    settle(g);
    attack(g, "rush", ME);
    expect(offers(g)).toEqual([]);
  });
  it("needs a DON!!, and nothing happens on its own attack", () => {
    const g = start({});
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
    const own = lead("OP14-060").build();
    attack(own, ME, FOE);
    expect(offers(own)).toEqual([]);
  });
});

describe("OP15-001 Krieg", () => {
  const facing = (leader: number, turn: PlayerId, ...own: string[]) =>
    dons(lead("OP15-001", turn).withBoard("p1", chars(...own)).withBoard("p2", chars("a:FIX-001", "b:FIX-002")), "p1", {
      active: 1,
      leader,
    }).build();
  const drop = (g: Game) => 2000 - pw(g, "a", "p2");

  it("weakens every enemy Character, not the Leader, in the opponent's turn", () => {
    const g = facing(1, "p2", "e:EB02-029", "f:OP13-010");
    expect([drop(g), pw(g, "b", "p2")]).toEqual([2000, 2000]);
    expect(pw(g, FOE, "p2")).toBe(5000);
    expect(pw(g, "e")).toBe(5000);
  });
  it("needs the DON!!, the opponent's turn, and only its type on the field", () => {
    expect(drop(facing(0, "p2", "e:EB02-029"))).toBe(0);
    expect(drop(facing(1, "p1", "e:EB02-029"))).toBe(0);
    expect(drop(facing(1, "p2", "e:EB02-029", "x:FIX-001"))).toBe(0);
    expect(drop(facing(1, "p2"))).toBe(0);
  });

  const main = (n: number, m = 0) =>
    dons(lead("OP15-001").withBoard("p2", chars("a:FIX-001", "b:FIX-002", "c:EB02-029")), "p2", { on: { a: n, b: m } }).build();
  it("rests a Character with two or more DON!! given", () => {
    const g = main(2, 3);
    activate(g, ME);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
    expect(isRested(g, "p2", "b")).toBe(false);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("cannot rest one with a single DON!!, and may choose nobody", () => {
    const g = main(1);
    if (canActivate(g, ME)) activate(g, ME);
    expect(targets(g)).toEqual([]);
    const h = main(2);
    activate(h, ME);
    decline(h);
    expect(isRested(h, "p2", "a")).toBe(false);
  });
});

describe("OP15-098 Monkey.D.Luffy", () => {
  const start = (event: string, own: string[], lifeCount = 3) =>
    lead("OP15-098", "p2")
      .withLife("p1", lifeOf("p1", lifeCount))
      .withBoard("p1", chars(...own))
      .withHand("p2", cards(`e:${event}`))
      .build();
  const aim = (g: Game, ...ids: string[]) => {
    play(g, "e");
    for (const id of ids) if (offers(g).includes(id)) take(g, id);
    if (offers(g).includes("done")) take(g, "done");
  };

  it.each(["EB01-059", "OP09-058", "OP10-060"])("saves a 6000 base power Character from %s for the top Life card", (event) => {
    const g = start(event, ["s:OP12-103"]);
    aim(g, "s");
    expect(replacement(g)).toBeDefined();
    take(g, replacement(g)!);
    expect(board(g, "p1")).toEqual(["s"]);
    expect(hand(g, "p1")).toEqual(["p1-l-1"]);
    expect(life(g, "p1")).toEqual(["p1-l-2", "p1-l-3"]);
  });
  it("may be refused", () => {
    const g = start("EB01-059", ["s:OP12-103"]);
    aim(g, "s");
    take(g, offers(g).find((o) => !o.startsWith("replace"))!);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("does not save 5000 base power, another type, or anybody without Life", () => {
    for (const [own, n] of [["s:OP05-110", 3], ["s:ST14-013", 3], ["s:OP12-103", 0]] as const) {
      const g = start("EB01-059", [own], n);
      aim(g, "s");
      expect(replacement(g)).toBeUndefined();
      expect(trash(g, "p1")).toEqual(["s"]);
    }
  });
  it("saves from a K.O. in battle too", () => {
    const g = lead("OP15-098", "p2").withLife("p1", lifeOf("p1", 3)).withBoard("p1", chars("s:OP12-103!")).withBoard("p2", chars("big:P-041")).build();
    strike(g, "big", "s");
    take(g, replacement(g)!);
    expect(board(g, "p1")).toEqual(["s"]);
    expect(hand(g, "p1")).toEqual(["p1-l-1"]);
  });
  it("saves two removed together for a single Life card", () => {
    const g = start("OP06-058", ["s:OP12-103", "t:OP12-114"]);
    aim(g, "s", "t");
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1)
      take(g, replacement(g) ?? offers(g)[0]!);
    expect(board(g, "p1").sort()).toEqual(["s", "t"]);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("does not work against its owner's effect", () => {
    const g = lead("OP15-098").withBoard("p1", chars("s:OP12-103")).withHand("p1", cards("e:OP06-058")).build();
    aim(g, "s");
    expect(replacement(g)).toBeUndefined();
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP11-062 Charlotte Katakuri", () => {
  const start = (turn: PlayerId = "p1", split: Parameters<typeof dons>[2] = { active: 2 }) =>
    dons(lead("OP11-062", turn).withBoard(turn, chars("c:FIX-001")), "p1", split).build();

  it("attacking, pays one DON!! for 1000 power until the battle ends", () => {
    const g = start();
    attack(g, ME, FOE);
    pay(g, 1);
    finish(g);
    expect(don(g)).toBe(1);
    expect(attackPower(g)).toBe(6000);
    expect(deck(g, "p2")[0]).toBe("p2-deck-1");
    settle(g);
    expect(mine(g)).toBe(5000);
  });
  it("does the same when attacked, once in a turn", () => {
    const g = start("p2");
    attack(g, "c", ME);
    pay(g, 1);
    finish(g);
    expect(defense(g)).toBe(6000);
    settle(g);
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(5000);
  });
  it("shows the top card of the opponent's deck to its player only", () => {
    const g = start();
    attack(g, ME, FOE);
    pay(g, 1);
    expect(g.events).toContainEqual(expect.objectContaining({ type: "card-revealed", playerId: "p1", visibleTo: "p1" }));
  });
  it("strengthens the Leader, not the Character that is attacked or blocks", () => {
    const g = dons(
      lead("OP11-062", "p2").withBoard("p1", chars("r:FIX-001!", "b:OP05-113")),
      "p1",
      { active: 2 },
    ).build();
    attack(g, FOE, "r");
    pay(g, 1);
    finish(g);
    expect(defense(g)).toBe(2000);
    const h = dons(lead("OP11-062", "p2").withBoard("p1", chars("b:OP05-113")), "p1", { active: 2 }).build();
    attack(h, FOE, ME);
    pay(h, 1);
    finish(h);
    block(h, "b");
    expect(defense(h)).toBe(2000);
  });
  it("can be used in the opponent's turn after being used in its own", () => {
    const g = start();
    attack(g, ME, FOE);
    pay(g, 1);
    finish(g);
    settle(g);
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(offers(g)).toContain("apply");
  });
  it("may be refused, and needs a DON!!", () => {
    const g = start();
    attack(g, ME, FOE);
    decline(g);
    expect([don(g), attackPower(g)]).toEqual([2, 5000]);
    const none = start("p1", {});
    attack(none, ME, FOE);
    expect(offers(none)).toEqual([]);
  });
  it("does nothing when its Character attacks", () => {
    const g = start();
    attack(g, "c", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP13-079 Imu", () => {
  const list = (cards: Record<string, number>) => ({ id: "G02", leader: "OP13-079", cards });
  const STAGES = { "OP13-099": 4, "OP05-097": 4 };
  const begin = (p1: Record<string, number>, p2?: Record<string, number>) => {
    const other = resolveDeck("(Red) Monkey.D.Luffy - Starter Deck 31");
    return new Game(
      createGame({
        gameId: "G02",
        seed: "G02",
        p1: resolveDeck("G02", list(p1)),
        p2: p2 ? resolveDeck("G02", list(p2)) : other,
        startingPlayer: "p1",
      }),
    );
  };
  const stage = (g: Game, p: PlayerId = "p1") => g.state.players[p].stage?.cardNumber;
  const reach = (g: Game) => {
    for (let i = 0; i < 6 && (offers(g).length > 0 || g.state.phase === "mulligan"); i += 1)
      g.submit(g.legalActions()[0]!);
  };

  it("starts with a Mary Geoise Stage from the deck, on top of a full hand", () => {
    const g = begin({ "OP13-085": 46, "OP13-099": 4 }, { "OP13-085": 46, "OP05-097": 4 });
    reach(g);
    expect([stage(g), stage(g, "p2")]).toEqual(["OP13-099", "OP05-097"]);
    expect(hand(g, "p1")).toHaveLength(5);
    expect(life(g, "p1")).toHaveLength(4);
    expect(deck(g, "p1")).toHaveLength(40);
  });
  it("lets its player choose between two such Stages", () => {
    const g = begin({ "OP13-085": 42, ...STAGES });
    const numbers = g.legalActions().map((a) => (a as { optionCardNumber?: string }).optionCardNumber);
    expect(stage(g)).toBeUndefined();
    expect(numbers).toEqual(expect.arrayContaining(["OP13-099", "OP05-097"]));
  });
  it("lets its player play none", () => {
    const g = begin({ "OP13-085": 46, "OP13-099": 4 });
    expect(stage(g)).toBeUndefined();
    expect(canDecline(g)).toBe(true);
  });
  it("starts without a Stage when the deck has none of that type", () => {
    const g = begin({ "OP13-085": 46, "OP12-097": 4 });
    reach(g);
    expect(stage(g)).toBeUndefined();
  });
  it("bars Events of cost 2 or more, and nothing else, from the deck", () => {
    const errors = (extra: string) => validateDeck({ leader: "OP13-079", cards: { "OP13-085": 4, [extra]: 4 } }).errors.filter((e) => e.startsWith(extra));
    expect(errors("OP09-097")).not.toEqual([]);
    for (const fine of ["OP13-096", "OP13-099", "OP13-082"]) expect(errors(fine)).toEqual([]);
  });

  const start = (h: string[], own: string[]) => lead("OP13-079").withHand("p1", cards(...h)).withBoard("p1", chars(...own)).build();
  it("trashes its type of Character, or any card in hand, to draw one", () => {
    const g = start(["h:FIX-001"], ["c:OP13-085", "x:FIX-001"]);
    activate(g, ME);
    accept(g);
    expect(targets(g)).toEqual(["c", "h"]);
    take(g, "c");
    expect(trash(g, "p1")).toEqual(["c"]);
    expect(hand(g, "p1")).toEqual(["h", "p1-deck-1"]);
    expect(canActivate(g, ME)).toBe(false);
    const other = start(["h:FIX-001"], []);
    activate(other, ME);
    accept(other);
    choose(other, "h");
    expect(trash(other, "p1")).toEqual(["h"]);
    expect(hand(other, "p1")).toEqual(["p1-deck-1"]);
  });
  it("cannot be paid with another type's Character and an empty hand", () => {
    expect(canActivate(start([], ["x:FIX-001"]), ME)).toBe(false);
  });
});

describe("OP12-040 Kuzan", () => {
  const start = (h: string[], turn: PlayerId = "p1") => lead("OP12-040", turn).withHand("p1", cards(...h));

  it("draws two for two cards trashed by a Navy card", () => {
    const g = start(["z:OP12-046", "a:FIX-001", "b:FIX-001"]).build();
    play(g, "z");
    choose(g, "a", "b");
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
  });
  it("draws for a card trashed as a cost, each time", () => {
    const g = start(["k:ST33-001", "l:ST33-001", "a:FIX-001", "b:FIX-001"]).build();
    play(g, "k");
    accept(g);
    choose(g, "a");
    expect(hand(g, "p1").sort()).toEqual(["b", "l", "p1-deck-1", "p1-deck-2"]);
    play(g, "l");
    accept(g);
    choose(g, "b");
    expect(hand(g, "p1").sort()).toEqual(["p1-deck-1", "p1-deck-2", "p1-deck-3", "p1-deck-4"]);
  });
  it("draws for a Navy Event that trashes, not for the Event itself", () => {
    const g = start(["e:OP12-057", "a:FIX-001"], "p2").build();
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    if (offers(g).includes(ME)) take(g, ME);
    choose(g, "a");
    expect(trash(g, "p1").sort()).toEqual(["a", "e"]);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
  it("draws when a Navy Character trashes a card to stay on the field", () => {
    const g = start(["a:FIX-001"], "p2").withBoard("p1", chars("b:OP12-053")).withHand("p2", cards("e:EB01-059")).build();
    play(g, "e");
    choose(g, "b");
    take(g, replacement(g)!);
    choose(g, "a");
    expect(board(g, "p1")).toEqual(["b"]);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
  it("does not draw for another type's effect, nor for the opponent's Navy card", () => {
    const g = start(["e:OP04-016", "a:FIX-001"], "p2").build();
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    choose(g, "a", ME);
    expect(hand(g, "p1")).toEqual([]);
    const foe = start(["1:FIX-001", "2:FIX-001", "3:FIX-001", "4:FIX-001", "5:FIX-001", "6:FIX-001"], "p2")
      .withBoard("p2", chars("s:ST33-002"))
      .withHand("p2", cards("p:FIX-001"))
      .build();
    attack(foe, "s", ME);
    accept(foe);
    choose(foe, "p");
    choose(foe, "1");
    expect(trash(foe, "p1")).toEqual(["1"]);
    expect(hand(foe, "p1")).toHaveLength(5);
  });
  it("draws only after the effect that trashed is over", () => {
    const g = start(["g:OP12-056", "a:FIX-001", "n:OP12-052"]).withDeckTop("p1", cards("top:OP12-045")).build();
    play(g, "g");
    accept(g);
    take(g, "a");
    expect(targets(g)).toEqual(["n"]);
    take(g, "n");
    expect(hand(g, "p1")).toEqual(["top"]);
    expect(board(g, "p1").sort()).toEqual(["g", "n"]);
  });
});

describe("OP16-041 Buggy", () => {
  const PRISONER = "p:OP16-042";
  const setup = (turn: PlayerId, leader: number, own: string[], h: string[] = [PRISONER, "z:OP17-051"]) =>
    dons(lead("OP16-041", turn).withHand("p1", cards(...h)).withBoard("p1", chars(...own)), "p1", { active: 9, leader });

  it("plays a Prisoner when its type is K.O.'d in battle", () => {
    const g = setup("p2", 1, ["i:OP16-023!"]).build();
    strike(g, FOE, "i");
    accept(g);
    expect(targets(g)).toEqual(["p"]);
    take(g, "p");
    expect(board(g, "p1")).toEqual(["p"]);
    expect(active(g, "p1")).toBe(9);
  });
  it("does it when returned to hand by the opponent, or by its own effect", () => {
    const foe = setup("p2", 1, ["i:OP16-023"]).withHand("p2", cards("e:OP09-058")).build();
    play(foe, "e");
    choose(foe, "i");
    accept(foe);
    choose(foe, "p");
    expect(board(foe, "p1")).toEqual(["p"]);
    const own = setup("p1", 1, ["i:OP16-023"], [PRISONER, "e:OP06-058"]).build();
    play(own, "e");
    choose(own, "i");
    if (offers(own).includes("done")) decline(own);
    accept(own);
    choose(own, "p");
    expect(board(own, "p1")).toEqual(["p"]);
  });
  it("needs the DON!!, and a Character of its type", () => {
    for (const [leader, own] of [[0, "i:OP16-023!"], [1, "i:FIX-001!"]] as const) {
      const g = setup("p2", leader, [own]).build();
      strike(g, FOE, "i");
      expect(offers(g)).toEqual([]);
      expect(board(g, "p1")).toEqual([]);
    }
  });
  it("does not when one of five is trashed to make room", () => {
    const g = setup("p1", 1, ["1:OP16-023", "2:OP16-023", "3:OP16-023", "4:OP16-023", "5:OP16-023"], [PRISONER, "n:FIX-001"]).build();
    play(g, "n");
    choose(g, "1");
    expect(trash(g, "p1")).toEqual(["1"]);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["p"]);
  });
  it("may be refused, then used later in the turn, once", () => {
    const g = setup("p2", 1, ["i:OP16-023!", "j:OP16-023!", "k:OP16-023!"], [PRISONER, "q:OP16-042"])
      .withBoard("p2", chars("a:EB02-029", "b:EB02-029"))
      .build();
    strike(g, "a", "i");
    decline(g);
    expect(board(g, "p1")).toEqual(["j", "k"]);
    strike(g, "b", "j");
    accept(g);
    choose(g, "p");
    expect(board(g, "p1").sort()).toEqual(["k", "p"]);
    strike(g, FOE, "k");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["q"]);
  });
});

describe("OP09-001 Shanks", () => {
  const start = () => lead("OP09-001", "p2").withBoard("p1", chars("r:FIX-001!")).withBoard("p2", chars("x:EB02-029", "y:FIX-001")).build();
  const use = (g: Game, id: string) => {
    accept(g);
    expect(targets(g)).toEqual([FOE, "x", "y"]);
    take(g, id);
  };

  it("takes 1000 from the attacker for the whole turn", () => {
    const g = start();
    attack(g, FOE, ME);
    use(g, FOE);
    expect(pw(g, FOE, "p2")).toBe(4000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, FOE, "p2")).toBe(4000);
    untilTurn(g, 13);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("can weaken a card that is not attacking, when a Character is attacked", () => {
    const g = start();
    attack(g, "x", "r");
    use(g, "y");
    expect(pw(g, "y", "p2")).toBe(1000);
    expect(pw(g, "x", "p2")).toBe(5000);
  });
  it("may wait for a later attack, and works once in a turn", () => {
    const g = start();
    attack(g, "x", ME);
    decline(g);
    settle(g);
    attack(g, "y", ME);
    use(g, "y");
    settle(g);
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
  });
  it("does nothing when its own side attacks", () => {
    const g = lead("OP09-001").build();
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP11-040 Monkey.D.Luffy", () => {
  const TOP = ["a:ST14-005", "b:FIX-001", "c:ST14-010", "d:FIX-001", "e:FIX-002", "f:ST14-013"];
  const wake = (split: Parameters<typeof dons>[2], ...own: string[]) => {
    const g = dons(lead("OP11-040", "p2").withDeckTop("p1", cards(...TOP)).withBoard("p1", chars(...own)), "p1", split).build();
    g.pass();
    return g;
  };
  const place = (g: Game, order: string) => {
    const asked = g.legalActions().find((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:"))! as { optionId: string; actionId: string };
    const optionId = `order:${order}`;
    g.submit({ ...asked, optionId, actionId: asked.actionId.replace(/order:.*$/, optionId) } as never);
  };

  it("with 8 DON!!, takes one of its type from five before the draw, the rest below", () => {
    const g = wake({ active: 6, rested: 1, leader: 1 });
    accept(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "c");
    place(g, "3,2,1,0|0");
    expect(hand(g, "p1")).toEqual(["c", "f"]);
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "d", "b", "a"]);
  });
  it("can put the rest back on top in any order, and draws the first of them", () => {
    const g = wake({ active: 8 });
    accept(g);
    take(g, "a");
    place(g, "2,1,0,3|4"); // laid one by one on top, so the last one named is drawn
    expect(hand(g, "p1")).toEqual(["a", "e"]);
    expect(deck(g, "p1").slice(0, 4)).toEqual(["b", "c", "d", "f"]);
  });
  it("may take none", () => {
    const g = wake({ active: 8 });
    accept(g);
    decline(g);
    place(g, "0,1,2,3,4|0");
    expect(hand(g, "p1")).toEqual(["f"]);
  });
  it("may be refused entirely", () => {
    const g = wake({ active: 8 });
    decline(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(deck(g, "p1")[0]).toBe("b");
  });
  it("does nothing with 7 DON!!, and in the opponent's turn", () => {
    const g = wake({ active: 7 });
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    const foe = lead("OP11-040").build();
    foe.pass();
    expect(offers(foe)).toEqual([]);
  });
});

describe("OP13-003 Gol.D.Roger", () => {
  const next = (split: Parameters<typeof dons>[2]) => {
    const g = dons(lead("OP13-003", "p2"), "p1", split).build();
    g.pass();
    return g;
  };
  const shape = (g: Game) => [active(g, "p1"), given(g, ME)];

  it("gets one of the two DON!! placed", () => {
    expect(shape(next({ active: 4 }))).toEqual([5, 1]);
    expect(shape(next({ leader: 2 }))).toEqual([3, 1]);
  });
  it("gets the last one when a single DON!! is placed, and none when none is", () => {
    expect(shape(next({ active: 9 }))).toEqual([9, 1]);
    expect(shape(next({ active: 10 }))).toEqual([10, 0]);
  });
  it("gets none when the field had no DON!!", () => {
    expect(shape(next({}))).toEqual([2, 0]);
  });
  it("does not touch the opponent's DON!!", () => {
    const g = dons(lead("OP13-003"), "p2", { active: 4 }).build();
    g.pass();
    expect(given(g, FOE, "p2")).toBe(0);
    expect(given(g, ME)).toBe(0);
  });
  it("loses 2000 power with 9 DON!! or less, in both turns", () => {
    const at = (split: Parameters<typeof dons>[2], turn: PlayerId) => mine(dons(lead("OP13-003", turn), "p1", split).build());
    for (const turn of ["p1", "p2"] as const) {
      expect(at({ active: 9 }, turn)).toBe(5000);
      expect(at({ active: 6, rested: 4 }, turn)).toBe(7000);
    }
    expect(at({ active: 9, leader: 1 }, "p1")).toBe(8000);
    expect(at({ active: 8, leader: 1 }, "p1")).toBe(6000);
  });
});

describe("OP05-002 Belo Betty", () => {
  const OWN = ["r:OP05-012", "t:OP07-102", "x:FIX-001", "s:OP12-083", "u:OP13-088"];
  const start = (h: string[], own = OWN) => lead("OP05-002").withHand("p1", cards(...h)).withBoard("p1", chars(...own));

  it("trashes a Revolutionary card, Events included, and no other", () => {
    const g = start(["a:OP05-012", "b:FIX-001", "e:OP07-017"]).build();
    activate(g, ME);
    accept(g);
    expect(targets(g)).toEqual(["a", "e"]);
    take(g, "e");
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("gives 3000 to at most three of the right Characters until the turn ends", () => {
    const g = start(["a:OP05-012", "b:OP05-012"]).build();
    activate(g, ME);
    accept(g);
    choose(g, "a");
    expect(targets(g)).toEqual(["r", "s", "t", "u"]);
    choose(g, "r", "s", "t");
    expect(offers(g)).toEqual([]);
    expect(["r", "s", "t", "u", "x", ME].map((id) => pw(g, id))).toEqual([8000, 9000, 9000, 6000, 2000, 5000]);
    expect(canActivate(g, ME)).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "r")).toBe(5000);
  });
  it("may choose fewer", () => {
    const g = start(["a:OP05-012"]).build();
    activate(g, ME);
    accept(g);
    choose(g, "a", "t");
    decline(g);
    expect([pw(g, "t"), pw(g, "r")]).toEqual([9000, 5000]);
  });
  it("does not see the [Trigger] of a Character whose effect is negated", () => {
    const g = start(["a:OP05-012"], ["r:OP05-012", "t:OP07-102", "v:OP07-104"]).withNegated("t").build();
    activate(g, ME);
    accept(g);
    choose(g, "a");
    expect(targets(g)).toEqual(["r", "v"]);
  });
  it("needs a Revolutionary card in hand", () => {
    expect(canActivate(start(["b:FIX-001", "w:OP07-102"]).build(), ME)).toBe(false);
  });
});

describe("OP05-060 Monkey.D.Luffy", () => {
  const start = (split: Parameters<typeof dons>[2], n = 3) =>
    dons(lead("OP05-060").withLife("p1", lifeOf("p1", n, ...(n ? ["t:OP07-104"] : []))), "p1", split).build();
  const use = (g: Game) => {
    activate(g, ME);
    accept(g);
    choose(g, "t");
    mostDon(g);
  };
  it("takes the top Life card for an active DON!!, with none or at least three on the field", () => {
    for (const [split, expected] of [[{}, 1], [{ rested: 1, leader: 2 }, 1], [{ active: 5 }, 6]] as const) {
      const g = start(split);
      use(g);
      expect(active(g, "p1")).toBe(expected);
      expect(hand(g, "p1")).toEqual(["t"]);
      expect(life(g, "p1")).toHaveLength(2);
      expect(canActivate(g, ME)).toBe(false);
    }
  });
  it("gives no DON!! with one or two on the field", () => {
    for (const n of [1, 2]) {
      const g = start({ active: n });
      use(g);
      expect(don(g)).toBe(n);
      expect(hand(g, "p1")).toEqual(["t"]);
    }
  });
  it("needs a Life card", () => {
    expect(canActivate(start({ active: 3 }, 0), ME)).toBe(false);
  });
});

describe("OP06-022 Yamato", () => {
  const start = (foeLife: number, split: Parameters<typeof dons>[2] = { active: 2, rested: 3 }) =>
    dons(lead("OP06-022").withLife("p2", lifeOf("p2", foeLife)).withBoard("p1", chars("a:FIX-001", "b:FIX-002")), "p1", split).build();

  it("deals two damage, which does not win against one Life card", () => {
    const g = start(3);
    strike(g, ME, FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
    const last = start(1);
    strike(last, ME, FOE);
    settle(last);
    expect(life(last, "p2")).toHaveLength(0);
    expect(last.state.winner ?? null).toBeNull();
  });
  it("gives two rested DON!! to one Character when the opponent has 3 Life", () => {
    const g = start(3);
    activate(g, ME);
    expect(targets(g).filter((t) => !t.startsWith("don-"))).toEqual(["a", "b"]);
    mostDon(g);
    take(g, "a");
    mostDon(g);
    choose(g, "a");
    expect([given(g, "a"), given(g, "b"), rested(g, "p1"), active(g, "p1")]).toEqual([2, 0, 1, 2]);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("can give a single one", () => {
    const g = start(3);
    activate(g, ME);
    if (offers(g).includes("don-1")) take(g, "don-1");
    take(g, "a");
    if (offers(g).includes("don-1")) take(g, "don-1");
    else if (canDecline(g)) decline(g);
    expect(given(g, "a")).toBe(1);
  });
  it("gives nothing against 4 Life, or without rested DON!!", () => {
    for (const g of [start(4), start(3, { active: 5 })]) {
      if (canActivate(g, ME)) {
        activate(g, ME);
        choose(g, "a");
      }
      expect(given(g, "a")).toBe(0);
    }
  });
});

describe("OP07-097 Vegapunk", () => {
  const start = (split: Parameters<typeof dons>[2] = { active: 2 }) =>
    dons(
      lead("OP07-097")
        .withLife("p1", lifeOf("p1", 2))
        .withHand("p1", cards("five:ST29-010", "ev:OP07-114", "st:OP07-117", "six:ST29-006", "x:FIX-001")),
      "p1",
      split,
    ).build();

  it("cannot attack", () => {
    expect(canAttack(start(), ME)).toBe(false);
  });
  it("rests one DON!! to play an Egghead card of cost 5", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    expect(targets(g)).toEqual(["ev", "five", "st"]);
    take(g, "five");
    take(g, "play");
    expect(board(g, "p1")).toEqual(["five"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 1]);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("can play a Stage", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    take(g, "st");
    take(g, "play");
    expect(g.state.players.p1.stage?.instanceId).toBe("st");
  });
  it("puts it on top of Life face-up instead", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    take(g, "five");
    take(g, "life");
    expect(life(g, "p1")).toEqual(["five", "p1-l-1", "p1-l-2"]);
    expect(faceUp(g)).toEqual(["five"]);
  });
  it("can put an Event into Life, but neither play nor activate it", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    take(g, "ev");
    choose(g, "life");
    expect(life(g, "p1")[0]).toBe("ev");
    const h = start();
    activate(h, ME);
    accept(h);
    take(h, "ev");
    if (offers(h).includes("play")) take(h, "play");
    expect(offers(h).filter((o) => o.includes("deck"))).toEqual([]);
    expect(trash(h, "p1")).toEqual([]);
    expect(board(h, "p1")).toEqual([]);
  });
  it("needs an active DON!!, and may choose nothing", () => {
    expect(canActivate(start({ rested: 3 }), ME)).toBe(false);
    const g = start();
    activate(g, ME);
    accept(g);
    decline(g);
    expect(hand(g, "p1")).toHaveLength(5);
    expect(rested(g, "p1")).toBe(1);
  });
});

describe("OP13-100 Jewelry Bonney", () => {
  const start = (split: Parameters<typeof dons>[2], ...h: string[]) =>
    dons(lead("OP13-100").withHand("p1", cards(...h)).withBoard("p1", chars("o:FIX-001")), "p1", split).build();

  it("gives two rested DON!! to one card, the one just played included", () => {
    const g = start({ active: 1, rested: 3 }, "t:OP07-099");
    play(g, "t");
    accept(g);
    expect(targets(g)).toEqual(expect.arrayContaining(["o", ME, "t"]));
    take(g, "t");
    expect([given(g, "t"), given(g, "o"), given(g, ME), rested(g, "p1")]).toEqual([2, 0, 0, 2]);
  });
  it("can give a single one, and never splits them between two cards", () => {
    const g = start({ active: 1, rested: 3 }, "t:OP07-099");
    play(g, "t");
    accept(g);
    take(g, "give:o:1");
    expect(offers(g)).toEqual([]);
    expect([given(g, "o"), rested(g, "p1")]).toEqual([1, 3]);
  });
  it("does nothing for a Character without [Trigger]", () => {
    const g = start({ active: 2, rested: 3 }, "x:FIX-001");
    play(g, "x");
    expect(offers(g)).toEqual([]);
  });
  it("may wait for another Character, and works once in a turn", () => {
    const g = start({ active: 3, rested: 3 }, "t:OP07-099", "u:OP07-099", "v:OP07-099");
    play(g, "t");
    decline(g);
    play(g, "u");
    accept(g);
    take(g, ME);
    choose(g, ME);
    finish(g);
    expect(given(g, ME)).toBe(2);
    play(g, "v");
    expect(offers(g)).toEqual([]);
  });
  it("does nothing in the opponent's turn", () => {
    const g = dons(lead("OP13-100", "p2").withLife("p1", lifeOf("p1", 2, "t:OP14-106")), "p1", { rested: 3 }).build();
    hitAndTrigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect(offers(g)).toEqual([]);
    expect(rested(g, "p1")).toBe(3);
  });
});

describe("OP14-040 Jinbe", () => {
  const start = (split: Parameters<typeof dons>[2], ...h: string[]) =>
    dons(lead("OP14-040").withHand("p1", cards(...h)).withBoard("p1", chars("f:OP07-027", "m:OP11-113", "x:FIX-001")), "p1", split).build();

  it("trashes a card to give two rested DON!! to a Fish-Man or Merfolk, itself included", () => {
    const g = start({ active: 2, rested: 3 }, "h:FIX-001", "k:FIX-002");
    activate(g, ME);
    accept(g);
    take(g, "h");
    expect(targets(g).filter((t) => !t.startsWith("give:"))).toEqual(["f", "m", ME]);
    take(g, "m");
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1")]).toEqual([2, 1, 2]);
    expect(trash(g, "p1")).toEqual(["h"]);
  });
  it("can be used again in the same turn", () => {
    const g = start({ rested: 4 }, "h:FIX-001", "k:FIX-002");
    for (const [card, target] of [["h", "f"], ["k", ME]] as const) {
      activate(g, ME);
      accept(g);
      choose(g, card, target);
    }
    expect([given(g, "f"), given(g, ME), rested(g, "p1")]).toEqual([2, 2, 0]);
  });
  it("can give a single one, or none", () => {
    const g = start({ rested: 3 }, "h:FIX-001", "k:FIX-002");
    activate(g, ME);
    accept(g);
    take(g, "h");
    take(g, "give:f:1");
    expect([given(g, "f"), rested(g, "p1")]).toEqual([1, 2]);
    activate(g, ME);
    accept(g);
    choose(g, "k");
    decline(g);
    expect(rested(g, "p1")).toBe(2);
  });
  it("needs a card in hand", () => {
    expect(canActivate(start({ rested: 3 }), ME)).toBe(false);
  });
});

describe("OP15-002 Lucy", () => {
  const H = ["e:OP06-018", "s:OP05-097", "c:FIX-001"];
  const start = (turn: PlayerId = "p1", h = H) =>
    lead("OP15-002", turn).withHand("p1", cards(...h)).withBoard(turn, chars("o:FIX-001")).withBoard(turn === "p1" ? "p2" : "p1", chars("t:EB02-029")).build();

  it("gains 1000 for each Event or Stage trashed when attacking, Characters not accepted", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    expect(targets(g)).toEqual(["e", "s"]);
    choose(g, "e", "s");
    finish(g);
    expect(trash(g, "p1").sort()).toEqual(["e", "s"]);
    expect(attackPower(g)).toBe(7000);
    settle(g);
    expect(mine(g)).toBe(5000);
  });
  it("can trash just one, or none", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    take(g, "s");
    decline(g);
    expect(attackPower(g)).toBe(6000);
    const none = start();
    attack(none, ME, FOE);
    decline(none);
    finish(none);
    expect(attackPower(none)).toBe(5000);
    expect(hand(none, "p1")).toHaveLength(3);
  });
  it("does it at every attack of the opponent", () => {
    const g = start("p2");
    for (const [attacker, card] of [["o", "e"], [FOE, "s"]] as const) {
      attack(g, attacker, ME);
      accept(g);
      choose(g, card);
      finish(g);
      expect(defense(g)).toBe(6000);
      settle(g);
    }
    expect(hand(g, "p1")).toEqual(["c"]);
  });
  it("does nothing when its Character attacks", () => {
    const g = start();
    attack(g, "o", FOE);
    expect(offers(g)).toEqual([]);
  });

  const drawAfter = (event?: string) => {
    const g = start("p1", event ? [`v:${event}`] : []);
    if (event) {
      play(g, "v");
      finish(g);
    }
    if (canActivate(g, ME)) activate(g, ME);
    return g;
  };
  it("draws one after an Event of base cost 3 this turn, once", () => {
    const g = drawAfter("OP06-019");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("draws nothing after a cheaper Event, or none", () => {
    expect(hand(drawAfter("OP06-018"), "p1")).toEqual([]);
    expect(hand(drawAfter(), "p1")).toEqual([]);
  });
  it("does not count an Event of an earlier turn", () => {
    const g = start("p1", ["v:OP06-019"]);
    play(g, "v");
    finish(g);
    untilTurn(g, 13);
    const before = hand(g, "p1").length;
    if (canActivate(g, ME)) activate(g, ME);
    expect(hand(g, "p1")).toHaveLength(before);
  });
});

describe("OP12-041 Sanji", () => {
  const H = ["three:OP06-019", "four:ST21-017", "other:OP07-017", "counter:OP04-016", "char:ST14-005", "two:OP09-077"];
  const start = (split: Parameters<typeof dons>[2] = { active: 1, rested: 4 }, foe = 5) =>
    dons(
      dons(lead("OP12-041").withHand("p1", cards(...H)).withBoard("p2", chars("v:EB02-029", "w:FIX-001")), "p1", split),
      "p2",
      { active: foe },
    ).build();
  const use = (g: Game, id: string) => {
    activate(g, ME);
    pay(g, 1);
    take(g, id);
  };

  it("activates a Straw Hat [Main] Event of base cost 3 at most, without its cost", () => {
    const g = start();
    activate(g, ME);
    pay(g, 1);
    expect(targets(g)).toEqual(["three", "two"]);
    take(g, "three");
    choose(g, "v");
    expect(trash(g, "p2")).toEqual(["v"]);
    expect(trash(g, "p1")).toEqual(["three"]);
    expect([don(g), active(g, "p1")]).toEqual([4, 1]);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("still pays the DON!! written in the Event", () => {
    const g = start();
    use(g, "two");
    pay(g, 2);
    choose(g, "v");
    expect(trash(g, "p2")).toEqual(["v"]);
    expect(don(g)).toBe(2);
  });
  it("may choose no Event, and needs a DON!!", () => {
    const g = start();
    activate(g, ME);
    pay(g, 1);
    decline(g);
    expect(hand(g, "p1")).toHaveLength(6);
    expect(don(g)).toBe(4);
    expect(canActivate(start({}), ME)).toBe(false);
  });
  it("attacking, adds a rested DON!! when it has no more than the opponent", () => {
    for (const [foe, total] of [[6, 6], [5, 6], [4, 5]] as const) {
      const g = start({ active: 5 }, foe);
      attack(g, ME, FOE);
      accept(g);
      mostDon(g);
      expect([active(g, "p1"), don(g)]).toEqual([5, total]);
    }
  });
});

describe("OP11-021 Jinbe", () => {
  const start = (n: number, turn: PlayerId = "p1") =>
    dons(
      lead("OP11-021", turn).withHand("p1", copies(n, "FIX-001", "h")).withBoard("p1", chars("f:OP07-027!", "m:OP11-113!", "x:FIX-001!")),
      "p1",
      { rested: 4 },
    ).build();

  it("with 6 cards in hand, stands up one Fish-Man or Merfolk and one DON!!", () => {
    const g = start(6);
    g.pass();
    expect(targets(g).filter((t) => !t.startsWith("don-"))).toEqual(["f", "m"]);
    take(g, "m");
    mostDon(g);
    expect(["f", "m", "x"].map((id) => isRested(g, "p1", id))).toEqual([true, false, true]);
    expect(active(g, "p1")).toBe(1);
  });
  it("can stand up only the DON!!", () => {
    const g = start(0);
    g.pass();
    decline(g);
    mostDon(g);
    expect(isRested(g, "p1", "f")).toBe(true);
    expect(active(g, "p1")).toBe(1);
  });
  it("can stand up only the Character", () => {
    const g = start(0);
    g.pass();
    take(g, "f");
    if (offers(g).includes("don-0")) take(g, "don-0");
    else decline(g);
    expect(isRested(g, "p1", "f")).toBe(false);
    expect(active(g, "p1")).toBe(0);
  });
  it("does nothing with 7 cards", () => {
    const g = start(7);
    g.pass();
    finish(g);
    expect(isRested(g, "p1", "f")).toBe(true);
    expect(active(g, "p1")).toBe(0);
  });
});

describe("OP12-001 Silvers Rayleigh", () => {
  const start = (...h: string[]) =>
    dons(
      lead("OP12-001").withHand("p1", cards(...h)).withBoard("p1", chars("four:ST21-005", "five:OP05-012", "low:FIX-001")),
      "p1",
      { active: 3, on: { four: 2 } },
    ).build();

  it("bars cards of cost 5 or more from the deck, whatever could lower it", () => {
    const errors = (extra: string) => validateDeck({ leader: "OP12-001", cards: { [extra]: 4 } }).errors.filter((e) => e.startsWith(extra));
    for (const no of ["ST23-001", "OP06-007", "ST10-016"]) expect(errors(no)).not.toEqual([]);
    for (const yes of ["ST21-008", "ST21-017", "OP12-016"]) expect(errors(yes)).toEqual([]);
  });
  it("shows two Events, even alike, for 2000 power on a Character of base power 4000 at most", () => {
    const g = start("a:OP06-018", "b:OP06-018", "c:FIX-001");
    activate(g, ME);
    accept(g);
    expect(targets(g)).not.toContain("c");
    choose(g, "a", "b");
    expect(targets(g)).toEqual(["four", "low"]);
    take(g, "four");
    expect(pw(g, "four")).toBe(8000);
    expect(hand(g, "p1").sort()).toEqual(["a", "b", "c"]);
    expect(canActivate(g, ME)).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "four")).toBe(4000);
  });
  it("needs two Events, and may choose nobody", () => {
    expect(canActivate(start("a:OP06-018", "c:FIX-001"), ME)).toBe(false);
    const g = start("a:OP06-018", "b:OP07-017");
    activate(g, ME);
    accept(g);
    choose(g, "a", "b");
    decline(g);
    expect(pw(g, "low")).toBe(2000);
  });
});

describe("OP15-039 Rebecca", () => {
  const start = (own = ["d:EB05-041", "x:FIX-001"], h = ["three:OP10-054", "two:EB05-041", "five:OP15-049", "o:EB02-029", "ev:OP10-061"]) =>
    lead("OP15-039").withHand("p1", cards(...h)).withBoard("p1", chars(...own));

  it("cannot attack", () => {
    expect(canAttack(start().build(), ME)).toBe(false);
  });
  it("rests and returns a Dressrosa Character to play one of cost 3", () => {
    const g = start().build();
    activate(g, ME);
    accept(g);
    choose(g, "d");
    expect(targets(g)).toEqual(["three"]);
    expect(g.state.players.p1.leaderRested).toBe(true);
    take(g, "three");
    expect(board(g, "p1").sort()).toEqual(["three", "x"]);
    expect(isRested(g, "p1", "three")).toBe(false);
    expect(active(g, "p1")).toBe(10);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("can play again the very card it returned", () => {
    const g = start(["d:OP10-054"], []).build();
    activate(g, ME);
    accept(g);
    choose(g, "d");
    expect(targets(g)).toHaveLength(1);
    take(g, targets(g)[0]!);
    expect(g.state.players.p1.board.map((c) => c.cardNumber)).toEqual(["OP10-054"]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("may play nobody", () => {
    const g = start().build();
    activate(g, ME);
    accept(g);
    choose(g, "d");
    decline(g);
    expect(board(g, "p1")).toEqual(["x"]);
    expect(hand(g, "p1")).toHaveLength(6);
  });
  it("needs an active Leader and a Dressrosa Character", () => {
    expect(canActivate(start().withRestedLeader("p1").build(), ME)).toBe(false);
    expect(canActivate(start(["x:FIX-001"]).build(), ME)).toBe(false);
  });
});

describe("OP16-060 Sengoku", () => {
  const H = ["k:OP16-063", "k2:OP16-063", "s:OP16-065", "b:OP16-073", "a:OP17-059", "vice:OP18-112", "n:OP06-049"];
  const start = (split: Parameters<typeof dons>[2] = { active: 9 }) => dons(lead("OP16-060").withHand("p1", cards(...H)), "p1", split).build();

  it("returns 8 active DON!! to play three Admirals of different names", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    expect(don(g)).toBe(1);
    expect(targets(g)).toEqual(["a", "b", "k", "k2", "s"]);
    take(g, "k");
    expect(targets(g)).toEqual(["a", "b", "s"]);
    choose(g, "s", "b");
    for (let i = 0; i < 10 && offers(g).length > 0; i += 1) {
      const o = offers(g).find((x) => ["done", "skip"].includes(x)) ?? offers(g)[0]!;
      take(g, o);
    }
    expect(board(g, "p1").sort()).toEqual(["b", "k", "s"]);
    expect(hand(g, "p1").sort()).toEqual(["a", "k2", "n", "vice"]);
  });
  it("can play only one", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    take(g, "k");
    decline(g);
    finish(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("needs 8 active DON!!: rested and given ones do not count", () => {
    expect(canActivate(start({ active: 7, rested: 2, leader: 1 }), ME)).toBe(false);
    expect(canActivate(start({ active: 8 }), ME)).toBe(true);
  });
});

describe("ST12-001 Roronoa Zoro & Sanji", () => {
  const OWN = ["two:ST21-005", "one:ST21-013", "seven:EB01-032!", "eight:EB01-041!", "boost:OP10-013!"];
  const start = (leader = 1, own = OWN) => dons(lead("ST12-001").withBoard("p1", chars(...own)), "p1", { active: 4, leader, on: own === OWN ? { boost: 1 } : {} }).build();

  it("returns a Character of cost 2 or more to stand up one of 7000 power at most", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    expect(targets(g)).toEqual(["boost", "eight", "seven", "two"]);
    take(g, "two");
    expect(targets(g)).toContain("seven");
    expect(targets(g)).not.toContain("eight");
    expect(targets(g)).not.toContain("boost");
    take(g, "seven");
    expect(isRested(g, "p1", "seven")).toBe(false);
    expect(hand(g, "p1")).toEqual(["two"]);
  });
  it("needs the DON!!, and a Character of cost 2", () => {
    for (const g of [start(0), start(1, ["one:ST21-013"])]) {
      attack(g, ME, FOE);
      expect(offers(g)).toEqual([]);
    }
  });
  it("may be refused, and does nothing when a Character attacks", () => {
    const g = start();
    attack(g, "two", FOE);
    expect(offers(g)).toEqual([]);
    settle(g);
    attack(g, ME, FOE);
    decline(g);
    expect(board(g, "p1")).toHaveLength(5);
  });
  it("works once in a turn, even when the Leader attacks again", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    choose(g, "two", "seven");
    settle(g);
    (g.state.players.p1 as { leaderRested: boolean }).leaderRested = false;
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP10-001 Smoker", () => {
  const OWN = ["navy:OP12-052", "ph:OP11-015", "x:FIX-001"];
  const at = (turn: PlayerId) => {
    const g = lead("OP10-001", turn).withBoard("p1", chars(...OWN)).withBoard("p2", chars("foe:OP12-052")).build();
    return [pw(g, "navy"), pw(g, "ph"), pw(g, "x"), mine(g), pw(g, "foe", "p2")];
  };
  it("strengthens its Navy and Punk Hazard Characters in the opponent's turn only", () => {
    expect(at("p2")).toEqual([7000, 7000, 2000, 5000, 6000]);
    expect(at("p1")).toEqual([6000, 6000, 2000, 5000, 6000]);
  });

  const stand = (own: string[], split: Parameters<typeof dons>[2]) => {
    const g = dons(lead("OP10-001").withBoard("p1", chars(...own)), "p1", split).build();
    if (canActivate(g, ME)) {
      activate(g, ME);
      mostDon(g);
    }
    return g;
  };
  it("stands up two DON!! with a Character of 7000 power, DON!! power included", () => {
    const g = stand(["c:EB01-032"], { active: 1, rested: 4 });
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 2]);
    expect(canActivate(g, ME)).toBe(false);
    expect(active(stand(["c:OP12-052"], { rested: 4, on: { c: 1 } }), "p1")).toBe(2);
  });
  it("still stands them up after a Character effect that forbids it to Characters", () => {
    const g = dons(lead("OP10-001").withBoard("p1", chars("s:OP10-030")), "p1", { rested: 4 }).build();
    activate(g, "s");
    mostDon(g);
    activate(g, ME);
    mostDon(g);
    expect(active(g, "p1")).toBe(3);
  });
  it("stands up none with 6000 power", () => {
    expect(active(stand(["c:OP12-052"], { active: 1, rested: 4 }), "p1")).toBe(1);
  });
});

describe("ST22-001 Ace & Newgate", () => {
  const start = (...h: string[]) => lead("ST22-001").withHand("p1", cards(...h)).build();
  it("draws one, then puts the card shown on top of the deck", () => {
    const g = start("w:OP09-049", "x:FIX-001");
    activate(g, ME);
    accept(g);
    choose(g, "w");
    expect(hand(g, "p1")).toEqual(["x", "p1-deck-1"]);
    expect(deck(g, "p1").slice(0, 2)).toEqual(["w", "p1-deck-2"]);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("accepts any card whose type includes the name, Events and allies too", () => {
    const g = start("w:OP09-049", "ally:ST22-004", "former:OP08-055", "x:FIX-001");
    activate(g, ME);
    accept(g);
    expect(targets(g)).toEqual(["ally", "former", "w"]);
  });
  it("needs such a card", () => {
    expect(canActivate(start("x:FIX-001"), ME)).toBe(false);
  });
});

describe("OP07-059 Foxy", () => {
  const FOXES = ["a:EB02-034", "b:OP07-068", "c:OP07-074"];
  const start = (own = FOXES, split: Parameters<typeof dons>[2] = { active: 2, rested: 2 }, leaderRested = true) => {
    const s = dons(lead("OP07-059").withBoard("p1", chars(...own)).withBoard("p2", chars("r:EB02-029!", "q:FIX-001!")), "p1", split);
    return (leaderRested ? s.withRestedLeader("p2") : s).build();
  };
  const use = (g: Game, ...picks: string[]) => {
    attack(g, ME, FOE);
    pay(g, 3);
    for (const id of picks) if (offers(g).includes(id)) take(g, id);
    finish(g);
    settle(g);
  };
  const stillRested = (g: Game) => [g.state.players.p2.leaderRested, isRested(g, "p2", "r"), isRested(g, "p2", "q")];

  it("keeps the rested Leader and one Character from standing up, for one Refresh", () => {
    const g = start();
    use(g, FOE, "r");
    expect(don(g)).toBe(1);
    untilTurn(g, 12);
    expect(stillRested(g)).toEqual([true, true, false]);
    untilTurn(g, 14);
    expect(stillRested(g)).toEqual([false, false, false]);
  });
  it("can choose a Character when the Leader is active", () => {
    const g = start(FOXES, { active: 3 }, false);
    use(g, "r");
    untilTurn(g, 12);
    expect(stillRested(g)).toEqual([false, true, false]);
  });
  it("needs three Foxy Characters", () => {
    const g = start(["a:EB02-034", "b:OP07-068", "x:FIX-001"]);
    attack(g, ME, FOE);
    pay(g, 3);
    finish(g);
    settle(g);
    untilTurn(g, 12);
    expect(stillRested(g)).toEqual([false, false, false]);
  });
  it("needs three DON!!, and may be refused", () => {
    const poor = start(FOXES, { active: 2 });
    attack(poor, ME, FOE);
    expect(offers(poor)).toEqual([]);
    const g = start();
    attack(g, ME, FOE);
    decline(g);
    expect(don(g)).toBe(4);
  });
});

describe("OP08-098 Kalgara", () => {
  const H = ["five:OP12-103", "six:OP08-099", "ev:OP08-117", "sky:OP05-110"];
  const start = (split: Parameters<typeof dons>[2] = { active: 2, rested: 2, leader: 1 }, n = 3) =>
    dons(lead("OP08-098").withLife("p1", lifeOf("p1", n)).withHand("p1", cards(...H)).withBoard("p1", chars("o:FIX-001")), "p1", split).build();

  it("plays a Shandian Character costing no more than its DON!!, then takes the top Life card", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    expect(targets(g)).toEqual(["five"]);
    take(g, "five");
    expect(board(g, "p1")).toEqual(["o", "five"]);
    expect(hand(g, "p1")).toContain("p1-l-1");
    expect(life(g, "p1")).toHaveLength(2);
    expect(don(g)).toBe(5);
  });
  it("counts exactly: 6 DON!! allow cost 6, 4 allow none of these", () => {
    const six = start({ active: 5, leader: 1 });
    attack(six, ME, FOE);
    accept(six);
    expect(targets(six)).toEqual(["five", "six"]);
    const four = start({ active: 3, leader: 1 });
    attack(four, ME, FOE);
    finish(four);
    expect(board(four, "p1")).toEqual(["o"]);
    expect(life(four, "p1")).toHaveLength(3);
  });
  it("keeps its Life when it plays nobody", () => {
    const g = start();
    attack(g, ME, FOE);
    finish(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(hand(g, "p1")).toHaveLength(4);
  });
  it("works without Life", () => {
    const g = start(undefined, 0);
    attack(g, ME, FOE);
    accept(g);
    take(g, "five");
    expect(board(g, "p1")).toEqual(["o", "five"]);
  });
  it("needs the DON!! on the Leader, and the Leader to attack", () => {
    const g = start({ active: 8 });
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
    const h = start();
    attack(h, "o", FOE);
    expect(offers(h)).toEqual([]);
  });
});

describe("OP09-022 Lim", () => {
  const start = (split: Parameters<typeof dons>[2] = { active: 5 }, h = ["o:OP09-038", "f:OP09-027", "six:OP09-026", "x:FIX-001"], ...own: string[]) =>
    dons(lead("OP09-022").withHand("p1", cards(...h)).withBoard("p1", chars(...own)), "p1", split).build();

  it("plays its Characters rested, whatever their type, and not the opponent's", () => {
    const g = start();
    play(g, "x");
    expect(isRested(g, "p1", "x")).toBe(true);
    const foe = lead("OP09-022", "p2").withHand("p2", cards("y:FIX-001")).build();
    play(foe, "y");
    expect(isRested(foe, "p2", "y")).toBe(false);
  });
  it("plays them rested in the opponent's turn too", () => {
    const g = lead("OP09-022", "p2").withLife("p1", lifeOf("p1", 2, "t:OP14-106")).build();
    hitAndTrigger(g);
    expect(isRested(g, "p1", "t")).toBe(true);
  });
  it("rests three DON!! to add a rested one and play a rested ODYSSEY Character of cost 5 at most", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    mostDon(g);
    expect(targets(g)).toEqual(["f", "o"]);
    take(g, "f");
    expect(isRested(g, "p1", "f")).toBe(true);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 4]);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("can play nobody and still add the DON!!", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    mostDon(g);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(don(g)).toBe(6);
  });
  it("needs three active DON!!", () => {
    expect(canActivate(start({ active: 2, rested: 4 }), ME)).toBe(false);
    expect(canActivate(start({ active: 3 }), ME)).toBe(true);
  });
  it("does not count as resting a Character by an effect", () => {
    const g = start({ active: 3, rested: 2 }, ["x:FIX-001"], "p:OP10-036");
    play(g, "x");
    expect(offers(g)).toEqual([]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 3]);
  });
});
