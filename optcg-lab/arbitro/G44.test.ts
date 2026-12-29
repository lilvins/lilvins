// Referee tests, group G44: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canDecline, canPlay, canTrigger, cards, choose, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
const stay = (g: Game, id: string, p: PlayerId = "p1") => board(g, p).includes(id);

/** Applies the replacement on offer, or lets it happen. */
const isSave = (a: LegalAction) => a.type === "resolve-effect" && (a.optionId.startsWith("replace") || a.summary.includes(" to save "));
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
/** p2's turn: it plays this card, whose effect is aimed at one of ours when that is offered. */
const foePlays = (number: string, id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`foe:${number}`, ...(t.foeHand ?? [])] });
  play(g, "foe");
  accept(g);
  pick(g, id);
  return g;
};

const C10 = "P-041"; // cost 10, power 12000
const BIG = "OP05-044"; // cost 8, power 10000
const TRIG = "ST29-013"; // cost 5, power 6000, nothing but a [Trigger]
const hands = (g: Game, p: PlayerId = "p1") => hand(g, p).length;
/** p1 plays k from its hand and answers yes to an optional cost. */
const cast = (number: string, t: Table = {}) => {
  const g = set({ ...t, hand: [`k:${number}`, ...(t.hand ?? [])] });
  play(g, "k");
  return g;
};
/** p2 attacks p1's Leader with its own, up to the answers of p1. */
const raid = (t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return g;
};

