// Referee tests, batch G07: much played cards. Written from the official texts, FAQs and Comprehensive Rules only.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character as ch, copies, instance, type Game } from "../support/index.js";
import { allDon, attack, cost, offers, power, take } from "./table.js";
import {
  accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent,
  deck, decline, defense, dons, finish, hand, hitAndTrigger, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger,
  triggerTargets, untilTurn,
} from "./C-help.js";
import { agree, mayReplace, opts, pick, refuseReplacement, replaceIt } from "./b-kit.js";

const L1 = "p1-leader";
const L2 = "p2-leader";
const REST = { rested: true };
const NAVY = "OP10-001";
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

describe("OP11-008 Doll", () => {
  const doll = (leader = NAVY) => lead(leader).withHand("p1", cards("d:OP11-008", "h:FIX-001", "k:FIX-002")).withBoard("p2", [ch("x", "OP05-044"), ch("z", "EB01-005")]);
  blocks("OP11-008");
  it("trashes a card of choice to take 6000 power, for this turn", () => {
    const g = doll().build();
    play(g, "d");
    accept(g);
    expect(targets(g)).toEqual(["h", "k"]);
    take(g, "k");
    expect(targets(g)).toEqual(["x", "z"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect([pw(g, "p2", "x"), pw(g, "p2", "z")]).toEqual([4000, 3000]);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["h"], ["k"]]);
    g.pass();
    expect(pw(g, "p2", "x")).toBe(10000);
  });
  it("does not K.O. a Character left without power", () => {
    const g = doll().build();
    play(g, "d");
    yes(g, "h", "z");
    expect(pw(g, "p2", "z")).toBe(-3000);
    expect(board(g, "p2")).toEqual(["x", "z"]);
  });
  it("may keep the card, and asks nothing with an empty hand", () => {
    const g = doll().build();
    play(g, "d");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([hand(g, "p1"), pw(g, "p2", "x")]).toEqual([["h", "k"], 10000]);
    const none = doll().withHand("p1", cards("d:OP11-008")).build();
    play(none, "d");
    expect(offers(none)).toEqual([]);
    expect(pw(none, "p2", "x")).toBe(10000);
  });
  it("takes no power without a Navy Leader", () => {
    const g = doll(WANO).build();
    play(g, "d");
    if (offers(g).length > 0) yes(g, "h");
    expect(offers(g)).toEqual([]);
    expect(pw(g, "p2", "x")).toBe(10000);
  });
});

describe("OP14-107 Shakuyaku", () => {
  const start = (count: number) => bare().withLife("p1", lifeOf("p1", 1)).withLife("p2", lifeOf("p2", count)).withHand("p1", cards("s:OP14-107", "h:FIX-001")).build();
  it("draws two and trashes two of all the hand, at 3 opposing Life cards", () => {
    const g = start(3);
    play(g, "s");
    expect(targets(g)).toEqual(sorted(["h", top("p1"), top("p1", 2)]));
    expect(canDecline(g)).toBe(false);
    choose(g, "h", top("p1", 2));
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[top("p1")], ["h", top("p1", 2)].sort()]);
  });
  it("does nothing at 4 opposing Life cards", () => {
    const g = start(4);
    play(g, "s");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  const hit = (leader: string) => {
    const g = lead(leader, "p2").withLife("p1", lifeOf("p1", 3, "s:OP14-107")).withHand("p1", cards("h:FIX-001")).build();
    hitAndTrigger(g);
    return g;
  };
  it("comes from Life under a Kuja Pirates Leader, for free, and uses its [On Play]", () => {
    const g = hit("OP07-038");
    expect(board(g, "p1")).toEqual(["s"]);
    expect(isRested(g, "p1", "s")).toBe(false);
    expect(active(g, "p1")).toBe(10);
    choose(g, top("p1"), top("p1", 2));
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  it("stays off the field under another Leader", () => {
    expect(board(hit("FIX-LEADER-R"), "p1")).toEqual([]);
  });
});

describe("OP16-017 LittleOars Jr.", () => {
  const oars = (...mine: string[]) => bare().withBoard("p1", [ch("o", "OP16-017"), ...mine.map((n, i) => ch(`m${i}`, n))]);
  blocks("OP16-017");
  it("has 4000 less alone, beside a cost of 7, or beside another type", () => {
    expect([[], ["OP16-004"], ["OP05-044"]].map((m) => pw(oars(...m).build(), "p1", "o"))).toEqual([4000, 4000, 4000]);
  });
  it("has its full power beside a Whitebeard Pirates of cost 8 or 10, on both turns", () => {
    const g = oars("OP16-005").build();
    expect(pw(g, "p1", "o")).toBe(8000);
    g.pass();
    expect(pw(g, "p1", "o")).toBe(8000);
    expect(pw(oars("OP17-005").build(), "p1", "o")).toBe(8000);
  });
  it("does not count the opponent's Characters", () => {
    expect(pw(oars().withBoard("p2", [ch("w", "OP16-005")]).build(), "p1", "o")).toBe(4000);
  });
  it("loses the power when the cost of that Character falls under 8", () => {
    const g = bare("p2").withBoard("p1", [ch("o", "OP16-017"), ch("w", "OP16-005")]).withHand("p2", cards("s:OP07-082")).build();
    play(g, "s");
    take(g, "w");
    expect(cost(g.state, "p1", "w")).toBe(7);
    expect(pw(g, "p1", "o")).toBe(4000);
    g.pass();
    expect(pw(g, "p1", "o")).toBe(8000);
  });
});

describe("OP16-110 Vasco Shot", () => {
  const foes = [ch("six", "EB01-041"), ch("seven", "OP05-044"), ch("z", "FIX-001")];
  it("K.O.'d, draws one and rests an opposing Character of cost 6 at most", () => {
    const g = doomed("v", "OP16-110").withBoard("p2", foes).build();
    hitBy(g, "e", "v");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["six", "z"]);
    expect(canDecline(g)).toBe(true);
    take(g, "six");
    expect([isRested(g, "p2", "six"), isRested(g, "p2", "z")]).toEqual([true, false]);
    expect(trash(g, "p1")).toEqual(["v"]);
  });
  it("draws all the same when it rests nobody, after a lost battle too", () => {
    const g = bare("p2").withBoard("p1", [ch("v", "OP16-110", REST)]).withBoard("p2", foes).build();
    strike(g, L2, "v");
    decline(g);
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(isRested(g, "p2", "six")).toBe(false);
  });
  it("does not draw when it leaves for the hand", () => {
    const g = bare("p2").withBoard("p1", [ch("v", "OP16-110")]).withBoard("p2", foes).withHand("p2", cards(`e:${BOUNCE6}`)).build();
    hitBy(g, "e", "v");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(1);
    expect(deck(g, "p1")).toHaveLength(20);
  });
  it("does the same from Life", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "v:OP16-110")).withBoard("p2", foes).build();
    strike(g, L2, L1);
    expect(canTrigger(g)).toBe(true);
    trigger(g);
    expect(targets(g)).toEqual(["six", "z"]);
    take(g, "six");
    expect(isRested(g, "p2", "six")).toBe(true);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top("p1")], ["v"]]);
  });
});

