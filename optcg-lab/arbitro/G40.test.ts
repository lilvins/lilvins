// Referee tests, group G40: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
  /** "^" means face-up. */
  life?: number | string[];
  foeLife?: number;
  don?: Dons;
  foeDon?: Dons;
  stage?: string;
  foeStage?: string;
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
  if (t.life !== undefined) b.withLife("p1", typeof t.life === "number" ? lifeOf("p1", t.life) : cards(...t.life.map((x) => x.replace("^", ""))).map((x, i) => ((t.life as string[])[i]!.endsWith("^") ? { ...x, faceUp: true } : x)));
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
const same = (n: number, id = "v", number = base) => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
const field = (g: Game, p: PlayerId = "p1") => 10 - g.state.players[p].donDeck.length;
const base = "FIX-001"; // cost 1, power 2000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
const C8 = "EB02-004"; // cost 8, power 10000
const BLOW = "OP18-115"; // Event cost 4: K.O. a Character of cost 5 or less
/** Chooses, among these cards, the ones on offer. */
const pick = (g: Game, ...list: string[]) => {
  for (const id of list) if (offers(g).includes(id)) take(g, id);
};
/** None of "up to N DON!!". */
const noDon = (g: Game) => (offers(g).includes("don-0") ? take(g, "don-0") : decline(g));
/** p2's turn: it plays an Event of cost 4 that K.O.s this Character. */
const blast = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`blow:${BLOW}`] });
  play(g, "blow");
  if (offers(g).includes(id)) take(g, id);
  return g;
};
const stay = (g: Game, id: string, p: PlayerId = "p1") => board(g, p).includes(id);

/** Is an order being asked? */
const asksOrder = (g: Game) => offers(g).some((x) => x.startsWith("order:"));

const NAVY = "P-076"; // Navy Leader, <Special>
const MERMAID = "OP11-022"; // Shirahoshi Leader: Merfolk, not Fish-Man
const GILLS = "OP06-020"; // Fish-Man Leader
const JAIL = "OP16-022"; // Impel Down Leader
/** Pays an optional cost with these cards. */
const spend = (g: Game, ...list: string[]) => {
  accept(g);
  pick(g, ...list);
};
/** p2's turn: its Leader attacks p1's and the counter step begins. */
const pressed = (t: Table = {}, attacker = FOE) => {
  const g = set({ turn: "p2", ...t });
  attack(g, attacker, ME);
  toCounter(g);
  return g;
};
/** The hit that turns up this Life card, whose [Trigger] must be on offer. */
const sprung = (card: string, t: Table = {}) => {
  const g = hit(card, t);
  expect(canTrigger(g)).toBe(true);
  return g;
};

const BURN = "OP08-117"; // Event cost 5: a Life card to K.O. a Character of cost 7 or less
const RAGE = "OP17-097"; // Event cost 1: -1 cost to every opposing Character this turn
const SPARK = "OP15-077"; // Event cost 0: returns 1 DON!!, draws 1
const HAKUBA = "OP05-087"; // attacking with a DON!!, may K.O. another Character of its own side
const SWEET = "OP08-058"; // Big Mom Pirates Leader
/** p2's turn: it burns this Character of p1. */
const burn = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`burn:${BURN}`] });
  play(g, "burn");
  accept(g);
  pick(g, "p2-life-1", id);
  return g;
};
/** Returns one DON!! for a cost "DON!! -1". */
const pay1 = (g: Game, pool = "active") => {
  accept(g);
  pay(g, 1, pool);
};

describe("OP11-007 Tashigi", () => {
  const go = (t: Table = {}) => set({ lead: NAVY, mine: ["k:OP11-007", "n:OP12-035", `m:${C2}`], theirs: ["e:OP12-035"], ...t });
  it("rests to give 2000 to a Navy Character, itself included, for the turn", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect([isRested(g, "p1", "k"), targets(g)]).toEqual([true, ["k", "n"]]);
    take(g, "n");
    expect([pw(g, "n"), pw(g, "k"), pw(g, "m"), pw(g, ME)]).toEqual([7000, 1000, 4000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "n")).toBe(5000);
  });
  it("may choose nobody", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    decline(g);
    expect([pw(g, "n"), pw(g, "k"), isRested(g, "p1", "k")]).toEqual([5000, 1000, true]);
  });
  it("gives nothing under another Leader, though the cost can be paid", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    expect(canActivate(g, "k")).toBe(true);
    activate(g, "k");
    accept(g);
    expect([isRested(g, "p1", "k"), targets(g), pw(g, "n")]).toEqual([true, [], 5000]);
  });
  it("needs to be active, not to have been there before", () => {
    expect(canActivate(go({ mine: ["k:OP11-007!", "n:OP12-035"] }), "k")).toBe(false);
    expect(canActivate(go({ mine: ["k:OP11-007*", "n:OP12-035"] }), "k")).toBe(true);
  });
});

