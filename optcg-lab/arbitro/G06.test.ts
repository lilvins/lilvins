// Referee tests, batch G06: much played Characters. Written from the official texts, FAQs and Comprehensive Rules only.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character as ch, type Game } from "../support/index.js";
import { allDon, attack, cost, offers, power, take } from "./table.js";
import {
  accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canDecline, canTrigger, cards, choose, counterEvent, deck, decline,
  dons, finish, hand, isRested, life, lifeOf, noDefense, order, play, rested, strike, targets, toCounter, trash, trigger, untilTurn,
} from "./C-help.js";
import { agree, mayReplace, opts, pick, refuseReplacement, replaceIt, settle } from "./b-kit.js";

const L1 = "p1-leader";
const L2 = "p2-leader";
const REST = { rested: true };
/** p1 plays with this Leader. */
const lead = (leader: string, turn: PlayerId = "p1") => bare(turn).withLeader("p1", leader);
/** Says yes to an optional cost, then chooses these. */
const yes = (g: Game, ...picks: string[]) => { accept(g); choose(g, ...picks); };
const pw = (g: Game, p: PlayerId, id: string) => power(g.state, p, id);
/** A Character played this turn. */
const fresh = (id: string, card: string, turn = 11) => ch(id, card, { playedTurn: turn } as never);
const top = (p: PlayerId, n = 1) => `${p}-deck-${n}`;
const donDeck = (g: Game, p: PlayerId = "p1") => g.state.players[p].donDeck.length;
const given = (g: Game, id: string, p: PlayerId = "p1") => g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon!.length;
const sorted = (list: string[]) => [...list].sort();
/** Top or bottom, in any order: a permutation, then how many of them go on top. */
const arrange = (g: Game, optionId: string) => {
  const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:"));
  g.submit({ ...asked, optionId: `order:${optionId}`, actionId: asked.actionId.replace(/order:.*$/, `order:${optionId}`) } as never);
};
/** p2 uses an Event on its own turn against a Character of p1. */
const KO5 = "OP18-115"; // K.O., cost 5 or less
const BOUNCE6 = "OP09-058"; // to the hand, cost 6 or less
const hitBy = (g: Game, event: string, target: string) => { play(g, event); accept(g); choose(g, target); };

describe("OP11-054 Nami", () => {
  const nami = (leader: string) => lead(leader).withHand("p1", cards("n:OP11-054", "h:FIX-002")).build();
  it("with a two-colour Leader, draws three and puts two back, on top in either order", () => {
    const tops = ["0,1|2", "1,0|2"].map((answer) => {
      const g = nami("OP05-041");
      play(g, "n");
      expect(hand(g, "p1")).toHaveLength(4);
      expect(targets(g)).toEqual(["h", top("p1"), top("p1", 2), top("p1", 3)].sort());
      choose(g, "h", top("p1", 2));
      arrange(g, answer);
      expect(hand(g, "p1")).toEqual([top("p1"), top("p1", 3)]);
      expect(deck(g, "p1")).toHaveLength(19);
      return deck(g, "p1").slice(0, 2).join();
    });
    expect(sorted(tops)).toEqual([`h,${top("p1", 2)}`, `${top("p1", 2)},h`]);
  });
  it("can put them at the bottom", () => {
    const g = nami("OP05-041");
    play(g, "n");
    choose(g, "h", top("p1", 1));
    arrange(g, "0,1|0");
    expect(deck(g, "p1").slice(-2)).toEqual(["h", top("p1")]);
  });
  it("with a one-colour Leader, does nothing", () => {
    const g = nami("OP05-060");
    play(g, "n");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  it("blocks when active, not when rested", () => {
    const g = bare("p2").withBoard("p1", [ch("a", "OP11-054"), ch("r", "OP11-054", REST)]).build();
    attack(g, L2, L1);
    expect([canBlock(g, "a"), canBlock(g, "r")]).toEqual([true, false]);
    block(g, "a");
    expect(isRested(g, "p1", "a")).toBe(true);
    expect(g.state.activeAttack!.targetInstanceId).toBe("a");
  });
});

describe("OP10-071 Donquixote Doflamingo", () => {
  const home = (...h: string[]) => bare().withHand("p1", cards("d:OP10-071", ...h));
  it("returns a DON!! to play a Donquixote Pirates Character of cost 5 at most", () => {
    const g = home("five:OP10-068", "six:OP14-066", "no:FIX-001").build();
    play(g, "d");
    agree(g, 1);
    expect(targets(g)).toEqual(["five"]);
    take(g, "five");
    expect(board(g, "p1")).toEqual(["d", "five"]);
    expect(donDeck(g)).toBe(1);
    expect(active(g, "p1")).toBe(2);
  });
  it("may keep its DON!!", () => {
    const g = home("five:OP10-068").build();
    play(g, "d");
    decline(g);
    expect(board(g, "p1")).toEqual(["d"]);
    expect(donDeck(g)).toBe(0);
  });
  const defending = (split: Parameters<typeof dons>[2]) =>
    dons(bare("p2").withBoard("p1", [ch("d", "OP10-071", REST)]).withBoard("p2", [ch("a", "FIX-001")]), "p1", split).build();
  it("when attacked, rests a DON!! to add an active one, once per turn", () => {
    const g = defending({ active: 1 });
    attack(g, L2, L1);
    accept(g);
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([1, 1, 8]);
    noDefense(g);
    attack(g, "a", L1);
    expect(offers(g)).toEqual([]);
  });
  it("may rest the DON!! and add none", () => {
    const g = defending({ active: 1 });
    attack(g, L2, L1);
    accept(g);
    expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
  });
  it("may decline, and cannot with only rested DON!!", () => {
    const g = defending({ active: 1 });
    attack(g, L2, L1);
    decline(g);
    expect([active(g, "p1"), donDeck(g)]).toEqual([1, 9]);
    const none = defending({ rested: 3 });
    attack(none, L2, L1);
    expect(offers(none)).toEqual([]);
  });
  it("two copies chain through the same DON!!", () => {
    const g = dons(bare("p2").withBoard("p1", [ch("d", "OP10-071"), ch("e", "OP10-071")]), "p1", { active: 1 }).build();
    attack(g, L2, L1);
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1) {
      const pick = targets(g)[0];
      take(g, offers(g).includes("apply") ? "apply" : pick!);
    }
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
  });
});

/** "Look at 5, take one of this kind": the shared text of two cards. */
const digger = (number: string, name: string, same: string) => {
  const start = () => bare().withHand("p1", cards(`k:${number}`))
    .withDeckTop("p1", cards("navy:FIX-001", `same:${same}`, "neo:OP11-011", "former:OP06-005", "ok:OP05-044", "sixth:OP06-049")).build();
  it(`takes a Navy card among five, never a ${name}, a Neo Navy or a Former Navy`, () => {
    const g = start();
    play(g, "k");
    expect(targets(g)).toEqual(["ok"]);
    take(g, "ok");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ok"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
    expect(sorted(deck(g, "p1").slice(-4))).toEqual(["former", "navy", "neo", "same"]);
  });
  it("may take none, and puts all five below in any order", () => {
    const g = start();
    play(g, "k");
    decline(g);
    if (offers(g).length > 0) order(g, 4, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-5)).toEqual(["ok", "former", "neo", "same", "navy"]);
  });
  it("an Event or a Stage of the type is good too", () => {
    const g = bare().withHand("p1", cards(`k:${number}`)).withDeckTop("p1", cards("e:OP05-057", "s:OP16-078")).build();
    play(g, "k");
    expect(targets(g)).toEqual(["e", "s"]);
  });
};
describe("OP16-064 Koby", () => digger("OP16-064", "Koby", "EB04-044"));

describe("EB04-025 Nefeltari Vivi", () => {
  const vivi = (...h: string[]) => bare().withHand("p1", cards("v:EB04-025", ...h)).withHand("p2", cards("x:FIX-001", "y:FIX-002"));
  it("plays an Alabasta of cost 8 at most, not a Vivi, and the opponent chooses the card to put below", () => {
    const g = vivi("eight:EB04-023", "own:EB04-025", "two:OP18-011", "no:OP05-044").build();
    play(g, "v");
    expect(targets(g)).toEqual(["eight"]);
    take(g, "eight");
    for (let i = 0; i < 4 && g.player === "p1" && offers(g).length > 0; i += 1) decline(g);
    expect(board(g, "p1")).toEqual(["v", "eight"]);
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(false);
    take(g, "y");
    expect(hand(g, "p2")).toEqual(["x"]);
    expect(deck(g, "p2").at(-1)).toBe("y");
    expect(g.player).toBe("p1");
  });
  it("still takes the card when nobody is played, by choice or for lack of one", () => {
    const g = vivi("eight:EB04-023").build();
    play(g, "v");
    decline(g);
    take(g, "x");
    expect(deck(g, "p2").at(-1)).toBe("x");
    const none = vivi().build();
    play(none, "v");
    take(none, "x");
    expect(hand(none, "p2")).toEqual(["y"]);
  });
  it("an empty hand gives nothing", () => {
    const g = vivi().withHand("p2", []).build();
    play(g, "v");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p2")).toHaveLength(20);
  });
});