describe("EB03-008 Hibari", () => {
  const foes = [ch("x", "FIX-001"), ch("y", "FIX-002")];
  it("lets one SWORD Leader or Character attack active Characters, for this turn", () => {
    const g = lead("OP11-001").withHand("p1", cards("h:EB03-008")).withBoard("p1", [ch("s", "OP11-017"), ch("n", "OP05-044")]).withBoard("p2", foes).build();
    expect(canAttack(g, "s", "x")).toBe(false);
    play(g, "h");
    expect(targets(g)).toEqual(["h", L1, "s"].sort());
    expect(canDecline(g)).toBe(true);
    take(g, "s");
    expect(["s", "n", L1, "h"].map((id) => canAttack(g, id, "x"))).toEqual([true, false, false, false]);
    expect(canAttack(g, "s", L2)).toBe(true);
    untilTurn(g, 13);
    expect(canAttack(g, "s", "x")).toBe(false);
  });
  it("can choose the Leader, and is not offered another type", () => {
    const g = lead("OP11-001").withHand("p1", cards("h:EB03-008")).withBoard("p2", foes).build();
    play(g, "h");
    take(g, L1);
    expect([canAttack(g, L1, "x"), canAttack(g, L1, "y")]).toEqual([true, true]);
    const navy = lead(NAVY).withHand("p1", cards("h:EB03-008")).withBoard("p1", [ch("n", "OP05-044")]).build();
    play(navy, "h");
    expect(targets(navy)).toEqual(["h"]);
  });
  it("under Koby, chooses itself and attacks an active Character at once; under another Leader cannot attack yet", () => {
    const go = (leader: string) => {
      const g = lead(leader).withHand("p1", cards("h:EB03-008")).withBoard("p2", foes).build();
      play(g, "h");
      choose(g, "h");
      return [canAttack(g, "h", "x"), canAttack(g, "h", L2)];
    };
    expect([go("OP11-001"), go(NAVY)]).toEqual([[true, false], [false, false]]);
  });
  it("does it when attacking as well", () => {
    const g = bare().withBoard("p1", [ch("h", "EB03-008"), ch("s", "OP11-017")]).withBoard("p2", foes).build();
    attack(g, "h", L2);
    expect(targets(g)).toEqual(["h", "s"]);
    take(g, "s");
    while (g.state.activeAttack) g.pass();
    expect(canAttack(g, "s", "x")).toBe(true);
  });
  it("takes 1000 power once per turn, even just played, for this turn", () => {
    const g = bare().withBoard("p1", [fresh("h", "EB03-008")]).withBoard("p2", foes).build();
    activate(g, "h");
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(true);
    take(g, "y");
    expect([pw(g, "p2", "y"), isRested(g, "p1", "h"), canActivate(g, "h")]).toEqual([3000, false, false]);
    g.pass();
    expect(pw(g, "p2", "y")).toBe(4000);
    untilTurn(g, 13);
    expect(canActivate(g, "h")).toBe(true);
  });
});

describe("OP10-072 Donquixote Rosinante", () => {
  it("trashes an Event, nothing else, to draw two", () => {
    const g = bare().withHand("p1", cards("r:OP10-072", "e:OP05-057", "c:FIX-001", "s:OP16-078")).build();
    play(g, "r");
    accept(g);
    expect(targets(g).filter((id) => id !== "e")).toEqual([]);
    choose(g, "e");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["c", "s", top("p1"), top("p1", 2)], ["e"]]);
  });
  it("may keep the Event, and asks nothing without one", () => {
    const go = (h: string) => { const g = bare().withHand("p1", cards("r:OP10-072", h)).build(); play(g, "r"); return g; };
    const g = go("h:OP05-057");
    decline(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    const none = go("h:FIX-001");
    expect(offers(none)).toEqual([]);
    expect(hand(none, "p1")).toEqual(["h"]);
  });
  const end = (split: Parameters<typeof dons>[2]) => {
    const g = dons(bare().withBoard("p1", [ch("r", "OP10-072")]), "p1", split).build();
    g.pass();
    return g;
  };
  it("at the end of its turn, with 7 DON!! (given ones count), sets two active", () => {
    for (const split of [{ active: 1, rested: 6 }, { active: 1, rested: 3, leader: 2, on: { r: 1 } }]) {
      const g = end(split);
      expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
      expect(offers(g).filter((o) => o.startsWith("don-")).length).toBeGreaterThan(1);
      allDon(g);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, split.rested - 2]);
      expect(g.state.turnPlayerId).toBe("p2");
    }
  });
  it("does nothing with 6", () => {
    const g = end({ active: 1, rested: 5 });
    expect(offers(g)).toEqual([]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 5]);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = dons(bare("p2").withBoard("p1", [ch("r", "OP10-072")]), "p1", { rested: 8 }).build();
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(g.state.turnPlayerId).toBe("p1");
  });
});

describe("OP14-088 Miss.MerryChristmas(Drophy)", () => {
  const drophy = (leader: string, stage = "OP16-078") => doomed("d", "OP14-088", leader).withStage("p2", instance("st", stage)).build();
  const stage = (g: Game) => g.state.players.p2.stage?.instanceId ?? null;
  it("K.O.'d under a Baroque Works Leader, draws one and can K.O. a Stage of cost 1", () => {
    const g = drophy("ST38-001");
    hitBy(g, "e", "d");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(canDecline(g)).toBe(true);
    choose(g, "st");
    expect([stage(g), trash(g, "p2").includes("st")]).toEqual([null, true]);
  });
  it("may leave the Stage", () => {
    const g = drophy("OP18-041");
    hitBy(g, "e", "d");
    decline(g);
    expect([hand(g, "p1"), stage(g)]).toEqual([[top("p1")], "st"]);
  });
  it("a Stage of cost 2 is safe, the card is drawn", () => {
    const g = drophy("ST38-001", "OP09-021");
    hitBy(g, "e", "d");
    expect(offers(g)).toEqual([]);
    expect([hand(g, "p1"), stage(g)]).toEqual([[top("p1")], "st"]);
  });
  it("does nothing under another Leader", () => {
    const g = drophy("OP07-038");
    hitBy(g, "e", "d");
    expect(offers(g)).toEqual([]);
    expect([hand(g, "p1"), stage(g)]).toEqual([[], "st"]);
  });
});

describe("OP15-052 Leo", () => {
  const leo = (event = BOUNCE6, leader = "FIX-LEADER-R") =>
    lead(leader, "p2").withBoard("p1", [ch("leo", "OP15-052"), ch("a", "OP06-049"), ch("b", "EB01-041")]).withHand("p2", cards(`e:${event}`, `f:${event}`));
  it("places any Character of its side at the bottom of the deck to keep one of 7000 base power", () => {
    const g = leo().build();
    hitBy(g, "e", "a");
    expect(g.player).toBe("p1");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["a", "b", "leo"]);
      take(g, "b");
    }
    expect([board(g, "p1"), deck(g, "p1").at(-1), hand(g, "p1")]).toEqual([["leo", "a"], "b", []]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("may let the Character go", () => {
    const g = leo().build();
    hitBy(g, "e", "a");
    refuseReplacement(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["leo", "b"], ["a"]]);
  });
  it("does not save a base power of 8000", () => {
    const g = leo().build();
    hitBy(g, "e", "b");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["leo", "a"]);
  });
  it("looks at the base power, not at the current one", () => {
    const g = leo(BOUNCE6, NAVY).build();
    expect(pw(g, "p1", "a")).toBe(8000);
    hitBy(g, "e", "a");
    expect(mayReplace(g)).toBe(true);
  });
  it("saves itself too, and can do it twice in a turn", () => {
    const g = leo().build();
    hitBy(g, "e", "leo");
    replaceIt(g);
    choose(g, "a");
    expect(board(g, "p1")).toEqual(["leo", "b"]);
    hitBy(g, "f", "leo");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    choose(g, "b");
    expect(board(g, "p1")).toEqual(["leo"]);
  });
  it("saves from a K.O. by an effect, not from one in battle", () => {
    const g = leo(KO5).build();
    hitBy(g, "e", "a");
    expect(mayReplace(g)).toBe(true);
    const war = bare("p2").withBoard("p1", [ch("leo", "OP15-052"), ch("z", "FIX-001", REST)]).build();
    strike(war, L2, "z");
    expect(offers(war)).toEqual([]);
    expect([board(war, "p1"), trash(war, "p1")]).toEqual([["leo"], ["z"]]);
  });
  it("does not answer its own side's effects", () => {
    const g = bare().withBoard("p1", [ch("leo", "OP15-052"), ch("a", "OP06-049")]).withHand("p1", cards("e:OP13-059")).build();
    play(g, "e");
    yes(g, "a");
    expect(mayReplace(g)).toBe(false);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("FAQ: one placement keeps every Character removed together", () => {
    const g = bare("p2").withBoard("p1", [ch("leo", "OP15-052"), ch("a", "FIX-001"), ch("c", "FIX-002"), ch("b", "OP05-044")]).withHand("p2", cards("e:OP05-058")).build();
    play(g, "e");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1, 2);
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    choose(g, "b");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["leo", "a", "c"]);
    expect(deck(g, "p1").at(-1)).toBe("b");
  });
});

