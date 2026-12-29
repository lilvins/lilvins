// Referee tests, batch G09: much played cards. Written from the official texts, FAQs and Comprehensive Rules only.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character as ch, copies, instance, type Game } from "../support/index.js";
import { allDon, attack, cost, offers, power, take } from "./table.js";
import {
  accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent,
  deck, decline, defense, dons, finish, hand, hitAndTrigger, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger,
  triggerOn, triggerTargets, untilTurn,
} from "./C-help.js";
import { agree, mayReplace, opts, pay, pick, refuseReplacement, replaceIt } from "./b-kit.js";

const L1 = "p1-leader";
const L2 = "p2-leader";
const REST = { rested: true };
const NAVY = "OP10-001"; // also Punk Hazard
const WANO = "EB01-001";
/** p1 plays with this Leader. */
const lead = (leader: string, turn: PlayerId = "p1") => bare(turn).withLeader("p1", leader);
/** Says yes to an optional cost, then chooses these. */
const yes = (g: Game, ...picks: string[]) => { accept(g); choose(g, ...picks); };
const pw = (g: Game, p: PlayerId, id: string) => power(g.state, p, id);
/** A Character played this turn. */
const fresh = (id: string, card: string, turn = 11) => ch(id, card, { playedTurn: turn } as never);
const top = (p: PlayerId, n = 1) => `${p}-deck-${n}`;
const donDeck = (g: Game, p: PlayerId = "p1") => g.state.players[p].donDeck.length;
const given = (g: Game, id: string) => g.state.players.p1.board.find((c) => c.instanceId === id)!.attachedDon!.length;
const sorted = (list: string[]) => [...list].sort();
/** K.O. Events p2 can use on its own turn. */
const KO5 = "OP18-115"; // cost 5 or less
const KOANY = "EB01-059";
const BOUNCE6 = "OP09-058"; // to the hand, cost 6 or less
const hitBy = (g: Game, event: string, target: string) => { play(g, event); accept(g); choose(g, target); };
/** p2's turn: this Character of p1 is on the field and p2 holds a K.O. Event "e". */
const doomed = (id: string, number: string, leader = "FIX-LEADER-R") =>
  lead(leader, "p2").withBoard("p1", [ch(id, number)]).withHand("p2", cards(`e:${KOANY}`));
const blocks = (number: string) =>
  it("blocks when active, not when rested", () => {
    const g = bare("p2").withBoard("p1", [ch("a", number), ch("r", number, REST)]).build();
    attack(g, L2, L1);
    expect([canBlock(g, "a"), canBlock(g, "r")]).toEqual([true, false]);
    block(g, "a");
    expect(isRested(g, "p1", "a")).toBe(true);
    expect(g.state.activeAttack!.targetInstanceId).toBe("a");
  });

/** Returns that many DON!!, when the number and the pool are asked. */
const giveBack = (g: Game, n: number, pool = "rested") => { accept(g); pick(g, String(n)); pay(g, n, pool); };
/** p2 attacks the Leader of p1 with its own, up to the Counter Step. */
const pressed = (g: Game) => { attack(g, L2, L1); toCounter(g); return g; };
/** Uses a [Counter] Event when it is offered at all. */
const tryCounter = (g: Game, id: string) => { if (canCounter(g, id)) counterEvent(g, id); };
/** Answers the "would be K.O.'d in battle" question. */
const spared = (g: Game, yesPlease = true) => take(g, offers(g).find((o) => (o === "skip") !== yesPlease)!);
/** How many DON!! a Character has. */
const dn = (g: Game, p: PlayerId, id: string) => g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon!.length;
const BIGMOM = "OP17-099";
const names = (list: readonly { cardNumber: string }[]) => list.map((c) => c.cardNumber);

describe("ST37-015 You're the One Who's a Minnow!!!", () => {
  const start = (...mine: string[]) => pressed(bare("p2").withBoard("p1", mine.map((n, i) => ch(`m${i}`, n))).withHand("p1", cards("s:ST37-015")).build());
  it("gives 4000 for the battle when all Characters are of Alabasta", () => {
    const g = start("ST37-004", "ST37-011");
    counterEvent(g, "s");
    expect(targets(g)).toEqual(["m0", "m1", L1]);
    expect(canDecline(g)).toBe(true);
    take(g, L1);
    expect(defense(g)).toBe(9000);
    g.pass();
    expect(g.state.activeAttack).toBeNull();
    expect([pw(g, "p1", L1), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("does nothing with no Character, or with one of another type", () => {
    for (const mine of [[], ["ST37-004", "FIX-001"]]) {
      const g = start(...mine);
      tryCounter(g, "s");
      expect(offers(g)).toEqual([]);
      expect(defense(g)).toBe(5000);
    }
  });
  it("from Life, trashes (does not K.O.) an opposing Character of 5000 power at most, with no condition", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "s:ST37-015")).withBoard("p1", [ch("m", "FIX-001")])
      .withBoard("p2", [ch("a", "OP15-041"), ch("b", "EB02-029"), ch("c", "OP07-027")]).build();
    strike(g, L2, L1);
    expect(triggerTargets(g)).toEqual(["a", "b"]);
    triggerOn(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), hand(g, "p2")]).toEqual([["b", "c"], ["a"], []]);
  });
});

describe("EB05-059 Charlotte Pudding!!", () => {
  const giants = ["x", "y", "z"].map((id) => ch(id, "OP05-044"));
  const mine = () => [ch("a", "OP17-107", REST), ch("b", "OP11-078", REST), ch("c", "FIX-002", REST)];
  const start = () => bare().withHand("p1", cards("s:EB05-059")).withBoard("p1", mine()).withBoard("p2", giants);
  it("draws and saves from battle only the Big Mom Pirates of 4000 base power", () => {
    const g = start().withGivenDon("p1", "a", 1).build();
    play(g, "s");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    g.pass();
    strike(g, "x", "a");
    strike(g, "y", "b");
    strike(g, "z", "c");
    expect(board(g, "p1")).toEqual(["a"]);
  });
  it("does not save from an effect", () => {
    const g = start().withHand("p2", cards(`e:${KO5}`)).build();
    play(g, "s");
    g.pass();
    hitBy(g, "e", "a");
    expect(board(g, "p1")).toEqual(["b", "c"]);
  });
  it("is over in the opponent's following turn", () => {
    const g = start().build();
    play(g, "s");
    untilTurn(g, 13);
    strike(g, "a", L2);
    g.pass();
    strike(g, "x", "a");
    expect(board(g, "p1")).not.toContain("a");
  });
  it("FAQ: does not save the one whose base power is 8000 at that time", () => {
    const g = start().withBoard("p1", [ch("a", "OP17-107", REST), ch("l", "OP17-112")]).build();
    expect(pw(g, "p1", "a")).toBe(8000);
    play(g, "s");
    g.pass();
    strike(g, "x", "a");
    expect(board(g, "p1")).toEqual(["l"]);
  });
  it("from Life, draws and plays a 4000 power Character that has a [Trigger]", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "s:EB05-059")).withHand("p1", cards("x:OP17-107", "y:FIX-002", "z:ST20-002", "w:OP15-041")).build();
    hitAndTrigger(g);
    expect(hand(g, "p1")).toContain(top("p1"));
    expect(targets(g)).toEqual(["x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["x"], 10]);
  });
});

describe("EB03-052 Shirahoshi", () => {
  const start = (leader: string) => lead(leader).withBoard("p1", [ch("s", "EB03-052"), ch("n", "OP11-026"), ch("o", "OP11-033"), ch("m", "OP11-032")]).withBoard("p2", [ch("q", "OP11-026")]).build();
  it("trashed, adds a Life card on top and gives 1000 to the Neptunians for this turn", () => {
    const g = start("OP11-022");
    activate(g, "s");
    accept(g);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(life(g, "p1")).toHaveLength(4);
    expect(life(g, "p1")[0]).toBe(top("p1"));
    expect([pw(g, "p1", "n"), pw(g, "p1", "o"), pw(g, "p1", "m"), pw(g, "p2", "q")]).toEqual([9000, 8000, 6000, 8000]);
    g.pass();
    expect(pw(g, "p1", "n")).toBe(8000);
  });
  it("does neither under another Leader", () => {
    const g = start("OP15-022");
    if (canActivate(g, "s")) { activate(g, "s"); accept(g); }
    expect([life(g, "p1").length, pw(g, "p1", "n")]).toEqual([3, 8000]);
  });
  it("adds the Life card with no Neptunian, on the turn it is played, even at 0 Life", () => {
    const g = lead("OP11-022").withLife("p1", []).withHand("p1", cards("s:EB03-052")).build();
    play(g, "s");
    activate(g, "s");
    accept(g);
    expect(life(g, "p1")).toEqual([top("p1")]);
  });
});