describe("OP16-083 Kouzuki Oden", () => {
  it("blocks", () => {
    expect(blocks("k", { mine: ["k:OP16-083"] })).toBe(true);
    expect(blocks("k", { mine: ["k:OP16-083!"] })).toBe(false);
  });
  it("trashes a Character of cost 8 to draw 2", () => {
    const g = cast("OP16-083", { hand: [`a:${C8}`, `b:${C7}`, "e:OP18-117"] });
    accept(g);
    expect(targets(g).filter((x) => x !== "a")).toEqual([]);
    choose(g, "a");
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(hands(g)).toBe(4);
  });
  it("draws nothing without such a Character: cost 7, or an Event of cost 10", () => {
    const g = cast("OP16-083", { hand: [`b:${C7}`, "e:OP18-117"] });
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(hand(g, "p1").sort()).toEqual(["b", "e"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("a hand card whose cost has dropped to 6 does not pay", () => {
    const g = cast("OP16-083", { hand: ["w:OP17-005"], theirs: [`b:${BIG}`] });
    accept(g);
    pick(g, "w");
    finish(g);
    expect(hand(g, "p1")).toEqual(["w"]);
    const h = cast("OP16-083", { hand: ["w:OP17-005"], theirs: [`b:${C7}`] });
    accept(h);
    choose(h, "w");
    expect([trash(h, "p1"), hands(h)]).toEqual([["w"], 2]);
  });
  it("may be declined", () => {
    const g = cast("OP16-083", { hand: [`a:${C8}`] });
    expect(canDecline(g)).toBe(true);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
});

describe("OP16-093 Bartholomew Kuma", () => {
  const top = [`x:${C3}`, `y:${C4}`];
  const kuma = { top, hand: [`a:${C5}`, `b:${C6}`], mine: [`m:${C2}`], theirs: [`f:${C2}`] };
  it("draws 2, trashes 2 of one's choice, then gives a rested DON!!", () => {
    const g = cast("OP16-093", kuma);
    expect(targets(g)).toEqual(["a", "b", "x", "y"]);
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    take(g, "b");
    expect(sorted(hand(g, "p1"))).toEqual(["a", "y"]);
    expect(sorted(trash(g, "p1"))).toEqual(["b", "x"]);
    howMany(g, 1);
    expect(targets(g)).toEqual(["k", "m", ME].sort());
    take(g, "m");
    finish(g);
    expect([given(g, "m"), active(g, "p1"), rested(g, "p1")]).toEqual([1, 7, 2]);
  });
  it("trashes both drawn cards from an empty hand, and can give to the Leader", () => {
    const g = cast("OP16-093", { top });
    choose(g, "x", "y");
    expect(sorted(trash(g, "p1"))).toEqual(["x", "y"]);
    expect(hands(g)).toBe(0);
    howMany(g, 1);
    choose(g, ME);
    expect(given(g, ME)).toBe(1);
  });
  it("may give no DON!!", () => {
    const g = cast("OP16-093", { top });
    choose(g, "x", "y");
    expect(canDecline(g)).toBe(true);
    howMany(g, 0);
    finish(g);
    expect(rested(g, "p1")).toBe(3);
  });
});

describe("OP16-105 Gecko Moria", () => {
  const T = "OP16-105";
  const dead = ["a:OP06-081", "a2:OP14-100", "h:OP06-090", "p:ST12-005", "p5:OP14-033", `x:${C3}`];
  const pool = (life: number, t: Table = {}) => {
    const g = set({ trash: dead, ...t, life: [`t:${T}`, ...same(life)], turn: "p2" });
    strike(g, FOE, ME);
    if (canTrigger(g)) trigger(g);
    return g;
  };
  /** Answers with these cards wherever they are on offer, then declines the rest. */
  const wish = (g: Game, ...list: string[]) => {
    const seen = new Set<string>();
    for (let i = 0; i < 12 && offers(g).length > 0; i += 1) {
      targets(g).forEach((x) => seen.add(x));
      const next = list.find((x) => offers(g).includes(x) && !board(g, "p1").includes(x));
      if (next) take(g, next);
      else if (canDecline(g)) decline(g);
      else take(g, offers(g)[0]!);
    }
    return sorted([...seen]);
  };
  it("[Trigger] with 1 Life card left: plays one of each name", () => {
    const g = pool(1);
    const seen = wish(g, "a", "h", "p");
    expect(sorted(board(g, "p1"))).toEqual(["a", "h", "p"]);
    expect(seen).not.toContain("p5");
    expect(seen).not.toContain("x");
    expect(trash(g, "p1")).toContain("t");
  });
  it("also with 0 Life cards left, and any of the three can be left out", () => {
    const g = pool(0);
    wish(g, "h");
    expect(board(g, "p1")).toEqual(["h"]);
    const h = pool(0);
    wish(h);
    expect(board(h, "p1")).toEqual([]);
  });
  it("plays no second card of a name", () => {
    const g = pool(1);
    wish(g, "a2", "a", "p");
    expect(sorted(board(g, "p1"))).toEqual(["a2", "p"]);
  });
  it("does nothing with 2 Life cards left, nor from the hand", () => {
    const g = pool(2);
    wish(g, "a", "h", "p");
    expect(board(g, "p1")).toEqual([]);
    const h = pool(1, { trash: [], hand: ["a:OP06-081"] });
    wish(h, "a");
    expect(board(h, "p1")).toEqual([]);
  });
  it("does nothing when played from the hand", () => {
    const g = cast(T, { trash: dead, life: 1 });
    expect(offers(g)).toEqual([]);
    expect([board(g, "p1"), pw(g, "k")]).toEqual([["k"], 7000]);
  });
});

describe("OP17-010 Fossa", () => {
  const F = "OP17-010";
  const use = (g: Game) => {
    if (canActivate(g, "k")) activate(g, "k");
    accept(g);
    finish(g);
  };
  /** Its power now, and in the next turn its power and whether it blocks. */
  const after = (t: Table) => {
    const g = set({ mine: [`k:${F}`], ...t });
    use(g);
    const now = pw(g, "k");
    untilTurn(g, 12);
    attack(g, FOE, ME);
    return [now, pw(g, "k"), canBlock(g, "k")];
  };
  it("gains power and [Blocker] against a Character of 10000", () => {
    expect(after({ theirs: [`b:${BIG}`] })).toEqual([5000, 5000, true]);
    expect(after({ mine: [`k:${F}*`], theirs: [`b:${BIG}`] })).toEqual([5000, 5000, true]);
  });
  it("gains nothing at 9000, nor for one's own Character", () => {
    expect(after({ theirs: [`b:${C7}`] })).toEqual([3000, 3000, false]);
    expect(after({ mine: [`k:${F}`, `m:${BIG}`] })).toEqual([3000, 3000, false]);
  });
  it("gains nothing beside another of the name; an opposing one does not matter", () => {
    expect(after({ mine: [`k:${F}`, "o:OP13-047"], theirs: [`b:${BIG}`] })).toEqual([3000, 3000, false]);
    expect(after({ theirs: [`b:${BIG}`, "o:OP13-047"] })).toEqual([5000, 5000, true]);
  });
  it("looks at the present power", () => {
    const g = set({ mine: [`k:${F}`], theirs: [`b:${BIG}`], hand: ["e:ST21-017"] });
    play(g, "e");
    pick(g, "b");
    finish(g);
    use(g);
    expect(pw(g, "k")).toBe(3000);
  });
  it("works once per turn, and ends with the opponent's next turn", () => {
    const g = set({ mine: [`k:${F}`], theirs: [`b:${BIG}`] });
    use(g);
    use(g);
    expect(pw(g, "k")).toBe(5000);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 13);
    expect(pw(g, "k")).toBe(3000);
    expect(canActivate(g, "k")).toBe(true);
    untilTurn(g, 14);
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(false);
  });
  it("keeps the gain when the big Character shrinks", () => {
    const g = set({ mine: [`k:${F}`], theirs: [`b:${BIG}`], hand: ["e:ST21-017"] });
    use(g);
    play(g, "e");
    pick(g, "b");
    finish(g);
    expect(pw(g, "b", "p2")).toBe(5000);
    expect(pw(g, "k")).toBe(5000);
  });
});

describe("OP17-011 Blamenco", () => {
  const blam = (on: number, t: Table = {}) => set({ mine: ["k:OP17-011"], theirs: [`a:${C7}`, `b:${C3}!`], don: { active: 2, on: { k: on } }, ...t });
  it("attacking with two DON!!, takes 4000 from an opposing Character for the turn", () => {
    const g = blam(2, { mine: ["k:OP17-011", `m:${C3}`] });
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    settle(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([5000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(9000);
  });
  it("may choose none", () => {
    const g = blam(2);
    attack(g, "k", FOE);
    expect(canDecline(g)).toBe(true);
    decline(g);
    settle(g);
    expect(pw(g, "a", "p2")).toBe(9000);
  });
  it("does nothing with one DON!!", () => {
    const g = blam(1);
    attack(g, "k", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP17-030 Monkey.D.Luffy", () => {
  const L = "OP17-030";
  it("rests a DON!! for [Rush], this turn", () => {
    const g = cast(L);
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 5]);
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
  it("may decline, and cannot pay without a fifth DON!!", () => {
    const g = cast(L);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(active(g, "p1")).toBe(6);
    expect(canAttack(g, "k")).toBe(false);
    const h = cast(L, { don: { active: 4, rested: 2 } });
    expect(offers(h)).toEqual([]);
    expect(canAttack(h, "k")).toBe(false);
  });
  it("sets one DON!! active with 5 cards in hand, once per turn", () => {
    const g = set({ mine: [`k:${L}`], hand: same(5), don: { active: 1, rested: 3 } });
    activate(g, "k");
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), isRested(g, "p1", "k")]).toEqual([2, 2, false]);
    expect(canActivate(g, "k")).toBe(false);
    const h = set({ mine: [`k:${L}`], don: { active: 1, rested: 3 } });
    activate(h, "k");
    howMany(h, 0);
    finish(h);
    expect(active(h, "p1")).toBe(1);
    untilTurn(h, 13);
    expect(canActivate(h, "k")).toBe(true);
  });
  it("sets none active with 6 cards", () => {
    const g = set({ mine: [`k:${L}`], hand: same(6), don: { active: 1, rested: 3 } });
    if (canActivate(g, "k")) activate(g, "k");
    howMany(g, 1);
    expect(active(g, "p1")).toBe(1);
  });
});

describe("OP17-043 Ganzui", () => {
  const G = "OP17-043";
  const two = [`x:${base}`, `y:${C2}`, `z:${C3}`];
  it("sets the Leader's base power to 6000 until the opponent's turn ends", () => {
    const g = cast(G, { don: { active: 5, leader: 1 } });
    expect([pw(g, ME), pw(g, FOE, "p2")]).toEqual([7000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("leaves a base power of 7000 as it is", () => {
    const g = set({ mine: ["z:EB04-004"], hand: [`k:${G}`] });
    beat(g, "z", FOE);
    expect(pw(g, ME)).toBe(7000);
    play(g, "k");
    expect(pw(g, ME)).toBe(7000);
  });
  it("trashes 2 cards to survive a K.O. by an effect", () => {
    const g = blast("k", { mine: [`k:${G}`], hand: two });
    expect(canSave(g)).toBe(true);
    save(g);
    choose(g, "x", "z");
    expect([board(g, "p1"), hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["k"], ["y"], ["x", "z"]]);
  });
  it("in battle, against a return to the hand and one under the deck", () => {
    const g = set({ turn: "p2", mine: [`k:${G}!`], theirs: [`a:${C7}`], hand: two });
    strike(g, "a", "k");
    save(g);
    choose(g, "x", "y");
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["z"]]);
    for (const card of [BOUNCE, "OP06-077"]) {
      const h = foePlays(card, "k", { mine: [`k:${G}`], hand: two });
      save(h);
      choose(h, "x", "y");
      expect([board(h, "p1"), hand(h, "p1")]).toEqual([["k"], ["z"]]);
    }
  });
  it("against one's own effects too", () => {
    const g = set({ mine: [`k:${G}`], hand: ["e:OP18-057", ...two] });
    play(g, "e");
    accept(g);
    pick(g, "k");
    expect(canSave(g)).toBe(true);
    save(g);
    choose(g, "x", "y");
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["z"]]);
  });
  it("leaves when declined, or with a single card in hand", () => {
    const g = blast("k", { mine: [`k:${G}`], hand: two });
    fall(g);
    finish(g);
    expect([board(g, "p1"), hands(g)]).toEqual([[], 3]);
    const h = blast("k", { mine: [`k:${G}`], hand: ["x:FIX-001"] });
    expect(canSave(h)).toBe(false);
    expect([board(h, "p1"), hands(h)]).toEqual([[], 1]);
  });
  it("protects no other Character", () => {
    const g = blast("m", { mine: [`k:${G}`, `m:${C4}`], hand: two });
    expect(canSave(g)).toBe(false);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("does not resist making room for a sixth Character", () => {
    const g = set({ mine: [`k:${G}`, ...same(4)], hand: ["n:EB02-029", `x:${base}`, `y:${C2}`] });
    play(g, "n");
    pick(g, "k");
    expect(offers(g)).toEqual([]);
    expect([trash(g, "p1"), hands(g)]).toEqual([["k"], 2]);
  });
});

describe("OP17-047 Shiki", () => {
  const S = (mine: number, foe: string[], turn: PlayerId = "p1") => set({ turn, mine: ["k:OP17-047"], hand: same(mine), foeHand: foe });
  const foe = [`a:${C2}`, `b:${C3}`];
  it("with 2 cards at the end of the turn, the opponent chooses one to put under the deck", () => {
    const g = S(2, foe);
    g.pass();
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(false);
    take(g, "b");
    expect(deck(g, "p2").at(-1)).toBe("b");
    expect(hand(g, "p2")).not.toContain("b");
    expect(hand(g, "p2")).toContain("a");
  });
  it("not with 3 cards", () => {
    const g = S(3, foe);
    g.pass();
    expect(hand(g, "p2")).toEqual(expect.arrayContaining(["a", "b"]));
    expect(g.state.turn).toBe(12);
  });
  it("not at the end of the opponent's turn, nor from an empty hand", () => {
    const g = S(1, foe, "p2");
    g.pass();
    expect(g.state.turn).toBe(13);
    expect(sorted(hand(g, "p2"))).toEqual(["a", "b"]);
    const h = S(1, []);
    h.pass();
    expect(h.state.turn).toBe(12);
    expect(hands(h, "p2")).toBe(1);
  });
});

describe("OP17-057 Fullalead", () => {
  const X = "OP17-039"; // Rocks Pirates Leader
  const R = "OP17-041"; // Rocks Pirates, power 6000
  const full = { lead: X, stage: "OP17-057", mine: [`r:${R}`, "f:OP08-051", `m:${C3}`], hand: [`x:${base}`, `y:${C2}`] };
  it("rests and trashes a card: a Leader or Character of that type gains 1000 for the battle", () => {
    const g = raid(full);
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "x");
    expect(g.state.players.p1.stage?.rested).toBe(true);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(["f", "r", ME].sort());
    take(g, ME);
    expect(pw(g, ME)).toBe(6000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    expect(life(g, "p1").length).toBe(3);
  });
  it("can choose a Character that is not attacked", () => {
    const g = raid(full);
    accept(g);
    choose(g, "x");
    take(g, "r");
    expect([pw(g, "r"), pw(g, ME)]).toEqual([7000, 5000]);
    settle(g);
    expect(pw(g, "r")).toBe(6000);
  });
  it("does not help a Leader of another type", () => {
    const g = raid({ ...full, lead: undefined });
    accept(g);
    choose(g, "x");
    expect(targets(g)).toEqual(["f", "r"]);
  });
  it("is declined for free, and needs a card and an active Stage", () => {
    const g = raid(full);
    decline(g);
    expect([hands(g), g.state.players.p1.stage?.rested]).toEqual([2, false]);
    expect(offers(raid({ ...full, hand: [] }))).toEqual([]);
    expect(offers(raid({ ...full, stage: "OP17-057!" }))).toEqual([]);
  });
  it("does nothing on one's own attack", () => {
    const g = set({ ...full, lead: undefined });
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP17-059 Aramaki", () => {
  const A = "OP17-059";
  const foes = { theirs: [`a:${C2}`, `b:${base}`, `c:${C3}`], mine: [`m:${C2}`], top: [`x:${C5}`] };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${A}`] })).toBe(true);
  });
  it("returns a DON!! to draw 1 and K.O. two Characters of cost 2 or less", () => {
    const g = cast(A, foes);
    spend(g);
    expect(onField(g)).toBe(9);
    expect(hand(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    choose(g, "b");
    finish(g);
    expect([board(g, "p2"), sorted(board(g, "p1"))]).toEqual([["c"], ["k", "m"]]);
  });
  it("may K.O. one or none", () => {
    const g = cast(A, foes);
    spend(g);
    take(g, "b");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "c"]);
    const h = cast(A, foes);
    spend(h);
    decline(h);
    expect([board(h, "p2").length, hands(h)]).toEqual([3, 1]);
  });
  it("may be declined", () => {
    const g = cast(A, foes);
    decline(g);
    expect([onField(g), hands(g), board(g, "p2").length, offers(g)]).toEqual([10, 0, 3, []]);
  });
});

describe("OP17-066 Kurozumi Orochi", () => {
  const O = "OP17-066";
  const top = [`x:${C3}`, `y:${C4}`];
  const pay1 = (t: Table) => {
    const g = cast(O, { top, hand: [`a:${C2}`], ...t });
    spend(g);
    return g;
  };
  it("with a Character of cost 10: draws 2, trashes 1", () => {
    const g = pay1({ mine: [`m:${C10}`] });
    expect(targets(g)).toEqual(["a", "x", "y"]);
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect([onField(g), sorted(hand(g, "p1")), trash(g, "p1")]).toEqual([9, ["a", "y"], ["x"]]);
  });
  it("counts the raised cost", () => {
    const g = pay1({ mine: ["m:OP18-089"] });
    expect(targets(g)).toEqual(["a", "x", "y"]);
  });
  it("draws nothing with cost 9, or when only the opponent has a 10", () => {
    for (const t of [{ mine: ["m:OP08-079"] }, { theirs: [`m:${C10}`] }]) {
      const g = pay1(t);
      finish(g);
      expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["a"], []]);
    }
  });
  it("may be declined", () => {
    const g = cast(O, { top, mine: [`m:${C10}`] });
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([onField(g), hands(g)]).toEqual([10, 0]);
  });
});

describe("OP17-072 Black Maria", () => {
  const M = "OP17-072";
  const t = { mine: [`k:${M}`, `m:${C3}`], hand: [`x:${base}`, `y:${C2}`, `z:${C2}`], theirs: [`a:${C4}`] };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${M}`] })).toBe(true);
  });
  it("trashes a card: any own Leader or Character gains 1000 for the battle", () => {
    const g = raid(t);
    accept(g);
    choose(g, "y");
    expect(trash(g, "p1")).toEqual(["y"]);
    expect(targets(g)).toEqual(["k", "m", ME].sort());
    take(g, "m");
    expect([pw(g, "m"), pw(g, ME)]).toEqual([6000, 5000]);
    settle(g);
    expect(pw(g, "m")).toBe(5000);
  });
  it("once per turn; after a refusal it is offered again", () => {
    const g = raid(t);
    accept(g);
    choose(g, "x");
    take(g, ME);
    settle(g);
    attack(g, "a", ME);
    expect(offers(g)).toEqual([]);
    const h = raid(t);
    decline(h);
    expect(hands(h)).toBe(3);
    settle(h);
    attack(h, "a", ME);
    accept(h);
    choose(h, "x");
    take(h, ME);
    expect(pw(h, ME)).toBe(6000);
  });
  it("needs a card in hand, and works while rested", () => {
    expect(offers(raid({ mine: [`k:${M}`] }))).toEqual([]);
    const g = raid({ ...t, mine: [`k:${M}!`] });
    accept(g);
    choose(g, "x");
    take(g, "k");
    expect(pw(g, "k")).toBe(2000);
  });
});

describe("OP17-101 Caribou", () => {
  const C = "OP17-101";
  const t = { mine: [`k:${C}`, `m:${C3}`], theirs: [`a:${C7}`, `b:${C3}`], life: [`t:${TRIG}`, `u:${base}`] };
  it("takes the top Life card: an opposing Character loses 3000 for the turn", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    pick(g, "t");
    expect([hand(g, "p1"), life(g, "p1")]).toEqual([["t"], ["u"]]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), isRested(g, "p1", "k"), canActivate(g, "k")]).toEqual([6000, false, false]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(9000);
  });
  it("may choose none, and cannot be paid without Life", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    pick(g, "t");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([9000, 5000]);
    expect(canActivate(set({ ...t, life: 0 }), "k")).toBe(false);
  });
  it("[Trigger]: trashes a card to K.O. a Character of cost 5 or less", () => {
    const g = hit(C, { hand: [`x:${base}`], theirs: [`a:${C5}`, `b:${C6}`], mine: [`m:${C2}`] });
    trigger(g);
    accept(g);
    choose(g, "x");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([board(g, "p2"), sorted(trash(g, "p1"))]).toEqual([["b"], ["t", "x"]]);
  });
  it("[Trigger]: K.O.s nothing when unpaid or with an empty hand", () => {
    const g = hit(C, { hand: [`x:${base}`], theirs: [`a:${C5}`] });
    trigger(g);
    if (canDecline(g)) decline(g);
    finish(g);
    expect([board(g, "p2"), hand(g, "p1").includes("x")]).toEqual([["a"], true]);
    const h = hit(C, { theirs: [`a:${C5}`] });
    if (canTrigger(h)) trigger(h);
    accept(h);
    expect(targets(h)).toEqual([]);
    finish(h);
    expect(board(h, "p2")).toEqual(["a"]);
  });
});

describe("OP17-105 Charlotte Chiffon", () => {
  const H = "OP17-105";
  const foes = [`a:${TRIG}`, "b:P-042", `c:${C5}`, `d:${H}`];
  it("trashes a card with a [Trigger] to return an opposing Character with one", () => {
    const g = cast(H, { hand: ["x:P-042", `y:${C3}`, `z:${H}`], theirs: foes, mine: [`m:${TRIG}`] });
    accept(g);
    expect(targets(g).filter((x) => ["y", "z"].includes(x))).toEqual([]);
    choose(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([hand(g, "p2"), sorted(board(g, "p2")), sorted(board(g, "p1"))]).toEqual([["a"], ["b", "c", "d"], ["k", "m"]]);
  });
  it("an Event or Stage with a [Trigger] pays too", () => {
    const g = cast(H, { hand: [`e:OP09-058`], theirs: foes });
    accept(g);
    choose(g, "e");
    take(g, "b");
    expect([trash(g, "p1"), hand(g, "p2")]).toEqual([["e"], ["b"]]);
  });
  it("cannot be paid with cards that only mention a [Trigger]; may be declined; may return none", () => {
    const g = cast(H, { hand: [`y:${C3}`, `z:${H}`], theirs: foes });
    finish(g);
    expect([hands(g), board(g, "p2").length]).toEqual([2, 4]);
    const h = cast(H, { hand: ["x:P-042"], theirs: foes });
    decline(h);
    expect([hands(h), board(h, "p2").length, offers(h)]).toEqual([1, 4, []]);
    const i = cast(H, { hand: ["x:P-042"], theirs: foes });
    accept(i);
    choose(i, "x");
    expect(canDecline(i)).toBe(true);
    decline(i);
    expect([hands(i), board(i, "p2").length]).toEqual([0, 4]);
  });
  it("a negated Character has no [Trigger]", () => {
    const g = set({ hand: ["e:OP14-096", "x:P-042", `k:${H}`], theirs: [`a:${TRIG}`, "b:P-042"] });
    play(g, "e");
    accept(g);
    take(g, "a");
    finish(g);
    play(g, "k");
    accept(g);
    choose(g, "x");
    if (offers(g).length > 0) expect(targets(g)).toEqual(["b"]);
    pick(g, "b");
    expect(board(g, "p2")).toEqual(["a"]);
  });
});

describe("OP18-005 Kung Fu Jugon", () => {
  const J = "OP18-005";
  it("alone, has 1000 in its turn and nothing in the other", () => {
    const g = set({ mine: [`k:${J}`, "o:OP18-012", `m:${C3}`] });
    expect([pw(g, "k"), pw(g, "o"), pw(g, "m")]).toEqual([1000, 0, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(0);
  });
  it("gains 1000 for each on the field, itself included", () => {
    const g = set({ mine: [`k:${J}`, `l:${J}`, `n:${J}!`], hand: [`h:${J}`] });
    expect([pw(g, "k"), pw(g, "l"), pw(g, "n")]).toEqual([3000, 3000, 3000]);
    play(g, "h");
    expect([pw(g, "k"), pw(g, "h")]).toEqual([4000, 4000]);
  });
  it("adds to given DON!!", () => {
    expect(pw(set({ mine: [`k:${J}`], don: { on: { k: 2 } } }), "k")).toBe(3000);
  });
});

describe("OP18-012 Pincers", () => {
  const P = "OP18-012";
  const t = { mine: [`k:${P}`, "s:OP18-003", "c:ST37-004!", "n:ST14-005", "v:ST37-011"], theirs: ["f:OP18-003"] };
  it("attacking, gives 1000 for the turn to one of both types", () => {
    const g = set(t);
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["c", "k", "s"]);
    take(g, "s");
    settle(g);
    expect([pw(g, "s"), pw(g, "k")]).toEqual([7000, 0]);
    untilTurn(g, 12);
    expect(pw(g, "s")).toBe(6000);
  });
  it("may choose itself, or none", () => {
    const g = set(t);
    attack(g, "k", FOE);
    take(g, "k");
    expect(pw(g, "k")).toBe(1000);
    const h = set(t);
    attack(h, "k", FOE);
    expect(canDecline(h)).toBe(true);
    decline(h);
    expect([pw(h, "k"), pw(h, "s"), pw(h, "c")]).toEqual([0, 6000, 6000]);
  });
  it("does nothing when another attacks", () => {
    const g = set(t);
    attack(g, "s", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP18-030 Nami", () => {
  const N = "OP18-030";
  it("loses 2000 rested in the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`, `n:${N}`, `m:${C4}!`] });
    expect([pw(g, "k"), pw(g, "n"), pw(g, "m")]).toEqual([4000, 6000, 6000]);
  });
  it("not in its own turn; after an attack, in the next one", () => {
    const g = set({ mine: [`k:${N}`] });
    beat(g, "k", FOE);
    expect(pw(g, "k")).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(4000);
    untilTurn(g, 13);
    expect(pw(g, "k")).toBe(6000);
  });
  it("loses them on being rested during the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], foeHand: ["e:ST12-016"] });
    play(g, "e");
    take(g, "k");
    expect(pw(g, "k")).toBe(4000);
  });
});

describe("OP18-033 Banban", () => {
  const B = "OP18-033";
  const t = { mine: [`k:${B}`, `m:${C3}!`, `n:${C6}!`], theirs: [`f:${C2}!`] };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${B}`] })).toBe(true);
  });
  it("at the end of the turn, trashes itself to set a Character active", () => {
    const g = set(t);
    g.pass();
    accept(g);
    expect(targets(g).filter((x) => !["m", "n"].includes(x))).toEqual([]);
    take(g, "n");
    expect([trash(g, "p1"), isRested(g, "p1", "n"), isRested(g, "p1", "m")]).toEqual([["k"], false, true]);
    expect(g.state.turn).toBe(12);
  });
  it("also when rested, and may choose none", () => {
    const g = set({ ...t, mine: [`k:${B}!`, `m:${C3}!`] });
    g.pass();
    accept(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([trash(g, "p1"), isRested(g, "p1", "m")]).toEqual([["k"], true]);
  });
  it("may be declined, and does nothing at the end of the opponent's turn", () => {
    const g = set(t);
    g.pass();
    decline(g);
    expect([board(g, "p1").length, isRested(g, "p1", "n"), g.state.turn]).toEqual([3, true, 12]);
    const h = set({ ...t, turn: "p2" });
    h.pass();
    expect([h.state.turn, board(h, "p1").length]).toEqual([13, 3]);
  });
});

describe("OP18-037 Yokozuna", () => {
  const Y = "OP18-037";
  const t = { mine: [`k:${Y}`], theirs: [`a:${C5}`, `b:${C2}!`], foeStage: "OP18-075" };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${Y}`] })).toBe(true);
  });
  it("K.O.'d by an effect, rests an opposing Character or the Leader", () => {
    const g = blast("k", t);
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(expect.arrayContaining(["a", FOE]));
    take(g, "a");
    expect([isRested(g, "p2", "a"), g.state.players.p2.leaderRested]).toEqual([true, false]);
    const h = blast("k", t);
    take(h, FOE);
    expect(h.state.players.p2.leaderRested).toBe(true);
  });
  it("can rest a Stage or a DON!!", () => {
    const g = blast("k", t);
    expect(targets(g)).toContain("foeStage");
    take(g, "foeStage");
    expect(g.state.players.p2.stage?.rested).toBe(true);
    const h = blast("k", t);
    const before = active(h, "p2");
    const don = targets(h).find((x) => x.includes("don"));
    expect(don).toBeDefined();
    take(h, don!);
    expect(active(h, "p2")).toBe(before - 1);
  });
  it("in battle too, and may rest nothing", () => {
    const g = set({ ...t, turn: "p2", mine: [`k:${Y}!`] });
    strike(g, FOE, "k");
    expect(targets(g)).toContain("a");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([isRested(g, "p2", "a"), board(g, "p1")]).toEqual([false, []]);
  });
  it("not when returned to the hand", () => {
    const g = foePlays(BOUNCE, "k", t);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["k"]]);
  });
});

