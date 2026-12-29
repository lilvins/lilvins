// Referee tests, group G42: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canDecline, canPlay, canTrigger, cards, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
  tired?: boolean;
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
  if (t.stage) b.withStage("p1", { ...instance("stage", t.stage.replace("!", "")), rested: t.stage.includes("!") });
  if (t.foeStage) b.withStage("p2", { ...instance("foeStage", t.foeStage.replace("!", "")), rested: t.foeStage.includes("!") });
  if (t.foeTired) b.withRestedLeader("p2");
  if (t.tired) b.withRestedLeader("p1");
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
  if (n === 0 && canDecline(g)) return decline(g);
  const o = offers(g).find((x) => x.endsWith(`don-${n}`) || x.endsWith(`give-${n}`));
  if (o) take(g, o);
};
/** Takes the first order offered for the bottom of the deck, when it is asked. */
const anyOrder = (g: Game) => {
  const o = offers(g).find((x) => x.startsWith("order:"));
  if (o) take(g, o);
};
const same = (n: number, id = "v", number = base) => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
const sorted = (list: string[]) => [...list].sort();
const base = "FIX-001"; // cost 1, power 2000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
const C8 = "EB02-004"; // cost 8, power 10000
const BLOW = "OP18-115"; // Event cost 4: K.O. a Character of cost 5 or less
const PARRY = "EB01-010"; // Counter Event: K.O. a Character with 6000 base power or less
/** Chooses, among these cards, the ones on offer. */
const pick = (g: Game, ...list: string[]) => {
  for (const id of list) if (offers(g).includes(id)) take(g, id);
};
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
/** Applies the replacement on offer, or lets it happen. */
const isSave = (a: LegalAction) => a.type === "resolve-effect" && a.optionId.startsWith("replace");
const canSave = (g: Game) => g.legalActions(g.player).some(isSave);
const save = (g: Game) => g.play(isSave);
const fall = (g: Game) => g.play((a) => a.type === "resolve-effect" && !isSave(a));
/** Says yes to a "DON!! −N" and pays it. */
const spend = (g: Game, n = 1) => {
  accept(g);
  pay(g, n);
};
const onField = (g: Game, p: PlayerId = "p1") => {
  const s = g.state.players[p];
  return s.activeDon.length + s.restedDon.length + s.leaderAttachedDon.length + s.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0);
};
const given = (g: Game, id: string) => (id === ME ? g.state.players.p1.leaderAttachedDon.length : (g.state.players.p1.board.find((c) => c.instanceId === id)!.attachedDon?.length ?? 0));
/** p2 attacks p1's Leader: can this Character block? */
const blocks = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return canBlock(g, id);
};
const GUARD = "ST21-007"; // cost 2 with [Blocker]
const BOUNCE = "OP09-058"; // Event cost 2: returns a Character of cost 6 or less
const HAUL = "OP07-076"; // Counter Event: +2000, then rests any opposing Character
const OWNKO = "OP05-087"; // attacking with one DON!!, may K.O. one of our Characters
/** p2's turn: it plays this card, whose effect is aimed at one of ours when that is offered. */
const foePlays = (number: string, id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`foe:${number}`, ...(t.foeHand ?? [])] });
  play(g, "foe");
  accept(g);
  pick(g, id);
  return g;
};
const NOVA = "OP12-020"; // Supernovas Leader
const REBEL = "OP05-002"; // Revolutionary Army Leader

const ROGER = "OP13-062"; // Roger Pirates, cost 5, power 6000

describe("OP13-078 Oro Jackson", () => {
  const jack = { stage: "OP13-078", don: { active: 5 }, mine: [`m:${ROGER}`, `n:ST32-004`, `x:${C3}`] };
  const add = (g: Game, n = 1) => {
    accept(g);
    howMany(g, n);
    return [active(g, "p1"), rested(g, "p1")];
  };
  it("adds a rested DON!! when an opposing effect K.O.s one of that type", () => {
    expect(add(blast("m", jack))).toEqual([5, 1]);
  });
  it("also for a return to the hand, for a former member, and in our own turn", () => {
    expect(add(foePlays(BOUNCE, "m", jack))).toEqual([5, 1]);
    expect(add(blast("n", jack))).toEqual([5, 1]);
    const g = parry("m", jack);
    add(g);
    expect([onField(g), rested(g, "p1")]).toEqual([6, 1]);
  });
  it("may add none", () => {
    const g = blast("m", jack);
    howMany(g, 0);
    finish(g);
    expect(onField(g)).toBe(5);
  });
  it("works once per turn, and again in the next", () => {
    const h = set({ ...jack, turn: "p2", foeHand: [`a:${BLOW}`, `b:${BOUNCE}`] });
    play(h, "a");
    take(h, "m");
    add(h);
    play(h, "b");
    take(h, "n");
    expect([offers(h), onField(h), board(h, "p1")]).toEqual([[], 6, ["x"]]);
    const g = set({ ...jack, turn: "p2", foeHand: [`a:${BLOW}`, `b:${PARRY}`] });
    play(g, "a");
    take(g, "m");
    add(g);
    untilTurn(g, 13);
    const before = onField(g);
    attack(g, ME, FOE);
    toCounter(g);
    counterEvent(g, "b");
    pick(g, "n");
    add(g);
    expect([stay(g, "n"), onField(g) - before]).toEqual([false, 1]);
  });
  it("ignores another type, a lost battle and our own effects", () => {
    const g = blast("x", jack);
    expect([offers(g), onField(g)]).toEqual([[], 5]);
    const h = set({ ...jack, turn: "p2", mine: [`m:${ROGER}!`], theirs: [`a:${C8}`] });
    strike(h, "a", "m");
    expect([trash(h, "p1"), offers(h), onField(h)]).toEqual([["m"], [], 5]);
    const i = set({ ...jack, mine: [`h:${OWNKO}`, `m:${ROGER}`], don: { active: 4, on: { h: 1 } } });
    attack(i, "h", FOE);
    accept(i);
    pick(i, "m");
    expect([trash(i, "p1"), offers(i), onField(i)]).toEqual([["m"], [], 5]);
  });
  it("ignores an opposing Character of that type", () => {
    const g = set({ ...jack, theirs: [`f:${ROGER}`], hand: [`blow:${BLOW}`] });
    play(g, "blow");
    pick(g, "f");
    expect([trash(g, "p2"), offers(g), onField(g)]).toEqual([["f"], [], 5]);
  });
});

describe("OP13-081 Koala", () => {
  const go = (t: Table = {}) => set({ lead: REBEL, mine: ["k:OP13-081", `m:${C3}`], trash: ["t1:FIX-001", `t2:${C3}`], don: { active: 2, rested: 2 }, ...t });
  it("costs three more under a Revolutionary Army Leader only", () => {
    expect([cost(go().state, "p1", "k"), cost(go({ lead: "FIX-LEADER-R" }).state, "p1", "k")]).toEqual([8, 5]);
    expect(cost(go({ turn: "p2" }).state, "p1", "k")).toBe(8);
  });
  it("puts a chosen card of the trash under the deck and gives a rested DON!!", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    pick(g, "t2");
    expect([deck(g, "p1").at(-1), trash(g, "p1")]).toEqual(["t2", ["t1"]]);
    expect(targets(g).filter((x) => ["k", "m", ME].includes(x))).toEqual(["k", "m", ME]);
    take(g, "m");
    howMany(g, 1);
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1"), canActivate(g, "k")]).toEqual([1, 1, 2, false]);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("can give it to the Leader, or give none", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    pick(g, "t1", ME);
    howMany(g, 1);
    expect(given(g, ME)).toBe(1);
    const h = go();
    activate(h, "k");
    accept(h);
    pick(h, "t1");
    finish(h);
    expect([given(h, ME), given(h, "k"), given(h, "m"), rested(h, "p1"), trash(h, "p1")]).toEqual([0, 0, 0, 2, ["t2"]]);
  });
  it("needs a card in the trash", () => {
    expect(canActivate(go({ trash: [] }), "k")).toBe(false);
  });
  it("can be used without a rested DON!!", () => {
    expect(canActivate(go({ don: { active: 4 } }), "k")).toBe(true);
  });
  it("can be used under another Leader and when rested", () => {
    expect(canActivate(go({ lead: "FIX-LEADER-R", mine: ["k:OP13-081!"] }), "k")).toBe(true);
  });
});

describe("OP13-094 York", () => {
  const DRAGON = "OP13-085"; // Celestial Dragons, power 4000
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP13-094"], mine: [`a:${DRAGON}`, `b:${DRAGON}`, `x:${C3}`], theirs: [`f:${DRAGON}`], ...t });
    play(g, "k");
    return g;
  };
  it("gives 2000 to one of our Characters of that type for the turn", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a"), pw(g, "b"), offers(g)]).toEqual([6000, 4000, []]);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(4000);
  });
  it("may choose none", () => {
    const g = go();
    decline(g);
    expect([pw(g, "a"), pw(g, "b")]).toEqual([4000, 4000]);
  });
  it("asks nothing without that type", () => {
    expect(offers(go({ mine: [`x:${C3}`] }))).toEqual([]);
  });
});