describe("EB05-061 Nami", () => {
  const start = (...mine: string[]) => bare("p2").withBoard("p1", [ch("n", "EB05-061"), ...mine.map((n, i) => ch(`m${i}`, n))]);
  const evs = (...list: string[]) => cards(...list.map((n, i) => `e${i}:${n}`));
  it("saves a Character of 6000 base power from a K.O. by taking the top Life card, once per turn", () => {
    const g = start("OP07-027", "FIX-001").withHand("p2", evs(KO5, KO5)).build();
    hitBy(g, "e0", "m0");
    expect(g.player).toBe("p1");
    replaceIt(g);
    expect(board(g, "p1")).toEqual(["n", "m0", "m1"]);
    expect([hand(g, "p1"), life(g, "p1").length]).toEqual([["p1-life-1"], 2]);
    hitBy(g, "e1", "m1");
    expect(mayReplace(g)).toBe(false);
    expect(board(g, "p1")).toEqual(["n", "m0"]);
  });
  it("saves from a return to the hand; it may refuse", () => {
    const g = start("FIX-001").withHand("p2", evs(BOUNCE6)).build();
    hitBy(g, "e0", "m0");
    replaceIt(g);
    expect(board(g, "p1")).toEqual(["n", "m0"]);
    const b = start("FIX-001").withHand("p2", evs(KO5)).build();
    hitBy(b, "e0", "m0");
    refuseReplacement(b);
    expect([board(b, "p1"), life(b, "p1").length]).toEqual([["n"], 3]);
  });
  it("saves from a lost battle too", () => {
    const g = bare("p2").withBoard("p1", [ch("n", "EB05-061"), ch("m", "FIX-001", REST)]).build();
    strike(g, L2, "m");
    spared(g);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["n", "m"], 2]);
  });
  it("saves itself, and one whose power is above 6000 only for now", () => {
    const g = start().withHand("p2", evs(KO5)).build();
    hitBy(g, "e0", "n");
    replaceIt(g);
    expect(board(g, "p1")).toEqual(["n"]);
    const k = start("EB03-041").withHand("p2", evs(KO5)).build();
    expect(pw(k, "p1", "m0")).toBe(8000);
    hitBy(k, "e0", "m0");
    expect(mayReplace(k)).toBe(true);
  });
  it("cannot save 7000 base power, nor anyone at 0 Life", () => {
    const g = start("EB01-032").withHand("p2", evs(KO5)).build();
    hitBy(g, "e0", "m0");
    expect(mayReplace(g)).toBe(false);
    const z = start("FIX-001").withLife("p1", []).withHand("p2", evs(KO5)).build();
    hitBy(z, "e0", "m0");
    expect(mayReplace(z)).toBe(false);
    expect(board(z, "p1")).toEqual(["n"]);
  });
  it("is not for its own player's effects", () => {
    const g = bare().withLeader("p1", "OP05-002").withBoard("p1", [ch("n", "EB05-061"), ch("m", "FIX-001")]).withHand("p1", evs("OP05-059")).build();
    hitBy(g, "e0", "m");
    expect(mayReplace(g)).toBe(false);
    expect(board(g, "p1")).toEqual(["n"]);
  });
  it("plays a red Character of cost 2 at most", () => {
    const g = bare().withHand("p1", cards("n:EB05-061", "a:EB01-005", "b:ST21-005", "c:ST21-006", "d:OP08-035")).build();
    play(g, "n");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect([board(g, "p1"), active(g, "p1"), isRested(g, "p1", "b")]).toEqual([["n", "b"], 7, false]);
  });
});

describe("OP09-065 Sanji", () => {
  const start = () => {
    const g = bare().withHand("p1", cards("s:OP09-065")).withBoard("p2", [ch("a", "EB01-041"), ch("b", "EB02-043"), ch("z", "FIX-001")]).build();
    play(g, "s");
    return g;
  };
  it("returning one DON!!, can attack at once and rests a cost of 6 at most", () => {
    const g = start();
    giveBack(g, 1);
    expect(targets(g)).toEqual(["a", "z"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
    expect(canAttack(g, "s", L2)).toBe(true);
    expect([donDeck(g), active(g, "p1"), rested(g, "p1")]).toEqual([1, 3, 6]);
  });
  it("can return more, and rest nobody", () => {
    const g = start();
    giveBack(g, 4);
    decline(g);
    expect(donDeck(g)).toBe(4);
    expect(canAttack(g, "s", L2)).toBe(true);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("without the cost, neither attacks nor rests", () => {
    const g = start();
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([donDeck(g), canAttack(g, "s", L2), isRested(g, "p2", "z")]).toEqual([0, false, false]);
  });
});

describe("OP10-018 Ten-Layer Igloo", () => {
  const start = () => bare("p2").withHand("p1", cards("s:OP10-018")).withBoard("p1", [ch("m", "FIX-001")]).withBoard("p2", [ch("a", "OP05-044")]).build();
  it("gives 3000 for the battle, takes 2000 from an opposing Leader or Character for the turn", () => {
    const g = pressed(start());
    counterEvent(g, "s");
    expect(targets(g)).toEqual(["m", L1]);
    take(g, L1);
    expect(targets(g)).toEqual(["a", L2]);
    take(g, L2);
    expect([defense(g), pw(g, "p2", L2)]).toEqual([8000, 3000]);
    g.pass();
    expect([pw(g, "p1", L1), pw(g, "p2", L2), pw(g, "p2", "a")]).toEqual([5000, 3000, 10000]);
    g.pass();
    expect(pw(g, "p2", L2)).toBe(5000);
  });
  it("may do only the second half, or neither", () => {
    const g = pressed(start());
    counterEvent(g, "s");
    decline(g);
    take(g, "a");
    expect([defense(g), pw(g, "p2", "a")]).toEqual([5000, 8000]);
    const n = pressed(start());
    counterEvent(n, "s");
    decline(n);
    decline(n);
    expect([defense(n), pw(n, "p2", "a"), pw(n, "p2", L2)]).toEqual([5000, 10000, 5000]);
  });
  it("from Life, gives 1000 for the turn", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "s:OP10-018")).withBoard("p1", [ch("m", "FIX-001")]).build();
    strike(g, L2, L1);
    expect(triggerTargets(g)).toEqual(["m", L1]);
    triggerOn(g, "m");
    expect(pw(g, "p1", "m")).toBe(3000);
    untilTurn(g, 13);
    expect(pw(g, "p1", "m")).toBe(2000);
  });
});

describe("OP05-094 Haute Couture Patch★Work", () => {
  const start = (...more: string[]) => bare().withHand("p1", cards("s:OP05-094", ...more)).withBoard("p2", [ch("c3", "EB02-029", REST), ch("c4", "OP07-027", REST), ch("c1", "FIX-001", REST)]).build();
  it("a cost brought from 3 to 0 can be kept rested for one Refresh Phase", () => {
    const g = start();
    play(g, "s");
    expect(targets(g)).toEqual(["c1", "c3", "c4"]);
    take(g, "c3");
    expect(cost(g.state, "p2", "c3")).toBe(0);
    expect(targets(g)).toEqual(["c3"]);
    take(g, "c3");
    g.pass();
    expect(["c3", "c4", "c1"].map((id) => isRested(g, "p2", id))).toEqual([true, false, false]);
    expect(cost(g.state, "p2", "c3")).toBe(3);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "c3")).toBe(false);
  });
  it("a cost of 4 ends at 1, out of reach of the second half", () => {
    const g = start();
    play(g, "s");
    take(g, "c4");
    expect(offers(g)).toEqual([]);
    expect(cost(g.state, "p2", "c4")).toBe(1);
    g.pass();
    expect(isRested(g, "p2", "c4")).toBe(false);
  });
  it("the two halves can choose different Characters, or nobody", () => {
    const go = () => { const g = start("w:OP17-097"); play(g, "w"); play(g, "s"); return g; };
    const g = go();
    take(g, "c4");
    expect(targets(g)).toEqual(["c1", "c4"]);
    take(g, "c1");
    g.pass();
    expect([isRested(g, "p2", "c1"), isRested(g, "p2", "c4")]).toEqual([true, false]);
    const n = go();
    decline(n);
    decline(n);
    n.pass();
    expect(isRested(n, "p2", "c1")).toBe(false);
  });
  it("from Life, draws two and trashes one", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "s:OP05-094")).withHand("p1", cards("h:FIX-001")).build();
    hitAndTrigger(g);
    expect(targets(g)).toEqual(["h", top("p1"), top("p1", 2)]);
    take(g, "h");
    expect(hand(g, "p1")).toEqual([top("p1"), top("p1", 2)]);
  });
});