describe("OP18-042 Hack", () => {
  const H = "OP18-042";
  const t = { mine: [`k:${H}`, "d:EB05-041", `m:${C3}`, "o:OP05-012"], don: { active: 1, rested: 2 } };
  it("draws 1 when K.O.'d, by an effect or in battle", () => {
    expect(hands(blast("k", { mine: [`k:${H}`] }))).toBe(1);
    const g = set({ turn: "p2", mine: [`k:${H}!`] });
    strike(g, FOE, "k");
    expect([hands(g), board(g, "p1")]).toEqual([1, []]);
  });
  it("draws nothing when returned to the hand", () => {
    expect(hands(foePlays(BOUNCE, "k", { mine: [`k:${H}`] }))).toBe(1);
  });
  it("gives a rested DON!! to a Dressrosa Character, once per turn", () => {
    const g = set(t);
    activate(g, "k");
    howMany(g, 1);
    expect(targets(g)).toEqual(["d", "k"]);
    take(g, "d");
    finish(g);
    expect([given(g, "d"), rested(g, "p1"), active(g, "p1"), canActivate(g, "k")]).toEqual([1, 1, 1, false]);
  });
  it("to a Dressrosa Leader too", () => {
    const g = set({ ...t, lead: "OP13-004" });
    activate(g, "k");
    howMany(g, 1);
    expect(targets(g)).toEqual(["d", "k", ME].sort());
    take(g, ME);
    expect(given(g, ME)).toBe(1);
  });
  it("may give none", () => {
    const g = set(t);
    activate(g, "k");
    expect(canDecline(g)).toBe(true);
    howMany(g, 0);
    finish(g);
    expect(rested(g, "p1")).toBe(2);
  });
});

