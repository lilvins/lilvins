// Referee tests, group G36: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canTrigger, cards, choose, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
import { pay } from "./b-kit.js";

const ME = "p1-leader";
const FOE = "p2-leader";
type Dons = Parameters<typeof dons>[2];
type Table = {
  lead?: string;
  foe?: string;
  turn?: PlayerId;
  /** Fields: "id:NUMBER", with "!" when rested and "*" when played this turn. */
  mine?: string[];
  theirs?: string[];
  hand?: string[];
  foeHand?: string[];
  trash?: string[];
  foeTrash?: string[];
  top?: string[];
  life?: number | string[];
  foeLife?: number;
  don?: Dons;
  foeDon?: Dons;
  stage?: string | undefined;
  foeStage?: string | undefined;
  foeTired?: boolean;
};
const chars = (turn: number, specs: string[]): BoardCard[] =>
  specs.map((s) => {
    const [id, number] = s.replace(/[!*]/g, "").split(":") as [string, string];
    return character(id, number, {
      ...(s.includes("!") ? { rested: true } : {}),
      ...(s.includes("*") ? { playedTurn: turn } : {}),
    });
  });
const set = (t: Table): Game => {
  const turn = t.turn ?? "p1";
  const n = turn === "p1" ? 11 : 12;
  const b = bare(turn);
  if (t.lead) b.withLeader("p1", t.lead);
  if (t.foe) b.withLeader("p2", t.foe);
  b.withBoard("p1", chars(n, t.mine ?? []));
  b.withBoard("p2", chars(n, t.theirs ?? []));
  b.withHand("p1", cards(...(t.hand ?? [])));
  b.withHand("p2", cards(...(t.foeHand ?? [])));
  b.withTrash("p1", cards(...(t.trash ?? [])));
  b.withTrash("p2", cards(...(t.foeTrash ?? [])));
  if (t.top) b.withDeckTop("p1", cards(...t.top));
  if (t.life !== undefined) b.withLife("p1", typeof t.life === "number" ? lifeOf("p1", t.life) : cards(...t.life));
  if (t.foeLife !== undefined) b.withLife("p2", lifeOf("p2", t.foeLife));
  if (t.don) dons(b, "p1", t.don);
  if (t.foeDon) dons(b, "p2", t.foeDon);
  if (t.stage) b.withStage("p1", instance("stage", t.stage));
  if (t.foeStage) b.withStage("p2", { ...instance("foeStage", t.foeStage.replace("!", "")), rested: t.foeStage.includes("!") });
  if (t.foeTired) b.withRestedLeader("p2");
  return b.build();
};
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
/** Ends the battle without defending. */
const settle = (g: Game) => {
  for (let i = 0; i < 12 && g.state.phase !== "main" && g.state.phase !== "finished"; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
/** Attack that ends with nobody defending, [Trigger] included. */
const beat = (g: Game, a: string, b: string) => {
  attack(g, a, b);
  settle(g);
};
/** p2's turn: its Leader hits p1, whose top Life card is `card`. */
const hit = (card: string, t: Table = {}) => {
  const g = set({ life: [`t:${card}`, `u:${base}`], ...t, turn: "p2" });
  strike(g, FOE, ME);
  return g;
};
/** Answers "up to N DON!!" with n, when the number is asked. */
const howMany = (g: Game, n: number) => {
  const o = offers(g).find((x) => x === `don-${n}`);
  if (o) take(g, o);
};
/** Takes the first order offered for the bottom of the deck, when it is asked. */
const anyOrder = (g: Game) => {
  const o = offers(g).find((x) => x.startsWith("order:"));
  if (o) take(g, o);
};
const field = (g: Game, p: PlayerId = "p1") => 10 - g.state.players[p].donDeck.length;
const same = (n: number, id = "v", number = base) => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
const sorted = (list: string[]) => [...list].sort();
const base = "FIX-001"; // cost 1, power 2000
const C1 = "EB01-005"; // cost 1, power 3000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
const C8 = "EB02-004"; // cost 8, power 10000
const HINA = "ST06-008"; // cost 3, [On Play] -4 cost
const FOXY = "OP07-059"; // Foxy Pirates Leader

describe("OP07-063 Capote", () => {
  const theirs = [`a:${C6}`, `b:${C7}`, `c:${base}!`];
  const go = (t: Table = {}) => {
    const g = set({ lead: FOXY, hand: ["k:OP07-063"], theirs, ...t });
    play(g, "k");
    return g;
  };
  it("returns one DON!! to stop one Character of cost 6 or less, until the opponent's next turn ends", () => {
    const g = go();
    accept(g);
    pay(g, 1);
    expect([targets(g), field(g)]).toEqual([["a", "c"], 9]);
    take(g, "a");
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b"), canAttack(g, "c")]).toEqual([false, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("does not stop the Character from blocking", () => {
    const g = go({ theirs: ["w:OP08-003"], mine: [`m:${C5}`] });
    accept(g);
    pay(g, 1);
    choose(g, "w");
    attack(g, "m", FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("may be refused, and may choose nobody after paying", () => {
    const g = go();
    decline(g);
    expect([field(g), offers(g)]).toEqual([10, []]);
    const h = go();
    accept(h);
    pay(h, 1);
    decline(h);
    untilTurn(h, 12);
    expect([field(h), canAttack(h, "a")]).toEqual([9, true]);
  });
  it("chooses nobody with a Leader of another type", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    accept(g);
    pay(g, 1);
    expect(targets(g).filter((o) => "abc".includes(o))).toEqual([]);
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("can pay with a DON!! given to a Character", () => {
    const g = go({ mine: [`m:${base}`], don: { active: 3, on: { m: 1 } } });
    accept(g);
    const given = offers(g).find((o) => o.includes("m"));
    expect(given).toBeDefined();
    take(g, given!);
    expect([rested(g, "p1"), g.state.players.p1.board[0]!.attachedDon, field(g)]).toEqual([3, [], 3]);
  });
});

describe("OP07-068 Hamburg", () => {
  const go = (mine: number, theirs: number, on = 1) => {
    const g = set({ mine: ["k:OP07-068"], don: { active: mine - on, on: { k: on } }, foeDon: { active: theirs } });
    attack(g, "k", FOE);
    return g;
  };
  it("adds a rested DON!! with as many as the opponent or fewer, given ones included", () => {
    for (const [m, t] of [[5, 5], [3, 6]] as const) {
      const g = go(m, t);
      howMany(g, 1);
      expect([field(g), rested(g, "p1"), active(g, "p1")]).toEqual([m + 1, 1, m - 1]);
    }
  });
  it("counts the DON!! the opponent has given", () => {
    const g = set({ mine: ["k:OP07-068"], don: { active: 4, on: { k: 1 } }, theirs: [`x:${C2}`], foeDon: { active: 1, rested: 1, leader: 1, on: { x: 2 } } });
    attack(g, "k", FOE);
    howMany(g, 1);
    expect(field(g)).toBe(6);
  });
  it("adds nothing with one more than the opponent, or without a DON!! given", () => {
    for (const g of [go(6, 5), go(4, 5, 0)]) {
      expect(offers(g)).toEqual([]);
      expect(rested(g, "p1")).toBe(0);
    }
  });
  it("may add none, and cannot pass ten", () => {
    const g = go(5, 5);
    if (offers(g).includes("don-0")) take(g, "don-0");
    else decline(g);
    expect(field(g)).toBe(5);
    const h = go(10, 10);
    howMany(h, 1);
    expect([field(h), rested(h, "p1")]).toEqual([10, 0]);
  });
});

describe("OP07-070 Big Bun", () => {
  const list = ["k:OP07-070", "a:EB02-034", "b:OP07-074", "c:OP07-068", "d:OP07-075", `e:${base}`];
  const go = (mine: number, theirs: number) => {
    const g = set({ hand: list, don: { active: mine }, foeDon: { active: theirs } });
    play(g, "k");
    return g;
  };
  it("does not offer an Event", () => {
    expect(targets(go(7, 7))).not.toContain("d");
  });
  it("plays for free one Foxy Pirates card of cost 4 or less", () => {
    const g = go(7, 7);
    expect(targets(g).filter((id) => id !== "d")).toEqual(["a", "b"]);
    take(g, "a");
    expect([board(g, "p1"), active(g, "p1"), isRested(g, "p1", "a"), offers(g)]).toEqual([["k", "a"], 1, false, []]);
  });
  it("may play none, and works with fewer DON!! than the opponent", () => {
    const g = go(6, 10);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([["k"], 5]);
  });
  it("does nothing with one DON!! more than the opponent", () => {
    expect(offers(go(8, 7))).toEqual([]);
  });
});

describe("OP07-073 Monkey.D.Luffy", () => {
  it("returns three DON!! to attack again against three Characters", () => {
    const g = set({ mine: ["k:OP07-073"], theirs: same(3) });
    beat(g, "k", FOE);
    expect(canAttack(g, "k")).toBe(false);
    activate(g, "k");
    accept(g);
    pay(g, 3);
    expect([isRested(g, "p1", "k"), field(g), canActivate(g, "k")]).toEqual([false, 7, false]);
    expect(canAttack(g, "k")).toBe(true);
  });
  it("stays rested against two Characters", () => {
    const g = set({ mine: ["k:OP07-073!"], theirs: same(2) });
    if (canActivate(g, "k")) {
      activate(g, "k");
      accept(g);
      pay(g, 3);
    }
    expect(isRested(g, "p1", "k")).toBe(true);
  });
  it("needs three DON!! on the field, rested or given ones too", () => {
    expect(canActivate(set({ mine: ["k:OP07-073!"], theirs: same(3), don: { active: 2 } }), "k")).toBe(false);
    const g = set({ mine: ["k:OP07-073!"], theirs: same(3), don: { active: 1, rested: 1, on: { k: 1 } } });
    activate(g, "k");
    accept(g);
    pay(g, 3);
    expect([field(g), isRested(g, "p1", "k")]).toEqual([0, false]);
  });
  it("works once in each turn, not on the opponent's", () => {
    const g = set({ mine: ["k:OP07-073!"], theirs: same(3) });
    activate(g, "k");
    accept(g);
    pay(g, 3);
    beat(g, "k", FOE);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 12);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 13);
    beat(g, "k", FOE);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("can be paid for nothing against two Characters", () => {
    expect(canActivate(set({ mine: ["k:OP07-073!"], theirs: same(2) }), "k")).toBe(true);
  });
  it("can be used while it is active", () => {
    expect(canActivate(set({ mine: ["k:OP07-073"], theirs: same(3) }), "k")).toBe(true);
  });
});

describe("OP07-074 Monda", () => {
  const go = (t: Table = {}) => set({ lead: FOXY, mine: ["k:OP07-074"], don: { active: 4 }, ...t });
  it("trashes itself for a rested DON!!", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    howMany(g, 1);
    expect([trash(g, "p1"), board(g, "p1"), active(g, "p1"), rested(g, "p1")]).toEqual([["k"], [], 4, 1]);
  });
  it("can be used rested, or on the turn it is played", () => {
    for (const k of ["k:OP07-074!", "k:OP07-074*"]) expect(canActivate(go({ mine: [k] }), "k")).toBe(true);
  });
  it("can still trash itself under a Leader of another type, but adds no DON!!", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    activate(g, "k");
    accept(g);
    howMany(g, 1);
    expect([field(g), trash(g, "p1")]).toEqual([4, ["k"]]);
  });
  it("may be asked to add none, and is not for the opponent's turn", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect(offers(g).length).toBeGreaterThan(0);
    if (offers(g).includes("don-0")) take(g, "don-0");
    else decline(g);
    expect([field(g), trash(g, "p1")]).toEqual([4, ["k"]]);
    expect(canActivate(go({ turn: "p2" }), "k")).toBe(false);
  });
});

describe("OP07-075 Slow-Slow Beam", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP07-075"], theirs: [`a:${C3}`, `b:${C5}`], ...t });
    attack(g, "a", ME);
    toCounter(g);
    return g;
  };
  it("takes 2000 from the Leader and from one Character for the turn", () => {
    const g = go();
    counterEvent(g, "e");
    accept(g);
    pay(g, 1);
    expect(field(g)).toBe(9);
    choose(g, ...targets(g).filter((o) => o === FOE));
    choose(g, ...targets(g).filter((o) => o === "a"));
    finish(g);
    expect([pw(g, FOE, "p2"), pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([3000, 3000, 7000]);
    settle(g);
    expect([pw(g, FOE, "p2"), life(g, "p1").length]).toEqual([3000, 3]);
    untilTurn(g, 13);
    expect([pw(g, FOE, "p2"), pw(g, "a", "p2")]).toEqual([5000, 5000]);
  });
  it("never takes from two Characters, and either half may be left out", () => {
    for (const id of [FOE, "b"]) {
      const g = go();
      counterEvent(g, "e");
      accept(g);
      pay(g, 1);
      if (id === "b" && !targets(g).includes("b")) decline(g);
      take(g, id);
      if (id === "b") expect(targets(g)).not.toContain("a");
      finish(g);
      expect([pw(g, FOE, "p2"), pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual(id === "b" ? [5000, 5000, 5000] : [3000, 5000, 7000]);
    }
  });
  it("can return the very DON!! rested for its cost, and does nothing when the DON!! is kept", () => {
    const g = go({ don: { active: 1 } });
    counterEvent(g, "e");
    accept(g);
    pay(g, 1);
    choose(g, FOE);
    expect([field(g), pw(g, FOE, "p2")]).toEqual([0, 3000]);
    const h = go();
    counterEvent(h, "e");
    decline(h);
    expect([field(h), pw(h, FOE, "p2"), trash(h, "p1")]).toEqual([10, 5000, ["e"]]);
  });
  it("cannot be used in its player's own turn", () => {
    expect(canCounter(set({ hand: ["e:OP07-075"] }), "e")).toBe(false);
  });
});

describe("OP07-080 Kaku", () => {
  const cp = ["x:OP18-102", "y:OP17-071", "z:OP07-084", `n:${C2}`];
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP07-080"], trash: cp, theirs: [`a:${C4}`, `b:${C2}`], ...t });
    play(g, "k");
    return g;
  };
  it("puts two CP cards of the trash under the deck to take 3 cost for the turn", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["x", "y", "z"]);
    choose(g, "x", "y");
    anyOrder(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([cost(g.state, "p2", "a"), sorted(deck(g, "p1").slice(-2)), sorted(trash(g, "p1"))]).toEqual([1, ["x", "y"], ["n", "z"]]);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "a")).toBe(4);
  });
  it("lets the player choose either order", () => {
    const last = [[0, 1], [1, 0]].map((o) => {
      const g = go({ trash: cp.slice(0, 2) });
      accept(g);
      choose(g, ...["x", "y"].filter((id) => targets(g).includes(id)));
      order(g, ...o);
      return deck(g, "p1").at(-1);
    });
    expect(sorted(last as string[])).toEqual(["x", "y"]);
  });
  it("does not go below 0, may choose nobody, and may be refused", () => {
    const pays = () => {
      const g = go();
      accept(g);
      choose(g, "x", "y");
      anyOrder(g);
      return g;
    };
    const g = pays();
    take(g, "b");
    expect(cost(g.state, "p2", "b")).toBe(0);
    const h = pays();
    decline(h);
    expect(cost(h.state, "p2", "a")).toBe(4);
    const r = go();
    decline(r);
    expect([trash(r, "p1").length, offers(r)]).toEqual([4, []]);
  });
  it("cannot pay with one CP card", () => {
    expect(offers(go({ trash: ["x:OP18-102", `n:${C2}`] }))).toEqual([]);
  });
  it("brings a cost of 3, raised to 4 by its Leader, down to 0", () => {
    const g = go({ foe: "OP10-042", theirs: ["a:OP10-054"] });
    expect(cost(g.state, "p2", "a")).toBe(4);
    accept(g);
    choose(g, "x", "y");
    anyOrder(g);
    choose(g, "a");
    expect(cost(g.state, "p2", "a")).toBe(0);
  });
});

for (const [name, number, less] of [["OP07-082 Captain John", "OP07-082", 1], ["OP07-086 Spandam", "OP07-086", 2]] as const)
  describe(name, () => {
    const go = (t: Table = {}) => {
      const g = set({ hand: [`k:${number}`], theirs: [`a:${C4}`, `b:${base}`], mine: [`m:${C4}`], ...t });
      play(g, "k");
      return g;
    };
    it("trashes two from the deck and lowers one cost for the turn", () => {
      const g = go();
      expect([sorted(trash(g, "p1")), targets(g)]).toEqual([["p1-deck-1", "p1-deck-2"], ["a", "b"]]);
      take(g, "a");
      expect([cost(g.state, "p2", "a"), cost(g.state, "p2", "b")]).toEqual([4 - less, 1]);
      untilTurn(g, 12);
      expect(cost(g.state, "p2", "a")).toBe(4);
    });
    it("stops at 0, and may choose nobody", () => {
      const g = go();
      take(g, "b");
      expect(cost(g.state, "p2", "b")).toBe(0);
      const h = go();
      decline(h);
      expect(cost(h.state, "p2", "a")).toBe(4);
    });
    it("trashes the two cards against an empty field too", () => {
      const g = go({ theirs: [] });
      expect([trash(g, "p1").length, offers(g)]).toEqual([2, []]);
    });
  });

for (const [name, number] of [["OP07-084 Gismonda", "OP07-084"], ["OP08-003 Twenty Doctors", "OP08-003"]] as const)
  describe(name, () => {
    it("rests to take an attack on itself", () => {
      const g = set({ turn: "p2", mine: [`k:${number}`, `m:${C4}!`], theirs: [`a:${C4}`] });
      attack(g, "a", "m");
      expect([canBlock(g, "k"), canBlock(g, "m")]).toEqual([true, false]);
      block(g, "k");
      expect(isRested(g, "p1", "k")).toBe(true);
      settle(g);
      expect([board(g, "p1"), trash(g, "p1")]).toEqual([["m"], ["k"]]);
    });
    it("cannot block while rested", () => {
      const g = set({ turn: "p2", mine: [`k:${number}!`] });
      attack(g, FOE, ME);
      expect(g.state.phase === "block" && canBlock(g, "k")).toBe(false);
    });
  });

describe("OP07-087 Baskerville", () => {
  const go = (theirs: string) => {
    const g = set({ mine: ["k:OP07-087"], theirs: [theirs], hand: [`e:${HINA}`] });
    expect(pw(g, "k")).toBe(3000);
    play(g, "e");
    choose(g, "a");
    return g;
  };
  it("gains 3000 while an opponent's Character costs 0", () => {
    const g = go(`a:${C4}`);
    expect(pw(g, "k")).toBe(6000);
    g.state.turnPlayerId = "p2";
    expect(pw(g, "k")).toBe(3000);
    g.state.turnPlayerId = "p1";
    untilTurn(g, 13);
    expect(pw(g, "k")).toBe(3000);
  });
  it("gains nothing against a cost of 1", () => {
    expect(pw(go(`a:${C5}`), "k")).toBe(3000);
  });
});

describe("OP07-088 Hattori", () => {
  it("gives 2000 for the turn to one Rob Lucci, Leader or Character", () => {
    for (const id of [ME, "n"]) {
      const g = set({ lead: "OP07-079", hand: ["k:OP07-088"], mine: ["n:OP09-038", "o:OP05-093!", `m:${C4}`] });
      play(g, "k");
      expect(targets(g)).toEqual(["n", "o", ME]);
      const before = pw(g, id);
      take(g, id);
      expect([pw(g, id) - before, offers(g)]).toEqual([2000, []]);
      untilTurn(g, 12);
      expect(pw(g, id)).toBe(before);
    }
  });
  it("may choose nobody, and finds nobody of another name", () => {
    const g = set({ hand: ["k:OP07-088"], mine: ["n:OP09-038"] });
    play(g, "k");
    decline(g);
    expect(pw(g, "n")).toBe(6000);
    const h = set({ hand: ["k:OP07-088"], mine: [`m:${C4}`], theirs: ["n:OP09-038"] });
    play(h, "k");
    expect(offers(h)).toEqual([]);
  });
  it("does nothing when it is played in the opponent's turn", () => {
    const g = set({ turn: "p2", hand: ["e:EB01-009"], mine: ["n:OP09-038"], top: ["k:OP07-088"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    take(g, "k");
    anyOrder(g);
    expect([board(g, "p1"), offers(g), pw(g, "n")]).toEqual([["n", "k"], [], 6000]);
  });
});

describe("OP07-091 Monkey.D.Luffy", () => {
  const big = [`a:${C4}`, `b:${C5}`, `c:${C6}`, `d:${C7}`, `e:${C8}`, "f:OP18-102"];
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP07-091"], trash: [...big, `n:${C3}`, "o:OP08-117"], ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("trashes a Character of cost 2 or less, without a K.O.", () => {
    const g = go({ theirs: ["p:OP08-029", "x:OP08-035", `y:${C3}`], trash: [] });
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    expect([trash(g, "p2"), pw(g, "k")]).toEqual([["x"], 6000]);
  });
  it("gains 1000 for every three Characters of cost 4 or more put under the deck", () => {
    for (const [n, gain] of [[0, 0], [2, 0], [3, 1000], [5, 1000], [6, 2000]] as const) {
      const g = go();
      const ids = ["a", "b", "c", "d", "e", "f"];
      expect(targets(g)).toEqual(ids);
      choose(g, ...ids.slice(0, n));
      if (n < 6) decline(g);
      anyOrder(g);
      expect([pw(g, "k"), sorted(n ? deck(g, "p1").slice(-n) : []), trash(g, "p1").length, offers(g)]).toEqual([6000 + gain, ids.slice(0, n), 8 - n, []]);
      settle(g);
      expect(pw(g, "k")).toBe(6000 + gain);
      untilTurn(g, 12);
      expect(pw(g, "k")).toBe(6000);
    }
  });
  it("lets the player set the order", () => {
    const g = go();
    choose(g, "a", "b", "c");
    decline(g);
    order(g, 2, 0, 1);
    expect(deck(g, "p1").slice(-3)).toEqual(["c", "a", "b"]);
  });
  it("may trash nobody and still use the rest", () => {
    const g = go({ theirs: [`x:${base}`] });
    decline(g);
    choose(g, "a", "b", "c");
    decline(g);
    anyOrder(g);
    expect([board(g, "p2"), pw(g, "k")]).toEqual([["x"], 7000]);
  });
});

describe("OP07-092 Joseph", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP07-092"], trash: ["x:OP18-102", "y:OP08-091", `n:${C2}`], theirs: [`a:${base}`, `b:${C2}`, `c:${C1}!`], mine: [`m:${base}`], ...t });
    play(g, "k");
    return g;
  };
  it("puts two CP cards under the deck to K.O. one Character of cost 1 or less", () => {
    const g = go();
    accept(g);
    choose(g, ...["x", "y"].filter((id) => targets(g).includes(id)));
    anyOrder(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([trash(g, "p2"), sorted(deck(g, "p1").slice(-2)), trash(g, "p1")]).toEqual([["a"], ["x", "y"], ["n"]]);
  });
  it("lets the player choose the order", () => {
    const g = go();
    accept(g);
    choose(g, ...["x", "y"].filter((id) => targets(g).includes(id)));
    order(g, 1, 0);
    expect(deck(g, "p1").slice(-2)).toEqual(["y", "x"]);
  });
  it("may be refused, may choose nobody, and needs two CP cards", () => {
    const g = go();
    decline(g);
    expect([trash(g, "p1").length, offers(g)]).toEqual([3, []]);
    const h = go();
    accept(h);
    choose(h, ...["x", "y"].filter((id) => targets(h).includes(id)));
    anyOrder(h);
    decline(h);
    expect(board(h, "p2").length).toBe(3);
    expect(offers(go({ trash: ["x:OP18-102", `n:${C2}`, `o:${C3}`] }))).toEqual([]);
  });
});

describe("OP07-093 Rob Lucci", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP07-093"], trash: [`a:${C1}`, "b:OP08-117", `c:${C3}`, `d:${C4}`], foeHand: [`x:${C1}`, `y:${C2}`], foeTrash: [`z:${C3}`], ...t });
    play(g, "k");
    return g;
  };
  const pays = (g: Game) => {
    accept(g);
    choose(g, ...["a", "b", "c"].filter((id) => targets(g).includes(id)));
    anyOrder(g);
  };
  it("puts any three cards under the deck, in the order chosen", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["a", "b", "c", "d"]);
    choose(g, "d", "b", "a");
    order(g, 1, 2, 0);
    expect([deck(g, "p1").slice(-3), trash(g, "p1")]).toEqual([["b", "a", "d"], ["c"]]);
  });
  it("makes the opponent choose a card to trash, then moves one of that trash under its owner's deck", () => {
    for (const id of ["y", "z"]) {
      const g = go();
      pays(g);
      expect([g.player, targets(g)]).toEqual(["p2", ["x", "y"]]);
      take(g, "y");
      expect([g.player, targets(g)]).toEqual(["p1", ["y", "z"]]);
      take(g, id);
      expect([deck(g, "p2").at(-1), hand(g, "p2"), trash(g, "p2")]).toEqual([id, ["x"], [id === "y" ? "z" : "y"]]);
    }
  });
  it("may leave the opponent's trash alone, and reaches it when the opponent has no hand", () => {
    const g = go();
    pays(g);
    take(g, "x");
    decline(g);
    expect(sorted(trash(g, "p2"))).toEqual(["x", "z"]);
    const h = go({ foeHand: [] });
    pays(h);
    expect(targets(h)).toEqual(["z"]);
  });
  it("may be refused, and needs three cards in the trash", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p2").length, trash(g, "p1").length, offers(g)]).toEqual([2, 4, []]);
    expect(offers(go({ trash: [`a:${C1}`, `b:${C2}`] }))).toEqual([]);
  });
});

