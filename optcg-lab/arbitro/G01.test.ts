// Referee tests, batch G01: the most played Leaders. Written from the official texts, FAQs and Comprehensive Rules only.
import { describe, expect, it } from "vitest";
import { validateDeck } from "@one-piece-sim/decks";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character as ch, type Game } from "../support/index.js";
import { allDon, attack, cost, offers, power, take } from "./table.js";
import {
  accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canDecline, canPlay, canTrigger, cards, choose, counterEvent, deck,
  decline, dons, finish, hand, isRested, life, lifeOf, noDefense, play, rested, strike, targets, toCounter, trash, trigger, untilTurn,
} from "./C-help.js";
import { accept as yesToAll, agree } from "./b-kit.js";

const L1 = "p1-leader";
const L2 = "p2-leader";
/** p1 plays the Leader under test. */
const lead = (leader: string, turn: PlayerId = "p1") => bare(turn).withLeader("p1", leader);
/** Pays an optional cost with these cards, then chooses these. */
const yes = (g: Game, ...picks: string[]) => { accept(g); choose(g, ...picks); };
const use = (g: Game, ...picks: string[]) => { activate(g, L1); yes(g, ...picks); };
const pw = (g: Game, p: PlayerId, id: string) => power(g.state, p, id);
/** A Character played this turn. */
const fresh = (id: string, card: string, turn = 11) => ch(id, card, { playedTurn: turn } as never);
const donDeck = (g: Game, p: PlayerId = "p1") => g.state.players[p].donDeck.length;
const given = (g: Game, id: string, p: PlayerId = "p1") => g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon!.length;
const leaderRested = (g: Game, p: PlayerId = "p1") => g.state.players[p].leaderRested;
const top = (p: PlayerId, n = 1) => `${p}-deck-${n}`;