describe("OP11-010 Hibari", () => {
  const raid = (t: Table = {}) => {
    const g = set({ lead: NAVY, mine: ["k:OP11-010", `m:${C3}`], theirs: [`a:${C3}`], ...t });
    attack(g, "k", t.foe ? "john" : FOE);
    return g;
  };
  it("when played, takes 2000 from one opposing Character for the turn", () => {
    const g = set({ hand: ["k:OP11-010"], mine: [`m:${C3}`], theirs: [`a:${C3}`, `b:${C2}`] });
    play(g, "k");
    expect([targets(g), canDecline(g)]).toEqual([["a", "b"], true]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), offers(g)]).toEqual([3000, 4000, []]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("attacking, grows by 1000 for the turn", () => {
    const g = raid();
    expect(pw(g, "k")).toBe(7000);
    settle(g);
    expect(pw(g, "k")).toBe(7000);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(6000);
  });
  it("lets the Navy Leader, and nobody else, attack active Characters this turn", () => {
    const g = raid();
    expect(targets(g)).toEqual([ME]);
    take(g, ME);
    settle(g);
    expect([canAttack(g, ME, "a"), canAttack(g, ME, FOE), canAttack(g, "m", "a")]).toEqual([true, true, false]);
    untilTurn(g, 13);
    expect([canAttack(g, ME, FOE), canAttack(g, ME, "a")]).toEqual([true, false]);
  });
  it("gives the Leader nothing when refused, or when it is not Navy", () => {
    const g = raid();
    decline(g);
    settle(g);
    expect(canAttack(g, ME, "a")).toBe(false);
    const h = raid({ lead: "FIX-LEADER-R" });
    expect([offers(h), pw(h, "k")]).toEqual([[], 7000]);
    settle(h);
    expect(canAttack(h, ME, "a")).toBe(false);
  });
  it("does not free the Leader from a rested Character that draws every attack", () => {
    const g = raid({ foe: "OP17-039", foeHand: ["c:OP11-050"], theirs: ["john:OP17-044!", `a:${C3}`, `b:${C3}!`] });
    if (offers(g).length) take(g, ME);
    toCounter(g);
    g.play((a) => a.type === "counter" && a.actionId.endsWith("counter:c"));
    settle(g);
    expect([canAttack(g, ME, "john"), canAttack(g, ME, "a"), canAttack(g, ME, "b"), canAttack(g, ME, FOE)]).toEqual([true, false, false, false]);
  });
});

for (const [number, name] of [["OP11-019", "Glorp Web!!"], ["OP11-020", "X Calibur"]] as const) {
  describe(`${number} ${name}`, () => {
    const go = (t: Table = {}) => {
      const g = pressed({ hand: [`e:${number}`], mine: [`m:${base}`], theirs: [`a:${C4}`], ...t });
      counterEvent(g, "e");
      return g;
    };
    it("gives 2000 for the battle and 1000 for the turn, to different cards", () => {
      const g = go();
      expect(targets(g)).toEqual(["m", ME]);
      take(g, ME);
      expect([defense(g), targets(g), canDecline(g)]).toEqual([7000, ["m", ME], true]);
      take(g, "m");
      expect([defense(g), pw(g, "m"), active(g, "p1")]).toEqual([7000, 3000, 8]);
      settle(g);
      expect([pw(g, ME), pw(g, "m")]).toEqual([5000, 3000]);
      untilTurn(g, 13);
      expect(pw(g, "m")).toBe(2000);
    });
    it("can give both to the same card, and the second lasts", () => {
      const g = go();
      take(g, ME);
      take(g, ME);
      expect(defense(g)).toBe(8000);
      settle(g);
      expect(pw(g, ME)).toBe(6000);
    });
    it("gives only 2000 when no opposing Character has 6000", () => {
      const g = go({ mine: [`m:${C8}`], theirs: [`a:${C3}`], foeDon: { active: 5, leader: 2 } });
      take(g, ME);
      expect([offers(g), defense(g)]).toEqual([[], 7000]);
    });
    it("counts the current power, given DON!! included", () => {
      const g = go({ theirs: [`a:${C3}`], foeDon: { active: 5, on: { a: 1 } } });
      take(g, ME);
      expect(targets(g)).toEqual(["m", ME]);
    });
    it("may skip the first gift and still make the second", () => {
      const g = go();
      decline(g);
      expect([defense(g), targets(g)]).toEqual([5000, ["m", ME]]);
      take(g, ME);
      expect(defense(g)).toBe(6000);
    });
    it("costs two DON!!, and as a [Trigger] gives 1000 for the turn", () => {
      expect(canCounter(pressed({ hand: [`e:${number}`], don: { active: 1 } }), "e")).toBe(false);
      const g = sprung(number, { mine: [`m:${base}`] });
      expect(triggerTargets(g)).toEqual(["m", ME]);
      triggerOn(g, "m");
      expect([pw(g, "m"), pw(g, ME), offers(g)]).toEqual([3000, 5000, []]);
      untilTurn(g, 13);
      expect(pw(g, "m")).toBe(2000);
    });
  });
}

describe("OP11-023 Arlong", () => {
  const go = (t: Table = {}) => set({ lead: GILLS, hand: ["k:OP11-023"], don: { active: 4 }, life: 3, foeDon: { active: 5, rested: 5 }, ...t });
  it("costs 4 when all three conditions are met, and not less", () => {
    const g = go();
    play(g, "k");
    expect([board(g, "p1"), active(g, "p1"), rested(g, "p1"), cost(g.state, "p1", "k")]).toEqual([["k"], 0, 4, 7]);
    expect(canPlay(go({ don: { active: 3 } }), "k")).toBe(false);
  });
  it("counts the rested Leader, Stage, Characters and DON!! of the opponent together", () => {
    const mix: Table = { foeTired: true, foeStage: "OP11-117!", theirs: [`a:${base}!`, `b:${base}`], foeDon: { active: 6, rested: 2 } };
    expect(canPlay(go(mix), "k")).toBe(true);
    expect(canPlay(go({ ...mix, foeTired: false }), "k")).toBe(false);
    expect(canPlay(go({ ...mix, foeStage: "OP11-117" }), "k")).toBe(false);
  });
  it("needs five rested cards, and given DON!! are not rested", () => {
    expect(canPlay(go({ foeDon: { active: 6, rested: 4 } }), "k")).toBe(false);
    expect(canPlay(go({ foeDon: { rested: 4, leader: 4 } }), "k")).toBe(false);
  });
  it("needs three Life cards or fewer", () => {
    expect([canPlay(go({ life: 4 }), "k"), canPlay(go({ life: 0 }), "k")]).toEqual([false, true]);
  });
  it("needs the exact type on the Leader", () => {
    expect([canPlay(go({ lead: "FIX-LEADER-R" }), "k"), canPlay(go({ lead: MERMAID }), "k")]).toEqual([false, false]);
    expect(canPlay(go({ lead: "FIX-LEADER-R", don: { active: 7 } }), "k")).toBe(true);
  });
  it("can be played, at the lower cost, by Aladine's effect", () => {
    const dies = (r: number) => {
      const g = blast("al", { lead: GILLS, mine: ["al:OP11-024"], hand: ["k:OP11-023", "x:FIX-001"], foeDon: { active: 4, rested: r } });
      spend(g, "x");
      if (offers(g).includes("k")) take(g, "k");
      return board(g, "p1");
    };
    expect([dies(1), dies(0)]).toEqual([["k"], []]);
  });
  it("as a [Trigger], rests an opposing Character of cost 4 or less", () => {
    const t = { theirs: [`a:${C4}`, `b:${C5}`], mine: [`m:${base}`] };
    const g = sprung("OP11-023", t);
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
  });
});

describe("OP11-025 Ishilly", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP11-025", `m:${base}!`], don: { active: 2 }, ...t });
    attack(g, FOE, ME);
    return g;
  };
  it("rests itself and a DON!! to give 1000 for the battle", () => {
    const g = go();
    expect([g.player, offers(g).length > 0]).toEqual(["p1", true]);
    accept(g);
    expect([targets(g), isRested(g, "p1", "k"), active(g, "p1"), rested(g, "p1")]).toEqual([["k", "m", ME], true, 1, 1]);
    take(g, ME);
    expect(pw(g, ME)).toBe(6000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("may be refused, paying nothing", () => {
    const g = go();
    decline(g);
    expect([isRested(g, "p1", "k"), active(g, "p1"), pw(g, ME)]).toEqual([false, 2, 5000]);
  });
  it("cannot be paid while rested, or without an active DON!!", () => {
    expect(offers(go({ mine: ["k:OP11-025!"] }))).toEqual([]);
    expect(offers(go({ don: { rested: 5, leader: 1 } }))).toEqual([]);
  });
  it("is silent when we attack", () => {
    const g = set({ mine: ["k:OP11-025"] });
    attack(g, ME, FOE);
    expect([offers(g), g.player]).toEqual([[], "p2"]);
  });
});

describe("OP11-027 Bulge-Eyed Neptunian", () => {
  const foes = [`a:${C3}!`, `b:${C3}`];
  it("under Shirahoshi attacks rested Characters at once, not the Leader", () => {
    const g = set({ lead: MERMAID, hand: ["k:OP11-027"], theirs: foes });
    play(g, "k");
    expect([canAttack(g, "k", "a"), canAttack(g, "k", "b"), canAttack(g, "k", FOE)]).toEqual([true, false, false]);
    beat(g, "k", "a");
    expect(board(g, "p2")).toEqual(["b"]);
  });
  it("waits under another Leader, even with a Shirahoshi Character", () => {
    expect(canAttack(set({ mine: ["k:OP11-027*", "s:OP11-030"], theirs: foes }), "k")).toBe(false);
  });
  it("attacks the Leader too from the next turn", () => {
    expect(canAttack(set({ lead: MERMAID, mine: ["k:OP11-027"], theirs: foes }), "k", FOE)).toBe(true);
  });
});

describe("OP11-042 Vito", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP11-042", "f:OP11-050", `x:${C2}`], ...t });
    play(g, "k");
    return g;
  };
  it("trashes a Firetank Pirates card to attack at once", () => {
    const g = go();
    expect(offers(g)).not.toContain("x");
    spend(g, "f");
    expect([trash(g, "p1"), hand(g, "p1"), canAttack(g, "k", FOE)]).toEqual([["f"], ["x"], true]);
  });
  it("may be refused", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1"), canAttack(g, "k")]).toEqual([["f", "x"], false]);
  });
  it("cannot be paid with other cards", () => {
    const g = go({ hand: ["k:OP11-042", `x:${C2}`] });
    expect([offers(g), canAttack(g, "k")]).toEqual([[], false]);
  });
});