describe("OP13-105 Kouzuki Momonosuke", () => {
  const go = (pile: string[], ...under: string[]) => {
    const g = set({ hand: ["k:OP13-105"], life: pile });
    play(g, "k");
    pick(g, ...under);
    finish(g);
    return [life(g, "p1"), hand(g, "p1"), life(g, "p2")];
  };
  const three = ["a:FIX-001", `b:${C3}`, `c:${C4}`];
  const theirs = ["p2-life-1", "p2-life-2", "p2-life-3"];
  // Each card named goes under the others.
  it("puts all our Life back in any order, and only ours", () => {
    expect(go(three, "a", "b")).toEqual([["c", "a", "b"], [], theirs]);
    expect(go(three, "b", "a")).toEqual([["c", "b", "a"], [], theirs]);
    expect(go(three, "a", "c")).toEqual([["b", "a", "c"], [], theirs]);
    expect(go(three, "b")).toEqual([["a", "c", "b"], [], theirs]);
    expect(go(three, "a")).toEqual([["b", "c", "a"], [], theirs]);
  });
  it("can leave them as they are", () => {
    expect(go(three)).toEqual([["a", "b", "c"], [], theirs]);
  });
  it("changes nothing with one card or none", () => {
    expect(go(["a:FIX-001"])).toEqual([["a"], [], theirs]);
    expect(go([])).toEqual([[], [], theirs]);
  });
});

describe("OP13-106 Conney", () => {
  const DRAW = "OP07-107"; // [Trigger]: draws a card
  const PLAYED = "OP14-106"; // [Trigger]: is played
  const second = (g: Game) => {
    settle(g);
    attack(g, "a", ME);
    return canBlock(g, "k");
  };
  const t = { mine: ["k:OP13-106"], theirs: [`a:${C3}`] };
  it("can block for the turn once a [Trigger] is activated in the opposing turn", () => {
    const g = hit(DRAW, t);
    trigger(g);
    expect(second(g)).toBe(true);
    block(g, "k");
    settle(g);
    expect(trash(g, "p1")).toContain("k");
  });
  it("counts a [Trigger] that plays its card", () => {
    const g = hit(PLAYED, t);
    trigger(g);
    expect(second(g)).toBe(true);
  });
  it("cannot block before, nor after a refused [Trigger]", () => {
    expect(blocks("k", t)).toBe(false);
    const g = hit(DRAW, t);
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(second(g)).toBe(false);
  });
  it("loses it with the turn, and gains nothing in our own", () => {
    const g = hit(DRAW, t);
    trigger(g);
    settle(g);
    untilTurn(g, 14);
    attack(g, "a", ME);
    expect(canBlock(g, "k")).toBe(false);
    const h = set({ ...t, mine: ["k:OP13-106", `m:${C3}`] });
    h.state.players.p2.life = cards(`t:${DRAW}`, `u:${base}`);
    strike(h, "m", FOE);
    trigger(h);
    settle(h);
    untilTurn(h, 12);
    attack(h, "a", ME);
    expect(canBlock(h, "k")).toBe(false);
  });
  it("[Trigger]: is played, without gaining the block from its own [Trigger]", () => {
    const g = hit("OP13-106", { theirs: [`a:${C3}`] });
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    settle(g);
    attack(g, "a", ME);
    expect(canBlock(g, "t")).toBe(false);
  });
});

describe("OP14-003 Capone\"Gang\"Bege", () => {
  const t = { mine: ["k:OP14-003", `m:${base}`] };
  it("survives the K.O. effects of Characters with 5000 base power or less", () => {
    expect(stay(foePlays("OP05-011", "k", t), "k")).toBe(true);
    expect(stay(foePlays("OP05-063", "k", t), "k")).toBe(true);
    expect(stay(foePlays("OP05-063", "m", t), "m")).toBe(false);
  });
  it("looks at the base power, not at the current one", () => {
    const g = set({ ...t, turn: "p2", theirs: ["a:OP07-011"], foeDon: { active: 2, on: { a: 3 } } });
    attack(g, "a", ME);
    pick(g, "k");
    expect(stay(g, "k")).toBe(true);
  });
  it("falls to one with more than 5000 and to an Event", () => {
    expect(stay(foePlays("OP05-102", "k", t), "k")).toBe(false);
    expect(stay(blast("k", t), "k")).toBe(false);
  });
  it("falls to one whose base power has been raised above 5000", () => {
    const mars = (n: number) => {
      const g = foePlays("OP13-091", "", { ...t, theirs: ["j:OP13-084"], foeTrash: same(n), foeHand: ["z:FIX-001"] });
      pick(g, "z", "k");
      return stay(g, "k");
    };
    expect([mars(10), mars(8)]).toEqual([false, true]);
  });
  it("can be K.O.'d in battle", () => {
    const g = set({ turn: "p2", mine: ["k:OP14-003!"] });
    beat(g, FOE, "k");
    expect(stay(g, "k")).toBe(false);
  });
  it("can be put under the deck or sent back to the hand by one with 5000 or less, which is no K.O.", () => {
    const h = set({ ...t, turn: "p2", theirs: ["s:OP05-045"], foeHand: ["z:FIX-001"] });
    activate(h, "s");
    accept(h);
    pick(h, "z", "k");
    expect([stay(h, "k"), deck(h, "p1").length]).toEqual([false, 21]);
    const i = foePlays("OP10-044", FOE, { ...t, foe: "OP12-081" });
    pick(i, "k");
    expect([stay(i, "k"), hand(i, "p1")]).toEqual([false, ["k"]]);
  });
});