/** p2 attacks `target` with its Leader, and p1 uses the Event in the hand. */
const answer = (event: string, t: Table = {}, target = ME) => {
  const g = set({ turn: "p2", hand: [`e:${event}`], ...t });
  attack(g, FOE, target);
  toCounter(g);
  counterEvent(g, "e");
  return g;
};

describe("OP07-094 Shave", () => {
  const t = { mine: [`m:${C2}!`, "n:OP18-102", "o:OP17-071"], theirs: ["w:OP18-102"] };
  it("gives 2000 in this battle to the Leader or a Character", () => {
    const g = answer("OP07-094", { ...t, trash: same(8, "q") });
    expect(targets(g)).toEqual(["m", "n", "o", ME]);
    take(g, ME);
    expect([defense(g), offers(g)]).toEqual([7000, []]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length, board(g, "p1").length]).toEqual([5000, 3, 3]);
  });
  it("counts itself for ten cards in the trash, and takes back a CP Character", () => {
    const g = answer("OP07-094", { ...t, trash: same(9, "q") });
    take(g, ME);
    expect(targets(g)).toEqual(["n", "o"]);
    take(g, "o");
    expect([hand(g, "p1"), board(g, "p1")]).toEqual([["o"], ["m", "n"]]);
  });
  it("may boost nobody and take back nobody", () => {
    const g = answer("OP07-094", { ...t, trash: same(12, "q") });
    decline(g);
    expect(targets(g)).toEqual(["n", "o"]);
    decline(g);
    expect([defense(g), board(g, "p1").length]).toEqual([5000, 3]);
  });
  it("ends the battle when the attacked Character goes back", () => {
    const g = answer("OP07-094", { mine: ["n:OP18-102!"], trash: same(9, "q") }, "n");
    take(g, ME);
    choose(g, "n");
    settle(g);
    expect([hand(g, "p1"), g.state.phase, life(g, "p1").length]).toEqual([["n"], "main", 3]);
  });
  it("[Trigger] takes back any Character of its player, or none", () => {
    const g = hit("OP07-094", t);
    expect(triggerTargets(g)).toEqual(["m", "n", "o"]);
    triggerOn(g, "m");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["m"], ["t"]]);
    const h = hit("OP07-094", t);
    trigger(h);
    decline(h);
    expect(board(h, "p1").length).toBe(3);
  });
});