describe("OP18-055 Mr.9 & Ms. Wednesday", () => {
  const W = "OP18-055";
  it("gains 1000 with a DON!!, in both turns", () => {
    const g = set({ mine: [`k:${W}`, `l:${W}`], don: { on: { k: 1 } } });
    expect([pw(g, "k"), pw(g, "l")]).toEqual([6000, 4000]);
    expect(pw(set({ turn: "p2", mine: [`k:${W}`], don: { on: { k: 1 } } }), "k")).toBe(5000);
    expect(pw(set({ mine: [`k:${W}`], don: { on: { k: 2 } } }), "k")).toBe(7000);
  });
  it("returns an opposing Character of cost 2 or less", () => {
    const g = cast(W, { mine: [`m:${base}`], theirs: [`a:${C2}`, `b:${base}`, `c:${C3}`] });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b", "c"]]);
  });
  it("may return none", () => {
    const g = cast(W, { theirs: [`a:${C2}`] });
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
});

describe("OP18-056 Mr.13 & Ms.Friday", () => {
  const F = "OP18-056";
  const foeHand = [`x:${C2}`, `y:${C3}`];
  it("gains 1000 with a DON!!, in both turns", () => {
    expect(pw(set({ mine: [`k:${F}`], don: { on: { k: 1 } } }), "k")).toBe(5000);
    expect(pw(set({ mine: [`k:${F}`] }), "k")).toBe(3000);
    expect(pw(set({ turn: "p2", mine: [`k:${F}`], don: { on: { k: 1 } } }), "k")).toBe(4000);
  });
  it("puts another Baroque Works Character under the deck: the opponent trashes a card of their choice", () => {
    const g = cast(F, { mine: ["a:OP18-055", `b:${F}`, `m:${C3}`], foeHand });
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(deck(g, "p1").at(-1)).toBe("b");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(false);
    take(g, "y");
    expect([hand(g, "p2"), trash(g, "p2"), sorted(board(g, "p1"))]).toEqual([["x"], ["y"], ["a", "k", "m"]]);
  });
  it("accepts a former member", () => {
    const g = cast(F, { mine: ["a:OP09-055"], foeHand: ["x:FIX-001"] });
    accept(g);
    choose(g, "a");
    choose(g, "x");
    expect([board(g, "p1"), hand(g, "p2")]).toEqual([["k"], []]);
  });
  it("not with itself or another type; may be declined", () => {
    const g = cast(F, { mine: [`m:${C3}`], foeHand });
    finish(g);
    expect([sorted(board(g, "p1")), hands(g, "p2")]).toEqual([["k", "m"], 2]);
    const h = cast(F, { mine: ["a:OP18-055"], foeHand });
    decline(h);
    expect([sorted(board(h, "p1")), hands(h, "p2"), offers(h)]).toEqual([["a", "k"], 2, []]);
  });
});

describe("OP18-057 Atomic Dicer", () => {
  const D = "OP18-057";
  const t = { hand: [`e:${D}`], mine: [`m:${C3}`], theirs: [`a:${C5}`, `b:${C6}`], don: { active: 4 } };
  it("rests 3 DON!! to return a Character of cost 5 or less, of either side", () => {
    const g = set(t);
    play(g, "e");
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 4]);
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), trash(g, "p1")]).toEqual([["a"], ["b"], ["e"]]);
    const h = set(t);
    play(h, "e");
    accept(h);
    take(h, "m");
    expect(hand(h, "p1")).toEqual(["m"]);
  });
  it("returns nothing with 2 DON!! left, unpaid, or by choice", () => {
    const g = set({ ...t, don: { active: 3, rested: 4 } });
    if (canPlay(g, "e")) play(g, "e");
    finish(g);
    expect([board(g, "p2").length, active(g, "p1") >= 2]).toEqual([2, true]);
    const h = set(t);
    play(h, "e");
    decline(h);
    expect([board(h, "p2").length, active(h, "p1"), offers(h)]).toEqual([2, 3, []]);
    const i = set(t);
    play(i, "e");
    accept(i);
    expect(canDecline(i)).toBe(true);
    decline(i);
    expect([board(i, "p2").length, active(i, "p1")]).toEqual([2, 0]);
  });
  it("[Counter]: the Leader gains 3000 for the battle, without resting 3 DON!!", () => {
    const g = raid({ hand: [`e:${D}`], don: { active: 4 } });
    toCounter(g);
    counterEvent(g, "e");
    expect([defense(g), active(g, "p1"), offers(g)]).toEqual([8000, 3, []]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter]: helps the Leader even when a Character is attacked", () => {
    const g = set({ turn: "p2", hand: [`e:${D}`], mine: [`m:${C3}!`] });
    attack(g, FOE, "m");
    toCounter(g);
    counterEvent(g, "e");
    finish(g);
    expect([defense(g), pw(g, ME)]).toEqual([5000, 8000]);
    settle(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP18-058 This Kingdom is Doomed. You Can't Save It!", () => {
  const K = "OP18-058";
  const t = { hand: [`e:${K}`], mine: [`m:${C6}`, `n:${C2}`], theirs: [`a:${C4}`, `b:${C5}`] };
  it("returns one's own Character to put one of cost 4 or less under its owner's deck", () => {
    const g = set(t);
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["m", "n"]);
    take(g, "m");
    expect(hand(g, "p1")).toEqual(["m"]);
    expect(targets(g)).toEqual(["a", "n"]);
    take(g, "a");
    expect([deck(g, "p2").at(-1), board(g, "p2")]).toEqual(["a", ["b"]]);
    const h = set(t);
    play(h, "e");
    accept(h);
    take(h, "m");
    take(h, "n");
    expect(deck(h, "p1").at(-1)).toBe("n");
  });
  it("does nothing when declined or without a Character; may choose none", () => {
    const g = set(t);
    play(g, "e");
    decline(g);
    expect([board(g, "p1").length, board(g, "p2").length, offers(g)]).toEqual([2, 2, []]);
    const h = set({ ...t, mine: [] });
    if (canPlay(h, "e")) play(h, "e");
    finish(h);
    expect(board(h, "p2").length).toBe(2);
    const i = set(t);
    play(i, "e");
    accept(i);
    take(i, "n");
    expect(canDecline(i)).toBe(true);
    decline(i);
    expect([board(i, "p1"), board(i, "p2").length]).toEqual([["m"], 2]);
  });
  it("puts nothing under the deck when the return is replaced", () => {
    const g = set({ hand: [`e:${K}`, `x:${base}`, `y:${C2}`], mine: ["k:OP17-043"], theirs: [`a:${C4}`] });
    play(g, "e");
    accept(g);
    choose(g, "k");
    save(g);
    choose(g, "x", "y");
    expect([board(g, "p1"), hands(g)]).toEqual([["k"], 0]);
    expect(offers(g)).toEqual([]);
  });
  it("[Trigger] does the same", () => {
    const g = hit(K, { mine: [`m:${C6}`], theirs: [`a:${C4}`, `b:${C5}`] });
    trigger(g);
    accept(g);
    choose(g, "m");
    expect(hand(g, "p1")).toContain("m");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([deck(g, "p2").at(-1), trash(g, "p1")]).toEqual(["a", ["t"]]);
  });
});