describe("OP16-003 Edward.Newgate", () => {
  const eight = ["i:OP16-004", "j:OP16-017"];
  const newgate = (...h: string[]) => bare().withHand("p1", cards("w:OP16-003", ...h)).withBoard("p2", [ch("x", "OP05-044"), ch("z", "FIX-001")]).build();
  it("on its turn only, gives the Leader 2000 power and two damage", () => {
    const g = bare().withBoard("p1", [ch("w", "OP16-003")]).build();
    expect([pw(g, "p1", L1), pw(g, "p1", "w")]).toEqual([7000, 10000]);
    strike(g, L1, L2);
    expect(life(g, "p2")).toHaveLength(1);
    g.pass();
    expect(pw(g, "p1", L1)).toBe(5000);
  });
  it("two copies add their power, not their damage", () => {
    const g = bare().withBoard("p1", [ch("w", "OP16-003"), ch("v", "OP16-003")]).build();
    expect(pw(g, "p1", L1)).toBe(9000);
    strike(g, L1, L2);
    expect(life(g, "p2")).toHaveLength(1);
  });
  it("FAQ: a Leader with [Double Attack] still deals two, with the power", () => {
    const g = lead("OP06-022").withBoard("p1", [ch("w", "OP16-003")]).build();
    expect(pw(g, "p1", L1)).toBe(7000);
    strike(g, L1, L2);
    expect(life(g, "p2")).toHaveLength(1);
  });
  it("reveals two Characters of 8000 power, which stay in the hand, to take 6000 power for this turn", () => {
    const g = newgate(...eight);
    play(g, "w");
    yes(g, "i", "j");
    expect(targets(g)).toEqual(["x", "z"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect([pw(g, "p2", "x"), hand(g, "p1")]).toEqual([4000, ["i", "j"]]);
    g.pass();
    expect(pw(g, "p2", "x")).toBe(10000);
  });
  it("may decline", () => {
    const g = newgate(...eight);
    play(g, "w");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(pw(g, "p2", "x")).toBe(10000);
  });
  it("needs two of exactly 8000 power: 7000 and 9000 do not count", () => {
    const g = newgate("i:OP16-004", "seven:OP06-049", "nine:OP08-089");
    play(g, "w");
    accept(g);
    expect(offers(g)).toEqual([]);
    expect(pw(g, "p2", "x")).toBe(10000);
  });
});

describe("OP16-082 Kin'emon", () => {
  const five = ["no:FIX-001", "a:OP12-025", "ev:OP16-101", "b:OP16-082", "s:OP05-044", "sixth:OP12-023"];
  const kin = (leader = WANO) => lead(leader).withHand("p1", cards("k:OP16-082")).withDeckTop("p1", cards(...five)).build();
  it("costs 4 to play and 7 on the field, on both turns", () => {
    const g = dons(lead("FIX-LEADER-R").withHand("p1", cards("k:OP16-082")), "p1", { active: 4 }).build();
    play(g, "k");
    expect([active(g, "p1"), cost(g.state, "p1", "k")]).toEqual([0, 7]);
    g.pass();
    expect(cost(g.state, "p1", "k")).toBe(7);
  });
  it("takes a Land of Wano card among five and trashes the others", () => {
    const g = kin();
    play(g, "k");
    expect(targets(g)).toEqual(["a", "b", "ev"]);
    take(g, "ev");
    expect([hand(g, "p1"), sorted(trash(g, "p1")), deck(g, "p1")[0]]).toEqual([["ev"], ["a", "b", "no", "s"], "sixth"]);
  });
  it("may take none, and trashes all five", () => {
    const g = kin();
    play(g, "k");
    decline(g);
    expect([hand(g, "p1"), trash(g, "p1").length]).toEqual([[], 5]);
  });
  it("does nothing under another Leader", () => {
    const g = kin("FIX-LEADER-R");
    play(g, "k");
    expect(offers(g)).toEqual([]);
    expect([trash(g, "p1"), deck(g, "p1").length]).toEqual([[], 26]);
  });
});

describe("OP16-085 Kouzuki Momonosuke", () => {
  blocks("OP16-085");
  const momo = (leader = "FIX-LEADER-R") => lead(leader).withHand("p1", cards("m:OP16-085", "h:OP12-025"))
    .withTrash("p1", cards("six:OP12-025", "kin:OP16-082", "seven:EB04-012", "own:OP16-084", "no:FIX-001", "ev:OP16-101")).build();
  it("plays a Land of Wano Character of cost 6 at most from the trash, not a Momonosuke, under any Leader", () => {
    const g = momo();
    play(g, "m");
    expect(targets(g)).toEqual(["kin", "six"]);
    expect(canDecline(g)).toBe(true);
    take(g, "six");
    expect([board(g, "p1"), isRested(g, "p1", "six"), active(g, "p1")]).toEqual([["m", "six"], false, 1]);
    expect(canAttack(g, "six")).toBe(false);
  });
  it("the Character played uses its own [On Play]", () => {
    const g = momo(WANO);
    play(g, "m");
    take(g, "kin");
    finish(g);
    expect(trash(g, "p1")).toHaveLength(10);
  });
  it("may play none", () => {
    const g = momo();
    play(g, "m");
    decline(g);
    expect(board(g, "p1")).toEqual(["m"]);
  });
});

describe("OP16-096 Yamato", () => {
  it("cannot be blocked, unlike its Leader", () => {
    const g = bare().withBoard("p1", [ch("y", "OP16-096")]).withBoard("p2", [ch("b", "OP11-008")]).build();
    attack(g, "y", L2);
    expect(canBlock(g, "b")).toBe(false);
    while (g.state.activeAttack) g.pass();
    expect(life(g, "p2")).toHaveLength(2);
    attack(g, L1, L2);
    expect(canBlock(g, "b")).toBe(true);
  });
  const fall = (...inTrash: string[]) => {
    const g = doomed("y", "OP16-096").withTrash("p1", cards(...inTrash)).build();
    hitBy(g, "e", "y");
    return g;
  };
  it("K.O.'d, plays a Yamato of cost 6 at most from the trash, not itself", () => {
    const g = fall("six:OP16-098", "green:P-008", "eight:OP16-097", "no:OP12-025");
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["green", "six"]);
    take(g, "green");
    expect([board(g, "p1"), isRested(g, "p1", "green")]).toEqual([["green"], false]);
    expect(trash(g, "p1")).toContain("y");
  });
  it("may play none, and has none to play among costs of 8", () => {
    const g = fall("six:OP16-098");
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    const none = fall("eight:OP16-097");
    expect(offers(none)).toEqual([]);
    expect(board(none, "p1")).toEqual([]);
  });
});

describe("PRB02-001 Koby", () => {
  it("has 1000 more on the opponent's turn under a Navy Leader", () => {
    const p = (leader: string, turn: PlayerId) => pw(lead(leader, turn).withBoard("p1", [ch("k", "PRB02-001")]).build(), "p1", "k");
    expect([p("OP05-041", "p2"), p("OP05-041", "p1"), p(WANO, "p2")]).toEqual([6000, 5000, 5000]);
  });
  const go = (inHand: number) => {
    const g = bare().withBoard("p1", [ch("k", "PRB02-001")]).withHand("p1", copies(inHand, "FIX-001", "h"))
      .withBoard("p2", [ch("three", "EB01-005"), ch("four", "FIX-002")]).build();
    attack(g, "k", L2);
    return g;
  };
  it("attacking, K.O.s 3000 base power at most, then draws with 6 cards in hand", () => {
    const g = go(6);
    expect(targets(g)).toEqual(["three"]);
    expect(canDecline(g)).toBe(true);
    take(g, "three");
    expect([trash(g, "p2"), hand(g, "p1").length]).toEqual([["three"], 7]);
  });
  it("FAQ: draws without a K.O.", () => {
    const g = go(6);
    decline(g);
    expect([board(g, "p2").length, hand(g, "p1").length]).toEqual([2, 7]);
  });
  it("does not draw with 7", () => {
    const g = go(7);
    take(g, "three");
    expect([trash(g, "p2"), hand(g, "p1").length]).toEqual([["three"], 7]);
  });
  it("looks at the base power, not at the current one", () => {
    const g = bare().withBoard("p1", [ch("k", "PRB02-001"), ch("h", "EB03-008")]).withBoard("p2", [ch("four", "FIX-002"), ch("z", "FIX-001")]).build();
    activate(g, "h");
    take(g, "four");
    expect(pw(g, "p2", "four")).toBe(3000);
    attack(g, "k", L2);
    expect(targets(g)).toEqual(["z"]);
  });
});

describe("PRB02-013 Gecko Moria", () => {
  const moria = (leader = "OP06-080") => dons(lead(leader).withHand("p1", cards("m:PRB02-013"))
    .withTrash("p1", cards("four:EB02-034", "five:OP06-049", "one:FIX-001", "ev:OP16-101")), "p1", { active: 6, rested: 2 }).build();
  it("plays any Character of cost 4 at most from the trash rested, then gives a rested DON!!", () => {
    const g = moria();
    play(g, "m");
    expect(targets(g)).toEqual(["four", "one"]);
    take(g, "four");
    expect(isRested(g, "p1", "four")).toBe(true);
    expect(targets(g)).toEqual(["four", "m", L1].sort());
    expect(canDecline(g)).toBe(true);
    take(g, "four");
    allDon(g);
    expect([given(g, "four"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 7, 0]);
  });
  it("gives the DON!! even when nobody is played, or gives none", () => {
    const g = moria();
    play(g, "m");
    decline(g);
    take(g, L1);
    allDon(g);
    expect(g.state.players.p1.leaderAttachedDon).toHaveLength(1);
    expect(board(g, "p1")).toEqual(["m"]);
    const no = moria();
    play(no, "m");
    take(no, "one");
    decline(no);
    expect(rested(no, "p1")).toBe(8);
  });
  it("does neither under another Leader", () => {
    const g = moria("FIX-LEADER-R");
    play(g, "m");
    expect(offers(g)).toEqual([]);
    expect([board(g, "p1"), rested(g, "p1")]).toEqual([["m"], 8]);
  });
});

describe("ST37-013 Nefeltari Vivi & Karoo", () => {
  it("K.O.'d, plays a Character of cost 5 at most from the hand", () => {
    const g = doomed("v", "ST37-013").withHand("p1", cards("five:OP06-049", "six:EB01-041", "ev:OP05-057")).build();
    hitBy(g, "e", "v");
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["five"]);
    expect(canDecline(g)).toBe(true);
    take(g, "five");
    expect([board(g, "p1"), hand(g, "p1"), active(g, "p1")]).toEqual([["five"], ["six", "ev"], 10]);
  });
  const vivi = (theirs: number, split: Parameters<typeof dons>[2] = { rested: 2 }) =>
    dons(bare().withBoard("p1", [ch("v", "ST37-013")]).withHand("p1", cards("h:FIX-001", "i:FIX-002")).withHand("p2", copies(theirs, "FIX-001", "x")), "p1", split).build();
  it("trashes a card to give a rested DON!!, then the opponent chooses one of 5 cards to trash, once per turn", () => {
    const g = vivi(5);
    activate(g, "v");
    yes(g, "h");
    expect(targets(g)).toEqual([L1, "v"]);
    expect(canDecline(g)).toBe(true);
    take(g, "v");
    allDon(g);
    expect(given(g, "v")).toBe(1);
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["x-1", "x-2", "x-3", "x-4", "x-5"]);
    expect(canDecline(g)).toBe(false);
    take(g, "x-3");
    expect([trash(g, "p2"), hand(g, "p1"), trash(g, "p1")]).toEqual([["x-3"], ["i"], ["h"]]);
    expect([g.player, canActivate(g, "v"), isRested(g, "p1", "v")]).toEqual(["p1", false, false]);
  });
  it("leaves an opponent with 4 cards alone", () => {
    const g = vivi(4);
    activate(g, "v");
    yes(g, "h", L1);
    allDon(g);
    expect(offers(g)).toEqual([]);
    expect([hand(g, "p2").length, g.state.players.p1.leaderAttachedDon.length]).toEqual([4, 1]);
  });
  it("the opponent trashes a card even when no DON!! is given", () => {
    const g = vivi(5);
    activate(g, "v");
    yes(g, "h");
    decline(g);
    take(g, "x-1");
    expect([trash(g, "p2"), rested(g, "p1")]).toEqual([["x-1"], 2]);
    const none = vivi(6, { active: 2 });
    activate(none, "v");
    yes(none, "h");
    if (none.player === "p1") finish(none);
    take(none, "x-1");
    expect(hand(none, "p2")).toHaveLength(5);
  });
  it("cannot be used with an empty hand", () => {
    expect(canActivate(bare().withBoard("p1", [ch("v", "ST37-013")]).build(), "v")).toBe(false);
  });
});