describe("OP07-095 Iron Body", () => {
  const t = { mine: [`m:${C2}!`] };
  it("gives 4000 in this battle, 6000 with ten cards in the trash, itself included", () => {
    for (const [n, gain] of [[8, 4000], [9, 6000]] as const) {
      const g = answer("OP07-095", { ...t, trash: same(n, "q") });
      expect(targets(g)).toEqual(["m", ME]);
      take(g, ME);
      expect([defense(g), offers(g)]).toEqual([5000 + gain, []]);
      settle(g);
      expect(pw(g, ME)).toBe(5000);
    }
  });
  it("gives both parts to the Character chosen, and nothing when nobody is", () => {
    const g = answer("OP07-095", { ...t, trash: same(9, "q") }, "m");
    take(g, "m");
    expect([defense(g), pw(g, ME)]).toEqual([10000, 5000]);
    const h = answer("OP07-095", { ...t, trash: same(9, "q") });
    decline(h);
    expect([defense(h), pw(h, "m"), offers(h)]).toEqual([5000, 4000, []]);
  });
  it("gives both parts to a card that is not attacked", () => {
    const g = answer("OP07-095", { ...t, trash: same(9, "q") });
    take(g, "m");
    expect([defense(g), pw(g, "m")]).toEqual([5000, 10000]);
  });
  it("[Trigger] gives 1000 for the turn", () => {
    for (const id of [ME, "m"]) {
      const g = hit("OP07-095", t);
      expect(triggerTargets(g)).toEqual(["m", ME]);
      const before = pw(g, id);
      triggerOn(g, id);
      expect(pw(g, id)).toBe(before + 1000);
      untilTurn(g, 13);
      expect(pw(g, id)).toBe(before);
    }
  });
});

