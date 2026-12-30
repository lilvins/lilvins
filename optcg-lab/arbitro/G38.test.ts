// Referee tests, group G38: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, noDefense, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
const sorted = (list: string[]) => [...list].sort();
const base = "FIX-001"; // cost 1, power 2000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
const C8 = "EB02-004"; // cost 8, power 10000
const BEASTS = "OP08-057"; // Animal Kingdom Pirates Leader
const SWEETS = "OP08-058"; // Big Mom Pirates Leader
const TALL = "OP18-087"; // cost 3, +12 cost while on the field
const BLOW = "OP18-115"; // Event cost 4: K.O. a Character of cost 5 or less
const PARRY = "EB01-010"; // Counter Event: K.O. a Character with 6000 base power or less
/** Chooses, among these cards, the ones on offer. */
const pick = (g: Game, ...list: string[]) => {
  for (const id of list) if (offers(g).includes(id)) take(g, id);
};
/** None of "up to N DON!!". */
const noDon = (g: Game) => (offers(g).includes("don-0") ? take(g, "don-0") : decline(g));
/** Puts one revealed card back at the top or at the bottom of the deck. */
const back = (g: Game, where: "top" | "bottom") =>
  g.play((a) => a.type === "resolve-effect" && a.summary.includes(`at the ${where} of`));
/** p2's turn: it plays an Event of cost 4 that K.O.s this Character. */
const blast = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`blow:${BLOW}`] });
  play(g, "blow");
  if (offers(g).includes(id)) take(g, id);
  return g;
};
/** p1's own turn: p2 answers an attack by K.O.ing this Character. */
const parry = (id: string, t: Table = {}, event = PARRY) => {
  const g = set({ ...t, foeHand: [`parry:${event}`] });
  attack(g, ME, FOE);
  toCounter(g);
  counterEvent(g, "parry");
  if (offers(g).includes(id)) take(g, id);
  return g;
};
const stay = (g: Game, id: string, p: PlayerId = "p1") => board(g, p).includes(id);

/** The order question for the bottom of the deck: answered as offered, and checked to be asked. */
const asksOrder = (g: Game) => offers(g).some((x) => x.startsWith("order:"));
/** Pays with the first or the last card of p1's Life: named by its place or by its card. */
const lifeEnd = (g: Game, where: "top" | "bottom") => {
  accept(g);
  const pile = life(g, "p1");
  const id = where === "top" ? pile[0]! : pile.at(-1)!;
  if (offers(g).includes(id)) return take(g, id);
  const word = offers(g).find((x) => x.includes(where));
  if (word) take(g, word);
  else if (life(g, "p1").length === pile.length) throw new Error(`no ${where}: ${JSON.stringify(offers(g))}`);
};

describe("OP08-116 Burn Bazooka", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP08-116", "s:OP08-099", "x:FIX-001"], life: ["a:ST21-005", "b:FIX-001", "c:EB02-029"], mine: [`m:${base}!`], ...t });
    attack(g, FOE, ME);
    toCounter(g);
    return g;
  };
  it("gives 4000 for the battle, then trades a Life card for a face-up warrior", () => {
    const g = go();
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    lifeEnd(g, "bottom");
    expect(targets(g)).toEqual(["s"]);
    take(g, "s");
    expect([life(g, "p1"), g.state.players.p1.life[0]!.faceUp, hand(g, "p1"), active(g, "p1")]).toEqual([["s", "a", "b"], true, ["x", "c"], 8]);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("can take the top card, and place back that very card or none", () => {
    const g = go({ hand: ["e:OP08-116"], life: ["a:OP08-115", "b:FIX-001"] });
    counterEvent(g, "e");
    take(g, "m");
    lifeEnd(g, "top");
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect([life(g, "p1"), hand(g, "p1")]).toEqual([["b"], ["a"]]);
  });
  it("adds no warrior when the Life card is refused or there is none", () => {
    const g = go();
    counterEvent(g, "e");
    take(g, ME);
    decline(g);
    expect([offers(g), life(g, "p1"), hand(g, "p1")]).toEqual([[], ["a", "b", "c"], ["s", "x"]]);
    const h = go({ life: 0 });
    counterEvent(h, "e");
    take(h, ME);
    finish(h);
    expect([defense(h), life(h, "p1"), hand(h, "p1")]).toEqual([9000, [], ["s", "x"]]);
  });
  it("may boost nobody and still trade the Life card", () => {
    const g = go();
    counterEvent(g, "e");
    decline(g);
    expect(defense(g)).toBe(5000);
    lifeEnd(g, "top");
    expect(hand(g, "p1")).toEqual(["s", "x", "a"]);
  });
  it("costs two DON!! and has no [Trigger]", () => {
    expect(canCounter(go({ don: { active: 1 } }), "e")).toBe(false);
    expect(canTrigger(hit("OP08-116"))).toBe(false);
  });
});

describe("OP09-003 Shachi & Penguin", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP09-003", `m:${C3}`], theirs: [`a:${C3}`, `b:${C8}`], ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("takes 2000 from one opposing Character until the turn ends", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), offers(g)]).toEqual([3000, 10000, []]);
    settle(g);
    expect(pw(g, "a", "p2")).toBe(3000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("may weaken nobody, and never a Leader", () => {
    const g = go();
    decline(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([5000, 10000]);
    expect(offers(go({ theirs: [] }))).toEqual([]);
  });
  it("is silent when another card attacks", () => {
    const g = set({ mine: ["k:OP09-003"], theirs: [`a:${C3}`] });
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP09-005 Silvers Rayleigh", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP09-005", "x:ST21-005"], theirs: [`a:${C3}`, `b:${C8}`], top: ["d1:ST22-004", "d2:EB02-029", "d3:FIX-001"], ...t });
    play(g, "k");
    return g;
  };
  it("draws two and trashes one, a drawn card included, against two strong Characters", () => {
    const g = go();
    expect([hand(g, "p1"), targets(g), canDecline(g)]).toEqual([["x", "d1", "d2"], ["d1", "d2", "x"], false]);
    take(g, "d1");
    expect([hand(g, "p1"), trash(g, "p1"), offers(g)]).toEqual([["x", "d2"], ["d1"], []]);
  });
  it("draws nothing against one, whatever we have ourselves", () => {
    const g = go({ theirs: [`a:${C3}`, `b:${C2}`], mine: [`m:${C8}`] });
    expect([hand(g, "p1"), trash(g, "p1"), offers(g)]).toEqual([["x"], [], []]);
  });
  it("looks at the base power, not at the current one", () => {
    const g = set({ hand: ["k:OP09-005", "x:ST21-005"], mine: ["w:OP09-003"], theirs: [`a:${C3}`, `b:${C3}`], top: ["d1:ST22-004", "d2:EB02-029"] });
    attack(g, "w", FOE);
    take(g, "a");
    settle(g);
    expect(pw(g, "a", "p2")).toBe(3000);
    play(g, "k");
    expect(hand(g, "p1")).toEqual(["x", "d1", "d2"]);
    const h = go({ foe: "OP10-001", theirs: ["a:OP10-007", "b:OP10-007"] });
    expect([pw(h, "a", "p2"), hand(h, "p1")]).toEqual([5000, ["x"]]);
  });
  it("can block", () => {
    const g = set({ turn: "p2", mine: ["k:OP09-005"] });
    attack(g, FOE, ME);
    block(g, "k");
    settle(g);
    expect([isRested(g, "p1", "k"), life(g, "p1").length, stay(g, "k")]).toEqual([true, 3, true]);
    const h = set({ turn: "p2", mine: ["k:OP09-005!"] });
    attack(h, FOE, ME);
    expect(canBlock(h, "k")).toBe(false);
  });
});