describe("OP17-029 Hongo", () => {
  blocks("OP17-029");
  const foes = [ch("a", "FIX-001"), ch("b", "FIX-002"), ch("c", "EB02-029")];
  it("stands up a DON!! and rests up to two of cost 2 at most", () => {
    const g = bare().withHand("p1", cards("s:OP17-029")).withBoard("p2", foes).build();
    play(g, "s");
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([7, 3]);
    expect(targets(g)).toEqual(["a", "b"]);
    choose(g, "a", "b");
    expect(["a", "b", "c"].map((id) => isRested(g, "p2", id))).toEqual([true, true, false]);
  });
  it("may rest only one", () => {
    const g = bare().withHand("p1", cards("s:OP17-029")).withBoard("p2", foes).build();
    play(g, "s");
    allDon(g);
    take(g, "b");
    decline(g);
    expect(["a", "b"].map((id) => isRested(g, "p2", id))).toEqual([false, true]);
  });
});

describe("PRB02-010 Charlotte Pudding", () => {
  const helpers = ["a:OP11-078", "b:OP11-068", "c:OP11-067", "d:OP08-065", "e:OP17-107", "f:OP11-105", "g:OP07-027"];
  const start = (leader: string, foe: number) => {
    const g = dons(lead(leader).withHand("p1", cards("s:PRB02-010", ...helpers)), "p2", { active: foe - 3, rested: 1, leader: 2 }).build();
    play(g, "s");
    return g;
  };
  it("for two DON!!, against 6 on the field, draws two and plays a Big Mom Pirates of 6000 to 8000", () => {
    const g = start(BIGMOM, 6);
    agree(g, 2);
    expect(hand(g, "p1")).toEqual(expect.arrayContaining([top("p1"), top("p1", 2)]));
    expect(donDeck(g)).toBe(2);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c");
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["s", "c"], 3]);
  });
  it("neither draws nor plays against 5, or under another Leader", () => {
    for (const [leader, foe] of [[BIGMOM, 5], ["FIX-LEADER-R", 10]] as const) {
      const g = start(leader, foe);
      agree(g, 2);
      expect(offers(g)).toEqual([]);
      expect([hand(g, "p1").length, board(g, "p1")]).toEqual([7, ["s"]]);
    }
  });
  it("may refuse", () => {
    const g = start(BIGMOM, 10);
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([donDeck(g), hand(g, "p1").length]).toEqual([0, 7]);
  });
});

describe("OP10-030 Smoker", () => {
  const start = (leader = "FIX-LEADER-R", mine: string[] = []) =>
    dons(lead(leader).withBoard("p1", [ch("s", "OP10-030"), ...mine.map((n, i) => ch(`m${i}`, n))]), "p1", { active: 5, rested: 5 });
  it("trashes the Life card it hits, without its [Trigger]", () => {
    const g = start().withLife("p2", lifeOf("p2", 3, "t:EB05-059")).build();
    strike(g, "s", L2);
    expect(canTrigger(g)).toBe(false);
    expect([trash(g, "p2"), hand(g, "p2"), life(g, "p2").length]).toEqual([["t"], [], 2]);
  });
  it("stands up one DON!!, and no second one in the turn", () => {
    const g = start().withHand("p1", cards("h:OP17-029")).build();
    activate(g, "s");
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), isRested(g, "p1", "s")]).toEqual([6, 4, false]);
    if (canActivate(g, "s")) { activate(g, "s"); allDon(g); }
    expect(active(g, "p1")).toBe(6);
    play(g, "h");
    allDon(g);
    expect(active(g, "p1")).toBe(2);
  });
  it("FAQ: the Leader can still stand up two, Urouge at the end of the turn cannot", () => {
    const g = start("OP10-001", ["OP07-021"]).build();
    activate(g, "s");
    allDon(g);
    activate(g, L1);
    allDon(g);
    expect(active(g, "p1")).toBe(8);
    g.pass();
    finish(g);
    expect(active(g, "p1")).toBe(8);
    const free = start("OP10-001", ["OP07-021"]).build();
    free.pass();
    allDon(free);
    expect(active(free, "p1")).toBe(6);
  });
  it("is free again on the next turn", () => {
    const g = start().build();
    activate(g, "s");
    allDon(g);
    untilTurn(g, 13);
    play(g, g.state.players.p1.hand[0]!.instanceId);
    const before = active(g, "p1");
    activate(g, "s");
    allDon(g);
    expect(active(g, "p1")).toBe(before + 1);
  });
});

describe("OP16-038 Let's Go!! To the Navy Headquarters!!", () => {
  const FOUR = ["OP11-064", "ST30-013", "OP16-023", "ST30-002"];
  const start = (mine: string[], activeDon = 10) =>
    dons(bare().withRestedLeader("p1").withHand("p1", cards("s:OP16-038")).withBoard("p1", mine.map((n, i) => ch(`m${i}`, n, REST))), "p1", { active: activeDon }).build();
  const use = (g: Game) => { if (canPlay(g, "s")) { play(g, "s"); accept(g); finish(g); } return g; };
  const up = (g: Game) => [!g.state.players.p1.leaderRested, ...g.state.players.p1.board.map((c) => !c.rested)];
  it("resting 6 more DON!!, stands up the Leader and five different Impel Down", () => {
    const g = use(start([...FOUR, "OP11-063"]));
    expect(up(g)).toEqual([true, true, true, true, true, true]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 7]);
  });
  it("does nothing with a repeated name, only four, or one of another type", () => {
    for (const mine of [[...FOUR, "OP16-036"], FOUR, [...FOUR, "OP07-027"]]) expect(up(use(start(mine)))).not.toContain(true);
  });
  it("needs 7 active DON!! in all", () => {
    expect(up(use(start([...FOUR, "OP11-063"], 7)))).not.toContain(false);
    expect(up(use(start([...FOUR, "OP11-063"], 6)))).not.toContain(true);
  });
  it("may refuse the cost", () => {
    const g = start([...FOUR, "OP11-063"]);
    play(g, "s");
    decline(g);
    expect(up(g)).not.toContain(true);
    expect(active(g, "p1")).toBe(9);
  });
  it("as a [Counter], gives the Leader 3000 for the battle", () => {
    const g = pressed(bare("p2").withHand("p1", cards("s:OP16-038")).build());
    counterEvent(g, "s");
    expect(defense(g)).toBe(8000);
    g.pass();
    expect(pw(g, "p1", L1)).toBe(5000);
  });
});

describe("OP17-003 Izo", () => {
  const start = (leader: string) => {
    const g = lead(leader).withHand("p1", cards("i:OP17-003")).withBoard("p2", [ch("r", "OP05-044", REST), ch("q", "OP05-044")]).build();
    play(g, "i");
    return g;
  };
  it("takes 6000 from a rested Character, under Newgate or a Land of Wano Leader", () => {
    for (const leader of ["OP17-001", WANO]) {
      const g = start(leader);
      expect(targets(g)).toEqual(["r"]);
      expect(canDecline(g)).toBe(true);
      take(g, "r");
      expect([pw(g, "p2", "r"), pw(g, "p2", "q")]).toEqual([4000, 10000]);
      g.pass();
      expect(pw(g, "p2", "r")).toBe(10000);
    }
  });
  it("does not under another Leader", () => {
    const g = start("ST21-001");
    expect(offers(g)).toEqual([]);
    expect(pw(g, "p2", "r")).toBe(10000);
  });
  it("on the turn it is played attacks rested Characters only, never the Leader", () => {
    const g = start("ST21-001");
    expect(["r", "q", L2].map((id) => canAttack(g, "i", id))).toEqual([true, false, false]);
    untilTurn(g, 13);
    expect(canAttack(g, "i", L2)).toBe(true);
  });
});

describe("ST12-003 Dracule Mihawk", () => {
  const start = (others: number) => {
    const g = bare().withBoard("p1", copies(others, "FIX-001", "o").map((c) => ch(c.instanceId, "FIX-001")))
      .withHand("p1", cards("s:ST12-003", "a:ST12-004", "b:ST12-005", "c:ST22-014", "d:OP12-023", "e:OP15-027", "f:OP08-035", "g:OP12-036")).build();
    play(g, "s");
    return g;
  };
  it("as the second Character, plays rested a Muggy Kingdom or a <Slash> of cost 4 at most", () => {
    const g = start(1);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c");
    expect([isRested(g, "p1", "c"), isRested(g, "p1", "s"), active(g, "p1")]).toEqual([true, false, 7]);
  });
  it("does nothing as the third", () => {
    const g = start(2);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toHaveLength(3);
  });
});