describe("OP14-006 Shachi & Penguin", () => {
  const go = (n: number, t: Table = {}) => {
    const g = set({ mine: ["k:OP14-006", `m:${C3}`], theirs: [`a:${C3}`, `b:${C4}!`], don: { active: 1, on: { k: n } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("with 5000 power, takes 2000 from an opposing Character for the turn", () => {
    const g = go(3);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([3000, 6000]);
    settle(g);
    expect(pw(g, "a", "p2")).toBe(3000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("does nothing with 4000", () => {
    expect(offers(go(2))).toEqual([]);
  });
  it("may choose none", () => {
    const g = go(3);
    decline(g);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("does nothing when another card attacks", () => {
    const g = set({ mine: ["k:OP14-006", `m:${C3}`], theirs: [`a:${C3}`], don: { on: { k: 3 } } });
    attack(g, "m", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP14-012 Bepo", () => {
  const go = (on: number, rest = 3) => {
    const g = set({ mine: ["k:OP14-012", `m:${C3}`], theirs: [`f:${C3}`], don: { active: 1, rested: rest, on: { k: on } } });
    attack(g, "k", FOE);
    return g;
  };
  it("with 5000 power, gives two rested DON!! to one of our cards", () => {
    const g = go(3);
    expect(targets(g).filter((x) => ["k", "m", "f", ME].includes(x))).toEqual(["k", "m", ME]);
    take(g, "m");
    howMany(g, 2);
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1"), pw(g, "m")]).toEqual([2, 1, 1, 7000]);
    const h = go(3);
    take(h, ME);
    howMany(h, 2);
    expect([given(h, ME), rested(h, "p1")]).toEqual([2, 1]);
  });
  it("can give just one", () => {
    const g = go(3);
    take(g, "give:m:1");
    expect([given(g, "m"), rested(g, "p1"), offers(g)]).toEqual([1, 2, []]);
  });
  it("can give none", () => {
    const g = go(3);
    finish(g);
    expect([given(g, "m"), given(g, "k"), given(g, ME), rested(g, "p1")]).toEqual([0, 3, 0, 3]);
  });
  it("gives the only rested one there is", () => {
    const g = go(3, 1);
    take(g, "m");
    howMany(g, 1);
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 0, 1]);
  });
  it("does nothing with 4000", () => {
    const g = go(2);
    expect([offers(g), rested(g, "p1")]).toEqual([[], 3]);
  });
});

describe("OP14-017 Chambres", () => {
  const go = (t: Table = {}, ...two: string[]) => {
    const g = set({ hand: ["e:OP14-017"], mine: [`m:${C3}`], theirs: [`a:${base}`, `b:${C7}`, `c:${C3}`, `z:${C8}`], ...t });
    play(g, "e");
    pick(g, ...two);
    return g;
  };
  const powers = (g: Game) => board(g, "p2").map((x) => pw(g, x, "p2"));
  it("swaps the base power of two chosen opposing Characters until the end of the turn", () => {
    expect(targets(go()).filter((x) => x.length < 3)).toEqual(["a", "b", "c"]);
    const g = go({}, "a", "b");
    expect([powers(g), offers(g)]).toEqual([[9000, 2000, 5000, 10000], []]);
    untilTurn(g, 12);
    expect(powers(g)).toEqual([2000, 9000, 5000, 10000]);
  });
  it("keeps other changes of power on their own card", () => {
    const g = set({ hand: ["w:OP13-020", "e:OP14-017"], theirs: [`b:${C7}`, `c:${C3}`] });
    const before = pw(g, "b", "p2");
    play(g, "w");
    pick(g, "b");
    const loss = before - pw(g, "b", "p2");
    expect(loss).toBeGreaterThan(0);
    play(g, "e");
    pick(g, "b", "c");
    expect(powers(g)).toEqual([5000 - loss, 9000]);
  });
  it("counts as base power for other effects, and stays when the other card leaves", () => {
    const g = go({ hand: ["e:OP14-017", "h:ST35-001"], theirs: [`a:${base}`, `b:${C7}`] }, "a", "b");
    play(g, "h");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect(powers(g)).toEqual([9000]);
    untilTurn(g, 12);
    expect(powers(g)).toEqual([2000]);
  });
  it("needs two Characters", () => {
    const g = go({ theirs: [`b:${C7}`, `z:${C8}`] });
    finish(g);
    expect(powers(g)).toEqual([9000, 10000]);
  });
});

/** Our Tashigi rests this card and the Leader to pay her cost, in our turn. */
const tire = (id: string, t: Table = {}) => {
  const g = set({ ...t, mine: ["tas:OP14-029", ...(t.mine ?? [])] });
  activate(g, "tas");
  accept(g);
  take(g, id);
  take(g, ME);
  return g;
};
/** In our turn, p2 answers an attack of our Leader by resting this card. */
const haul = (id: string, t: Table = {}) => {
  const g = set({ ...t, foeHand: [`haul:${HAUL}`] });
  attack(g, ME, FOE);
  toCounter(g);
  counterEvent(g, "haul");
  accept(g);
  pay(g, 1);
  pick(g, FOE);
  pick(g, id);
  return g;
};
const ready = (g: Game, id: string) => !isRested(g, "p2", id);

describe("OP14-021 Issho", () => {
  const t = { mine: ["k:OP14-021"], theirs: [`a:${C2}!`, `b:${C3}!`, `c:${C4}`], foeStage: "OP05-021!" };
  const pays = (g: Game) => {
    accept(g);
    pick(g, "p1-life-1");
  };
  it("attacking, takes the top Life card and holds a rested Character through its Refresh Phase", () => {
    const g = set(t);
    attack(g, "k", FOE);
    pays(g);
    expect([hand(g, "p1"), life(g, "p1").length, targets(g)]).toEqual([["p1-life-1"], 2, ["a", "b", "foeStage"]]);
    take(g, "a");
    settle(g);
    untilTurn(g, 12);
    expect([ready(g, "a"), ready(g, "b"), g.state.players.p2.stage!.rested]).toEqual([false, true, false]);
    untilTurn(g, 14);
    expect(ready(g, "a")).toBe(true);
  });
  it("can hold a Stage", () => {
    const g = set(t);
    attack(g, "k", FOE);
    pays(g);
    take(g, "foeStage");
    settle(g);
    untilTurn(g, 12);
    expect([ready(g, "a"), g.state.players.p2.stage!.rested]).toEqual([true, true]);
  });
  it("works when rested to pay a cost, or by an opposing effect", () => {
    const g = tire("k", t);
    pays(g);
    expect([life(g, "p1").length, targets(g).includes("a")]).toEqual([2, true]);
    const h = haul("k", t);
    expect(isRested(h, "p1", "k")).toBe(true);
    pays(h);
    expect([life(h, "p1").length, targets(h).includes("a")]).toEqual([2, true]);
  });
  it("may refuse, or take the card and hold nobody", () => {
    const g = set(t);
    attack(g, "k", FOE);
    decline(g);
    expect([offers(g), life(g, "p1").length]).toEqual([[], 3]);
    const h = set(t);
    attack(h, "k", FOE);
    pays(h);
    decline(h);
    settle(h);
    untilTurn(h, 12);
    expect([life(h, "p1").length, ready(h, "a")]).toEqual([2, true]);
  });
  it("holds nobody without a Life card", () => {
    const g = set({ ...t, life: 0 });
    attack(g, "k", FOE);
    accept(g);
    expect(targets(g)).toEqual([]);
  });
  it("does nothing when rested in the opposing turn, or when another card attacks", () => {
    const g = set({ ...t, turn: "p2", foeHand: ["e:OP17-038"] });
    play(g, "e");
    accept(g);
    for (let i = 0; i < 4 && !targets(g).includes("k"); i += 1) take(g, targets(g).find((x) => x.includes("don"))!);
    take(g, "k");
    expect([isRested(g, "p1", "k"), offers(g), life(g, "p1").length]).toEqual([true, [], 3]);
    const h = set(t);
    attack(h, ME, FOE);
    expect(offers(h)).toEqual([]);
  });
});

describe("OP14-025 Kuro", () => {
  it("plays nobody under another Leader", () => {
    const g = set({ hand: ["k:OP14-025", `e:ST12-015`] });
    play(g, "k");
    finish(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["e"]]);
  });
});

describe("OP14-028 Johnny", () => {
  const t = { mine: ["k:OP14-028"], theirs: [`a:${C2}!`, `b:${C3}!`, `c:${C2}`, `d:${base}!`] };
  it("attacking, K.O.s a rested opposing Character of cost 2 or less", () => {
    const g = set(t);
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect([board(g, "p2"), offers(g)]).toEqual([["b", "c", "d"], []]);
  });
  it("can K.O. the Character it attacks, which ends the battle", () => {
    const g = set(t);
    attack(g, "k", "a");
    take(g, "a");
    settle(g);
    expect([trash(g, "p2"), board(g, "p1"), g.state.phase]).toEqual([["a"], ["k"], "main"]);
  });
  it("works when rested to pay a cost, or by an opposing effect", () => {
    const g = tire("k", t);
    pick(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    const h = haul("k", t);
    pick(h, "a");
    expect(trash(h, "p2")).toContain("a");
  });
  it("may K.O. nobody, and asks nothing without a target", () => {
    const g = set(t);
    attack(g, "k", FOE);
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
    const h = set({ ...t, theirs: [`b:${C3}!`, `c:${C2}`] });
    attack(h, "k", FOE);
    expect(offers(h)).toEqual([]);
  });
  it("does nothing when rested in the opposing turn", () => {
    const g = foePlays("EB01-015", "k", { ...t, theirs: [`a:${C2}!`] });
    expect([isRested(g, "p1", "k"), offers(g), board(g, "p2").length]).toEqual([true, [], 2]);
  });
});

describe("OP14-029 Tashigi", () => {
  const t = { mine: ["k:OP14-029", `m:${C3}`, `n:${C3}!`], stage: "OP13-022", don: { active: 2, rested: 1 } };
  it("may rest one of our cards, of any kind, instead of being K.O.'d", () => {
    const g = blast("k", t);
    save(g);
    expect(targets(g).filter((x) => !x.includes("don"))).toEqual(["k", "m", ME, "stage"]);
    expect(targets(g).some((x) => x.includes("don"))).toBe(true);
    take(g, "m");
    expect([stay(g, "k"), isRested(g, "p1", "m"), isRested(g, "p1", "k"), offers(g)]).toEqual([true, true, false, []]);
  });
  it("can rest herself, against a return to the hand too", () => {
    const g = foePlays(BOUNCE, "k", t);
    save(g);
    take(g, "k");
    expect([stay(g, "k"), isRested(g, "p1", "k"), hand(g, "p1")]).toEqual([true, true, []]);
  });
  it("may let it happen", () => {
    const g = blast("k", t);
    fall(g);
    expect([stay(g, "k"), active(g, "p1"), isRested(g, "p1", "m")]).toEqual([false, 2, false]);
  });
  it("cannot be saved with everything rested, in our own turn, or in battle", () => {
    expect(stay(blast("k", { mine: ["k:OP14-029!"], tired: true, don: { rested: 3 } }), "k")).toBe(false);
    const g = parry("k", t);
    expect([canSave(g), stay(g, "k")]).toEqual([false, false]);
    const h = set({ ...t, turn: "p2", mine: ["k:OP14-029!"], theirs: [`a:${C6}`] });
    beat(h, "a", "k");
    expect(stay(h, "k")).toBe(false);
  });
  it("does not save another Character", () => {
    expect(stay(blast("m", t), "m")).toBe(false);
  });
  it("rests two of our cards for 2000 that lasts through the opposing turn", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    expect(targets(g).filter((x) => !x.includes("don"))).toEqual(["k", "m", ME, "stage"]);
    take(g, "stage");
    take(g, "k");
    expect([pw(g, "k"), g.state.players.p1.stage!.rested, isRested(g, "p1", "k"), canActivate(g, "k")]).toEqual([8000, true, true, false]);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(8000);
    untilTurn(g, 13);
    expect([pw(g, "k"), canActivate(g, "k")]).toEqual([6000, true]);
  });
  it("can pay both with DON!!", () => {
    const g = set({ mine: ["k:OP14-029"], don: { active: 3 } });
    const don = () => take(g, offers(g).find((x) => x.includes("don"))!);
    activate(g, "k");
    accept(g);
    don();
    don();
    expect([active(g, "p1"), rested(g, "p1"), pw(g, "k"), isRested(g, "p1", "k")]).toEqual([1, 2, 8000, false]);
  });
  it("needs two active cards, DON!! included", () => {
    const has = (don: Dons, mine = "k:OP14-029!") => canActivate(set({ mine: [mine], tired: true, don }), "k");
    expect([has({ active: 1, rested: 2 }), has({ active: 2 }), has({ active: 1 }, "k:OP14-029")]).toEqual([false, true, true]);
  });
});

describe("OP14-032 Humandrill", () => {
  const t = { mine: ["k:OP14-032"], theirs: [`a:${C4}`, `b:${C5}`, `c:${C2}`] };
  it("attacking, rests an opposing Character of cost 4 or less", () => {
    const g = set(t);
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([ready(g, "a"), ready(g, "b"), ready(g, "c"), offers(g)]).toEqual([false, true, true, []]);
  });
  it("rests a [Blocker] before it can block", () => {
    const g = set({ ...t, theirs: [`w:${GUARD}`] });
    attack(g, "k", FOE);
    pick(g, "w");
    expect(canBlock(g, "w")).toBe(false);
  });
  it("works when rested to pay a cost, or by an opposing effect", () => {
    const g = tire("k", t);
    pick(g, "a");
    expect(ready(g, "a")).toBe(false);
    const h = haul("k", t);
    pick(h, "a");
    expect(ready(h, "a")).toBe(false);
  });
  it("may rest nobody", () => {
    const g = set(t);
    attack(g, "k", FOE);
    decline(g);
    expect([ready(g, "a"), ready(g, "c")]).toEqual([true, true]);
  });
  it("does nothing when rested in the opposing turn", () => {
    const g = foePlays("OP13-038", "k", t);
    expect([isRested(g, "p1", "k"), offers(g), ready(g, "a")]).toEqual([true, [], true]);
  });
});

describe("OP14-034 Monkey.D.Luffy", () => {
  const CREW = "OP13-029"; // green Straw Hat Crew, cost 6, power 7000
  const field = ["k:OP14-034", `g:${CREW}`, "s:OP13-034", "r:ST21-008", `o:${C4}`];
  it("in our turn, gives 1000 to the green ones of its type with a base cost of 4 or more", () => {
    const g = set({ mine: field, theirs: [`f:${CREW}`] });
    expect([...["g", "k", "s", "r", "o"].map((x) => pw(g, x)), pw(g, "f", "p2")]).toEqual([8000, 3000, 4000, 6000, 6000, 7000]);
    const h = set({ mine: field, turn: "p2" });
    expect(pw(h, "g")).toBe(7000);
  });
  it("looks at the base cost", () => {
    const g = set({ mine: field, hand: ["e:ST14-016"] });
    play(g, "e");
    take(g, "s");
    expect([cost(g.state, "p1", "s"), pw(g, "s")]).toEqual([6, 4000]);
  });
  const t = { mine: ["k:OP14-034", `m:${C2}`, `o:${C4}`, `z:${C3}!`] };
  it("may rest one of our Characters instead of a K.O. of one of its type", () => {
    const g = blast("m", t);
    save(g);
    expect(targets(g)).toEqual(["k", "m", "o"]);
    take(g, "o");
    expect([stay(g, "m"), isRested(g, "p1", "o"), isRested(g, "p1", "m")]).toEqual([true, true, false]);
  });
  it("can rest the very card, or itself, and may let it happen", () => {
    const g = blast("m", t);
    save(g);
    take(g, "m");
    expect([stay(g, "m"), isRested(g, "p1", "m")]).toEqual([true, true]);
    const h = blast("k", t);
    save(h);
    take(h, "k");
    expect([stay(h, "k"), isRested(h, "p1", "k")]).toEqual([true, true]);
    const i = blast("m", t);
    fall(i);
    expect([stay(i, "m"), isRested(i, "p1", "o")]).toEqual([false, false]);
  });
  it("works once per turn, ours included", () => {
    const g = set({ ...t, turn: "p2", foeHand: [`a:${BLOW}`, `b:${BLOW}`] });
    play(g, "a");
    take(g, "m");
    save(g);
    take(g, "o");
    play(g, "b");
    take(g, "m");
    expect([canSave(g), stay(g, "m")]).toEqual([false, false]);
    const h = parry("m", t);
    expect(canSave(h)).toBe(true);
  });
  it("saves no other type, and only from a K.O. by effect, with an active Character", () => {
    expect(stay(blast("o", t), "o")).toBe(false);
    const g = foePlays(BOUNCE, "m", t);
    expect([canSave(g), stay(g, "m")]).toEqual([false, false]);
    const h = blast("m", { mine: ["k:OP14-034!", `m:${C2}!`] });
    expect([canSave(h), stay(h, "m")]).toEqual([false, false]);
    const i = set({ turn: "p2", mine: ["k:OP14-034", `m:${C2}!`] });
    beat(i, FOE, "m");
    expect(stay(i, "m")).toBe(false);
  });
});

describe("OP14-035 Yosaku", () => {
  const t = { mine: ["k:OP14-035"], theirs: [`a:${C4}!`, `b:${C5}!`, `c:${C2}`, `d:${C2}!`] };
  it("attacking, holds a rested opposing Character of cost 4 or less through one Refresh Phase", () => {
    const g = set(t);
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    settle(g);
    untilTurn(g, 12);
    expect([ready(g, "a"), ready(g, "b"), ready(g, "d")]).toEqual([false, true, true]);
    untilTurn(g, 14);
    expect(ready(g, "a")).toBe(true);
  });
  it("works when rested to pay a cost, or by an opposing effect", () => {
    for (const g of [tire("k", t), haul("k", t)]) {
      pick(g, "a");
      settle(g);
      untilTurn(g, 12);
      expect(ready(g, "a")).toBe(false);
    }
  });
  it("may hold nobody", () => {
    const g = set(t);
    attack(g, "k", FOE);
    decline(g);
    settle(g);
    untilTurn(g, 12);
    expect(ready(g, "a")).toBe(true);
  });
  it("does nothing when rested in the opposing turn", () => {
    const g = foePlays("EB01-015", "k", t);
    expect([isRested(g, "p1", "k"), offers(g)]).toEqual([true, []]);
  });
});

describe("OP14-044 Edward.Newgate", () => {
  const go = (top: string) => {
    const g = set({ hand: ["k:OP14-044", `h:${C2}`], top: [`t:${top}`, `u:${C3}`] });
    play(g, "k");
    return g;
  };
  it("revealing a card of that type, draws it and another, then trashes one of the hand", () => {
    const g = go("ST22-010");
    expect([sorted(hand(g, "p1")), targets(g)]).toEqual([["h", "t", "u"], ["h", "t", "u"]]);
    take(g, "u");
    expect([sorted(hand(g, "p1")), trash(g, "p1"), offers(g)]).toEqual([["h", "t"], ["u"], []]);
  });
  it("accepts any type that includes those words", () => {
    for (const top of ["ST22-014", "ST28-002"]) expect(sorted(hand(go(top), "p1"))).toEqual(["h", "t", "u"]);
  });
  it("otherwise leaves the card on top", () => {
    const g = go(C4);
    expect([hand(g, "p1"), deck(g, "p1").slice(0, 2), offers(g)]).toEqual([["h"], ["t", "u"], []]);
  });
  it("blocks when active", () => {
    expect([blocks("k", { mine: ["k:OP14-044"] }), blocks("k", { mine: ["k:OP14-044!"] })]).toEqual([true, false]);
  });
});

describe("OP14-048 Shiryu", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP14-048", `h:${C2}`, `i:${C3}`], mine: [`m:${C3}`], theirs: [`a:P-041`, `b:${C3}`], ...t });
    play(g, "k");
    return g;
  };
  it("returns an opposing Character of any cost, then empties our hand", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["a"], ["b"], [], ["h", "i"]]);
  });
  it("empties our hand even when nobody is returned", () => {
    const g = go();
    decline(g);
    expect([board(g, "p2"), hand(g, "p1")]).toEqual([["a", "b"], []]);
    expect(hand(go({ theirs: [] }), "p1")).toEqual([]);
  });
  it("returns one with an empty hand too", () => {
    const g = go({ hand: ["k:OP14-048"] });
    take(g, "b");
    expect([hand(g, "p2"), trash(g, "p1")]).toEqual([["b"], []]);
  });
});

describe("OP14-052 Hannyabal", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP14-052", `h1:${C2}`, `h2:${C3}`, `h3:${C4}`, "six:ST30-010", "seven:OP16-032", "ev:OP16-058"], ...t });
    play(g, "k");
    return g;
  };
  it("trashes three cards to play one of its type with cost 6 or less", () => {
    const g = go();
    accept(g);
    pick(g, "h1", "h2", "h3");
    expect([sorted(trash(g, "p1")), targets(g)]).toEqual([["h1", "h2", "h3"], ["six"]]);
    take(g, "six");
    expect([board(g, "p1"), isRested(g, "p1", "six"), active(g, "p1"), sorted(hand(g, "p1"))]).toEqual([["k", "six"], false, 5, ["ev", "seven"]]);
  });
  it("may play nobody after paying, or not pay", () => {
    const g = go();
    accept(g);
    pick(g, "h1", "h2", "h3");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([["k"], 3]);
    const h = go();
    decline(h);
    expect([offers(h), hand(h, "p1").length]).toEqual([[], 6]);
  });
  it("needs three cards to trash", () => {
    const g = go({ hand: ["k:OP14-052", `h1:${C2}`, "six:ST30-010"] });
    expect([offers(g), hand(g, "p1").length]).toEqual([[], 2]);
  });
  it("can trash even with nobody to play", () => {
    const g = go({ hand: ["k:OP14-052", ...same(4, "h", C3)] });
    expect(offers(g).length).toBeGreaterThan(0);
  });
  it("blocks when active", () => {
    expect([blocks("k", { mine: ["k:OP14-052"] }), blocks("k", { mine: ["k:OP14-052!"] })]).toEqual([true, false]);
  });
});

describe("OP14-053 Vista", () => {
  const ACE = "OP13-002"; // Leader with 6000
  const go = (t: Table = {}) => set({ turn: "p2", lead: ACE, mine: ["k:OP14-053"], ...t });
  it("has the base power of the Leader in the opposing turn, with seven cards or less in hand", () => {
    expect([0, 7, 8].map((n) => pw(go({ hand: same(n, "h") }), "k"))).toEqual([6000, 6000, 4000]);
  });
  it("keeps its own in our turn", () => {
    expect(pw(set({ lead: ACE, mine: ["k:OP14-053"] }), "k")).toBe(4000);
  });
  it("copies the base power, not the current one", () => {
    const g = go({ lead: "ST30-001", mine: ["k:OP14-053", `b:${C5}`] });
    expect([pw(g, ME), pw(g, "k")]).toEqual([4000, 6000]);
  });
  it("follows a base power changed by an effect", () => {
    const g = set({ hand: ["g:OP17-043"], mine: ["k:OP14-053"] });
    play(g, "g");
    expect([pw(g, ME), pw(g, "k")]).toEqual([6000, 4000]);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(6000);
  });
  it("is K.O.'d as a Character with that base power", () => {
    const g = blast("k", { lead: ACE, mine: ["k:OP14-053"], don: { active: 1, leader: 1 } });
    accept(g);
    expect([trash(g, "p1"), hand(g, "p1").length]).toEqual([["k"], 1]);
  });
  it("blocks when active, with the copied power", () => {
    const g = go({ theirs: [`a:${C3}`] });
    attack(g, "a", ME);
    block(g, "k");
    settle(g);
    expect([stay(g, "k"), life(g, "p1").length]).toEqual([true, 3]);
    expect(blocks("k", { mine: ["k:OP14-053!"] })).toBe(false);
  });
});

const TEN = "P-041"; // cost 10

describe("OP14-059 Please Take Me with You!!", () => {
  const go = (n: number, lead = "OP14-040") => {
    const g = set({ lead, hand: ["e:OP14-059", ...same(n, "h")] });
    if (canPlay(g, "e")) play(g, "e");
    finish(g);
    return hand(g, "p1").filter((x) => x !== "e").length;
  };
  it("draws two under a Leader of that name with two other cards or less in hand", () => {
    expect([go(0), go(2), go(3)]).toEqual([2, 4, 3]);
  });
  it("draws nothing under another Leader", () => {
    expect(go(0, "FIX-LEADER-R")).toBe(0);
  });
  const t = { mine: [`m:${C4}`, `n:${C5}`], theirs: [`a:${C4}`, `b:${C5}`, `c:${base}`] };
  const side = (which: string) => {
    const g = hit("OP14-059", t);
    trigger(g);
    pick(g, which);
    return g;
  };
  it("[Trigger]: returns a Character of cost 4 or less of either side", () => {
    const g = side("theirs");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), offers(g)]).toEqual([["a"], ["b", "c"], []]);
    const h = side("own");
    pick(h, "m");
    expect([hand(h, "p1"), board(h, "p1"), board(h, "p2").length]).toEqual([["m"], ["n"], 3]);
  });
  it("[Trigger]: may return nobody", () => {
    const g = side("none");
    finish(g);
    expect([board(g, "p1").length, board(g, "p2").length, trash(g, "p1")]).toEqual([2, 3, ["t"]]);
  });
});