describe("OP09-007 Heat", () => {
  const KID = "ST10-003"; // 4000 in our turn with four Life cards
  const go = (t: Table = {}) => {
    const g = set({ lead: KID, life: 4, hand: ["k:OP09-007"], mine: [`m:${base}`], ...t });
    play(g, "k");
    return g;
  };
  it("gives a Leader of 4000 power 1000 more for the turn", () => {
    const g = go();
    expect(targets(g)).toEqual([ME]);
    take(g, ME);
    expect([pw(g, ME), pw(g, "m"), pw(g, "k")]).toEqual([5000, 2000, 4000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(4000);
  });
  it("may be refused", () => {
    const g = go();
    decline(g);
    expect(pw(g, ME)).toBe(4000);
  });
  it("gives nothing to a Leader of 5000, given DON!! included", () => {
    const g = go({ life: 3 });
    expect([offers(g), pw(g, ME)]).toEqual([[], 5000]);
    const h = go({ don: { active: 3, leader: 1 } });
    expect([offers(h), pw(h, ME)]).toEqual([[], 5000]);
  });
  it("can block", () => {
    const g = set({ turn: "p2", mine: ["k:OP09-007", `n:${base}`] });
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "n")]).toEqual([true, false]);
  });
});

describe("OP09-017 Wire", () => {
  const go = (lead: string, onLeader: number, on: number, t: Table = {}) =>
    canAttack(set({ lead, life: 3, mine: ["k:OP09-017*"], don: { leader: onLeader, on: { k: on } }, ...t }), "k", FOE);
  it("attacks at once with a DON!! and a Kid Pirates Leader of 7000", () => {
    expect([go("ST10-003", 2, 1), go("ST10-003", 4, 2)]).toEqual([true, true]);
  });
  it("needs its DON!!", () => {
    expect(go("ST10-003", 2, 0)).toBe(false);
  });
  it("needs 7000 power, counted now", () => {
    expect([go("ST10-003", 1, 1), go("ST10-003", 3, 1, { life: 4 })]).toEqual([false, true]);
    const g = set({ lead: "ST10-003", life: 3, hand: ["e:OP06-057"], mine: ["k:OP09-017*"], don: { active: 2, leader: 1, on: { k: 1 } } });
    play(g, "e");
    pick(g, ME);
    finish(g);
    expect([pw(g, ME), canAttack(g, "k", FOE)]).toEqual([7000, true]);
  });
  it("counts the power that the Leader takes from itself with four Life cards", () => {
    const g = set({ lead: "ST10-003", life: 4, mine: ["k:OP09-017*"], don: { leader: 2, on: { k: 1 } } });
    expect([pw(g, ME), canAttack(g, "k", FOE)]).toEqual([6000, false]);
  });
  it("needs the type", () => {
    expect(go("FIX-LEADER-R", 3, 1)).toBe(false);
  });
  it("gives [Rush] to itself only", () => {
    const g = set({ lead: "ST10-003", life: 3, mine: ["k:OP09-017*", `m:${C2}*`], don: { leader: 2, on: { k: 1, m: 1 } } });
    expect([canAttack(g, "k"), canAttack(g, "m")]).toEqual([true, false]);
  });
});

describe("OP09-021 Red Force", () => {
  const go = (t: Table = {}) => set({ lead: "OP09-001", stage: "OP09-021", theirs: [`a:${C3}`, `b:${C8}`], mine: [`m:${C3}`], ...t });
  it("rests to take 1000 from one opposing Character for the turn", () => {
    const g = go();
    activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), g.state.players.p1.stage?.rested, canActivate(g, "stage")]).toEqual([4000, 10000, true, false]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("may weaken nobody", () => {
    const g = go();
    activate(g, "stage");
    accept(g);
    decline(g);
    expect([pw(g, "a", "p2"), g.state.players.p1.stage?.rested]).toEqual([5000, true]);
  });
  it("does nothing under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    if (canActivate(g, "stage")) {
      activate(g, "stage");
      accept(g);
    }
    expect([offers(g), pw(g, "a", "p2")]).toEqual([[], 5000]);
  });
  it("is for our own main phase", () => {
    expect(canActivate(go({ turn: "p2" }), "stage")).toBe(false);
  });
});

describe("OP09-028 Sanji", () => {
  const T: Table = { mine: ["k:OP09-028"], life: ["a:ST21-005", "b:FIX-001", "c:EB02-029"], trash: ["o:OP09-038", "s:ST21-005", "t:ST14-010", "x:FIX-001", "e:OP09-040"] };
  it("K.O.'d, trades a Life card for a rested Character of either type from the trash", () => {
    const g = blast("k", T);
    lifeEnd(g, "bottom");
    expect([hand(g, "p1"), targets(g)]).toEqual([["c"], ["o", "s"]]);
    take(g, "o");
    expect([board(g, "p1"), isRested(g, "p1", "o"), life(g, "p1"), offers(g)]).toEqual([["o"], true, ["a", "b"], []]);
  });
  it("works K.O.'d in battle, with the top card", () => {
    const g = set({ ...T, turn: "p2", mine: ["k:OP09-028!"], theirs: [`q:${C8}`] });
    strike(g, "q", "k");
    lifeEnd(g, "top");
    take(g, "s");
    expect([hand(g, "p1"), board(g, "p1"), isRested(g, "p1", "s")]).toEqual([["a"], ["s"], true]);
  });
  it("may be refused, or play nobody after the Life card is taken", () => {
    const g = blast("k", T);
    decline(g);
    expect([life(g, "p1").length, board(g, "p1"), offers(g)]).toEqual([3, [], []]);
    const h = blast("k", T);
    lifeEnd(h, "top");
    decline(h);
    expect([hand(h, "p1"), board(h, "p1")]).toEqual([["a"], []]);
  });
  it("cannot be paid without Life cards", () => {
    const g = blast("k", { ...T, life: 0 });
    expect([offers(g), board(g, "p1")]).toEqual([[], []]);
  });
  it("is silent when it only leaves the field", () => {
    const g = set({ ...T, turn: "p2", foeHand: ["e2:OP09-058"] });
    play(g, "e2");
    pick(g, "k");
    expect([hand(g, "p1"), offers(g), life(g, "p1").length]).toEqual([["k"], [], 3]);
  });
});

describe("OP09-029 Tony Tony.Chopper", () => {
  const T: Table = { mine: ["k:OP09-029!", "o:OP09-038!", "p:OP09-028!", "s:ST21-005!", `x:${base}!`] };
  it("sets one ODYSSEY Character of cost 4 or less active at the end of our turn", () => {
    const g = set(T);
    g.pass();
    expect(targets(g)).toEqual(["k", "o"]);
    take(g, "o");
    expect([isRested(g, "p1", "o"), isRested(g, "p1", "k"), isRested(g, "p1", "p"), g.state.turnPlayerId]).toEqual([false, true, true, "p2"]);
  });
  it("can choose itself, or nobody", () => {
    const g = set(T);
    g.pass();
    take(g, "k");
    expect(isRested(g, "p1", "k")).toBe(false);
    const h = set(T);
    h.pass();
    decline(h);
    expect([isRested(h, "p1", "k"), isRested(h, "p1", "o")]).toEqual([true, true]);
  });
  it("is silent at the end of the opponent's turn", () => {
    const g = set({ ...T, turn: "p2" });
    g.pass();
    expect([offers(g), g.state.turn]).toEqual([[], 13]);
  });
});