describe("OP09-062 Nico Robin", () => {
  const robin = () => lead("OP09-062");
  it("trashes the Life card it hits, without its [Trigger]", () => {
    const g = robin().withLife("p2", lifeOf("p2", 3, "t:OP17-107")).build();
    strike(g, L1, L2);
    expect(canTrigger(g)).toBe(false);
    expect(trash(g, "p2")).toEqual(["t"]);
    expect(hand(g, "p2")).toEqual([]);
    expect(life(g, "p2")).toHaveLength(2);
  });
  it("attacking, trades a [Trigger] card for one rested DON!!", () => {
    const g = dons(robin().withHand("p1", cards("t:OP17-107", "e:OP05-116", "n:FIX-001")), "p1", { active: 5 }).build();
    attack(g, L1, L2);
    accept(g);
    expect(targets(g)).toEqual(["e", "t"]);
    take(g, "e");
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([5, 1, 4]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("may decline", () => {
    const g = dons(robin().withHand("p1", cards("t:OP17-107")), "p1", { active: 5 }).build();
    attack(g, L1, L2);
    decline(g);
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(donDeck(g)).toBe(5);
  });
  it("asks nothing without a [Trigger] card in hand", () => {
    const g = dons(robin().withHand("p1", cards("n:FIX-001")), "p1", { active: 5 }).build();
    attack(g, L1, L2);
    expect(offers(g)).toEqual([]);
    expect(donDeck(g)).toBe(5);
  });
  it("does nothing when a Character attacks", () => {
    const g = dons(robin().withBoard("p1", [ch("a", "FIX-001")]).withHand("p1", cards("t:OP17-107")), "p1", { active: 5 }).build();
    attack(g, "a", L2);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP09-081 Marshall.D.Teach", () => {
  const teach = (turn: PlayerId = "p1") => lead("OP09-081", turn);
  it("silences its owner's [On Play], not the opponent's", () => {
    const g = teach().withHand("p1", cards("k:OP07-054")).withHand("p2", cards("q:OP07-054")).build();
    play(g, "k");
    expect(hand(g, "p1")).toEqual([]);
    g.pass();
    play(g, "q");
    expect(hand(g, "p2")).toEqual([top("p2"), top("p2", 2)]);
  });
  it("leaves its owner's other effects alone", () => {
    const g = teach().withBoard("p1", [ch("k", "OP12-090")]).withBoard("p2", [ch("x", "OP05-044")]).build();
    attack(g, "k", L2);
    yes(g, "x");
    expect(cost(g.state, "p2", "x")).toBe(6);
  });
  it("trashing a card, silences the opponent's [On Play] through their next turn only", () => {
    const g = teach().withHand("p1", cards("h:FIX-001")).withHand("p2", cards("q:OP07-054", "r:OP07-054")).build();
    use(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    g.pass();
    play(g, "q");
    expect(hand(g, "p2")).toEqual(["r", top("p2")]);
    untilTurn(g, 14);
    play(g, "r");
    expect(hand(g, "p2")).toEqual([top("p2"), top("p2", 2), top("p2", 3)]);
  });
  it("does not silence the opponent's [When Attacking]", () => {
    const g = teach().withHand("p1", cards("h:FIX-001")).withBoard("p1", [ch("x", "OP05-044")]).withBoard("p2", [ch("k", "OP12-090")]).build();
    use(g, "h");
    g.pass();
    attack(g, "k", L1);
    yes(g, "x");
    expect(cost(g.state, "p1", "x")).toBe(6);
  });
  it("needs a card in hand, and can be used again in the same turn", () => {
    const none = teach().build();
    expect(canActivate(none, L1)).toBe(false);
    const g = teach().withHand("p1", cards("a:FIX-001", "b:FIX-001")).build();
    use(g, "a");
    expect(canActivate(g, L1)).toBe(true);
  });
  it("empties a [Trigger] that uses the [On Play]: the card is just trashed", () => {
    const g = teach().withHand("p1", cards("h:FIX-001")).withBoard("p1", [ch("x", "FIX-001")]).withHand("p2", cards("d:OP17-107")).withLife("p2", lifeOf("p2", 3, "n:OP08-106")).build();
    use(g, "h");
    strike(g, L1, L2);
    expect(canTrigger(g)).toBe(true);
    trigger(g);
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p2")).toEqual(["n"]);
    expect(board(g, "p1")).toEqual(["x"]);
  });
  it("a silenced Character still counts as having an [On Play]", () => {
    const g = teach().withLeader("p2", "PRB01-001").withHand("p1", cards("h:FIX-001")).withHand("p2", cards("q:OP07-054", "f:FIX-001")).build();
    use(g, "h");
    g.pass();
    play(g, "q");
    play(g, "f");
    activate(g, L2);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["f"]);
      take(g, "f");
    }
    expect([canAttack(g, "q"), canAttack(g, "f")]).toEqual([false, true]);
  });
});

describe("OP13-004 Sabo", () => {
  const sabo = (turn: PlayerId = "p1") => lead("OP13-004", turn);
  it.each([[3, 5000], [4, 4000], [5, 4000]])("with %i Life has %i power, on both turns", (n, p) => {
    for (const turn of ["p1", "p2"] as const) expect(pw(sabo(turn).withLife("p1", lifeOf("p1", n)).build(), "p1", L1)).toBe(p);
  });
  const crew = (big: string, leader = 1, turn: PlayerId = "p1") =>
    dons(sabo(turn).withBoard("p1", [ch("b", big), ch("s", "FIX-001")]).withBoard("p2", [ch("o", "FIX-001")]), "p1", { active: 3, leader }).build();
  it("with a DON!! and a cost of 8, strengthens the whole side", () => {
    const g = crew("OP05-044");
    expect([pw(g, "p1", L1), pw(g, "p1", "b"), pw(g, "p1", "s")]).toEqual([7000, 11000, 3000]);
    expect([pw(g, "p2", L2), pw(g, "p2", "o")]).toEqual([5000, 2000]);
  });
  it("does it on the opponent's turn too", () => {
    const g = crew("OP05-044", 1, "p2");
    expect([pw(g, "p1", L1), pw(g, "p1", "b"), pw(g, "p1", "s")]).toEqual([6000, 11000, 3000]);
  });
  it("needs the DON!!, and a cost of 8", () => {
    expect(pw(crew("OP05-044", 0), "p1", "s")).toBe(2000);
    expect(pw(crew("EB02-043"), "p1", "s")).toBe(2000);
  });
  it("counts the cost as it is now", () => {
    expect(pw(crew("OP17-089"), "p1", "s")).toBe(3000);
  });
  it("does not look at the opponent's Characters", () => {
    const g = dons(sabo().withBoard("p1", [ch("s", "FIX-001")]).withBoard("p2", [ch("o", "OP05-044")]), "p1", { leader: 1 }).build();
    expect(pw(g, "p1", "s")).toBe(2000);
  });
});

describe("OP14-079 Crocodile", () => {
  const croc = () => lead("OP14-079").withBoard("p1", [ch("b", "ST38-014"), ch("f", "OP09-055"), ch("n", "FIX-001")]).withBoard("p2", [ch("x", "OP05-044", { rested: true }), ch("y", "FIX-001")]);
  it("its owner's effects cannot K.O. or bounce the opponent's Characters", () => {
    const g = croc().withHand("p1", cards("ko:OP05-116", "up:OP09-058")).build();
    for (const e of ["ko", "up"]) {
      play(g, e);
      if (offers(g).includes("y")) take(g, "y");
      finish(g);
    }
    expect(board(g, "p2")).toEqual(["x", "y"]);
  });
  it("does not protect them in battle, nor its own side from its effects", () => {
    const g = lead("OP14-079").withBoard("p1", [ch("a", "P-041"), ch("m", "FIX-001")]).withBoard("p2", [ch("x", "OP05-044", { rested: true })]).withHand("p1", cards("up:OP18-057")).build();
    strike(g, "a", "x");
    expect(trash(g, "p2")).toEqual(["x"]);
    play(g, "up");
    accept(g);
    choose(g, "m");
    expect(hand(g, "p1")).toEqual(["m"]);
  });
  it("K.O.s a Baroque Works, former ones included, for -10 cost and two cards off the deck", () => {
    const g = croc().build();
    activate(g, L1);
    accept(g);
    expect(targets(g)).toEqual(["b", "f"]);
    take(g, "f");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(cost(g.state, "p2", "x")).toBe(0);
    accept(g);
    expect(trash(g, "p1").sort()).toEqual(["f", top("p1"), top("p1", 2)].sort());
    expect(canActivate(g, L1)).toBe(false);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "x")).toBe(8);
  });
  it("may choose no Character, and may keep the deck", () => {
    const g = croc().build();
    use(g, "b");
    decline(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(cost(g.state, "p2", "x")).toBe(8);
  });
  it("cannot be used without a Baroque Works Character", () => {
    const g = lead("OP14-079").withBoard("p1", [ch("n", "FIX-001")]).withBoard("p2", [ch("x", "OP05-044")]).build();
    expect(canActivate(g, L1)).toBe(false);
  });
  it("the [On K.O.] of the paid Character comes after the whole effect", () => {
    const g = lead("OP14-079").withBoard("p1", [ch("z", "ST38-006")]).withBoard("p2", [ch("x", "OP05-044")]).build();
    use(g, "z", "x");
    accept(g);
    expect(trash(g, "p1")).toEqual(["z", top("p1"), top("p1", 2)]);
    expect(hand(g, "p1")).toEqual([top("p1", 3), top("p1", 4)]);
  });
});

describe("OP16-001 Portgas.D.Ace", () => {
  const ace = () => lead("OP16-001").withBoard("p1", [fresh("wb8", "OP16-004"), fresh("ally", "OP16-016"), fresh("lu", "P-110"), fresh("wb7", "OP13-049"), fresh("no", "EB02-004")]);
  /** The engine asks first which of the two kinds is meant. */
  const kind = (g: Game, k: "luffy" | "whitebeard") => {
    activate(g, L1);
    if (offers(g).includes(k)) take(g, k);
  };
  it("offers Luffy, or Whitebeard Pirates and allies from 8000 power", () => {
    const g = ace().build();
    kind(g, "whitebeard");
    expect(targets(g)).toEqual(["ally", "wb8"]);
    expect(canDecline(g)).toBe(true);
    const h = ace().build();
    kind(h, "luffy");
    choose(h, "lu");
    expect(canAttack(h, "lu", L2)).toBe(true);
  });
  it("one of them can attack at once, Leader included; once per turn", () => {
    const g = ace().build();
    expect(canAttack(g, "wb8")).toBe(false);
    kind(g, "whitebeard");
    take(g, "wb8");
    expect(["wb8", "ally", "lu"].map((id) => canAttack(g, id, L2))).toEqual([true, false, false]);
    expect(offers(g)).toEqual([]);
    expect(canActivate(g, L1)).toBe(false);
  });
  it("asks 8000 power of Luffy as well", () => {
    // The Japanese official text puts the power before both kinds.
    const g = lead("OP16-001").withBoard("p1", [fresh("low", "P-022"), fresh("lu", "P-110")]).build();
    kind(g, "luffy");
    expect(targets(g)).not.toContain("low");
  });
  it("counts the power a DON!! gives", () => {
    const g = dons(lead("OP16-001").withBoard("p1", [fresh("wb7", "OP13-049")]), "p1", { on: { wb7: 1 } }).build();
    kind(g, "whitebeard");
    choose(g, "wb7");
    expect(canAttack(g, "wb7")).toBe(true);
  });
  it("gives nothing at 7000", () => {
    const g = lead("OP16-001").withBoard("p1", [fresh("wb7", "OP13-049")]).build();
    if (canActivate(g, L1)) kind(g, "whitebeard");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(canAttack(g, "wb7")).toBe(false);
  });
});

describe("OP17-020 Shanks", () => {
  const shanks = () => lead("OP17-020").withBoard("p2", [ch("x", "FIX-001", { rested: true }), ch("y", "FIX-002", { rested: true }), ch("z", "FIX-001")]);
  const payDon = (g: Game) => {
    activate(g, L1);
    accept(g);
    const don = offers(g).find((o) => /don/i.test(o));
    if (don) take(g, don);
  };
  it("resting a DON!! with an empty hand, freezes one rested Character for one Refresh Phase", () => {
    const g = shanks().build();
    payDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(canActivate(g, L1)).toBe(false);
    untilTurn(g, 12);
    expect([isRested(g, "p2", "x"), isRested(g, "p2", "y")]).toEqual([true, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "x")).toBe(false);
  });
  it("can be paid with a card instead, when no DON!! is active", () => {
    const g = dons(shanks().withHand("p1", cards("h:FIX-001")), "p1", { rested: 5 }).build();
    activate(g, L1);
    accept(g);
    if (offers(g).includes("hand")) take(g, "hand");
    if (offers(g).includes("h")) take(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    choose(g, "y");
    untilTurn(g, 12);
    expect([isRested(g, "p2", "x"), isRested(g, "p2", "y")]).toEqual([false, true]);
  });
  it("leaves the choice between the two payments", () => {
    const g = shanks().withHand("p1", cards("h:FIX-001")).build();
    payDon(g);
    expect([hand(g, "p1").length, rested(g, "p1")]).toEqual([1, 1]);
  });
  it("cannot be used with neither a card nor an active DON!!", () => {
    expect(canActivate(dons(shanks(), "p1", { rested: 5 }).build(), L1)).toBe(false);
  });
  it("may freeze nobody", () => {
    const g = shanks().build();
    payDon(g);
    decline(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "x")).toBe(false);
  });
});

describe("OP17-058 Kaido", () => {
  const kaido = (turn: PlayerId = "p1") => lead("OP17-058", turn).withBoard("p2", [ch("x", "OP05-044"), ch("y", "OP08-048")]);
  const payOne = (g: Game) => {
    accept(g);
    const don = offers(g).find((o) => /don/i.test(o) && !["done"].includes(o));
    if (don) take(g, don);
  };
  it("attacking, returns a DON!! to weaken an opponent's Character this turn", () => {
    const g = kaido().build();
    attack(g, L1, L2);
    payOne(g);
    expect(donDeck(g)).toBe(1);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(pw(g, "p2", "x")).toBe(8000);
    noDefense(g);
    expect(pw(g, "p2", "x")).toBe(8000);
    untilTurn(g, 12);
    expect(pw(g, "p2", "x")).toBe(10000);
  });
  it("on the opponent's attack, can weaken the attacker; then not again that turn", () => {
    const g = kaido("p2").build();
    attack(g, "y", L1);
    payOne(g);
    take(g, "y");
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    attack(g, "x", L1);
    expect(offers(g)).toEqual([]);
  });
  it("declined on one attack, is still there for the next", () => {
    const g = kaido("p2").build();
    attack(g, "y", L1);
    decline(g);
    expect(donDeck(g)).toBe(0);
    noDefense(g);
    attack(g, "x", L1);
    expect(offers(g).length).toBeGreaterThan(0);
  });
  it("asks nothing with no DON!! on the field", () => {
    const g = dons(kaido(), "p1", {}).build();
    attack(g, L1, L2);
    expect(offers(g)).toEqual([]);
  });
  it("can be paid with the DON!! given to the Leader itself", () => {
    const g = dons(kaido(), "p1", { leader: 1 }).build();
    attack(g, L1, L2);
    payOne(g);
    choose(g, "x");
    expect([pw(g, "p1", L1), pw(g, "p2", "x"), donDeck(g)]).toEqual([5000, 8000, 10]);
  });
});

describe("OP17-079 Monkey.D.Luffy", () => {
  const luffy = (...own: Parameters<ReturnType<typeof bare>["withBoard"]>[1]) => lead("OP17-079", "p2").withBoard("p1", own);
  it("a cost of 12 or more blocks, 10 does not", () => {
    const g = luffy(ch("s", "OP17-089"), ch("ten", "P-041"), ch("r", "OP17-089", { rested: true })).build();
    attack(g, L2, L1);
    expect(["s", "ten", "r"].map((id) => canBlock(g, id))).toEqual([true, false, false]);
    block(g, "s");
    expect(g.state.activeAttack!.targetInstanceId).toBe("s");
  });
  it("exactly 12 blocks, and the cost is the current one", () => {
    const g = luffy(ch("s", "OP17-081"), ch("r", "OP17-094")).withBoard("p2", [ch("k", "OP12-090"), ch("k2", "OP12-090")]).build();
    attack(g, "k", L1);
    yes(g, "s");
    expect(cost(g.state, "p1", "s")).toBe(12);
    expect(canBlock(g, "s")).toBe(true);
    noDefense(g);
    attack(g, "k2", L1);
    yes(g, "r");
    expect(cost(g.state, "p1", "r")).toBe(11);
    expect([canBlock(g, "s"), canBlock(g, "r")]).toEqual([true, false]);
  });
  it("gives nothing to the opponent's Characters", () => {
    const g = lead("OP17-079").withBoard("p2", [ch("s", "OP17-089")]).build();
    attack(g, L1, L2);
    expect(canBlock(g, "s")).toBe(false);
  });
  it("a Character whose own cost bonus is negated loses it", () => {
    const g = luffy(ch("d", "OP17-085")).withLeader("p2", "OP09-081").withHand("p2", cards("bh:OP09-098")).build();
    play(g, "bh");
    choose(g, "d");
    expect(cost(g.state, "p1", "d")).toBe(5);
    attack(g, L2, L1);
    expect(canBlock(g, "d")).toBe(false);
  });
});

describe("ST21-001 Monkey.D.Luffy", () => {
  const luffy = (split: Parameters<typeof dons>[2]) => dons(lead("ST21-001").withBoard("p1", [ch("a", "FIX-001"), ch("b", "FIX-002")]).withBoard("p2", [ch("o", "FIX-001")]), "p1", split).build();
  it("gives two rested DON!! to one Character, once per turn", () => {
    const g = luffy({ active: 3, rested: 3, leader: 1 });
    activate(g, L1);
    allDon(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    allDon(g);
    expect([given(g, "a"), given(g, "b"), rested(g, "p1"), active(g, "p1")]).toEqual([2, 0, 1, 3]);
    expect(pw(g, "p1", "a")).toBe(4000);
    expect(canActivate(g, L1)).toBe(false);
  });
  it("gives just one when only one is rested", () => {
    const g = luffy({ active: 3, rested: 1, leader: 1 });
    activate(g, L1);
    allDon(g);
    choose(g, "b");
    allDon(g);
    expect([given(g, "b"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 0, 3]);
  });
  it("needs a DON!! on the Leader", () => {
    expect(canActivate(luffy({ active: 3, rested: 3 }), L1)).toBe(false);
  });
  it("never uses active DON!!", () => {
    const g = luffy({ active: 3, leader: 1 });
    if (canActivate(g, L1)) { activate(g, L1); allDon(g); choose(g, "a"); finish(g); }
    expect([given(g, "a"), active(g, "p1")]).toEqual([0, 3]);
  });
});

describe("ST30-001 Luffy & Ace", () => {
  const duo = (turn: PlayerId, ...own: Parameters<ReturnType<typeof bare>["withBoard"]>[1]) => lead("ST30-001", turn).withBoard("p1", own);
  it("loses 2000 with a base power of 7000, on both turns", () => {
    for (const turn of ["p1", "p2"] as const) {
      expect(pw(duo(turn, ch("a", "OP09-055")).build(), "p1", L1)).toBe(4000);
      expect(pw(duo(turn, ch("a", "ST30-005")).build(), "p1", L1)).toBe(6000);
      expect(pw(duo(turn).build(), "p1", L1)).toBe(6000);
    }
  });
  it("looks at base power, and only at its own side", () => {
    const g = dons(duo("p1", ch("a", "ST30-005")).withBoard("p2", [ch("o", "OP05-044")]), "p1", { on: { a: 2 } }).build();
    expect(pw(g, "p1", "a")).toBe(8000);
    expect(pw(g, "p1", L1)).toBe(6000);
  });
  it("on the opponent's turn its Ace and Luffy gain 3000, nobody else", () => {
    const g = duo("p2", ch("ace", "ST22-010"), ch("lu", "P-022"), ch("j", "ST30-005")).withBoard("p2", [ch("ace2", "ST22-010")]).build();
    expect(["ace", "lu", "j", L1].map((id) => pw(g, "p1", id))).toEqual([9000, 9000, 6000, 6000]);
    expect(pw(g, "p2", "ace2")).toBe(6000);
  });
  it("not on its own turn", () => {
    expect(pw(duo("p1", ch("ace", "ST22-010")).build(), "p1", "ace")).toBe(6000);
  });
});

describe("ST38-001 Mr.0(Crocodile)", () => {
  const croc = () => lead("ST38-001");
  it("attacking, trades a card for a card", () => {
    const g = croc().withHand("p1", cards("h:FIX-001", "i:FIX-002")).build();
    attack(g, L1, L2);
    yes(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(hand(g, "p1")).toEqual(["i", top("p1")]);
  });
  it("may decline, and needs a card in hand", () => {
    const g = croc().withHand("p1", cards("h:FIX-001")).build();
    attack(g, L1, L2);
    decline(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    const none = croc().build();
    attack(none, L1, L2);
    expect(offers(none)).toEqual([]);
    expect(hand(none, "p1")).toEqual([]);
  });
  it("K.O.s a Baroque Works with a base cost of 3 or more to draw, once per turn", () => {
    const g = croc().withBoard("p1", [ch("three", "ST38-011"), ch("two", "ST30-014"), ch("former", "OP09-055"), ch("no", "FIX-002")]).build();
    activate(g, L1);
    accept(g);
    expect(targets(g)).toEqual(["former", "three"]);
    take(g, "former");
    expect(trash(g, "p1")).toEqual(["former"]);
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(canActivate(g, L1)).toBe(false);
  });
  it("cannot be used with only a base cost of 2, or another type", () => {
    expect(canActivate(croc().withBoard("p1", [ch("two", "ST30-014"), ch("no", "OP05-044")]).build(), L1)).toBe(false);
  });
  it.each([[4, 5], [3, 5]])("draws before the [On K.O.]: %i cards in hand become %i", (before, after) => {
    const g = croc().withBoard("p1", [ch("m", "ST38-007")]).withHand("p1", cards(...Array.from({ length: before }, (_, i) => `h${i}:FIX-001`))).build();
    use(g, "m");
    finish(g);
    expect(hand(g, "p1")).toHaveLength(after);
  });
});

/** "Instead": the engine spells the offer in two ways, for battles and for effects. */
const rescue = (g: Game) => offers(g).find((o) => /^(replace|mechanic:)/.test(o));
const mayReplace = (g: Game) => rescue(g) !== undefined;
const replaceIt = (g: Game) => take(g, rescue(g)!);
const refuseReplacement = (g: Game) => {
  expect(mayReplace(g)).toBe(true);
  take(g, offers(g).find((o) => o !== rescue(g))!);
};
/** p2 attacks p1's Leader, with its own Leader or a Character, and nobody defends. */
const hit = (g: Game, attacker = L2) => strike(g, attacker, L1);

describe("OP05-098 Enel", () => {
  const enel = (life1: number, turn: PlayerId = "p2") => lead("OP05-098", turn).withLife("p1", lifeOf("p1", life1)).withHand("p1", cards("h:FIX-002")).withBoard("p2", [ch("a", "OP05-044")]);
  it("losing the last Life, adds one from the deck and trashes a card of its choice", () => {
    const g = enel(1).build();
    hit(g);
    expect(life(g, "p1")).toEqual([top("p1")]);
    expect(targets(g)).toEqual(["h", "p1-l-1"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(hand(g, "p1")).toEqual(["p1-l-1"]);
  });
  it("does nothing while a Life card is left", () => {
    const g = enel(2).build();
    hit(g);
    expect(life(g, "p1")).toHaveLength(1);
    expect(deck(g, "p1")).toHaveLength(20);
    expect(hand(g, "p1")).toEqual(["h", "p1-l-1"]);
  });
  it("works once per turn", () => {
    const g = enel(1).build();
    hit(g);
    take(g, "h");
    hit(g, "a");
    expect(life(g, "p1")).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(19);
  });
  it("does nothing on its owner's turn", () => {
    const g = enel(1, "p1").withHand("p1", cards("k:OP09-075")).build();
    play(g, "k");
    yesToAll(g);
    expect(life(g, "p1")).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(20);
  });
  it("resolves after a [Trigger] that already gave a Life back", () => {
    const g = enel(1).withHand("p1", cards("h:FIX-002", "i:FIX-002")).withLife("p1", cards("t:OP06-115")).build();
    hit(g);
    trigger(g);
    yesToAll(g);
    expect(life(g, "p1")).toEqual([top("p1", 2), top("p1")]);
    expect(trash(g, "p1").sort()).toEqual(["h", "i", "t"]);
  });
  it("comes after both damages of a [Double Attack]", () => {
    const g = enel(1).withBoard("p2", [ch("d", "OP09-047")]).build();
    hit(g, "d");
    expect(g.state.phase).not.toBe("finished");
    choose(g, "h");
    expect(life(g, "p1")).toEqual([top("p1")]);
  });
});

describe("OP11-001 Koby", () => {
  it("lets SWORD Characters attack Characters, not the Leader, on their first turn", () => {
    const g = lead("OP11-001").withBoard("p1", [fresh("s", "OP11-017"), fresh("n", "OP11-093"), ch("old", "OP11-017")]).withBoard("p2", [ch("x", "FIX-001", { rested: true })]).build();
    expect([canAttack(g, "s", "x"), canAttack(g, "s", L2)]).toEqual([true, false]);
    expect(canAttack(g, "n")).toBe(false);
    expect(canAttack(g, "old", L2)).toBe(true);
  });
  const siege = (own: string, trashed: number, ev = "OP09-058") =>
    lead("OP11-001", "p2").withBoard("p1", [ch("n", own)]).withTrash("p1", cards(...Array.from({ length: trashed }, (_, i) => `t${i}:FIX-001`))).withHand("p2", cards(`e:${ev}`, `f:${ev}`));
  it("puts three cards of the trash under the deck to keep a Navy Character of 7000", () => {
    const g = siege("OP06-049", 4).build();
    play(g, "e");
    choose(g, "n");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    yesToAll(g);
    expect(board(g, "p1")).toEqual(["n"]);
    expect(trash(g, "p1")).toHaveLength(1);
    expect(deck(g, "p1")).toHaveLength(23);
    expect(deck(g, "p1")[0]).toBe(top("p1"));
  });
  it("may decline", () => {
    const g = siege("OP06-049", 3).build();
    play(g, "e");
    choose(g, "n");
    refuseReplacement(g);
    expect(hand(g, "p1")).toEqual(["n"]);
    expect(trash(g, "p1")).toHaveLength(3);
  });
  it.each([["two cards in the trash", "OP06-049", 2, "OP09-058"], ["a base power of 8000", "OP12-045", 3, "OP09-058"], ["another type", "FIX-002", 3, "OP09-058"]])("cannot with %s", (_, own, n, ev) => {
    const g = siege(own, n, ev).build();
    play(g, "e");
    choose(g, "n");
    expect(mayReplace(g)).toBe(false);
    expect(hand(g, "p1")).toEqual(["n"]);
  });
  it("does not save from battle", () => {
    const g = siege("OP06-049", 3).withBoard("p1", [ch("n", "OP06-049", { rested: true })]).withBoard("p2", [ch("a", "OP05-044")]).build();
    strike(g, "a", "n");
    expect(trash(g, "p1")).toContain("n");
  });
  it("saves two removed together for three cards, and only once per turn", () => {
    const g = siege("OP11-013", 6).withBoard("p1", [ch("n", "OP11-013"), ch("m", "OP11-013")]).withHand("p2", cards("r:OP17-016", "s:OP17-016")).build();
    play(g, "r");
    choose(g, "n", "m");
    for (let i = 0; i < 3 && mayReplace(g); i += 1) replaceIt(g);
    yesToAll(g);
    expect(board(g, "p1")).toEqual(["n", "m"]);
    expect(trash(g, "p1")).toHaveLength(3);
    play(g, "s");
    choose(g, "n");
    decline(g);
    expect(mayReplace(g)).toBe(false);
    expect(board(g, "p1")).toEqual(["m"]);
  });
});

describe("OP16-022 Monkey.D.Luffy", () => {
  const luffy = (own: string[], restedDon = 5) => dons(lead("OP16-022").withBoard("p1", own.map((n, i) => ch(`c${i}`, n))), "p1", { active: 1, rested: restedDon }).build();
  it("sets two DON!! active with only Impel Down Characters, once per turn", () => {
    const g = luffy(["ST30-013", "OP11-064"]);
    activate(g, L1);
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 3]);
    expect(canActivate(g, L1)).toBe(false);
  });
  it("sets the only rested one", () => {
    const g = luffy(["ST30-013"], 1);
    activate(g, L1);
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 0]);
  });
  it.each([["no Character", []], ["one Character of another type", ["ST30-013", "FIX-001"]]] as [string, string[]][])("does nothing with %s", (_, own) => {
    const g = luffy(own);
    if (canActivate(g, L1)) { activate(g, L1); allDon(g); finish(g); }
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 5]);
  });
  it("does not mind the opponent's Characters", () => {
    const g = dons(lead("OP16-022").withBoard("p1", [ch("c", "ST30-013")]).withBoard("p2", [ch("o", "FIX-001")]), "p1", { rested: 2 }).build();
    activate(g, L1);
    allDon(g);
    expect(active(g, "p1")).toBe(2);
  });
});

describe("OP16-079 Yamato", () => {
  const yamato = (leader = "OP16-079") => lead(leader).withHand("p1", cards("m:OP16-085", "w:EB01-018")).withTrash("p1", cards("k:OP12-025"));
  it("a Land of Wano Character played from the trash can attack at once, Leader included", () => {
    const g = yamato().build();
    play(g, "m");
    choose(g, "k");
    const k = g.state.players.p1.board.find((c) => c.cardNumber === "OP12-025")!.instanceId;
    expect(canAttack(g, k, L2)).toBe(true);
    expect(canAttack(g, "m")).toBe(false);
  });
  it("one played from the hand cannot", () => {
    const g = yamato().build();
    play(g, "w");
    expect(canAttack(g, "w")).toBe(false);
  });
  it("another type played from the trash cannot", () => {
    const g = lead("OP16-079").withHand("p1", cards("o:OP09-085")).withTrash("p1", cards("k:OP14-102")).build();
    play(g, "o");
    choose(g, "k");
    const k = g.state.players.p1.board.find((c) => c.cardNumber === "OP14-102")!;
    (k as { rested: boolean }).rested = false;
    expect(canAttack(g, k.instanceId)).toBe(false);
  });
  it("another Leader gives nothing", () => {
    const g = yamato("FIX-LEADER-R").build();
    play(g, "m");
    choose(g, "k");
    expect(canAttack(g, g.state.players.p1.board.find((c) => c.cardNumber === "OP12-025")!.instanceId)).toBe(false);
  });
});

describe("OP14-041 Boa Hancock", () => {
  const boa = (turn: PlayerId = "p2") => lead("OP14-041", turn);
  it("draws for a Character played on the opponent's turn, without a choice", () => {
    const g = boa().withLife("p1", lifeOf("p1", 3, "d:OP17-107")).build();
    hit(g);
    trigger(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toHaveLength(1);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("draws once for each of three played together", () => {
    const g = boa().withLife("p1", lifeOf("p1", 2, "d:OP16-105")).withTrash("p1", cards("a:OP14-100", "b:OP14-110", "c:ST12-005")).build();
    hit(g);
    trigger(g);
    yesToAll(g);
    expect(board(g, "p1")).toHaveLength(3);
    expect(hand(g, "p1")).toHaveLength(3);
  });
  it("does not draw on its owner's turn, nor for the opponent's Characters", () => {
    const g = boa("p1").withHand("p1", cards("h:FIX-001")).withHand("p2", cards("i:FIX-001")).build();
    play(g, "h");
    expect(hand(g, "p1")).toEqual([]);
    g.pass();
    play(g, "i");
    expect(hand(g, "p1")).toEqual([]);
  });
  const fall = (own: string, leader = 1) => dons(boa().withBoard("p1", [ch("k", own, { rested: true }), ch("l", "OP08-048", { rested: true })]).withBoard("p2", [ch("a", "OP05-044"), ch("b", "OP05-044")]), "p1", { leader }).build();
  it("with a DON!!, a K.O.'d Kuja or Amazon Lily of 5000 or more sends a Life of the opponent to their hand, once per turn", () => {
    const g = fall("OP13-051");
    strike(g, "a", "k");
    yesToAll(g);
    expect(life(g, "p2")).toHaveLength(2);
    expect(hand(g, "p2")).toEqual(["p2-life-1"]);
    strike(g, "b", "l");
    yesToAll(g);
    expect(life(g, "p2")).toHaveLength(2);
  });
  it.each([["a base power of 4000", "OP08-041", 1], ["another type", "OP06-049", 1], ["no DON!!", "OP08-048", 0]] as const)("nothing with %s", (_, own, don) => {
    const g = fall(own, don);
    strike(g, "a", "k");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("works on its own turn, and for a K.O. by an effect", () => {
    const g = dons(boa("p1").withBoard("p1", [ch("k", "OP08-048"), ch("z", "OP05-087")]), "p1", { leader: 1, on: { z: 1 } }).build();
    attack(g, "z", L2);
    yes(g, "k");
    yesToAll(g);
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(hand(g, "p2")).toEqual(["p2-life-1"]);
  });
  it("may take no Life card at all", () => {
    const g = fall("OP08-048");
    strike(g, "a", "k");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p2")).toHaveLength(3);
  });
});

describe("EB03-001 Nefeltari Vivi", () => {
  const vivi = (turn: PlayerId = "p1") => lead("EB03-001", turn);
  const siege = (own: string, ...held: string[]) => vivi("p2").withBoard("p1", [ch("k", own, { rested: true }), ch("l", "OP08-048", { rested: true })]).withHand("p1", cards(...held)).withBoard("p2", [ch("a", "OP05-044"), ch("b", "OP05-044")]);
  it("trashes a card to save a Character of base cost 4, once per turn", () => {
    const g = siege("ST30-013", "h:FIX-001", "i:FIX-001").build();
    strike(g, "a", "k");
    replaceIt(g);
    choose(g, "h");
    expect(board(g, "p1")).toEqual(["k", "l"]);
    expect(trash(g, "p1")).toEqual(["h"]);
    strike(g, "b", "l");
    expect(mayReplace(g)).toBe(false);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("saves from a K.O. by effect, not from a return to the hand", () => {
    const g = siege("ST30-013", "h:FIX-001").withHand("p2", cards("up:OP09-058", "ko:OP12-038")).build();
    play(g, "up");
    choose(g, "l");
    expect(mayReplace(g)).toBe(false);
    expect(hand(g, "p1")).toContain("l");
    play(g, "ko");
    accept(g);
    choose(g, "k");
    if (!mayReplace(g)) finish(g);
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    choose(g, "h");
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it.each([["a base cost of 3", "OP13-051", ["h:FIX-001"]], ["an empty hand", "ST30-013", []]] as [string, string, string[]][])("cannot with %s", (_, own, held) => {
    const g = siege(own, ...held).build();
    strike(g, "a", "k");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toContain("k");
  });
  it("may decline", () => {
    const g = siege("ST30-013", "h:FIX-001").build();
    strike(g, "a", "k");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["k"]);
  });
  const field = () => vivi().withBoard("p1", [fresh("f", "FIX-001"), fresh("w", "OP12-090")]).withBoard("p2", [ch("x", "OP05-044")]);
  it("rests itself to weaken a Character and give [Rush] to one without a [When Attacking]", () => {
    const g = field().build();
    use(g, "x");
    expect(leaderRested(g)).toBe(true);
    expect(pw(g, "p2", "x")).toBe(8000);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["f"]);
      take(g, "f");
    }
    expect([canAttack(g, "f", L2), canAttack(g, "w")]).toEqual([true, false]);
    expect(canActivate(g, L1)).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "p2", "x")).toBe(10000);
  });
  it("each half may be left out", () => {
    const g = field().build();
    activate(g, L1);
    accept(g);
    decline(g);
    take(g, "f");
    expect(pw(g, "p2", "x")).toBe(10000);
    expect(canAttack(g, "f")).toBe(true);
  });
  it("cannot be used when already rested", () => {
    expect(canActivate(field().withRestedLeader("p1").build(), L1)).toBe(false);
  });
  it("a negated [When Attacking] does not count", () => {
    const g = field().withBoard("p1", [ch("a", "OP05-044"), fresh("f", "FIX-001"), fresh("w", "OP12-090")]).withLife("p2", lifeOf("p2", 3, "t:OP09-098")).build();
    strike(g, "a", L2);
    trigger(g);
    choose(g, "w");
    use(g, "x");
    expect(targets(g)).toEqual(["a", "f", "w"]);
  });
});

describe("OP09-061 Monkey.D.Luffy", () => {
  const luffy = (turn: PlayerId = "p1") => lead("OP09-061", turn);
  it("with a DON!!, its Characters cost one more on both turns", () => {
    for (const turn of ["p1", "p2"] as const) for (const leader of [0, 1]) {
      const g = dons(luffy(turn).withBoard("p1", [ch("a", "FIX-001")]).withBoard("p2", [ch("o", "FIX-001")]), "p1", { leader }).build();
      expect([cost(g.state, "p1", "a"), cost(g.state, "p2", "o")]).toEqual([1 + leader, 1]);
    }
  });
  it("two DON!! returned together bring back one active and one rested, once per turn", () => {
    const g = dons(luffy().withHand("p1", cards("e:OP09-077", "f:OP09-077")), "p1", { active: 8 }).build();
    play(g, "e");
    agree(g, 2);
    yesToAll(g);
    // 8 active - 2 paid; the 2 rested ones return, then one active and one rested arrive.
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([7, 1, 2]);
    play(g, "f");
    agree(g, 2);
    yesToAll(g);
    expect([active(g, "p1") + rested(g, "p1"), donDeck(g)]).toEqual([6, 4]);
  });
  it("one at a time never counts", () => {
    const g = dons(luffy().withHand("p1", cards("e:OP05-077", "f:OP05-077")), "p1", { active: 8 }).build();
    for (const e of ["e", "f"]) {
      play(g, e);
      agree(g, 1);
      yesToAll(g);
    }
    expect(donDeck(g)).toBe(4);
  });
  it("not on the opponent's turn", () => {
    const g = dons(luffy("p2").withHand("p1", cards("e:OP09-078", "h:FIX-001")), "p1", { active: 8 }).build();
    attack(g, L2, L1);
    toCounter(g);
    counterEvent(g, "e");
    yesToAll(g);
    expect(donDeck(g)).toBe(4);
  });
});

describe("OP12-081 Koala", () => {
  const crew = (...own: string[]) => lead("OP12-081").withBoard("p1", own.map((n, i) => ch(`c${i}`, n))).withBoard("p2", [ch("x", "FIX-001", { rested: true })]).build();
  it("attacking the Leader with two Characters of cost 8, draws", () => {
    const g = crew("OP05-044", "OP16-086");
    attack(g, L1, L2);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it.each([["only one of cost 8", ["OP05-044", "EB02-043"], L1, L2], ["a Character as the target", ["OP05-044", "OP16-086"], L1, "x"], ["a Character as the attacker", ["OP05-044", "OP16-086"], "c0", L2]] as [string, string[], string, string][])("does not draw with %s", (_, own, a, t) => {
    const g = crew(...own);
    attack(g, a, t);
    expect(hand(g, "p1")).toEqual([]);
  });
  const theirs = (...held: string[]) => lead("OP12-081", "p2").withHand("p2", cards(...held));
  it("a base cost of 8 played by the opponent may cost them a Life, to their hand, once per turn", () => {
    const g = theirs("a:FIX-001", "e:OP05-044").withHand("p2", cards("e:OP05-044", "f:FIX-001")).build();
    play(g, "e");
    accept(g);
    expect(life(g, "p2")).toHaveLength(2);
    expect(hand(g, "p2")).toEqual(["f", "p2-life-1"]);
  });
  it("may be declined", () => {
    const g = theirs("e:OP05-044").build();
    play(g, "e");
    expect(g.player).toBe("p1");
    decline(g);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("a base cost of 7 is not enough", () => {
    const g = theirs("e:EB02-043").build();
    play(g, "e");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("a Character played by a Character's effect counts, one Life only", () => {
    const g = theirs("c:OP09-046", "d:OP09-055").build();
    play(g, "c");
    choose(g, "d");
    accept(g);
    expect(board(g, "p2")).toEqual(["c", "d"]);
    expect(life(g, "p2")).toHaveLength(2);
    expect(offers(g)).toEqual([]);
  });
  it("one played by an Event's effect does not", () => {
    const g = theirs("e:OP16-099").withTrash("p2", cards("w:EB01-018")).build();
    play(g, "e");
    yes(g, "w");
    expect(board(g, "p2")).toHaveLength(1);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("one played by a [Trigger] does not, nor its owner's own", () => {
    const g = lead("OP12-081").withHand("p1", cards("e:OP05-044")).withLife("p2", lifeOf("p2", 3, "t:OP17-107")).build();
    play(g, "e");
    expect(offers(g)).toEqual([]);
    strike(g, L1, L2);
    trigger(g);
    expect(board(g, "p2")).toHaveLength(1);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p2")).toHaveLength(2);
  });
});

describe("OP17-099 Charlotte Linlin", () => {
  const linlin = (...held: string[]) => lead("OP17-099").withHand("p1", cards(...held)).withHand("p2", cards("x:FIX-001", "y:FIX-001"));
  const swing = (g: Game, paid: string) => {
    attack(g, L1, L2);
    yes(g, paid);
    expect(g.player).toBe("p2");
    return g.legalActions().filter((a) => a.type === "resolve-effect").map((a) => (a as { optionId: string }).optionId);
  };
  it("the opponent may let her trash a card and gain a Life", () => {
    const g = linlin("a:FIX-001", "b:FIX-001", "c:FIX-002").build();
    const modes = swing(g, "a");
    expect(modes).toHaveLength(2);
    take(g, modes[0]!);
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["b", "c"]);
    take(g, "c");
    yesToAll(g);
    expect(trash(g, "p1")).toEqual(["a", "c"]);
    expect(life(g, "p1")).toEqual([top("p1"), "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect(hand(g, "p2")).toHaveLength(2);
  });
  it("or lose a card at random", () => {
    const g = linlin("a:FIX-001").build();
    take(g, swing(g, "a")[1]!);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p2")).toHaveLength(1);
    expect(trash(g, "p2")).toHaveLength(1);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("with no card left, still gains the Life", () => {
    const g = linlin("a:FIX-001").build();
    take(g, swing(g, "a")[0]!);
    yesToAll(g);
    expect(life(g, "p1")).toHaveLength(4);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
  it("may decline, and needs a card to pay", () => {
    const g = linlin("a:FIX-001").build();
    attack(g, L1, L2);
    decline(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(offers(g)).toEqual([]);
    const none = linlin().build();
    attack(none, L1, L2);
    expect(offers(none)).toEqual([]);
  });
});

describe("ST29-001 Monkey.D.Luffy", () => {
  const luffy = (n: number) => lead("ST29-001").withLife("p1", lifeOf("p1", n)).withHand("p1", cards("h:FIX-001"));
  it("attacking with two Life, draws one and must trash one", () => {
    const g = luffy(2).build();
    attack(g, L1, L2);
    expect(targets(g)).toEqual(["h", top("p1")]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(trash(g, "p1")).toEqual(["h"]);
  });
  it("does nothing with three Life", () => {
    const g = luffy(3).build();
    attack(g, L1, L2);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  it("does nothing when a Character attacks", () => {
    const g = luffy(1).withBoard("p1", [ch("a", "FIX-001")]).build();
    attack(g, "a", L2);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
});

describe("OP12-061 Donquixote Rosinante", () => {
  const siege = (own: string, lives = 3) => lead("OP12-061", "p2").withLife("p1", lifeOf("p1", lives)).withBoard("p1", [ch("k", own, { rested: true }), ch("l", "P-088", { rested: true })]).withBoard("p2", [ch("a", "OP05-044"), ch("b", "OP05-044")]);
  it("takes a Life to the hand to save a Trafalgar Law, once per turn", () => {
    const g = siege("P-088").build();
    strike(g, "a", "k");
    replaceIt(g);
    expect(board(g, "p1")).toEqual(["k", "l"]);
    expect(hand(g, "p1")).toEqual(["p1-l-1"]);
    expect(life(g, "p1")).toHaveLength(2);
    strike(g, "b", "l");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["l"]);
  });
  it.each([["another name", "ST30-013", 3], ["no Life", "P-088", 0]] as const)("cannot with %s", (_, own, lives) => {
    const g = siege(own, lives).build();
    strike(g, "a", "k");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["k"]);
  });
  it("may decline, and does not stop a return to the hand", () => {
    const g = siege("P-088").withHand("p2", cards("up:OP09-058")).build();
    strike(g, "a", "k");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["k"]);
    play(g, "up");
    choose(g, "l");
    expect(hand(g, "p1")).toEqual(["l"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  const shop = (...held: string[]) => dons(lead("OP12-061").withHand("p1", cards(...held)), "p1", { active: 8 });
  const prep = (g: Game) => { activate(g, L1); agree(g, 1, "active"); };
  it("returning a DON!!, the next Law of cost 4 or more costs two less, once", () => {
    const g = shop("a:P-088", "b:P-088").build();
    prep(g);
    expect(donDeck(g)).toBe(3);
    expect(canActivate(g, L1)).toBe(false);
    play(g, "a");
    expect(active(g, "p1")).toBe(5);
    play(g, "b");
    expect(active(g, "p1")).toBe(1);
  });
  it("other Characters, and a Law of cost 3, neither get it nor use it up", () => {
    const g = shop("f:FIX-001", "t:EB04-005", "a:P-088").build();
    prep(g);
    play(g, "f");
    play(g, "t");
    expect(active(g, "p1")).toBe(3);
    play(g, "a");
    expect(active(g, "p1")).toBe(1);
  });
  it("ends with the turn", () => {
    const g = dons(shop("a:P-088"), "p1", { active: 3 }).build();
    prep(g);
    expect(canPlay(g, "a")).toBe(true);
    untilTurn(g, 13);
    const before = active(g, "p1");
    play(g, "a");
    expect(active(g, "p1")).toBe(before - 4);
  });
  it("cannot be used with no DON!! on the field", () => {
    expect(canActivate(dons(shop("a:P-088"), "p1", {}).build(), L1)).toBe(false);
  });
});

describe("OP14-080 Gecko Moria", () => {
  const moria = (...held: string[]) => lead("OP14-080").withHand("p1", cards(...held)).withBoard("p1", [ch("t", "OP06-094"), ch("i", "OP06-082"), ch("n", "FIX-001")]).withBoard("p2", [ch("o", "FIX-001")]);
  it("K.O.s a Thriller Bark Pirate to strengthen the Leader and the Characters there, this turn", () => {
    const g = moria("late:FIX-001").build();
    activate(g, L1);
    accept(g);
    expect(targets(g)).toEqual(["i", "t"]);
    take(g, "t");
    expect(trash(g, "p1")).toEqual(["t"]);
    expect([L1, "i", "n"].map((id) => pw(g, "p1", id))).toEqual([6000, 4000, 3000]);
    expect([pw(g, "p2", "o"), pw(g, "p2", L2)]).toEqual([2000, 5000]);
    play(g, "late");
    expect(pw(g, "p1", "late")).toBe(2000);
    expect(canActivate(g, L1)).toBe(false);
    untilTurn(g, 12);
    expect([pw(g, "p1", L1), pw(g, "p1", "n")]).toEqual([5000, 2000]);
  });
  it("the [On K.O.] of the paid Character still works", () => {
    const g = moria().build();
    use(g, "i");
    expect(targets(g)).toEqual([top("p1"), top("p1", 2)]);
    expect(pw(g, "p1", L1)).toBe(6000);
  });
  it("cannot be used without one", () => {
    expect(canActivate(lead("OP14-080").withBoard("p1", [ch("n", "FIX-001")]).build(), L1)).toBe(false);
  });
  it("attacking, trades three cards for a Life", () => {
    const g = moria("a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001").build();
    attack(g, L1, L2);
    yes(g, "a", "b", "c");
    yesToAll(g);
    expect(trash(g, "p1")).toEqual(["a", "b", "c"]);
    expect(hand(g, "p1")).toEqual(["d"]);
    expect(life(g, "p1")).toEqual([top("p1"), "p1-life-1", "p1-life-2", "p1-life-3"]);
  });
  it("not with two cards, and it may decline", () => {
    const two = moria("a:FIX-001", "b:FIX-001").build();
    attack(two, L1, L2);
    expect(offers(two)).toEqual([]);
    expect(hand(two, "p1")).toHaveLength(2);
    const g = moria("a:FIX-001", "b:FIX-001", "c:FIX-001").build();
    attack(g, L1, L2);
    decline(g);
    expect(hand(g, "p1")).toHaveLength(3);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("OP18-001 Karoo", () => {
  const karoo = (turn: PlayerId = "p1") => lead("OP18-001", turn);
  it("gives [Rush] and 1000 to Characters that are both Animal and Alabasta", () => {
    const g = karoo().withBoard("p1", [fresh("both", "OP18-003"), fresh("ala", "OP13-011"), fresh("ani", "OP08-074")]).withBoard("p2", [ch("o", "OP18-003")]).build();
    expect(["both", "ala", "ani"].map((id) => pw(g, "p1", id))).toEqual([7000, 6000, 2000]);
    expect(["both", "ala", "ani"].map((id) => canAttack(g, id, L2))).toEqual([true, false, false]);
    expect(pw(g, "p2", "o")).toBe(6000);
  });
  it("the power stays on the opponent's turn", () => {
    expect(pw(karoo("p2").withBoard("p1", [ch("b", "OP18-003")]).build(), "p1", "b")).toBe(7000);
  });
  it("draws for a K.O.'d Alabasta Character, once per turn", () => {
    const g = karoo("p2").withBoard("p1", [ch("a", "OP13-011", { rested: true }), ch("b", "OP13-011", { rested: true })]).withBoard("p2", [ch("x", "OP05-044"), ch("y", "OP05-044")]).build();
    strike(g, "x", "a");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    strike(g, "y", "b");
    expect(trash(g, "p1")).toEqual(["a", "b"]);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("draws one for two K.O.'d together", () => {
    const g = karoo("p2").withBoard("p1", [ch("a", "OP13-012"), ch("b", "OP13-012")]).withHand("p2", cards("r:OP17-016")).build();
    play(g, "r");
    choose(g, "a", "b");
    expect(trash(g, "p1")).toHaveLength(2);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("draws nothing for another type, or a return to the hand", () => {
    const g = karoo("p2").withBoard("p1", [ch("n", "FIX-001", { rested: true }), ch("a", "OP13-011")]).withHand("p2", cards("up:OP09-058")).build();
    strike(g, L2, "n");
    play(g, "up");
    choose(g, "a");
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
});

describe("OP18-022 Monkey.D.Luffy", () => {
  const luffy = (leader: number) => dons(lead("OP18-022"), "p1", { active: 3, leader }).build();
  const again = () => {
    const g = luffy(3);
    attack(g, L1, L2);
    accept(g);
    return g;
  };
  it("with three DON!!, stands up again, once per turn", () => {
    const g = again();
    expect(leaderRested(g)).toBe(false);
    noDefense(g);
    attack(g, L1, L2);
    expect(offers(g)).toEqual([]);
    expect(leaderRested(g)).toBe(true);
  });
  it("then skips one Refresh Phase, and only one", () => {
    const g = again();
    noDefense(g);
    strike(g, L1, L2);
    untilTurn(g, 13);
    expect(leaderRested(g)).toBe(true);
    expect(canAttack(g, L1)).toBe(false);
    untilTurn(g, 15);
    expect(leaderRested(g)).toBe(false);
  });
  it("left active, it is active on the next turn", () => {
    const g = again();
    noDefense(g);
    untilTurn(g, 13);
    expect(leaderRested(g)).toBe(false);
  });
  it("declined, it refreshes as usual", () => {
    const g = luffy(3);
    attack(g, L1, L2);
    decline(g);
    noDefense(g);
    expect(leaderRested(g)).toBe(true);
    untilTurn(g, 13);
    expect(leaderRested(g)).toBe(false);
  });
  it("two DON!! are not enough", () => {
    const g = luffy(2);
    attack(g, L1, L2);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP11-022 Shirahoshi", () => {
  const shira = (don: number, ...held: string[]) => dons(lead("OP11-022").withHand("p1", cards(...held)), "p1", { active: don });
  /** Pays the DON!! and the Life card, whatever is asked. */
  const pay = (g: Game) => {
    activate(g, L1);
    accept(g);
    if (offers(g).includes("p1-life-1")) take(g, "p1-life-1");
  };
  it("cannot attack", () => {
    expect(canAttack(shira(5).build(), L1)).toBe(false);
  });
  it("plays a Neptunian or Megalo that costs up to the DON!! on the field", () => {
    const g = shira(4, "four:OP11-028", "five:EB04-016", "meg:EB04-018", "no:FIX-001").build();
    pay(g);
    expect(targets(g)).toEqual(["four", "meg"]);
    take(g, "four");
    finish(g);
    expect(board(g, "p1")).toEqual(["four"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
    expect(g.state.players.p1.life.map((c) => c.faceUp ?? false)).toEqual([true, false, false]);
    expect(canActivate(g, L1)).toBe(false);
  });
  it("counts rested and given DON!! too, and may play nothing", () => {
    const g = dons(shira(1, "six:OP11-026"), "p1", { active: 1, rested: 3, leader: 2 }).build();
    pay(g);
    expect(targets(g)).toEqual(["six"]);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("cannot be used again while the top Life card is face-up", () => {
    const g = shira(6, "a:OP11-026").build();
    pay(g);
    finish(g);
    untilTurn(g, 13);
    expect(canActivate(g, L1)).toBe(false);
  });
  it("needs an active DON!! and a Life card", () => {
    expect(canActivate(dons(shira(1, "a:OP11-028"), "p1", { rested: 6 }).build(), L1)).toBe(false);
    expect(canActivate(shira(6, "a:OP11-028").withLife("p1", []).build(), L1)).toBe(false);
  });
});

describe("OP11-041 Nami", () => {
  const nami = (n: number, turn: PlayerId = "p1") => lead("OP11-041", turn).withHand("p1", cards(...Array.from({ length: n }, (_, i) => `h${i}:FIX-001`)));
  it("a Life lost by the opponent on its turn may draw a card, with seven in hand", () => {
    const g = nami(7).build();
    strike(g, L1, L2);
    accept(g);
    expect(hand(g, "p1")).toHaveLength(8);
  });
  it("may be declined, and still used on the next Life", () => {
    const g = nami(0).withBoard("p1", [ch("a", "OP05-044"), ch("b", "OP05-044")]).build();
    strike(g, L1, L2);
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    strike(g, "a", L2);
    accept(g);
    expect(hand(g, "p1")).toHaveLength(1);
    strike(g, "b", L2);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(1);
  });
  it("draws nothing with eight cards", () => {
    const g = nami(8).build();
    strike(g, L1, L2);
    accept(g);
    expect(hand(g, "p1")).toHaveLength(8);
  });
  it("its own Life counts too, on its own turn", () => {
    const g = nami(0).withHand("p1", cards("k:OP09-075")).build();
    play(g, "k");
    yesToAll(g);
    expect(hand(g, "p1")).toEqual(["p1-life-1", top("p1")]);
  });
  it("not on the opponent's turn", () => {
    const g = nami(0, "p2").build();
    hit(g);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["p1-life-1"]);
  });
  const guarded = (leader: number, held = 2) => dons(nami(held, "p2").withBoard("p2", [ch("a", "OP05-044")]), "p1", { leader }).build();
  it("attacked with a DON!!, trashes a card for 2000 that lasts the turn, once", () => {
    const g = guarded(1);
    attack(g, L2, L1);
    yes(g, "h0");
    expect(trash(g, "p1")).toEqual(["h0"]);
    expect(pw(g, "p1", L1)).toBe(7000);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    attack(g, "a", L1);
    expect(offers(g)).toEqual([]);
    expect(pw(g, "p1", L1)).toBe(7000);
    noDefense(g);
    untilTurn(g, 13);
    expect(pw(g, "p1", L1)).toBe(5000);
  });
  it.each([["no DON!!", 0, 2], ["no card in hand", 1, 0]])("cannot with %s", (_, don, held) => {
    const g = guarded(don, held);
    attack(g, L2, L1);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP13-002 Portgas.D.Ace", () => {
  const ace = (leader = 1, turn: PlayerId = "p2") => dons(lead("OP13-002", turn).withHand("p1", cards("h:FIX-001", "i:FIX-001")).withBoard("p2", [ch("a", "OP05-044"), ch("b", "OP05-044")]), "p1", { leader });
  it("attacked, trashes a card to take 2000 from the attacker for that battle, once per turn", () => {
    const g = ace(0).withBoard("p2", [ch("a", "OP06-049"), ch("b", "OP06-049")]).build();
    attack(g, "a", L1);
    yes(g, "h");
    choose(g, "a");
    noDefense(g);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, "p2", "a")).toBe(7000);
    attack(g, "b", L1);
    expect(offers(g)).toEqual([]);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("chooses among the opponent's Leader and Characters, or nobody", () => {
    const g = ace(0).build();
    attack(g, "a", L1);
    yes(g, "h");
    expect(targets(g)).toEqual(["a", "b", L2]);
    expect(canDecline(g)).toBe(true);
  });
  it("the attacker really has 2000 less during the battle", () => {
    const g = ace(0).build();
    attack(g, "a", L1);
    yes(g, "h");
    choose(g, "a");
    expect(pw(g, "p2", "a")).toBe(8000);
  });
  it("may decline, and needs a card", () => {
    const g = ace(0).build();
    attack(g, "a", L1);
    decline(g);
    expect(hand(g, "p1")).toEqual(["h", "i"]);
    const none = ace(0).withHand("p1", []).build();
    attack(none, "a", L1);
    expect(offers(none)).toEqual([]);
  });
  it("with a DON!!, draws when it takes damage, once per turn", () => {
    const g = ace().withHand("p1", []).build();
    hit(g, "a");
    expect(hand(g, "p1")).toEqual(["p1-life-1", top("p1")]);
    attack(g, "b", L1);
    decline(g);
    noDefense(g);
    expect(hand(g, "p1")).toEqual(["p1-life-1", top("p1"), "p1-life-2"]);
  });
  it("draws nothing without the DON!!", () => {
    const g = ace(0).withHand("p1", []).build();
    hit(g, "a");
    expect(hand(g, "p1")).toEqual(["p1-life-1"]);
  });
  it.each([["OP08-048", 1], ["OP13-051", 3]])("a K.O.'d %s leaves %i cards drawn in all", (own, drawn) => {
    // 6000 base power counts for the Leader; the other has 5000 and draws two by itself.
    const g = ace().withHand("p1", []).withBoard("p1", [ch("k", own, { rested: true })]).build();
    strike(g, "a", "k");
    expect(hand(g, "p1")).toHaveLength(own === "OP13-051" ? 2 : drawn);
  });
  it("a [Trigger] taken as damage comes first", () => {
    const g = ace().withHand("p1", []).withLife("p1", lifeOf("p1", 3, "t:OP05-105")).withDeckTop("p1", cards("d:FIX-002")).build();
    hit(g, "a");
    expect(canTrigger(g)).toBe(true);
    expect(hand(g, "p1")).toEqual([]);
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(hand(g, "p1").sort()).toEqual(["d", "t"]);
  });
});

describe("OP16-080 Marshall.D.Teach", () => {
  const teach = (turn: PlayerId = "p2") => lead("OP16-080", turn).withBoard("p1", [ch("b", "OP09-082"), ch("ally", "OP09-094"), ch("x", "FIX-001", { rested: true })]).withBoard("p2", [ch("o", "OP05-044")]);
  it("its Characters cost one more on the opponent's turn only", () => {
    const g = teach().build();
    expect([cost(g.state, "p1", "b"), cost(g.state, "p1", "x"), cost(g.state, "p2", "o")]).toEqual([5, 2, 8]);
    expect(cost(teach("p1").build().state, "p1", "b")).toBe(4);
  });
  it("trashing a [Trigger] card, moves the attack to itself or a Blackbeard Pirate, once per turn", () => {
    const g = teach().withHand("p1", cards("t:OP05-116", "u:OP17-107", "n:FIX-001")).build();
    attack(g, L2, "x");
    accept(g);
    expect(targets(g)).toEqual(["t", "u"]);
    take(g, "t");
    expect(targets(g)).toEqual(["b", L1]);
    take(g, "b");
    expect(g.state.activeAttack!.targetInstanceId).toBe("b");
    expect(trash(g, "p1")).toEqual(["t"]);
    noDefense(g);
    expect(board(g, "p1")).toEqual(["b", "ally", "x"]);
    attack(g, "o", "x");
    expect(offers(g)).toEqual([]);
  });
  it("moved to the Leader, the damage is the Leader's", () => {
    const g = teach().withHand("p1", cards("t:OP05-116")).build();
    attack(g, "o", "x");
    yes(g, "t", L1);
    noDefense(g);
    expect(board(g, "p1")).toContain("x");
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("may decline, and needs a [Trigger] card", () => {
    const g = teach().withHand("p1", cards("t:OP05-116")).build();
    attack(g, "o", "x");
    decline(g);
    expect(g.state.activeAttack!.targetInstanceId).toBe("x");
    expect(hand(g, "p1")).toEqual(["t"]);
    const none = teach().withHand("p1", cards("n:FIX-001")).build();
    attack(none, "o", "x");
    expect(offers(none)).toEqual([]);
  });
});

describe("ST37-001 Monkey.D.Luffy", () => {
  const luffy = (n: number) => lead("ST37-001").withHand("p1", cards(...Array.from({ length: n }, (_, i) => `h${i}:FIX-001`)));
  it("attacking, draws two, and at the end of the turn keeps seven", () => {
    const g = luffy(7).build();
    strike(g, L1, L2);
    expect(hand(g, "p1")).toHaveLength(9);
    g.pass();
    expect(g.player).toBe("p1");
    expect(targets(g)).toHaveLength(9);
    expect(canDecline(g)).toBe(false);
    choose(g, "h0", "h3");
    expect(trash(g, "p1")).toEqual(["h0", "h3"]);
    expect(hand(g, "p1")).toHaveLength(7);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("trashes nothing at seven", () => {
    const g = luffy(5).build();
    strike(g, L1, L2);
    g.pass();
    expect(hand(g, "p1")).toHaveLength(7);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("trashes nothing when the hand shrank before the end", () => {
    const g = luffy(6).build();
    strike(g, L1, L2);
    play(g, "h0");
    g.pass();
    expect(hand(g, "p1")).toHaveLength(7);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("without an attack, a big hand is kept", () => {
    const g = luffy(9).build();
    g.pass();
    expect(hand(g, "p1")).toHaveLength(9);
  });
  it("its deck holds Alabasta cards only, whatever other type they have", () => {
    const wrong = (card: string) => validateDeck({ leader: "ST37-001", cards: { [card]: 4 } }).errors.filter((e) => e.includes(card));
    expect(wrong("ST37-004")).toEqual([]);
    expect(wrong("OP15-016")).not.toEqual([]);
  });
});

describe("EB04-001 Jewelry Bonney", () => {
  it.each([[1, "p2", 7000], [0, "p2", 7000], [2, "p2", 5000], [1, "p1", 5000]] as [number, PlayerId, number][])("with %i Life on the turn of %s has %i power", (n, turn, p) => {
    expect(pw(lead("EB04-001", turn).withLife("p1", lifeOf("p1", n)).build(), "p1", L1)).toBe(p);
  });
  const bonney = (n: number) => lead("EB04-001").withLife("p1", lifeOf("p1", n)).withBoard("p2", [ch("x", "OP05-044"), ch("y", "FIX-001")]).build();
  it("weakens a Character and may take a Life with two left, once per turn", () => {
    const g = bonney(2);
    use(g, "x");
    expect(pw(g, "p2", "x")).toBe(9000);
    expect(canDecline(g)).toBe(true);
    yesToAll(g);
    expect(hand(g, "p1")).toEqual(["p1-l-1"]);
    expect(life(g, "p1")).toEqual(["p1-l-2"]);
    expect(canActivate(g, L1)).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "p2", "x")).toBe(10000);
  });
  it("may leave out either half", () => {
    const g = bonney(3);
    activate(g, L1);
    expect(targets(g)).toEqual(["x", "y"]);
    decline(g);
    expect(offers(g).length).toBeGreaterThan(0);
    decline(g);
    expect(pw(g, "p2", "x")).toBe(10000);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("offers no Life card with one left", () => {
    const g = bonney(1);
    use(g, "x");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(1);
  });
});

describe("OP06-042 Vinsmoke Reiju", () => {
  const reiju = (turn: PlayerId = "p1") => lead("OP06-042", turn);
  it("draws when a DON!! goes back to the deck, once per turn", () => {
    const g = reiju().withHand("p1", cards("e:OP05-077", "f:OP05-077")).build();
    play(g, "e");
    agree(g, 1);
    yesToAll(g);
    expect(hand(g, "p1")).toEqual(["f", top("p1")]);
    play(g, "f");
    agree(g, 1);
    yesToAll(g);
    expect(donDeck(g)).toBe(2);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("draws one card for two DON!! at once", () => {
    const g = reiju().withHand("p1", cards("e:OP09-077")).build();
    play(g, "e");
    agree(g, 2);
    yesToAll(g);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("draws when the opponent's effect returns it", () => {
    const g = reiju().withBoard("p1", [ch("a", "OP05-044")]).withBoard("p2", [ch("s", "OP14-065", { rested: true })]).build();
    strike(g, "a", "s");
    yesToAll(g);
    expect(donDeck(g)).toBe(1);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("does not on the opponent's turn, nor for the opponent's DON!!", () => {
    const g = reiju("p2").withHand("p1", cards("e:EB04-040")).withHand("p2", cards("f:OP05-077")).build();
    play(g, "f");
    agree(g, 1);
    yesToAll(g);
    attack(g, L2, L1);
    toCounter(g);
    counterEvent(g, "e");
    agree(g, 1);
    yesToAll(g);
    expect([donDeck(g), donDeck(g, "p2")]).toEqual([1, 1]);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP15-022 Brook", () => {
  const brook = (left: number) => lead("OP15-022").withBoard("p1", [ch("a", "FIX-001", { rested: true }), ch("b", "FIX-002", { rested: true })]).withState((s) => { s.players.p1.deck.splice(left); }).withLife("p1", lifeOf("p1", 3));
  it("trashes four cards; with cards left nothing stands up, once per turn", () => {
    const g = brook(5).build();
    activate(g, L1);
    expect(trash(g, "p1")).toHaveLength(4);
    expect(offers(g)).toEqual([]);
    expect(isRested(g, "p1", "a")).toBe(true);
    expect(canActivate(g, L1)).toBe(false);
    g.pass();
    expect(g.state.winner).toBeNull();
  });
  it.each([4, 3])("emptying a deck of %i, sets one Character active and loses only at the end of the turn", (left) => {
    const g = brook(left).build();
    activate(g, L1);
    expect(deck(g, "p1")).toEqual([]);
    expect(g.state.winner).toBeNull();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([isRested(g, "p1", "a"), isRested(g, "p1", "b")]).toEqual([true, false]);
    expect(offers(g)).toEqual([]);
    g.pass();
    expect(g.state.winner).toBe("p2");
  });
  it("may set none active", () => {
    const g = brook(4).build();
    activate(g, L1);
    decline(g);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("can still win before the turn ends", () => {
    const g = brook(4).withLife("p2", []).build();
    activate(g, L1);
    finish(g);
    strike(g, L1, L2);
    expect(g.state.winner).toBe("p1");
  });
  it("loses even if the deck gets cards back", () => {
    const g = dons(brook(4).withBoard("p1", [ch("k", "OP13-081")]), "p1", { rested: 2 }).build();
    activate(g, L1);
    finish(g);
    activate(g, "k");
    yesToAll(g);
    expect(deck(g, "p1")).toHaveLength(1);
    g.pass();
    expect(g.state.winner).toBe("p2");
  });
  it("emptied on the opponent's turn, loses at the end of that turn", () => {
    const g = lead("OP15-022", "p2").withState((s) => { s.players.p1.deck.splice(1); }).withLife("p1", lifeOf("p1", 3, "d:OP15-103")).build();
    hit(g);
    trigger(g);
    yesToAll(g);
    expect(deck(g, "p1")).toEqual([]);
    expect(g.state.winner).toBeNull();
    g.pass();
    expect(g.state.winner).toBe("p2");
  });
});