describe("OP14-062 Gladius", () => {
  const t = { mine: ["k:OP14-062"], theirs: [`a:${C4}`, `b:${C5}`], don: { active: 2 } };
  it("K.O.'d by an effect, returns a DON!! to K.O. one with 6000 base power or less", () => {
    const g = blast("k", t);
    spend(g);
    take(g, "ko");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([trash(g, "p2").includes("a"), stay(g, "b", "p2"), onField(g), offers(g)]).toEqual([true, true, 1, []]);
  });
  it("can rest it instead", () => {
    const g = blast("k", t);
    spend(g);
    take(g, "rest");
    pick(g, "a");
    expect([stay(g, "a", "p2"), ready(g, "a"), ready(g, "b")]).toEqual([true, false, true]);
  });
  it("works after a lost battle and in our own turn, and looks at the base power", () => {
    const g = set({ ...t, turn: "p2", mine: ["k:OP14-062!"], foeDon: { on: { a: 2 } } });
    strike(g, "a", "k");
    spend(g);
    take(g, "ko");
    pick(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    const h = parry("k", t);
    spend(h);
    take(h, "ko");
    pick(h, "a");
    expect(trash(h, "p2")).toContain("a");
  });
  it("may not pay, or choose nobody", () => {
    const g = blast("k", t);
    decline(g);
    expect([offers(g), onField(g), stay(g, "a", "p2")]).toEqual([[], 2, true]);
    const h = blast("k", t);
    spend(h);
    take(h, "ko");
    decline(h);
    expect([onField(h), stay(h, "a", "p2")]).toEqual([1, true]);
  });
  it("needs a DON!!", () => {
    const g = blast("k", { ...t, don: {} });
    expect([offers(g), stay(g, "a", "p2")]).toEqual([[], true]);
  });
});

describe("OP14-064 Giolla", () => {
  const ZERO = "OP13-006"; // power 0
  const t = { mine: ["k:OP14-064"], theirs: [`a:${ZERO}`, `b:${base}`], don: { active: 2 } };
  it("K.O.'d, adds a rested DON!! and K.O.s one with a base power of 0", () => {
    const g = blast("k", t);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), targets(g)]).toEqual([2, 1, ["a"]]);
    take(g, "a");
    expect([stay(g, "a", "p2"), offers(g)]).toEqual([false, []]);
  });
  it("may add none and still K.O., or K.O. nobody", () => {
    const g = blast("k", t);
    howMany(g, 0);
    pick(g, "a");
    expect([onField(g), stay(g, "a", "p2")]).toEqual([2, false]);
    const h = blast("k", t);
    howMany(h, 1);
    decline(h);
    expect([onField(h), stay(h, "a", "p2")]).toEqual([3, true]);
  });
  it("looks at the base power, in battle too", () => {
    const g = set({ ...t, turn: "p2", mine: ["k:OP14-064!"], foeDon: { on: { a: 2 } } });
    strike(g, "a", "k");
    howMany(g, 1);
    expect([pw(g, "a", "p2"), targets(g)]).toEqual([2000, ["a"]]);
    const h = set({ ...t, theirs: [`b:${base}`], hand: ["w:OP13-020"], don: { active: 5 }, foeHand: [`p:${PARRY}`] });
    play(h, "w");
    pick(h, "b");
    expect(pw(h, "b", "p2")).toBeLessThanOrEqual(0);
    attack(h, ME, FOE);
    toCounter(h);
    counterEvent(h, "p");
    pick(h, "k");
    howMany(h, 1);
    expect([trash(h, "p1").includes("k"), targets(h)]).toEqual([true, []]);
  });
  it("K.O.s even with an empty DON!! deck", () => {
    const g = blast("k", { ...t, don: { active: 10 } });
    pick(g, "a");
    expect([onField(g), stay(g, "a", "p2")]).toEqual([10, false]);
  });
});