describe("OP06-063 Vinsmoke Sora", () => {
  const start = (foe: number, h = "FIX-001", bin = ["a:OP06-066", "b:OP06-060", "c:OP06-067", "d:OP06-072"]) => {
    const g = dons(bare().withHand("p1", cards("s:OP06-063", `h:${h}`)).withTrash("p1", cards(...bin)), "p2", { active: foe }).build();
    play(g, "s");
    return g;
  };
  it("trashing a card with no more DON!! than the opponent, takes back a Vinsmoke of 4000 at most", () => {
    const g = start(10);
    yes(g, "h");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["b"], ["a", "c", "d", "h"]]);
  });
  it("takes nothing with one DON!! more than the opponent", () => {
    const g = start(9);
    if (offers(g).length > 0) yes(g, "h");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toContain("a");
  });
  it("can take back the very card it trashed, and may refuse", () => {
    const g = start(10, "OP06-066", []);
    yes(g, "h");
    choose(g, "h");
    expect(hand(g, "p1")).toEqual(["h"]);
    const no = start(10);
    decline(no);
    expect(offers(no)).toEqual([]);
    expect(hand(no, "p1")).toEqual(["h"]);
  });
});

describe("OP15-084 Dr. Hogback", () => {
  const start = (leader: string) => {
    const g = lead(leader).withHand("p1", cards("s:OP15-084")).build();
    play(g, "s");
    return g;
  };
  it("trashes five from the deck only under a Thriller Bark Pirates Leader", () => {
    expect(trash(start("OP06-080"), "p1")).toEqual(expect.arrayContaining([1, 2, 3, 4, 5].map((n) => top("p1", n))));
    expect(deck(start("OP06-080"), "p1")).toHaveLength(15);
    expect(deck(start("FIX-LEADER-R"), "p1")).toHaveLength(20);
  });
  it("K.O.'d, draws with 6 cards in hand and not with 7", () => {
    const after = (n: number) => {
      const g = doomed("s", "OP15-084").withHand("p1", copies(n, "FIX-001", "h")).build();
      hitBy(g, "e", "s");
      expect(trash(g, "p1")).toEqual(["s"]);
      return hand(g, "p1").length;
    };
    expect([after(0), after(6), after(7)]).toEqual([1, 7, 7]);
  });
});

describe("ST37-014 Eyelashes", () => {
  const can = (...mine: string[]) => {
    const g = bare("p2").withBoard("p1", [ch("s", "ST37-014"), ...mine.map((n, i) => ch(`m${i}`, n))]).withBoard("p2", [ch("x", "FIX-001")]).build();
    attack(g, L2, L1);
    return canBlock(g, "s");
  };
  it("can block alone or among Alabasta Characters, not beside another type", () => {
    expect([can(), can("ST37-004", "ST37-011"), can("ST37-004", "FIX-001")]).toEqual([true, true, false]);
  });
  it("becomes the target and is rested; rested, cannot block", () => {
    const g = bare("p2").withBoard("p1", [ch("s", "ST37-014"), ch("r", "ST37-014", REST)]).build();
    attack(g, L2, L1);
    expect(canBlock(g, "r")).toBe(false);
    block(g, "s");
    expect([isRested(g, "p1", "s"), g.state.activeAttack!.targetInstanceId]).toEqual([true, "s"]);
  });
});

describe("OP09-076 Roronoa Zoro", () => {
  const start = () => {
    const g = dons(bare().withHand("p1", cards("s:OP09-076")), "p1", { active: 5, rested: 2, leader: 2 }).build();
    play(g, "s");
    return g;
  };
  it("returns a rested DON!! and adds an active one", () => {
    const g = start();
    giveBack(g, 1);
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([3, 4, 1]);
  });
  it("can return several, even given ones, but adds one or none", () => {
    const g = start();
    giveBack(g, 2, L1);
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g), g.state.players.p1.leaderAttachedDon.length]).toEqual([3, 5, 2, 0]);
    const none = start();
    giveBack(none, 1);
    decline(none);
    expect([active(none, "p1"), donDeck(none)]).toEqual([2, 2]);
  });
  it("may refuse", () => {
    const g = start();
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([active(g, "p1"), donDeck(g)]).toEqual([2, 1]);
  });
});

describe("OP11-030 Shirahoshi", () => {
  const looked = cards("n:OP11-026", "f:OP11-032", "h:FIX-001", "k:FIX-002", "m:EB02-029", "o:OP11-033");
  const start = () => bare().withBoard("p1", [ch("s", "OP11-030")]).withDeckTop("p1", looked);
  it("resting itself and a DON!!, takes a Neptunian or a Fish-Man Island among five", () => {
    const g = start().build();
    activate(g, "s");
    accept(g);
    expect(targets(g)).toEqual(["f", "n"]);
    expect(canDecline(g)).toBe(true);
    take(g, "f");
    expect(offers(g)[0]).toMatch(/^order:/);
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["f"]);
    expect([deck(g, "p1")[0], deck(g, "p1").slice(-4)]).toEqual(["o", ["m", "k", "h", "n"]]);
    expect([isRested(g, "p1", "s"), active(g, "p1"), rested(g, "p1")]).toEqual([true, 9, 1]);
    expect(canActivate(g, "s")).toBe(false);
  });
  it("cannot be paid with no active DON!!, or when rested; works on the turn it is played", () => {
    expect(canActivate(dons(start(), "p1", { rested: 5 }).build(), "s")).toBe(false);
    expect(canActivate(start().withBoard("p1", [ch("s", "OP11-030", REST)]).build(), "s")).toBe(false);
    expect(canActivate(start().withBoard("p1", [fresh("s", "OP11-030")]).build(), "s")).toBe(true);
  });
  it("may take nothing", () => {
    const g = start().build();
    activate(g, "s");
    accept(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("o");
  });
});

describe("OP14-074 Monet", () => {
  const start = (leader: string) => {
    const g = lead(leader).withHand("p1", cards("s:OP14-074")).withDonDeck("p1", 2).build();
    play(g, "s");
    return g;
  };
  it("adds an active DON!! under a Donquixote Pirates Leader only", () => {
    const g = start("OP14-060");
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([4, 5, 1]);
    const n = start("FIX-LEADER-R");
    expect(offers(n)).toEqual([]);
    expect(donDeck(n)).toBe(2);
  });
  const fallen = (inDeck: number) => {
    const g = doomed("s", "OP14-074").withHand("p1", cards("h:FIX-001")).withDonDeck("p1", inDeck).build();
    hitBy(g, "e", "s");
    return g;
  };
  it("K.O.'d, draws two, trashes one, adds two rested DON!! under any Leader", () => {
    const g = fallen(4);
    expect(targets(g)).toEqual(["h", top("p1"), top("p1", 2)]);
    take(g, "h");
    allDon(g);
    expect(hand(g, "p1")).toEqual([top("p1"), top("p1", 2)]);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([6, 2, 2]);
  });
  it("adds fewer by choice, or when only one is left", () => {
    const g = fallen(4);
    choose(g, "h", "don-1");
    expect(rested(g, "p1")).toBe(1);
    const one = fallen(1);
    choose(one, "h");
    allDon(one);
    expect([rested(one, "p1"), donDeck(one)]).toEqual([1, 0]);
  });
});

describe("OP17-038 I Think He's Seen an Ugly Future...", () => {
  const start = (activeDon: number, mine = [ch("m", "FIX-001")]) =>
    dons(bare().withHand("p1", cards("s:OP17-038")).withBoard("p1", mine).withBoard("p2", [ch("a", "EB01-041"), ch("b", "P-041")]), "p1", { active: activeDon, rested: 3 }).build();
  const someDon = (g: Game) => take(g, offers(g).find((o) => o.startsWith("p1-don"))!);
  it("resting four cards of any kind, rests any opposing Character", () => {
    const g = start(3);
    play(g, "s");
    accept(g);
    choose(g, L1, "m");
    someDon(g);
    if (!offers(g).includes("b")) someDon(g);
    expect([g.state.players.p1.leaderRested, isRested(g, "p1", "m"), active(g, "p1")]).toEqual([true, true, 1]);
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([false, true]);
  });
  it("cannot be paid with three active cards; may be refused", () => {
    const g = start(2, [ch("m", "FIX-001", REST)]);
    if (canPlay(g, "s")) { play(g, "s"); accept(g); finish(g); }
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([false, false]);
    const no = start(5);
    play(no, "s");
    decline(no);
    expect(offers(no)).toEqual([]);
    expect(active(no, "p1")).toBe(5);
  });
  it("as a [Counter], trashing a card, gives 3000 for the battle", () => {
    const g = pressed(bare("p2").withHand("p1", cards("s:OP17-038", "h:FIX-001", "k:FIX-002")).withBoard("p1", [ch("m", "FIX-001")]).build());
    counterEvent(g, "s");
    accept(g);
    expect(targets(g)).toEqual(["h", "k"]);
    take(g, "k");
    expect(targets(g)).toEqual(["m", L1]);
    take(g, L1);
    expect([defense(g), hand(g, "p1")]).toEqual([8000, ["h"]]);
    g.pass();
    expect(pw(g, "p1", L1)).toBe(5000);
  });
  it("gives nothing with no card to trash", () => {
    const g = pressed(bare("p2").withHand("p1", cards("s:OP17-038")).build());
    tryCounter(g, "s");
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(5000);
  });
});