describe("OP07-102 Jinbe", () => {
  const theirs = [`a:${C4}`, `b:${C5}`, `c:${base}!`];
  it("[Trigger] sends back a Character of cost 4 or less and goes to the hand", () => {
    const g = hit("OP07-102", { theirs, mine: [`m:${base}`] });
    expect(triggerTargets(g)).toEqual(["a", "c"]);
    triggerOn(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), hand(g, "p1"), trash(g, "p1")]).toEqual([["a"], ["b", "c"], ["t"], []]);
  });
  it("[Trigger] goes to the hand with nobody chosen or nobody to choose", () => {
    const g = hit("OP07-102", { theirs });
    trigger(g);
    decline(g);
    expect([hand(g, "p1"), board(g, "p2").length]).toEqual([["t"], 3]);
    const h = hit("OP07-102", { theirs: [`b:${C5}`] });
    if (canTrigger(h)) trigger(h);
    expect([hand(h, "p1"), board(h, "p2")]).toEqual([["t"], ["b"]]);
  });
  it("does nothing when played, or without damage", () => {
    const g = set({ hand: ["k:OP07-102"], theirs });
    play(g, "k");
    expect([offers(g), hand(g, "p1")]).toEqual([[], []]);
  });
});

describe("OP07-103 Tony Tony.Chopper", () => {
  const t = { mine: ["n:ST29-010", "q:ST21-006", `m:${C4}`], theirs: [`a:${C4}`, `b:${C4}`] };
  it("[Trigger] makes an Egghead Character a Blocker for the turn and goes to the hand", () => {
    const g = hit("OP07-103", { ...t, lead: "FIX-LEADER-R" });
    expect(triggerTargets(g)).toEqual(["n", "q"]);
    triggerOn(g, "n");
    expect(hand(g, "p1")).toEqual(["t"]);
    attack(g, "a", ME);
    expect([canBlock(g, "n"), canBlock(g, "q")]).toEqual([true, false]);
    block(g, "n");
    settle(g);
    untilTurn(g, 14);
    attack(g, "b", ME);
    expect(g.state.phase === "block" && canBlock(g, "n")).toBe(false);
  });
  it("[Trigger] goes to the hand with nobody chosen", () => {
    const g = hit("OP07-103", t);
    trigger(g);
    decline(g);
    expect(hand(g, "p1")).toEqual(["t"]);
    attack(g, "a", ME);
    expect(g.state.phase === "block" && canBlock(g, "n")).toBe(false);
  });
  it("gives a [Blocker] that a later negation does not remove", () => {
    const g = hit("OP07-103", { ...t, foe: "OP09-081", foeHand: ["e:OP09-098"] });
    trigger(g);
    take(g, "n");
    play(g, "e");
    choose(g, "n");
    expect(board(g, "p1")).toContain("n");
    attack(g, "a", ME);
    expect(canBlock(g, "n")).toBe(true);
  });
});