describe("OP18-063 Kiwi & Mozu", () => {
  const Z = "OP18-063";
  const t = { stage: "OP18-075", don: { active: 5 } };
  it("K.O.s its Stage of cost 5 to add a rested DON!!", () => {
    const g = cast(Z, t);
    accept(g);
    choose(g, "stage");
    expect(trash(g, "p1")).toEqual(["stage"]);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), onField(g), g.state.players.p1.stage ?? null]).toEqual([2, 4, 6, null]);
  });
  it("may be declined, and may add none", () => {
    const g = cast(Z, t);
    decline(g);
    expect([onField(g), g.state.players.p1.stage?.instanceId]).toEqual([5, "stage"]);
    const h = cast(Z, t);
    accept(h);
    choose(h, "stage");
    expect(canDecline(h)).toBe(true);
    howMany(h, 0);
    finish(h);
    expect([onField(h), trash(h, "p1")]).toEqual([5, ["stage"]]);
  });
  it("not with a Stage of cost 6, without one, or with the opponent's", () => {
    for (const x of [{ stage: "OP06-041" }, { stage: undefined }, { stage: undefined, foeStage: "OP18-075" }]) {
      const g = cast(Z, { ...t, ...x });
      expect(offers(g)).toEqual([]);
      expect(onField(g)).toBe(5);
    }
  });
});