describe("OP09-034 Perona", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP09-034", "x:FIX-001"], top: ["a:OP07-044", "b:OP06-094", "c:OP06-095", "d:ST21-005", "e:EB02-029", "f:OP06-094"], ...t });
    play(g, "k");
    return g;
  };
  it("takes Mihawk or a Thriller Bark card, puts the rest under the deck, then trashes one", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    expect(asksOrder(g)).toBe(true);
    order(g, 3, 2, 1, 0);
    expect([deck(g, "p1").slice(-4), deck(g, "p1")[0]]).toEqual([["e", "d", "c", "b"], "f"]);
    expect([targets(g), canDecline(g)]).toEqual([["a", "x"], false]);
    take(g, "x");
    expect([hand(g, "p1"), trash(g, "p1"), offers(g)]).toEqual([["a"], ["x"], []]);
  });
  it("can take an Event of the type", () => {
    const g = go();
    take(g, "c");
    anyOrder(g);
    take(g, "c");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["x"], ["c"]]);
  });
  it("may take none, and still trashes one", () => {
    const g = go();
    decline(g);
    anyOrder(g);
    choose(g, "x");
    expect([hand(g, "p1"), trash(g, "p1"), deck(g, "p1")[0]]).toEqual([[], ["x"], "f"]);
  });
});

describe("OP09-040 Thunder Lance Flip Caliber Phoenix Shot", () => {
  const go = (mine: string[], t: Table = {}) => {
    const g = set({ hand: ["e:OP09-040"], mine, theirs: [`a:${C4}`, `b:${C5}`, `c:${base}!`], ...t });
    play(g, "e");
    return g;
  };
  it("K.O.s a Character of cost 4 or less with two rested Characters", () => {
    const g = go([`m:${base}!`, `n:${C2}!`]);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([trash(g, "p2"), board(g, "p2"), active(g, "p1")]).toEqual([["a"], ["b", "c"], 7]);
  });
  it("may K.O. nobody", () => {
    const g = go([`m:${base}!`, `n:${C2}!`, `o:${C3}!`]);
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b", "c"]);
  });
  it("does nothing with one rested Character, opposing and active ones aside", () => {
    const g = go([`m:${base}!`, `n:${C2}`], { theirs: [`a:${C4}!`, `c:${base}!`] });
    expect([offers(g), board(g, "p2"), trash(g, "p1")]).toEqual([[], ["a", "c"], ["e"]]);
  });
  it("rests one Character of cost 4 or less as a [Trigger]", () => {
    const g = hit("OP09-040", { theirs: [`a:${C4}`, `b:${C5}`] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), trash(g, "p1")]).toEqual([true, false, ["t"]]);
    const h = hit("OP09-040", { theirs: [`a:${C4}`] });
    trigger(h);
    decline(h);
    expect(isRested(h, "p2", "a")).toBe(false);
  });
});

describe("OP09-043 Alvida", () => {
  const T: Table = { lead: "OP09-042", mine: ["k:OP09-043"], hand: [`a:${C5}`, "b:FIX-001", `c:${C6}`, "d:ST25-001", "e:OP09-057", "f:OP09-053"] };
  it("K.O.'d, brings a Character of cost 5 or less from the hand, but no Alvida", () => {
    const g = blast("k", T);
    expect(targets(g)).toEqual(["a", "b", "f"]);
    take(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a"), trash(g, "p1"), offers(g)]).toEqual([["a"], false, ["k"], []]);
  });
  it("works K.O.'d in battle, and may bring nobody", () => {
    const g = set({ ...T, turn: "p2", mine: ["k:OP09-043!"], theirs: [`q:${C8}`] });
    strike(g, "q", "k");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length, offers(g)]).toEqual([[], 6, []]);
  });
  it("does nothing under another Leader", () => {
    const g = blast("k", { ...T, lead: "FIX-LEADER-R" });
    expect([offers(g), board(g, "p1")]).toEqual([[], []]);
  });
  it("is silent when it is only returned to the hand", () => {
    const g = set({ ...T, turn: "p2", foeHand: ["e2:OP09-058"] });
    play(g, "e2");
    pick(g, "k");
    expect([offers(g), hand(g, "p1").includes("k")]).toEqual([[], true]);
  });
});

describe("OP09-044 Izo", () => {
  const go = (top: string[], attacker = "k") => {
    const g = set({ mine: ["k:OP09-044"], hand: ["x:FIX-001"], top });
    attack(g, attacker, FOE);
    return g;
  };
  it("takes a Wano or Whitebeard Pirates card, orders the rest, and trashes one", () => {
    const g = go(["a:OP06-108", "b:OP08-053", "c:ST22-004", "d:ST28-002", "e:EB02-029", "f:OP06-108"]);
    expect(targets(g)).toEqual(["a", "b", "c", "d"]);
    take(g, "b");
    order(g, 1, 0, 3, 2);
    expect([deck(g, "p1").slice(-4), deck(g, "p1")[0]]).toEqual([["c", "a", "e", "d"], "f"]);
    expect([targets(g), canDecline(g)]).toEqual([["b", "x"], false]);
    take(g, "x");
    expect([hand(g, "p1"), trash(g, "p1"), g.state.activeAttack !== null]).toEqual([["b"], ["x"], true]);
  });
  it("may take none and still trashes one", () => {
    const g = go(["a:OP06-108", "b:EB02-029", "c:ST21-005", "d:OP07-027", "e:FIX-001"]);
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    anyOrder(g);
    choose(g, "x");
    expect([hand(g, "p1"), trash(g, "p1"), deck(g, "p1").slice(-5).sort()]).toEqual([[], ["x"], ["a", "b", "c", "d", "e"]]);
  });
  it("is silent when another card attacks", () => {
    expect(offers(go(["a:OP06-108"], ME))).toEqual([]);
  });
});

describe("OP09-047 Kouzuki Oden", () => {
  it("deals two damage to a Leader", () => {
    const g = set({ mine: ["k:OP09-047"], foeLife: 3 });
    beat(g, "k", FOE);
    expect([life(g, "p2").length, hand(g, "p2").length]).toEqual([1, 2]);
  });
  it("K.O.'d in battle, draws two and trashes one", () => {
    const g = set({ turn: "p2", mine: ["k:OP09-047!"], theirs: [`q:${C8}`], hand: ["x:ST21-005"], top: ["a:ST22-004", "b:EB02-029"] });
    strike(g, "q", "k");
    expect([hand(g, "p1"), targets(g), canDecline(g)]).toEqual([["x", "a", "b"], ["a", "b", "x"], false]);
    take(g, "a");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["x", "b"], ["k", "a"]]);
  });
  it("draws when an effect K.O.s it too", () => {
    const g = set({ turn: "p2", mine: ["k:OP09-047"], theirs: ["q:OP08-119"], hand: ["x:ST21-005"], top: ["a:ST22-004", "b:EB02-029"] });
    attack(g, "q", ME);
    accept(g);
    pay(g, 10, "active");
    for (let i = 0; i < 6 && offers(g).length > 0 && !offers(g).includes("x"); i += 1) decline(g);
    take(g, "x");
    expect([hand(g, "p1"), stay(g, "k")]).toEqual([["a", "b"], false]);
  });
  it("draws nothing when it is trashed to make room", () => {
    const g = set({ mine: ["k:OP09-047", ...same(4)], hand: [`n:${C2}`] });
    play(g, "n");
    pick(g, "k");
    if (stay(g, "k")) g.play((a) => JSON.stringify(a).includes('"k"'));
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["k"], []]);
  });
});

describe("OP09-050 Nami", () => {
  const go = (top: string[], attacker = "k") => {
    const g = set({ mine: ["k:OP09-050"], hand: ["x:FIX-001"], top });
    attack(g, attacker, FOE);
    return g;
  };
  const TOP = ["a:OP12-057", "b:OP08-116", "c:EB02-029", "d:OP08-056", "e:OP09-059", "f:OP12-057"];
  it("takes a blue Event and orders the rest under the deck, trashing nothing", () => {
    const g = go(TOP);
    expect(targets(g)).toEqual(["a", "e"]);
    take(g, "e");
    order(g, 3, 1, 0, 2);
    expect([hand(g, "p1"), deck(g, "p1").slice(-4), deck(g, "p1")[0], trash(g, "p1"), offers(g)]).toEqual([["x", "e"], ["d", "b", "a", "c"], "f", [], []]);
  });
  it("may take none", () => {
    const g = go(TOP);
    decline(g);
    anyOrder(g);
    expect([hand(g, "p1"), deck(g, "p1").slice(-5).sort(), offers(g)]).toEqual([["x"], ["a", "b", "c", "d", "e"], []]);
  });
  it("is silent when another card attacks", () => {
    expect(offers(go(TOP, ME))).toEqual([]);
  });
});