describe("OP07-106 Fuza", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP07-106"], don: { active: 2, on: { k: 1 } }, life: 1, theirs: [`a:${C3}`, `b:${C4}`, `c:${base}!`], ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("with one Life card or none, K.O.s a Character of cost 3 or less", () => {
    for (const n of [1, 0]) {
      const g = go({ life: n });
      expect(targets(g)).toEqual(["a", "c"]);
      take(g, "a");
      expect(trash(g, "p2")).toEqual(["a"]);
    }
  });
  it("may choose nobody; does nothing with two Life cards or without a DON!!", () => {
    const g = go();
    decline(g);
    expect(board(g, "p2").length).toBe(3);
    expect(offers(go({ life: 2 }))).toEqual([]);
    expect(offers(go({ don: { active: 5 } }))).toEqual([]);
  });
  it("ignores how many Life cards the opponent has", () => {
    expect(offers(go({ life: 3, foeLife: 1 }))).toEqual([]);
  });
});

describe("OP07-112 Lucy", () => {
  const theirs = [`a:${C4}`, `b:${C5}`, `c:${base}!`];
  const go = (n: number, t: Table = {}) => {
    const g = set({ mine: ["k:OP07-112"], life: Array.from({ length: n }, (_, i) => `l${i}:${base}`), theirs, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("takes the top or the bottom Life card to rest a Character of cost 4 or less", () => {
    for (const id of ["l0", "l2"]) {
      const g = go(3);
      accept(g);
      expect(targets(g)).toEqual(["l0", "l2"]);
      take(g, id);
      expect(targets(g)).toContain("a");
      expect(targets(g)).not.toContain("b");
      take(g, "a");
      finish(g);
      expect([hand(g, "p1"), isRested(g, "p2", "a"), life(g, "p1").length, deck(g, "p1")[0]]).toEqual([[id], true, 2, "p1-deck-1"]);
    }
  });
  it("left with one Life card or none, adds the top of the deck to the top of Life", () => {
    for (const n of [2, 1]) {
      const g = go(n);
      accept(g);
      choose(g, "l0");
      take(g, "a");
      if (offers(g).length > 0) take(g, offers(g).find((o) => o !== "done" && o !== "skip")!);
      expect([life(g, "p1")[0], life(g, "p1").length, hand(g, "p1")]).toEqual(["p1-deck-1", n, ["l0"]]);
    }
  });
  it("may rest nobody and still add the Life card, or add none", () => {
    const g = go(2);
    accept(g);
    choose(g, "l0");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
    expect(offers(g).length).toBeGreaterThan(0);
    decline(g);
    expect(life(g, "p1")).toEqual(["l1"]);
  });
  it("may be refused, and cannot be paid without Life", () => {
    const g = go(3);
    decline(g);
    expect([life(g, "p1").length, offers(g)]).toEqual([3, []]);
    expect(offers(go(0))).toEqual([]);
  });
  it("works once in the turn", () => {
    const g = go(3);
    accept(g);
    choose(g, "l0");
    finish(g);
    settle(g);
    g.state.players.p1.board[0]!.rested = false;
    attack(g, "k", FOE);
    expect(offers(g)).toEqual([]);
  });
  it("is still there in the turn when it was refused before", () => {
    const g = go(3);
    decline(g);
    settle(g);
    g.state.players.p1.board[0]!.rested = false;
    attack(g, "k", FOE);
    expect(offers(g).length).toBeGreaterThan(0);
  });
});

describe("OP07-118 Sabo", () => {
  const theirs = [`a:${C5}`, `b:${C4}`, `c:${C3}`, `d:${base}!`, `e:${C6}`];
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP07-118", `h:${C1}`, `i:${C2}`], theirs, ...t });
    play(g, "k");
    return g;
  };
  it("trashes a card to K.O. one of cost 5 or less and another of cost 3 or less", () => {
    const g = go();
    accept(g);
    choose(g, "h");
    expect(targets(g)).toEqual(["a", "b", "c", "d"]);
    take(g, "a");
    expect(targets(g)).toEqual(["c", "d"]);
    take(g, "c");
    expect([sorted(trash(g, "p2")), hand(g, "p1"), offers(g)]).toEqual([["a", "c"], ["i"], []]);
  });
  it("may use only one half, or neither", () => {
    const g = go();
    accept(g);
    choose(g, "h");
    decline(g);
    expect(targets(g)).toEqual(["c", "d"]);
    take(g, "d");
    expect(trash(g, "p2")).toEqual(["d"]);
    const h = go();
    accept(h);
    choose(h, "h");
    take(h, "b");
    decline(h);
    expect(trash(h, "p2")).toEqual(["b"]);
  });
  it("can K.O. two of cost 3 or less", () => {
    const g = go({ theirs: [`c:${C3}`, `d:${base}`] });
    accept(g);
    choose(g, "h");
    choose(g, "c", "d");
    expect(board(g, "p2")).toEqual([]);
  });
  it("may be refused, and needs a card in the hand", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1").length, board(g, "p2").length, offers(g)]).toEqual([2, 5, []]);
    expect(offers(go({ hand: ["k:OP07-118"] }))).toEqual([]);
  });
});

const CHOPPER = "OP08-001"; // Drum Kingdom Leader
const MINKS = "OP08-021"; // Minks Leader

describe("OP08-004 Kuromarimo", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP08-004"], mine: ["s:OP08-005"], theirs: [`a:${C1}`, `b:${C2}`, `c:${base}!`], ...t });
    play(g, "k");
    return g;
  };
  it("beside Chess, K.O.s a Character of 3000 power or less", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([trash(g, "p2"), offers(g)]).toEqual([["a"], []]);
  });
  it("may choose nobody", () => {
    const g = go();
    decline(g);
    expect(board(g, "p2").length).toBe(3);
  });
  it("needs Chess on its player's own field", () => {
    expect(offers(go({ mine: [] }))).toEqual([]);
    expect(offers(go({ mine: [], trash: ["s:OP08-005"] }))).toEqual([]);
    expect(offers(go({ mine: ["s:OP08-006"], theirs: ["a:OP08-005"] }))).toEqual([]);
  });
  it("counts the power of the moment", () => {
    const g = set({ hand: ["s:OP08-005", "k:OP08-004"], theirs: [`a:${C3}`] });
    play(g, "s");
    take(g, "a");
    finish(g);
    play(g, "k");
    choose(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
});

describe("OP08-006 Chessmarimo", () => {
  const go = (list: string[], turn: PlayerId = "p1", mine: string[] = []) => pw(set({ turn, trash: list, mine: ["k:OP08-006", ...mine] }), "k");
  it("gains 2000 in its turn with both names in the trash, not more with several", () => {
    expect(go(["a:OP08-004", "b:OP08-005"])).toBe(8000);
    expect(go(["a:OP08-004", "b:OP08-005", "c:OP08-004", "d:OP08-005"])).toBe(8000);
  });
  it("gains nothing in the opponent's turn", () => {
    expect(go(["a:OP08-004", "b:OP08-005"], "p2")).toBe(6000);
  });
  it("gains nothing with one name missing, or on the field, or with its own copy", () => {
    expect([go(["a:OP08-004"]), go(["b:OP08-005"]), go(["a:OP08-004"], "p1", ["b:OP08-005"]), go(["c:OP08-006"])]).toEqual([6000, 6000, 6000, 6000]);
  });
});

describe("OP08-008 Dalton", () => {
  it("played, takes 1000 from one Character for the turn, or from nobody", () => {
    const go = () => {
      const g = set({ hand: ["k:OP08-008"], theirs: [`a:${C3}`, `b:${C8}`] });
      play(g, "k");
      expect(targets(g)).toEqual(["a", "b"]);
      return g;
    };
    const g = go();
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), canAttack(g, "k")]).toEqual([4000, 10000, false]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
    const h = go();
    decline(h);
    expect(pw(h, "a", "p2")).toBe(5000);
  });
  it("with a DON!!, takes the top Life card to attack on the turn it is played, once", () => {
    const g = set({ mine: ["k:OP08-008*"], don: { active: 3, on: { k: 1 } }, life: [`l:${C1}`, `m:${C2}`] });
    expect(canAttack(g, "k")).toBe(false);
    activate(g, "k");
    accept(g);
    choose(g, "l");
    expect([hand(g, "p1"), life(g, "p1"), canAttack(g, "k"), canActivate(g, "k")]).toEqual([["l"], ["m"], true, false]);
  });
  it("needs the DON!! and a Life card, and works only in its player's turn", () => {
    expect(canActivate(set({ mine: ["k:OP08-008*"] }), "k")).toBe(false);
    expect(canActivate(set({ mine: ["k:OP08-008*"], don: { on: { k: 1 } }, life: 0 }), "k")).toBe(false);
    expect(canActivate(set({ turn: "p2", mine: ["k:OP08-008"], don: { on: { k: 1 } } }), "k")).toBe(false);
  });
});

