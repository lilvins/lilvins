// Referee tests, group G46: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canDecline, canPlay, canTrigger, cards, choose, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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

/** All cards on top or all at the bottom of the deck, in the order the engine numbers them. */
const put = (g: Game, where: "top" | "bottom", ...permutation: number[]) => {
  const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.includes("order:") && a.summary.includes(`at the ${where}`));
  if (asked.type !== "resolve-effect") throw new Error("no order");
  const swap = (s: string) => s.replace(/order:[\d,]+/, `order:${permutation.join(",")}`);
  g.submit({ ...asked, optionId: swap(asked.optionId), actionId: swap(asked.actionId) });
};
const wheres = (g: Game) =>
  g
    .legalActions(g.player)
    .flatMap((a) => (a.type === "resolve-effect" && a.optionId.includes("order:") ? [a.summary.includes("at the top") ? "top" : "bottom"] : []))
    .sort();

describe("ST10-012 Bepo", () => {
  const B = "ST10-012";
  const few: Dons = { active: 5, on: {} };
  it("played with fewer DON!!, adds one rested", () => {
    const g = cast(B, { don: few });
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), onField(g)]).toEqual([1, 5, 6]);
  });
  it("attacking, does it again", () => {
    const g = set({ mine: [`k:${B}`], don: { active: 9 } });
    attack(g, "k", FOE);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
  });
  it("adds nothing with as many DON!! or more", () => {
    const g = cast(B, { don: { active: 6 }, foeDon: { active: 6 } });
    expect([offers(g), onField(g)]).toEqual([[], 6]);
    const h = cast(B, { don: { active: 6 }, foeDon: { active: 5 } });
    expect([offers(h), onField(h)]).toEqual([[], 6]);
  });
  it("counts given DON!! on both sides", () => {
    const g = cast(B, { mine: [`m:${C2}`], don: { active: 4, on: { m: 1 }, leader: 1 }, foeDon: { active: 6 } });
    expect([offers(g), onField(g)]).toEqual([[], 6]);
    const h = cast(B, { theirs: [`f:${C2}`], don: { active: 6 }, foeDon: { active: 5, on: { f: 1 }, leader: 1 } });
    howMany(h, 1);
    expect(onField(h)).toBe(7);
  });
  it("may add none", () => {
    const g = cast(B, { don: few });
    expect(canDecline(g)).toBe(true);
    howMany(g, 0);
    expect(onField(g)).toBe(5);
  });
});