describe("OP09-052 Marco", () => {
  const T: Table = { mine: ["k:OP09-052"], hand: ["x:ST21-005", "y:EB02-029"] };
  const back1 = (g: Game) => g.state.players.p1.board.map((c) => [c.cardNumber, c.rested]);
  it("K.O.'d by an opposing effect, comes back rested for a card of the hand", () => {
    const g = blast("k", T);
    accept(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([back1(g), trash(g, "p1").filter((i) => i !== "x"), hand(g, "p1"), offers(g)]).toEqual([[["OP09-052", true]], [], ["y"], []]);
  });
  it("may be refused, keeping the hand", () => {
    const g = blast("k", T);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1")]).toEqual([[], ["k"], ["x", "y"]]);
  });
  it("cannot be paid with an empty hand", () => {
    const g = blast("k", { ...T, hand: [] });
    expect([offers(g), trash(g, "p1")]).toEqual([[], ["k"]]);
  });
  it("stays in the trash when it is K.O.'d in battle", () => {
    const g = set({ ...T, turn: "p2", mine: ["k:OP09-052!"], theirs: [`q:${C8}`] });
    strike(g, "q", "k");
    expect([offers(g), trash(g, "p1")]).toEqual([[], ["k"]]);
  });
  it("stays in the trash when it is K.O.'d in our own turn", () => {
    const g = parry("k", T);
    expect([offers(g), trash(g, "p1"), hand(g, "p1")]).toEqual([[], ["k"], ["x", "y"]]);
  });
  it("does nothing when it is returned to the hand", () => {
    const g = set({ ...T, turn: "p2", foeHand: ["e:OP09-058"] });
    play(g, "e");
    pick(g, "k");
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["x", "y", "k"]]);
  });
});

describe("OP09-053 Mohji", () => {
  const TOP = ["a:OP09-054", "b:OP09-053", "c:EB02-029", "d:ST21-005", "e:OP07-027", "f:OP09-054"];
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP09-053"], top: TOP, ...t });
    play(g, "k");
    return g;
  };
  it("finds a Richie, orders the rest, and plays it", () => {
    const g = go();
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    order(g, 3, 2, 1, 0);
    expect([deck(g, "p1").slice(-4), hand(g, "p1"), targets(g)]).toEqual([["e", "d", "c", "b"], ["a"], ["a"]]);
    take(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a"), active(g, "p1"), offers(g)]).toEqual([["k", "a"], false, 5, []]);
  });
  it("may keep the Richie in the hand", () => {
    const g = go();
    take(g, "a");
    anyOrder(g);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["a"]]);
  });
  it("plays a Richie already in the hand, one only, when none is taken", () => {
    const g = go({ hand: ["k:OP09-053", "r:OP09-054", "s:OP09-054", "x:FIX-001"] });
    decline(g);
    anyOrder(g);
    expect(targets(g)).toEqual(["r", "s"]);
    take(g, "r");
    expect([board(g, "p1"), hand(g, "p1"), offers(g)]).toEqual([["k", "r"], ["s", "x"], []]);
  });
  it("ends quietly without any Richie", () => {
    const g = go({ top: ["b:OP09-053", "c:EB02-029", "d:ST21-005", "e:OP07-027", "f:FIX-001"], hand: ["k:OP09-053", "x:FIX-001"] });
    finish(g);
    expect([board(g, "p1"), hand(g, "p1"), deck(g, "p1").slice(-5).sort()]).toEqual([["k"], ["x"], ["b", "c", "d", "e", "f"]]);
  });
});

describe("OP09-054 Richie", () => {
  it("can block, unless it is rested", () => {
    const g = set({ turn: "p2", mine: ["k:OP09-054", "r:OP09-054!"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "r")]).toEqual([true, false]);
    block(g, "k");
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
  });
});

describe("OP09-058 Special Muggy Ball", () => {
  it("returns an opposing Character of cost 6 or less", () => {
    const g = set({ hand: ["e:OP09-058"], mine: [`m:${base}`], theirs: [`a:${C6}`, `b:${C7}`] });
    play(g, "e");
    pick(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), board(g, "p1"), active(g, "p1"), offers(g)]).toEqual([["a"], ["b"], ["m"], 8, []]);
  });
  it("lets the opponent say which one", () => {
    const g = set({ hand: ["e:OP09-058"], theirs: [`a:${C6}`, `b:${C7}`, `c:${C2}`] });
    play(g, "e");
    expect([g.player, targets(g)]).toEqual(["p2", ["a", "c"]]);
    take(g, "c");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["c"], ["a", "b"]]);
  });
  it("finds nobody at cost 7", () => {
    const g = set({ hand: ["e:OP09-058"], theirs: [`b:${C7}`] });
    play(g, "e");
    expect([offers(g), board(g, "p2"), trash(g, "p1")]).toEqual([[], ["b"], ["e"]]);
  });
  it("cannot move a Character that opposing effects cannot remove, though it can be chosen", () => {
    const g = set({ hand: ["e:OP09-058"], theirs: ["a:OP10-082", `b:${C7}`] });
    play(g, "e");
    pick(g, "a");
    expect([offers(g), board(g, "p2"), hand(g, "p2")]).toEqual([[], ["a", "b"], []]);
  });
  it("returns a Character of cost 3 or less, of either side, as a [Trigger]", () => {
    const t: Table = { mine: [`m:${C3}`, `n:${C4}`], theirs: [`a:${C3}`, `b:${C4}`] };
    const g = hit("OP09-058", t);
    expect(triggerTargets(g)).toEqual(["a", "m"]);
    triggerOn(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), board(g, "p1")]).toEqual([["a"], ["b"], ["m", "n"]]);
    const h = hit("OP09-058", t);
    trigger(h);
    decline(h);
    expect([board(h, "p1"), board(h, "p2"), trash(h, "p1")]).toEqual([["m", "n"], ["a", "b"], ["t"]]);
  });
});

describe("OP09-059 Murder at the Steam Bath", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP09-059", "x:ST21-005", "y:EB02-029", "z:OP07-027"], top: ["a:ST22-004", "b:ST21-005", "c:EB02-029"], mine: [`m:${base}`], ...t });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 3000 for the battle, then trashes two and as many from the deck", () => {
    const g = go();
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect([defense(g), targets(g), canDecline(g)]).toEqual([8000, ["x", "y", "z"], true]);
    take(g, "x");
    take(g, "z");
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(trash(g, "p1")), offers(g)]).toEqual([["y"], "c", ["a", "b", "e", "x", "z"], []]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("trashes one and one", () => {
    const g = go();
    take(g, ME);
    take(g, "y");
    decline(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(trash(g, "p1"))]).toEqual([["x", "z"], "b", ["a", "e", "y"]]);
  });
  it("trashes nothing of the deck when nothing of the hand goes", () => {
    const g = go();
    take(g, ME);
    decline(g);
    expect([hand(g, "p1").length, deck(g, "p1")[0], trash(g, "p1")]).toEqual([3, "a", ["e"]]);
    const h = go({ hand: ["e:OP09-059"] });
    take(h, ME);
    expect([offers(h), deck(h, "p1")[0]]).toEqual([[], "a"]);
  });
  it("may boost nobody and still trash", () => {
    const g = go();
    decline(g);
    take(g, "x");
    decline(g);
    expect([defense(g), deck(g, "p1")[0]]).toEqual([5000, "b"]);
  });
  it("draws one card as a [Trigger]", () => {
    const g = hit("OP09-059");
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["p1-deck-1"], ["t"]]);
  });
});