describe("OP11-044 Vinsmoke Judge", () => {
  const go = (t: Table = {}) => set({ lead: "OP06-042", mine: ["k:OP11-044", "n:OP11-045", `m:${C2}`], theirs: ["e:OP11-045"], hand: ["x:FIX-001", "y:OP11-045"], ...t });
  it("trashes any card so that every GERMA 66 Character gains 1000 for the turn", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([pw(g, "k"), pw(g, "n"), pw(g, "m"), pw(g, ME), pw(g, "e", "p2")]).toEqual([9000, 7000, 4000, 5000, 6000]);
    expect([trash(g, "p1"), isRested(g, "p1", "k")]).toEqual([["x"], false]);
    untilTurn(g, 12);
    expect([pw(g, "k"), pw(g, "n")]).toEqual([8000, 6000]);
  });
  it("gives nothing to one played afterwards", () => {
    const g = go();
    activate(g, "k");
    spend(g, "x");
    play(g, "y");
    expect([pw(g, "y"), pw(g, "n")]).toEqual([6000, 7000]);
  });
  it("works once in a turn, and again in the next", () => {
    const g = go();
    activate(g, "k");
    spend(g, "x");
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("needs a card to trash", () => {
    expect(canActivate(go({ hand: [] }), "k")).toBe(false);
  });
});

describe('OP11-048 Capone"Gang"Bege', () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP11-048"], top: ["d1:ST21-005", "d2:P-015", "d3:OP11-050", "d4:FIX-002", "d5:ST21-008"], ...t });
    play(g, "k");
    return g;
  };
  it("takes a Straw Hat or Firetank card of cost 2 or more among four", () => {
    const g = go();
    expect([targets(g), canDecline(g)]).toEqual([["d1", "d3"], true]);
    take(g, "d3");
    order(g, 2, 0, 1);
    expect([hand(g, "p1"), deck(g, "p1").slice(0, 2), deck(g, "p1").slice(-3)]).toEqual([["d3"], ["d5", "p1-deck-1"], ["d4", "d1", "d2"]]);
  });
  it("takes Events too, and may take nothing", () => {
    const g = go({ top: ["d1:EB01-010", "d2:OP11-059", `d3:${C2}`, "d4:FIX-001"] });
    expect(targets(g)).toEqual(["d1", "d3"]);
    decline(g);
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1").slice(-4)]).toEqual([[], ["d4", "d3", "d2", "d1"]]);
  });
  it("finds nothing when no card fits", () => {
    const g = go({ top: ["d1:P-015", "d2:OP11-048", "d3:FIX-002", "d4:FIX-001", "d5:ST21-005"] });
    expect(targets(g).filter((x) => !x.startsWith("order:"))).toEqual([]);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], deck(g, "p1").length]).toEqual([[], "d5", 25]);
  });
});

describe("OP11-050 Gotti", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP11-050", `m:${base}`], hand: ["f:OP11-042", "x:FIX-001"], theirs: [`a:${base}`, `b:${C2}`], ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("trashes a Firetank card and sends a Character of cost 1 to its owner's hand", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["f"]);
    take(g, "f");
    expect([targets(g), canDecline(g)]).toEqual([["a", "m"], true]);
    take(g, "a");
    expect(targets(g)).toEqual(["deck", "hand"]);
    take(g, "hand");
    expect([hand(g, "p2"), board(g, "p2"), trash(g, "p1")]).toEqual([["a"], ["b"], ["f"]]);
  });
  it("can place it under the deck instead, our own included", () => {
    const g = go();
    spend(g, "f");
    take(g, "m");
    take(g, "deck");
    expect([deck(g, "p1").at(-1), board(g, "p1"), hand(g, "p1")]).toEqual(["m", ["k"], ["x"]]);
  });
  it("counts the current cost", () => {
    const g = set({ mine: ["k:OP11-050"], hand: ["f:OP11-042", `r:${RAGE}`], theirs: [`b:${C2}`, `c:${C3}`] });
    play(g, "r");
    attack(g, "k", FOE);
    spend(g, "f");
    expect(targets(g)).toEqual(["b"]);
  });
  it("may be refused, or choose nobody after paying", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1"), board(g, "p2"), offers(g)]).toEqual([["f", "x"], ["a", "b"], []]);
    const h = go();
    spend(h, "f");
    decline(h);
    expect([trash(h, "p1"), board(h, "p2"), board(h, "p1")]).toEqual([["f"], ["a", "b"], ["k", "m"]]);
  });
  it("cannot be paid with other cards", () => {
    expect(offers(go({ hand: ["x:FIX-001"] }))).toEqual([]);
  });
});

describe("OP11-051 Sanji", () => {
  const top = ["d1:ST21-005", "d2:OP10-014", "d3:OP11-059", "d4:OP11-003", "d5:FIX-002", "d6:ST21-008"];
  it("K.O.'d by an opposing effect, plays a Straw Hat of cost 5 or less from five cards", () => {
    const g = burn("s", { mine: ["s:OP11-051"], top });
    expect([g.player, trash(g, "p1"), targets(g), canDecline(g)]).toEqual(["p1", ["s"], ["d1", "d4"], true]);
    take(g, "d4");
    order(g, 3, 0, 2, 1);
    expect([board(g, "p1"), isRested(g, "p1", "d4"), active(g, "p1")]).toEqual([["d4"], false, 10]);
    expect([deck(g, "p1")[0], deck(g, "p1").slice(-4)]).toEqual(["d6", ["d5", "d1", "d3", "d2"]]);
  });
  it("may play nobody", () => {
    const g = burn("s", { mine: ["s:OP11-051"], top });
    decline(g);
    order(g, 4, 3, 2, 1, 0);
    expect([board(g, "p1"), deck(g, "p1").slice(-5)]).toEqual([[], ["d5", "d4", "d3", "d2", "d1"]]);
  });
  it("does nothing when K.O.'d in battle or by our own effect", () => {
    const g = set({ turn: "p2", mine: ["s:OP11-051!"], theirs: [`a:${C8}`], top });
    beat(g, "a", "s");
    expect([trash(g, "p1"), board(g, "p1"), deck(g, "p1")[0]]).toEqual([["s"], [], "d1"]);
    const h = set({ mine: ["s:OP11-051", `h:${HAKUBA}`], don: { active: 3, on: { h: 1 } }, top });
    attack(h, "h", FOE);
    spend(h, "s");
    finish(h);
    expect([trash(h, "p1"), board(h, "p1"), deck(h, "p1")[0]]).toEqual([["s"], ["h"], "d1"]);
  });
  it("when played, returns a Character of 5000 base power or less, on either side", () => {
    const g = set({ hand: ["s:OP11-051"], mine: [`m:${C3}`], don: { active: 6, on: { m: 2 } }, theirs: [`a:${C2}`, `b:${C4}`] });
    play(g, "s");
    expect([pw(g, "m"), targets(g), canDecline(g)]).toEqual([7000, ["a", "m"], true]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b"]]);
  });
  it("ignores power lost this turn", () => {
    const g = set({ hand: ["s:OP11-051"], mine: ["w:OP09-003"], theirs: [`b:${C4}`] });
    attack(g, "w", FOE);
    take(g, "b");
    settle(g);
    play(g, "s");
    expect([pw(g, "b", "p2"), targets(g)]).toEqual([4000, ["w"]]);
  });
});

describe("OP11-056 Brook", () => {
  it("when played, places a Character of base cost 1 under its owner's deck", () => {
    const g = set({ hand: ["k:OP11-056"], mine: [`m:${base}`], theirs: [`a:${base}`, `b:${C2}`] });
    play(g, "k");
    expect([targets(g), canDecline(g)]).toEqual([["a", "m"], true]);
    take(g, "a");
    expect([deck(g, "p2").at(-1), board(g, "p2")]).toEqual(["a", ["b"]]);
  });
  it("looks at the base cost, whatever the cost is now", () => {
    const g = set({ hand: ["k:OP11-056", `r:${RAGE}`], theirs: [`a:${base}`, `b:${C2}`] });
    play(g, "r");
    play(g, "k");
    expect([cost(g.state, "p2", "a"), cost(g.state, "p2", "b"), targets(g)]).toEqual([0, 1, ["a"]]);
  });
  it("may place nobody", () => {
    const g = set({ hand: ["k:OP11-056"], theirs: [`a:${base}`] });
    play(g, "k");
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
  it("can block", () => {
    const g = set({ turn: "p2", mine: ["k:OP11-056"] });
    attack(g, FOE, ME);
    block(g, "k");
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
  });
});

describe("OP11-057 Pedro", () => {
  const go = (n: number, t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP11-057"], hand: same(n), ...t });
    attack(g, FOE, ME);
    return g;
  };
  it("can block with four cards in hand, not with five", () => {
    expect([canBlock(go(4), "k"), canBlock(go(0), "k"), canBlock(go(5), "k")]).toEqual([true, true, false]);
  });
  it("counts our hand, not the opponent's", () => {
    expect(canBlock(go(4, { foeHand: same(6, "w") }), "k")).toBe(true);
  });
  it("cannot block when rested", () => {
    expect(canBlock(go(2, { mine: ["k:OP11-057!"] }), "k")).toBe(false);
  });
  it("stays the target when the hand grows after the block", () => {
    const g = go(4);
    block(g, "k");
    g.state.players.p1.hand.push(instance("late", "FIX-001"));
    expect(g.state.activeAttack?.targetInstanceId).toBe("k");
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
  });
});

describe("OP11-058 Monkey.D.Luffy", () => {
  const go = (n: number) => set({ mine: ["k:OP11-058"], hand: same(n), theirs: [`a:${base}!`] });
  it("cannot attack anything with five cards in hand", () => {
    expect([canAttack(go(5), "k"), canAttack(go(7), "k"), canAttack(go(5), ME)]).toEqual([false, false, true]);
  });
  it("attacks with four, also when the hand shrinks during the turn", () => {
    expect([canAttack(go(4), "k", FOE), canAttack(go(4), "k", "a")]).toEqual([true, true]);
    const g = go(5);
    play(g, "v0");
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
  it("blocks whatever the hand is", () => {
    for (const n of [0, 6]) {
      const g = set({ turn: "p2", mine: ["k:OP11-058"], hand: same(n) });
      attack(g, FOE, ME);
      expect(canBlock(g, "k")).toBe(true);
    }
  });
});

describe("OP11-059 Gum-Gum King Cobra", () => {
  const go = (n: number, t: Table = {}) => {
    const g = pressed({ hand: ["e:OP11-059", ...same(n)], mine: [`m:${base}!`], ...t });
    counterEvent(g, "e");
    return g;
  };
  it("gives 4000 for the battle with four other cards in hand", () => {
    const g = go(4);
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect([offers(g), defense(g), active(g, "p1")]).toEqual([[], 9000, 9]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("gives only 2000 with five other cards", () => {
    const g = go(5);
    take(g, ME);
    expect([offers(g), defense(g)]).toEqual([[], 7000]);
  });
  it("gives both parts to the same Character", () => {
    const g = set({ turn: "p2", hand: ["e:OP11-059"], mine: [`m:${base}!`] });
    attack(g, FOE, "m");
    toCounter(g);
    counterEvent(g, "e");
    take(g, "m");
    expect([defense(g), pw(g, ME)]).toEqual([6000, 5000]);
  });
  it("gives nothing when nobody is chosen", () => {
    const g = go(0);
    decline(g);
    expect([offers(g), defense(g)]).toEqual([[], 5000]);
  });
  it("as a [Trigger], returns a Character of cost 2 or less to its owner's hand", () => {
    const g = sprung("OP11-059", { mine: [`m:${C2}`], theirs: [`a:${C2}`, `b:${C3}`] });
    expect(triggerTargets(g)).toEqual(["a", "m"]);
    triggerOn(g, "a");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b"]]);
  });
});

describe("OP11-063 Little Sadi", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: JAIL, don: { active: 4 }, hand: ["k:OP11-063"], mine: [`m:${base}`], theirs: [`a:${C3}`, `b:${C4}`], ...t });
    play(g, "k");
    return g;
  };
  it("returns a DON!! to rest an opposing Character of cost 3 or less", () => {
    const g = go();
    pay1(g);
    expect([targets(g), canDecline(g), active(g, "p1"), field(g)]).toEqual([["a"], true, 1, 3]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
  });
  it("may be refused, keeping the DON!!", () => {
    const g = go();
    decline(g);
    expect([field(g), isRested(g, "p2", "a"), offers(g)]).toEqual([4, false, []]);
  });
  it("rests nobody under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    if (offers(g).length) pay1(g);
    expect([offers(g), isRested(g, "p2", "a")]).toEqual([[], false]);
  });
});

describe("OP11-069 Charlotte Brulee", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: SWEET, don: { active: 5 }, hand: ["k:OP11-069"], ...t });
    play(g, "k");
    return g;
  };
  it("takes the top Life card to add an active DON!!", () => {
    const g = go();
    spend(g, "p1-life-1");
    howMany(g, 1);
    expect([hand(g, "p1"), life(g, "p1"), active(g, "p1"), rested(g, "p1")]).toEqual([["p1-life-1"], ["p1-life-2", "p1-life-3"], 3, 3]);
  });
  it("may add no DON!! after paying", () => {
    const g = go();
    spend(g, "p1-life-1");
    noDon(g);
    expect([field(g), hand(g, "p1")]).toEqual([5, ["p1-life-1"]]);
  });
  it("may be refused, and is not offered without Life", () => {
    const g = go();
    decline(g);
    expect([life(g, "p1").length, field(g), offers(g)]).toEqual([3, 5, []]);
    expect(offers(go({ life: 0 }))).toEqual([]);
  });
  it("adds no DON!! under another Leader, though the Life can be paid", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    spend(g, "p1-life-1");
    expect([hand(g, "p1"), field(g), offers(g)]).toEqual([["p1-life-1"], 5, []]);
  });
});