describe("EB01-027 Mr.1(Daz.Bonez)", () => {
  const events = (n: number) => copies(n, "OP05-057", "ev");
  const p = (n: number, leader = "ST38-001", turn: PlayerId = "p1") => pw(lead(leader, turn).withBoard("p1", [ch("m", "EB01-027")]).withTrash("p1", [...cards("c:FIX-001", "s:OP16-078"), ...events(n)]).build(), "p1", "m");
  it("gains 1000 for each pair of Events in its trash, on both turns", () => {
    expect([0, 1, 2, 3, 4, 7].map((n) => p(n))).toEqual([6000, 6000, 7000, 7000, 8000, 9000]);
    expect(p(4, "OP18-041", "p2")).toBe(8000);
  });
  it("gains nothing under another Leader", () => {
    expect(p(4, "OP07-038")).toBe(6000);
  });
  it("does not count the opponent's trash", () => {
    const g = lead("ST38-001").withBoard("p1", [ch("m", "EB01-027")]).withTrash("p2", events(4)).build();
    expect(pw(g, "p1", "m")).toBe(6000);
  });
  it("played, draws two and must trash one, under any Leader", () => {
    const g = bare().withHand("p1", cards("m:EB01-027", "h:FIX-001")).build();
    play(g, "m");
    expect(targets(g)).toEqual(sorted(["h", top("p1"), top("p1", 2)]));
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top("p1"), top("p1", 2)], ["h"]]);
  });
});

/** Both players' DON!! on the field; the given ones count. */
const race = (number: string, mine: Parameters<typeof dons>[2], theirs: Parameters<typeof dons>[2]) =>
  dons(dons(bare().withHand("p1", cards(`c:${number}`)).withBoard("p1", [ch("a", "FIX-001")]), "p1", mine), "p2", theirs).build();
/** Two Characters share this [On Play]. */
const catchUp = (number: string) => {
  it("adds a rested DON!! with as many as the opponent, or fewer", () => {
    for (const theirs of [{ active: 6 }, { active: 2, rested: 3, leader: 3 }]) {
      const g = race(number, { active: 5, on: { a: 1 } }, theirs);
      play(g, "c");
      accept(g);
      allDon(g);
      const spent = 5 - active(g, "p1");
      expect([rested(g, "p1"), donDeck(g)]).toEqual([spent + 1, 3]);
    }
  });
  it("adds none with one more, given DON!! included", () => {
    const g = race(number, { active: 5, on: { a: 1 } }, { active: 5 });
    play(g, "c");
    expect(offers(g)).toEqual([]);
    expect(donDeck(g)).toBe(4);
  });
  it("may add none", () => {
    const g = race(number, { active: 5 }, { active: 8 });
    play(g, "c");
    expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
  });
};
describe("OP07-066 Tony Tony.Chopper", () => { blocks("OP07-066"); catchUp("OP07-066"); });
describe("P-093 Trafalgar Law", () => { blocks("P-093"); catchUp("P-093"); });