const KIDS = "OP10-099"; // Kid Pirates Leader, 5000
describe("OP09-064 Killer", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: KIDS, hand: ["k:OP09-064"], don: { active: 7 }, ...t });
    beat(g, ME, FOE);
    play(g, "k");
    return g;
  };
  it("returns one DON!! to set a Kid Pirates Leader active, ready to attack again", () => {
    const g = go();
    expect(g.state.players.p1.leaderRested).toBe(true);
    accept(g);
    pay(g, 1);
    expect(targets(g)).toEqual([ME]);
    take(g, ME);
    expect([field(g), g.state.players.p1.leaderRested, canAttack(g, ME, FOE)]).toEqual([6, false, true]);
  });
  it("may be refused at no cost", () => {
    const g = go();
    decline(g);
    expect([field(g), canAttack(g, ME), offers(g)]).toEqual([7, false, []]);
  });
  it("sets no other Leader active", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    if (offers(g).length > 0) {
      accept(g);
      pay(g, 1);
    }
    expect([offers(g), canAttack(g, ME)]).toEqual([[], false]);
  });
});

describe("OP09-066 Jean Bart", () => {
  const go = (mine: Dons, theirs: Dons, t: Table = {}) => {
    const g = set({ hand: ["k:OP09-066"], theirs: [`a:${C3}`, `b:${C4}`], don: mine, foeDon: theirs, ...t });
    play(g, "k");
    return g;
  };
  it("K.O.s a Character of cost 3 or less when the opponent has one DON!! more", () => {
    const g = go({ active: 4, rested: 1 }, { active: 6 });
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([trash(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b"]]);
  });
  it("may K.O. nobody", () => {
    const g = go({ active: 4 }, { active: 5 });
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("does nothing with as many DON!! or more", () => {
    expect(offers(go({ active: 5 }, { active: 5 }))).toEqual([]);
    expect(offers(go({ active: 6 }, { active: 5 }))).toEqual([]);
  });
  it("counts rested and given DON!!, on both sides", () => {
    expect(offers(go({ active: 4, leader: 2 }, { active: 5 }))).toEqual([]);
    expect(targets(go({ active: 5 }, { rested: 2, leader: 2, on: { b: 2 } }))).toEqual(["a"]);
  });
});

describe("OP09-068 Tony Tony.Chopper", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP09-068!", `m:${base}!`], don: { active: 3 }, ...t });
    g.pass();
    return g;
  };
  const use = (g: Game, n: number) => {
    accept(g);
    pick(g, `return:${n}`);
    pay(g, n);
  };
  const threat = (g: Game) => {
    attack(g, FOE, ME);
    return canBlock(g, "k");
  };
  it("returns a DON!! to become active and block in the opponent's turn", () => {
    const g = go();
    use(g, 1);
    expect([field(g), isRested(g, "p1", "k"), isRested(g, "p1", "m"), g.state.turnPlayerId]).toEqual([2, false, true, "p2"]);
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "m")]).toEqual([true, false]);
    block(g, "k");
    settle(g);
    expect([life(g, "p1").length, stay(g, "k")]).toEqual([3, true]);
  });
  it("may return more than one", () => {
    const g = go();
    use(g, 3);
    expect([field(g), isRested(g, "p1", "k"), threat(g)]).toEqual([0, false, true]);
  });
  it("may be refused, and needs a DON!!", () => {
    const g = go();
    decline(g);
    expect([field(g), isRested(g, "p1", "k"), threat(g)]).toEqual([3, true, false]);
    const h = go({ don: { active: 0 } });
    expect([h.state.turnPlayerId, isRested(h, "p1", "k"), threat(h)]).toEqual(["p2", true, false]);
  });
  it("can be used while it is active already", () => {
    const g = go({ mine: ["k:OP09-068"] });
    use(g, 1);
    expect([field(g), threat(g)]).toEqual([2, true]);
  });
  it("loses the ability when the opponent's turn is over", () => {
    const g = go();
    use(g, 1);
    untilTurn(g, 14);
    expect([isRested(g, "p1", "k"), threat(g)]).toEqual([false, false]);
  });
  it("keeps the ability when its effect is negated afterwards", () => {
    const g = go({ foeHand: ["e:OP14-096"] });
    use(g, 1);
    play(g, "e");
    accept(g);
    pick(g, "k");
    expect([trash(g, "p2"), threat(g)]).toEqual([["e"], true]);
  });
  it("is silent at the end of the opponent's turn", () => {
    const g = go({ turn: "p2" });
    expect([offers(g), g.state.turn, field(g)]).toEqual([[], 13, 5]);
  });
});

describe("OP09-074 Bepo", () => {
  const BOLT = "OP09-077"; // Event: returns two DON!!
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP09-074", `m:${base}`], theirs: [`a:${C3}`], hand: [`e:${BOLT}`, `f:${BOLT}`], don: { active: 10 }, ...t });
    return g;
  };
  const bolt = (g: Game, id: string) => {
    play(g, id);
    accept(g);
    pay(g, 2);
    if (offers(g).includes("done") && !offers(g).includes("k")) decline(g);
  };
  it("gives 1000 for the turn, once, when DON!! go back", () => {
    const g = go();
    bolt(g, "e");
    expect(targets(g)).toEqual(["k", "m", ME]);
    take(g, "m");
    expect([pw(g, "m"), offers(g)]).toEqual([3000, []]);
    bolt(g, "f");
    expect([offers(g), field(g), pw(g, "m"), pw(g, "k")]).toEqual([[], 6, 3000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, "m")).toBe(2000);
  });
  it("can choose itself or the Leader, or nobody", () => {
    const g = go();
    bolt(g, "e");
    take(g, "k");
    expect(pw(g, "k")).toBe(3000);
    const h = go();
    bolt(h, "e");
    take(h, ME);
    expect(pw(h, ME)).toBe(6000);
    const i = go();
    bolt(i, "e");
    decline(i);
    expect([pw(i, "k"), pw(i, "m"), pw(i, ME)]).toEqual([2000, 2000, 5000]);
  });
  it("can be used again in our next turn", () => {
    const g = go();
    bolt(g, "e");
    take(g, "m");
    untilTurn(g, 13);
    bolt(g, "f");
    expect(targets(g)).toEqual(["k", "m", ME]);
  });
  it("is silent when no DON!! goes back", () => {
    const g = go();
    play(g, "e");
    decline(g);
    expect([offers(g), field(g)]).toEqual([[], 10]);
  });
  it("is silent in the opponent's turn", () => {
    const g = go({ turn: "p2", hand: ["e:OP07-076"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    pay(g, 1);
    finish(g);
    expect([field(g), pw(g, "k"), pw(g, "m"), pw(g, ME)]).toEqual([9, 2000, 2000, 5000]);
  });
  it("is silent when the opponent's DON!! go back", () => {
    const g = go({ foeHand: ["p:OP07-076"] });
    attack(g, ME, FOE);
    toCounter(g);
    counterEvent(g, "p");
    accept(g);
    pay(g, 1);
    finish(g);
    expect([field(g, "p2"), g.player, offers(g), pw(g, "k")]).toEqual([9, "p2", [], 2000]);
  });
});

describe('OP09-075 Eustass"Captain"Kid', () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: KIDS, hand: ["k:OP09-075"], life: ["a:ST21-005", "b:EB02-029"], don: { active: 4 }, ...t });
    play(g, "k");
    return g;
  };
  it("takes the top Life card to add an active DON!!", () => {
    const g = go();
    lifeEnd(g, "top");
    howMany(g, 1);
    expect([hand(g, "p1"), life(g, "p1"), active(g, "p1"), rested(g, "p1"), offers(g)]).toEqual([["a"], ["b"], 2, 3, []]);
  });
  it("may be refused, or add no DON!!", () => {
    const g = go();
    decline(g);
    expect([life(g, "p1"), field(g), offers(g)]).toEqual([["a", "b"], 4, []]);
    const h = go();
    lifeEnd(h, "top");
    noDon(h);
    expect([hand(h, "p1"), field(h)]).toEqual([["a"], 4]);
  });
  it("adds nothing under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    accept(g);
    pick(g, "a");
    finish(g);
    expect([field(g), hand(g, "p1")]).toEqual([4, ["a"]]);
  });
  it("cannot be paid without Life cards", () => {
    const g = go({ life: 0 });
    expect([offers(g), field(g)]).toEqual([[], 4]);
  });
});