describe("OP11-072 Charlotte Mont-d'or", () => {
  const dead = ["x:FIX-001", `y:${C2}`, `z:${C3}`];
  const go = (t: Table = {}) => set({ mine: ["k:OP11-072"], don: { active: 4 }, foeTrash: dead, trash: ["o:FIX-001"], ...t });
  it("makes the opponent choose two trashed cards for the bottom of its deck", () => {
    const g = go();
    activate(g, "k");
    pay1(g);
    expect([g.player, targets(g), canDecline(g), isRested(g, "p1", "k"), field(g)]).toEqual(["p2", ["x", "y", "z"], false, true, 3]);
    take(g, "z");
    choose(g, "x");
    anyOrder(g);
    expect([deck(g, "p2").slice(-2).sort(), trash(g, "p2"), trash(g, "p1")]).toEqual([["x", "z"], ["y"], ["o"]]);
    expect([life(g, "p1").length, hand(g, "p1"), g.player]).toEqual([2, ["p1-life-1"], "p1"]);
  });
  it("lets the opponent say the order", () => {
    const g = go();
    activate(g, "k");
    pay1(g);
    take(g, "z");
    choose(g, "x");
    if (asksOrder(g)) order(g, 0, 1);
    const one = deck(g, "p2").slice(-2);
    const h = go();
    activate(h, "k");
    pay1(h);
    take(h, "x");
    choose(h, "z");
    if (asksOrder(h)) order(h, 1, 0);
    expect(deck(h, "p2").slice(-2)).toEqual([...one].reverse());
  });
  it("moves the only card there is, and gives the Life card even when there is none", () => {
    for (const foeTrash of [["x:FIX-001"], []]) {
      const g = go({ foeTrash });
      activate(g, "k");
      pay1(g);
      choose(g, "x");
      expect([trash(g, "p2"), deck(g, "p2").length, hand(g, "p1")]).toEqual([[], 20 + foeTrash.length, ["p1-life-1"]]);
    }
  });
  it("needs a DON!! and to be active", () => {
    expect([canActivate(go({ don: {} }), "k"), canActivate(go({ mine: ["k:OP11-072!"] }), "k"), canActivate(go({ don: { leader: 1 } }), "k")]).toEqual([false, false, true]);
  });
  it("works once in a turn, even if active again", () => {
    const g = go();
    activate(g, "k");
    pay1(g);
    choose(g, "x", "y");
    anyOrder(g);
    g.state.players.p1.board[0]!.rested = false;
    expect(canActivate(g, "k")).toBe(false);
  });
});

describe("OP11-075 Jaguar.D.Saul", () => {
  const ROBIN = "OP09-062";
  const go = (t: Table = {}) => {
    const g = set({ lead: ROBIN, don: { active: 7 }, hand: ["k:OP11-075"], ...t });
    play(g, "k");
    return hand(g, "p1");
  };
  it("draws two with Nico Robin and seven DON!!, given ones included", () => {
    expect(go()).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(go({ don: { active: 6, leader: 1 } })).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(go({ lead: "EB05-010" })).toEqual(["p1-deck-1", "p1-deck-2"]);
  });
  it("draws nothing with six DON!! or another Leader", () => {
    expect([go({ don: { active: 6 } }), go({ lead: "FIX-LEADER-R" })]).toEqual([[], []]);
    expect(go({ lead: "FIX-LEADER-R", mine: ["r:OP05-010"] })).toEqual([]);
  });
  it("does the same as a [Trigger], with the same conditions", () => {
    const g = sprung("OP11-075", { lead: ROBIN, don: { active: 7 } });
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1"), board(g, "p1")]).toEqual([["p1-deck-1", "p1-deck-2"], ["t"], []]);
    const h = hit("OP11-075", { lead: ROBIN, don: { active: 6 } });
    if (canTrigger(h)) trigger(h);
    expect(hand(h, "p1").filter((x) => x.includes("deck"))).toEqual([]);
  });
});