describe("EB04-038 Rosinante & Law", () => {
  blocks("EB04-038");
  it("draws, then adds an active DON!!, with as many DON!! as the opponent", () => {
    const g = race("EB04-038", { active: 6 }, { active: 6 });
    play(g, "c");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
    accept(g);
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([1, 6, 3]);
  });
  it("does neither with one more", () => {
    const g = race("EB04-038", { active: 6 }, { active: 5 });
    play(g, "c");
    expect(offers(g)).toEqual([]);
    expect([hand(g, "p1"), donDeck(g)]).toEqual([[], 4]);
  });
  it("is found in the deck as a Trafalgar Law", () => {
    const g = bare().withHand("p1", cards("r:OP12-108")).withDeckTop("p1", cards("law:EB04-038", "no:OP05-044")).build();
    play(g, "r");
    expect(targets(g)).toEqual(["law"]);
  });
  it("is strengthened as a Donquixote Rosinante, unlike a Character of its types only", () => {
    const g = bare().withHand("p1", cards("t:OP12-073")).withBoard("p1", [ch("duo", "EB04-038"), ch("dp", "OP10-068")]).build();
    play(g, "t");
    finish(g);
    expect([pw(g, "p1", "duo"), pw(g, "p1", "dp")]).toEqual([9000, 7000]);
  });
  it("is saved from a K.O. as a Trafalgar Law", () => {
    const g = doomed("law", "EB04-038", "OP12-061").build();
    hitBy(g, "e", "law");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["law"], 2]);
  });
  it("FAQ: counts as one name, and as one with another Trafalgar Law beside", () => {
    const p = (...others: string[]) => pw(bare().withBoard("p1", [ch("l", "OP16-034"), ...others.map((n, i) => ch(`o${i}`, n))]).withGivenDon("p1", "l", 1).build(), "p1", "l");
    expect([p("EB04-038"), p("EB04-038", "EB04-038"), p("OP13-031", "EB04-038")]).toEqual([3000, 3000, 4000]);
  });
});

describe("OP11-070 Charlotte Pudding", () => {
  it("takes a Big Mom Pirates card of cost 2 or more among five", () => {
    const g = bare().withHand("p1", cards("p:OP11-070")).withDeckTop("p1", cards("one:EB03-032", "ev:OP11-081", "two:ST12-012", "former:OP11-105", "no:OP05-044", "sixth:OP08-065")).build();
    play(g, "p");
    expect(targets(g)).toEqual(["ev", "two"]);
    expect(canDecline(g)).toBe(true);
    take(g, "two");
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(deck(g, "p1").slice(-4))]).toEqual([["two"], "sixth", ["ev", "former", "no", "one"]]);
  });
  it("may take none, the five go below in any order", () => {
    const g = bare().withHand("p1", cards("p:OP11-070")).withDeckTop("p1", cards("a:ST12-012", "b:OP11-081", "c:FIX-001", "d:FIX-001", "f:FIX-001")).build();
    play(g, "p");
    decline(g);
    order(g, 4, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1").slice(-5)]).toEqual([[], ["f", "d", "c", "b", "a"]]);
  });
  const pudding = (split: Parameters<typeof dons>[2], rest = false) => dons(bare().withBoard("p1", [ch("p", "OP11-070", { rested: rest })]), "p1", split).build();
  it("returns a DON!! and rests to look at the opponent's top card, which stays there", () => {
    const g = pudding({ active: 1, rested: 1 });
    activate(g, "p");
    agree(g, 1);
    finish(g);
    expect([donDeck(g), isRested(g, "p1", "p")]).toEqual([9, true]);
    expect([deck(g, "p2")[0], deck(g, "p2").length]).toEqual([top("p2"), 20]);
    expect(canActivate(g, "p")).toBe(false);
  });
  it("cannot be used rested, or without DON!!", () => {
    expect([canActivate(pudding({ active: 2 }, true), "p"), canActivate(pudding({}), "p")]).toEqual([false, false]);
  });
});

describe("OP16-091 Nami", () => {
  const nami = (leader = WANO) => lead(leader).withHand("p1", cards("n:OP16-091")).withDeckTop("p1", cards("own:OP16-091", "robin:OP16-092", "no:FIX-001", "ev:OP16-101", "fifth:OP12-025")).build();
  it("takes a Land of Wano card among four, not a Nami, and trashes the others", () => {
    const g = nami();
    play(g, "n");
    expect(targets(g)).toEqual(["ev", "robin"]);
    take(g, "robin");
    expect([hand(g, "p1"), sorted(trash(g, "p1")), deck(g, "p1")[0]]).toEqual([["robin"], ["ev", "no", "own"], "fifth"]);
  });
  it("may take none, and trashes all four", () => {
    const g = nami();
    play(g, "n");
    decline(g);
    expect([hand(g, "p1"), trash(g, "p1").length]).toEqual([[], 4]);
  });
  it("does nothing under another Leader", () => {
    const g = nami("FIX-LEADER-R");
    play(g, "n");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual([]);
  });
});

describe("ST30-014 Mr.3(Galdino)", () => {
  const mr3 = (split: Parameters<typeof dons>[2] = { rested: 5 }, rest = false) => dons(bare().withBoard("p1", [
    ch("m", "ST30-014", { rested: rest }), ch("a", "OP07-027"), ch("b", "ST30-013"), ch("five", "OP05-012"), ch("seven", "OP06-049"),
  ]), "p1", split).build();
  /** How many to give: the most on offer. */
  const asks = (g: Game) => offers(g).some((o) => o.startsWith("give-"));
  const most = (g: Game) => take(g, offers(g).filter((o) => o.startsWith("give-")).sort().at(-1)!);
  /** Chooses both Characters, then the most DON!! each time it is asked. */
  const both = (g: Game) => {
    activate(g, "m");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    for (let i = 0; i < 8 && offers(g).length > 0; i += 1) {
      const next = ["a", "b"].find((id) => offers(g).includes(id));
      if (next) take(g, next);
      else if (asks(g)) most(g);
      else decline(g);
    }
  };
  it("rests to give two rested DON!! each to two Characters of exactly 6000 base power", () => {
    const g = mr3();
    both(g);
    expect([given(g, "a"), given(g, "b"), rested(g, "p1"), isRested(g, "p1", "m")]).toEqual([2, 2, 1, true]);
  });
  it("gives what there is, and never an active DON!!", () => {
    const g = mr3({ rested: 3, active: 4 });
    both(g);
    expect([given(g, "a") + given(g, "b"), rested(g, "p1"), active(g, "p1")]).toEqual([3, 0, 4]);
  });
  it("may give to one only, or to nobody", () => {
    const g = mr3();
    activate(g, "m");
    accept(g);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1) asks(g) ? most(g) : decline(g);
    expect([given(g, "a"), given(g, "b"), rested(g, "p1")]).toEqual([0, 2, 3]);
  });
  it("can give one each out of two", () => {
    const g = mr3({ rested: 2 });
    activate(g, "m");
    accept(g);
    for (let i = 0; i < 8 && offers(g).length > 0; i += 1) {
      const next = ["give-1", "a", "b"].find((id) => offers(g).includes(id));
      if (next) take(g, next);
      else decline(g);
    }
    expect([given(g, "a"), given(g, "b")]).toEqual([1, 1]);
  });
  it("cannot be used rested", () => {
    expect(canActivate(mr3({ rested: 5 }, true), "m")).toBe(false);
  });
});

/** p2 attacks p1's Leader and p1 is in the Counter Step. */
const underAttack = (setup: ReturnType<typeof bare>, target = L1) => { const g = setup.build(); attack(g, L2, target); toCounter(g); return g; };

describe("OP16-099 I've Come Here... To Cut Those Chains!!!", () => {
  const chains = (split: Parameters<typeof dons>[2] = { active: 7 }) => dons(bare().withHand("p1", cards("e:OP16-099"))
    .withDeckTop("p1", cards("six:OP12-025", "momo:OP16-084", "no:FIX-001", "seven:EB04-012", "ev:OP16-101", "next:OP12-025")).withTrash("p1", cards("old:OP16-082")), "p1", split).build();
  it("rests 6 more DON!! to trash five and play a Land of Wano Character of cost 6 at most from the trash", () => {
    const g = chains();
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["momo", "old", "six"]);
    expect(canDecline(g)).toBe(true);
    take(g, "six");
    expect([board(g, "p1"), isRested(g, "p1", "six"), active(g, "p1"), rested(g, "p1")]).toEqual([["six"], false, 0, 7]);
    expect([deck(g, "p1")[0], trash(g, "p1").length]).toEqual(["next", 6]);
  });
  it("may play none, or not pay at all", () => {
    const g = chains();
    play(g, "e");
    accept(g);
    decline(g);
    expect([board(g, "p1"), trash(g, "p1").length]).toEqual([[], 7]);
    const no = chains();
    play(no, "e");
    decline(no);
    expect([offers(no), active(no, "p1"), deck(no, "p1").length]).toEqual([[], 6, 26]);
  });
  it("trashes nothing with 5 active DON!! left", () => {
    const g = chains({ active: 6, rested: 4 });
    if (canPlay(g, "e")) { play(g, "e"); accept(g); }
    expect([offers(g), deck(g, "p1").length]).toEqual([[], 26]);
  });
  it("as a Counter, gives the Leader 3000 power for one battle", () => {
    const g = underAttack(bare("p2").withHand("p1", cards("e:OP16-099")).withBoard("p2", [ch("a", "FIX-001")]));
    counterEvent(g, "e");
    expect([defense(g), active(g, "p1")]).toEqual([8000, 9]);
    while (g.state.activeAttack) g.pass();
    expect([life(g, "p1").length, pw(g, "p1", L1)]).toEqual([3, 5000]);
  });
});