describe("EB03-041 Kujyaku", () => {
  const mine = () => [ch("k", "EB03-041"), ch("six", "OP11-017"), ch("eight", "OP11-119"), ch("navy", "OP11-093")];
  it("in the opponent's turn only, gives 2000 to the SWORD of cost 6 at most, itself included", () => {
    const g = bare("p2").withBoard("p1", mine()).withBoard("p2", [ch("x", "OP11-017")]).build();
    const all = () => ["k", "six", "eight", "navy"].map((id) => pw(g, "p1", id));
    expect(all()).toEqual([8000, 9000, 9000, 7000]);
    expect(pw(g, "p2", "x")).toBe(7000);
    g.pass();
    expect(all()).toEqual([6000, 7000, 9000, 7000]);
  });
  it("looks at the present cost: 6 raised to 8 is out, 4 raised to 6 is in", () => {
    const g = bare("p2").withBoard("p1", [...mine(), ch("d", "EB04-046")]).build();
    expect([cost(g.state, "p1", "six"), cost(g.state, "p1", "k")]).toEqual([8, 6]);
    expect([pw(g, "p1", "six"), pw(g, "p1", "k")]).toEqual([7000, 8000]);
  });
  const start = (...h: string[]) => {
    const g = bare().withHand("p1", cards("k:EB03-041", ...h)).build();
    play(g, "k");
    return g;
  };
  it("played, may trash a Navy card to draw two", () => {
    const g = start("n:OP11-093", "e:OP12-057", "o:FIX-001");
    accept(g);
    expect(targets(g)).toEqual(["e", "n"]);
    take(g, "n");
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["n"], ["e", "o", top("p1"), top("p1", 2)]]);
    const no = start("n:OP11-093");
    decline(no);
    expect(hand(no, "p1")).toEqual(["n"]);
  });
  it("draws nothing without a Navy card", () => {
    const g = start("o:FIX-001");
    if (offers(g).length > 0) yes(g, "o");
    expect(hand(g, "p1")).toEqual(["o"]);
  });
});

/** Plays a Character that looks at the top of the deck: takes `pickOne`, puts the others back in the opposite order. */
const searches = (number: string, looked: string[], wanted: string[], pickOne: string, leader = "FIX-LEADER-R") => {
  const ready = () => {
    const g = lead(leader).withHand("p1", cards(`s:${number}`)).withDeckTop("p1", cards(...looked)).build();
    play(g, "s");
    return g;
  };
  it("takes one right card and puts the rest at the bottom in the chosen order", () => {
    const g = ready();
    expect(targets(g)).toEqual(wanted);
    expect(canDecline(g)).toBe(true);
    take(g, pickOne);
    const rest = looked.map((l) => l.split(":")[0]!).filter((id) => id !== pickOne);
    expect(offers(g)[0]).toMatch(/^order:/);
    order(g, ...rest.map((_, i) => rest.length - 1 - i));
    expect(hand(g, "p1")).toEqual([pickOne]);
    expect(deck(g, "p1").slice(-rest.length)).toEqual([...rest].reverse());
    expect(deck(g, "p1")[0]).toBe(top("p1"));
  });
  it("may take nothing", () => {
    const g = ready();
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe(top("p1"));
    expect(deck(g, "p1")).toHaveLength(20 + looked.length);
  });
};

describe("OP06-050 Tashigi", () => {
  searches("OP06-050", ["a:OP11-093", "b:OP12-057", "c:FIX-001", "d:OP11-007", "e:ST21-005"], ["a", "b"], "b");
  it("does not see the sixth card", () => {
    const g = bare().withHand("p1", cards("s:OP06-050")).withDeckTop("p1", cards("a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001", "e:FIX-001", "f:OP11-093")).build();
    play(g, "s");
    expect(targets(g).filter((o) => !o.startsWith("order"))).toEqual([]);
    finish(g);
    expect(deck(g, "p1")[0]).toBe("f");
  });
});

describe("OP12-108 Donquixote Rosinante", () => {
  searches("OP12-108", ["a:ST10-010", "b:OP05-069", "c:OP12-108", "d:OP10-073", "e:FIX-001"], ["a", "b"], "a");
});

describe("OP15-026 Jango", () => {
  searches("OP15-026", ["a:EB02-029", "b:FIX-001", "c:OP15-116"], ["a"], "a");
  const start = (split: { active?: number; rested?: number }, foes = [ch("a", "EB01-041"), ch("b", "FIX-001")]) =>
    dons(bare().withBoard("p1", [ch("s", "OP15-026")]).withBoard("p2", foes), "p2", split).build();
  it("trashed, gives a rested DON!! of the opponent to one of its Characters", () => {
    const g = start({ active: 3, rested: 2 });
    activate(g, "s");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect([trash(g, "p1"), dn(g, "p2", "b"), active(g, "p2"), rested(g, "p2")]).toEqual([["s"], 1, 3, 1]);
  });
  it("cannot give an active one", () => {
    const g = start({ active: 3 });
    if (canActivate(g, "s")) { activate(g, "s"); accept(g); choose(g, "b"); }
    expect([active(g, "p2"), dn(g, "p2", "b")]).toEqual([3, 0]);
  });
});

describe("OP12-031 Tashigi", () => {
  const ZORO = "OP12-020";
  const start = (leader: string, before = false) => {
    const g = lead(leader).withHand("p1", cards("w:OP05-094", "s:OP12-031")).withBoard("p2", [ch("a", "EB01-041"), ch("b", "EB02-043"), ch("c", "FIX-001")]).build();
    if (before) { play(g, "w"); take(g, "b"); finish(g); expect(cost(g.state, "p2", "b")).toBe(4); }
    play(g, "s");
    return g;
  };
  const onLeader = (g: Game) => g.state.players.p1.leaderAttachedDon.length;
  it("rests a Character of base cost 6 at most, whatever its present cost", () => {
    for (const before of [false, true]) {
      const g = start("FIX-LEADER-R", before);
      expect(targets(g)).toEqual(["a", "c"]);
      expect(canDecline(g)).toBe(true);
      take(g, "a");
      expect(isRested(g, "p2", "a")).toBe(true);
    }
  });
  it("gives no DON!! to another Leader", () => {
    const g = start("OP15-001");
    take(g, "a");
    finish(g);
    expect([onLeader(g), rested(g, "p1")]).toEqual([0, 5]);
  });
  it("gives three rested DON!! to a Zoro Leader, even when it rests nobody", () => {
    const g = start(ZORO);
    decline(g);
    allDon(g);
    expect([onLeader(g), active(g, "p1"), rested(g, "p1")]).toEqual([3, 5, 2]);
  });
  it("lets its player give fewer than three", () => {
    const g = start(ZORO);
    take(g, "a");
    expect(offers(g)).toContain("don-1");
    take(g, "don-1");
    expect(onLeader(g)).toBe(1);
  });
});