/** The two Alabasta fliers share [Rush] and the cost of their [On Play]. */
const flier = (number: string) => {
  it("can attack at once with an Alabasta Leader only", () => {
    const go = (leader: string) => { const g = lead(leader).withHand("p1", cards(`c:${number}`)).build(); play(g, "c"); return canAttack(g, "c", L2); };
    expect([go("EB03-001"), go("OP05-060")]).toEqual([true, false]);
  });
  it("trashes only a Character of 5000 power or less, and may keep it", () => {
    const start = () => bare().withHand("p1", cards(`c:${number}`, "five:OP05-012", "six:OP09-063", "event:OP05-057")).build();
    const g = start();
    play(g, "c");
    expect(canDecline(g)).toBe(true);
    const no = start();
    play(no, "c");
    decline(no);
    expect(hand(no, "p1")).toEqual(["five", "six", "event"]);
    accept(g);
    choose(g, ...targets(g));
    expect(trash(g, "p1")).toEqual(["five"]);
    expect(hand(g, "p1")).toEqual(["six", "event", top("p1"), top("p1", 2)]);
    const none = bare().withHand("p1", cards(`c:${number}`, "six:OP09-063")).build();
    play(none, "c");
    expect(offers(none)).toEqual([]);
  });
};

describe("OP18-008 Chaka", () => {
  flier("OP18-008");
  it("pays to draw two and gain [Banish] for this turn", () => {
    const g = lead("EB03-001").withHand("p1", cards("c:OP18-008", "five:OP05-012")).withLife("p2", lifeOf("p2", 4, "t:OP17-107", "u:OP17-107")).build();
    play(g, "c");
    yes(g, "five");
    expect(hand(g, "p1")).toEqual([top("p1"), top("p1", 2)]);
    strike(g, "c", L2);
    expect(canTrigger(g)).toBe(false);
    expect(trash(g, "p2")).toEqual(["t"]);
    untilTurn(g, 13);
    strike(g, "c", L2);
    expect(canTrigger(g)).toBe(true);
  });
  it("without paying has no [Banish]", () => {
    const g = lead("EB03-001").withHand("p1", cards("c:OP18-008")).build();
    play(g, "c");
    strike(g, "c", L2);
    expect(trash(g, "p2")).toEqual([]);
    expect(hand(g, "p2")).toHaveLength(1);
  });
});