describe("OP11-076 Hannyabal", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: JAIL, hand: ["k:OP11-076", "a:OP16-047", "b:ST30-013", `x:${base}`, "c:OP16-023"], ...t });
    play(g, "k");
    return g;
  };
  it("plays an Impel Down Character of cost 3 or less from the hand", () => {
    const g = go();
    expect([targets(g), canDecline(g)]).toEqual([["a", "c"], true]);
    take(g, "a");
    expect([board(g, "p1"), active(g, "p1"), hand(g, "p1")]).toEqual([["k", "a"], 5, ["b", "x", "c"]]);
  });
  it("may play nobody", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("plays nobody under another Leader", () => {
    expect(offers(go({ lead: "FIX-LEADER-R" }))).toEqual([]);
  });
  it("can block", () => {
    const g = set({ turn: "p2", mine: ["k:OP11-076"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP11-077 Randolph", () => {
  const go = (event = SPARK, t: Table = {}) => {
    const g = set({ lead: SWEET, mine: ["k:OP11-077", "q:OP11-078", `m:${base}`], hand: [`e:${event}`, `f:${SPARK}`], ...t });
    play(g, "e");
    accept(g);
    pay(g, event === SPARK ? 1 : 2, "active");
    return g;
  };
  it("gives 2 cost to a Big Mom Pirates Character through the opponent's next turn", () => {
    const g = go();
    expect([targets(g), canDecline(g)]).toEqual([["k", "q"], true]);
    take(g, "q");
    expect([cost(g.state, "p1", "q"), cost(g.state, "p1", "k")]).toEqual([7, 1]);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "q")).toBe(7);
    untilTurn(g, 13);
    expect(cost(g.state, "p1", "q")).toBe(5);
  });
  it("answers once in a turn, two DON!! together included", () => {
    const g = go("OP15-078");
    take(g, "k");
    finish(g);
    play(g, "f");
    pay1(g);
    expect([targets(g), cost(g.state, "p1", "k")]).toEqual([[], 3]);
  });
  it("may choose nobody", () => {
    const g = go();
    decline(g);
    expect([cost(g.state, "p1", "k"), cost(g.state, "p1", "q")]).toEqual([1, 5]);
  });
  it("is silent in the opponent's turn", () => {
    const g = pressed({ lead: SWEET, mine: ["k:OP11-077", "q:OP11-078"], hand: ["e:EB04-040"] });
    counterEvent(g, "e");
    pay1(g);
    expect([offers(g), field(g)]).toEqual([[], 9]);
  });
});

describe("OP11-085 Kurozumi Orochi", () => {
  const go = () => {
    const g = set({ hand: ["k:OP11-085"], trash: ["a:OP11-087", "b:OP12-092", "c:EB01-025", `x:${C2}`], foeTrash: ["z:OP11-090"] });
    play(g, "k");
    return g;
  };
  it("takes back a SMILE card of cost 5 or less", () => {
    const g = go();
    expect([targets(g), canDecline(g)]).toEqual([["a", "c"], true]);
    take(g, "a");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["a"], ["b", "c", "x"]]);
  });
  it("may take nothing", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1"), trash(g, "p1").length]).toEqual([[], 4]);
  });
});

describe("OP11-086 Coribou", () => {
  const dead = ["a:OP07-023", "b:OP17-101", "c:OP10-104", "d:OP11-086", `x:${base}`];
  it("when played, trashes a card of ours, by our choice", () => {
    const g = set({ hand: ["k:OP11-086", "x:FIX-001", `y:${C2}`] });
    play(g, "k");
    expect([targets(g), canDecline(g)]).toEqual([["x", "y"], false]);
    take(g, "y");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["x"], ["y"]]);
  });
  it("can be played with an empty hand", () => {
    const g = set({ hand: ["k:OP11-086"] });
    play(g, "k");
    expect([board(g, "p1"), offers(g)]).toEqual([["k"], []]);
  });
  it("goes to the trash to play a Caribou of cost 4 or less from there", () => {
    const g = set({ mine: ["k:OP11-086"], trash: dead });
    activate(g, "k");
    accept(g);
    expect([board(g, "p1"), targets(g), canDecline(g)]).toEqual([[], ["a", "c"], true]);
    take(g, "a");
    expect([board(g, "p1"), active(g, "p1"), trash(g, "p1")]).toEqual([["a"], 10, ["b", "c", "d", "x", "k"]]);
  });
  it("may play nobody, and can do it rested or just played", () => {
    const g = set({ mine: ["k:OP11-086!*"], trash: dead });
    activate(g, "k");
    accept(g);
    decline(g);
    expect([board(g, "p1"), trash(g, "p1").length]).toEqual([[], 6]);
  });
});

describe("OP11-088 Shu", () => {
  const SLASH = "OP12-035"; // <Slash>, 5000
  const go = (attacker: string, t: Table = {}, target = ME) => {
    const g = set({ turn: "p2", mine: ["k:OP11-088"], theirs: [`a:${SLASH}`, `b:${SLASH}`, `c:${C3}`], ...t });
    attack(g, attacker, target);
    return g;
  };
  it("attacked by a <Slash> Character, gains 5000 for the battle", () => {
    const g = go("a", { mine: ["k:OP11-088!"] }, "k");
    accept(g);
    expect(defense(g)).toBe(10000);
    settle(g);
    expect([pw(g, "k"), board(g, "p1")]).toEqual([5000, ["k"]]);
  });
  it("gains it itself when another card is attacked, and blocks with it", () => {
    const g = go("a", { theirs: ["a:OP11-017"] });
    accept(g);
    expect(defense(g)).toBe(5000);
    block(g, "k");
    expect(defense(g)).toBe(10000);
    settle(g);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
  });
  it("gains nothing against another attribute, or a <Slash> Leader", () => {
    const t = { mine: ["k:OP11-088!"], foe: "OP12-020" };
    for (const attacker of ["c", FOE]) {
      const g = go(attacker, t, "k");
      accept(g);
      expect(defense(g)).toBe(5000);
    }
  });
  it("does it once in a turn", () => {
    const g = go("a", { mine: ["k:OP11-088!"] }, "k");
    accept(g);
    settle(g);
    attack(g, "b", "k");
    accept(g);
    expect(defense(g)).toBe(5000);
  });
  it("is silent when we attack", () => {
    const g = set({ mine: ["k:OP11-088", `m:${SLASH}`] });
    attack(g, "m", FOE);
    expect([offers(g), pw(g, "k")]).toEqual([[], 5000]);
  });
});

describe("OP11-090 Briscola", () => {
  it("blocks when active", () => {
    const g = set({ turn: "p2", mine: ["k:OP11-090", "r:OP11-090!", `m:${base}`] });
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "r"), canBlock(g, "m")]).toEqual([true, false, false]);
    block(g, "k");
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
  });
});

describe("OP11-091 Berry Good", () => {
  const go = (...foeTrash: string[]) => {
    const g = set({ hand: ["k:OP11-091"], trash: ["o:OP11-019"], foeTrash });
    play(g, "k");
    return g;
  };
  it("makes the opponent choose three trashed Events for the bottom of its deck", () => {
    const g = go("a:OP11-019", `x:${base}`, "b:OP11-020", "s:OP11-117", "c:OP11-098", "d:OP11-059");
    expect([g.player, targets(g), canDecline(g)]).toEqual(["p2", ["a", "b", "c", "d"], false]);
    choose(g, "d", "a", "c");
    anyOrder(g);
    expect([deck(g, "p2").slice(-3).sort(), trash(g, "p2"), trash(g, "p1"), g.player]).toEqual([["a", "c", "d"], ["x", "b", "s"], ["o"], "p1"]);
  });
  it("takes all the Events when they are three or fewer, in the order the opponent says", () => {
    const ends = [0, 1].map((flip) => {
      const g = go("a:OP11-019", `x:${base}`, "b:OP11-020");
      expect([g.player, offers(g).length > 0]).toEqual(["p2", true]);
      if (asksOrder(g)) order(g, flip, 1 - flip);
      else choose(g, ...(flip ? ["b", "a"] : ["a", "b"]));
      anyOrder(g);
      expect(trash(g, "p2")).toEqual(["x"]);
      return deck(g, "p2").slice(-2);
    });
    expect(ends[1]).toEqual([...ends[0]!].reverse());
  });
  it("does nothing without Events", () => {
    const g = go(`x:${base}`);
    expect([offers(g), trash(g, "p2"), g.player]).toEqual([[], ["x"], "p1"]);
  });
});