describe("OP15-007 Gin", () => {
  const start = (leader: string) => {
    const g = lead(leader).withHand("p1", cards("s:OP15-007", "a:EB01-032", "b:EB01-041", "c:FIX-001", "d:OP12-057")).build();
    play(g, "s");
    return g;
  };
  it("under an East Blue Leader, plays any Character of cost 5 at most", () => {
    const g = start("OP15-001");
    expect(targets(g)).toEqual(["a", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect([board(g, "p1"), active(g, "p1"), isRested(g, "p1", "a")]).toEqual([["s", "a"], 4, false]);
  });
  it("plays nobody under another Leader", () => {
    const g = start("FIX-LEADER-R");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["s"]);
  });
});

describe("OP15-008 Krieg", () => {
  const start = (split: Parameters<typeof dons>[2], foes = [ch("a", "EB01-041"), ch("b", "OP05-044"), ch("c", "FIX-002")]) => {
    const g = dons(bare().withHand("p1", cards("s:OP15-008")).withBoard("p2", foes), "p2", split).build();
    play(g, "s");
    return g;
  };
  const all = (g: Game) => ["a", "b", "c"].map((id) => pw(g, "p2", id));
  it("gives three rested DON!! to one Character and can attack at once", () => {
    const g = start({ active: 5, rested: 4 });
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    allDon(g);
    expect([dn(g, "p2", "a"), active(g, "p2"), rested(g, "p2")]).toEqual([3, 5, 1]);
    expect(canAttack(g, "s", L2)).toBe(true);
  });
  it("gives what there is, never active DON!!", () => {
    const g = start({ active: 5, rested: 2 });
    choose(g, "a");
    allDon(g);
    expect([dn(g, "p2", "a"), active(g, "p2")]).toEqual([2, 5]);
  });
  it("can give one or two of three", () => {
    const g = start({ active: 5, rested: 3 });
    take(g, "a");
    expect(offers(g).filter((o) => o.startsWith("don-"))).toEqual(expect.arrayContaining(["don-1", "don-2"]));
  });
  it("FAQ: attacks at once even when it gives none, by choice or for lack of Characters", () => {
    const g = start({ active: 5, rested: 3 });
    decline(g);
    expect([dn(g, "p2", "a"), canAttack(g, "s", L2)]).toEqual([0, true]);
    expect(canAttack(start({ rested: 3 }, []), "s", L2)).toBe(true);
  });
  it("then takes 1000 per DON!!, once, for the turn", () => {
    const g = start({ active: 5, rested: 3 }, [ch("a", "EB01-041")]);
    take(g, "a");
    allDon(g);
    activate(g, "s");
    expect(pw(g, "p2", "a")).toBe(5000);
    expect(canActivate(g, "s")).toBe(false);
    g.pass();
    expect(pw(g, "p2", "a")).toBe(8000);
  });
  it("counts for each Character its own DON!! only", () => {
    const g = start({ active: 5, rested: 3, on: { b: 1 } });
    take(g, "a");
    allDon(g);
    activate(g, "s");
    expect(all(g)).toEqual([5000, 9000, 4000]);
  });
  it("cannot do that on a later turn", () => {
    const g = dons(bare().withBoard("p1", [ch("s", "OP15-008")]).withBoard("p2", [ch("a", "EB01-041")]), "p2", { on: { a: 3 } }).build();
    if (canActivate(g, "s")) activate(g, "s");
    expect(pw(g, "p2", "a")).toBe(8000);
  });
});

describe("OP15-017 Morgan", () => {
  blocks("OP15-017");
  const start = (foe: Parameters<typeof dons>[2], own: Parameters<typeof dons>[2], foes = [ch("a", "EB01-041"), ch("b", "FIX-001")]) =>
    dons(dons(bare().withBoard("p1", [ch("s", "OP15-017")]).withBoard("p2", foes), "p2", foe), "p1", own).build();
  const go = (g: Game) => { activate(g, "s"); accept(g); choose(g, "a"); return g; };
  it("gives an opposing rested DON!! to an opposing Character, then one of its own to its own side, once per turn", () => {
    const g = go(start({ active: 2, rested: 3 }, { active: 2, rested: 2 }));
    expect([dn(g, "p2", "a"), rested(g, "p2")]).toEqual([1, 2]);
    expect(canDecline(g)).toBe(true);
    take(g, L1);
    expect([g.state.players.p1.leaderAttachedDon.length, active(g, "p1"), rested(g, "p1"), rested(g, "p2")]).toEqual([1, 2, 1, 2]);
    expect(canActivate(g, "s")).toBe(false);
  });
  it("FAQ: or another opposing one to the opposing Leader or a Character", () => {
    const g = go(start({ active: 2, rested: 3 }, { rested: 2 }));
    take(g, L2);
    expect([g.state.players.p2.leaderAttachedDon.length, rested(g, "p2"), rested(g, "p1")]).toEqual([1, 1, 2]);
    const c = go(start({ active: 2, rested: 3 }, { rested: 2 }));
    take(c, "b");
    expect([dn(c, "p2", "b"), rested(c, "p2")]).toEqual([1, 1]);
  });
  it("each side needs a rested DON!! of its own", () => {
    expect(targets(go(start({ active: 2, rested: 3 }, { active: 4 })))).toEqual(["a", "b", L2]);
    expect(targets(go(start({ active: 2, rested: 1 }, { rested: 4 })))).toEqual([L1, "s"]);
  });
  it("FAQ: cannot be used with no opposing Character or no opposing rested DON!!", () => {
    expect(canActivate(start({ rested: 3 }, { rested: 2 }, []), "s")).toBe(false);
    expect(canActivate(start({ active: 3 }, { rested: 2 }), "s")).toBe(false);
  });
});

describe("OP15-081 Sanji", () => {
  const after = (leader: string) => {
    const g = lead(leader).withHand("p1", cards("s:OP15-081")).build();
    play(g, "s");
    return [trash(g, "p1"), deck(g, "p1").length];
  };
  it("trashes five from the deck only under a Straw Hat Crew Leader", () => {
    expect(after("OP15-022")).toEqual([[1, 2, 3, 4, 5].map((n) => top("p1", n)), 15]);
    expect(after("OP11-022")).toEqual([[], 20]);
  });
});

describe("OP17-023 Nami", () => {
  const start = (m: string, nami = {}) => bare("p2").withBoard("p1", [ch("n", "OP17-023", nami), ch("m", m)]);
  it("rests to save a Straw Hat Crew or an East Blue, or itself, from a K.O.", () => {
    for (const [m, victim] of [["OP09-063", "m"], ["EB02-029", "m"], ["FIX-001", "n"]] as const) {
      const g = start(m).withHand("p2", cards(`e:${KO5}`)).build();
      hitBy(g, "e", victim);
      expect(g.player).toBe("p1");
      replaceIt(g);
      expect([board(g, "p1"), isRested(g, "p1", "n")]).toEqual([["n", "m"], true]);
    }
  });
  it("saves from a lost battle; may refuse", () => {
    for (const save of [true, false]) {
      const g = bare("p2").withBoard("p1", [ch("n", "OP17-023"), ch("m", "EB02-029", REST)]).build();
      strike(g, L2, "m");
      spared(g, save);
      expect([board(g, "p1"), isRested(g, "p1", "n")]).toEqual(save ? [["n", "m"], true] : [["n"], false]);
    }
  });
  it("cannot save another type, nor when already rested, nor from a return to the hand", () => {
    const no = (g: Game) => { hitBy(g, "e", "m"); expect(mayReplace(g)).toBe(false); expect(board(g, "p1")).toEqual(["n"]); };
    no(start("FIX-002").withHand("p2", cards(`e:${KO5}`)).build());
    no(start("EB02-029", REST).withHand("p2", cards(`e:${KO5}`)).build());
    no(start("EB02-029").withHand("p2", cards(`e:${BOUNCE6}`)).build());
  });
  it("FAQ: saves two that would be K.O.'d together", () => {
    const g = bare("p2").withBoard("p1", [ch("n", "OP17-023"), ch("a", "OP12-067", REST), ch("b", "EB02-029", REST)]).withHand("p2", cards("e:OP06-040")).build();
    play(g, "e");
    choose(g, "a", "b");
    for (let i = 0; i < 2 && mayReplace(g); i += 1) replaceIt(g);
    expect([board(g, "p1"), isRested(g, "p1", "n")]).toEqual([["n", "a", "b"], true]);
  });
});

describe("OP17-065 Queen", () => {
  it("trashes the Life card it hits, without its [Trigger]", () => {
    const g = bare().withBoard("p1", [ch("s", "OP17-065")]).withLife("p2", lifeOf("p2", 3, "t:EB05-059")).build();
    strike(g, "s", L2);
    expect(canTrigger(g)).toBe(false);
    expect([trash(g, "p2"), hand(g, "p2")]).toEqual([["t"], []]);
  });
  const start = () => {
    const g = bare().withHand("p1", cards("s:OP17-065")).withBoard("p2", [ch("a", "EB01-032"), ch("b", "FIX-001"), ch("c", "FIX-002"), ch("d", "EB01-041")]).build();
    play(g, "s");
    return g;
  };
  it("for a DON!!, draws and stops the attacks of two of cost 5 at most through the opponent's turn", () => {
    const g = start();
    agree(g, 1);
    expect([hand(g, "p1"), donDeck(g)]).toEqual([[top("p1")], 1]);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    expect(canDecline(g)).toBe(true);
    choose(g, "a", "b");
    expect(offers(g)).toEqual([]);
    g.pass();
    expect(["a", "b", "c", "d"].map((id) => canAttack(g, id))).toEqual([false, false, true, true]);
    untilTurn(g, 14);
    expect(["a", "b"].map((id) => canAttack(g, id))).toEqual([true, true]);
  });
  it("without the cost, does nothing", () => {
    const g = start();
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([hand(g, "p1").length, donDeck(g)]).toEqual([0, 0]);
    g.pass();
    expect(canAttack(g, "a")).toBe(true);
  });
});

describe("OP09-098 Black Hole", () => {
  const TEACH = "OP16-080";
  const start = (foes: string[], leader = TEACH, foeLeader = "FIX-LEADER-B") =>
    lead(leader).withLeader("p2", foeLeader).withHand("p1", cards("s:OP09-098", "w:OP05-094")).withBoard("p2", foes.map((n, i) => ch(`f${i}`, n))).build();
  it("K.O.s a cost of 4 at most, whose [On K.O.] stays silent", () => {
    const g = start(["OP15-041", "OP07-027"]);
    play(g, "s");
    expect(targets(g)).toEqual(["f0", "f1"]);
    expect(canDecline(g)).toBe(true);
    take(g, "f0");
    expect([board(g, "p2"), trash(g, "p2"), hand(g, "p2")]).toEqual([["f1"], ["f0"], []]);
  });
  it("only negates a cost of 5 or more, for this turn", () => {
    const g = start(["ST27-003", "EB01-032"]);
    play(g, "s");
    take(g, "f0");
    expect(board(g, "p2")).toEqual(["f0", "f1"]);
    attack(g, L1, L2);
    expect(canBlock(g, "f0")).toBe(false);
    while (g.state.activeAttack) g.pass();
    untilTurn(g, 13);
    attack(g, L1, L2);
    expect(canBlock(g, "f0")).toBe(true);
  });
  it("FAQ: K.O.s a cost of 7 lowered to 4 before", () => {
    const g = start(["EB02-043"]);
    play(g, "w");
    choose(g, "f0");
    finish(g);
    play(g, "s");
    choose(g, "f0");
    expect(board(g, "p2")).toEqual([]);
  });
  it("counts the cost after the negation: its own increase is lost, another card's stays", () => {
    const g = start(["OP17-094"], TEACH, "OP17-079");
    expect(cost(g.state, "p2", "f0")).toBe(13);
    play(g, "s");
    choose(g, "f0");
    expect(board(g, "p2")).toEqual([]);
    const d = start(["OP12-052", "EB04-046"]);
    expect(cost(d.state, "p2", "f0")).toBe(6);
    play(d, "s");
    take(d, "f0");
    expect(board(d, "p2")).toEqual(["f0", "f1"]);
  });
  it("does nothing without a Blackbeard Pirates Leader, or by choice", () => {
    const g = start(["OP15-041"], "FIX-LEADER-R");
    if (canPlay(g, "s")) play(g, "s");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["f0"]);
    const no = start(["OP15-041"]);
    play(no, "s");
    decline(no);
    expect(board(no, "p2")).toEqual(["f0"]);
  });
  it("from Life, negates an opposing Leader or Character for the turn, with any Leader", () => {
    const go = (target: string) => {
      const g = dons(bare("p2").withLeader("p2", NAVY).withLife("p1", lifeOf("p1", 3, "s:OP09-098")).withBoard("p2", [ch("k", "OP10-030"), ch("z", "FIX-001")]), "p2", { active: 3, rested: 5 }).build();
      strike(g, L2, L1);
      expect(triggerTargets(g)).toEqual(["k", L2, "z"].sort());
      triggerOn(g, target);
      return g;
    };
    const l = go(L2);
    expect([canActivate(l, L2), canActivate(l, "k")]).toEqual([false, true]);
    const k = go("k");
    expect([canActivate(k, L2), canActivate(k, "k"), board(k, "p2")]).toEqual([true, false, ["k", "z"]]);
    untilTurn(k, 14);
    play(k, k.state.players.p2.hand[0]!.instanceId);
    expect(canActivate(k, "k")).toBe(true);
  });
});