describe("OP18-013 Pell", () => {
  flier("OP18-013");
  const pell = () => bare().withHand("p1", cards("c:OP18-013", "five:OP05-012"));
  it("draws two and trashes a Character of 3000 base power or less, without a K.O.", () => {
    const g = pell().withBoard("p2", [ch("three", "OP10-005"), ch("four", "FIX-002")]).build();
    play(g, "c");
    yes(g, "five");
    expect(hand(g, "p1")).toEqual([top("p1"), top("p1", 2)]);
    expect(targets(g)).toEqual(["three"]);
    expect(canDecline(g)).toBe(true);
    take(g, "three");
    expect(trash(g, "p2")).toEqual(["three"]);
    expect(hand(g, "p2")).toEqual([]);
  });
  it("looks at the base power, not at the current one", () => {
    const g = pell().withBoard("p2", [ch("v", "OP18-011"), ch("four", "FIX-002")]).build();
    expect(pw(g, "p2", "v")).toBe(6000);
    play(g, "c");
    yes(g, "five");
    expect(targets(g)).toEqual(["v"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["v", "four"]);
  });
});

const BB = "OP16-080";
/** Two Blackbeard Pirates share the draw on K.O. */
const lastDraw = (number: string) =>
  it("K.O.'d, draws one", () => {
    const g = lead("FIX-LEADER-R", "p2").withBoard("p1", [ch("a", number)]).withHand("p2", cards(`e:${KO5}`)).build();
    hitBy(g, "e", "a");
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });

describe("OP09-083 Van Augur", () => {
  const augur = (leader = BB) => lead(leader).withBoard("p1", [ch("a", "OP09-083")]).withBoard("p2", [ch("x", "OP05-044"), ch("z", "FIX-001")]).build();
  it("rests to take 3 from a cost for this turn", () => {
    const g = augur();
    activate(g, "a");
    accept(g);
    expect(targets(g)).toEqual(["x", "z"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(isRested(g, "p1", "a")).toBe(true);
    expect([cost(g.state, "p2", "x"), cost(g.state, "p2", "z")]).toEqual([5, 1]);
    expect(canActivate(g, "a")).toBe(false);
    g.pass();
    expect(cost(g.state, "p2", "x")).toBe(8);
  });
  it("does nothing under another Leader", () => {
    const g = augur("OP05-060");
    if (canActivate(g, "a")) { activate(g, "a"); yes(g, "x"); }
    expect(cost(g.state, "p2", "x")).toBe(8);
  });
  lastDraw("OP09-083");
});

describe("OP09-089 Stronger", () => {
  const horse = (leader = BB) => lead(leader).withBoard("p1", [ch("s", "OP09-089")]).withHand("p1", cards("h:FIX-001")).withBoard("p2", [ch("x", "OP05-044")]);
  it("trashes a card and itself to draw one, then takes 2 from a cost for this turn", () => {
    const g = horse().build();
    activate(g, "s");
    yes(g, "h");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(sorted(trash(g, "p1"))).toEqual(["h", "s"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(cost(g.state, "p2", "x")).toBe(6);
    g.pass();
    expect(cost(g.state, "p2", "x")).toBe(8);
  });
  it("cannot be used with an empty hand", () => {
    expect(canActivate(horse().withHand("p1", []).build(), "s")).toBe(false);
  });
  it("draws with no Character to aim at", () => {
    const g = horse().withBoard("p2", []).build();
    activate(g, "s");
    yes(g, "h");
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("under another Leader neither draws nor lowers a cost", () => {
    const g = horse("OP05-060").build();
    if (canActivate(g, "s")) { activate(g, "s"); yes(g, "h", "x"); }
    expect(hand(g, "p1")).not.toContain(top("p1"));
    expect(cost(g.state, "p2", "x")).toBe(8);
  });
});

describe("OP09-090 Doc Q", () => {
  const doc = (leader = BB) => lead(leader).withBoard("p1", [ch("a", "OP09-090"), ch("m", "FIX-001")]).withBoard("p2", [ch("one", "FIX-001"), ch("two", "FIX-002")]).build();
  it("rests to K.O. a Character of cost 1 at most", () => {
    const g = doc();
    activate(g, "a");
    accept(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["one"]);
      expect(canDecline(g)).toBe(true);
      take(g, "one");
    }
    expect(isRested(g, "p1", "a")).toBe(true);
    expect(board(g, "p2")).toEqual(["two"]);
    expect(canActivate(g, "a")).toBe(false);
  });
  it("counts the lowered cost", () => {
    const g = lead(BB).withBoard("p1", [ch("a", "OP09-090")]).withHand("p1", cards("e:OP17-097")).withBoard("p2", [ch("two", "FIX-002")]).build();
    play(g, "e");
    activate(g, "a");
    yes(g, "two");
    expect(board(g, "p2")).toEqual([]);
  });
  it("does nothing under another Leader", () => {
    const g = doc("OP05-060");
    if (canActivate(g, "a")) { activate(g, "a"); yes(g, "one"); }
    expect(board(g, "p2")).toEqual(["one", "two"]);
  });
  lastDraw("OP09-090");
});

describe("OP17-073 Basil Hawkins", () => {
  const hawkins = (leader = "OP17-058", split: Parameters<typeof dons>[2] = { active: 5 }) =>
    dons(lead(leader).withHand("p1", cards("b:OP17-073", "h:FIX-001")), "p1", split);
  it("trashes a card to add an active DON!!", () => {
    const g = hawkins().build();
    play(g, "b");
    yes(g, "h");
    allDon(g);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect([active(g, "p1"), rested(g, "p1"), donDeck(g)]).toEqual([3, 3, 4]);
  });
  it("may decline", () => {
    const g = hawkins().build();
    play(g, "b");
    decline(g);
    expect([hand(g, "p1").length, donDeck(g)]).toEqual([1, 5]);
  });
  it("may trash and add none", () => {
    const g = hawkins().build();
    play(g, "b");
    yes(g, "h");
    expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
  });
  it("adds nothing under another Leader, and asks nothing with an empty hand", () => {
    const g = hawkins("OP05-060").build();
    play(g, "b");
    yes(g, "h");
    finish(g);
    expect(donDeck(g)).toBe(5);
    const none = hawkins().withHand("p1", cards("b:OP17-073")).build();
    play(none, "b");
    expect(offers(none)).toEqual([]);
    expect(donDeck(none)).toBe(5);
  });
});

describe("EB05-046 Yamato", () => {
  const facing = (foe: string, turn: PlayerId = "p2") => bare(turn).withBoard("p1", [ch("y", "EB05-046")]).withBoard("p2", [ch("x", foe)]);
  it("facing 8000 base power, has 3000 more and blocks, in both turns", () => {
    const g = facing("EB05-026").build();
    expect(pw(g, "p1", "y")).toBe(8000);
    attack(g, L2, L1);
    finish(g);
    expect(canBlock(g, "y")).toBe(true);
    expect(pw(facing("EB05-026", "p1").build(), "p1", "y")).toBe(8000);
  });
  it("facing 7000 base power raised above 8000, has neither", () => {
    const g = dons(facing("EB01-032"), "p2", { active: 2, on: { x: 2 } }).build();
    expect(pw(g, "p2", "x")).toBe(9000);
    expect(pw(g, "p1", "y")).toBe(5000);
    attack(g, L2, L1);
    expect(canBlock(g, "y")).toBe(false);
  });
  const guard = (trashed: number) => bare("p2").withBoard("p1", [ch("y", "EB05-046", REST)]).withHand("p1", cards("h:FIX-001", "i:FIX-001"))
    .withTrash("p1", cards(...Array.from({ length: trashed }, (_, i) => `t${i}:FIX-001`))).build();
  it("the card it trashes can be the tenth: the Leader has 7000 base power for this turn", () => {
    const g = guard(9);
    attack(g, L2, L1);
    yes(g, "h");
    expect(trash(g, "p1")).toContain("h");
    expect(pw(g, "p1", L1)).toBe(7000);
    noDefense(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, "p1", L1)).toBe(7000);
    g.pass();
    expect(pw(g, "p1", L1)).toBe(5000);
  });
  it("with nine in the trash after paying, nothing changes", () => {
    const g = guard(8);
    attack(g, L2, L1);
    yes(g, "h");
    expect(trash(g, "p1")).toContain("h");
    expect(pw(g, "p1", L1)).toBe(5000);
  });
  it("can be used in each attack of the turn", () => {
    const g = bare("p2").withBoard("p1", [ch("y", "EB05-046", REST)]).withBoard("p2", [ch("x", "FIX-001")]).withHand("p1", cards("h:FIX-001", "i:FIX-001")).build();
    attack(g, L2, L1);
    yes(g, "h");
    noDefense(g);
    attack(g, "x", L1);
    yes(g, "i");
    expect(sorted(trash(g, "p1"))).toEqual(["h", "i"]);
  });
  it("may decline", () => {
    const g = guard(10);
    attack(g, L2, L1);
    decline(g);
    expect(hand(g, "p1")).toEqual(["h", "i"]);
    expect(pw(g, "p1", L1)).toBe(5000);
  });
});

describe("OP14-090 Mr.1(Daz.Bonez)", () => {
  /** Played with an Event that lowers every cost of p2 by one. */
  const daz = (mine: string | null, foe: string, event = false) => {
    const g = bare().withHand("p1", cards("d:OP14-090", "e:OP17-097")).withBoard("p1", mine ? [ch("m", mine)] : [])
      .withBoard("p2", [ch("x", foe, REST), ch("two", "FIX-002")]).build();
    if (event) play(g, "e");
    play(g, "d");
    return g;
  };
  it("with a cost of 8 on either side, attacks Characters at once, never the Leader", () => {
    const g = daz(null, "OP05-044");
    expect([canAttack(g, "d", "x"), canAttack(g, "d", L2)]).toEqual([true, false]);
    expect(canAttack(daz("OP05-044", "FIX-001"), "d", "x")).toBe(true);
  });
  it("with costs from 1 to 7 only, cannot attack yet", () => {
    expect(canAttack(daz("P-021", "FIX-001"), "d")).toBe(false);
    expect(canAttack(daz(null, "OP05-044", true), "d")).toBe(false);
  });
  it("rests a Character of cost 0 only, and can attack it at once", () => {
    const g = bare().withHand("p1", cards("d:OP14-090", "e:OP17-097")).withBoard("p2", [ch("zero", "FIX-001"), ch("one", "FIX-002")]).build();
    play(g, "e");
    play(g, "d");
    expect(targets(g).filter((o) => o !== "zero")).toEqual([]);
    choose(g, "zero");
    expect([isRested(g, "p2", "zero"), isRested(g, "p2", "one")]).toEqual([true, false]);
    expect([canAttack(g, "d", "zero"), canAttack(g, "d", L2)]).toEqual([true, false]);
  });
  it("may rest nobody, and rests nobody of cost 1", () => {
    const g = daz(null, "FIX-002");
    expect(offers(g)).toEqual([]);
    const h = bare().withHand("p1", cards("d:OP14-090", "e:OP17-097")).withBoard("p2", [ch("zero", "FIX-001")]).build();
    play(h, "e");
    play(h, "d");
    decline(h);
    expect(isRested(h, "p2", "zero")).toBe(false);
  });
  it("from the next turn attacks anything", () => {
    const g = daz(null, "FIX-001");
    untilTurn(g, 13);
    expect(canAttack(g, "d", L2)).toBe(true);
  });
});

describe("OP15-086 Nami", () => {
  const nami = (leader = "OP05-060") => lead(leader).withHand("p1", cards("n:OP15-086", "inhand:ST14-010"))
    .withTrash("p1", cards("seven:OP09-067", "eight:P-061", "other:P-021", "event:OP06-019")).build();
  it("plays a Straw Hat of cost 7 at most from the trash, able to attack at once", () => {
    const g = nami();
    play(g, "n");
    expect(targets(g)).toEqual(["seven"]);
    expect(canDecline(g)).toBe(true);
    take(g, "seven");
    expect(board(g, "p1")).toEqual(["n", "seven"]);
    expect([canAttack(g, "seven", L2), canAttack(g, "n")]).toEqual([true, false]);
    expect(isRested(g, "p1", "seven")).toBe(false);
  });
  it("may play none", () => {
    const g = nami();
    play(g, "n");
    decline(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
  it("does nothing under another Leader", () => {
    const g = nami("FIX-LEADER-R");
    play(g, "n");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["n"]);
  });
});

describe("OP17-031 Yasopp", () => {
  it("draws one and rests a Character of cost 8 at most", () => {
    const g = bare().withHand("p1", cards("y:OP17-031")).withBoard("p2", [ch("eight", "OP05-044"), ch("ten", "P-041"), ch("nine", "OP16-085")]).build();
    play(g, "y");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["eight"]);
      expect(canDecline(g)).toBe(true);
      take(g, "eight");
    }
    expect(isRested(g, "p2", "eight")).toBe(true);
  });
  const evening = () => bare().withBoard("p1", [ch("y", "OP17-031", REST), ch("ally", "OP17-021", REST), ch("other", "FIX-001", REST), ch("up", "OP09-016")]).build();
  it("at the end of the turn sets one of its crew active, Allies and itself included", () => {
    const g = evening();
    g.pass();
    expect(targets(g).filter((o) => o !== "up")).toEqual(["ally", "y"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ally");
    expect([isRested(g, "p1", "ally"), isRested(g, "p1", "y"), isRested(g, "p1", "other")]).toEqual([false, true, true]);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = bare("p2").withBoard("p1", [ch("y", "OP17-031"), ch("ally", "OP17-021", REST)]).build();
    g.pass();
    expect(offers(g)).toEqual([]);
  });
});

describe('OP10-112 Eustass"Captain"Kid', () => {
  const kid = () => bare().withHand("p1", cards("k:OP10-112")).withLife("p2", lifeOf("p2", 3, "t:OP17-107"));
  it("rests itself to trash the top Life card, whose [Trigger] stays silent", () => {
    const g = kid().build();
    play(g, "k");
    accept(g);
    choose(g, ...targets(g).slice(0, 1));
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(trash(g, "p2")).toEqual(["t"]);
    expect(life(g, "p2")).toHaveLength(2);
    expect(g.player).toBe("p1");
  });
  it("may stay active", () => {
    const g = kid().build();
    play(g, "k");
    decline(g);
    expect(isRested(g, "p1", "k")).toBe(false);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("may rest and still trash none", () => {
    const g = kid().build();
    play(g, "k");
    accept(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(life(g, "p2")).toHaveLength(3);
  });
  const evening = (count: number) => bare().withBoard("p1", [ch("k", "OP10-112")]).withHand("p1", cards("h:FIX-001")).withLife("p2", lifeOf("p2", count)).build();
  it("at the end of the turn, with 2 Life cards opposite, draws one and must trash one", () => {
    const g = evening(2);
    g.pass();
    expect(targets(g)).toEqual(["h", top("p1")]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("with 3 Life cards opposite, does nothing", () => {
    const g = evening(3);
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
});

describe("OP15-085 Tony Tony.Chopper", () => {
  it("trashes the top three cards of the deck", () => {
    const g = bare().withHand("p1", cards("c:OP15-085")).build();
    play(g, "c");
    expect(sorted(trash(g, "p1"))).toEqual([top("p1"), top("p1", 2), top("p1", 3)]);
    expect(deck(g, "p1")).toHaveLength(17);
  });
  const chopper = (leader = "OP05-060") => lead(leader).withBoard("p1", [ch("c", "OP15-085")])
    .withTrash("p1", cards("ok:P-041", "same:ST14-005", "event:OP06-019", "other:FIX-001")).build();
  it("trashes itself to take a Straw Hat Character that is no Chopper", () => {
    const g = chopper();
    activate(g, "c");
    accept(g);
    expect(targets(g)).toEqual(["ok"]);
    expect(canDecline(g)).toBe(true);
    take(g, "ok");
    expect(hand(g, "p1")).toEqual(["ok"]);
    expect(trash(g, "p1")).toContain("c");
  });
  it("may take none", () => {
    const g = chopper();
    activate(g, "c");
    accept(g);
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("takes nothing under another Leader", () => {
    const g = chopper("FIX-LEADER-R");
    if (canActivate(g, "c")) { activate(g, "c"); yes(g, "ok"); }
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP17-104 Charlotte Cracker", () => {
  const cracker = (leader: string, don: number) => dons(lead(leader).withHand("p1", cards("c:OP17-104")), "p1", { active: don }).build();
  it("rests two DON!! to add the top of the deck to the top of the Life", () => {
    const g = cracker("OP11-062", 6);
    play(g, "c");
    accept(g);
    choose(g, ...targets(g).slice(0, 1));
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 5]);
    expect(life(g, "p1")).toHaveLength(4);
    expect(life(g, "p1")[0]).toBe(top("p1"));
  });
  it("may decline, or pay and still add none", () => {
    const g = cracker("OP11-062", 6);
    play(g, "c");
    decline(g);
    expect([active(g, "p1"), life(g, "p1").length]).toEqual([3, 3]);
    const paid = cracker("OP11-062", 6);
    play(paid, "c");
    accept(paid);
    expect(canDecline(paid)).toBe(true);
    decline(paid);
    expect([active(paid, "p1"), life(paid, "p1").length]).toEqual([1, 3]);
  });
  it("cannot with a single active DON!! left, and adds nothing under another Leader", () => {
    const g = cracker("OP11-062", 4);
    play(g, "c");
    expect(offers(g)).toEqual([]);
    const other = cracker("OP05-060", 6);
    play(other, "c");
    accept(other);
    finish(other);
    expect(life(other, "p1")).toHaveLength(3);
  });
  it("[Trigger]: is played, but asks nothing in the opponent's turn", () => {
    const g = lead("OP11-062", "p2").withLife("p1", lifeOf("p1", 3, "c:OP17-104")).withBoard("p2", [ch("a", "P-021")]).build();
    attack(g, "a", L1);
    if (offers(g).length > 0) decline(g);
    noDefense(g);
    trigger(g);
    expect(board(g, "p1")).toEqual(["c"]);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(2);
  });
});

describe("ST30-012 Monkey.D.Luffy", () => {
  it("rests a DON!! to attack at once", () => {
    const start = (don: number) => { const g = dons(bare().withHand("p1", cards("l:ST30-012")), "p1", { active: don }).build(); play(g, "l"); return g; };
    const g = start(5);
    accept(g);
    expect([active(g, "p1"), canAttack(g, "l", L2)]).toEqual([0, true]);
    const no = start(5);
    decline(no);
    expect([active(no, "p1"), canAttack(no, "l")]).toEqual([1, false]);
    const none = start(4);
    expect([offers(none).length, canAttack(none, "l")]).toEqual([0, false]);
  });
  const swing = (...foes: ReturnType<typeof ch>[]) => bare().withBoard("p1", [ch("l", "ST30-012")]).withBoard("p2", foes).withHand("p1", cards("e:OP14-096")).build();
  it("attacking, rests one Character that has [Blocker] now", () => {
    const g = swing(ch("b", "OP12-050"), ch("n", "FIX-001"), ch("gains", "OP18-011"), ch("lacks", "EB05-046"));
    attack(g, "l", L2);
    expect(targets(g)).toEqual(["b", "gains"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect(isRested(g, "p2", "b")).toBe(true);
    expect(canBlock(g, "b")).toBe(false);
  });
  it("does not see a [Blocker] that is negated", () => {
    const g = swing(ch("b", "OP09-054"));
    play(g, "e");
    yes(g, "b");
    attack(g, "l", L2);
    expect(offers(g)).toEqual([]);
    expect(isRested(g, "p2", "b")).toBe(false);
  });
});

describe("OP11-004 Kujyaku", () => {
  digger("OP11-004", "Kujyaku", "OP11-004");
  it("trashes itself to give a Character, not the Leader, 1000 power for this turn", () => {
    const g = bare().withBoard("p1", [ch("k", "OP11-004"), ch("a", "FIX-001"), ch("b", "FIX-002")]).withBoard("p2", [ch("x", "FIX-001")]).build();
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(trash(g, "p1")).toEqual(["k"]);
    expect([pw(g, "p1", "a"), pw(g, "p1", "b")]).toEqual([3000, 4000]);
    g.pass();
    expect(pw(g, "p1", "a")).toBe(2000);
  });
});

describe("OP11-083 Caribou", () => {
  const caribou = (...h: string[]) => { const g = bare().withHand("p1", cards("c:OP11-083", ...h)).build(); play(g, "c"); return g; };
  it("must trash two cards of its player's choice", () => {
    const g = caribou("h:FIX-001", "i:FIX-001", "j:FIX-001");
    expect(targets(g)).toEqual(["h", "i", "j"]);
    expect(canDecline(g)).toBe(false);
    choose(g, "j", "h");
    expect(hand(g, "p1")).toEqual(["i"]);
    expect(sorted(trash(g, "p1"))).toEqual(["h", "j"]);
  });
  it("with one card trashes that one, with none nothing", () => {
    const g = caribou("h:FIX-001");
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(offers(g)).toEqual([]);
    expect(trash(caribou(), "p1")).toEqual([]);
  });
  it("blocks when active, not when rested", () => {
    const g = bare("p2").withBoard("p1", [ch("a", "OP11-083"), ch("r", "OP11-083", REST)]).build();
    attack(g, L2, L1);
    expect([canBlock(g, "a"), canBlock(g, "r")]).toEqual([true, false]);
  });
});

describe("OP14-083 Ms. Wednesday", () => {
  const start = (event: boolean) => {
    const g = bare().withBoard("p1", [ch("w", "OP14-083")]).withHand("p1", cards("e:OP17-097")).withBoard("p2", [ch("one", "FIX-001"), ch("two", "FIX-002")]).build();
    if (event) play(g, "e");
    return g;
  };
  it("trashes itself to take 3000 power from a cost 0 Character for this turn", () => {
    const g = start(true);
    activate(g, "w");
    accept(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["one"]);
      expect(canDecline(g)).toBe(true);
      take(g, "one");
    }
    expect(trash(g, "p1")).toContain("w");
    expect([pw(g, "p2", "one"), pw(g, "p2", "two")]).toEqual([-1000, 4000]);
    g.pass();
    expect(pw(g, "p2", "one")).toBe(2000);
    expect(board(g, "p2")).toEqual(["one", "two"]);
  });
  it("reaches nobody of cost 1", () => {
    const g = start(false);
    if (canActivate(g, "w")) { activate(g, "w"); accept(g); }
    expect(targets(g)).toEqual([]);
    expect([pw(g, "p2", "one"), pw(g, "p2", "two")]).toEqual([2000, 4000]);
  });
});

describe("OP14-114 Ran", () => {
  const ran = (split: Parameters<typeof dons>[2], leader = "OP07-038") =>
    dons(lead(leader).withBoard("p1", [ch("r", "OP14-114"), ch("no", "FIX-001")]), "p1", split).build();
  it("gives one rested DON!! to a Kuja Leader or Character, once per turn", () => {
    const g = ran({ active: 2, rested: 3 });
    activate(g, "r");
    accept(g);
    expect(targets(g)).toEqual([L1, "r"].sort());
    take(g, "r");
    allDon(g);
    expect([given(g, "r"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 2, 2]);
    expect(pw(g, "p1", "r")).toBe(6000);
    expect(canActivate(g, "r")).toBe(false);
  });
  it("may give none", () => {
    const g = ran({ rested: 1 });
    activate(g, "r");
    if (!canDecline(g)) yes(g, "r");
    expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
  });
  it("can give it to the Leader, and leaves out a Leader of another type", () => {
    const g = ran({ rested: 1 });
    activate(g, "r");
    yes(g, L1);
    allDon(g);
    expect(pw(g, "p1", L1)).toBe(6000);
    const other = ran({ rested: 2 }, "OP05-060");
    activate(other, "r");
    yes(other, "r");
    allDon(other);
    expect(other.state.players.p1.leaderAttachedDon).toHaveLength(0);
    expect(given(other, "r")).toBe(1);
  });
  it("gives no active DON!!", () => {
    const g = ran({ active: 3 });
    if (canActivate(g, "r")) { activate(g, "r"); yes(g, "r"); finish(g); }
    expect([given(g, "r"), active(g, "p1")]).toEqual([0, 3]);
  });
  it("[Trigger]: is played with a Kuja Leader only", () => {
    const hit = (leader: string) => {
      const g = lead(leader, "p2").withLife("p1", lifeOf("p1", 3, "r:OP14-114")).build();
      strike(g, L2, L1);
      if (canTrigger(g)) trigger(g);
      return board(g, "p1");
    };
    expect([hit("OP07-038"), hit("FIX-LEADER-R")]).toEqual([["r"], []]);
  });
});

describe("OP16-034 Monkey.D.Luffy", () => {
  const luffy = (don: number, others: string[], turn: PlayerId = "p1") => {
    const b = [ch("l", "OP16-034"), ...others.map((n, i) => ch(`c${i}`, n))];
    const g = dons(bare(turn).withBoard("p1", b), "p1", { on: { l: don } }).build();
    return pw(g, "p1", "l") - (turn === "p1" ? don * 1000 : 0);
  };
  it("with a DON!!, gains 1000 for each different name, its own included", () => {
    expect(luffy(1, [])).toBe(1000);
    expect(luffy(1, ["FIX-001", "FIX-002"])).toBe(3000);
    expect(luffy(1, ["FIX-001", "FIX-001", "P-041"])).toBe(2000);
  });
  it("needs the DON!! and its own turn", () => {
    expect(luffy(0, ["FIX-001", "FIX-002"])).toBe(0);
    expect(luffy(1, ["FIX-001", "FIX-002"], "p2")).toBe(0);
  });
  it("FAQ: a card with several names counts once", () => {
    expect(luffy(1, ["EB04-038"])).toBe(2000);
    expect(luffy(1, ["EB04-038", "EB04-038"])).toBe(2000);
    expect(luffy(1, ["EB04-038", "OP13-031"])).toBe(3000);
  });
  it("looks at three cards for an Impel Down one", () => {
    const start = () => bare().withHand("p1", cards("l:OP16-034")).withDeckTop("p1", cards("no:FIX-001", "ok:ST30-012", "own:OP16-034", "fourth:EB01-032")).build();
    const g = start();
    play(g, "l");
    expect(opts(g).filter((o) => o !== "skip" && o !== "done")).toEqual(["ok", "own"]);
    pick(g, "ok");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ok"]);
    expect(deck(g, "p1")[0]).toBe("fourth");
    expect(sorted(deck(g, "p1").slice(-2))).toEqual(["no", "own"]);
    const none = start();
    play(none, "l");
    settle(none);
    expect(hand(none, "p1")).toEqual([]);
    expect(deck(none, "p1")[0]).toBe("fourth");
  });
});

describe("OP16-098 Yamato", () => {
  it("draws one and must trash one", () => {
    const g = bare().withHand("p1", cards("y:OP16-098", "h:FIX-001")).build();
    play(g, "y");
    expect(targets(g)).toEqual(["h", top("p1")]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top("p1")], ["h"]]);
  });
  const start = () => bare().withBoard("p1", [ch("y", "OP16-098")]).withTrash("p1", cards("eight:OP16-096", "four:EB05-046", "six:OP16-098", "sanji:OP16-086")).build();
  it("trashes itself to play a Yamato of cost 8 from the trash", () => {
    const g = start();
    activate(g, "y");
    accept(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["eight"]);
      expect(canDecline(g)).toBe(true);
      take(g, "eight");
    }
    expect(board(g, "p1")).toEqual(["eight"]);
    expect(canAttack(g, "eight")).toBe(false);
    expect(trash(g, "p1")).toContain("y");
  });
  it("finds none in the hand", () => {
    const g = start();
    g.state.players.p1.hand.push(...g.state.players.p1.trash.splice(0, 1));
    if (canActivate(g, "y")) { activate(g, "y"); accept(g); }
    expect(offers(g).filter((o) => o === "eight")).toEqual([]);
    expect(hand(g, "p1")).toEqual(["eight"]);
  });
});

describe("ST29-009 Nico Robin", () => {
  it("blocks when active, not when rested", () => {
    const g = bare("p2").withBoard("p1", [ch("a", "ST29-009"), ch("r", "ST29-009", REST)]).build();
    attack(g, L2, L1);
    expect([canBlock(g, "a"), canBlock(g, "r")]).toEqual([true, false]);
  });
  it("[Trigger]: is played with a Leader named Monkey.D.Luffy only", () => {
    const hit = (leader: string) => {
      const g = lead(leader, "p2").withLife("p1", lifeOf("p1", 3, "r:ST29-009")).withBoard("p2", [ch("a", "P-021")]).build();
      strike(g, "a", L1);
      if (canTrigger(g)) trigger(g);
      return board(g, "p1");
    };
    expect([hit("OP05-060"), hit("OP11-041"), hit("ST30-001")]).toEqual([["r"], [], []]);
  });
});

describe("OP08-062 Charlotte Katakuri", () => {
  const kata = (split: Parameters<typeof dons>[2], leader = "OP11-062") => dons(lead(leader).withBoard("p1", [ch("k", "OP08-062")])
    .withHand("p1", cards("two:OP08-062", "three:ST16-003", "five:ST34-001", "six:OP08-063", "other:ST20-003"))
    .withBoard("p2", [ch("x", "FIX-001")]), "p2", split).build();
  it("plays a Katakuri from cost 3 to the opponent's DON!!, rested and given ones counted", () => {
    const g = kata({ active: 1, rested: 1, leader: 2, on: { x: 1 } });
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["five", "three"]);
    expect(canDecline(g)).toBe(true);
    take(g, "five");
    expect(board(g, "p1")).toEqual(["five"]);
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(active(g, "p1")).toBe(10);
  });
  it("plays none with 2 DON!! opposite", () => {
    const g = kata({ active: 2 });
    if (canActivate(g, "k")) { activate(g, "k"); accept(g); }
    expect(targets(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(5);
  });
  it("plays none under another Leader", () => {
    const g = kata({ active: 10 }, "OP05-060");
    if (canActivate(g, "k")) { activate(g, "k"); accept(g); }
    expect(targets(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(5);
  });
});

describe("OP10-005 Sanji", () => {
  it("has 3000 more in its player's turn only", () => {
    const at = (turn: PlayerId) => pw(bare(turn).withBoard("p1", [ch("s", "OP10-005")]).build(), "p1", "s");
    expect([at("p1"), at("p2")]).toEqual([6000, 3000]);
  });
  lastDraw("OP10-005");
  it("returned to the hand, draws nothing", () => {
    const g = bare("p2").withBoard("p1", [ch("a", "OP10-005")]).withHand("p2", cards(`e:${BOUNCE6}`)).build();
    hitBy(g, "e", "a");
    expect(hand(g, "p1")).toEqual(["a"]);
  });
});

describe("OP10-082 Kuzan", () => {
  it("stays on the field against the opponent's effects", () => {
    for (const event of [KO5, BOUNCE6, "OP06-058"]) {
      const g = bare("p2").withBoard("p1", [ch("k", "OP10-082"), ch("a", "FIX-001")]).withHand("p2", cards(`e:${event}`)).build();
      play(g, "e");
      if (targets(g).includes("k")) take(g, "k");
      finish(g);
      expect(board(g, "p1")).toEqual(["k", "a"]);
    }
  });
  it("falls in battle, and to its own player's effects", () => {
    const g = bare("p2").withBoard("p1", [ch("k", "OP10-082", REST)]).build();
    strike(g, L2, "k");
    expect(trash(g, "p1")).toEqual(["k"]);
    const own = bare().withBoard("p1", [ch("k", "OP10-082")]).withHand("p1", cards("e:OP13-059")).build();
    play(own, "e");
    yes(own, "k");
    finish(own);
    expect(hand(own, "p1")).toEqual(["k"]);
  });
  const start = (...t: string[]) => bare().withBoard("p1", [ch("k", "OP10-082")]).withTrash("p1", cards(...t)).build();
  it("trashes itself to draw one and play a Blackbeard Pirate of cost 5 at most, no Kuzan", () => {
    const g = start("five:OP10-084", "seven:ST27-005", "same:OP10-082", "ally:OP09-094", "other:FIX-001");
    activate(g, "k");
    accept(g);
    expect(hand(g, "p1")).toEqual([top("p1")]);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["five"]);
      expect(canDecline(g)).toBe(true);
      take(g, "five");
    }
    expect(board(g, "p1")).toEqual(["five"]);
  });
  it("draws with nobody to play", () => {
    const g = start("seven:ST27-005");
    activate(g, "k");
    accept(g);
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP16-014 Marco", () => {
  const home = (event: string, ...h: string[]) =>
    bare("p2").withBoard("p1", [ch("m", "OP16-014"), ch("a", "FIX-001")]).withHand("p1", cards(...h)).withHand("p2", cards(`e:${event}`));
  it("may be K.O.'d in place of a Character hit by the opponent's effect, a K.O. or not", () => {
    for (const event of [KO5, BOUNCE6]) {
      const g = home(event).build();
      hitBy(g, "e", "a");
      expect(mayReplace(g)).toBe(true);
      expect(g.player).toBe("p1");
      replaceIt(g);
      expect(board(g, "p1")).toEqual(["a"]);
      expect(trash(g, "p1")).toEqual(["m"]);
    }
  });
  it("may let it go", () => {
    const g = home(BOUNCE6).build();
    hitBy(g, "e", "a");
    refuseReplacement(g);
    expect(board(g, "p1")).toEqual(["m"]);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("does not help in battle, nor against its player's own effects", () => {
    const g = bare("p2").withBoard("p1", [ch("m", "OP16-014"), ch("a", "FIX-001", REST)]).build();
    strike(g, L2, "a");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["a"]);
    const own = bare().withBoard("p1", [ch("m", "OP16-014"), ch("a", "FIX-001")]).withHand("p1", cards("e:OP13-059")).build();
    play(own, "e");
    yes(own, "a");
    expect(mayReplace(own)).toBe(false);
    finish(own);
    expect(hand(own, "p1")).toEqual(["a"]);
  });
  it("FAQ: when it goes together with another, only it is K.O.'d", () => {
    const g = home("OP06-058").withBoard("p1", [ch("m", "OP16-014"), ch("a", "OP14-095")]).build();
    play(g, "e");
    choose(g, "a", "m");
    for (let i = 0; i < 3 && !mayReplace(g) && offers(g).length > 0; i += 1) take(g, offers(g)[0]!);
    replaceIt(g);
    settle(g);
    expect(board(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual(["m"]);
  });
  it("returned itself to the hand, may be K.O.'d instead", () => {
    const g = home(BOUNCE6).build();
    hitBy(g, "e", "m");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect(trash(g, "p1")).toEqual(["m"]);
  });
  const fallen = (...h: string[]) => {
    const g = bare("p2").withBoard("p1", [ch("m", "OP16-014", REST)]).withHand("p1", cards(...h)).withBoard("p2", [ch("x", "P-021")]).build();
    strike(g, "x", "m");
    return g;
  };
  it("K.O.'d, comes back by trashing a Character of exactly 8000 power", () => {
    const g = fallen("eight:OP16-016", "seven:ST14-010", "nine:P-021");
    accept(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["eight"]);
      take(g, "eight");
    }
    finish(g);
    expect(board(g, "p1")).toEqual(["m"]);
    expect(isRested(g, "p1", "m")).toBe(false);
    expect(trash(g, "p1")).toEqual(["eight"]);
  });
  it("stays in the trash when that is declined or impossible", () => {
    const no = fallen("eight:OP16-016");
    decline(no);
    expect([trash(no, "p1"), hand(no, "p1")]).toEqual([["m"], ["eight"]]);
    const g = fallen("seven:ST14-010", "nine:P-021");
    yes(g);
    expect(offers(g)).toEqual([]);
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["m"], ["seven", "nine"]]);
  });
  it("does not offer a cost that cannot be paid", () => {
    expect(offers(fallen("seven:ST14-010", "nine:P-021"))).toEqual([]);
    expect(offers(fallen())).toEqual([]);
  });
  it("comes back after replacing another one too", () => {
    const g = home(KO5, "eight:OP16-016").build();
    hitBy(g, "e", "a");
    replaceIt(g);
    yes(g, "eight");
    expect(sorted(board(g, "p1"))).toEqual(["a", "m"]);
  });
});

describe("OP16-078 Marineford", () => {
  it("played, looks at five cards for a Navy one, another Marineford included", () => {
    const start = () => bare().withHand("p1", cards("s:OP16-078")).withDeckTop("p1", cards("no:FIX-001", "same:OP16-078", "neo:OP11-011", "ok:OP05-044", "n:FIX-001", "sixth:OP06-049")).build();
    const g = start();
    play(g, "s");
    expect(targets(g)).toEqual(["ok", "same"]);
    take(g, "ok");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ok"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
    const none = start();
    play(none, "s");
    decline(none);
    finish(none);
    expect(hand(none, "p1")).toEqual([]);
    expect(deck(none, "p1")).toHaveLength(26);
  });
  const stage = (split: Parameters<typeof dons>[2], turned = false) =>
    dons(bare().withStage("p1", { instanceId: "s", cardNumber: "OP16-078", rested: turned }).withHand("p1", cards("h:FIX-001")), "p1", split).build();
  it("returns a DON!! and rests to draw one and trash one", () => {
    const g = stage({ rested: 3 });
    activate(g, "s");
    agree(g, 1);
    expect(targets(g)).toEqual(["h", top("p1")]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect([rested(g, "p1"), donDeck(g)]).toEqual([2, 8]);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(canActivate(g, "s")).toBe(false);
  });
  it("cannot be used rested, or without DON!!", () => {
    expect(canActivate(stage({ active: 3 }, true), "s")).toBe(false);
    expect(canActivate(stage({}), "s")).toBe(false);
  });
});

const WANO = "OP16-079";
describe("OP16-087 Shinobu", () => {
  const shinobu = (leader: string, ...own: ReturnType<typeof ch>[]) => lead(leader).withHand("p1", cards("s:OP16-087")).withBoard("p1", own).build();
  it("trashes itself to draw one and give a Momonosuke 20 cost for this turn", () => {
    const g = shinobu(WANO, ch("m", "OP10-083"), ch("a", "FIX-001"));
    play(g, "s");
    accept(g);
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(trash(g, "p1")).toEqual(["s"]);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["m"]);
      expect(canDecline(g)).toBe(true);
      take(g, "m");
    }
    expect([cost(g.state, "p1", "m"), cost(g.state, "p1", "a")]).toEqual([22, 1]);
    g.pass();
    expect(cost(g.state, "p1", "m")).toBe(2);
  });
  it("may stay on the field", () => {
    const g = shinobu(WANO);
    play(g, "s");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["s"], []]);
  });
  it("FAQ: draws without a Momonosuke", () => {
    const g = shinobu(WANO);
    play(g, "s");
    accept(g);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("does nothing under another Leader", () => {
    const g = shinobu("OP05-060", ch("m", "OP10-083"));
    play(g, "s");
    yes(g, "m");
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(cost(g.state, "p1", "m")).toBe(2);
  });
});

describe("OP16-084 Kouzuki Momonosuke", () => {
  const start = (don: number, ...t: string[]) => dons(lead(WANO).withBoard("p1", [ch("m", "OP16-084")]).withHand("p1", cards("s:OP16-087"))
    .withTrash("p1", cards(...t)), "p1", { active: don }).build();
  const grown = (don: number) => {
    const g = start(don, "nine:OP16-085", "five:OP06-107", "eight:OP16-096");
    play(g, "s");
    yes(g, "m");
    expect(cost(g.state, "p1", "m")).toBe(25);
    return g;
  };
  it("cannot be used at its printed cost", () => {
    expect(canActivate(start(10, "nine:OP16-085"), "m")).toBe(false);
  });
  it("grown past 20 with 9 DON!!, trashes itself to play a Momonosuke of cost 9", () => {
    const g = grown(9);
    activate(g, "m");
    accept(g);
    if (!board(g, "p1").includes("nine")) {
      expect(targets(g)).toEqual(["nine"]);
      expect(canDecline(g)).toBe(true);
      take(g, "nine");
    }
    finish(g);
    expect(board(g, "p1")).toEqual(["nine"]);
    expect(trash(g, "p1")).toContain("m");
  });
  it("with 8 DON!!, plays nobody", () => {
    const g = grown(8);
    if (canActivate(g, "m")) { activate(g, "m"); accept(g); }
    expect(targets(g)).toEqual([]);
    expect(board(g, "p1")).not.toContain("nine");
  });
});

describe("OP16-097 Yamato", () => {
  const start = () => bare().withHand("p1", cards("y:OP16-097", "two:FIX-002", "three:OP05-012", "event:OP06-040"))
    .withTrash("p1", cards("six:OP16-098", "momo:OP10-083", "eight:OP16-096", "other:FIX-001", "e:OP05-076")).build();
  it("takes a Land of Wano Character of cost 6 at most, then can play that very card", () => {
    const g = start();
    play(g, "y");
    expect(targets(g)).toEqual(["momo", "six"]);
    expect(canDecline(g)).toBe(true);
    take(g, "momo");
    expect(targets(g)).toEqual(["momo", "two"]);
    expect(canDecline(g)).toBe(true);
    take(g, "momo");
    expect(board(g, "p1")).toEqual(["y", "momo"]);
    expect(active(g, "p1")).toBe(2);
  });
  it("FAQ: taking nothing, still plays one", () => {
    const g = start();
    play(g, "y");
    decline(g);
    take(g, "two");
    expect(board(g, "p1")).toEqual(["y", "two"]);
  });
  it("may take one and play none", () => {
    const g = start();
    play(g, "y");
    take(g, "six");
    decline(g);
    expect(hand(g, "p1")).toContain("six");
    expect(board(g, "p1")).toEqual(["y"]);
  });
});

describe("OP17-027 Benn.Beckman", () => {
  const beckman = (leader = "OP17-020") => lead(leader).withHand("p1", cards("b:OP17-027")).withBoard("p2", [ch("x", "P-041"), ch("y", "FIX-001"), ch("z", "FIX-002")]).build();
  it("draws one, rests two of any cost, and can attack them at once but not the Leader", () => {
    const g = beckman();
    play(g, "b");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    expect(targets(g)).toEqual(["x", "y", "z"]);
    choose(g, "x", "y");
    expect(["x", "y", "z"].map((id) => isRested(g, "p2", id))).toEqual([true, true, false]);
    expect(["x", "y", "z", L2].map((id) => canAttack(g, "b", id))).toEqual([true, true, false, false]);
  });
  it("may rest a single one, or none", () => {
    const g = beckman();
    play(g, "b");
    take(g, "y");
    decline(g);
    expect(["x", "y", "z"].map((id) => isRested(g, "p2", id))).toEqual([false, true, false]);
    const none = beckman();
    play(none, "b");
    decline(none);
    expect(isRested(none, "p2", "x")).toBe(false);
  });
  it("under another Leader only keeps its [Rush: Character]", () => {
    const g = beckman("FIX-LEADER-R");
    g.state.players.p2.board[1]!.rested = true;
    play(g, "b");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
    expect([canAttack(g, "b", "y"), canAttack(g, "b", L2)]).toEqual([true, false]);
  });
  it("attacks the Leader from the next turn", () => {
    const g = beckman();
    play(g, "b");
    finish(g);
    untilTurn(g, 13);
    expect(canAttack(g, "b", L2)).toBe(true);
  });
});

describe("OP17-032 Limejuice", () => {
  const start = () => bare().withHand("p1", cards("l:OP17-032")).withDeckTop("p1", cards("no:FIX-001", "crew:OP09-016", "ally:OP17-021", "fourth:OP17-031")).build();
  it("takes a Red-Haired Pirates card among three, Allies included", () => {
    const g = start();
    play(g, "l");
    expect(targets(g)).toEqual(["ally", "crew"]);
    take(g, "ally");
    if (offers(g).length > 0) order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["ally"]);
    expect(deck(g, "p1")[0]).toBe("fourth");
    expect(deck(g, "p1").slice(-2)).toEqual(["crew", "no"]);
  });
  it("may take none", () => {
    const g = start();
    play(g, "l");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(deck(g, "p1").slice(-3))).toEqual(["ally", "crew", "no"]);
  });
  it("takes its own copies and Events too, but no other type", () => {
    const g = bare().withHand("p1", cards("l:OP17-032")).withDeckTop("p1", cards("own:OP17-032", "e:OP10-019", "no:P-041")).build();
    play(g, "l");
    expect(targets(g)).toEqual(["e", "own"]);
  });
});

describe("OP08-047 Jozu", () => {
  const jozu = (...own: ReturnType<typeof ch>[]) => bare().withHand("p1", cards("j:OP08-047")).withBoard("p1", own)
    .withBoard("p2", [ch("six", "EB01-041"), ch("seven", "P-021")]).build();
  it("returns another own Character to return any player's of cost 6 at most", () => {
    const g = jozu(ch("a", "FIX-001"), ch("b", "FIX-002"));
    play(g, "j");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(targets(g)).toEqual(["b", "j", "six"]);
    expect(canDecline(g)).toBe(true);
    take(g, "six");
    expect([hand(g, "p1"), hand(g, "p2")]).toEqual([["a"], ["six"]]);
    expect(board(g, "p2")).toEqual(["seven"]);
  });
  it("may decline, or pay and return nobody", () => {
    const no = jozu(ch("a", "FIX-001"));
    play(no, "j");
    decline(no);
    expect(board(no, "p1")).toEqual(["a", "j"]);
    const g = jozu(ch("a", "FIX-001"));
    play(g, "j");
    yes(g, "a");
    decline(g);
    expect([hand(g, "p1"), board(g, "p2")]).toEqual([["a"], ["six", "seven"]]);
  });
  it("alone cannot pay", () => {
    const g = jozu();
    play(g, "j");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(2);
  });
});

describe("OP15-109 Nico Robin", () => {
  const robin = (leader = "OP05-060", count = 3) => lead(leader).withHand("p1", cards("r:OP15-109", "five:OP05-108", "six:OP12-114", "other:FIX-001"))
    .withLife("p1", count ? lifeOf("p1", count, "t:OP17-104") : []).build();
  it("takes the top Life card, adds one from the deck, then plays a Sky Island of cost 5 at most", () => {
    const g = robin();
    play(g, "r");
    yes(g, "t");
    expect(hand(g, "p1")).toContain("t");
    if (targets(g).includes(top("p1"))) take(g, top("p1"));
    expect(life(g, "p1")).toHaveLength(3);
    expect(life(g, "p1")[0]).toBe(top("p1"));
    expect(targets(g)).toEqual(["five"]);
    expect(canDecline(g)).toBe(true);
    take(g, "five");
    expect(board(g, "p1")).toEqual(["r", "five"]);
  });
  it("may keep its Life", () => {
    const g = robin();
    play(g, "r");
    decline(g);
    expect(life(g, "p1")[0]).toBe("t");
    expect(board(g, "p1")).toEqual(["r"]);
  });
  it("may add no Life card and still play", () => {
    const g = robin();
    play(g, "r");
    yes(g, "t");
    expect(targets(g)).not.toContain("five");
    decline(g);
    take(g, "five");
    expect(life(g, "p1")).toHaveLength(2);
    expect(board(g, "p1")).toEqual(["r", "five"]);
  });
  it("FAQ: without Life cards does nothing", () => {
    const g = robin("OP05-060", 0);
    play(g, "r");
    expect(offers(g)).toEqual([]);
    expect([life(g, "p1"), board(g, "p1")]).toEqual([[], ["r"]]);
  });
  it("under another Leader adds and plays nothing", () => {
    const g = robin("FIX-LEADER-R");
    play(g, "r");
    yes(g, "t");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["r"]);
    expect(life(g, "p1")).not.toContain(top("p1"));
  });
});

describe("OP18-050 Mr.3 & Miss.Goldenweek", () => {
  const start = (leader = "OP18-041") => lead(leader).withHand("p1", cards("m:OP18-050")).withBoard("p2", [ch("seven", "P-021"), ch("eight", "OP05-044"), ch("one", "FIX-001")]).build();
  it("keeps a Character of cost 7 at most from attacking through the opponent's next turn", () => {
    const g = start();
    play(g, "m");
    expect(targets(g)).toEqual(["one", "seven"]);
    expect(canDecline(g)).toBe(true);
    take(g, "seven");
    untilTurn(g, 12);
    expect([canAttack(g, "seven"), canAttack(g, "eight"), canAttack(g, "one")]).toEqual([false, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "seven")).toBe(true);
  });
  it("does nothing under another Leader", () => {
    const g = start("FIX-LEADER-R");
    play(g, "m");
    expect(offers(g)).toEqual([]);
    untilTurn(g, 12);
    expect(canAttack(g, "seven")).toBe(true);
  });
  it("blocks when active, not when rested", () => {
    const g = bare("p2").withBoard("p1", [ch("a", "OP18-050"), ch("r", "OP18-050", REST)]).build();
    attack(g, L2, L1);
    expect([canBlock(g, "a"), canBlock(g, "r")]).toEqual([true, false]);
  });
});

describe("ST38-008 Mr.0(Crocodile)", () => {
  const dead = () => cards("five:OP14-095", "former:OP09-055", "six:OP12-069", "other:FIX-001");
  const foes = () => [ch("x5", "ST14-010"), ch("x6", "EB01-041")];
  const start = () => { const g = bare().withHand("p1", cards("c:ST38-008")).withTrash("p1", dead()).withBoard("p2", foes()).build(); play(g, "c"); return g; };
  it("played, can bring back a Baroque Works of cost 5 at most", () => {
    const g = start();
    take(g, "play-from-trash");
    expect(targets(g)).toContain("five");
    expect(targets(g)).not.toContain("six");
    expect(targets(g)).not.toContain("other");
    expect(canDecline(g)).toBe(true);
    take(g, "five");
    expect(board(g, "p1")).toEqual(["c", "five"]);
    expect(board(g, "p2")).toEqual(["x5", "x6"]);
  });
  it("can bring back a Former Baroque Works", () => {
    const g = start();
    take(g, "play-from-trash");
    expect(targets(g)).toContain("former");
  });
  it("or can K.O. a Character of cost 5 at most, not both", () => {
    const g = start();
    take(g, "ko-opponent");
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["x5"]);
      expect(canDecline(g)).toBe(true);
      take(g, "x5");
    }
    expect(board(g, "p2")).toEqual(["x6"]);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["c"]);
  });
  const fallen = () => {
    const g = bare("p2").withBoard("p1", [ch("c", "ST38-008", REST)]).withTrash("p1", dead()).withBoard("p2", [...foes(), ch("big", "OP05-044")]).build();
    strike(g, "big", "c");
    return g;
  };
  it("K.O.'d, chooses again, in the opponent's turn", () => {
    const g = fallen();
    expect(g.player).toBe("p1");
    take(g, "play-from-trash");
    take(g, "five");
    expect(board(g, "p1")).toEqual(["five"]);
    const ko = fallen();
    take(ko, "ko-opponent");
    choose(ko, "x5");
    expect(board(ko, "p2")).toEqual(["x6", "big"]);
  });
  it("returned to the hand, does nothing", () => {
    const g = bare("p2").withBoard("p1", [ch("c", "ST38-008")]).withTrash("p1", dead()).withHand("p2", cards("low:OP17-097", `e:${BOUNCE6}`)).withBoard("p2", foes()).build();
    play(g, "low");
    hitBy(g, "e", "c");
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["x5", "x6"]);
  });
});

describe("EB04-044 Koby", () => {
  const NAVY = "OP05-041";
  const home = (leader = NAVY, ...h: string[]) => lead(leader, "p2").withBoard("p1", [ch("k", "EB04-044", REST)]).withHand("p1", cards(...h))
    .withBoard("p2", [ch("x", "P-021"), ch("y", "P-021")]).withHand("p2", cards(`e:${BOUNCE6}`, `f:${BOUNCE6}`)).build();
  const save = (g: Game, pay: string) => { take(g, offers(g).find((o) => o !== "skip" && !o.startsWith("return") && !o.startsWith("remove"))!); choose(g, pay); };
  it("trashes a card to survive a battle, once per turn", () => {
    const g = home(NAVY, "h:FIX-001", "i:FIX-001");
    strike(g, "x", "k");
    expect(g.player).toBe("p1");
    save(g, "h");
    expect(board(g, "p1")).toEqual(["k"]);
    expect(trash(g, "p1")).toEqual(["h"]);
    strike(g, "y", "k");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("does it against an effect that returns it, and can again in the next turn", () => {
    const g = home(NAVY, "h:FIX-001", "i:FIX-001");
    hitBy(g, "e", "k");
    save(g, "h");
    expect(board(g, "p1")).toEqual(["k"]);
    expect(trash(g, "p1")).toEqual(["h"]);
    untilTurn(g, 14);
    hitBy(g, "f", "k");
    save(g, "i");
    expect(board(g, "p1")).toEqual(["k"]);
    expect(trash(g, "p1")).toEqual(["h", "i"]);
  });
  it("does it against its own player's effect too", () => {
    const g = lead(NAVY).withBoard("p1", [ch("k", "EB04-044")]).withHand("p1", cards("e:OP13-059", "h:FIX-001")).build();
    play(g, "e");
    yes(g, "k");
    save(g, "h");
    expect(board(g, "p1")).toEqual(["k"]);
    expect(trash(g, "p1")).toContain("h");
  });
  it("may fall", () => {
    const g = home(NAVY, "h:FIX-001");
    strike(g, "x", "k");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], ["h"]]);
  });
  it("falls with an empty hand, or under another Leader", () => {
    const empty = home();
    strike(empty, "x", "k");
    expect(trash(empty, "p1")).toEqual(["k"]);
    const other = home("OP05-060", "h:FIX-001");
    strike(other, "x", "k");
    expect(offers(other)).toEqual([]);
    expect(trash(other, "p1")).toEqual(["k"]);
  });
  it("draws one when an opposing Character is K.O.'d in its turn, once per turn", () => {
    const g = bare().withBoard("p1", [ch("k", "EB04-044"), ch("a", "P-021")]).withBoard("p2", [ch("x", "FIX-001", REST), ch("y", "FIX-001", REST)]).build();
    strike(g, "a", "x");
    expect(hand(g, "p1")).toEqual([top("p1")]);
    strike(g, L1, "y");
    expect(board(g, "p2")).toEqual([]);
    expect(hand(g, "p1")).toEqual([top("p1")]);
  });
  it("draws for a K.O. by an effect, not when one only returns to the hand", () => {
    const go = (event: string) => {
      const g = bare().withBoard("p1", [ch("k", "EB04-044")]).withHand("p1", cards(`e:${event}`)).withBoard("p2", [ch("x", "FIX-001")]).build();
      hitBy(g, "e", "x");
      expect(board(g, "p2")).toEqual([]);
      return hand(g, "p1").length;
    };
    expect([go(KO5), go(BOUNCE6)]).toEqual([1, 0]);
  });
  it("draws nothing for its own side's losses, or in the opponent's turn", () => {
    const own = lead("OP14-079").withBoard("p1", [ch("k", "EB04-044"), ch("b", "OP14-095")]).build();
    activate(own, L1);
    yes(own, "b");
    finish(own);
    expect(trash(own, "p1")).toContain("b");
    expect(hand(own, "p1")).toEqual([]);
    const g = bare("p2").withBoard("p1", [ch("k", "EB04-044")]).withHand("p1", cards("e:OP10-040")).withBoard("p2", [ch("x", "FIX-001", REST)]).build();
    attack(g, L2, L1);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, "x");
    expect(trash(g, "p2")).toEqual(["x"]);
    expect(hand(g, "p1")).toEqual([]);
  });
});