describe("OP11-095 Monkey.D.Garp", () => {
  const dead = ["a:OP12-035", "b:OP11-019", "c:EB02-043", "x:FIX-001"];
  const NINE = "OP07-085";
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP11-095"], trash: dead, theirs: [`w:${C7}`, `y:${C8}`, `n:${NINE}`], ...t });
    play(g, "k");
    return g;
  };
  /** Pays with the three Navy cards. */
  const bury = (g: Game) => {
    accept(g);
    pick(g, "a", "b", "c");
    anyOrder(g);
  };
  it("buries three Navy cards, gives the Leader a rested DON!!, then K.O.s cost 7 or less", () => {
    const g = go();
    bury(g);
    howMany(g, 1);
    pick(g, ME);
    expect([g.state.players.p1.leaderAttachedDon.length, rested(g, "p1"), trash(g, "p1"), deck(g, "p1").slice(-3).sort()]).toEqual([1, 7, ["x"], ["a", "b", "c"]]);
    expect([targets(g), canDecline(g)]).toEqual([["w"], true]);
    take(g, "w");
    expect(trash(g, "p2")).toEqual(["w"]);
  });
  it("pays with Navy cards only, in any order", () => {
    const g = go({ trash: [...dead, "d:OP11-098"] });
    accept(g);
    expect(targets(g)).toEqual(["a", "b", "c", "d"]);
    pick(g, "d", "a", "c");
    expect(trash(g, "p1")).toEqual(["b", "x"]);
    expect(deck(g, "p1").slice(-3)).toEqual(["d", "a", "c"]);
    const h = go();
    accept(h);
    pick(h, "c", "b", "a");
    expect(deck(h, "p1").slice(-3)).toEqual(["c", "b", "a"]);
  });
  it("may give no DON!! and still K.O., or K.O. nobody", () => {
    const g = go();
    bury(g);
    decline(g);
    expect([g.state.players.p1.leaderAttachedDon.length, targets(g)]).toEqual([0, ["w"]]);
    decline(g);
    expect(board(g, "p2")).toEqual(["w", "y", "n"]);
  });
  it("K.O.s only if a Character costs 9 or more now, ours included", () => {
    const without = go({ theirs: [`w:${C7}`, `y:${C8}`] });
    bury(without);
    howMany(without, 1);
    pick(without, ME);
    expect([without.state.players.p1.leaderAttachedDon.length, offers(without)]).toEqual([1, []]);
    const ours = go({ theirs: [`w:${C7}`], mine: ["m:P-041"] });
    bury(ours);
    pick(ours, "don-1", ME);
    expect(targets(ours)).toEqual(["w"]);
    const lower = set({ hand: ["k:OP11-095", `r:${RAGE}`], trash: dead, theirs: [`w:${C7}`, `n:${NINE}`] });
    play(lower, "r");
    play(lower, "k");
    bury(lower);
    pick(lower, "don-1", ME);
    expect([offers(lower), lower.state.players.p1.leaderAttachedDon.length]).toEqual([[], 1]);
  });
  it("may be refused, and needs three Navy cards", () => {
    const g = go();
    decline(g);
    expect([trash(g, "p1").length, board(g, "p2").length, offers(g)]).toEqual([4, 3, []]);
    expect(offers(go({ trash: ["a:OP12-035", "b:OP11-019", "x:FIX-001", `z:${C2}`] }))).toEqual([]);
  });
});

describe("OP11-098 Blue Hole", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP11-098"], theirs: [`a:${C2}`, `b:${C3}`], ...t });
    play(g, "e");
    return g;
  };
  it("trashes three cards of the deck to K.O. a Character of cost 2 or less", () => {
    const g = go();
    accept(g);
    expect([trash(g, "p1").sort(), targets(g), canDecline(g), deck(g, "p1").length]).toEqual([["e", "p1-deck-1", "p1-deck-2", "p1-deck-3"], ["a"], true, 17]);
    take(g, "a");
    expect([trash(g, "p2"), active(g, "p1")]).toEqual([["a"], 7]);
  });
  it("may be refused", () => {
    const g = go();
    decline(g);
    expect([trash(g, "p1"), board(g, "p2"), offers(g)]).toEqual([["e"], ["a", "b"], []]);
  });
  it("cannot be paid with two cards in the deck", () => {
    const b = bare().withHand("p1", cards("e:OP11-098")).withBoard("p2", chars(11, [`a:${C2}`]));
    const g = b.withState((s) => void s.players.p1.deck.splice(2)).build();
    if (canPlay(g, "e")) play(g, "e");
    expect([offers(g), board(g, "p2"), deck(g, "p1").length]).toEqual([[], ["a"], 2]);
  });
  it("as a [Trigger], gives 1000 for the turn", () => {
    const g = sprung("OP11-098", { mine: [`m:${base}`] });
    expect(triggerTargets(g)).toEqual(["m", ME]);
    triggerOn(g, ME);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP11-104 Shirley", () => {
  const top = ["d1:OP11-116", "d2:OP11-026", "d3:OP11-113", "d4:OP11-111"];
  const faces = (g: Game) => g.state.players.p1.life.map((c) => !!c.faceUp);
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP11-104"], life: ["a:FIX-001^", "b:FIX-001^"], top, ...t });
    play(g, "k");
    return g;
  };
  /** Turns the Life card and takes this card. */
  const pay = (g: Game) => {
    accept(g);
    pick(g, "a");
  };
  it("turns the top Life card down to take a Fish-Man Island card among three", () => {
    const g = go();
    pay(g);
    expect([faces(g), targets(g), canDecline(g)]).toEqual([[false, true], ["d1", "d3"], true]);
    take(g, "d3");
    expect(hand(g, "p1")).toEqual(["d3"]);
  });
  it("puts the rest at the bottom or on top, in any order", () => {
    /** The order asked for, and how many of the cards go on top. */
    const place = (perm: number[], onTop: number) => {
      const g = go();
      pay(g);
      take(g, "d3");
      const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:"));
      const optionId = `order:${perm.join(",")}|${onTop}`;
      g.submit({ ...asked, optionId, actionId: asked.actionId.replace(/order:.*$/, optionId) } as typeof asked);
      expect([offers(g), deck(g, "p1").length]).toEqual([[], 23]);
      return onTop ? deck(g, "p1").slice(0, 3) : deck(g, "p1").slice(-2);
    };
    expect([place([0, 1], 0), place([1, 0], 0)]).toEqual([["d1", "d2"], ["d2", "d1"]]);
    expect([place([0, 1], 2), place([1, 0], 2)].sort()).toEqual([["d1", "d2", "d4"], ["d2", "d1", "d4"]]);
  });
  it("may take nothing, or refuse to pay", () => {
    const g = go();
    pay(g);
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    const h = go();
    decline(h);
    expect([faces(h), offers(h), deck(h, "p1")[0]]).toEqual([[true, true], [], "d1"]);
  });
  it("cannot be paid when the top card is already face-down, or without Life", () => {
    expect(offers(go({ life: ["a:FIX-001", "b:FIX-001^"] }))).toEqual([]);
    expect(offers(go({ life: 0 }))).toEqual([]);
  });
  it("can block", () => {
    const g = set({ turn: "p2", mine: ["k:OP11-104"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP11-109 Pappag", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP11-109", "x:FIX-001"], mine: ["c:OP06-025"], ...t });
    play(g, "k");
    return g;
  };
  it("with Camie on the field draws two, then trashes two", () => {
    const g = go();
    expect([targets(g), canDecline(g)]).toEqual([["p1-deck-1", "p1-deck-2", "x"], false]);
    pick(g, "x", "p1-deck-2");
    expect([hand(g, "p1"), trash(g, "p1").sort()]).toEqual([["p1-deck-1"], ["p1-deck-2", "x"]]);
  });
  it("does nothing without her, in hand or on the other side included", () => {
    const g = go({ mine: [], hand: ["k:OP11-109", "c:OP06-025"], theirs: ["f:OP06-025"] });
    expect([offers(g), hand(g, "p1"), trash(g, "p1")]).toEqual([[], ["c"], []]);
  });
});