describe("OP08-012 Lapins", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: CHOPPER, mine: ["k:OP08-012"], don: { on: { k: 2 } }, theirs: [`a:${C2}`, `b:${C3}`, `c:${base}!`], ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("with two DON!! and a Drum Kingdom Leader, K.O.s a Character of 4000 power or less", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("may choose nobody; does nothing with one DON!! or another Leader", () => {
    const g = go();
    decline(g);
    expect(board(g, "p2").length).toBe(3);
    expect(offers(go({ don: { active: 5, on: { k: 1 } } }))).toEqual([]);
    expect(offers(go({ lead: "FIX-LEADER-R" }))).toEqual([]);
  });
});

describe("OP08-013 Robson", () => {
  it("attacks on the turn it is played with two DON!!, Leader included", () => {
    for (const [n, can] of [[1, false], [2, true], [3, true]] as const) {
      const g = set({ mine: ["k:OP08-013*"], don: { active: 1, on: { k: n } } });
      expect(canAttack(g, "k", FOE)).toBe(can);
    }
  });
  it("gets it as soon as the second DON!! is given", () => {
    const g = set({ hand: ["k:OP08-013"] });
    play(g, "k");
    for (const can of [false, true]) {
      g.play({ type: "attach-don", targetInstanceId: "k" });
      expect(canAttack(g, "k")).toBe(can);
    }
  });
});

describe("OP08-014 Wapol", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP08-014"], don: { active: 1, on: { k: 1 } }, theirs: [`a:${C3}`, `b:${C8}!`], ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("takes 2000 from a Character for the turn and gains 2000 until the opponent's next turn ends", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "k")]).toEqual([3000, 9000]);
    settle(g);
    untilTurn(g, 12);
    expect([pw(g, "a", "p2"), pw(g, "k")]).toEqual([5000, 8000]);
    untilTurn(g, 13);
    expect(pw(g, "k")).toBe(6000);
  });
  it("gains the power with nobody chosen or nobody to choose", () => {
    const g = go();
    decline(g);
    expect([pw(g, "k"), pw(g, "a", "p2")]).toEqual([9000, 5000]);
    expect(pw(go({ theirs: [] }), "k")).toBe(9000);
  });
  it("does nothing without a DON!!", () => {
    const g = go({ don: { active: 5 } });
    expect([offers(g), pw(g, "k")]).toEqual([[], 6000]);
  });
});