describe("OP14-070 Buffalo", () => {
  const t = { mine: ["k:OP14-070"], don: { active: 2 } };
  it("rested by the effect of an opposing Character, returns a DON!! to stand up", () => {
    const g = foePlays("EB01-015", "k", t);
    expect(isRested(g, "p1", "k")).toBe(true);
    spend(g);
    expect([isRested(g, "p1", "k"), onField(g), offers(g)]).toEqual([false, 1, []]);
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("does so in our own turn too", () => {
    const g = set({ ...t, theirs: ["d:OP05-029"] });
    attack(g, ME, FOE);
    accept(g);
    pick(g, "k");
    expect([isRested(g, "p1", "k"), g.player]).toEqual([true, "p1"]);
    spend(g);
    expect([isRested(g, "p1", "k"), onField(g)]).toEqual([false, 1]);
  });
  it("may stay rested", () => {
    const g = foePlays("EB01-015", "k", t);
    decline(g);
    expect([isRested(g, "p1", "k"), onField(g), offers(g)]).toEqual([true, 2, []]);
  });
  it("needs a DON!!", () => {
    const g = foePlays("EB01-015", "k", { ...t, don: {} });
    expect([isRested(g, "p1", "k"), offers(g)]).toEqual([true, []]);
  });
  it("does nothing when rested by an opposing Event or Leader", () => {
    const g = foePlays("OP13-038", "k", t);
    expect([isRested(g, "p1", "k"), offers(g)]).toEqual([true, []]);
    const h = set({ ...t, turn: "p2", foe: "OP06-021" });
    activate(h, FOE);
    pick(h, offers(h)[0]!);
    pick(h, "k");
    expect([isRested(h, "p1", "k"), offers(h), h.player]).toEqual([true, [], "p2"]);
  });
  it("does nothing when it blocks, attacks or pays a cost of ours", () => {
    const g = set({ ...t, turn: "p2" });
    attack(g, FOE, ME);
    block(g, "k");
    expect([isRested(g, "p1", "k"), offers(g), onField(g)]).toEqual([true, [], 2]);
    const h = set(t);
    attack(h, "k", FOE);
    expect(offers(h)).toEqual([]);
    expect(offers(tire("k", t))).toEqual([]);
  });
});

describe("OP14-075 Lao.G", () => {
  const t = { mine: ["k:OP14-075", `m:${C3}`], theirs: [`a:${C4}`], don: { active: 2 } };
  it("K.O.'d, adds a rested DON!!, then takes 2000 from an opposing Character for the turn", () => {
    const g = blast("k", t);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), targets(g)]).toEqual([2, 1, ["a"]]);
    take(g, "a");
    expect([pw(g, "a", "p2"), offers(g)]).toEqual([4000, []]);
    untilTurn(g, 13);
    expect(pw(g, "a", "p2")).toBe(6000);
  });
  it("works after a lost battle", () => {
    const g = set({ ...t, turn: "p2", mine: ["k:OP14-075!"] });
    strike(g, "a", "k");
    howMany(g, 1);
    pick(g, "a");
    expect([onField(g), pw(g, "a", "p2")]).toEqual([3, 4000]);
  });
  it("may add none, and may weaken nobody", () => {
    const g = blast("k", t);
    howMany(g, 0);
    take(g, "a");
    expect([onField(g), pw(g, "a", "p2")]).toEqual([2, 4000]);
    const h = blast("k", t);
    howMany(h, 1);
    decline(h);
    expect([onField(h), pw(h, "a", "p2")]).toEqual([3, 6000]);
  });
  it("weakens even with an empty DON!! deck", () => {
    const g = blast("k", { ...t, don: { active: 10 } });
    pick(g, "a");
    expect(pw(g, "a", "p2")).toBe(4000);
  });
});