describe("OP12-047 Sengoku", () => {
  const start = (...h: string[]) => {
    const g = bare().withHand("p1", cards("s:OP12-047", ...h))
      .withDeckTop("p1", cards("a:OP11-093", "b:OP12-057", "c:OP06-049", "d:FIX-001", "e:OP12-035", "f:OP11-093")).build();
    play(g, "s");
    return g;
  };
  it("trashing a card, takes up to two Navy among five, never a Sengoku", () => {
    const g = start("h:FIX-001", "k:FIX-002");
    yes(g, "h");
    expect(targets(g)).toEqual(["a", "b", "e"]);
    choose(g, "a", "e");
    finish(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["k", "a", "e"], ["h"]]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(sorted(deck(g, "p1").slice(-3))).toEqual(["b", "c", "d"]);
  });
  it("may take only one", () => {
    const g = start("h:FIX-001", "k:FIX-002");
    yes(g, "h");
    take(g, "b");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["k", "b"]);
    expect(sorted(deck(g, "p1").slice(-4))).toEqual(["a", "c", "d", "e"]);
  });
  it("lets the player order the cards that go to the bottom", () => {
    const g = start("h:FIX-001", "k:FIX-002");
    yes(g, "h");
    take(g, "b");
    decline(g);
    expect(offers(g)[0]).toMatch(/^order:/);
    order(g, 3, 2, 1, 0);
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "d", "c", "a"]);
  });
  it("does nothing if refused, or with an empty hand", () => {
    const g = start("h:FIX-001");
    decline(g);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([["h"], "a"]);
    const none = start();
    if (offers(none).length > 0) accept(none);
    expect(offers(none)).toEqual([]);
    expect([hand(none, "p1"), deck(none, "p1")[0]]).toEqual([[], "a"]);
  });
});

describe("OP12-057 Ice Block Pheasant Peck", () => {
  const held = () => {
    const g = pressed(bare("p2").withHand("p1", cards("s:OP12-057", "h:FIX-001", "k:FIX-002")).withBoard("p1", [ch("m", "FIX-001")]).build());
    counterEvent(g, "s");
    return g;
  };
  it("lets its player choose the Leader or any Character, or nobody", () => {
    const g = held();
    expect(targets(g)).toEqual(["m", L1]);
    expect(canDecline(g)).toBe(true);
  });
  it("gives 4000 for the battle, then trashes a card", () => {
    const g = held();
    if (offers(g).includes(L1)) take(g, L1);
    expect(defense(g)).toBe(9000);
    expect(targets(g)).toEqual(["h", "k"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual(["k"]);
    g.pass();
    expect([pw(g, "p1", L1), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("FAQ: can be used as the last card in hand", () => {
    const g = pressed(bare("p2").withHand("p1", cards("s:OP12-057")).build());
    counterEvent(g, "s");
    choose(g, L1);
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(9000);
  });
  const hit = (...h: string[]) => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "s:OP12-057")).withHand("p1", cards(...h)).build();
    hitAndTrigger(g);
    return g;
  };
  it("from Life, may trash a card to draw one", () => {
    const g = hit("h:FIX-001", "k:FIX-002");
    yes(g, "h");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["k", top("p1")], ["h", "s"]]);
    const none = hit();
    if (offers(none).length > 0) accept(none);
    expect(hand(none, "p1").filter((id) => id !== "s")).toEqual([]);
  });
});

describe("OP14-061 Vergo", () => {
  const start = (...mine: string[]) => bare("p2").withBoard("p1", [ch("v", "OP14-061"), ...mine.map((n, i) => ch(`m${i}`, n))]);
  it("returns a DON!! to save a Donquixote Pirates from an effect, once per turn", () => {
    const g = start("OP10-073", "OP12-111").withHand("p2", cards(`e:${BOUNCE6}`, `k:${KO5}`)).build();
    hitBy(g, "e", "m0");
    replaceIt(g);
    pay(g, 1, "active");
    expect([board(g, "p1"), donDeck(g), active(g, "p1")]).toEqual([["v", "m0", "m1"], 1, 9]);
    hitBy(g, "k", "m1");
    expect(mayReplace(g)).toBe(false);
    expect(board(g, "p1")).toEqual(["v", "m0"]);
  });
  it("saves itself; may refuse", () => {
    const go = () => { const g = start().withHand("p2", cards(`k:${KO5}`)).build(); hitBy(g, "k", "v"); return g; };
    const g = go();
    replaceIt(g);
    pay(g, 1);
    expect(board(g, "p1")).toEqual(["v"]);
    const no = go();
    refuseReplacement(no);
    expect([board(no, "p1"), donDeck(no)]).toEqual([[], 0]);
  });
  it("cannot save another type, nor without DON!!, nor from a battle", () => {
    const g = start("FIX-002").withHand("p2", cards(`k:${KO5}`)).build();
    hitBy(g, "k", "m0");
    expect([mayReplace(g), board(g, "p1")]).toEqual([false, ["v"]]);
    const poor = dons(start("OP10-073").withHand("p2", cards(`k:${KO5}`)), "p1", {}).build();
    hitBy(poor, "k", "m0");
    expect([mayReplace(poor), board(poor, "p1")]).toEqual([false, ["v"]]);
    const lost = bare("p2").withBoard("p1", [ch("v", "OP14-061"), ch("m", "OP12-111", REST)]).build();
    strike(lost, L2, "m");
    expect([offers(lost), board(lost, "p1")]).toEqual([[], ["v"]]);
  });
  it("attacking, may return a DON!! to take 2000 from a Character for the turn", () => {
    const go = () => { const g = bare().withBoard("p1", [ch("v", "OP14-061")]).withBoard("p2", [ch("a", "EB01-041"), ch("b", "FIX-002")]).build(); attack(g, "v", L2); return g; };
    const g = go();
    agree(g, 1);
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    while (g.state.activeAttack) g.pass();
    expect([pw(g, "p2", "a"), pw(g, "p2", "b"), donDeck(g)]).toEqual([6000, 4000, 1]);
    g.pass();
    expect(pw(g, "p2", "a")).toBe(8000);
    const no = go();
    decline(no);
    expect(offers(no)).toEqual([]);
    expect([pw(no, "p2", "a"), donDeck(no)]).toEqual([8000, 0]);
  });
});

describe("OP15-116 Gum-Gum Golden Rifle", () => {
  const start = (leader: string, lives: number, ...h: string[]) => {
    const g = lead(leader).withLife("p1", lifeOf("p1", lives)).withHand("p1", cards("s:OP15-116", ...h)).build();
    play(g, "s");
    return g;
  };
  const SH = "ST21-001";
  it("trashes the top Life card, adds the top of the deck in its place, trashes a card from hand", () => {
    const g = start(SH, 2, "h:FIX-001", "k:FIX-002");
    choose(g, top("p1"));
    expect(targets(g)).toEqual(["h", "k"]);
    expect(canDecline(g)).toBe(false);
    take(g, "k");
    expect(life(g, "p1")).toEqual([top("p1"), "p1-l-2"]);
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["h"], ["k", "p1-l-1", "s"]]);
  });
  it("may add no Life card, and still trashes from hand", () => {
    const g = start(SH, 2, "h:FIX-001", "k:FIX-002");
    decline(g);
    choose(g, "h");
    expect([life(g, "p1"), hand(g, "p1")]).toEqual([["p1-l-2"], ["k"]]);
  });
  it("FAQ: adds the Life card even from 0 Life and with an empty hand", () => {
    const g = start(SH, 0);
    choose(g, top("p1"));
    expect([life(g, "p1"), hand(g, "p1")]).toEqual([[top("p1")], []]);
  });
  it("FAQ: does nothing at all under another Leader", () => {
    const g = start("OP11-022", 2, "h:FIX-001");
    expect(offers(g)).toEqual([]);
    expect([life(g, "p1").length, hand(g, "p1")]).toEqual([2, ["h"]]);
  });
  it("as a [Counter], gives any Leader 4000 for the battle", () => {
    const g = pressed(bare("p2").withHand("p1", cards("s:OP15-116")).build());
    counterEvent(g, "s");
    expect(defense(g)).toBe(9000);
    g.pass();
    expect(pw(g, "p1", L1)).toBe(5000);
  });
});