describe("OP09-079 Gum-Gum Jump Rope", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP09-079"], theirs: [`a:${C5}`, `b:${C6}`, `c:${base}`], don: { active: 3 }, ...t });
    play(g, "e");
    return g;
  };
  it("returns two DON!!, rests a Character of cost 5 or less and draws one", () => {
    const g = go();
    accept(g);
    pay(g, 2);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c"), hand(g, "p1"), field(g)]).toEqual([true, false, ["p1-deck-1"], 1]);
  });
  it("draws even when nobody is rested", () => {
    const g = go();
    accept(g);
    pay(g, 2);
    decline(g);
    expect([isRested(g, "p2", "a"), hand(g, "p1")]).toEqual([false, ["p1-deck-1"]]);
    const h = go({ theirs: [`b:${C6}`] });
    accept(h);
    pay(h, 2);
    expect([isRested(h, "p2", "b"), hand(h, "p1")]).toEqual([false, ["p1-deck-1"]]);
  });
  it("does nothing when the DON!! are not returned", () => {
    const g = go();
    decline(g);
    expect([field(g), hand(g, "p1"), isRested(g, "p2", "a"), offers(g)]).toEqual([3, [], false, []]);
  });
  it("adds an active DON!! as a [Trigger], or none", () => {
    const g = hit("OP09-079", { don: { active: 3 } });
    trigger(g);
    howMany(g, 1);
    expect([active(g, "p1"), trash(g, "p1")]).toEqual([4, ["t"]]);
    const h = hit("OP09-079", { don: { active: 3 } });
    trigger(h);
    noDon(h);
    expect(field(h)).toBe(3);
  });
});