describe("OP18-068 Senor Pink", () => {
  const P = "OP18-068";
  const foes = [`a:${C7}`, `b:${C8}`, `g:${GUARD}`];
  it("returns a DON!!: a Character of cost 7 or less cannot attack until the opponent's turn ends", () => {
    const g = cast(P, { theirs: foes });
    spend(g);
    expect(onField(g)).toBe(9);
    expect(targets(g)).toEqual(["a", "g"]);
    take(g, "a");
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b")]).toEqual([false, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("nor block, nor be rested by an effect", () => {
    const g = cast(P, { theirs: foes, hand: ["e:ST12-016"] });
    spend(g);
    take(g, "g");
    attack(g, ME, FOE);
    expect(canBlock(g, "g")).toBe(false);
    settle(g);
    play(g, "e");
    pick(g, "g");
    finish(g);
    expect(isRested(g, "p2", "g")).toBe(false);
  });
  it("may be declined, and may choose none", () => {
    const g = cast(P, { theirs: foes });
    decline(g);
    expect([onField(g), offers(g)]).toEqual([10, []]);
    const h = cast(P, { theirs: foes });
    spend(h);
    expect(canDecline(h)).toBe(true);
    decline(h);
    untilTurn(h, 12);
    expect(canAttack(h, "a")).toBe(true);
  });
  it("returns a DON!! to survive a K.O. in battle, once per turn", () => {
    const g = set({ turn: "p2", mine: [`k:${P}!`], theirs: [`a:${C8}`, `b:${C8}`] });
    strike(g, "a", "k");
    save(g);
    pay(g, 1);
    expect([board(g, "p1"), onField(g)]).toEqual([["k"], 9]);
    settle(g);
    strike(g, "b", "k");
    expect(canSave(g)).toBe(false);
    expect([board(g, "p1"), onField(g)]).toEqual([[], 9]);
  });
  it("survives an effect", () => {
    const g = foePlays("EB01-059", "k", { mine: [`k:${P}`] });
    save(g);
    pay(g, 1);
    expect([board(g, "p1"), onField(g)]).toEqual([["k"], 9]);
  });
  it("falls without a DON!! or by choice; no help against a return to the hand", () => {
    const t = { turn: "p2" as const, mine: [`k:${P}!`], theirs: [`a:${C8}`] };
    const g = set({ ...t, don: {} });
    strike(g, "a", "k");
    expect([canSave(g), board(g, "p1")]).toEqual([false, []]);
    const h = set(t);
    strike(h, "a", "k");
    fall(h);
    expect([board(h, "p1"), onField(h)]).toEqual([[], 10]);
    const i = foePlays("OP14-048", "k", { mine: [`k:${P}`] });
    expect([canSave(i), hand(i, "p1")]).toEqual([false, ["k"]]);
  });
});

describe("OP18-069 Sodomu & Gomora", () => {
  const S = "OP18-069";
  const fam = [`k:${S}`, "z:OP18-066", "y:OP18-072", `m:${C5}`];
  it("rests and returns a DON!! to save a Character of the family", () => {
    const g = blast("z", { mine: fam });
    save(g);
    pay(g, 1);
    expect([sorted(board(g, "p1")), isRested(g, "p1", "k"), isRested(g, "p1", "z"), onField(g)]).toEqual([["k", "m", "y", "z"], true, false, 9]);
  });
  it("in battle too", () => {
    const g = set({ turn: "p2", mine: [`k:${S}`, "z:OP18-066!"], theirs: [`a:${C7}`] });
    strike(g, "a", "z");
    save(g);
    pay(g, 1);
    expect([sorted(board(g, "p1")), isRested(g, "p1", "k"), onField(g)]).toEqual([["k", "z"], true, 9]);
  });
  it("saves itself", () => {
    const g = blast("k", { mine: [`k:${S}`] });
    expect(canSave(g)).toBe(true);
    save(g);
    pay(g, 1);
    expect([board(g, "p1"), isRested(g, "p1", "k"), onField(g)]).toEqual([["k"], true, 9]);
  });
  it("not when rested, without DON!!, or by choice", () => {
    const g = blast("z", { mine: [`k:${S}!`, "z:OP18-066"] });
    expect([canSave(g), board(g, "p1")]).toEqual([false, ["k"]]);
    const h = blast("z", { mine: fam, don: {} });
    expect([canSave(h), board(h, "p1").includes("z")]).toEqual([false, false]);
    const i = blast("z", { mine: fam });
    fall(i);
    expect([board(i, "p1").includes("z"), isRested(i, "p1", "k"), onField(i)]).toEqual([false, false, 10]);
  });
  it("not for another type, nor against a return to the hand", () => {
    const g = blast("m", { mine: fam });
    expect([canSave(g), board(g, "p1").includes("m")]).toEqual([false, false]);
    const h = foePlays(BOUNCE, "z", { mine: fam });
    expect([canSave(h), hand(h, "p1")]).toEqual([false, ["z"]]);
  });
});

describe("OP18-080 Van Augur", () => {
  const A = "OP18-080";
  const TEACH = "OP09-081";
  const t = { lead: TEACH, mine: [`k:${A}`], hand: [`x:${base}`, `y:${C2}`, `z:${C2}`], top: ["d1:FIX-001", "d2:FIX-001"] };
  /** The Leader's effect, paid with this card. */
  const dump = (g: Game, id: string) => {
    activate(g, ME);
    accept(g);
    pick(g, id);
    finish(g);
  };
  it("draws 1 when that Leader's effect trashes a card, once per turn", () => {
    const g = set(t);
    dump(g, "x");
    expect(sorted(hand(g, "p1"))).toEqual(["d1", "y", "z"]);
    expect(canActivate(g, ME)).toBe(true);
    dump(g, "y");
    expect([sorted(hand(g, "p1")), sorted(trash(g, "p1"))]).toEqual([["d1", "z"], ["x", "y"]]);
  });
  it("draws nothing beside another of the name", () => {
    const g = set({ ...t, mine: [`k:${A}`, "o:OP09-083"] });
    dump(g, "x");
    expect(hands(g)).toBe(2);
    const h = set({ ...t, mine: [`k:${A}`, `o:${A}`] });
    dump(h, "x");
    expect(hands(h)).toBe(2);
  });
  it("draws nothing for a card trashed by something else", () => {
    const g = set({ ...t, mine: [`k:${A}`, "o:ST37-007"], theirs: [`f:${C2}`] });
    activate(g, "o");
    accept(g);
    pick(g, "x");
    finish(g);
    expect(sorted(hand(g, "p1"))).toEqual(["y", "z"]);
  });
  it("draws nothing in the opponent's turn", () => {
    const g = raid({ ...t, lead: "OP16-080", hand: ["x:P-042", `y:${base}`] });
    accept(g);
    pick(g, "x");
    pick(g, "k");
    finish(g);
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["x"], ["y"]]);
  });
  it("draws 1 when K.O.'d in battle", () => {
    const g = set({ turn: "p2", mine: [`k:${A}!`] });
    strike(g, FOE, "k");
    expect(hands(g)).toBe(1);
  });
  it("draws 1 when K.O.'d by an effect", () => {
    expect(hands(blast("k", { mine: [`k:${A}`] }))).toBe(1);
  });
  it("draws nothing when returned to the hand", () => {
    expect(hand(foePlays(BOUNCE, "k", { mine: [`k:${A}`] }), "p1")).toEqual(["k"]);
  });
});