describe("OP14-082 Oinkchuck", () => {
  const PIRATE = "OP06-094"; // Thriller Bark Pirates, cost 4, power 6000
  const t = { mine: ["k:OP14-082", `m:${PIRATE}`, "n:OP06-085", `x:${C3}`], theirs: [`a:${PIRATE}`] };
  const costs = (g: Game) => [...["m", "n", "x"].map((i) => cost(g.state, "p1", i)), cost(g.state, "p2", "a")];
  it("K.O.'d in the opposing turn, adds 4 to the cost of our Characters of that type for that turn", () => {
    const g = blast("k", t);
    expect([costs(g), offers(g)]).toEqual([[8, 6, 3, 4], []]);
    untilTurn(g, 13);
    expect(costs(g)).toEqual([4, 2, 3, 4]);
  });
  it("K.O.'d in our turn, lasts through the opposing one", () => {
    const g = parry("k", t);
    expect(costs(g)).toEqual([8, 6, 3, 4]);
    settle(g);
    untilTurn(g, 12);
    expect(costs(g)).toEqual([8, 6, 3, 4]);
    untilTurn(g, 13);
    expect(costs(g)).toEqual([4, 2, 3, 4]);
  });
  it("adds nothing to one played afterwards", () => {
    const g = parry("k", { ...t, hand: [`late:${PIRATE}`] });
    settle(g);
    play(g, "late");
    expect([cost(g.state, "p1", "late"), cost(g.state, "p1", "m")]).toEqual([4, 8]);
  });
  const bin = ["x:OP06-085", `y:${PIRATE}`, `z:${C2}`, "w:OP14-102"];
  it("[Trigger]: chooses one of that type with cost 2 or less from the trash", () => {
    expect(triggerTargets(hit("OP14-082", { trash: bin }))).toEqual(["w", "x"]);
  });
  it("[Trigger]: plays it rested", () => {
    const g = hit("OP14-082", { trash: bin });
    triggerTargets(g);
    triggerOn(g, "x");
    expect([board(g, "p1"), isRested(g, "p1", "x"), sorted(trash(g, "p1"))]).toEqual([["x"], true, ["t", "w", "y", "z"]]);
  });
  it("[Trigger]: may play nobody, and cannot play itself", () => {
    const g = hit("OP14-082", { trash: bin });
    trigger(g);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    const h = hit("OP14-082");
    if (canTrigger(h)) trigger(h);
    finish(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP14-098 Crescent Cutlass", () => {
  const WORK = "ST38-014"; // Baroque Works, cost 4
  const go = (t: Table = {}, ...before: string[]) => {
    const g = set({ hand: ["e:OP14-098", `late:${WORK}`, "hina:ST06-008"], mine: [`m:${WORK}`, "n:ST30-013", `x:${C3}`], theirs: [`a:${C4}`, `f:${WORK}`], ...t });
    if (before.length > 0) {
      play(g, "hina");
      pick(g, ...before);
    }
    if (canPlay(g, "e")) play(g, "e");
    finish(g);
    return g;
  };
  const costs = (g: Game) => [...["m", "x"].map((i) => cost(g.state, "p1", i)), cost(g.state, "p2", "f")];
  const at = (z: string) => ({ theirs: [`a:${z}`, `f:${WORK}`] });
  it("with a Character of cost 8 or more, on either side, adds 3 to our Baroque Works", () => {
    expect(costs(go(at(C8)))).toEqual([7, 3, 4]);
    expect(costs(go(at(TEN)))).toEqual([7, 3, 4]);
    expect(costs(go({ mine: [`m:${WORK}`, `x:${C3}`, `z:${C8}`] }))).toEqual([7, 3, 4]);
  });
  it("reaches the former members", () => {
    expect(cost(go(at(C8)).state, "p1", "n")).toBe(7);
  });
  it("with a Character of cost 0 too", () => {
    const g = go({}, "a");
    expect([cost(g.state, "p2", "a"), costs(g)]).toEqual([0, [7, 3, 4]]);
  });
  it("counts a cost raised to 8", () => {
    expect(costs(go({ lead: REBEL, mine: [`m:${WORK}`, `x:${C3}`, "z:OP13-081"] }))).toEqual([7, 3, 4]);
  });
  it("adds nothing with costs from 1 to 7 only", () => {
    expect(costs(go({ theirs: [`a:${C7}`, `f:${WORK}`, `b:${base}`] }))).toEqual([4, 3, 4]);
  });
  it("lasts through the opposing turn, and skips a Character played afterwards", () => {
    const g = go(at(C8));
    play(g, "late");
    expect(cost(g.state, "p1", "late")).toBe(4);
    untilTurn(g, 12);
    expect(costs(g)).toEqual([7, 3, 4]);
    untilTurn(g, 13);
    expect(costs(g)).toEqual([4, 3, 4]);
  });
  it("[Counter]: gives the Leader 3000 for the battle, whatever the costs", () => {
    const g = set({ turn: "p2", hand: ["e:OP14-098"], mine: [`x:${C3}!`] });
    attack(g, FOE, "x");
    toCounter(g);
    counterEvent(g, "e");
    finish(g);
    expect([defense(g), pw(g, ME)]).toEqual([5000, 8000]);
    const h = set({ turn: "p2", hand: ["e:OP14-098"] });
    attack(h, FOE, ME);
    toCounter(h);
    counterEvent(h, "e");
    finish(h);
    expect(defense(h)).toBe(8000);
    settle(h);
    expect([pw(h, ME), life(h, "p1").length]).toEqual([5000, 3]);
  });
});

describe("OP14-116 Salamander", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`m:${C3}`], hand: ["e:OP14-116", "a:OP08-048", "b:OP07-043", "five:OP08-046", `x:${C2}`], ...t });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 2000 to one of our cards for the battle, then plays one of either type with cost 4 or less", () => {
    const g = go();
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect([defense(g), targets(g)]).toEqual([7000, ["a", "b"]]);
    take(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a"), active(g, "p1"), offers(g)]).toEqual([["m", "a"], false, 6, []]);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("can choose a Character, or nobody, and still play one", () => {
    const g = go();
    take(g, "m");
    expect([pw(g, "m"), defense(g)]).toEqual([7000, 5000]);
    take(g, "b");
    expect(board(g, "p1")).toContain("b");
    const h = go();
    decline(h);
    pick(h, "a");
    expect([defense(h), board(h, "p1")]).toEqual([5000, ["m", "a"]]);
  });
  it("may play nobody", () => {
    const g = go();
    take(g, ME);
    decline(g);
    expect([board(g, "p1"), defense(g)]).toEqual([["m"], 7000]);
  });
  it("[Trigger]: draws a card", () => {
    const g = hit("OP14-116");
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["p1-deck-1"], ["t"]]);
  });
});