describe("OP11-110 Fukaboshi", () => {
  const stageUp = (g: Game) => !g.state.players.p1.stage!.rested;
  const leaderUp = (g: Game) => !g.state.players.p1.leaderRested;
  const ISLE = "OP11-117";
  /** Applies the replacement and rests this card, when there is a choice. */
  const save = (g: Game, id: string) => {
    take(g, offers(g).find((x) => /replace:k|mechanic:k/.test(x))!);
    pick(g, id);
  };
  it("can rest the Stage instead of being K.O.'d by an effect", () => {
    const g = blast("k", { mine: ["k:OP11-110"], stage: ISLE });
    expect([g.player, offers(g).length > 0]).toEqual(["p1", true]);
    save(g, "stage");
    expect([board(g, "p1"), stageUp(g), leaderUp(g)]).toEqual([["k"], false, true]);
  });
  it("can rest the Shirahoshi Leader instead, in battle too", () => {
    const g = set({ turn: "p2", lead: MERMAID, mine: ["k:OP11-110!"], theirs: [`a:${C8}`] });
    strike(g, "a", "k");
    save(g, ME);
    expect([board(g, "p1"), leaderUp(g)]).toEqual([["k"], false]);
  });
  it("can choose between the two, or be K.O.'d", () => {
    const t: Table = { lead: MERMAID, mine: ["k:OP11-110"], stage: ISLE };
    for (const [id, state] of [["stage", [false, true]], [ME, [true, false]]] as const) {
      const g = blast("k", t);
      save(g, id);
      expect([board(g, "p1"), [stageUp(g), leaderUp(g)]]).toEqual([["k"], state]);
    }
    const g = blast("k", t);
    take(g, "ko:k");
    expect([trash(g, "p1"), stageUp(g), leaderUp(g)]).toEqual([["k"], true, true]);
  });
  it("is K.O.'d when both are rested or missing", () => {
    for (const t of [{ stage: "OP11-117" }, { lead: MERMAID }, { mine: ["k:OP11-110", "s:OP11-030"] }] as Table[]) {
      const b = bare("p2").withLeader("p1", t.lead ?? "FIX-LEADER-R").withRestedLeader("p1").withBoard("p1", chars(12, t.mine ?? ["k:OP11-110"])).withHand("p2", cards(`blow:${BLOW}`));
      if (t.stage) b.withStage("p1", { ...instance("stage", t.stage), rested: true });
      const g = b.build();
      play(g, "blow");
      pick(g, "k");
      expect([trash(g, "p1"), offers(g)]).toEqual([["k"], []]);
    }
  });
  /** Pays with one end of the Life cards. */
  const give = (g: Game, where: "top" | "bottom") => {
    accept(g);
    take(g, where);
    if (offers(g).some((x) => x.startsWith("p1-l"))) take(g, offers(g)[0]!);
  };
  it("when played, takes the top or bottom Life card to K.O. cost 1 or less", () => {
    for (const [where, taken] of [["top", "p1-life-1"], ["bottom", "p1-life-3"]] as const) {
      const g = set({ hand: ["k:OP11-110"], theirs: [`a:${base}`, `b:${C2}`] });
      play(g, "k");
      give(g, where);
      expect([hand(g, "p1"), targets(g), canDecline(g)]).toEqual([[taken], ["a"], true]);
      take(g, "a");
      expect(trash(g, "p2")).toEqual(["a"]);
    }
  });
  it("may be refused, and does nothing without Life", () => {
    const g = set({ hand: ["k:OP11-110"], theirs: [`a:${base}`] });
    play(g, "k");
    decline(g);
    expect([life(g, "p1").length, board(g, "p2")]).toEqual([3, ["a"]]);
    const h = set({ hand: ["k:OP11-110"], theirs: [`a:${base}`], life: 0 });
    play(h, "k");
    accept(h);
    pick(h, "top");
    expect([offers(h), board(h, "p2")]).toEqual([[], ["a"]]);
  });
});

describe("OP11-116 Merman Combat Ultramarine", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP11-116"], mine: [`m:${C6}`], theirs: [`a:${C5}`, `b:${C7}`], ...t });
    play(g, "e");
    return g;
  };
  const face = (g: Game, p: PlayerId, id: string) => !!g.state.players[p].life.find((c) => c.instanceId === id)!.faceUp;
  const place = (g: Game, id: string, where: "top" | "bottom") => {
    take(g, id);
    take(g, offers(g).find((x) => x.includes(where))!);
  };
  it("places a Character of cost 6 or less face-up at either end of its owner's Life", () => {
    const g = go();
    expect([targets(g), canDecline(g), active(g, "p1")]).toEqual([["a", "m"], true, 4]);
    place(g, "a", "top");
    expect([life(g, "p2"), face(g, "p2", "a"), board(g, "p2")]).toEqual([["a", "p2-life-1", "p2-life-2", "p2-life-3"], true, ["b"]]);
    const h = go();
    place(h, "m", "bottom");
    expect([life(h, "p1"), face(h, "p1", "m"), life(h, "p2").length]).toEqual([["p1-life-1", "p1-life-2", "p1-life-3", "m"], true, 3]);
  });
  it("counts the current cost", () => {
    const g = set({ hand: ["e:OP11-116", `r:${RAGE}`], theirs: [`b:${C7}`, `c:${C8}`] });
    play(g, "r");
    play(g, "e");
    expect(targets(g)).toEqual(["b"]);
  });
  it("may place nobody", () => {
    const g = go();
    decline(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["m"], ["a", "b"]]);
  });
  it("as a [Trigger], takes only an opposing Character of cost 4 or less", () => {
    const g = sprung("OP11-116", { mine: [`m:${base}`], theirs: [`a:${C4}`, `b:${C5}`] });
    expect(triggerTargets(g)).toEqual(["a"]);
    if (g.state.phase === "trigger") triggerOn(g, "a");
    else take(g, "a");
    take(g, offers(g).find((x) => x.includes("bottom"))!);
    expect([life(g, "p2").at(-1), face(g, "p2", "a"), board(g, "p1")]).toEqual(["a", true, ["m"]]);
  });
});

describe("OP11-117 Fish-Man Island", () => {
  const go = (t: Table = {}) => set({ lead: MERMAID, stage: "OP11-117", mine: ["n:OP11-026", "f:OP07-027", "w:OP11-113", "i:OP11-032", `m:${C3}`], life: ["a:FIX-001", "b:FIX-001"], ...t });
  const faces = (g: Game) => g.state.players.p1.life.map((c) => !!c.faceUp);
  it("turns the top Life card up to give 1000 to one of three types for the turn", () => {
    const g = go();
    activate(g, "stage");
    spend(g, "a");
    expect([faces(g), targets(g), canDecline(g)]).toEqual([[true, false], ["f", "n", "w"], true]);
    take(g, "f");
    expect([pw(g, "f"), pw(g, "n"), g.state.players.p1.stage!.rested]).toEqual([7000, 8000, false]);
    untilTurn(g, 12);
    expect(pw(g, "f")).toBe(6000);
  });
  it("cannot be paid when the top card is already face-up, or without Life", () => {
    expect([canActivate(go({ life: ["a:FIX-001^", "b:FIX-001"] }), "stage"), canActivate(go({ life: 0 }), "stage")]).toEqual([false, false]);
    expect(canActivate(go({ life: ["a:FIX-001", "b:FIX-001^"] }), "stage")).toBe(true);
  });
  it("works once in a turn", () => {
    const g = go({ life: ["a:FIX-001", "b:FIX-001", "c:FIX-001"] });
    activate(g, "stage");
    spend(g, "a");
    decline(g);
    g.state.players.p1.life[0]!.faceUp = false;
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("gives nothing under another Leader", () => {
    const g = go({ lead: GILLS });
    if (canActivate(g, "stage")) {
      activate(g, "stage");
      spend(g, "a");
    }
    expect([offers(g), pw(g, "f")]).toEqual([[], 6000]);
  });
});

describe("OP12-021 Ipponmatsu", () => {
  /** p2 plays a Character that rests one of ours. */
  const pushed = (t: Table = {}) => {
    const g = set({ turn: "p2", lead: "OP12-020", mine: ["k:OP12-021", `m:${C3}`], don: { rested: 6 }, foeHand: ["f:OP11-035"], ...t });
    play(g, "f");
    if (offers(g).includes("k")) take(g, "k");
    else finish(g);
    return isRested(g, "p1", "k");
  };
  it("cannot be rested by an opposing effect with a <Slash> Leader and six rested DON!!", () => {
    expect([pushed(), pushed({ don: { rested: 7 } }), pushed({ lead: "ST12-001" })]).toEqual([false, false, false]);
  });
  it("can be rested with five rested DON!!, or a Leader of another attribute", () => {
    expect(pushed({ don: { rested: 5, active: 3, leader: 2 } })).toBe(true);
    expect(pushed({ lead: "FIX-LEADER-R" })).toBe(true);
  });
  it("can still block", () => {
    const g = set({ turn: "p2", lead: "OP12-020", mine: ["k:OP12-021"], don: { rested: 6 } });
    attack(g, FOE, ME);
    block(g, "k");
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
  });
});

describe("OP12-022 Inuarashi", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP12-022", `m:${base}!`], theirs: [`a:${C5}!`, `b:${C5}`, `c:${C6}!`, `d:${C2}!`], ...t });
  it("rests to keep a rested Character of cost 5 or less down through the next refresh only", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect([isRested(g, "p1", "k"), targets(g), canDecline(g)]).toEqual([true, ["a", "d"], true]);
    take(g, "a");
    untilTurn(g, 12);
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c"), isRested(g, "p2", "d")]).toEqual([true, false, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    decline(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("cannot be used rested, but can on the turn it is played", () => {
    expect([canActivate(go({ mine: ["k:OP12-022!"] }), "k"), canActivate(go({ mine: ["k:OP12-022*"] }), "k")]).toEqual([false, true]);
  });
});