describe("ST10-013 Eustass Kid", () => {
  const K = "ST10-013";
  it("played, returns a DON!! for 1000 on the Leader until one's next turn", () => {
    const g = cast(K);
    spend(g);
    pick(g, ME);
    expect([onField(g), pw(g, ME), pw(g, "k")]).toEqual([9, 6000, 8000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("attacking, does the same, and adds up with the effect of another", () => {
    const g = set({ mine: [`k:${K}`], hand: [`n:${K}`] });
    attack(g, "k", FOE);
    spend(g);
    pick(g, ME);
    settle(g);
    expect([onField(g), pw(g, ME)]).toEqual([9, 6000]);
    play(g, "n");
    spend(g);
    pick(g, ME);
    expect([onField(g), pw(g, ME)]).toEqual([8, 7000]);
  });
  it("may be declined", () => {
    const g = cast(K);
    decline(g);
    expect([onField(g), pw(g, ME), offers(g)]).toEqual([10, 5000, []]);
  });
  it("cannot be paid without DON!!", () => {
    const g = set({ mine: [`k:${K}`], don: {} });
    attack(g, "k", FOE);
    expect(offers(g)).toEqual([]);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("ST10-014 Wire", () => {
  const W = "ST10-014";
  const top = [`x:${C2}`, `y:${C3}`, `z:${C4}`];
  const wire = (t: Table = {}) => set({ mine: [`k:${W}`], top, hand: ["e:OP05-077", "f:OP05-077", `h:${base}`], ...t });
  /** Plays an Event with DON!! −1 and declines the rest, up to the card to trash. */
  const spendOn = (g: Game, id: string, n = 1) => {
    play(g, id);
    spend(g, n);
    if (canDecline(g)) decline(g);
  };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${W}`] })).toBe(true);
    expect(blocks("k", { mine: [`k:${W}!`] })).toBe(false);
  });
  it("when a DON!! goes back, draws 1 and must trash 1", () => {
    const g = wire();
    spendOn(g, "e");
    expect(targets(g)).toEqual(["f", "h", "x"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([sorted(hand(g, "p1")), sorted(trash(g, "p1"))]).toEqual([["f", "x"], ["e", "h"]]);
  });
  it("once per turn, and again in the next", () => {
    const g = wire();
    spendOn(g, "e");
    take(g, "h");
    spendOn(g, "f");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["x"]);
    const h = wire();
    spendOn(h, "e");
    take(h, "h");
    untilTurn(h, 13);
    expect(sorted(hand(h, "p1"))).toEqual(["f", "x", "y"]);
    spendOn(h, "f");
    expect(targets(h)).toEqual(["x", "y", "z"]);
  });
  it("two DON!! returned together count once", () => {
    const g = wire({ hand: ["e:OP09-077", `h:${base}`] });
    spendOn(g, "e", 2);
    take(g, "h");
    expect([hand(g, "p1"), onField(g), offers(g)]).toEqual([["x"], 8, []]);
  });
  it("also when an opposing effect returns it", () => {
    const g = wire({ mine: [`k:${W}`, `a:${C4}`], theirs: ["s:OP14-065!"], hand: [`h:${base}`] });
    strike(g, "a", "s");
    pay(g, 1);
    expect(onField(g)).toBe(9);
    pick(g, "x");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["h"], ["x"]]);
  });
  it("not when the opponent returns their own", () => {
    const g = wire({ turn: "p2", foeHand: ["q:OP05-077"], hand: [`h:${base}`] });
    play(g, "q");
    spend(g);
    finish(g);
    expect(onField(g, "p2")).toBe(9);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["h"], []]);
  });
});

describe("ST10-016 Gum-Gum Kong Gatling", () => {
  const G = "ST10-016";
  it("K.O.s a Character of 7000 power or less", () => {
    const g = cast(G, { theirs: [`a:${C5}`, `b:${C6}`, `c:${base}`], mine: [`m:${C2}`] });
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["b", "c"], ["a"]]);
  });
  it("looks at the present power", () => {
    const g = cast(G, { hand: ["p:OP05-077"], theirs: [`b:${C6}`, `d:${C8}`], don: { active: 10 } });
    expect(targets(g)).toEqual([]);
    const h = set({ hand: ["p:OP05-077", `k:${G}`], theirs: [`b:${C6}`, `d:${C8}`] });
    play(h, "p");
    spend(h);
    take(h, "b");
    play(h, "k");
    expect(targets(h)).toEqual(["b"]);
  });
  it("may choose none", () => {
    const g = cast(G, { theirs: [`a:${C5}`] });
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
  it("[Trigger]: the Leader gains 1000 until the end of one's next turn", () => {
    const g = hit(G);
    trigger(g);
    pick(g, ME);
    settle(g);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 14);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("ST10-017 Punk Vise", () => {
  const P = "ST10-017";
  const t: Table = { theirs: [`a:${C2}`, `b:${base}`, `c:${C3}`], mine: [`m:${base}`], don: { active: 5 } };
  it("rests a Character of cost 2 or less and adds a rested DON!!", () => {
    const g = cast(P, t);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    howMany(g, 1);
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 4]);
  });
  it("adds the DON!! without anybody to rest, or with none chosen", () => {
    const g = cast(P, { ...t, theirs: [`c:${C3}`] });
    howMany(g, 1);
    expect([onField(g), isRested(g, "p2", "c")]).toEqual([6, false]);
    const h = cast(P, t);
    decline(h);
    howMany(h, 1);
    expect([onField(h), isRested(h, "p2", "a")]).toEqual([6, false]);
  });
  it("may add none, and cannot from an empty DON!! deck", () => {
    const g = cast(P, t);
    take(g, "a");
    howMany(g, 0);
    expect(onField(g)).toBe(5);
    const h = cast(P, { ...t, don: undefined });
    take(h, "a");
    expect([onField(h), offers(h)]).toEqual([10, []]);
  });
  it("[Trigger]: adds an active DON!!", () => {
    const g = hit(P, { don: { active: 2, rested: 3 } });
    trigger(g);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 3]);
  });
});

describe("ST11-002 Uta", () => {
  const U = "ST11-002";
  const t: Table = { mine: [`k:${U}!`, "f:OP06-008!", `n:${C3}!`], hand: ["e:ST11-005", `c:${base}`], theirs: ["o:OP06-008!"] };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${U}`] })).toBe(true);
  });
  it("at the end of one's turn, trashes an Event to set a FILM Character active", () => {
    const g = set(t);
    g.pass();
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(targets(g)).not.toContain("c");
    pick(g, "e");
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(targets(g)).toEqual(["f", "k"]);
    take(g, "f");
    expect(["k", "f", "n"].map((x) => isRested(g, "p1", x))).toEqual([true, false, true]);
    expect(g.state.turn).toBe(12);
  });
  it("can set itself active, and then block", () => {
    const g = set(t);
    g.pass();
    accept(g);
    pick(g, "e");
    take(g, "k");
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("may be declined", () => {
    const g = set(t);
    g.pass();
    decline(g);
    expect([hand(g, "p1").length, isRested(g, "p1", "f"), g.state.turn]).toEqual([2, true, 12]);
  });
  it("needs an Event in hand, and one's own turn", () => {
    const g = set({ ...t, hand: [`c:${base}`] });
    g.pass();
    expect([g.state.turn, isRested(g, "p1", "f")]).toEqual([12, true]);
    const h = set({ ...t, turn: "p2" });
    h.pass();
    expect([h.state.turn, trash(h, "p1")]).toEqual([13, []]);
  });
});

describe("ST11-003 Backlight", () => {
  const B = "ST11-003";
  const U = "P-011";
  const t: Table = { lead: U, theirs: [`a:${C5}`, `b:${C5}!`, `c:${C6}`, `d:${C6}!`, `e:${C2}!`] };
  it("rests a Character of cost 5 or less", () => {
    const g = cast(B, t);
    expect(targets(g)).toEqual(["ko", "rest"]);
    take(g, "rest");
    expect(targets(g).filter((x) => x !== "b" && x !== "e")).toEqual(["a"]);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
    expect([board(g, "p2").length, offers(g)]).toEqual([5, []]);
  });
  it("or K.O.s a rested one of cost 5 or less", () => {
    const g = cast(B, t);
    take(g, "ko");
    expect(targets(g)).toEqual(["b", "e"]);
    take(g, "b");
    expect([board(g, "p2"), isRested(g, "p2", "a")]).toEqual([["a", "c", "d", "e"], false]);
  });
  it("may choose nobody in either", () => {
    for (const way of ["rest", "ko"]) {
      const g = cast(B, t);
      take(g, way);
      decline(g);
      expect([board(g, "p2").length, isRested(g, "p2", "a")]).toEqual([5, false]);
    }
  });
  it("does nothing under another Leader, even with an Uta Character", () => {
    const g = cast(B, { ...t, lead: undefined, mine: ["u:ST16-001"] });
    expect([offers(g), board(g, "p2").length, trash(g, "p1")]).toEqual([[], 5, ["k"]]);
  });
});

describe("ST11-004 New Genesis", () => {
  const N = "ST11-004";
  const U = "P-011";
  const t: Table = { lead: U, don: { active: 1, rested: 3 }, top: ["f:OP06-008", `n:${N}`, `x:${C3}`, "l:OP06-008"] };
  it("adds a FILM card of the top 3, puts the others under the deck and sets a DON!! active", () => {
    const g = cast(N, t);
    expect(targets(g)).toEqual(["f"]);
    take(g, "f");
    order(g, 1, 0);
    howMany(g, 1);
    expect(hand(g, "p1")).toEqual(["f"]);
    expect(deck(g, "p1")[0]).toBe("l");
    expect(deck(g, "p1").slice(-2)).toEqual(["x", "n"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 3]);
  });
  it("sets the DON!! active also when no card is added", () => {
    const g = cast(N, t);
    decline(g);
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    take(g, offers(g)[0]!);
    howMany(g, 1);
    expect([hands(g), active(g, "p1"), deck(g, "p1").length]).toEqual([0, 1, 24]);
    const h = cast(N, { ...t, top: [`x:${C3}`, `y:${C4}`, `n:${N}`] });
    expect(targets(h).filter((o) => !o.startsWith("order:"))).toEqual([]);
  });
  it("may set none active", () => {
    const g = cast(N, t);
    take(g, "f");
    order(g, 0, 1);
    howMany(g, 0);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 4]);
  });
  it("does nothing at all under another Leader", () => {
    const g = cast(N, { ...t, lead: undefined });
    expect([offers(g), hands(g), active(g, "p1"), deck(g, "p1")[0]]).toEqual([[], 0, 0, "f"]);
  });
});

describe("ST11-005 I'm invincible", () => {
  const I = "ST11-005";
  const tired = (g: Game) => g.state.players.p1.leaderRested;
  it("sets an Uta Leader active, who can attack again", () => {
    const g = set({ lead: "P-011", hand: [`k:${I}`] });
    beat(g, ME, FOE);
    expect(canAttack(g, ME)).toBe(false);
    play(g, "k");
    pick(g, ME);
    expect(tired(g)).toBe(false);
    expect(canAttack(g, ME, FOE)).toBe(true);
  });
  it("no other Leader, and no Uta Character", () => {
    const g = cast(I, { tired: true, mine: ["u:ST16-001!"] });
    finish(g);
    expect([tired(g), isRested(g, "p1", "u")]).toEqual([true, true]);
  });
  it("[Trigger]: 1000 for the Leader or a Character, this turn", () => {
    const g = hit(I, { mine: [`m:${C2}`], theirs: [`o:${C2}`] });
    expect(triggerTargets(g)).toEqual(["m", ME].sort());
    triggerOn(g, "m");
    expect([pw(g, "m"), pw(g, ME)]).toEqual([5000, 5000]);
    untilTurn(g, 13);
    expect(pw(g, "m")).toBe(4000);
  });
});

describe("ST12-002 Kuina", () => {
  const K = "ST12-002";
  const t: Table = { mine: [`k:${K}*`], theirs: [`a:${C4}`, `b:${C5}`, `c:${base}`] };
  it("rests to rest a Character of cost 4 or less, even on the turn she is played", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([isRested(g, "p1", "k"), isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([true, true, false]);
    expect(canActivate(g, "k")).toBe(false);
  });
  it("cannot when already rested", () => {
    expect(canActivate(set({ ...t, mine: [`k:${K}!`] }), "k")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    decline(g);
    expect([isRested(g, "p1", "k"), isRested(g, "p2", "a")]).toEqual([true, false]);
  });
  it("[Trigger]: is played", () => {
    const g = hit(K);
    trigger(g);
    finish(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect([isRested(g, "p1", "t"), active(g, "p1")]).toEqual([false, 10]);
  });
});

describe("ST12-006 Yosaku & Johnny", () => {
  const Y = "ST12-006";
  const go = (on = 1, t: Table = {}) => {
    const g = set({ mine: [`k:${Y}`], theirs: [`a:${C2}`, `b:${C2}!`, `c:${C3}`, `d:${C3}!`], don: { active: 3, on: { k: on } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("attacking with a DON!!, rests one of cost 2 or less", () => {
    const g = go();
    expect(targets(g)).toEqual(["ko", "rest"]);
    take(g, "rest");
    expect(targets(g).filter((x) => x !== "b")).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c"), board(g, "p2").length]).toEqual([true, false, 4]);
  });
  it("or K.O.s a rested one of cost 2 or less", () => {
    const g = go();
    take(g, "ko");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect([board(g, "p2"), isRested(g, "p2", "a")]).toEqual([["a", "c", "d"], false]);
  });
  it("may choose nobody", () => {
    const g = go();
    take(g, "ko");
    decline(g);
    expect(board(g, "p2").length).toBe(4);
  });
  it("does nothing without the DON!!", () => {
    expect(offers(go(0))).toEqual([]);
  });
});

describe("ST12-007 Rika", () => {
  const R = "ST12-007";
  const S3 = "OP06-105"; // <Slash>, cost 3
  const S4 = "OP09-016"; // <Slash>, cost 4
  const S5 = "OP09-055"; // <Slash>, cost 5
  const t: Table = { mine: [`a:${S3}!`, `b:${S4}!`, `c:${S5}!`, `d:${C2}!`], don: { active: 4 } };
  const paid = (g: Game) => {
    accept(g);
    return g;
  };
  it("rests two DON!! to set a <Slash> Character of cost 4 or less active", () => {
    const g = paid(cast(R, t));
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 4]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(["a", "b", "c", "d"].map((x) => isRested(g, "p1", x))).toEqual([true, false, true, true]);
    expect(canAttack(g, "b", FOE)).toBe(true);
  });
  it("sets nobody active when the opponent has 2 Life cards", () => {
    const g = cast(R, { ...t, foeLife: 2 });
    accept(g);
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(["a", "b"].map((x) => isRested(g, "p1", x))).toEqual([true, true]);
  });
  it("cannot pay with a single active DON!!", () => {
    const g = cast(R, { ...t, don: { active: 3, rested: 2 } });
    expect(offers(g)).toEqual([]);
    expect([active(g, "p1"), isRested(g, "p1", "b")]).toEqual([1, true]);
  });
  it("may be declined, or choose nobody", () => {
    const g = cast(R, t);
    decline(g);
    expect([active(g, "p1"), isRested(g, "p1", "b")]).toEqual([2, true]);
    const h = paid(cast(R, t));
    decline(h);
    expect([active(h, "p1"), isRested(h, "p1", "b")]).toEqual([0, true]);
  });
});

describe("ST12-008 Roronoa Zoro", () => {
  const go = (on = 1) => {
    const g = set({ mine: ["k:ST12-008"], theirs: [`a:${C6}`, `b:${C7}`, `c:${base}`], don: { active: 3, on: { k: on } } });
    attack(g, "k", FOE);
    return g;
  };
  it("attacking with a DON!!, rests a Character of cost 6 or less, which cannot block then", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([true, false]);
  });
  it("may choose nobody", () => {
    const g = go();
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("does nothing without the DON!!", () => {
    expect(offers(go(0))).toEqual([]);
  });
});
describe("ST12-011 Sanji", () => {
  const S = "ST12-011";
  const go = (cards5: number, on = 1, t: Table = {}) => {
    const g = set({ mine: [`k:${S}`], hand: same(cards5), don: { active: 3, on: { k: on } }, ...t });
    attack(g, "k", FOE);
    settle(g);
    return g;
  };
  it("attacking with a DON!! and 5 cards, gains 2000 until one's next turn", () => {
    const g = go(5);
    expect(pw(g, "k")).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(5000);
    untilTurn(g, 13);
    expect(pw(g, "k")).toBe(3000);
  });
  it("not with 6 cards, nor without the DON!!", () => {
    expect(pw(go(6), "k")).toBe(4000);
    expect(pw(go(5, 0), "k")).toBe(3000);
  });
  it("keeps it when the hand grows afterwards", () => {
    const g = go(5);
    untilTurn(g, 12);
    beat(g, FOE, ME);
    expect(hands(g)).toBe(6);
    expect(pw(g, "k")).toBe(5000);
  });
  it("adds up when it attacks twice", () => {
    const g = go(1, 1, { lead: "ST12-001", mine: [`k:${S}`, `m:${C2}`], don: { active: 3, leader: 1, on: { k: 1 } } });
    attack(g, ME, FOE);
    accept(g);
    pick(g, "m");
    pick(g, "k");
    settle(g);
    expect(isRested(g, "p1", "k")).toBe(false);
    beat(g, "k", FOE);
    expect(pw(g, "k")).toBe(8000);
  });
});

describe("ST12-012 Charlotte Pudding", () => {
  const P = "ST12-012";
  it("goes back to the hand, and her DON!! to the cost area", () => {
    const g = set({ mine: [`k:${P}`, `m:${base}`], don: { active: 2, on: { k: 1 } } });
    activate(g, "k");
    finish(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["m"], ["k"]]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
    expect(canPlay(g, "k")).toBe(true);
  });
  it("also when rested, and on the turn she is played", () => {
    for (const mine of [[`k:${P}!`], [`k:${P}*`]]) {
      const g = set({ mine });
      activate(g, "k");
      expect(hand(g, "p1")).toEqual(["k"]);
    }
  });
});

describe("ST12-013 Zeff", () => {
  const Z = "ST12-013";
  const top = [`x:${C3}`, `y:${C4}`, `z:${C5}`];
  const attackWith = (card: string) => {
    const g = set({ mine: [`k:${Z}`], top: [`t:${card}`, `n:${C6}`] });
    attack(g, "k", FOE);
    return g;
  };
  it("played, puts the top 3 back on top in any order", () => {
    const g = cast(Z, { top });
    expect(wheres(g)).toEqual(["bottom", "top"]);
    put(g, "top", 0, 1, 2);
    const h = cast(Z, { top });
    put(h, "top", 1, 2, 0);
    const orders = [deck(g, "p1").slice(0, 3), deck(h, "p1").slice(0, 3)];
    expect(orders.map(sorted)).toEqual([["x", "y", "z"], ["x", "y", "z"]]);
    expect(orders[0]).not.toEqual(orders[1]);
    expect([hands(g), deck(g, "p1").length]).toEqual([0, 23]);
  });
  it("or at the bottom in any order", () => {
    const g = cast(Z, { top });
    put(g, "bottom", 2, 0, 1);
    expect(deck(g, "p1").slice(-3)).toEqual(["z", "x", "y"]);
    expect(deck(g, "p1")[0]).toBe("p1-deck-1");
  });
  it("attacking, reveals a Character of cost 2 and plays it rested", () => {
    const g = attackWith(C2);
    expect(targets(g)).toEqual(["t"]);
    take(g, "t");
    expect([board(g, "p1"), isRested(g, "p1", "t"), deck(g, "p1")[0], active(g, "p1")]).toEqual([["k", "t"], true, "n", 10]);
  });
  it("or leaves it on top or at the bottom", () => {
    const g = attackWith(C2);
    decline(g);
    expect(wheres(g)).toEqual(["bottom", "top"]);
    put(g, "top", 0);
    expect(deck(g, "p1")[0]).toBe("t");
    const h = attackWith(C2);
    decline(h);
    put(h, "bottom", 0);
    expect([deck(h, "p1")[0], deck(h, "p1").at(-1), board(h, "p1")]).toEqual(["n", "t", ["k"]]);
  });
  it("plays no Character of cost 1 or 3, nor an Event of cost 2", () => {
    for (const card of [base, C3, "ST12-016"]) {
      const g = attackWith(card);
      expect(offers(g)).not.toContain("t");
      expect(wheres(g)).toEqual(["bottom", "top"]);
    }
  });
});

describe("ST12-014 Duval", () => {
  const D = "ST12-014";
  const top = [`x:${C3}`, `y:${C4}`, `z:${C5}`];
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${D}`] })).toBe(true);
    expect(blocks("k", { mine: [`k:${D}!`] })).toBe(false);
  });
  it("played, puts the top 3 back on top or at the bottom", () => {
    const g = cast(D, { top });
    expect(wheres(g)).toEqual(["bottom", "top"]);
    put(g, "bottom", 1, 0, 2);
    expect([deck(g, "p1").slice(-3), hands(g)]).toEqual([["y", "x", "z"], 0]);
    const h = cast(D, { top });
    put(h, "top", 0, 2, 1);
    expect(sorted(deck(h, "p1").slice(0, 3))).toEqual(["x", "y", "z"]);
  });
  it("works with 2 cards in the deck", () => {
    const b = bare().withHand("p1", cards(`k:${D}`)).withState((s) => {
      s.players.p1.deck = cards(`x:${C3}`, `y:${C4}`);
    });
    const g = b.build();
    play(g, "k");
    put(g, "bottom", 1, 0);
    expect(deck(g, "p1")).toEqual(["y", "x"]);
  });
});

describe("ST12-016 Lion Strike", () => {
  const L = "ST12-016";
  const t: Table = { theirs: [`a:${C4}`, `b:${C5}`, `c:${base}`], mine: [`m:${base}`] };
  const some = (g: Game) => targets(g).filter((x) => x !== FOE);
  it("[Main]: rests a Character of cost 4 or less", () => {
    const g = cast(L, t);
    expect(some(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([true, false]);
  });
  it("may choose nobody", () => {
    const g = cast(L, t);
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("[Counter]: rests one, which cannot attack then", () => {
    const g = raid({ ...t, hand: [`k:${L}`] });
    toCounter(g);
    counterEvent(g, "k");
    expect(some(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([active(g, "p1"), pw(g, ME)]).toEqual([8, 5000]);
    settle(g);
    expect([canAttack(g, "a"), canAttack(g, "c")]).toEqual([false, true]);
  });
  it("[Trigger]: does the same as [Main]", () => {
    const g = hit(L, t);
    expect(triggerTargets(g).filter((x) => x !== FOE)).toEqual(["a", "c"]);
    triggerOn(g, "c");
    expect([isRested(g, "p2", "c"), isRested(g, "p2", "a"), active(g, "p1")]).toEqual([true, false, 10]);
  });
});

describe("ST12-017 Plastic Surgery Shot", () => {
  const P = "ST12-017";
  const go = (card: string, t: Table = {}) => {
    const g = raid({ hand: [`k:${P}`], mine: [`m:${base}`], top: [`t:${card}`, `n:${C6}`], ...t });
    toCounter(g);
    counterEvent(g, "k");
    return g;
  };
  it("gives 2000 for the battle and plays a revealed Character of cost 2", () => {
    const g = go(C2);
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, ME);
    expect(defense(g)).toBe(7000);
    take(g, "t");
    expect([sorted(board(g, "p1")), isRested(g, "p1", "t"), deck(g, "p1")[0]]).toEqual([["m", "t"], false, "n"]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("can leave the card on top or at the bottom", () => {
    const g = go(C2);
    take(g, ME);
    decline(g);
    put(g, "top", 0);
    expect([deck(g, "p1")[0], board(g, "p1")]).toEqual(["t", ["m"]]);
    const h = go(C2);
    take(h, ME);
    decline(h);
    put(h, "bottom", 0);
    expect([deck(h, "p1")[0], deck(h, "p1").at(-1)]).toEqual(["n", "t"]);
  });
  it("plays no Character of cost 1 or 3, nor an Event of cost 2", () => {
    for (const card of [base, C3, "ST12-016"]) {
      const g = go(card);
      take(g, ME);
      expect(offers(g)).not.toContain("t");
      expect(wheres(g)).toEqual(["bottom", "top"]);
    }
  });
  it("reveals also when nobody gains the power", () => {
    const g = go(C2);
    decline(g);
    take(g, "t");
    expect([defense(g), sorted(board(g, "p1"))]).toEqual([5000, ["m", "t"]]);
  });
});

describe("ST13-005 Emporio.Ivankov", () => {
  const I = "ST13-005";
  const lives = [`a:${C2}`, `b:${C3}`, `c:${C4}`];
  const t: Table = { life: lives, hand: [`x:${C5}`, `y:${C4}`, `z:${C6}`, "w:ST14-010"] };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${I}`] })).toBe(true);
  });
  it("trashes the top Life card to put a Character of cost 5 on top, face-down", () => {
    const g = cast(I, t);
    accept(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(targets(g)).toEqual(["w", "x"]);
    take(g, "x");
    expect([life(g, "p1"), sorted(hand(g, "p1"))]).toEqual([["x", "b", "c"], ["w", "y", "z"]]);
    expect(g.state.players.p1.life[0]!.faceUp ?? false).toBe(false);
  });
  it("or the bottom one, and may add none", () => {
    const g = cast(I, t);
    accept(g);
    take(g, "c");
    decline(g);
    expect([life(g, "p1"), trash(g, "p1"), hands(g)]).toEqual([["a", "b"], ["c"], 4]);
  });
  it("adds nothing without a Character of cost 5", () => {
    const g = cast(I, { ...t, hand: [`y:${C4}`, `z:${C6}`, "e:ST10-016"] });
    accept(g);
    pick(g, "a");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect([life(g, "p1"), hands(g)]).toEqual([["b", "c"], 3]);
  });
  it("may be declined, and cannot be paid with no Life", () => {
    const g = cast(I, t);
    decline(g);
    expect([life(g, "p1"), hands(g)]).toEqual([["a", "b", "c"], 4]);
    const h = cast(I, { ...t, life: 0 });
    accept(h);
    pick(h, "x");
    expect([life(h, "p1"), hands(h)]).toEqual([[], 4]);
  });
});

describe("ST13-006 Curly.Dadan", () => {
  const D = "ST13-006";
  const three = ["s:ST13-007", "a:ST13-010", "l:ST13-014"];
  /** Takes these when they are on offer, declines the rest; returns whatever was ever on offer. */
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
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${D}`] })).toBe(true);
  });
  it("plays one of each of the three, active and for free", () => {
    const g = cast(D, { hand: three });
    wish(g, "s", "a", "l");
    expect([sorted(board(g, "p1")), hands(g), active(g, "p1")]).toEqual([["a", "k", "l", "s"], 0, 5]);
    expect(isRested(g, "p1", "s")).toBe(false);
  });
  it("only one of a name, whichever it is", () => {
    const g = cast(D, { hand: ["l:ST13-014", "l2:ST16-005", "s:ST13-007"] });
    wish(g, "l2", "l", "s");
    expect([sorted(board(g, "p1")), hand(g, "p1")]).toEqual([["k", "l2", "s"], ["l"]]);
  });
  it("none of cost 1 or 3, nor another name of cost 2", () => {
    const g = cast(D, { hand: ["l:ST23-004", "s:P-044", `j:${C2}`, "s5:ST13-008"] });
    expect(wish(g, "l", "s", "j", "s5")).toEqual([]);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("may leave out any of them", () => {
    const g = cast(D, { hand: three });
    wish(g, "a");
    expect([sorted(board(g, "p1")), hands(g)]).toEqual([["a", "k"], 2]);
    const h = cast(D, { hand: three });
    wish(h);
    expect(board(h, "p1")).toEqual(["k"]);
  });
});

describe("ST13-008 Sabo", () => {
  const S = "ST13-008";
  const t: Table = { life: [`a:${C2}`, `b:${C3}`, `c:${C4}`], theirs: [`x:${C5}`, `y:${C6}`, `z:${base}`] };
  it("trashes a Life card from either end to K.O. a Character of cost 5 or less", () => {
    for (const [end, left] of [["a", ["b", "c"]], ["c", ["a", "b"]]] as const) {
      const g = cast(S, t);
      accept(g);
      expect(targets(g)).toEqual(["a", "c"]);
      take(g, end);
      expect(targets(g)).toEqual(["x", "z"]);
      take(g, "x");
      expect([life(g, "p1"), trash(g, "p1"), board(g, "p2")]).toEqual([left, [end], ["y", "z"]]);
    }
  });
  it("may be declined, or choose nobody", () => {
    const g = cast(S, t);
    decline(g);
    expect([life(g, "p1").length, board(g, "p2").length, offers(g)]).toEqual([3, 3, []]);
    const h = cast(S, t);
    accept(h);
    take(h, "a");
    decline(h);
    expect([life(h, "p1").length, board(h, "p2").length]).toEqual([2, 3]);
  });
  it("K.O.s nobody with no Life card to pay", () => {
    const g = cast(S, { ...t, life: 0 });
    accept(g);
    pick(g, "x");
    expect(board(g, "p2").length).toBe(3);
  });
  it("can pay with the last Life card", () => {
    const g = cast(S, { ...t, life: [`a:${C2}`] });
    accept(g);
    pick(g, "a");
    take(g, "x");
    expect([life(g, "p1"), board(g, "p2")]).toEqual([[], ["y", "z"]]);
  });
});

describe("ST13-009 Shanks", () => {
  const S = "ST13-009";
  const t: Table = { life: [`a:${C2}`, `b:${C3}^`, `c:${C4}^`], foeHand: same(7) };
  const up = (g: Game) => g.state.players.p1.life.filter((c) => c.faceUp).map((c) => c.instanceId);
  it("turns any face-up Life card down to trash the opponent's top Life card", () => {
    const g = cast(S, t);
    accept(g);
    expect(targets(g)).toEqual(["b", "c"]);
    take(g, "b");
    expect(up(g)).toEqual(["c"]);
    const top = life(g, "p2")[0]!;
    pick(g, ...targets(g), "apply");
    expect(life(g, "p2")).toHaveLength(2);
    expect(trash(g, "p2")).toEqual([top]);
    expect(life(g, "p1")).toEqual(["a", "b", "c"]);
  });
  it("trashes nothing when the opponent has 6 cards", () => {
    const g = cast(S, { ...t, foeHand: same(6) });
    accept(g);
    pick(g, "b");
    finish(g);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("cannot be paid without a face-up Life card", () => {
    const g = cast(S, { ...t, life: [`a:${C2}`, `b:${C3}`] });
    expect(offers(g)).toEqual([]);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("may be declined, or trash none", () => {
    const g = cast(S, t);
    decline(g);
    expect([up(g), life(g, "p2").length]).toEqual([["b", "c"], 3]);
    const h = cast(S, t);
    accept(h);
    take(h, "b");
    decline(h);
    expect([up(h), life(h, "p2").length]).toEqual([["c"], 3]);
  });
});
/** Cost of one of ours, with every change. */
const co = (g: Game, id: string) => cost(g.state, "p1", id);
const CREW = "ST14-013"; // black Straw Hat Crew, cost 6, power 8000
const CREW4 = "ST14-005"; // black Straw Hat Crew, cost 4
const RED = "ST21-005"; // red Straw Hat Crew
const BLACK = "OP05-083"; // black, not of the crew

describe("ST14-002 Usopp", () => {
  const U = "ST14-002";
  const go = (mine: string[], on = 1, t: Table = {}) => {
    const g = set({ mine: [`k:${U}`, ...mine], theirs: [`a:${C4}`, `b:${C5}`, `c:${base}`], don: { active: 5, on: { k: on } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("attacking with a DON!! beside a Character of cost 8, K.O.s one of cost 4 or less", () => {
    const g = go([`m:${C8}`]);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(board(g, "p2")).toEqual(["b", "c"]);
  });
  it("may choose nobody", () => {
    const g = go([`m:${C8}`]);
    decline(g);
    expect(board(g, "p2").length).toBe(3);
  });
  it("not beside cost 7, nor for an opposing cost 8, nor without the DON!!", () => {
    expect(offers(go([`m:${C7}`]))).toEqual([]);
    expect(offers(go([], 1, { theirs: [`a:${C4}`, `b:${C8}`] }))).toEqual([]);
    expect(offers(go([`m:${C8}`], 0))).toEqual([]);
  });
  it("counts its own raised cost", () => {
    const g = set({ mine: [`k:${U}`, "h:ST14-011", "i:ST14-011", "j:ST14-011"], theirs: [`a:${C4}`], don: { active: 1, on: { k: 1 } } });
    for (const id of ["h", "i", "j"]) {
      activate(g, id);
      accept(g);
      take(g, "k");
    }
    expect(co(g, "k")).toBe(9);
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["a"]);
  });
});

/** The three that raise a cost by 2: what may be chosen, and how long it lasts. */
const crew: Table = { mine: [`c:${CREW}`, `r:${RED}`, `b:${BLACK}`], theirs: [`o:${CREW}`] };
const raise = (number: string, t: Table = {}) => {
  const g = set({ ...crew, ...t, mine: [`k:${number}`, ...(t.mine ?? crew.mine!)] });
  activate(g, "k");
  accept(g);
  return g;
};
const lasts = (g: Game) => {
  const seen = [co(g, "c")];
  untilTurn(g, 12);
  seen.push(co(g, "c"));
  untilTurn(g, 13);
  return [...seen, co(g, "c")];
};

describe("ST14-004 Jinbe", () => {
  const J = "ST14-004";
  it("raises the cost of a black Straw Hat Crew Character by 2, to the end of the opponent's turn", () => {
    const g = raise(J);
    expect(targets(g)).toEqual(["c"]);
    choose(g, "c");
    expect([co(g, "r"), co(g, "b"), isRested(g, "p1", "k")]).toEqual([2, 2, false]);
    expect(lasts(g)).toEqual([8, 8, 6]);
  });
  it("once per turn", () => {
    const g = raise(J);
    choose(g, "c");
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("may choose nobody, and two of them add up", () => {
    const g = raise(J);
    decline(g);
    expect(co(g, "c")).toBe(6);
    const h = raise(J, { mine: [...crew.mine!, `k2:${J}`] });
    choose(h, "c");
    activate(h, "k2");
    choose(h, "c");
    expect(co(h, "c")).toBe(10);
  });
});

describe("ST14-006 Nami", () => {
  const N = "ST14-006";
  const go = (n: number, mine: string[], t: Table = {}) => hands(cast(N, { hand: same(n), mine, ...t })) - n;
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${N}`] })).toBe(true);
  });
  it("played with 6 other cards beside a Character of cost 8, draws 1", () => {
    expect(go(6, [`m:${C8}`])).toBe(1);
    expect(go(0, [`m:${C10}`])).toBe(1);
  });
  it("not with 7 cards", () => {
    expect(go(7, [`m:${C8}`])).toBe(0);
  });
  it("not beside cost 7, nor for an opposing cost 8", () => {
    expect(go(2, [`m:${C7}`])).toBe(0);
    expect(go(2, [], { theirs: [`o:${C8}`] })).toBe(0);
  });
  it("counts a cost raised to 8", () => {
    const g = set({ mine: ["j:ST14-004", `c:${CREW}`], hand: [`k:${N}`] });
    activate(g, "j");
    take(g, "c");
    play(g, "k");
    expect(hands(g)).toBe(1);
  });
});