describe("OP14-119 Dracule Mihawk", () => {
  const NINE = "OP14-112"; // cost 9
  const t = { mine: ["k:OP14-119"], theirs: [`a:${C3}`, `b:${NINE}`, `w:${GUARD}`, `z:${TEN}`] };
  it("attacking, forbids an opposing Character of cost 9 or less to be rested until the opposing turn is over", () => {
    const g = set(t);
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["a", "b", "w"]);
    take(g, "a");
    settle(g);
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b"), canAttack(g, FOE)]).toEqual([false, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("stops a [Blocker] at once", () => {
    const g = set(t);
    attack(g, "k", FOE);
    take(g, "w");
    expect(canBlock(g, "w")).toBe(false);
    const h = set(t);
    attack(h, "k", FOE);
    decline(h);
    expect(canBlock(h, "w")).toBe(true);
  });
  it("works when rested to pay a cost, or by an opposing effect", () => {
    for (const g of [tire("k", t), haul("k", t)]) {
      pick(g, "a");
      settle(g);
      untilTurn(g, 12);
      expect(canAttack(g, "a")).toBe(false);
    }
  });
  const defend = (over: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP14-119", `m:${C3}`], theirs: [`a:${C3}`], hand: [`h1:${base}`, `h2:${C2}`], ...over });
    attack(g, FOE, ME);
    return g;
  };
  it("attacked, trashes a card for 2000 on one of our cards, once per turn", () => {
    const g = defend();
    accept(g);
    pick(g, "h2");
    expect([trash(g, "p1"), targets(g)]).toEqual([["h2"], ["k", "m", ME]]);
    take(g, ME);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
    attack(g, "a", ME);
    expect(offers(g)).toEqual([]);
  });
  it("may refuse, or choose nobody", () => {
    const g = defend();
    decline(g);
    expect([offers(g), hand(g, "p1").length]).toEqual([[], 2]);
    const h = defend();
    accept(h);
    pick(h, "h1");
    decline(h);
    expect([defense(h), hand(h, "p1")]).toEqual([5000, ["h2"]]);
  });
  it("needs a card in hand", () => {
    expect(offers(defend({ hand: [] }))).toEqual([]);
  });
});