describe("EB04-047 Helmeppo", () => {
  const helmeppo = () => bare().withBoard("p1", [ch("h", "EB04-047")]).withHand("p1", cards("one:OP11-013", "own:EB04-047", "four:EB03-041", "ev:OP11-019"))
    .withTrash("p1", cards("three:EB03-008", "k:PRB02-001", "navy:OP11-082")).build();
  it("trashes itself to play a SWORD Character of cost 3 at most from hand or trash, not a Helmeppo", () => {
    for (const [id, left] of [["one", "hand"], ["three", "trash"]] as const) {
      const g = helmeppo();
      activate(g, "h");
      accept(g);
      const seen: string[] = [];
      if (!opts(g).includes(id)) { pick(g, opts(g).find((o) => o.includes(left))!); }
      seen.push(...targets(g));
      expect(seen.filter((x) => !["one", "three", "hand", "trash"].includes(x))).toEqual([]);
      pick(g, id);
      expect([board(g, "p1"), isRested(g, "p1", id), active(g, "p1")]).toEqual([[id], false, 10]);
      expect(trash(g, "p1")).toContain("h");
    }
  });
  it("may play none, once trashed", () => {
    const g = helmeppo();
    activate(g, "h");
    accept(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 4]);
  });
  it("can be used rested and on the turn it is played", () => {
    const g = bare().withBoard("p1", [ch("r", "EB04-047", REST), fresh("n", "EB04-047")]).withHand("p1", cards("one:OP11-013")).build();
    expect([canActivate(g, "r"), canActivate(g, "n")]).toEqual([true, true]);
  });
});

describe("OP07-096 Tempest Kick", () => {
  const kick = (inTrash: number) => {
    const g = bare().withHand("p1", cards("e:OP07-096")).withTrash("p1", copies(inTrash, "FIX-001", "t")).withBoard("p2", [ch("x", "OP05-044"), ch("z", "FIX-001")]).build();
    play(g, "e");
    return g;
  };
  it("draws, then takes 3 from a cost for this turn, with 10 cards in the trash", () => {
    const g = kick(10);
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(targets(g)).toEqual(["x", "z"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(cost(g.state, "p2", "x")).toBe(5);
    g.pass();
    expect(cost(g.state, "p2", "x")).toBe(8);
  });
  it("FAQ: counts itself, so 9 are enough; 8 are not", () => {
    expect(targets(kick(9))).toEqual(["x", "z"]);
    const g = kick(8);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("from Life, K.O.s an opposing Character of cost 3 at most", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "e:OP07-096")).withBoard("p2", [ch("three", "OP05-012"), ch("four", "OP07-027")]).withBoard("p1", [ch("own", "FIX-001")]).build();
    strike(g, L2, L1);
    expect(canTrigger(g)).toBe(true);
    expect(triggerTargets(g)).toEqual(["three"]);
    if (offers(g).length > 0) take(g, "three"); else g.play({ type: "resolve-trigger", optionId: "three" });
    expect([board(g, "p2"), trash(g, "p2"), hand(g, "p1")]).toEqual([["four"], ["three"], []]);
  });
});

describe("OP12-115 I Love You!!", () => {
  const love = (count: number) => bare("p2").withHand("p1", cards("e:OP12-115")).withLife("p1", lifeOf("p1", count)).withBoard("p1", [ch("a", "FIX-001", REST)])
    .withTrash("p1", cards("law:OP12-106", "red:PRB02-002", "duo:EB04-038", "no:OP12-108"));
  it("gives the attacked Leader 2000 power, then takes back a Trafalgar Law of any kind at 2 Life cards", () => {
    const g = underAttack(love(2));
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["a", L1]);
    expect(canDecline(g)).toBe(true);
    take(g, L1);
    expect(defense(g)).toBe(7000);
    expect(targets(g)).toEqual(["duo", "law", "red"]);
    expect(canDecline(g)).toBe(true);
    take(g, "red");
    expect([hand(g, "p1"), active(g, "p1")]).toEqual([["red"], 9]);
    while (g.state.activeAttack) g.pass();
    expect([life(g, "p1").length, pw(g, "p1", L1)]).toEqual([2, 5000]);
  });
  it("takes back nothing at 3 Life cards", () => {
    const g = underAttack(love(3));
    counterEvent(g, "e");
    take(g, L1);
    expect(offers(g)).toEqual([]);
    expect([defense(g), hand(g, "p1")]).toEqual([7000, []]);
  });
  it("can help a Character, and takes a card back even when nobody is helped", () => {
    const g = underAttack(love(2), "a");
    counterEvent(g, "e");
    take(g, "a");
    expect(defense(g)).toBe(pw(g, "p1", "a") + g.state.activeAttack!.counterPower);
    expect(defense(g)).toBe(4000);
    const no = underAttack(love(1));
    counterEvent(no, "e");
    decline(no);
    take(no, "law");
    expect([defense(no), hand(no, "p1")]).toEqual([5000, ["law"]]);
  });
});

describe("OP17-033 Lucky.Roux", () => {
  it("takes a Red-Haired Pirates card among three, Allies included", () => {
    const g = bare().withHand("p1", cards("l:OP17-033")).withDeckTop("p1", cards("ally:OP17-021", "no:FIX-001", "ev:OP17-037", "fourth:P-016")).build();
    play(g, "l");
    expect(targets(g)).toEqual(["ally", "ev"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ally");
    order(g, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], deck(g, "p1").slice(-2)]).toEqual([["ally"], "fourth", ["ev", "no"]]);
  });
  const war = () => bare("p2").withBoard("p1", [ch("l", "OP17-033", REST)]).withBoard("p2", [ch("x", "OP05-044"), ch("z", "FIX-001")]).build();
  it("when the opponent attacks, trashes itself, even rested, to rest their Leader or a Character", () => {
    const g = war();
    attack(g, "z", L1);
    accept(g);
    expect(targets(g).filter((id) => id !== "z")).toEqual([L2, "x"].sort());
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect([trash(g, "p1"), isRested(g, "p2", "x")]).toEqual([["l"], true]);
    while (g.state.activeAttack) g.pass();
    expect([canAttack(g, "x"), canAttack(g, L2)]).toEqual([false, true]);
  });
  it("can rest the Leader before it attacks", () => {
    const g = war();
    attack(g, "z", L1);
    accept(g);
    take(g, L2);
    expect(g.state.players.p2.leaderRested).toBe(true);
    while (g.state.activeAttack) g.pass();
    expect(canAttack(g, L2)).toBe(false);
  });
  it("may stay, and is asked again at the next attack", () => {
    const g = war();
    attack(g, "z", L1);
    decline(g);
    while (g.state.activeAttack) g.pass();
    expect(board(g, "p1")).toEqual(["l"]);
    attack(g, L2, L1);
    expect(offers(g).length).toBeGreaterThan(0);
  });
  it("is not asked when its own side attacks", () => {
    const g = bare().withBoard("p1", [ch("l", "OP17-033")]).withBoard("p2", [ch("x", "OP05-044")]).build();
    attack(g, L1, L2);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP14-100 Absalom", () => {
  it("K.O.'d, takes a Thriller Bark Pirates card among three", () => {
    const g = doomed("a", "OP14-100").withDeckTop("p1", cards("tb:OP06-094", "st:OP06-098", "no:FIX-001", "fourth:OP06-094")).build();
    hitBy(g, "e", "a");
    expect(targets(g)).toEqual(["st", "tb"]);
    expect(canDecline(g)).toBe(true);
    take(g, "st");
    order(g, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], deck(g, "p1").slice(-2)]).toEqual([["st"], "fourth", ["no", "tb"]]);
  });
  const hit = (...inTrash: string[]) => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "a:OP14-100")).withTrash("p1", cards(...inTrash)).build();
    strike(g, L2, L1);
    return g;
  };
  it("from Life, plays rested a Thriller Bark Pirates Character of cost 4 at most from the trash", () => {
    const g = hit("four:OP06-094", "five:OP14-033", "wano:OP10-094", "no:FIX-001", "st:OP06-098");
    expect(canTrigger(g)).toBe(true);
    expect(triggerTargets(g)).toEqual(["four", "wano"]);
    if (offers(g).length > 0) take(g, "four"); else g.play({ type: "resolve-trigger", optionId: "four" });
    expect([board(g, "p1"), isRested(g, "p1", "four"), trash(g, "p1").includes("a")]).toEqual([["four"], true, true]);
  });
  it("FAQ: cannot play itself", () => {
    const g = hit("no:FIX-001");
    if (canTrigger(g)) trigger(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("ST26-003 Nico Robin", () => {
  const robin = (split: Parameters<typeof dons>[2]) => dons(bare().withHand("p1", cards("r:ST26-003")), "p1", split).build();
  it("returns two DON!! to add an active one", () => {
    const g = robin({ active: 4 });
    play(g, "r");
    agree(g, 2);
    expect(donDeck(g)).toBe(8);
    expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
    accept(g);
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([2, 1, 7]);
  });
  it("may keep them", () => {
    const g = robin({ active: 3 });
    play(g, "r");
    decline(g);
    expect([offers(g), active(g, "p1"), rested(g, "p1")]).toEqual([[], 0, 3]);
  });
});

describe("PRB02-012 Nami", () => {
  const five = cards("own:OP01-016", "a:OP05-065", "ev:ST12-016", "no:OP05-044", "b:FIX-001", "sixth:OP09-063");
  it("takes a Straw Hat Crew card among five, not a Nami", () => {
    const g = bare().withHand("p1", cards("n:PRB02-012")).withDeckTop("p1", five).build();
    play(g, "n");
    expect(targets(g)).toEqual(["a", "ev"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ev");
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(deck(g, "p1").slice(-4))]).toEqual([["ev"], "sixth", ["a", "b", "no", "own"]]);
  });
  it("comes from Life and looks at the deck", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "n:PRB02-012")).withDeckTop("p1", five).build();
    hitAndTrigger(g);
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["n"], 10]);
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("the [Trigger] may be left: the card goes to the hand", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "n:PRB02-012")).build();
    strike(g, L2, L1);
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], ["n"]]);
  });
});