describe("OP08-015 Dr.Kureha", () => {
  const go = (...top: string[]) => {
    const g = set({ hand: ["k:OP08-015"], top });
    play(g, "k");
    return g;
  };
  const first = ["a:OP08-009", "b:ST14-005", "c:OP08-015", "d:OP13-018", "e:OP08-009"];
  it("takes a Drum Kingdom card or a Tony Tony.Chopper of the top four, not another Kureha", () => {
    const g = go(...first);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    order(g, 2, 0, 1);
    expect([hand(g, "p1"), deck(g, "p1").slice(-3), deck(g, "p1")[0]]).toEqual([["b"], ["d", "a", "c"], "e"]);
  });
  it("takes Events and Stages too", () => {
    expect(targets(go("a:OP08-017", "b:OP08-020", `c:${C1}`, `d:${C2}`))).toEqual(["a", "b"]);
  });
  it("may take nothing: the four cards go under the deck", () => {
    const g = go(...first);
    decline(g);
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1").slice(-4), deck(g, "p1").length]).toEqual([[], ["d", "c", "b", "a"], 25]);
  });
});

describe("OP08-016 Dr.Hiriluk", () => {
  const go = (t: Table = {}) => set({ lead: CHOPPER, mine: ["k:OP08-016*", "a:ST14-005", "b:OP08-007!", `c:${C4}`], theirs: ["x:ST14-005"], ...t });
  it("rests to give 2000 for the turn to every Chopper Character of its player", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect([isRested(g, "p1", "k"), pw(g, "a"), pw(g, "b"), pw(g, "c"), pw(g, "k"), pw(g, ME), pw(g, "x", "p2")]).toEqual([true, 8000, 7000, 6000, 0, 5000, 6000]);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(6000);
  });
  it("cannot be paid while rested, or in the opponent's turn", () => {
    expect(canActivate(go({ mine: ["k:OP08-016!", "a:ST14-005"] }), "k")).toBe(false);
    expect(canActivate(go({ turn: "p2" }), "k")).toBe(false);
  });
  it("gives nothing under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    if (canActivate(g, "k")) {
      activate(g, "k");
      accept(g);
    }
    expect(pw(g, "a")).toBe(6000);
  });
});

describe("OP08-017 I'd Never Shoot You!!!!", () => {
  const t = { mine: [`m:${C2}!`], theirs: [`a:${C3}`] };
  it("gives 4000 in the battle, then takes 1000 for the turn from the Leader or a Character", () => {
    for (const id of [FOE, "a"]) {
      const g = answer("OP08-017", t);
      expect(targets(g)).toEqual(["m", ME]);
      take(g, ME);
      expect(targets(g)).toEqual(["a", FOE]);
      take(g, id);
      expect([defense(g), pw(g, FOE, "p2"), pw(g, "a", "p2")]).toEqual([9000, id === FOE ? 4000 : 5000, id === "a" ? 4000 : 5000]);
      settle(g);
      expect([pw(g, ME), pw(g, id, "p2")]).toEqual([5000, 4000]);
      untilTurn(g, 13);
      expect(pw(g, id, "p2")).toBe(5000);
    }
  });
  it("may boost nobody and still weaken, enough to stop the attack", () => {
    const g = answer("OP08-017", t);
    decline(g);
    take(g, FOE);
    settle(g);
    expect(life(g, "p1").length).toBe(3);
    const h = answer("OP08-017", t);
    take(h, "m");
    decline(h);
    expect([pw(h, "m"), pw(h, FOE, "p2")]).toEqual([8000, 5000]);
  });
  it("[Trigger] gives 1000 for the turn to the Leader or a Character", () => {
    const g = hit("OP08-017", t);
    expect(triggerTargets(g)).toEqual(["m", ME]);
    triggerOn(g, "m");
    expect([pw(g, "m"), trash(g, "p1")]).toEqual([5000, ["t"]]);
    untilTurn(g, 13);
    expect(pw(g, "m")).toBe(4000);
    const h = hit("OP08-017", t);
    trigger(h);
    decline(h);
    expect([pw(h, "m"), pw(h, ME)]).toEqual([4000, 5000]);
  });
});

describe("OP08-020 Drum Kingdom", () => {
  const go = (turn: PlayerId, stage?: string) => {
    const g = set({ turn, lead: CHOPPER, stage, mine: ["a:OP08-009", "b:OP08-011!", "c:OP13-018", `d:${C4}`], theirs: ["x:OP08-009"] });
    return [pw(g, "a"), pw(g, "b"), pw(g, "c"), pw(g, "d"), pw(g, ME), pw(g, "x", "p2")];
  };
  it("gives 1000 to its player's Drum Kingdom Characters in the opponent's turn", () => {
    expect(go("p2", "OP08-020")).toEqual([6000, 9000, 7000, 6000, 5000, 5000]);
  });
  it("gives nothing in its player's turn", () => {
    expect(go("p1", "OP08-020")).toEqual([5000, 8000, 7000, 6000, 5000, 5000]);
  });
});

describe("OP08-022 Inuarashi", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: MINKS, hand: ["k:OP08-022"], theirs: [`a:${C5}!`, `b:${C4}!`, `c:${C6}!`, `d:${C3}`, `e:${base}!`], ...t });
    play(g, "k");
    return g;
  };
  it("keeps up to two rested Characters of cost 5 or less rested through one Refresh Phase", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b", "e"]);
    choose(g, "a", "b");
    expect(offers(g)).toEqual([]);
    untilTurn(g, 12);
    expect(["a", "b", "c", "e"].map((id) => isRested(g, "p2", id))).toEqual([true, true, false, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("may choose one, or nobody", () => {
    const g = go();
    take(g, "e");
    decline(g);
    const h = go();
    decline(h);
    for (const x of [g, h]) untilTurn(x, 12);
    expect([isRested(g, "p2", "e"), isRested(g, "p2", "a"), isRested(h, "p2", "a")]).toEqual([true, false, false]);
  });
  it("does nothing under a Leader of another type", () => {
    expect(offers(go({ lead: "FIX-LEADER-R" }))).toEqual([]);
  });
});

for (const [name, number, theirs, list, don] of [
  ["OP08-024 Concelot", "OP08-024", [`a:${C4}!`, `b:${C5}!`, `c:${C3}`, `d:${base}!`], ["a", "d"], 0],
  ["OP08-026 Giovanni", "OP08-026", [`a:${C1}!`, `b:${C2}!`, `c:${C1}`, `d:${base}!`], ["a", "d"], 1],
] as const)
  describe(name, () => {
    const go = (n: number = don, t: Table = {}) => {
      const g = set({ mine: [`k:${number}`], don: { active: 1, on: { k: n } }, theirs: [...theirs], ...t });
      attack(g, "k", FOE);
      return g;
    };
    it("attacking, keeps one rested cheap Character rested through the next Refresh Phase only", () => {
      const g = go();
      expect(targets(g)).toEqual(list);
      take(g, "a");
      expect(offers(g)).toEqual([]);
      settle(g);
      untilTurn(g, 12);
      expect([isRested(g, "p2", "a"), isRested(g, "p2", "d")]).toEqual([true, false]);
      untilTurn(g, 14);
      expect(isRested(g, "p2", "a")).toBe(false);
    });
    it("may choose nobody", () => {
      const g = go();
      decline(g);
      settle(g);
      untilTurn(g, 12);
      expect(isRested(g, "p2", "a")).toBe(false);
    });
    it("does nothing against active Characters", () => {
      expect(offers(go(don, { theirs: [`c:${C1}`] }))).toEqual([]);
    });
    if (don) it("does nothing without the DON!!", () => expect(offers(go(0))).toEqual([]));
  });

/** Seven rested cards of the opponent: Leader, Stage, two Characters and three DON!!. */
const tired = { foeTired: true, foeStage: "OP08-020!", theirs: [`a:${C2}!`, `b:${C3}!`], foeDon: { active: 3, rested: 3 } };

describe("OP08-028 Nekomamushi", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP08-028"], ...tired, ...t });
    play(g, "k");
    return canAttack(g, "k", FOE);
  };
  it("attacks at once when the opponent has seven rested cards of any kind", () => {
    expect([go(), go({ foeTired: false, foeStage: undefined, theirs: [], foeDon: { rested: 7 } })]).toEqual([true, true]);
  });
  it("does not with six, active and given ones left out", () => {
    expect(go({ foeDon: { active: 4, rested: 2 } })).toBe(false);
    expect(go({ foeDon: { active: 3, rested: 2, leader: 1, on: { a: 2 } } })).toBe(false);
  });
  it("does not count its player's own rested cards", () => {
    expect(go({ foeTired: false, foeStage: undefined, theirs: [], don: { active: 5, rested: 5 } })).toBe(false);
  });
});