describe("OP09-080 Thousand Sunny", () => {
  const T: Table = { stage: "OP09-080", mine: ["s:ST21-005", "x:ST22-008"], don: { active: 3 } };
  const reply = (g: Game) => {
    accept(g);
    howMany(g, 1);
  };
  it("rests to add a rested DON!! when a Straw Hat is K.O.'d by an opposing effect", () => {
    const g = blast("s", T);
    reply(g);
    expect([active(g, "p1"), rested(g, "p1"), g.state.players.p1.stage?.rested, trash(g, "p1"), offers(g)]).toEqual([3, 1, true, ["s"], []]);
  });
  it("also when it goes to the hand or under the deck", () => {
    for (const [event, zone] of [["OP09-058", hand], ["OP06-056", deck]] as const) {
      const g = set({ ...T, turn: "p2", foeHand: [`e:${event}`] });
      play(g, "e");
      pick(g, "s");
      for (let i = 0; i < 4 && offers(g).length > 0 && !offers(g).includes("apply"); i += 1) decline(g);
      reply(g);
      expect([field(g), rested(g, "p1"), zone(g, "p1").includes("s")]).toEqual([4, 1, true]);
    }
  });
  it("may be refused, or add none", () => {
    const g = blast("s", T);
    decline(g);
    expect([field(g), g.state.players.p1.stage?.rested]).toEqual([3, false]);
    const h = blast("s", T);
    accept(h);
    noDon(h);
    expect([field(h), h.state.players.p1.stage?.rested]).toEqual([3, true]);
  });
  it("answers one removal only, then it is rested", () => {
    const g = set({ ...T, turn: "p2", mine: ["s:ST21-005", "s2:ST21-008"], foeHand: ["e:OP09-058", "f:OP09-058"] });
    play(g, "e");
    pick(g, "s");
    reply(g);
    play(g, "f");
    pick(g, "s2");
    expect([offers(g), field(g), board(g, "p1")]).toEqual([[], 4, []]);
  });
  it("ignores another type, and our own turn", () => {
    expect(offers(blast("x", T))).toEqual([]);
    const g = parry("s", T);
    expect([trash(g, "p1"), offers(g), g.state.players.p1.stage?.rested, field(g)]).toEqual([["s"], [], false, 3]);
  });
  it("adds nothing when the Straw Hat is K.O.'d in battle", () => {
    const g = set({ ...T, turn: "p2", mine: ["s:ST21-005!"], theirs: [`q:${C8}`] });
    strike(g, "q", "s");
    reply(g);
    expect([trash(g, "p1"), field(g), g.state.players.p1.stage?.rested]).toEqual([["s"], 3, false]);
  });
  it("adds nothing when our own effect removes the Straw Hat", () => {
    const g = set({ ...T, turn: "p2", hand: ["e:OP07-056"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    pick(g, "s");
    pick(g, ME);
    reply(g);
    expect([hand(g, "p1"), field(g), g.state.players.p1.stage?.rested]).toEqual([["s"], 3, false]);
  });
});

describe("OP09-085 Gecko Moria", () => {
  const go = (trashed: string[]) => {
    const g = set({ hand: ["k:OP09-085", "h:OP06-085"], trash: trashed });
    play(g, "k");
    return g;
  };
  const PILE = ["a:OP06-085", "b:OP06-094", "c:ST21-005", "d:OP06-095", "e:OP06-084", "f:OP14-089"];
  it("plays a Thriller Bark Character of cost 2 or less from the trash, rested", () => {
    const g = go(PILE);
    expect(targets(g)).toEqual(["a", "e"]);
    take(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a"), isRested(g, "p1", "k"), hand(g, "p1"), active(g, "p1"), offers(g)]).toEqual([["k", "a"], true, false, ["h"], 6, []]);
  });
  it("may play nobody", () => {
    const g = go(PILE);
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("lets the [On Play] of that Character happen", () => {
    const g = go(["a:OP06-089"]);
    pick(g, "a");
    expect([board(g, "p1"), trash(g, "p1").length]).toEqual([["k", "a"], 3]);
  });
  it("finds nobody among the others", () => {
    const g = go(PILE.filter((x) => !/^[ae]/.test(x)));
    expect([offers(g), board(g, "p1")]).toEqual([[], ["k"]]);
  });
});

describe("OP09-087 Charlotte Pudding", () => {
  const H = ["a:FIX-001", "b:ST21-005", "c:EB02-029", "d:EB01-032", "e:OP07-027", "f:ST22-004"];
  const go = (n: number) => {
    const g = set({ hand: ["k:OP09-087", "x:FIX-001"], foeHand: H.slice(0, n) });
    play(g, "k");
    return g;
  };
  it("makes the opponent choose and trash one of five cards or more", () => {
    for (const n of [5, 6]) {
      const g = go(n);
      expect([g.player, targets(g).length, canDecline(g)]).toEqual(["p2", n, false]);
      take(g, "c");
      expect([trash(g, "p2"), hand(g, "p2").length, hand(g, "p1"), offers(g)]).toEqual([["c"], n - 1, ["x"], []]);
    }
  });
  it("does nothing against four cards", () => {
    const g = go(4);
    expect([offers(g), hand(g, "p2").length]).toEqual([[], 4]);
  });
});

describe("OP09-092 Marshall.D.Teach", () => {
  const go = (mine: number, theirs: number, t: Table = {}) => {
    const h = ["x:ST21-005", "y:EB02-029", "z:OP07-027"];
    return set({ mine: ["k:OP09-092"], hand: h.slice(0, mine), foeHand: same(theirs, "w"), top: ["a:ST22-004", "b:EB01-032"], ...t });
  };
  const use = (g: Game) => {
    activate(g, "k");
    accept(g);
    return g;
  };
  it("rests to draw two and trash one when three cards behind", () => {
    const g = use(go(1, 4));
    expect([isRested(g, "p1", "k"), hand(g, "p1"), targets(g), canDecline(g)]).toEqual([true, ["x", "a", "b"], ["a", "b", "x"], false]);
    take(g, "b");
    expect([hand(g, "p1"), trash(g, "p1"), canActivate(g, "k")]).toEqual([["x", "a"], ["b"], false]);
    expect(hand(use(go(1, 6)), "p1").length).toBe(3);
  });
  it("draws nothing when only two behind", () => {
    const g = go(2, 4);
    if (canActivate(g, "k")) use(g);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["x", "y"]]);
  });
  it("cannot be used rested or in the opponent's turn", () => {
    expect(canActivate(go(0, 5, { mine: ["k:OP09-092!"] }), "k")).toBe(false);
    expect(canActivate(go(0, 5, { turn: "p2" }), "k")).toBe(false);
  });
  it("can be used on the turn it is played", () => {
    expect(hand(use(go(0, 3, { mine: ["k:OP09-092*"] })), "p1")).toEqual(["a", "b"]);
  });
});

const EGG = "ST29-001"; // Egghead Leader
describe("OP09-102 Professor Clover", () => {
  const TOP = ["a:OP09-105", "b:OP08-116", "c:OP09-040", "d:OP09-105"];
  const T: Table = { lead: "OP09-062", hand: ["k:OP09-102", "x:FIX-001"], top: TOP };
  const go = (t: Table = {}) => {
    const g = set({ ...T, ...t });
    play(g, "k");
    return g;
  };
  it("under Nico Robin, takes a card with a [Trigger] among three and orders the rest", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "c");
    order(g, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1").slice(-2), deck(g, "p1")[0], offers(g)]).toEqual([["x", "c"], ["b", "a"], "d", []]);
  });
  it("may take none", () => {
    const g = go();
    decline(g);
    anyOrder(g);
    expect([hand(g, "p1"), deck(g, "p1").slice(-3).sort(), deck(g, "p1")[0]]).toEqual([["x"], ["a", "b", "c"], "d"]);
  });
  it("looks at nothing under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    expect([offers(g), deck(g, "p1")[0], hand(g, "p1")]).toEqual([[], "a", ["x"]]);
  });
  it("does the same as a [Trigger], without entering the field", () => {
    const g = hit("OP09-102", { lead: "OP09-062", top: TOP });
    trigger(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    anyOrder(g);
    expect([hand(g, "p1"), trash(g, "p1"), board(g, "p1"), deck(g, "p1")[0]]).toEqual([["a"], ["t"], [], "d"]);
  });
});

describe("OP09-103 Koala", () => {
  const T: Table = { hand: ["k:OP09-103", "a:OP05-012", "b:OP09-113", "c:OP12-083", "d:ST21-005", "e:OP05-019"], life: ["p:OP05-006", "q:FIX-001", "r:EB02-029"], top: ["n:OP07-027"] };
  const go = (t: Table = {}) => {
    const g = set({ ...T, ...t });
    play(g, "k");
    return g;
  };
  it("takes a Life card to play a Revolutionary of cost 4 or less, then draws", () => {
    const g = go();
    lifeEnd(g, "bottom");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([board(g, "p1"), isRested(g, "p1", "b"), life(g, "p1"), hand(g, "p1"), active(g, "p1")]).toEqual([["k", "b"], false, ["p", "q"], ["a", "c", "d", "e", "r", "n"], 4]);
  });
  it("can play the very Life card it took", () => {
    const g = go({ hand: ["k:OP09-103"] });
    lifeEnd(g, "top");
    expect(targets(g)).toEqual(["p"]);
    take(g, "p");
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k", "p"], ["n"]]);
  });
  it("draws nothing when nobody is played", () => {
    const g = go();
    lifeEnd(g, "top");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1"), deck(g, "p1")[0]]).toEqual([["k"], ["a", "b", "c", "d", "e", "p"], "n"]);
    const h = go({ hand: ["k:OP09-103", "c:OP12-083"] });
    lifeEnd(h, "bottom");
    expect([offers(h), hand(h, "p1")]).toEqual([[], ["c", "r"]]);
  });
  it("may be refused, and cannot be paid without Life cards", () => {
    const g = go();
    decline(g);
    expect([offers(g), life(g, "p1").length, board(g, "p1")]).toEqual([[], 3, ["k"]]);
    const h = go({ life: 0 });
    expect([offers(h), board(h, "p1")]).toEqual([[], ["k"]]);
  });
  it("can block", () => {
    const g = set({ turn: "p2", mine: ["k:OP09-103"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP09-105 Sanji", () => {
  const go = (t: Table = {}) => {
    const g = hit("OP09-105", { lead: EGG, hand: ["a:ST21-005", "b:EB02-029", "c:OP07-027"], top: ["n:ST22-004"], ...t });
    trigger(g);
    return g;
  };
  it("under an Egghead Leader, adds the top card to the Life and trashes two", () => {
    const g = go();
    accept(g);
    expect([life(g, "p1"), targets(g), canDecline(g)]).toEqual([["n", "u"], ["a", "b", "c"], false]);
    take(g, "a");
    take(g, "c");
    expect([hand(g, "p1"), sorted(trash(g, "p1")), g.state.players.p1.life[0]!.faceUp ?? false]).toEqual([["b"], ["a", "c", "t"], false]);
  });
  it("works with one card in the hand, or none", () => {
    const g = go({ hand: ["a:ST21-005"] });
    accept(g);
    choose(g, "a");
    expect([life(g, "p1"), hand(g, "p1"), sorted(trash(g, "p1")), offers(g)]).toEqual([["n", "u"], [], ["a", "t"], []]);
    const h = go({ hand: [] });
    accept(h);
    expect([life(h, "p1"), trash(h, "p1"), offers(h)]).toEqual([["n", "u"], ["t"], []]);
  });
  it("still trashes two when no card is added", () => {
    const g = go();
    decline(g);
    expect([life(g, "p1"), targets(g)]).toEqual([["u"], ["a", "b", "c"]]);
    choose(g, "b", "c");
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("does nothing under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    expect([offers(g), life(g, "p1"), hand(g, "p1").length, trash(g, "p1")]).toEqual([[], ["u"], 3, ["t"]]);
  });
});

describe("OP09-110 Pierre", () => {
  it("draws two and trashes two, drawn or not", () => {
    const g = set({ hand: ["k:OP09-110", "x:ST21-005", "y:EB02-029"], top: ["a:ST22-004", "b:OP07-027"] });
    play(g, "k");
    expect([hand(g, "p1"), targets(g), canDecline(g)]).toEqual([["x", "y", "a", "b"], ["a", "b", "x", "y"], false]);
    take(g, "a");
    take(g, "y");
    expect([hand(g, "p1"), sorted(trash(g, "p1")), offers(g)]).toEqual([["x", "b"], ["a", "y"], []]);
  });
  it("trashes both drawn cards when the hand was empty", () => {
    const g = set({ hand: ["k:OP09-110"], top: ["a:ST22-004", "b:OP07-027"] });
    play(g, "k");
    choose(g, "a", "b");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[], ["a", "b"]]);
  });
  it("is played by its [Trigger], active, and draws then too", () => {
    const g = hit("OP09-110", { hand: ["x:ST21-005"], top: ["a:ST22-004", "b:OP07-027"] });
    trigger(g);
    choose(g, "a", "x");
    expect([board(g, "p1"), isRested(g, "p1", "t"), hand(g, "p1"), active(g, "p1")]).toEqual([["t"], false, ["b"], 10]);
  });
  it("goes to the hand when the [Trigger] is not used", () => {
    const g = hit("OP09-110");
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect([board(g, "p1"), hand(g, "p1"), offers(g)]).toEqual([[], ["t"], []]);
  });
});

describe("OP09-111 Brook", () => {
  const H = ["a:FIX-001", "b:ST21-005", "c:EB02-029", "d:EB01-032", "e:OP07-027", "f:ST22-004"];
  const go = (n: number, lead = EGG) => {
    const g = hit("OP09-111", { lead, hand: ["x:FIX-001"], foeHand: H.slice(0, n) });
    trigger(g);
    return g;
  };
  it("makes the opponent choose and trash two of six cards", () => {
    const g = go(6);
    expect([g.player, targets(g).length, canDecline(g)]).toEqual(["p2", 6, false]);
    take(g, "b");
    take(g, "e");
    expect([sorted(trash(g, "p2")), hand(g, "p2").length, hand(g, "p1"), trash(g, "p1"), offers(g)]).toEqual([["b", "e"], 4, ["x"], ["t"], []]);
  });
  it("does nothing against five cards", () => {
    const g = go(5);
    expect([offers(g), hand(g, "p2").length, trash(g, "p1")]).toEqual([[], 5, ["t"]]);
  });
  it("does nothing under another Leader", () => {
    const g = go(6, "FIX-LEADER-R");
    expect([offers(g), hand(g, "p2").length]).toEqual([[], 6]);
  });
  it("only acts from the Life cards", () => {
    const g = set({ lead: EGG, hand: ["k:OP09-111"], foeHand: H });
    play(g, "k");
    expect([offers(g), hand(g, "p2").length]).toEqual([[], 6]);
  });
});

describe("OP10-006 Caesar Clown", () => {
  const TOP = ["a:OP10-009", "b:OP10-007", "c:EB02-029", "d:ST21-005", "e:OP07-027", "f:OP10-009"];
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP10-006"], top: TOP, theirs: [`q:${C6}`], ...t });
    play(g, "k");
    return g;
  };
  it("finds a Smiley, orders the rest, and plays it for nothing", () => {
    const g = go();
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    order(g, 2, 3, 0, 1);
    expect([deck(g, "p1").slice(-4), deck(g, "p1")[0], targets(g)]).toEqual([["d", "e", "b", "c"], "f", ["a"]]);
    take(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a"), active(g, "p1"), offers(g)]).toEqual([["k", "a"], false, 3, []]);
  });
  it("lets the Smiley act under a Punk Hazard Leader", () => {
    const g = go({ lead: "OP10-002" });
    take(g, "a");
    anyOrder(g);
    take(g, "a");
    take(g, "q");
    expect(pw(g, "q", "p2")).toBe(5000);
  });
  it("may keep it in the hand", () => {
    const g = go();
    take(g, "a");
    anyOrder(g);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["a"]]);
  });
  it("plays one from the hand when none is taken", () => {
    const g = go({ hand: ["k:OP10-006", "s:OP10-009", "x:OP10-012"] });
    decline(g);
    anyOrder(g);
    expect(targets(g)).toEqual(["s"]);
    take(g, "s");
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k", "s"], ["x"]]);
  });
});

describe("OP10-007 Ceaser Soldier", () => {
  const go = (inHand: string[]) => {
    const g = set({ hand: ["k:OP10-007", ...inHand] });
    play(g, "k");
    return g;
  };
  const H = ["a:OP10-012", "b:OP10-005", "c:ST21-005", "d:OP10-018", "e:OP10-016"];
  it("plays a Punk Hazard Character of cost 2 or less from the hand", () => {
    const g = go(H);
    expect(targets(g)).toEqual(["a", "e"]);
    take(g, "e");
    expect([board(g, "p1"), isRested(g, "p1", "e"), active(g, "p1"), hand(g, "p1"), offers(g)]).toEqual([["k", "e"], false, 7, ["a", "b", "c", "d"], []]);
  });
  it("may play nobody", () => {
    const g = go(H);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([["k"], 5]);
  });
  it("finds nobody among the others", () => {
    const g = go(["b:OP10-005", "c:ST21-005", "d:OP10-018"]);
    expect([offers(g), board(g, "p1")]).toEqual([[], ["k"]]);
  });
});

describe("OP10-008 Scotch", () => {
  const go = (t: Table) => {
    const g = set({ hand: ["k:OP10-008", "r:OP10-017", "x:OP10-012"], ...t });
    play(g, "k");
    return g;
  };
  it("plays Rock from the hand", () => {
    const g = go({});
    expect(targets(g)).toEqual(["r"]);
    take(g, "r");
    expect([board(g, "p1"), hand(g, "p1"), active(g, "p1"), offers(g)]).toEqual([["k", "r"], ["x"], 8, []]);
  });
  it("may leave Rock in the hand", () => {
    const g = go({});
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["r", "x"]]);
  });
  it("does nothing when we have a Rock, but the opponent's does not count", () => {
    expect(offers(go({ mine: ["s:OP10-017"] }))).toEqual([]);
    expect(targets(go({ theirs: ["s:OP10-017"] }))).toEqual(["r"]);
  });
  it("can play another Rock after one was trashed to make room", () => {
    const g = go({ mine: ["s:OP10-017", ...same(4)] });
    take(g, "s");
    expect(targets(g)).toEqual(["r"]);
    take(g, "r");
    take(g, "v0");
    finish(g);
    expect([sorted(board(g, "p1")), trash(g, "p1")]).toEqual([["k", "r", "v1", "v2", "v3"], ["s", "v0"]]);
  });
  it("can block", () => {
    const g = set({ turn: "p2", mine: ["k:OP10-008"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP10-009 Smiley", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP10-002", hand: ["k:OP10-009"], theirs: [`a:${C3}`, `b:${base}`], mine: [`m:${C3}`], ...t });
    play(g, "k");
    return g;
  };
  it("takes 3000 from an opposing Character for the turn, below zero included", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([2000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
    const h = go();
    take(h, "b");
    expect([pw(h, "b", "p2"), stay(h, "b", "p2")]).toEqual([-1000, true]);
  });
  it("may weaken nobody", () => {
    const g = go();
    decline(g);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("does nothing under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    expect([offers(g), pw(g, "a", "p2")]).toEqual([[], 5000]);
  });
});

describe("OP10-010 Chadros.Higelyges (Brownbeard)", () => {
  const go = (mine: string[], on = 0, t: Table = {}) => {
    const g = set({ mine: ["k:OP10-010", ...mine], don: { on: { k: on } }, ...t });
    attack(g, "k", FOE);
    return pw(g, "k");
  };
  it("gains 1000 with none or one Character of 6000 power", () => {
    expect([go([]), go([`a:${C4}`]), go([`a:${C8}`, `b:${C3}`])]).toEqual([6000, 6000, 6000]);
  });
  it("gains nothing with two of them", () => {
    expect(go([`a:${C4}`, `b:${C5}`])).toBe(5000);
  });
  it("counts itself, with its DON!!", () => {
    expect([go([], 1), go([`a:${C4}`], 1)]).toEqual([7000, 6000]);
  });
  it("does not count the opponent's Characters", () => {
    expect(go([], 0, { theirs: [`a:${C4}`, `b:${C5}`] })).toBe(6000);
  });
  it("keeps the power for the whole turn only", () => {
    const g = set({ mine: ["k:OP10-010"] });
    beat(g, "k", FOE);
    expect(pw(g, "k")).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(5000);
  });
});

describe("OP10-012 Dragon Number Thirteen", () => {
  it("can block, unless it is rested", () => {
    const g = set({ turn: "p2", mine: ["k:OP10-012", "r:OP10-012!"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "r")]).toEqual([true, false]);
    block(g, "k");
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
  });
});