describe("OP18-082 Catarina Devon", () => {
  const D = "OP18-082";
  const BB = "OP09-081";
  it("attacking, takes the present power of the opposing Leader, for the turn", () => {
    const g = set({ mine: [`k:${D}`] });
    expect(pw(g, "k")).toBe(3000);
    attack(g, "k", FOE);
    finish(g);
    expect(pw(g, "k")).toBe(5000);
    settle(g);
    expect(pw(g, "k")).toBe(5000);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(3000);
  });
  it("counts what changes the Leader's power, and adds DON!! on top", () => {
    const g = set({ mine: [`k:${D}`], foe: "OP13-004", foeLife: 4, don: { on: { k: 2 } } });
    expect(pw(g, FOE, "p2")).toBe(4000);
    attack(g, "k", FOE);
    finish(g);
    expect(pw(g, "k")).toBe(6000);
    const h = set({ mine: [`k:${D}`], foe: "OP05-041", theirs: ["n:EB04-003!"] });
    expect(pw(h, FOE, "p2")).toBe(7000);
    attack(h, "k", FOE);
    finish(h);
    expect(pw(h, "k")).toBe(7000);
  });
  it("K.O.'d, trashes a card to come back rested, under a Leader of the type", () => {
    const g = blast("k", { lead: BB, mine: [`k:${D}`], hand: [`x:${base}`, `y:${C2}`] });
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "x");
    finish(g);
    const back = g.state.players.p1.board;
    expect(back.map((c) => [c.cardNumber, c.rested])).toEqual([[D, true]]);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["y"], ["x"]]);
  });
  it("in battle too", () => {
    const g = set({ turn: "p2", lead: BB, mine: [`k:${D}!`], hand: [`x:${base}`] });
    strike(g, FOE, "k");
    accept(g);
    choose(g, "x");
    finish(g);
    expect(g.state.players.p1.board.map((c) => [c.cardNumber, c.rested])).toEqual([[D, true]]);
  });
  it("stays in the trash when declined, without a card, or under another Leader", () => {
    const g = blast("k", { lead: BB, mine: [`k:${D}`], hand: [`x:${base}`] });
    decline(g);
    finish(g);
    expect([board(g, "p1"), hands(g)]).toEqual([[], 1]);
    const h = blast("k", { lead: BB, mine: [`k:${D}`] });
    expect([offers(h), board(h, "p1")]).toEqual([[], []]);
    const i = blast("k", { mine: [`k:${D}`], hand: [`x:${base}`] });
    accept(i);
    pick(i, "x");
    finish(i);
    expect(board(i, "p1")).toEqual([]);
  });
});

describe("OP18-089 Dorry", () => {
  const D = "OP18-089";
  const foeHand = [`x:${C2}`, `y:${C3}`];
  it("costs 4 to play and 16 on the field", () => {
    const g = set({ hand: [`k:${D}`], don: { active: 4 } });
    play(g, "k");
    finish(g);
    expect([active(g, "p1"), cost(g.state, "p1", "k")]).toEqual([0, 16]);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "k")).toBe(16);
    expect(canPlay(set({ hand: [`k:${D}`], don: { active: 3 } }), "k")).toBe(false);
  });
  it("trashes a card: the opponent trashes one of their choice", () => {
    const g = cast(D, { hand: [`a:${base}`, `b:${C2}`], foeHand });
    accept(g);
    take(g, "a");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect([trash(g, "p1"), trash(g, "p2"), hand(g, "p2")]).toEqual([["a"], ["x"], ["y"]]);
  });
  it("may be declined, and needs a card in hand", () => {
    const g = cast(D, { hand: [`a:${base}`], foeHand });
    decline(g);
    expect([hands(g), hands(g, "p2"), offers(g)]).toEqual([1, 2, []]);
    const h = cast(D, { foeHand });
    expect([offers(h), hands(h, "p2")]).toEqual([[], 2]);
  });
});