describe("ST14-008 Haredas", () => {
  const H = "ST14-008";
  const h = { hand: [`h:${base}`], top: [`x:${C2}`] };
  it("rests: raises a black Straw Hat Crew Character by 2, and with cost 8 draws 1 and trashes 1", () => {
    const g = raise(H, h);
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(targets(g)).toEqual(["c"]);
    take(g, "c");
    expect(targets(g)).toEqual(["h", "x"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["x"], ["h"]]);
    expect(lasts(g)).toEqual([8, 8, 6]);
  });
  it("draws nothing when nobody reaches cost 8", () => {
    const g = raise(H, h);
    decline(g);
    expect([offers(g), hand(g, "p1"), co(g, "c")]).toEqual([[], ["h"], 6]);
    const f = raise(H, { ...h, mine: [`c:ST14-010`] });
    take(f, "c");
    expect([co(f, "c"), offers(f), hand(f, "p1")]).toEqual([7, [], ["h"]]);
  });
  it("draws also when nobody can be raised, beside cost 8", () => {
    const g = raise(H, { ...h, mine: [`m:${C8}`] });
    expect(targets(g)).toEqual(["h", "x"]);
    take(g, "x");
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  it("cannot when rested, and can on the turn he is played", () => {
    expect(canActivate(set({ ...crew, mine: [`k:${H}!`, `c:${CREW}`] }), "k")).toBe(false);
    expect(canActivate(set({ ...crew, mine: [`k:${H}*`, `c:${CREW}`] }), "k")).toBe(true);
  });
});

describe("ST14-009 Franky", () => {
  const F = "ST14-009";
  const t = (mate: string, on = 1): Table => ({ mine: [`k:${F}`, `m:${mate}`], don: { active: 5, on: { k: on } } });
  it("in the opponent's turn with a DON!! beside cost 6, resists effects and has 2000 more", () => {
    const g = blast("k", t(C6));
    expect(board(g, "p1")).toEqual(["k", "m"]);
    expect(pw(g, "k")).toBe(8000);
  });
  it("not beside cost 5, nor without the DON!!", () => {
    for (const x of [t(C5), t(C6, 0)]) {
      const g = set({ ...x, turn: "p2" });
      expect(pw(g, "k")).toBe(6000);
      expect(board(blast("k", x), "p1")).toEqual(["m"]);
    }
  });
  it("an opposing cost 6 does not count", () => {
    expect(board(blast("k", { mine: [`k:${F}`], theirs: [`o:${C6}`], don: { on: { k: 1 } } }), "p1")).toEqual([]);
  });
  it("counts its own raised cost", () => {
    const g = set({ mine: [`k:${F}`, "h:ST14-011"], don: { active: 3, on: { k: 1 } }, foeHand: ["any:EB01-059"] });
    activate(g, "h");
    accept(g);
    take(g, "k");
    untilTurn(g, 12);
    expect([co(g, "k"), pw(g, "k")]).toEqual([7, 8000]);
    play(g, "any");
    pick(g, "k");
    finish(g);
    expect(sorted(board(g, "p1"))).toEqual(["h", "k"]);
  });
  it("has only the DON!! in one's own turn", () => {
    expect(pw(set(t(C6)), "k")).toBe(7000);
  });
  it("still falls in battle, and goes back to the hand", () => {
    const g = set({ ...t(C6), mine: [`k:${F}!`, `m:${C6}`], theirs: [`a:${C6}`], turn: "p2" });
    beat(g, "a", "k");
    expect(board(g, "p1")).toEqual(["m"]);
    const h = set({ ...t(C6), mine: [`k:${F}!`, `m:${C6}`], theirs: [`a:${C5}`], turn: "p2" });
    beat(h, "a", "k");
    expect(board(h, "p1")).toEqual(["k", "m"]);
    expect(hand(foePlays(BOUNCE, "k", t(C6)), "p1")).toEqual(["k"]);
  });
});

describe("ST14-011 Heracles", () => {
  const H = "ST14-011";
  it("rests to raise the cost of a black Straw Hat Crew Character by 2, to the end of the opponent's turn", () => {
    const g = raise(H);
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(targets(g)).toEqual(["c"]);
    take(g, "c");
    expect(offers(g)).toEqual([]);
    expect(lasts(g)).toEqual([8, 8, 6]);
  });
  it("may choose nobody", () => {
    const g = raise(H);
    decline(g);
    expect([co(g, "c"), isRested(g, "p1", "k")]).toEqual([6, true]);
  });
  it("cannot when rested, and can on the turn he is played", () => {
    expect(canActivate(set({ ...crew, mine: [`k:${H}!`, `c:${CREW}`] }), "k")).toBe(false);
    expect(canActivate(set({ ...crew, mine: [`k:${H}*`, `c:${CREW}`] }), "k")).toBe(true);
  });
});

describe("ST14-012 Monkey.D.Luffy", () => {
  const L = "ST14-012";
  it("can attack at once beside a Character of cost 10", () => {
    const g = cast(L, { mine: [`m:${C10}`] });
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
  it("not alone, beside cost 9, nor for an opposing cost 10", () => {
    expect(canAttack(cast(L), "k")).toBe(false);
    expect(canAttack(cast(L, { mine: ["m:OP07-085"] }), "k")).toBe(false);
    expect(canAttack(cast(L, { theirs: [`o:${C10}`] }), "k")).toBe(false);
  });
  it("counts its own cost raised to 10", () => {
    const g = cast(L, { mine: ["h:ST14-011"] });
    expect(canAttack(g, "k")).toBe(false);
    activate(g, "h");
    accept(g);
    take(g, "k");
    expect(co(g, "k")).toBe(10);
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
});

describe("ST14-014 Gum-Gum Giant Rifle", () => {
  const R = "ST14-014";
  const go = (mine: string[], t: Table = {}) => {
    const g = raid({ hand: [`k:${R}`], mine, ...t });
    toCounter(g);
    if (canCounterNow(g)) counterEvent(g, "k");
    return g;
  };
  const canCounterNow = (g: Game) => g.legalActions(g.player).some((a) => a.type === "activate-counter-event");
  it("beside a Character of cost 8, gives 3000 for the battle", () => {
    const g = go([`m:${C8}`]);
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("gives nothing beside cost 7, nor for an opposing cost 8", () => {
    for (const g of [go([`m:${C7}`]), go([], { theirs: [`o:${C8}`] })]) {
      expect(targets(g)).toEqual([]);
      expect(defense(g)).toBe(5000);
    }
  });
  it("[Trigger]: takes back a Character of cost 2 or less from the trash", () => {
    const t: Table = { trash: [`a:${C2}`, `b:${base}`, `c:${C3}`, "e:ST14-016"] };
    const g = hit(R, t);
    expect(triggerTargets(g)).toEqual(["a", "b"]);
    triggerOn(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(sorted(trash(g, "p1"))).toEqual(["b", "c", "e", "t"]);
  });
  it("[Trigger]: may take none", () => {
    const g = hit(R, { trash: [`a:${C2}`, `b:${base}`] });
    trigger(g);
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("ST14-015 Phoenix Cannon", () => {
  const P = "ST14-015";
  const foes = [`a:${C2}`, `b:${C3}`, `c:${C5}`, `d:${C6}`];
  it("gives 3000 for the turn, and beside cost 8 K.O.s one of cost 2 or less", () => {
    const g = cast(P, { mine: [`m:${C8}`], theirs: foes });
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, ME);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([pw(g, ME), board(g, "p2")]).toEqual([8000, ["b", "c", "d"]]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("only gives the power beside cost 7", () => {
    const g = cast(P, { mine: [`m:${C7}`], theirs: foes });
    take(g, "m");
    expect([pw(g, "m"), offers(g), board(g, "p2").length]).toEqual([12000, [], 4]);
  });
  it("K.O.s also when nobody gains the power, and may spare all", () => {
    const g = cast(P, { mine: [`m:${C8}`], theirs: foes });
    decline(g);
    take(g, "a");
    expect([pw(g, ME), board(g, "p2").length]).toEqual([5000, 3]);
    const h = cast(P, { mine: [`m:${C8}`], theirs: foes });
    take(h, ME);
    decline(h);
    expect(board(h, "p2").length).toBe(4);
  });
  it("[Trigger]: beside cost 8 K.O.s one of cost 5 or less", () => {
    const g = hit(P, { mine: [`m:${C8}`], theirs: foes });
    expect(triggerTargets(g)).toEqual(["a", "b", "c"]);
    triggerOn(g, "c");
    expect(board(g, "p2")).toEqual(["a", "b", "d"]);
    const h = hit(P, { mine: [`m:${C7}`], theirs: foes });
    if (canTrigger(h)) trigger(h);
    pick(h, "c");
    settle(h);
    expect(board(h, "p2").length).toBe(4);
  });
});

describe("ST14-016 I Have My Crew", () => {
  const I = "ST14-016";
  it("draws 1 and raises the cost of any Character by 3, to the end of the opponent's turn", () => {
    const g = cast(I, { mine: [`c:${CREW4}`, `r:${RED}`, `b:${BLACK}`], theirs: [`o:${C2}`], top: [`x:${C2}`] });
    expect(hand(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(["b", "c", "r"]);
    take(g, "c");
    expect(lasts(g)).toEqual([7, 7, 4]);
  });
  it("draws without any Character, and may choose nobody", () => {
    expect(hands(cast(I))).toBe(1);
    const g = cast(I, { mine: [`c:${CREW4}`] });
    decline(g);
    expect([hands(g), co(g, "c")]).toEqual([1, 4]);
  });
  it("[Trigger]: K.O.s one of cost 3 or less", () => {
    const g = hit(I, { theirs: [`a:${C3}`, `b:${C4}`, `c:${base}`], mine: [`m:${base}`] });
    expect(triggerTargets(g)).toEqual(["a", "c"]);
    triggerOn(g, "a");
    expect([board(g, "p2"), hands(g)]).toEqual([["b", "c"], 0]);
  });
});

describe("ST15-001 Atmos", () => {
  const A = "ST15-001";
  const NEW = "OP17-001"; // Edward.Newgate
  const GIVE = "OP06-017"; // Event that costs a Life card, for 3000 power this turn
  const go = (t: Table = {}) => {
    const g = set({ lead: NEW, mine: [`k:${A}`], ...t });
    beat(g, "k", FOE);
    return g;
  };
  /** Plays the Event and tries to pay it with the top Life card. */
  const give = (g: Game) => {
    if (canPlay(g, "e")) play(g, "e");
    accept(g);
    pick(g, ...life(g, "p1").slice(0, 1), ME);
    return [pw(g, ME), life(g, "p1").length, hands(g)];
  };
  it("having attacked, no Life card can pay for an effect", () => {
    expect(give(go({ hand: [`e:${GIVE}`] }))).toEqual([5000, 3, 0]);
  });
  it("nor be added by an effect, which does the rest", () => {
    const g = go({ hand: ["t:ST15-004"], theirs: [`o:${C4}`] });
    play(g, "t");
    pick(g, "o");
    finish(g);
    expect([pw(g, "o", "p2"), life(g, "p1").length, hands(g)]).toEqual([4000, 3, 0]);
  });
  it("only after the attack, and only in that turn", () => {
    expect(give(set({ lead: NEW, mine: [`k:${A}`], hand: [`e:${GIVE}`] }))).toEqual([8000, 2, 1]);
    const g = go({ hand: [`e:${GIVE}`] });
    untilTurn(g, 13);
    expect(give(g)).toEqual([8000, 2, 2]);
  });
  it("damage in the opponent's turn still gives the card", () => {
    const g = go();
    untilTurn(g, 12);
    beat(g, FOE, ME);
    expect([life(g, "p1").length, hands(g)]).toEqual([2, 1]);
  });
  it("stops nothing under another Leader", () => {
    expect(give(go({ lead: "FIX-LEADER-R", hand: [`e:${GIVE}`] }))).toEqual([8000, 2, 1]);
  });
  it("does not bind the opponent", () => {
    const g = go({ mine: [`k:${A}`, `a:${C7}`], theirs: ["v:ST29-007!"] });
    const before = life(g, "p2").length;
    strike(g, "a", "v");
    accept(g);
    pick(g, life(g, "p2")[0]!);
    finish(g);
    expect([life(g, "p2").length, hands(g, "p2")]).toEqual([before - 1, 4 - before]);
  });
});

describe("ST15-003 Kingdew", () => {
  const K = "ST15-003";
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${K}`] })).toBe(true);
  });
  it("K.O.'d by an effect in the opponent's turn, gives the Leader 2000 for the turn", () => {
    const g = blast("k", { mine: [`k:${K}`] });
    pick(g, ME);
    expect([board(g, "p1"), pw(g, ME)]).toEqual([[], 7000]);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("not when K.O.'d in battle", () => {
    const g = set({ turn: "p2", mine: [`k:${K}!`], theirs: [`a:${C4}`] });
    beat(g, "a", "k");
    expect([board(g, "p1"), pw(g, ME)]).toEqual([[], 5000]);
  });
  it("not when K.O.'d by an effect in one's own turn", () => {
    const g = set({ mine: [`k:${K}`, `a:${C7}`], theirs: ["v:OP16-013!"] });
    strike(g, "a", "v");
    take(g, "k");
    pick(g, ME);
    expect([board(g, "p1"), pw(g, ME)]).toEqual([["a"], 5000]);
  });
  it("not when returned to the hand, nor for the K.O. of another", () => {
    const g = foePlays(BOUNCE, "k", { mine: [`k:${K}`] });
    expect([hand(g, "p1"), pw(g, ME)]).toEqual([["k"], 5000]);
    const h = blast("m", { mine: [`k:${K}`, `m:${C2}`] });
    pick(h, ME);
    expect([board(h, "p1"), pw(h, ME)]).toEqual([["k"], 5000]);
  });
});

describe("ST16-001 Uta", () => {
  const U = "ST16-001";
  const t: Table = { mine: [`k:${U}`, `m:${C2}`], hand: ["f:OP06-008", "e:ST11-004", `c:${base}`], don: { active: 1, rested: 2 } };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${U}`] })).toBe(true);
  });
  it("trashes a FILM card to give a rested DON!! to the Leader or a Character", () => {
    for (const who of ["k", "m", ME]) {
      const g = set(t);
      activate(g, "k");
      accept(g);
      expect(targets(g)).toEqual(["e", "f"]);
      take(g, "e");
      howMany(g, 1);
      take(g, who);
      expect([given(g, who), active(g, "p1"), rested(g, "p1"), trash(g, "p1")]).toEqual([1, 1, 1, ["e"]]);
      expect(isRested(g, "p1", "k")).toBe(false);
      expect(canActivate(g, "k")).toBe(false);
    }
  });
  it("again in one's next turn", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    take(g, "f");
    finish(g);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("may give none", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    take(g, "f");
    decline(g);
    expect([rested(g, "p1"), hands(g)]).toEqual([2, 2]);
  });
  it("needs a FILM card in hand", () => {
    const g = set({ ...t, hand: [`c:${base}`, "p:EB02-020"] });
    if (canActivate(g, "k")) activate(g, "k");
    accept(g);
    finish(g);
    expect([hands(g), rested(g, "p1")]).toEqual([2, 2]);
  });
});

describe("ST16-002 Gordon", () => {
  const G = "ST16-002";
  const t: Table = { mine: [`k:${G}!`, `m:${C2}`], hand: ["a:EB02-020", "b:ST11-004", `c:${base}`, "f:OP06-008"] };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${G}`] })).toBe(true);
  });
  it("trashes two Music cards for 2000 on the Leader, this battle", () => {
    const g = raid(t);
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    take(g, "b");
    if (!offers(g).includes(ME)) decline(g);
    expect(targets(g)).toEqual(["k", "m", ME].sort());
    take(g, ME);
    expect(offers(g)).toEqual([]);
    expect([pw(g, ME), hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([7000, ["c", "f"], ["a", "b"]]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("or one card, for 1000 on a Character", () => {
    const g = raid(t);
    accept(g);
    take(g, "b");
    decline(g);
    take(g, "m");
    expect([pw(g, "m"), pw(g, ME), hands(g)]).toEqual([5000, 5000, 3]);
  });
  it("may be declined, and does nothing without Music", () => {
    const g = raid(t);
    decline(g);
    expect([hands(g), pw(g, ME)]).toEqual([4, 5000]);
    const h = raid({ ...t, hand: [`c:${base}`, "f:OP06-008"] });
    finish(h);
    expect([hands(h), pw(h, ME)]).toEqual([2, 5000]);
  });
  it("again at the next attack, and not on one's own", () => {
    const g = raid({ ...t, theirs: [`x:${C4}`] });
    accept(g);
    take(g, "a");
    decline(g);
    take(g, ME);
    settle(g);
    attack(g, "x", ME);
    accept(g);
    pick(g, "b");
    pick(g, ME);
    expect(pw(g, ME)).toBe(6000);
    const h = set(t);
    attack(h, ME, FOE);
    expect(offers(h)).toEqual([]);
  });
});

describe("ST16-003 Charlotte Katakuri", () => {
  const K = "ST16-003";
  const now = (t: Table) => pw(set({ lead: "OP06-001", mine: [`k:${K}`], ...t }), "k");
  it("under a FILM Leader has 2000 more with 6 rested cards", () => {
    expect(now({ don: { active: 2, rested: 6 } })).toBe(6000);
    expect(now({ don: { active: 4, rested: 6 }, turn: "p2" })).toBe(6000);
  });
  it("not with 5", () => {
    expect(now({ don: { active: 5, rested: 5 } })).toBe(4000);
  });
  it("counts itself, the Leader, other Characters and the Stage", () => {
    expect(now({ don: { rested: 5 }, mine: [`k:${K}!`] })).toBe(6000);
    expect(now({ don: { rested: 2 }, mine: [`k:${K}!`, `m:${C2}!`], tired: true, stage: "OP17-057!" })).toBe(6000);
    expect(now({ don: { rested: 2 }, mine: [`k:${K}!`, `m:${C2}!`], tired: true, stage: "OP17-057" })).toBe(4000);
  });
  it("not the opponent's cards, nor under another Leader", () => {
    expect(now({ don: { rested: 5 }, foeDon: { rested: 6 }, theirs: [`o:${C2}!`], foeTired: true })).toBe(4000);
    expect(now({ don: { rested: 6 }, lead: "FIX-LEADER-R" })).toBe(4000);
  });
});

describe("ST16-005 Monkey.D.Luffy", () => {
  const now = (t: Table) => pw(set({ ...t, mine: ["k:ST16-005", ...(t.mine ?? [])] }), "k");
  it("has 1000 more beside a rested Uta, in either turn", () => {
    expect(now({ mine: ["u:ST16-001!"] })).toBe(4000);
    expect(now({ mine: ["u:ST11-002!", "v:ST16-001!"], turn: "p2" })).toBe(4000);
  });
  it("also with a rested Uta Leader", () => {
    expect(now({ lead: "P-011", tired: true })).toBe(4000);
  });
  it("not beside an active one, another rested card or an opposing Uta", () => {
    expect(now({ mine: ["u:ST16-001"] })).toBe(3000);
    expect(now({ mine: ["g:ST16-002!"] })).toBe(3000);
    expect(now({ theirs: ["u:ST16-001!"] })).toBe(3000);
  });
});

describe("ST17-001 Crocodile", () => {
  const X = "ST17-001";
  const LORD = "P-030"; // The Seven Warlords of the Sea
  it("reveals one of that type: draws 2 and puts a card of the hand on top of the deck", () => {
    const g = cast(X, { top: [`w:${LORD}`, `x:${C2}`, `y:${C3}`], hand: [`h:${base}`] });
    expect(targets(g)).toEqual(["h", "w", "x"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([sorted(hand(g, "p1")), deck(g, "p1").slice(0, 2)]).toEqual([["w", "x"], ["h", "y"]]);
  });
  it("can put a drawn card back, also from an empty hand", () => {
    const g = cast(X, { top: [`w:${LORD}`, `x:${C2}`, `y:${C3}`] });
    take(g, "w");
    expect([hand(g, "p1"), deck(g, "p1").slice(0, 2)]).toEqual([["x"], ["w", "y"]]);
  });
  it("reveals another type: the card stays on top", () => {
    const g = cast(X, { top: [`x:${C2}`, `w:${LORD}`], hand: [`h:${base}`] });
    expect([offers(g), hand(g, "p1"), deck(g, "p1").slice(0, 2)]).toEqual([[], ["h"], ["x", "w"]]);
  });
  it("an Event of that type counts", () => {
    const g = cast(X, { top: ["w:ST38-017", `x:${C2}`] });
    expect(targets(g)).toEqual(["w", "x"]);
  });
});