describe("OP15-004 Sea Cat", () => {
  /** Our Leader attacks and loses 5000 for the turn to a [Counter]; then the card is played. */
  const go = (boost: number, t: Table = {}) => {
    const g = set({ foe: "EB03-001", hand: ["k:OP15-004"], mine: [`m:${C3}`], theirs: [`a:${C3}`, `b:${C4}`], foeHand: ["e:OP18-020"], ...t });
    attack(g, ME, FOE);
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    settle(g);
    for (let i = 0; i < boost; i += 1) g.play({ type: "attach-don", targetInstanceId: ME });
    play(g, "k");
    return g;
  };
  it("with a Leader at 0 power, takes 3000 from an opposing Character for the turn", () => {
    const g = go(0);
    expect([pw(g, ME), targets(g)]).toEqual([0, ["a", "b"]]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), offers(g)]).toEqual([2000, 6000, []]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("may choose nobody", () => {
    const g = go(0);
    decline(g);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("works with a Leader below 0", () => {
    const g = go(0, { lead: "OP13-004", life: 5 });
    expect([pw(g, ME), targets(g)]).toEqual([-1000, ["a", "b"]]);
  });
  it("does nothing with a Leader at 1000 or more", () => {
    const g = go(1);
    expect([pw(g, ME), offers(g)]).toEqual([1000, []]);
    const h = set({ hand: ["k:OP15-004"], theirs: [`a:${C3}`] });
    play(h, "k");
    expect(offers(h)).toEqual([]);
  });
});

describe("OP15-018 Mohji", () => {
  const P3 = "EB01-005"; // power 3000
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP15-018"], theirs: [`a:${P3}`, `b:${P3}`, `c:${C2}`, `d:${base}`], foeDon: { active: 1, on: { a: 1, c: 1, d: 2 } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("K.O.s an opposing Character with 3000 power or less that has a DON!! given", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect([board(g, "p2"), offers(g)]).toEqual([["b", "c", "d"], []]);
    expect([rested(g, "p2"), onField(g, "p2")]).toEqual([1, 5]);
  });
  it("may K.O. nobody", () => {
    const g = go();
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it("asks nothing without a given DON!!, nor on another attack", () => {
    expect(offers(go({ foeDon: { active: 5 } }))).toEqual([]);
    expect(offers(go({ foeDon: { leader: 5 } }))).toEqual([]);
    const g = set({ mine: ["k:OP15-018"], theirs: [`a:${P3}`], foeDon: { on: { a: 1 } } });
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP15-029 Bartholomew Kuma", () => {
  const go = () => {
    const g = set({ hand: ["k:OP15-029"], mine: [`m:${C3}`], theirs: [`a:${C5}`, `b:${C6}`, `w:${GUARD}`] });
    play(g, "k");
    return g;
  };
  it("forbids an opposing Character of cost 5 or less to be rested until the opposing turn is over", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "w"]);
    take(g, "a");
    expect(offers(g)).toEqual([]);
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b"), canAttack(g, "w")]).toEqual([false, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("also stops an effect whose cost rests that Character, and our own effects", () => {
    const g = set({ hand: ["k:OP15-029", "r:EB05-012"], theirs: ["q:ST12-002"] });
    play(g, "k");
    take(g, "q");
    play(g, "r");
    pick(g, "q");
    expect(ready(g, "q")).toBe(true);
    untilTurn(g, 12);
    expect(canActivate(g, "q")).toBe(false);
  });
  it("stops a [Blocker]", () => {
    const g = go();
    take(g, "w");
    attack(g, "m", FOE);
    expect(canBlock(g, "w")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = go();
    decline(g);
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(true);
  });
});

describe("OP15-031 Purinpurin", () => {
  const go = (t: Table = {}, ...picks: string[]) => {
    const g = set({ hand: ["k:OP15-031", "hina:ST06-008"], theirs: [`a:${C2}!`, `b:${C2}!`, `c:${C2}`, `d:${base}!`], foeDon: { active: 1, on: { a: 2, b: 1, c: 2, d: 2 } }, ...t });
    if (picks.length > 0) {
      play(g, "hina");
      pick(g, ...picks);
    }
    play(g, "k");
    return g;
  };
  it("K.O.s a rested opposing Character whose cost is the number of DON!! given to it", () => {
    const g = go();
    pick(g, "a");
    expect([board(g, "p2"), offers(g), rested(g, "p2")]).toEqual([["b", "c", "d"], [], 2]);
  });
  it("spares one with fewer or more, and an active one", () => {
    for (const id of ["b", "c", "d"]) {
      const g = go();
      pick(g, id);
      finish(g);
      expect(board(g, "p2")).toHaveLength(4);
    }
    expect(targets(go())).not.toContain("c");
  });
  it("counts cost 0 without a given DON!!", () => {
    const g = go({ theirs: [`a:${C4}!`], foeDon: { active: 3 } }, "a");
    expect(cost(g.state, "p2", "a")).toBe(0);
    pick(g, "a");
    expect(board(g, "p2")).toEqual([]);
  });
  it("may choose nobody", () => {
    const g = go();
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
});

describe("OP15-033 Hody Jones", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP11-021", tired: true, hand: ["k:OP15-033"], ...t });
    play(g, "k");
    expect(canDecline(g)).toBe(false);
    pick(g, "p1-life-1");
    return g;
  };
  const up = (g: Game) => !g.state.players.p1.leaderRested;
  it("sets a rested Fish-Man Leader active, then takes the top Life card", () => {
    const g = go();
    expect([up(g), hand(g, "p1"), life(g, "p1").length, offers(g)]).toEqual([true, ["p1-life-1"], 2, []]);
    expect(canAttack(g, ME)).toBe(true);
  });
  it("sets it active without Life cards", () => {
    const g = go({ life: 0 });
    expect([up(g), hand(g, "p1")]).toEqual([true, []]);
  });
  it("takes the Life card even if the Leader is already active", () => {
    const g = go({ tired: false });
    expect([up(g), life(g, "p1").length]).toEqual([true, 2]);
  });
  it("leaves another Leader rested, even one of a similar type, and still takes the Life card", () => {
    for (const lead of [NOVA, "OP11-022"]) {
      const g = go({ lead });
      expect([up(g), life(g, "p1").length, hand(g, "p1").length]).toEqual([false, 2, 1]);
    }
  });
});

describe("OP15-034 Yorki", () => {
  const BROOK = "OP15-022"; // Leader Brook
  const t = { lead: BROOK, hand: ["k:OP15-034"], mine: ["b:ST14-010", `m:${C3}`], theirs: ["f:ST14-010"] };
  const go = (over: Table = {}) => {
    const g = set({ ...t, ...over });
    play(g, "k");
    return g;
  };
  it("gives 2000 to one of our cards of that name, Leader or Character, for the turn", () => {
    const g = go();
    expect(targets(g)).toEqual(["b", ME]);
    take(g, ME);
    expect([pw(g, ME), pw(g, "b")]).toEqual([7000, 7000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
    const h = go();
    take(h, "b");
    expect([pw(h, ME), pw(h, "b")]).toEqual([5000, 9000]);
  });
  it("may choose nobody, and asks nothing without that name", () => {
    const g = go();
    decline(g);
    expect([pw(g, ME), pw(g, "b")]).toEqual([5000, 7000]);
    expect(offers(go({ lead: NOVA, mine: [`m:${C3}`] }))).toEqual([]);
  });
  it("does nothing when played in the opposing turn", () => {
    const g = blast("v", { ...t, mine: ["v:ST37-013", ...t.mine] });
    pick(g, "k");
    expect([board(g, "p1"), offers(g), pw(g, "b"), pw(g, ME)]).toEqual([["b", "m", "k"], [], 7000, 5000]);
  });
});

describe("OP15-043 Kelly Funk", () => {
  const go = (list: string[]) => {
    const g = set({ hand: ["k:OP15-043", ...list], don: { active: 3 } });
    play(g, "k");
    return g;
  };
  it("plays its partner from the hand", () => {
    const g = go(["b:OP15-050", "c:OP15-043", `x:${C2}`]);
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect([board(g, "p1"), isRested(g, "p1", "b"), pw(g, "b"), hand(g, "p1").length]).toEqual([["k", "b"], false, 6000, 2]);
  });
  it("may play nobody, and asks nothing without the partner", () => {
    const g = go(["b:OP15-050"]);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["b"]]);
    expect(offers(go([`x:${C2}`]))).toEqual([]);
  });
});

describe("OP15-044 Koala", () => {
  const top = ["a:OP15-055", `b:${C3}`, "c:OP12-098", "d:OP15-055"];
  const go = (t: Table = {}) => blast("k", { mine: ["k:OP15-044"], top, ...t });
  it("K.O.'d, takes a Dressrosa Event among three cards and orders the rest under the deck", () => {
    const g = go();
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([hand(g, "p1"), asksOrder(g)]).toEqual([["a"], true]);
    order(g, 1, 0);
    expect([deck(g, "p1").slice(-2), deck(g, "p1")[0]]).toEqual([["c", "b"], "d"]);
  });
  it("works after a lost battle", () => {
    const g = set({ turn: "p2", mine: ["k:OP15-044!"], top });
    strike(g, FOE, "k");
    pick(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("may take nothing, and leaves a Character of that type", () => {
    const g = go();
    decline(g);
    anyOrder(g);
    expect([hand(g, "p1"), sorted(deck(g, "p1").slice(-3))]).toEqual([[], ["a", "b", "c"]]);
    const h = go({ top: ["a:OP15-050", `b:${C3}`, "c:OP12-098"] });
    expect(targets(h).filter((x) => !x.startsWith("order"))).toEqual([]);
    finish(h);
    expect([hand(h, "p1"), sorted(deck(h, "p1").slice(-3))]).toEqual([[], ["a", "b", "c"]]);
  });
  it("blocks when active", () => {
    expect([blocks("k", { mine: ["k:OP15-044"] }), blocks("k", { mine: ["k:OP15-044!"] })]).toEqual([true, false]);
  });
});

describe("OP15-045 Sai", () => {
  const go = (list: string[]) => {
    const g = set({ hand: ["k:OP15-045", ...list] });
    play(g, "k");
    return g;
  };
  it("trashes an Event to draw two", () => {
    const g = go(["e:OP15-055", "f:OP12-098", `x:${C2}`, "s:OP13-022"]);
    accept(g);
    expect(targets(g)).toEqual(["e", "f"]);
    take(g, "f");
    expect([trash(g, "p1"), sorted(hand(g, "p1")), offers(g)]).toEqual([["f"], ["e", "p1-deck-1", "p1-deck-2", "s", "x"], []]);
  });
  it("may refuse, and asks nothing without an Event", () => {
    const g = go(["e:OP15-055"]);
    decline(g);
    expect([hand(g, "p1"), offers(g)]).toEqual([["e"], []]);
    expect(offers(go([`x:${C2}`, "s:OP13-022"]))).toEqual([]);
  });
  it("blocks when active", () => {
    expect([blocks("k", { mine: ["k:OP15-045"] }), blocks("k", { mine: ["k:OP15-045!"] })]).toEqual([true, false]);
  });
});

describe("OP15-050 Bobby Funk", () => {
  const at = (t: Table) => pw(set(t), "k");
  it("has 3000 more next to its partner, in both turns", () => {
    expect(at({ mine: ["k:OP15-050", "p:OP15-043!"] })).toBe(6000);
    expect(at({ turn: "p2", mine: ["k:OP15-050", "p:OP15-043"] })).toBe(6000);
  });
  it("has nothing more alone, or with the partner on the other side, in hand or in the trash", () => {
    expect(at({ mine: ["k:OP15-050", "p:OP15-050"], theirs: ["p2:OP15-043"], hand: ["h:OP15-043"], trash: ["t:OP15-043"] })).toBe(3000);
  });
  it("loses it when the partner leaves", () => {
    const g = blast("p", { mine: ["k:OP15-050", "p:OP15-043"] });
    expect(pw(g, "k")).toBe(3000);
  });
});

describe("OP15-059 Amazon", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP15-059"], theirs: [`a:${C3}`, `b:${C4}!`], foeDon: { active: 2, rested: 1 }, ...t });
    attack(g, FOE, ME);
    return g;
  };
  it("rests, and an opponent who returns no DON!! sees one card lose 2000 for the turn", () => {
    const g = go();
    accept(g);
    expect([isRested(g, "p1", "k"), g.player]).toEqual([true, "p2"]);
    take(g, "take-debuff");
    expect([g.player, targets(g)]).toEqual(["p1", ["a", "b", FOE]]);
    take(g, FOE);
    expect([pw(g, FOE, "p2"), onField(g, "p2")]).toEqual([3000, 3]);
    settle(g);
    expect([life(g, "p1").length, pw(g, FOE, "p2")]).toEqual([3, 3000]);
    untilTurn(g, 13);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("does no more when the opponent returns a DON!!", () => {
    const g = go({ foeDon: { active: 2 } });
    accept(g);
    take(g, "return-don");
    pay(g, 1);
    expect([active(g, "p2"), offers(g), pw(g, FOE, "p2")]).toEqual([1, [], 5000]);
  });
  it("lets the opponent return an active DON!! only", () => {
    const g = go();
    accept(g);
    take(g, "return-don");
    expect(offers(g).filter((x) => x.includes("rested"))).toEqual([]);
    pay(g, 1, "active");
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([1, 1]);
  });
  it("weakens one when the opponent has no active DON!!", () => {
    const g = go({ foeDon: { rested: 3 } });
    accept(g);
    expect(offers(g)).not.toContain("return-don");
    pick(g, "take-debuff", "a");
    expect([pw(g, "a", "p2"), onField(g, "p2")]).toEqual([3000, 3]);
  });
  it("may refuse, or weaken nobody", () => {
    const g = go();
    decline(g);
    expect([isRested(g, "p1", "k"), offers(g)]).toEqual([false, []]);
    const h = go();
    accept(h);
    take(h, "take-debuff");
    decline(h);
    expect([pw(h, FOE, "p2"), pw(h, "a", "p2")]).toEqual([5000, 5000]);
  });
  it("needs to be active", () => {
    expect(offers(go({ mine: ["k:OP15-059!"] }))).toEqual([]);
  });
});