describe("OP18-101 Kumadori", () => {
  const K = "OP18-101";
  const CP = "OP07-079";
  const mine = { mine: [`k:${K}`], hand: ["a:OP18-102", "b:OP07-089", `c:${C3}`], life: 2 };
  const put = (g: Game, id: string, side: "top" | "bottom") => {
    pick(g, id);
    const o = offers(g).find((x) => x.includes(side));
    expect(o).toBeDefined();
    take(g, o!);
  };
  it("K.O.'d, puts a CP card from the hand face-up on top of the Life, or under it", () => {
    const g = blast("k", mine);
    const seen = targets(g).join(" ");
    expect([/\ba\b/.test(seen), /\bb\b/.test(seen), /\bc\b/.test(seen)]).toEqual([true, true, false]);
    put(g, "a", "top");
    expect([life(g, "p1")[0], g.state.players.p1.life[0]!.faceUp, life(g, "p1").length]).toEqual(["a", true, 3]);
    const h = blast("k", mine);
    put(h, "b", "bottom");
    expect([life(h, "p1").at(-1), h.state.players.p1.life.at(-1)!.faceUp, sorted(hand(h, "p1"))]).toEqual(["b", true, ["a", "c"]]);
  });
  it("may add none; in battle too", () => {
    const g = set({ ...mine, turn: "p2", mine: [`k:${K}!`], theirs: [`f:${C6}`] });
    strike(g, "f", "k");
    expect(canDecline(g)).toBe(true);
    decline(g);
    finish(g);
    expect([life(g, "p1").length, hands(g)]).toEqual([2, 3]);
  });
  const foes = { theirs: [`a:${C6}`, `b:${C7}`, `c:${C2}`] };
  it("[Trigger] under a CP Leader: K.O.s or rests one of cost 6 or less", () => {
    const g = hit(K, { lead: CP, ...foes });
    trigger(g);
    expect(sorted(offers(g)).slice(0, 2)).toEqual(["ko", "rest"]);
    take(g, "ko");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(board(g, "p2")).toEqual(["b", "c"]);
    const h = hit(K, { lead: CP, ...foes });
    trigger(h);
    take(h, "rest");
    expect(targets(h)).toEqual(["a", "c"]);
    expect(canDecline(h)).toBe(true);
    take(h, "a");
    expect([isRested(h, "p2", "a"), board(h, "p2").length, trash(h, "p1")]).toEqual([true, 3, ["t"]]);
  });
  it("[Trigger] does nothing under another Leader", () => {
    const g = hit(K, foes);
    if (canTrigger(g)) trigger(g);
    finish(g);
    expect([board(g, "p2").length, isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([3, false, false]);
  });
});

describe("P-042 Roronoa Zoro", () => {
  const Z = "P-042";
  const t = { theirs: [`a:${C4}`, `b:${C5}`, `c:${base}`], mine: [`m:${C2}`] };
  it("[Trigger]: K.O.s an opposing Character of cost 4 or less", () => {
    const g = hit(Z, t);
    expect(triggerTargets(g).filter((x) => !["done"].includes(x))).toEqual(["a", "c"]);
    triggerOn(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), trash(g, "p1")]).toEqual([["b", "c"], ["a"], ["t"]]);
  });
  it("may K.O. none, or go to the hand instead", () => {
    const g = hit(Z, t);
    trigger(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([board(g, "p2").length, trash(g, "p1")]).toEqual([3, ["t"]]);
    const h = hit(Z, t);
    h.play({ type: "resolve-trigger", optionId: "skip" });
    expect([board(h, "p2").length, hand(h, "p1")]).toEqual([3, ["t"]]);
  });
  it("does nothing when played from the hand", () => {
    expect(offers(cast(Z, t))).toEqual([]);
  });
});

describe("P-043 Monkey.D.Luffy", () => {
  const L = "P-043";
  const t = { theirs: [`a:${C3}`, `b:${C4}`], mine: [`m:${C2}`, `n:${C5}`] };
  it("returns a Character of cost 3 or less, of either side", () => {
    const g = cast(L, t);
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect([hand(g, "p2"), hand(g, "p1")]).toEqual([["a"], []]);
    const h = cast(L, t);
    take(h, "m");
    expect([hand(h, "p2"), hand(h, "p1")]).toEqual([[], ["m"]]);
  });
  it("may return none", () => {
    const g = cast(L, t);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([board(g, "p1").length, board(g, "p2").length]).toEqual([3, 2]);
  });
});

describe("P-044 Sabo", () => {
  const S = "P-044";
  const has = (n: number, don: number, turn: PlayerId = "p1") => pw(set({ turn, mine: [`k:${S}`], hand: same(n), don: { on: { k: don } } }), "k");
  it("gains 2000 with a DON!! and 4 cards or less", () => {
    expect([has(4, 1), has(0, 1), has(4, 2)]).toEqual([7000, 7000, 8000]);
  });
  it("not with 5 cards, nor without DON!!", () => {
    expect([has(5, 1), has(4, 0)]).toEqual([5000, 4000]);
  });
  it("in the opponent's turn as well", () => {
    expect([has(4, 1, "p2"), has(5, 1, "p2")]).toEqual([6000, 4000]);
  });
  it("changes with the hand", () => {
    const g = set({ mine: [`k:${S}`], hand: same(5), don: { active: 1, on: { k: 1 } } });
    expect(pw(g, "k")).toBe(5000);
    play(g, "v0");
    expect(pw(g, "k")).toBe(7000);
  });
});

describe("P-045 Roronoa Zoro", () => {
  it("trashes the Life card it hits, without its [Trigger]", () => {
    const b = bare().withBoard("p1", [character("k", "P-045")]).withLife("p2", lifeOf("p2", 2, "t:P-042"));
    const g = b.build();
    strike(g, "k", FOE);
    expect([canTrigger(g), trash(g, "p2"), hands(g, "p2"), life(g, "p2").length]).toEqual([false, ["t"], 0, 1]);
  });
  it("another attacker does not", () => {
    const b = bare().withBoard("p1", [character("k", "P-045"), character("m", C6)]).withLife("p2", lifeOf("p2", 2, "t:FIX-001"));
    const g = b.build();
    strike(g, "m", FOE);
    expect([trash(g, "p2"), hand(g, "p2")]).toEqual([[], ["t"]]);
  });
});

describe("P-049 Usopp", () => {
  const five = ["a:FIX-001", `b:${C2}`, `c:${C3}`, `d:${C4}`, `e:${C5}`];
  /** Puts the n cards looked at on this side, in the order of this permutation. */
  const put = (g: Game, side: "top" | "bottom", ...wanted: number[]) => {
    // Cards are laid down one by one: on top, the last one named ends up first.
    const perm = side === "top" ? [...wanted].reverse() : wanted;
    const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:") && a.summary.includes(`at the ${side} of`));
    const said = perm.map((_, i) => i).join(",");
    const swap = (s: string) => s.replace(`order:${said}`, `order:${perm.join(",")}`);
    if (asked.type === "resolve-effect") g.submit({ ...asked, optionId: swap(asked.optionId), actionId: swap(asked.actionId) });
  };
  const look = () => cast("P-049", { top: [...five, `f:${C6}`] });
  it("puts the 5 cards back on top in the chosen order", () => {
    const g = look();
    put(g, "top", 4, 2, 0, 1, 3);
    expect(deck(g, "p1").slice(0, 6)).toEqual(["e", "c", "a", "b", "d", "f"]);
    expect([hands(g), deck(g, "p1").length, offers(g)]).toEqual([0, 26, []]);
  });
  it("or under the deck in the chosen order", () => {
    const g = look();
    put(g, "bottom", 4, 2, 0, 1, 3);
    expect(deck(g, "p1").slice(-5)).toEqual(["e", "c", "a", "b", "d"]);
    expect(deck(g, "p1")[0]).toBe("f");
  });
  it("cannot split them between the two sides", () => {
    expect(offers(look()).length).toBe(2);
  });
  it("works with fewer than 5 cards", () => {
    const g = bare().withHand("p1", cards("k:P-049")).withState((s) => { s.players.p1.deck = cards("a:FIX-001", `b:${C2}`); }).build();
    play(g, "k");
    put(g, "top", 1, 0);
    expect([deck(g, "p1"), g.state.phase]).toEqual([["b", "a"], "main"]);
  });
});

describe("P-050 Sanji", () => {
  const S = "P-050";
  const has = (n: number, don: number, turn: PlayerId = "p1") => pw(set({ turn, mine: [`k:${S}`], hand: same(n), don: { on: { k: don } } }), "k");
  it("blocks, without DON!! too", () => {
    expect(blocks("k", { mine: [`k:${S}`] })).toBe(true);
  });
  it("gains 4000 in its turn with a DON!! and 3 cards or less", () => {
    expect([has(3, 1), has(0, 1)]).toEqual([7000, 7000]);
  });
  it("not with 4 cards, without DON!!, or in the opponent's turn", () => {
    expect([has(4, 1), has(3, 0), has(3, 1, "p2")]).toEqual([3000, 2000, 2000]);
  });
});

describe("P-051 Shanks", () => {
  const t = { mine: ["k:P-051"], hand: [`x:${base}`, `y:${C2}`, `z:${C3}`] };
  const now = (g: Game) => pw(g, "k") + (g.state.activeAttack?.battleAttackBonus ?? 0);
  const drop = (...list: string[]) => {
    const g = set(t);
    attack(g, "k", FOE);
    accept(g);
    for (const id of list) take(g, id);
    finish(g);
    return g;
  };
  it("gains 1000 for each card trashed, for the battle", () => {
    const g = drop("x", "z");
    expect([now(g), sorted(trash(g, "p1")), hand(g, "p1")]).toEqual([11000, ["x", "z"], ["y"]]);
    settle(g);
    expect(pw(g, "k")).toBe(9000);
  });
  it("one, or the whole hand", () => {
    const f = set({ ...t, theirs: [`b:${BIG}!`] });
    attack(f, "k", "b");
    accept(f);
    take(f, "y");
    finish(f);
    expect(now(f)).toBe(10000);
    settle(f);
    expect(board(f, "p2")).toEqual([]);
    const g = set(t);
    attack(g, "k", FOE);
    accept(g);
    choose(g, "x", "y", "z");
    finish(g);
    expect([now(g), hands(g)]).toEqual([12000, 0]);
  });
  it("may trash nothing", () => {
    const g = set(t);
    attack(g, "k", FOE);
    expect(canDecline(g)).toBe(true);
    finish(g);
    expect([now(g), hands(g)]).toEqual([9000, 3]);
  });
});

describe("P-052 Dracule Mihawk", () => {
  const M = "P-052";
  const SL = "OP05-044"; // <Slash>, power 10000
  const duel = (foe: string, don = 1) => {
    const g = set({ turn: "p2", mine: [`k:${M}!`], theirs: [`a:${foe}`], don: { on: { k: don } } });
    beat(g, "a", "k");
    return stay(g, "k");
  };
  it("with a DON!!, no <Slash> Character K.O.s it in battle", () => {
    expect(duel(SL)).toBe(true);
  });
  it("another attribute does, and so does <Slash> without DON!!", () => {
    expect(duel(C8)).toBe(false);
    expect(duel(SL, 0)).toBe(false);
  });
  it("nor does a <Slash> Leader", () => {
    const g = set({ turn: "p2", foe: "OP09-042", mine: [`k:${M}!`], foeDon: { leader: 4 }, don: { on: { k: 1 } } });
    beat(g, FOE, "k");
    expect(stay(g, "k")).toBe(true);
    const h = set({ turn: "p2", mine: [`k:${M}!`], foeDon: { leader: 4 }, don: { on: { k: 1 } } });
    beat(h, FOE, "k");
    expect(stay(h, "k")).toBe(false);
  });
  it("effects K.O. it", () => {
    expect(stay(foePlays("EB01-059", "k", { mine: [`k:${M}`], don: { on: { k: 1 } } }), "k")).toBe(false);
  });
});

describe("P-053 Nami", () => {
  const N = "P-053";
  const t = { theirs: [`a:${C3}`, `b:${C4}`, `c:${base}`], mine: [`m:${C2}`] };
  it("with 3 cards left, returns an opposing Character of cost 3 or less", () => {
    const g = cast(N, { ...t, hand: same(3) });
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b", "c"]]);
  });
  it("not with 4 cards; may return none", () => {
    const g = cast(N, { ...t, hand: same(4) });
    expect(offers(g)).toEqual([]);
    const h = cast(N, t);
    expect(canDecline(h)).toBe(true);
    decline(h);
    expect(board(h, "p2").length).toBe(3);
  });
});