describe("OP08-029 Pekoms", () => {
  const KO = "ST38-017"; // Event: K.O., cost 5 or less
  const B4 = "ST10-012"; // Minks, cost 4
  const mine = ["k:OP08-029", "a:OP08-035", "b:OP08-024!", `c:${B4}`, `d:${C2}`];
  const shoot = (id: string, own = mine) => {
    const g = set({ turn: "p2", mine: own, foeHand: [`e1:${KO}`] });
    play(g, "e1");
    choose(g, ...(targets(g).includes(id) ? [id] : []));
    finish(g);
    return trash(g, "p1").includes(id);
  };
  it("active, keeps Minks Characters of cost 3 or less from a K.O. by effects", () => {
    expect([shoot("a"), shoot("b")]).toEqual([false, false]);
  });
  it("does not protect itself, a cost of 4, or other types", () => {
    expect([shoot("k"), shoot("c"), shoot("d")]).toEqual([true, true, true]);
  });
  it("protects nobody while rested", () => {
    expect(shoot("a", ["k:OP08-029!", "a:OP08-035"])).toBe(true);
  });
  it("counts a cost lowered to 3 or less", () => {
    const g = set({ turn: "p2", mine: ["k:OP08-029", `c:${B4}`], foeHand: [`h:${HINA}`, `e1:${KO}`] });
    play(g, "h");
    take(g, "c");
    play(g, "e1");
    if (targets(g).includes("c")) take(g, "c");
    finish(g);
    expect(board(g, "p1")).toContain("c");
  });
  it("protects from its own player's effects too, even when a K.O. is the price", () => {
    const g = set({ mine: ["z:OP05-087", "k:OP08-029", "a:OP08-035"], don: { on: { z: 1 } }, theirs: [`x:${C4}`] });
    attack(g, "z", FOE);
    accept(g);
    if (targets(g).includes("a")) take(g, "a");
    expect([board(g, "p1"), offers(g), cost(g.state, "p2", "x")]).toEqual([["z", "k", "a"], [], 4]);
  });
  it("still protects when it is K.O.'d at the same time, in a K.O. of everybody", () => {
    for (const own of [["a:OP08-035", "k:OP08-029"], ["k:OP08-029", "a:OP08-035"]]) {
      const g = set({ turn: "p2", mine: own, theirs: ["z:OP08-119"] });
      attack(g, "z", ME);
      accept(g);
      pay(g, 10);
      finish(g);
      expect(board(g, "p1")).toEqual(["a"]);
    }
  });
  it("still protects when it is chosen first in a K.O. of two", () => {
    for (const picks of [["a", "k"], ["k", "a"]]) {
      const g = set({ turn: "p2", foe: "OP11-062", mine: ["k:OP08-029", "a:OP08-035"], foeHand: ["e1:OP08-077"] });
      play(g, "e1");
      accept(g);
      pay(g, 2);
      choose(g, ...picks.filter((id) => targets(g).includes(id)));
      finish(g);
      expect(board(g, "p1")).toEqual(["a"]);
    }
  });
  it("does not stop a battle K.O. or a return to the hand", () => {
    const g = set({ turn: "p2", mine: ["k:OP08-029", "b:OP08-024!", "a:OP08-035"], theirs: [`x:${C5}`], foeHand: ["e1:OP09-058"] });
    play(g, "e1");
    take(g, "a");
    beat(g, "x", "b");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["a"], ["b"]]);
  });
});

describe("OP08-031 Miyagi", () => {
  const go = (mine: string[]) => {
    const g = set({ hand: ["k:OP08-031"], mine, theirs: ["x:OP08-027!"] });
    play(g, "k");
    return g;
  };
  it("sets one Minks Character of cost 2 or less as active", () => {
    const g = go(["a:OP08-035!", "b:OP08-027!", "c:OP08-024!", `d:${base}!`]);
    expect(targets(g).filter((id) => id !== "k")).toEqual(["a", "b"]);
    take(g, "a");
    expect([isRested(g, "p1", "a"), isRested(g, "p1", "b"), canAttack(g, "a"), offers(g)]).toEqual([false, true, true, []]);
  });
  it("may choose nobody, and needs no Minks Leader", () => {
    const g = go(["a:OP08-035!", "b:OP08-027!"]);
    decline(g);
    expect([isRested(g, "p1", "a"), isRested(g, "p1", "b")]).toEqual([true, true]);
  });
});

describe("OP08-033 Roddy", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: MINKS, hand: ["k:OP08-033"], ...tired, ...t });
    play(g, "k");
    return g;
  };
  it("against seven rested cards, K.O.s a rested Character of cost 2 or less", () => {
    const g = go({ theirs: [`a:${C2}!`, `b:${C3}!`, `c:${base}`] });
    choose(g, ...targets(g).filter((id) => id === "a"));
    expect([trash(g, "p2").filter((id) => id !== "a"), board(g, "p2")]).toEqual([[], ["b", "c"]]);
  });
  it("offers only rested ones of cost 2 or less, and may choose nobody", () => {
    const g = go({ theirs: [`a:${C2}!`, `b:${C3}!`, `c:${base}`, `d:${C1}!`] });
    expect(targets(g)).toEqual(["a", "d"]);
    decline(g);
    expect(board(g, "p2").length).toBe(4);
  });
  it("does nothing with six rested cards, or under a Leader of another type", () => {
    expect(offers(go({ foeDon: { active: 5, rested: 2 } }))).toEqual([]);
    expect(offers(go({ lead: "FIX-LEADER-R" }))).toEqual([]);
  });
});