describe("OP11-092 Helmeppo", () => {
  const helmeppo = (...h: string[]) => bare().withHand("p1", cards("h:OP11-092", ...h))
    .withTrash("p1", cards("eight:OP11-119", "own:EB04-047", "navy:OP05-044", "ev:OP11-019")).build();
  it("trashes a card to draw and play a SWORD Character of cost 8 at most, which goes under the deck at the end of the turn", () => {
    const g = helmeppo("c:FIX-001");
    play(g, "h");
    yes(g, "c");
    expect(targets(g)).toEqual(["eight"]);
    expect(hand(g, "p1")).toEqual([top("p1")]);
    take(g, "eight");
    finish(g);
    expect([board(g, "p1"), isRested(g, "p1", "eight")]).toEqual([["h", "eight"], false]);
    g.pass();
    expect([board(g, "p1"), deck(g, "p1").at(-1), hand(g, "p1")]).toEqual([["h"], "eight", [top("p1")]]);
  });
  it("FAQ: can play the card just trashed", () => {
    const g = helmeppo("s:PRB02-001");
    play(g, "h");
    yes(g, "s");
    expect(targets(g)).toEqual(["eight", "s"]);
    take(g, "s");
    expect(board(g, "p1")).toEqual(["h", "s"]);
  });
  it("draws when it plays nobody", () => {
    const g = helmeppo("c:FIX-001");
    play(g, "h");
    yes(g, "c");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["h"], [top("p1")]]);
    g.pass();
    expect(board(g, "p1")).toEqual(["h"]);
  });
  it("may keep the card, and does nothing with an empty hand", () => {
    const g = helmeppo("c:FIX-001");
    play(g, "h");
    decline(g);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["c"]]);
    const none = helmeppo();
    play(none, "h");
    accept(none);
    expect([offers(none), hand(none, "p1"), board(none, "p1")]).toEqual([[], [], ["h"]]);
  });
});

describe("OP16-092 Nico Robin", () => {
  const robin = (...h: string[]) => { const g = bare().withHand("p1", cards("r:OP16-092", ...h)).build(); play(g, "r"); return g; };
  it("trashes a Character of cost 8 or more, not an Event, to draw two", () => {
    const g = robin("eight:OP05-044", "ten:P-041", "seven:OP08-065", "ev:OP05-058");
    accept(g);
    expect(targets(g)).toEqual(["eight", "ten"]);
    take(g, "ten");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["eight", "seven", "ev", top("p1"), top("p1", 2)], ["ten"]]);
  });
  it("may keep it", () => {
    const g = robin("eight:OP05-044");
    decline(g);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["eight"]]);
  });
  it("draws nothing with a cost of 7 or an Event of 8", () => {
    const g = robin("seven:OP08-065", "ev:OP05-058");
    accept(g);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["seven", "ev"]]);
  });
});

describe("OP18-036 Monkey.D.Luffy", () => {
  const luffy = (turn: PlayerId = "p1") => bare(turn).withRestedLeader("p1").withBoard("p1", [ch("l", "OP18-036", REST)]).build();
  it("at the end of its turn, trashes itself to draw one and set the Leader active", () => {
    const g = luffy();
    g.pass();
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect([trash(g, "p1"), hand(g, "p1"), g.state.players.p1.leaderRested]).toEqual([["l"], [top("p1")], false]);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("may stay", () => {
    const g = luffy();
    g.pass();
    decline(g);
    expect([board(g, "p1"), hand(g, "p1"), g.state.players.p1.leaderRested]).toEqual([["l"], [], true]);
  });
  it("draws with an active Leader too", () => {
    const g = bare().withBoard("p1", [ch("l", "OP18-036")]).build();
    g.pass();
    accept(g);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = luffy("p2");
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["l"]);
  });
});

describe("OP18-092 Roronoa Zoro", () => {
  const ELBAPH = "OP17-079";
  it("gains 3000 beside a Character of cost 12 or more on either side, on both turns", () => {
    const own = lead(ELBAPH).withBoard("p1", [ch("z", "OP18-092"), ch("r", "OP17-094")]).build();
    expect(pw(own, "p1", "z")).toBe(5000);
    const foe = (turn: PlayerId) => bare(turn).withLeader("p2", ELBAPH).withBoard("p1", [ch("z", "OP18-092")]).withBoard("p2", [ch("r", "OP17-094")]).build();
    expect([pw(foe("p1"), "p1", "z"), pw(foe("p2"), "p1", "z")]).toEqual([5000, 5000]);
  });
  it("counts the cost of the moment: 12 is enough, 11 and 10 are not", () => {
    const g = bare().withLeader("p2", ELBAPH).withBoard("p1", [ch("z", "OP18-092")]).withBoard("p2", [ch("r", "OP17-094")]).withHand("p1", cards("j:OP07-082", "k:OP07-082")).build();
    const seen = ["j", "k"].map((id) => { play(g, id); take(g, "r"); return [cost(g.state, "p2", "r"), pw(g, "p1", "z")]; });
    expect(seen).toEqual([[12, 5000], [11, 2000]]);
    expect(pw(bare().withBoard("p1", [ch("z", "OP18-092"), ch("t", "P-041")]).build(), "p1", "z")).toBe(2000);
  });
  it("can attack at once with 10 cards in the trash, not with 9", () => {
    const go = (n: number) => { const g = bare().withHand("p1", cards("z:OP18-092")).withTrash("p1", copies(n, "FIX-001", "t")).withTrash("p2", copies(10, "FIX-001", "u")).build(); play(g, "z"); return canAttack(g, "z", L2); };
    expect([go(10), go(9)]).toEqual([true, false]);
  });
});

describe("EB05-025 Domino", () => {
  const three = cards("own:EB05-025", "no:FIX-001", "ev:OP12-098", "fourth:EB01-032");
  it("takes an Impel Down card among three", () => {
    const g = bare().withHand("p1", cards("d:EB05-025")).withDeckTop("p1", three).build();
    play(g, "d");
    expect(targets(g)).toEqual(["ev", "own"]);
    expect(canDecline(g)).toBe(true);
    take(g, "own");
    order(g, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], deck(g, "p1").slice(-2)]).toEqual([["own"], "fourth", ["ev", "no"]]);
  });
  it("does the same from Life, and is trashed", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "d:EB05-025")).withDeckTop("p1", three).build();
    hitAndTrigger(g);
    take(g, "ev");
    finish(g);
    expect([hand(g, "p1"), trash(g, "p1"), board(g, "p1")]).toEqual([["ev"], ["d"], []]);
  });
});