describe("OP12-024 Gyukimaru", () => {
  it("cannot be K.O.'d by an opposing effect while active", () => {
    expect([stay(blast("k", { mine: ["k:OP12-024"] }), "k"), stay(blast("k", { mine: ["k:OP12-024!"] }), "k")]).toEqual([true, false]);
  });
  it("can be K.O.'d by our own effect, or returned to the hand by an opposing one", () => {
    const g = set({ mine: ["k:OP12-024", `h:${HAKUBA}`], don: { active: 3, on: { h: 1 } } });
    attack(g, "h", FOE);
    spend(g, "k");
    finish(g);
    expect(trash(g, "p1")).toEqual(["k"]);
    const h = set({ turn: "p2", mine: ["k:OP12-024"], foeHand: ["s:OP11-051"] });
    play(h, "s");
    take(h, "k");
    expect(hand(h, "p1")).toEqual(["k"]);
  });
  it("can be K.O.'d in battle while active", () => {
    const g = set({ turn: "p2", foe: NAVY, mine: ["k:OP12-024"], theirs: ["h:OP11-010"] });
    attack(g, "h", ME);
    take(g, FOE);
    settle(g);
    beat(g, FOE, "k");
    expect(trash(g, "p1")).toEqual(["k"]);
  });
  const raid = (don: Dons, t: Table = {}) => {
    const g = set({ mine: ["k:OP12-024", `m:${base}`], theirs: [`a:${C6}`, `b:${C7}`], don, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("attacking with three given DON!! in all, rests a Character of base cost 6 or less", () => {
    const g = raid({ active: 3, leader: 1, on: { m: 2 } });
    expect([targets(g), canDecline(g)]).toEqual([["a"], true]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
    expect(targets(raid({ active: 3, on: { k: 3 } }))).toEqual(["a"]);
  });
  it("rests nobody with two, whatever the opponent has given", () => {
    expect(offers(raid({ active: 5, leader: 1, on: { k: 1 } }, { foeDon: { active: 3, leader: 4 } }))).toEqual([]);
  });
  it("looks at the base cost", () => {
    const g = set({ mine: ["k:OP12-024"], hand: [`r:${RAGE}`], theirs: [`a:${C6}`, `b:${C7}`], don: { active: 3, on: { k: 3 } } });
    play(g, "r");
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["a"]);
  });
});

describe("OP12-033 Helmeppo", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP12-033", `m:${base}`], theirs: [`a:${C5}`, `b:${C6}`], ...t });
    attack(g, FOE, ME);
    return g;
  };
  it("blocking, rests an opposing Character of cost 5 or less", () => {
    const g = go();
    expect(offers(g)).toEqual([]);
    block(g, "k");
    expect([g.player, targets(g), canDecline(g)]).toEqual(["p1", ["a"], true]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), isRested(g, "p1", "k")]).toEqual([true, false, true]);
  });
  it("may rest nobody, and does nothing without a block", () => {
    const g = go();
    block(g, "k");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
    const h = go();
    settle(h);
    expect([isRested(h, "p2", "a"), life(h, "p1").length]).toEqual([false, 2]);
  });
  it("does nothing when it is attacked itself, and cannot block rested", () => {
    const g = set({ turn: "p2", mine: ["k:OP12-033!"], theirs: [`a:${C5}`] });
    attack(g, FOE, "k");
    expect([offers(g), canBlock(g, "k")]).toEqual([[], false]);
  });
});

describe("OP12-042 Alvida", () => {
  const price = (t: Table) => cost(set(t).state, "p1", "k");
  it("costs one more with two Characters of base cost 5 or more", () => {
    expect([price({ mine: ["k:OP12-042", `a:${C5}`, `b:${C7}`] }), price({ mine: ["k:OP12-042", `a:${C5}`, `b:${C5}`, `c:${C6}`] })]).toEqual([5, 5]);
  });
  it("does not with one, or with the opponent's", () => {
    expect(price({ mine: ["k:OP12-042", `a:${C5}`, `b:${C4}`], theirs: [`c:${C5}`, `d:${C6}`] })).toBe(4);
  });
  it("looks at the base cost, not at the current one", () => {
    const g = set({ mine: ["k:OP12-042", `a:${C5}`, `b:${C4}`], hand: ["e:ST14-016"] });
    play(g, "e");
    take(g, "b");
    expect([cost(g.state, "p1", "b"), cost(g.state, "p1", "k")]).toEqual([7, 4]);
    const h = set({ turn: "p2", mine: ["k:OP12-042", `a:${C5}`, `b:${C5}`], foeHand: [`r:${RAGE}`] });
    play(h, "r");
    expect([cost(h.state, "p1", "a"), cost(h.state, "p1", "k")]).toEqual([4, 4]);
  });
  it("when played, places an opposing Character of base cost 1 or less under its owner's deck", () => {
    const g = set({ hand: ["k:OP12-042", `r:${RAGE}`], mine: [`m:${base}`], theirs: [`a:${base}`, `b:${C2}`] });
    play(g, "r");
    play(g, "k");
    expect([cost(g.state, "p2", "b"), targets(g), canDecline(g)]).toEqual([1, ["a"], true]);
    take(g, "a");
    expect([deck(g, "p2").at(-1), board(g, "p2")]).toEqual(["a", ["b"]]);
  });
  it("may place nobody", () => {
    const g = set({ hand: ["k:OP12-042"], theirs: [`a:${base}`] });
    play(g, "k");
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
});

describe("OP12-054 Marshall.D.Teach", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP14-020", hand: ["k:OP12-054"], mine: [`m:${base}`, "t:OP12-054"], theirs: [`a:${base}`, `b:${C2}`], ...t });
    play(g, "k");
    return g;
  };
  it("returns another Character of cost 1 or less, on either side", () => {
    const g = go();
    expect([targets(g), canDecline(g)]).toEqual([["a", "m", "t"], true]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), board(g, "p1")]).toEqual([["a"], ["b"], ["m", "t", "k"]]);
  });
  it("counts the current cost", () => {
    const g = set({ lead: "OP14-020", hand: ["k:OP12-054", `r:${RAGE}`], theirs: [`b:${C2}`, `c:${C3}`] });
    play(g, "r");
    play(g, "k");
    expect(targets(g)).toEqual(["b"]);
  });
  it("may return nobody, and never itself", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["m", "t", "k"]);
    expect(offers(go({ mine: [], theirs: [] }))).toEqual([]);
  });
  it("does nothing under a Leader of another type", () => {
    expect(offers(go({ lead: "FIX-LEADER-R" }))).toEqual([]);
  });
});