describe("OP16-032 Boa Hancock", () => {
  it("cannot be blocked", () => {
    const go = (attacker: string) => {
      const g = bare().withBoard("p1", [ch("s", "OP16-032")]).withBoard("p2", [ch("b", "OP09-054")]).build();
      attack(g, attacker, L2);
      return canBlock(g, "b");
    };
    expect([go("s"), go(L1)]).toEqual([false, true]);
  });
  const start = () => {
    const g = bare().withHand("p1", cards("s:OP16-032", "r:ST10-017")).withBoard("p2", [ch("a", "EB01-041"), ch("b", "OP09-054"), ch("c", "FIX-001"), ch("l", "P-022")]).build();
    play(g, "s");
    return g;
  };
  it("one Character other than Luffy cannot attack through the opponent's turn", () => {
    const g = start();
    expect(targets(g)).toEqual(["a", "b", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    g.pass();
    expect([canAttack(g, "a"), canAttack(g, "c")]).toEqual([false, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("nor block, nor be rested by an effect", () => {
    const g = start();
    take(g, "b");
    play(g, "r");
    choose(g, ...targets(g).filter((id) => id === "b"));
    finish(g);
    expect(isRested(g, "p2", "b")).toBe(false);
    attack(g, L1, L2);
    expect(canBlock(g, "b")).toBe(false);
    while (g.state.activeAttack) g.pass();
    untilTurn(g, 13);
    attack(g, L1, L2);
    expect(canBlock(g, "b")).toBe(true);
  });
});

describe("ST27-003 Kuzan", () => {
  blocks("ST27-003");
  const start = (...bin: string[]) => {
    const g = bare("p2").withBoard("p1", [ch("s", "ST27-003")]).withTrash("p1", cards(...bin)).withHand("p2", cards(`e:${KOANY}`)).build();
    hitBy(g, "e", "s");
    return g;
  };
  it("K.O.'d, plays rested a Blackbeard Pirates of cost 5 at most from the trash", () => {
    const g = start("a:OP10-084", "b:OP09-082", "c:OP16-108", "d:OP09-094", "f:FIX-001");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a"), active(g, "p1")]).toEqual([["a"], true, 10]);
  });
  it("cannot play itself back; may play nobody", () => {
    const g = start();
    expect(targets(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["s"]);
    const no = start("a:OP10-084");
    decline(no);
    expect(board(no, "p1")).toEqual([]);
  });
});

describe("OP14-067 Dellinger", () => {
  const start = () => {
    const g = doomed("s", "OP14-067").withDonDeck("p1", 2).withDeckTop("p1", cards("a:OP10-073", "b:FIX-001", "c:OP12-108", "d:FIX-002", "x:OP14-067", "f:OP10-068")).build();
    hitBy(g, "e", "s");
    return g;
  };
  it("K.O.'d, adds a rested DON!! and takes a Donquixote Pirates among five", () => {
    const g = start();
    allDon(g);
    expect([rested(g, "p1"), active(g, "p1"), donDeck(g)]).toEqual([1, 8, 1]);
    expect(targets(g)).toEqual(["a", "c", "x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect([deck(g, "p1")[0], deck(g, "p1").slice(-4)]).toEqual(["f", ["x", "d", "b", "a"]]);
  });
  it("may do neither", () => {
    const g = start();
    decline(g);
    finish(g);
    expect([donDeck(g), hand(g, "p1").length]).toEqual([2, 0]);
  });
});

describe("OP15-025 Kuro", () => {
  blocks("OP15-025");
  type Split = Parameters<typeof dons>[2];
  const start = (split: Split, foes = [ch("a", "EB01-041", REST), ch("b", "OP05-044", REST)]) => {
    const g = dons(bare().withHand("p1", cards("s:OP15-025")).withBoard("p2", foes), "p2", split).build();
    play(g, "s");
    return g;
  };
  const area = (g: Game) => active(g, "p2") + rested(g, "p2");
  it("gives two DON!! of the opponent to one of its Characters, or none", () => {
    const g = start({ active: 5, rested: 4 });
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    for (let i = 0; i < 3 && offers(g).length > 0; i += 1) take(g, offers(g)[0]!);
    expect([dn(g, "p2", "a"), area(g)]).toEqual([2, 7]);
    const no = start({ active: 5, rested: 4 });
    decline(no);
    expect([dn(no, "p2", "a"), area(no)]).toEqual([0, 9]);
  });
  it("can use active ones only, or rested ones only, when there are no others", () => {
    for (const split of [{ active: 4 }, { rested: 4 }]) {
      const g = start(split);
      take(g, "a");
      allDon(g);
      expect([dn(g, "p2", "a"), area(g)]).toEqual([2, 2]);
    }
  });
  it("lets its player give a single one", () => {
    const g = start({ rested: 4 });
    take(g, "a");
    expect(offers(g)).toContain("don-1");
  });
  it("FAQ: lets its player choose between active and rested ones", () => {
    const g = start({ active: 5, rested: 4 });
    take(g, "a");
    expect(offers(g).length).toBeGreaterThan(1);
  });
  /** a: rested with 3; b: rested with 2; c: active with 3. */
  const marked = () => {
    const g = start({ on: { a: 3, b: 2, c: 3 } }, [ch("a", "EB01-041", REST), ch("b", "OP05-044", REST), ch("c", "EB02-043")]);
    if (offers(g).length > 0) decline(g);
    g.pass();
    return g;
  };
  it("at the end of the turn, keeps rested one that is rested with three DON!! or more", () => {
    const g = marked();
    expect(targets(g)).toEqual(["a"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect([g.state.turn, isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([12, true, false]);
    expect(active(g, "p2")).toBeGreaterThanOrEqual(8);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("may keep nobody", () => {
    const g = marked();
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
});