describe("OP07-107 Franky", () => {
  const hit = (count: number) => { const g = bare("p2").withLife("p1", lifeOf("p1", count, "f:OP07-107")).build(); hitAndTrigger(g); return g; };
  it("from Life, draws, then is played with 1 or 0 Life cards left", () => {
    for (const count of [2, 1]) {
      const g = hit(count);
      expect([hand(g, "p1"), board(g, "p1"), active(g, "p1")]).toEqual([[top("p1")], ["f"], 10]);
      expect(isRested(g, "p1", "f")).toBe(false);
    }
  });
  it("FAQ: with 2 left draws and is trashed", () => {
    const g = hit(3);
    expect([hand(g, "p1"), board(g, "p1"), trash(g, "p1")]).toEqual([[top("p1")], [], ["f"]]);
  });
  it("does nothing when played from the hand", () => {
    const g = bare().withHand("p1", cards("f:OP07-107")).withLife("p1", lifeOf("p1", 1)).build();
    play(g, "f");
    expect([offers(g), hand(g, "p1")]).toEqual([[], []]);
  });
});

describe("OP11-082 Aramaki", () => {
  const aramaki = (leader = NAVY) => lead(leader).withBoard("p1", [ch("k", "OP11-082"), ch("n", "OP05-044"), ch("o", "OP05-012"), fresh("f", "OP11-093")]).withBoard("p2", [ch("x", "FIX-001")]).build();
  it("trashes itself so that a Navy Character can attack active ones this turn, then trashes two of the deck", () => {
    const g = aramaki();
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["f", "n"]);
    expect(canDecline(g)).toBe(true);
    take(g, "n");
    expect(sorted(trash(g, "p1"))).toEqual(["k", top("p1"), top("p1", 2)]);
    expect(["n", "o", L1].map((id) => canAttack(g, id, "x"))).toEqual([true, false, false]);
    untilTurn(g, 13);
    expect(canAttack(g, "n", "x")).toBe(false);
  });
  it("FAQ: a Character played this turn still cannot attack", () => {
    const g = aramaki();
    activate(g, "k");
    yes(g, "f");
    expect(canAttack(g, "f")).toBe(false);
  });
  it("trashes two when nobody is chosen", () => {
    const g = aramaki();
    activate(g, "k");
    accept(g);
    decline(g);
    expect(trash(g, "p1")).toHaveLength(3);
    expect(canAttack(g, "n", "x")).toBe(false);
  });
  it("does neither under another Leader", () => {
    const g = aramaki(WANO);
    if (canActivate(g, "k")) { activate(g, "k"); accept(g); }
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(20);
    expect(canAttack(g, "n", "x")).toBe(false);
  });
});

describe("OP17-094 Rodo", () => {
  const ELBAPH = "OP17-079";
  it("costs 13 on the field under an Elbaph Leader, on both turns, 1 under another", () => {
    const c = (leader: string, turn: PlayerId) => cost(lead(leader, turn).withBoard("p1", [ch("r", "OP17-094")]).build().state, "p1", "r");
    expect([c(ELBAPH, "p1"), c(ELBAPH, "p2"), c(WANO, "p1")]).toEqual([13, 13, 1]);
  });
  it("is played for 1, and counts as 1 in the hand", () => {
    const g = dons(lead(ELBAPH).withHand("p1", cards("r:OP17-094")), "p1", { active: 1 }).build();
    play(g, "r");
    expect([board(g, "p1"), rested(g, "p1")]).toEqual([["r"], 1]);
    const y = lead(ELBAPH).withHand("p1", cards("y:OP16-097", "r:OP17-094", "three:OP05-012")).build();
    play(y, "y");
    expect(targets(y)).toEqual(["r"]);
  });
});

describe("EB01-059 Kingdom Come", () => {
  const come = (count: number) => { const g = bare().withHand("p1", cards("e:EB01-059")).withLife("p1", lifeOf("p1", count)).withBoard("p1", [ch("own", "FIX-001")]).withBoard("p2", [ch("x", "P-041"), ch("z", "FIX-001")]).build(); play(g, "e"); return g; };
  it("K.O.s any opposing Character, then trashes its own Life down to 1, from the top", () => {
    const g = come(4);
    expect(targets(g)).toEqual(["x", "z"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect([board(g, "p2"), life(g, "p1"), life(g, "p2").length]).toEqual([["z"], ["p1-l-4"], 3]);
    expect(trash(g, "p1")).toHaveLength(4);
  });
  it("trashes the Life even without a K.O.", () => {
    const g = come(2);
    decline(g);
    expect([board(g, "p2").length, life(g, "p1").length]).toEqual([2, 1]);
  });
  it("FAQ: 1 or 0 Life cards stay as they are", () => {
    for (const count of [1, 0]) {
      const g = come(count);
      take(g, "x");
      expect(life(g, "p1")).toHaveLength(count);
    }
  });
  it("FAQ: from Life, K.O.s up to the total of both Life after the damage", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 2, "e:EB01-059")).withLife("p2", lifeOf("p2", 2)).withBoard("p1", [ch("own", "FIX-001")]).withBoard("p2", [ch("three", "OP05-012"), ch("four", "OP07-027")]).build();
    strike(g, L2, L1);
    expect(canTrigger(g)).toBe(true);
    expect(triggerTargets(g)).toEqual(["three"]);
    if (offers(g).length > 0) take(g, "three"); else g.play({ type: "resolve-trigger", optionId: "three" });
    expect([board(g, "p2"), life(g, "p1").length]).toEqual([["four"], 1]);
  });
});

describe("OP07-072 Porche", () => {
  const porche = (...h: string[]) => bare().withHand("p1", cards("p:OP07-072", ...h)).withDeckTop("p1", cards("found:OP07-063", "big:OP07-068", "ev:OP07-075", "no:FIX-001", "b:OP05-044", "sixth:OP07-063"));
  it("returns a DON!! to take a Foxy Pirates card among five, then plays a purple Character of 4000 power at most from the hand", () => {
    const g = porche("zero:OP07-066", "red:FIX-001", "five:OP05-069", "pev:OP05-076").build();
    play(g, "p");
    agree(g, 1);
    expect(targets(g)).toEqual(["big", "ev", "found"]);
    expect(canDecline(g)).toBe(true);
    take(g, "found");
    order(g, 0, 1, 2, 3);
    expect(targets(g)).toEqual(["found", "zero"]);
    expect(canDecline(g)).toBe(true);
    take(g, "zero");
    if (offers(g).length > 0) finish(g);
    expect([board(g, "p1"), isRested(g, "p1", "zero"), active(g, "p1") + rested(g, "p1")]).toEqual([["p", "zero"], false, 9]);
    expect([deck(g, "p1")[0], sorted(deck(g, "p1").slice(-4))]).toEqual(["sixth", ["b", "big", "ev", "no"]]);
  });
  it("can play the card just found", () => {
    const g = porche().build();
    play(g, "p");
    agree(g, 1);
    take(g, "found");
    order(g, 0, 1, 2, 3);
    take(g, "found");
    expect(board(g, "p1")).toEqual(["p", "found"]);
  });
  it("plays from the hand even when it takes nothing", () => {
    const g = porche("zero:OP07-066").build();
    play(g, "p");
    agree(g, 1);
    decline(g);
    order(g, 0, 1, 2, 3, 4);
    expect(targets(g)).toEqual(["zero"]);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["p"], ["zero"]]);
  });
  it("may keep its DON!!, and does nothing then", () => {
    const g = porche("zero:OP07-066").build();
    play(g, "p");
    decline(g);
    expect([offers(g), donDeck(g), deck(g, "p1")[0], board(g, "p1")]).toEqual([[], 0, "found", ["p"]]);
  });
});
