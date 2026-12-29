// Referee tests, group G35: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, defense, deck, decline, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";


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
  /** Number of Life cards, or the cards on top of three ("." last: these and no more). "^" means face-up. */
  life?: number | string[];
  foeLife?: number | string[];
  don?: Dons;
  foeDon?: Dons;
  stage?: string;
  foeStage?: string;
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
const lives = (p: PlayerId, l: number | string[]) =>
  typeof l === "number"
    ? lifeOf(p, l)
    : [
        ...l.filter((s) => s !== ".").map((s) => {
          const [id, number] = s.replace("^", "").split(":") as [string, string];
          return instance(id, number, s.endsWith("^") ? { faceUp: true } : {});
        }),
        ...(l.includes(".") ? [] : lifeOf(p, Math.max(0, 3 - l.length))),
      ];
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
  if (t.life !== undefined) b.withLife("p1", lives("p1", t.life));
  if (t.foeLife !== undefined) b.withLife("p2", lives("p2", t.foeLife));
  if (t.don) dons(b, "p1", t.don);
  if (t.foeDon) dons(b, "p2", t.foeDon);
  if (t.stage) b.withStage("p1", instance("stage", t.stage));
  if (t.foeStage) b.withStage("p2", instance("foeStage", t.foeStage));
  if (t.tired) b.withRestedLeader("p1");
  return b.build();
};
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
/** Chooses the most of "up to N DON!!", when the engine asks. */
const mostDon = (g: Game) => {
  const all = offers(g)
    .filter((o) => /^don-\d+$/.test(o))
    .sort((a, b) => Number(b.slice(4)) - Number(a.slice(4)));
  if (all.length > 0) take(g, all[0]!);
};
/** Ends the battle without defending. */
const settle = (g: Game) => {
  for (let i = 0; i < 12 && g.state.phase !== "main" && g.state.phase !== "finished"; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger")
      g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
/** Answers every question with a yes, the most DON!! or the first card, while the same player is asked. */
const finishYes = (g: Game) => {
  const player = g.player;
  for (let i = 0; i < 10 && g.player === player && offers(g).length > 0; i += 1) {
    const all = offers(g);
    if (all.some((o) => /^don-\d+$/.test(o))) mostDon(g);
    else take(g, all.find((o) => o !== "skip" && o !== "done") ?? all[0]!);
  }
};
/** p2's turn: its Leader hits p1, whose top Life card is `card`; the [Trigger] is used when offered. */
const hit = (card: string, t: Table = {}) => {
  const g = set({ life: [`t:${card}`], ...t, turn: "p2" });
  strike(g, FOE, ME);
  return g;
};
const sorted = (list: string[]) => [...list].sort();
const top = (n = 1, p: PlayerId = "p1") => `${p}-deck-${n}`;

const same = (n: number, id = "v", number = "FIX-001") => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
/** Attack that ends with nobody defending, [Trigger] included. */
const beat = (g: Game, a: string, b: string) => {
  attack(g, a, b);
  settle(g);
};
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
/** Puts the cards looked at on one side of the deck, all together, in this order. */
const stack = (g: Game, side: "top" | "bottom", ...permutation: number[]) => {
  const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:") && a.summary.includes(`at the ${side}`));
  if (asked.type !== "resolve-effect") return;
  const optionId = asked.optionId.replace(/order:[\d,]*/, `order:${permutation.join(",")}`);
  g.submit({ ...asked, optionId, actionId: asked.actionId.replace(/order:[\d,]*/, `order:${permutation.join(",")}`) } as never);
};
const given = (g: Game, id: string, p: PlayerId = "p1") =>
  id.endsWith("leader") ? g.state.players[p].leaderAttachedDon.length : (g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon ?? []).length;
const BIG = "EB02-004"; // cost 8, power 10000
const KOE = "OP18-115"; // Event: K.O., cost 5 or less
const HAND = "OP09-058"; // Event: to the hand, cost 6 or less

const saver = (g: Game) => offers(g).find((o) => /^(mechanic|replace):/.test(o));
/** Accepts the replacement, whenever it is asked. */
const save = (g: Game) => {
  expect(saver(g)).toBeDefined();
  for (let i = 0; i < 5 && saver(g); i += 1) take(g, saver(g)!);
};
/** An opposing attack that p1 may block with `b`. */
const blocks = (number: string) => {
  const g = set({ turn: "p2", mine: [`b:${number}`] });
  attack(g, FOE, ME);
  block(g, "b");
  expect(isRested(g, "p1", "b")).toBe(true);
  expect(defense(g)).toBe(pw(g, "b"));
  settle(g);
  expect(life(g, "p1")).toHaveLength(3);
  const h = set({ turn: "p2", mine: [`b:${number}!`] });
  attack(h, FOE, ME);
  expect(canBlock(h, "b")).toBe(false);
};
/** p1 plays the Character `t` that takes 4 from the cost of an opposing Character. */
const TSURU = "ST06-008";
const cheaper = (g: Game, id: string) => {
  play(g, "t");
  take(g, id);
};


const STAGE1 = "OP04-096"; // Stage, cost 1, no choice to make
const STAGE2 = "EB02-009"; // Stage, cost 2
const FM = "OP06-020"; // Fish-Man Leader
const MER = "OP11-022"; // Merfolk Leader
const NOVA = "OP12-020"; // Supernovas Leader, <Slash>
const LORD = "OP14-001"; // Seven Warlords of the Sea Leader
const KUJA = "OP14-041"; // Boa Hancock, Kuja Pirates Leader
const ACE = "ST13-002"; // Portgas.D.Ace Leader
const UNDER = "OP06-058"; // Event: up to 2 under the deck, cost 6 or less
/** p2's turn: a 10000 Character attacks the rested `id` of p1. */
const crush = (id: string, number: string, t: Table = {}) => {
  const g = set({ turn: "p2", theirs: [`big:${BIG}`], ...t, mine: [`${id}:${number}!`, ...(t.mine ?? [])] });
  strike(g, "big", id);
  return g;
};
/** p2's turn: an Event of p2 K.O.s `id` of p1. */
const shoot = (id: string, t: Table) => {
  const g = set({ turn: "p2", ...t, foeHand: [`k:${KOE}`, ...(t.foeHand ?? [])] });
  play(g, "k");
  choose(g, id);
  return g;
};
/** Plays `number` from the hand, as card "n". */
const enter = (number: string, t: Table = {}) => {
  const g = set({ ...t, hand: [`n:${number}`, ...(t.hand ?? [])] });
  play(g, "n");
  return g;
};
const skipTrigger = (g: Game) => g.play({ type: "resolve-trigger", optionId: "skip" });
const give = (g: Game, id: string, n: number) => {
  for (let i = 0; i < n; i += 1) g.play({ type: "attach-don", targetInstanceId: id });
};
/** p2 attacks p1's Leader; stops at the first question. */
const swung = (t: Table) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return g;
};
const mayBlock = (t: Table, id: string) => {
  const g = swung(t);
  if (offers(g).length > 0) finish(g);
  return canBlock(g, id);
};
/** Looks at five different cards: only `wanted` can be taken; the others go to the bottom in the order asked. */
const digs = (g: Game, five: string[], wanted: string[]) => {
  const names = five.map((s) => s.split(":")[0]!);
  expect(targets(g)).toEqual(sorted(wanted));
  const size = deck(g, "p1").length;
  take(g, wanted[0]!);
  expect(hand(g, "p1")).toContain(wanted[0]);
  const rest = names.filter((n) => n !== wanted[0]);
  order(g, 3, 1, 0, 2);
  expect(deck(g, "p1").slice(-4)).toEqual([3, 1, 0, 2].map((i) => rest[i]));
  expect([deck(g, "p1").length, deck(g, "p1")[0], offers(g)]).toEqual([size - 1, top(), []]);
};
/** Takes nothing: the five go to the bottom. */
const digsNothing = (g: Game, five: string[]) => {
  const held = hand(g, "p1").length;
  if (canDecline(g)) decline(g);
  finish(g);
  expect(hand(g, "p1")).toHaveLength(held);
  expect(sorted(deck(g, "p1").slice(-5))).toEqual(sorted(five.map((s) => s.split(":")[0]!)));
  expect(deck(g, "p1")[0]).toBe(top());
};

describe("OP06-112 Raizo", () => {
  it("attacking, trashes a card to rest one DON!! of the opponent", () => {
    const g = set({ mine: ["r:OP06-112"], hand: ["x:FIX-001"] });
    attack(g, "r", FOE);
    accept(g);
    choose(g, "x");
    mostDon(g);
    expect([trash(g, "p1"), active(g, "p2"), rested(g, "p2"), active(g, "p1")]).toEqual([["x"], 9, 1, 10]);
  });
  it("may refuse, and cannot with an empty hand", () => {
    const g = set({ mine: ["r:OP06-112"], hand: ["x:FIX-001"] });
    attack(g, "r", FOE);
    decline(g);
    expect([hand(g, "p1"), active(g, "p2")]).toEqual([["x"], 10]);
    const h = set({ mine: ["r:OP06-112"] });
    attack(h, "r", FOE);
    expect([offers(h), active(h, "p2")]).toEqual([[], 10]);
  });
  it("may rest none after paying", () => {
    const g = set({ mine: ["r:OP06-112"], hand: ["x:FIX-001"] });
    attack(g, "r", FOE);
    accept(g);
    choose(g, "x");
    decline(g);
    expect([trash(g, "p1"), active(g, "p2")]).toEqual([["x"], 10]);
  });
  it("[Trigger] plays it with the opponent at 3 Life or less, not at 4", () => {
    for (const foeLife of [3, 0]) {
      const g = hit("OP06-112", { foeLife });
      trigger(g);
      expect([board(g, "p1"), isRested(g, "p1", "t"), active(g, "p1"), hand(g, "p1")]).toEqual([["t"], false, 10, []]);
    }
    const h = hit("OP06-112", { foeLife: 4 });
    if (canTrigger(h)) trigger(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP06-113 Raki", () => {
  it("blocks beside another Shandian Warrior", () => {
    const g = swung({ mine: ["r:OP06-113", "s:OP06-105!"] });
    block(g, "r");
    expect(isRested(g, "p1", "r")).toBe(true);
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["r"], 3]);
  });
  it("does not alone, beside another Raki, another type or an opposing Shandian Warrior", () => {
    expect(mayBlock({ mine: ["r:OP06-113"] }, "r")).toBe(false);
    expect(mayBlock({ mine: ["r:OP06-113", "s:OP15-112"] }, "r")).toBe(false);
    expect(mayBlock({ mine: ["r:OP06-113", "s:OP05-110"] }, "r")).toBe(false);
    expect(mayBlock({ mine: ["r:OP06-113"], theirs: ["s:OP06-105"] }, "r")).toBe(false);
  });
  it("cannot block when rested", () => {
    expect(mayBlock({ mine: ["r:OP06-113!", "s:OP06-105"] }, "r")).toBe(false);
  });
});

describe("OP07-004 Curly.Dadan", () => {
  const five = ["zero:OP07-030", "two:FIX-001", "three:ST21-013", "event:OP07-016", "isle:OP04-096"];
  it("trashes a card to look for a Character with 2000 power or less", () => {
    const g = enter("OP07-004", { hand: ["x:FIX-001"], top: five });
    accept(g);
    choose(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    digs(g, five, ["two", "zero"]);
  });
  it("may take nothing", () => {
    const g = enter("OP07-004", { hand: ["x:FIX-001"], top: five });
    accept(g);
    choose(g, "x");
    digsNothing(g, five);
  });
  it("may refuse the cost, and cannot pay it with an empty hand", () => {
    const g = enter("OP07-004", { hand: ["x:FIX-001"], top: five });
    decline(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], offers(g)]).toEqual([["x"], "zero", []]);
    const h = enter("OP07-004", { top: five });
    expect([offers(h), deck(h, "p1")[0]]).toEqual([[], "zero"]);
  });
});

describe("OP07-008 Mr. Tanaka", () => {
  it("blocks, unless rested", () => blocks("OP07-008"));
  it("[Trigger] is played for free, or kept in the hand", () => {
    const g = hit("OP07-008");
    trigger(g);
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["t"], 10]);
    const h = hit("OP07-008");
    skipTrigger(h);
    expect([board(h, "p1"), hand(h, "p1")]).toEqual([[], ["t"]]);
  });
});

describe("OP07-009 Dogura & Magura", () => {
  const mine = ["a:ST30-002", "b:ST21-013", "green:OP08-027", `two:ST21-005`];
  it("gives a red Character of cost 1 two damage, this turn only", () => {
    const g = enter("OP07-009", { mine, theirs: ["foe:FIX-001"], foeLife: 5 });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    give(g, "b", 2);
    give(g, "a", 3);
    beat(g, "b", FOE);
    expect(life(g, "p2")).toHaveLength(3);
    beat(g, "a", FOE);
    expect(life(g, "p2")).toHaveLength(2);
    untilTurn(g, 13);
    give(g, "b", 2);
    beat(g, "b", FOE);
    expect(life(g, "p2")).toHaveLength(1);
  });
  it("may choose nobody", () => {
    const g = enter("OP07-009", { mine });
    decline(g);
    give(g, "b", 2);
    beat(g, "b", FOE);
    expect(life(g, "p2")).toHaveLength(2);
  });
  it("finds nobody among other colours and costs, itself included", () => {
    expect(targets(enter("OP07-009", { mine: mine.slice(2) }))).toEqual([]);
  });
});

describe("OP07-010 Baccarat", () => {
  const t = { mine: ["b:OP07-010", "m:FIX-001"], hand: ["x:FIX-001", "y:FIX-002"] };
  const pay = (g: Game, id: string, to: string) => {
    accept(g);
    take(g, id);
    take(g, to);
  };
  it("blocks, unless rested", () => {
    expect(mayBlock({ mine: ["b:OP07-010"] }, "b")).toBe(true);
    expect(mayBlock({ mine: ["b:OP07-010!"] }, "b")).toBe(false);
  });
  it("trashes a card to give 2000 for the battle, once in the turn", () => {
    const g = set({ ...t, turn: "p2", theirs: [`a:${C3}`] });
    attack(g, FOE, ME);
    accept(g);
    take(g, "x");
    expect(targets(g)).toEqual(["b", "m", ME].sort());
    take(g, ME);
    expect([defense(g), trash(g, "p1")]).toEqual([7000, ["x"]]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
    attack(g, "a", ME);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["y"]]);
  });
  it("can help a Character, and again in the next turn of the opponent", () => {
    const g = swung(t);
    pay(g, "x", "m");
    expect(pw(g, "m")).toBe(4000);
    settle(g);
    expect(pw(g, "m")).toBe(2000);
    untilTurn(g, 14);
    attack(g, FOE, ME);
    pay(g, "y", "b");
    expect(pw(g, "b")).toBe(6000);
  });
  it("refused at the first attack, can be used at the second", () => {
    const g = set({ ...t, turn: "p2", theirs: [`a:${C3}`] });
    attack(g, FOE, ME);
    decline(g);
    expect(hand(g, "p1")).toEqual(["x", "y"]);
    settle(g);
    attack(g, "a", ME);
    pay(g, "x", ME);
    expect(defense(g)).toBe(7000);
  });
  it("is silent with an empty hand, and when its own side attacks", () => {
    expect(offers(swung({ mine: t.mine }))).toEqual([]);
    const g = set(t);
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP07-011 Bluejam", () => {
  const theirs = ["zero:OP07-030", "two:FIX-001", "three:OP08-027", `big:${C4}`];
  it("with a DON!!, K.O.s one with 2000 power or less", () => {
    const g = set({ mine: ["b:OP07-011", "m:FIX-001"], theirs, don: { on: { b: 1 } } });
    attack(g, "b", FOE);
    expect(targets(g)).toEqual(["two", "zero"]);
    take(g, "two");
    expect(trash(g, "p2")).toEqual(["two"]);
  });
  it("counts the power as it is now, and may spare all", () => {
    const g = set({ hand: ["p:OP07-012"], mine: ["b:OP07-011"], theirs: ["three:OP08-027"], don: { active: 2, on: { b: 1 } } });
    play(g, "p");
    take(g, "three");
    attack(g, "b", FOE);
    expect(targets(g)).toEqual(["three"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["three"]);
  });
  it("does nothing without a DON!! of its own", () => {
    const g = set({ mine: ["b:OP07-011"], theirs, don: { active: 3, leader: 2 } });
    attack(g, "b", FOE);
    expect([offers(g), board(g, "p2").length]).toEqual([[], 4]);
  });
});

describe("OP07-012 Porchemy", () => {
  it("takes 1000 from an opposing Character for the turn", () => {
    const g = enter("OP07-012", { mine: ["m:FIX-001"], theirs: [`a:${C3}`, "b:FIX-001"] });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([4000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("may choose nobody", () => {
    const g = enter("OP07-012", { theirs: [`a:${C3}`, "b:FIX-001"] });
    decline(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([5000, 2000]);
  });
});

describe("OP07-013 Masked Deuce", () => {
  const five = ["ace:ST22-010", "red:OP07-016", "blue:OP07-055", "char:FIX-001", "isle:OP04-096"];
  it("under Ace, looks for an Ace or a red Event", () => {
    digs(enter("OP07-013", { lead: ACE, top: five }), five, ["ace", "red"]);
    digs(enter("OP07-013", { lead: ACE, top: five }), five, ["red", "ace"]);
  });
  it("may take nothing", () => {
    digsNothing(enter("OP07-013", { lead: ACE, top: five }), five);
  });
  it("does nothing under another Leader", () => {
    const g = enter("OP07-013", { top: five, mine: ["m:ST22-010"] });
    expect([offers(g), deck(g, "p1")[0], hand(g, "p1")]).toEqual([[], "ace", []]);
  });
});

describe("OP07-014 Moda", () => {
  it("gives 2000 to one Ace, Leader or Character, for the turn", () => {
    const t = { lead: ACE, mine: ["ace:ST22-010", `m:${C4}`] };
    const g = enter("OP07-014", t);
    expect(targets(g)).toEqual(["ace", ME].sort());
    take(g, "ace");
    expect([pw(g, "ace"), pw(g, ME)]).toEqual([8000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "ace")).toBe(6000);
    const h = enter("OP07-014", t);
    take(h, ME);
    expect(pw(h, ME)).toBe(7000);
  });
  it("may choose nobody, and helps no other name", () => {
    const g = enter("OP07-014", { lead: ACE, mine: ["ace:ST22-010"] });
    decline(g);
    expect([pw(g, "ace"), pw(g, ME)]).toEqual([6000, 5000]);
    expect(targets(enter("OP07-014", { mine: [`m:${C4}`], theirs: ["ace:ST22-010"] }))).toEqual([]);
  });
  it("does nothing when played in the opponent's turn", () => {
    const g = hit("OP14-018", { lead: ACE, mine: ["ace:ST22-010"], hand: ["n:OP07-014"] });
    trigger(g);
    choose(g, "n");
    expect(board(g, "p1")).toEqual(["ace", "n"]);
    expect([offers(g), pw(g, "ace"), pw(g, ME)]).toEqual([[], 6000, 5000]);
  });
});

describe("OP07-016 Galaxy Wink", () => {
  const t = { mine: ["h:OP05-012", "m:FIX-001"], theirs: [`a:${C3}`, "b:OP05-012"] };
  it("gives 2000 to a Revolutionary, then takes 1000 from an opponent, for the turn", () => {
    const g = enter("OP07-016", t);
    expect(targets(g)).toEqual(["h"]);
    take(g, "h");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "h"), pw(g, "a", "p2"), active(g, "p1")]).toEqual([7000, 4000, 9]);
    untilTurn(g, 12);
    expect([pw(g, "h"), pw(g, "a", "p2")]).toEqual([5000, 5000]);
  });
  it("can do the second part alone, or the first alone", () => {
    const g = enter("OP07-016", t);
    decline(g);
    take(g, "b");
    expect([pw(g, "h"), pw(g, "b", "p2")]).toEqual([5000, 4000]);
    const h = enter("OP07-016", t);
    take(h, "h");
    decline(h);
    expect([pw(h, "h"), pw(h, "a", "p2")]).toEqual([7000, 5000]);
  });
  it("without a Revolutionary, still weakens an opponent", () => {
    const g = enter("OP07-016", { mine: ["m:FIX-001"], theirs: t.theirs });
    if (targets(g).length === 0) decline(g);
    expect(targets(g)).toEqual(["a", "b"]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("OP07-016", t);
    trigger(g);
    take(g, "h");
    take(g, "a");
    expect([pw(g, "h"), pw(g, "a", "p2"), active(g, "p1")]).toEqual([7000, 4000, 10]);
  });
});

describe("OP07-017 Dragon Breath", () => {
  const theirs = ["a:FIX-001", "b:OP08-027", "c:FIX-002"];
  it("K.O.s a Character with 3000 power or less and a Stage of cost 1", () => {
    const g = enter("OP07-017", { mine: ["m:FIX-001"], stage: STAGE1, theirs, foeStage: STAGE1 });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    choose(g, "foeStage");
    expect(sorted(trash(g, "p2"))).toEqual(["b", "foeStage"]);
    expect([g.state.players.p1.stage?.instanceId, active(g, "p1")]).toEqual(["stage", 8]);
  });
  it("works on a Character with no Stage in play, or on a Stage alone", () => {
    const g = enter("OP07-017", { theirs });
    take(g, "a");
    expect([trash(g, "p2"), offers(g)]).toEqual([["a"], []]);
    const h = enter("OP07-017", { theirs, foeStage: STAGE1 });
    decline(h);
    choose(h, "foeStage");
    expect(trash(h, "p2")).toEqual(["foeStage"]);
  });
  it("leaves a Stage of cost 2, and may spare the other Stage", () => {
    const g = enter("OP07-017", { theirs, foeStage: STAGE2 });
    take(g, "a");
    expect([trash(g, "p2"), offers(g)]).toEqual([["a"], []]);
    const h = enter("OP07-017", { theirs, foeStage: STAGE1 });
    take(h, "a");
    decline(h);
    expect(trash(h, "p2")).toEqual(["a"]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("OP07-017", { theirs, foeStage: STAGE1 });
    trigger(g);
    take(g, "a");
    choose(g, "foeStage");
    expect([sorted(trash(g, "p2")), active(g, "p1")]).toEqual([["a", "foeStage"], 10]);
  });
});

describe("OP07-018 KEEP OUT", () => {
  const start = (t: Table = {}) => {
    const g = swung({ hand: ["e:OP07-018"], mine: ["h:OP05-012", "m:FIX-001"], ...t });
    toCounter(g);
    return g;
  };
  it("[Counter] gives 2000 to a Revolutionary until its player's next turn ends", () => {
    const g = start();
    counterEvent(g, "e");
    choose(g, "h");
    expect([pw(g, "h"), pw(g, "m"), pw(g, ME), active(g, "p1")]).toEqual([7000, 2000, 5000, 9]);
    settle(g);
    expect(pw(g, "h")).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, "h")).toBe(7000);
    untilTurn(g, 14);
    expect(pw(g, "h")).toBe(5000);
  });
  it("finds only Revolutionary Characters, not a Leader", () => {
    const g = start({ lead: "OP05-002", mine: ["h:OP05-012", "k:EB05-041", "m:FIX-001"], theirs: ["o:OP05-012"] });
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["h", "k"]);
    decline(g);
    expect([pw(g, "h"), pw(g, "k")]).toEqual([5000, 4000]);
  });
  it("comes back after the opponent sets the power to 0 for one turn", () => {
    const g = start({ foeHand: ["ain:OP07-002"] });
    counterEvent(g, "e");
    choose(g, "h");
    settle(g);
    play(g, "ain");
    take(g, "h");
    expect(pw(g, "h")).toBe(0);
    untilTurn(g, 13);
    expect(pw(g, "h")).toBe(7000);
  });
  it("[Trigger] lasts as long", () => {
    const g = hit("OP07-018", { mine: ["h:OP05-012", "m:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["h"]);
    triggerOn(g, "h");
    expect(pw(g, "h")).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, "h")).toBe(7000);
    untilTurn(g, 14);
    expect(pw(g, "h")).toBe(5000);
  });
  it("is no [Main] Event", () => {
    expect(canPlay(set({ hand: ["e:OP07-018"], mine: ["h:OP05-012"] }), "e")).toBe(false);
  });
});

const KO7 = "ST10-016"; // Event: K.O., 7000 power or less
/** p2's turn: p2 plays the Event `number` at `id`. */
const cast = (number: string, id: string, t: Table) => {
  const g = set({ turn: "p2", ...t, foeHand: [`k:${number}`, ...(t.foeHand ?? [])] });
  play(g, "k");
  hitWith(g, id);
  return g;
};
/** Chooses `id`, when the engine lets it be chosen, and nothing else. */
const hitWith = (g: Game, id: string) => {
  if (offers(g).includes(id)) take(g, id);
  if (g.player === "p2" && canDecline(g)) decline(g);
};

describe("OP07-020 Aladine", () => {
  const own = ["f:OP05-012", "m:OP06-025", "four:OP07-027", "o:FIX-001", "e:OP06-040"];
  it("blocks, unless rested", () => blocks("OP07-020"));
  it("K.O.'d in battle, plays a Fish-Man or a Merfolk of cost 3 or less", () => {
    const g = crush("al", "OP07-020", { lead: FM, hand: own });
    expect(targets(g)).toEqual(["f", "m"]);
    take(g, "f");
    expect([board(g, "p1"), isRested(g, "p1", "f"), active(g, "p1"), trash(g, "p1")]).toEqual([["f"], false, 10, ["al"]]);
  });
  it("K.O.'d by an effect, does the same, or plays nobody", () => {
    const g = shoot("al", { lead: FM, hand: own, mine: ["al:OP07-020"] });
    expect(targets(g)).toEqual(["f", "m"]);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 5]);
  });
  it("does nothing under a Merfolk or another Leader", () => {
    for (const lead of [MER, NOVA]) {
      const g = crush("al", "OP07-020", { lead, hand: own });
      expect([trash(g, "p1"), offers(g), board(g, "p1")]).toEqual([["al"], [], []]);
    }
  });
  it("does nothing when returned to the hand", () => {
    const g = cast(HAND, "al", { lead: FM, hand: own, mine: ["al:OP07-020"] });
    expect([hand(g, "p1").length, offers(g)]).toEqual([6, []]);
  });
});

describe("OP07-021 Urouge", () => {
  const end = (g: Game) => {
    g.pass();
    if (g.state.turnPlayerId === "p1") {
      if (offers(g).some((o) => o.startsWith("don-"))) mostDon(g);
      else accept(g);
    }
  };
  it("blocks, unless rested", () => blocks("OP07-021"));
  it("sets one DON!! as active when its player's turn ends", () => {
    const g = set({ mine: ["u:OP07-021"], don: { active: 3, rested: 4 } });
    end(g);
    expect([g.state.turnPlayerId, active(g, "p1"), rested(g, "p1")]).toEqual(["p2", 4, 3]);
  });
  it("two of them set two", () => {
    const g = set({ mine: ["u:OP07-021", "v:OP07-021!"], don: { rested: 4 } });
    for (let i = 0; i < 4 && g.state.turnPlayerId === "p1"; i += 1) {
      if (offers(g).length > 0) finishYes(g);
      else g.pass();
    }
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 2]);
  });
  it("may leave them all rested", () => {
    const g = set({ mine: ["u:OP07-021"], don: { active: 3, rested: 6 } });
    g.pass();
    decline(g);
    expect([g.state.turnPlayerId, active(g, "p1"), rested(g, "p1")]).toEqual(["p2", 3, 6]);
  });
  it("changes nothing with no rested DON!!", () => {
    const g = set({ mine: ["u:OP07-021"], don: { active: 3, leader: 1 } });
    end(g);
    expect([active(g, "p1"), rested(g, "p1"), given(g, ME)]).toEqual([3, 0, 1]);
  });
  it("cannot, after a Smoker has forbidden it for the turn", () => {
    const g = set({ mine: ["u:OP07-021", "s:OP10-030"], don: { active: 3, rested: 4 } });
    activate(g, "s");
    if (offers(g).length > 0) finishYes(g);
    expect(active(g, "p1")).toBe(4);
    end(g);
    expect([g.state.turnPlayerId, active(g, "p1"), rested(g, "p1")]).toEqual(["p2", 4, 3]);
  });
});

describe("OP07-023 Caribou", () => {
  const at = (don: Dons, turn: PlayerId = "p1") => pw(set({ turn, mine: ["c:OP07-023"], don }), "c");
  it("has 1000 more with 6 rested DON!!, in either turn", () => {
    expect([at({ rested: 6, active: 4 }), at({ rested: 10 }), at({ rested: 6 }, "p2")]).toEqual([6000, 6000, 6000]);
  });
  it("has not with 5, active and given ones left out", () => {
    expect([at({ rested: 5, active: 5 }), at({ rested: 5, active: 3, leader: 2 }), at({ rested: 5, on: { c: 1 } }, "p2")]).toEqual([5000, 5000, 5000]);
  });
  it("ignores the DON!! of the opponent", () => {
    expect(pw(set({ mine: ["c:OP07-023"], foeDon: { rested: 8 } }), "c")).toBe(5000);
  });
  it("blocks, unless rested", () => blocks("OP07-023"));
});

describe("OP07-024 Koala", () => {
  const mine = ["k:OP07-024", "f:OP05-012", "five:OP12-023", "six:OP06-037", "isle:EB03-015"];
  it("rests to let a Fish-Man of cost 5 or less block that attack", () => {
    const g = swung({ mine, theirs: ["o:OP05-012"] });
    accept(g);
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(targets(g)).toEqual(["f", "five"]);
    take(g, "five");
    expect([canBlock(g, "f"), canBlock(g, "k")]).toEqual([false, false]);
    block(g, "five");
    settle(g);
    expect([life(g, "p1").length, trash(g, "p1")]).toEqual([3, []]);
  });
  it("lasts for the other attacks of the turn, and no longer", () => {
    const g = set({ turn: "p2", mine, theirs: [`a:${C3}`] });
    attack(g, FOE, ME);
    accept(g);
    take(g, "f");
    settle(g);
    attack(g, "a", ME);
    expect([offers(g), canBlock(g, "f")]).toEqual([[], true]);
    settle(g);
    untilTurn(g, 14);
    attack(g, FOE, ME);
    decline(g);
    expect(canBlock(g, "f")).toBe(false);
  });
  it("may refuse, and cannot when rested", () => {
    const g = swung({ mine });
    decline(g);
    expect([isRested(g, "p1", "k"), canBlock(g, "f")]).toEqual([false, false]);
    expect(offers(swung({ mine: ["k:OP07-024!", "f:OP05-012"] }))).toEqual([]);
  });
});

describe("OP07-025 Coribou", () => {
  const own = ["c4:OP07-023", "y4:OP10-104", "c1:OP11-083", "c5:OP17-101", "o:FIX-001"];
  it("plays a Caribou of cost 4 or less, rested", () => {
    const g = enter("OP07-025", { hand: own });
    expect(targets(g)).toEqual(["c1", "c4", "y4"]);
    take(g, "c4");
    expect([board(g, "p1"), isRested(g, "p1", "c4"), isRested(g, "p1", "n"), active(g, "p1")]).toEqual([["n", "c4"], true, false, 7]);
  });
  it("may play none, or have none", () => {
    const g = enter("OP07-025", { hand: own });
    decline(g);
    expect(board(g, "p1")).toEqual(["n"]);
    expect(targets(enter("OP07-025", { hand: own.slice(3) }))).toEqual([]);
  });
});

describe("OP07-029 Basil Hawkins", () => {
  const mine = ["h:OP07-029"];
  const theirs = ["a:FIX-001", "b:FIX-002", "z:FIX-001!"];
  it("blocks under a Supernovas Leader only", () => {
    expect(mayBlock({ lead: NOVA, mine }, "h")).toBe(true);
    expect(mayBlock({ lead: FM, mine }, "h")).toBe(false);
    expect(mayBlock({ lead: NOVA, mine: ["h:OP07-029!"] }, "h")).toBe(false);
  });
  it("stays on the field by resting an active opposing Character", () => {
    for (const number of [KO7, HAND, UNDER]) {
      const g = cast(number, "h", { mine, theirs });
      save(g);
      expect(targets(g)).toEqual(["a", "b"]);
      take(g, "b");
      expect([board(g, "p1"), isRested(g, "p1", "h"), isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([["h"], false, false, true]);
    }
  });
  it("may be let go", () => {
    const g = cast(HAND, "h", { mine, theirs });
    take(g, offers(g).find((o) => o !== saver(g))!);
    expect([hand(g, "p1"), isRested(g, "p2", "a")]).toEqual([["h"], false]);
  });
  it("works once in a turn, and again in a later one", () => {
    for (const again of [12, 14]) {
      const g = cast(HAND, "h", { mine, theirs, foeHand: [`k2:${HAND}`] });
      save(g);
      choose(g, "a");
      untilTurn(g, again);
      play(g, "k2");
      hitWith(g, "h");
      if (again === 12) expect([saver(g), hand(g, "p1")]).toEqual([undefined, ["h"]]);
      else expect(saver(g)).toBeDefined();
    }
  });
  it("cannot with no active Character to rest, or only one that cannot be rested", () => {
    const g = cast(HAND, "h", { mine, theirs: ["z:FIX-001!"] });
    expect([saver(g), hand(g, "p1")]).toEqual([undefined, ["h"]]);
    const h = cast(HAND, "h", { mine, theirs: ["i:OP12-021"], foe: "OP14-020", foeDon: { active: 4, rested: 6 } });
    expect([saver(h), hand(h, "p1")]).toEqual([undefined, ["h"]]);
    const k = cast(HAND, "h", { mine, theirs: ["i:OP12-021"], foe: "OP14-020" });
    expect(saver(k)).toBeDefined();
  });
  it("stays while the other card of the same effect leaves", () => {
    const g = set({ turn: "p2", mine: [...mine, "m:FIX-001"], theirs, foeHand: [`k:${UNDER}`] });
    play(g, "k");
    take(g, "m");
    take(g, "h");
    for (let i = 0; i < 5 && offers(g).length > 0; i += 1) take(g, saver(g) ?? offers(g)[0]!);
    expect([board(g, "p1"), deck(g, "p1").at(-1), isRested(g, "p2", "a")]).toEqual([["h"], "m", true]);
  });
  it("does not help in battle, against our own effects, or another Character", () => {
    const g = crush("h", "OP07-029", { theirs: [`big:${BIG}`, ...theirs] });
    expect([offers(g), trash(g, "p1")]).toEqual([[], ["h"]]);
    const h = enter(UNDER, { mine, theirs });
    take(h, "h");
    finish(h);
    expect([board(h, "p1"), isRested(h, "p2", "a")]).toEqual([[], false]);
    const k = cast(HAND, "m", { mine: [...mine, "m:FIX-001"], theirs });
    expect([saver(k), hand(k, "p1")]).toEqual([undefined, ["m"]]);
  });
});

describe("OP07-030 Pappag", () => {
  it("blocks beside a Camie of any kind", () => {
    for (const number of ["OP06-025", "EB03-015!"]) expect(mayBlock({ mine: ["p:OP07-030", `c:${number}`] }, "p")).toBe(true);
  });
  it("does not alone, or with a Camie in the hand or on the other side", () => {
    expect(mayBlock({ mine: ["p:OP07-030", "f:OP05-012"], hand: ["c:OP06-025"] }, "p")).toBe(false);
    expect(mayBlock({ mine: ["p:OP07-030"], theirs: ["c:OP06-025"] }, "p")).toBe(false);
  });
  it("cannot when rested", () => {
    expect(mayBlock({ mine: ["p:OP07-030!", "c:OP06-025"] }, "p")).toBe(false);
  });
});

describe("OP07-032 Fisher Tiger", () => {
  const theirs = [`six:${C6}`, `seven:${C7}`, "one:FIX-001"];
  it("can attack rested Characters, not the Leader, the turn it is played", () => {
    const g = enter("OP07-032", { theirs: ["r:FIX-001!", "a:FIX-001"] });
    expect(offers(g)).toEqual([]);
    expect([canAttack(g, "n", "r"), canAttack(g, "n", "a"), canAttack(g, "n", FOE)]).toEqual([true, false, false]);
    beat(g, "n", "r");
    expect(trash(g, "p2")).toEqual(["r"]);
    untilTurn(g, 13);
    expect(canAttack(g, "n", FOE)).toBe(true);
  });
  it("under a Fish-Man or Merfolk Leader rests one of cost 6 or less, and can attack it", () => {
    for (const lead of [FM, MER]) {
      const g = enter("OP07-032", { lead, theirs });
      expect(targets(g)).toEqual(["one", "six"]);
      take(g, "six");
      expect([isRested(g, "p2", "six"), isRested(g, "p2", "one"), canAttack(g, "n", "six")]).toEqual([true, false, true]);
    }
  });
  it("may rest nobody, and does not rest under another Leader", () => {
    const g = enter("OP07-032", { lead: FM, theirs });
    decline(g);
    expect(isRested(g, "p2", "one")).toBe(false);
    expect(offers(enter("OP07-032", { lead: NOVA, theirs }))).toEqual([]);
  });
});

describe("OP07-033 Monkey.D.Luffy", () => {
  const mine = ["l:OP07-033", `three:${C3}`, `four:${C4}`];
  it("with three Characters, saves those of cost 3 or less from an opposing K.O.", () => {
    expect(board(cast(KOE, "three", { mine }), "p1")).toEqual(["l", "three", "four"]);
    expect(trash(cast(KOE, "four", { mine }), "p1")).toEqual(["four"]);
    expect(trash(cast(KOE, "l", { mine }), "p1")).toEqual(["l"]);
  });
  it("does not with two", () => {
    expect(trash(cast(KOE, "three", { mine: mine.slice(0, 2), theirs: ["a:FIX-001", "b:FIX-002"] }), "p1")).toEqual(["three"]);
  });
  it("does not save another Luffy, even a cheap one", () => {
    expect(trash(cast(KOE, "small", { mine: [...mine, "small:ST23-004"] }), "p1")).toEqual(["small"]);
  });
  it("counts the cost as it is now", () => {
    const g = set({ turn: "p2", mine, foeHand: [`t:${TSURU}`, `k:${KOE}`] });
    cheaper(g, "four");
    play(g, "k");
    hitWith(g, "four");
    expect(board(g, "p1")).toContain("four");
  });
  it("does not help in battle, against a return, or against our own effects", () => {
    expect(trash(crush("small", "FIX-001", { mine }), "p1")).toEqual(["small"]);
    expect(hand(cast(HAND, "three", { mine }), "p1")).toEqual(["three"]);
    const g = set({ mine: [...mine, "h:OP05-087"], theirs: ["a:FIX-001"], don: { on: { h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    choose(g, "three");
    expect(trash(g, "p1")).toEqual(["three"]);
  });
});

describe("OP07-034 Roronoa Zoro", () => {
  it("attacking with three Characters, gains 2000 for the turn", () => {
    const g = set({ mine: ["z:OP07-034", "a:FIX-001!", "b:FIX-001"] });
    expect(pw(g, "z")).toBe(2000);
    attack(g, "z", FOE);
    expect([pw(g, "z"), pw(g, "b")]).toEqual([4000, 2000]);
    settle(g);
    expect(pw(g, "z")).toBe(4000);
    untilTurn(g, 12);
    expect(pw(g, "z")).toBe(2000);
  });
  it("gains nothing with two, whatever the opponent has, or when another attacks", () => {
    const g = set({ mine: ["z:OP07-034", "a:FIX-001"], theirs: ["c:FIX-001", "d:FIX-001"] });
    attack(g, "z", FOE);
    expect(pw(g, "z")).toBe(2000);
    const h = set({ mine: ["z:OP07-034", "a:FIX-001", "b:FIX-001"] });
    attack(h, "a", FOE);
    expect(pw(h, "z")).toBe(2000);
  });
});

describe("OP07-035 Karmic Punishment", () => {
  const start = (n: number, t: Table = {}) => {
    const g = swung({ hand: ["e:OP07-035"], mine: same(n), ...t });
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("[Counter] gives 2000, and 1000 more with three Characters", () => {
    for (const [n, total] of [[2, 7000], [3, 8000]] as const) {
      const g = start(n);
      expect(targets(g)).toEqual([ME, ...same(n).map((s) => s.split(":")[0]!)].sort());
      take(g, ME);
      expect([defense(g), active(g, "p1"), offers(g)]).toEqual([total, 9, []]);
      settle(g);
      expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
    }
  });
  it("[Counter] gives both parts to the same Character", () => {
    const g = start(3);
    take(g, "v1");
    expect([pw(g, "v1"), pw(g, "v0"), defense(g), offers(g)]).toEqual([5000, 2000, 5000, []]);
  });
  it("[Counter] gives nothing when nobody is chosen", () => {
    const g = start(3);
    decline(g);
    if (offers(g).length > 0) finish(g);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger] K.O.s a rested opponent of cost 4 or less", () => {
    const theirs = [`a:${C4}!`, `b:${C5}!`, "c:FIX-001"];
    const g = hit("OP07-035", { theirs });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([trash(g, "p2"), active(g, "p1")]).toEqual([["a"], 10]);
  });
});

describe("OP07-037 More Pizza!!", () => {
  const five = ["char:OP14-008", "event:OP07-035", "self:OP07-037", "o:FIX-001", "isle:OP04-096"];
  it("looks for a Supernovas card, not another copy of itself", () => {
    const g = enter("OP07-037", { top: five });
    expect([active(g, "p1"), trash(g, "p1").length <= 1]).toEqual([9, true]);
    digs(g, five, ["char", "event"]);
    digs(enter("OP07-037", { top: five }), five, ["event", "char"]);
  });
  it("may take nothing", () => {
    digsNothing(enter("OP07-037", { top: five }), five);
  });
  it("[Trigger] draws one card", () => {
    const g = hit("OP07-037");
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["t"]]);
  });
});

describe("OP07-039 Edward Weevil", () => {
  const three = ["a:FIX-001", "b:FIX-002", "c:ST21-013"];
  it("with a DON!!, reorders three cards on top or at the bottom", () => {
    for (const side of ["top", "bottom"] as const) {
      const g = set({ mine: ["w:OP07-039"], top: three, don: { on: { w: 1 } } });
      attack(g, "w", FOE);
      stack(g, side, 1, 0, 2);
      // On top the cards go one by one: the last named is the first to be drawn.
      if (side === "top") expect(deck(g, "p1").slice(0, 4)).toEqual(["c", "a", "b", top()]);
      else expect([deck(g, "p1")[0], ...deck(g, "p1").slice(-3)]).toEqual([top(), "b", "a", "c"]);
      expect([deck(g, "p1").length, hand(g, "p1"), offers(g)]).toEqual([23, [], []]);
    }
  });
  it("does nothing without a DON!! of its own", () => {
    const g = set({ mine: ["w:OP07-039"], top: three, don: { leader: 2, active: 3 } });
    attack(g, "w", FOE);
    expect([offers(g), deck(g, "p1")[0]]).toEqual([[], "a"]);
  });
});

describe("OP07-041 Gloriosa (Grandma Nyon)", () => {
  const five = ["lily:OP08-048", "kuja:OP07-055", "self:OP07-041", "other:OP14-103", "boa:OP16-112"];
  it("looks for an Amazon Lily or Kuja Pirates card, no Gloriosa", () => {
    digs(enter("OP07-041", { top: five }), five, ["kuja", "lily", "boa"]);
    digs(enter("OP07-041", { top: five }), five, ["lily", "kuja", "boa"]);
  });
  it("may take nothing, and finds nothing in other types", () => {
    digsNothing(enter("OP07-041", { top: five }), five);
    const rest = ["a:FIX-001", "b:FIX-002", "c:ST21-013", "d:OP07-041", "e:OP14-103"];
    const g = enter("OP07-041", { top: rest });
    expect(targets(g).filter((o) => !o.startsWith("order"))).toEqual([]);
    digsNothing(g, rest);
  });
});

const LADY = "OP07-038"; // Boa Hancock Leader, silent in the opponent's turn
const GERMA = "OP12-041"; // Vinsmoke Family Leader, silent when DON!! go back
const LILY = "OP08-048"; // Amazon Lily, cost 4
const KUJA6 = "OP16-112"; // [Boa Hancock], Kuja Pirates, cost 6
const VIVI = "ST37-013"; // [On K.O.]: plays a Character from the hand

describe("OP07-042 Gecko Moria", () => {
  const mine = ["g:OP07-042", "m:FIX-001!", `v:${C7}`, "other:OP07-083"];
  it("stays by placing another Character, no Moria, under the deck", () => {
    for (const number of [KOE, HAND, UNDER]) {
      const g = cast(number, "g", { lead: LORD, mine });
      save(g);
      expect(targets(g)).toEqual(["m", "v"]);
      take(g, "m");
      expect([board(g, "p1"), deck(g, "p1").at(-1), deck(g, "p1").length]).toEqual([["g", "v", "other"], "m", 21]);
      expect([trash(g, "p1"), hand(g, "p1")]).toEqual([[], []]);
    }
  });
  it("stays when it would be trashed by a Character", () => {
    const g = set({ turn: "p2", lead: LORD, mine, foeHand: ["k:OP09-009"] });
    play(g, "k");
    take(g, "g");
    save(g);
    take(g, "m");
    expect([board(g, "p1"), trash(g, "p1"), deck(g, "p1").at(-1)]).toEqual([["g", "v", "other"], [], "m"]);
  });
  it("stays while the other card of the same effect leaves", () => {
    const g = set({ turn: "p2", lead: LORD, mine: ["g:OP07-042", "m:FIX-001", "w:FIX-002"], foeHand: [`k:${UNDER}`] });
    play(g, "k");
    take(g, "m");
    take(g, "g");
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1) take(g, saver(g) ?? (offers(g).includes("w") ? "w" : offers(g)[0]!));
    expect([board(g, "p1"), sorted(deck(g, "p1").slice(-2))]).toEqual([["g"], ["m", "w"]]);
  });
  it("may be let go", () => {
    const g = cast(KOE, "g", { lead: LORD, mine });
    take(g, offers(g).find((o) => o !== saver(g))!);
    expect([trash(g, "p1"), board(g, "p1")]).toEqual([["g"], ["m", "v", "other"]]);
  });
  it("cannot alone, beside another Moria only, or under another Leader", () => {
    for (const t of [{ lead: LORD, mine: ["g:OP07-042"] }, { lead: LORD, mine: ["g:OP07-042", "o:OP07-083"] }, { lead: NOVA, mine }] as Table[]) {
      const g = cast(KOE, "g", { ...t, theirs: ["a:FIX-001"] });
      expect([saver(g), trash(g, "p1")]).toEqual([undefined, ["g"]]);
    }
  });
  it("works once in a turn, and again in a later one", () => {
    for (const again of [12, 14]) {
      const g = cast(HAND, "g", { lead: LORD, mine, foeHand: [`k2:${HAND}`] });
      save(g);
      take(g, "m");
      untilTurn(g, again);
      play(g, "k2");
      hitWith(g, "g");
      if (again === 12) expect([saver(g), hand(g, "p1")]).toEqual([undefined, ["g"]]);
      else expect(saver(g)).toBeDefined();
    }
  });
  it("does not help in battle, against our own effects, or another Character", () => {
    const g = crush("g", "OP07-042", { lead: LORD, mine: ["m:FIX-001"] });
    expect([offers(g), trash(g, "p1")]).toEqual([[], ["g"]]);
    const h = enter(UNDER, { lead: LORD, mine });
    take(h, "g");
    finish(h);
    expect(board(h, "p1")).toEqual(["m", "v", "other"]);
    const k = cast(HAND, "m", { lead: LORD, mine });
    expect([saver(k), hand(k, "p1")]).toEqual([undefined, ["m"]]);
  });
});

describe("OP07-043 Salome", () => {
  const mine = [`boa:${KUJA6}`, `m:${C4}`];
  it("gives 2000 to one Boa Hancock, Leader or Character, for the turn", () => {
    const g = enter("OP07-043", { lead: LADY, mine });
    expect(targets(g)).toEqual(["boa", ME].sort());
    take(g, "boa");
    expect([pw(g, "boa"), pw(g, ME)]).toEqual([10000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "boa")).toBe(8000);
    const h = enter("OP07-043", { lead: LADY, mine });
    take(h, ME);
    expect(pw(h, ME)).toBe(7000);
  });
  it("may choose nobody, and helps no other name", () => {
    const g = enter("OP07-043", { lead: LADY, mine });
    decline(g);
    expect([pw(g, "boa"), pw(g, ME)]).toEqual([8000, 5000]);
    expect(targets(enter("OP07-043", { mine: [`m:${C4}`], theirs: [`boa:${KUJA6}`] }))).toEqual([]);
  });
  it("does nothing when played in the opponent's turn", () => {
    const g = crush("viv", VIVI, { lead: LADY, mine: [`boa:${KUJA6}`], hand: ["n:OP07-043"] });
    choose(g, "n");
    expect(board(g, "p1")).toEqual(["boa", "n"]);
    expect([offers(g), pw(g, "boa"), pw(g, ME)]).toEqual([[], 8000, 5000]);
  });
});

describe("OP07-044 Dracule Mihawk", () => {
  it("draws one card when played, and only then", () => {
    const g = enter("OP07-044");
    expect([hand(g, "p1"), active(g, "p1"), pw(g, "n")]).toEqual([[top()], 2, 10000]);
    const h = set({ mine: ["n:OP07-044"] });
    attack(h, "n", FOE);
    expect(hand(h, "p1")).toEqual([]);
  });
});

describe("OP07-048 Donquixote Doflamingo", () => {
  const use = (number: string, t: Table = {}) => {
    const g = set({ mine: ["d:OP07-048"], top: [`q:${number}`], ...t });
    activate(g, "d");
    return g;
  };
  it("for two DON!!, plays the revealed Warlord of cost 4 or less, rested, once in the turn", () => {
    const g = use("P-030");
    expect(targets(g)).toEqual(["q"]);
    take(g, "q");
    expect([board(g, "p1"), isRested(g, "p1", "q"), isRested(g, "p1", "d")]).toEqual([["d", "q"], true, false]);
    expect([active(g, "p1"), rested(g, "p1"), deck(g, "p1").length, deck(g, "p1")[0]]).toEqual([8, 2, 20, top()]);
    expect(canActivate(g, "d")).toBe(false);
    untilTurn(g, 13);
    expect(canActivate(g, "d")).toBe(true);
  });
  it("lets the [On Play] of that card work", () => {
    const g = use("EB01-023");
    take(g, "q");
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("may leave it: it goes under the deck", () => {
    const g = use("P-030");
    decline(g);
    expect([board(g, "p1"), deck(g, "p1").at(-1), deck(g, "p1")[0], active(g, "p1")]).toEqual([["d"], "q", top(), 8]);
  });
  it("puts there a cost of 5, an Event or another type", () => {
    for (const number of ["OP07-042", "OP07-057", "FIX-001"]) {
      const g = use(number);
      expect(offers(g)).not.toContain("q");
      finish(g);
      expect([board(g, "p1"), deck(g, "p1").at(-1), deck(g, "p1").length, hand(g, "p1")]).toEqual([["d"], "q", 21, []]);
    }
  });
  it("needs two active DON!!, and works when rested or just played", () => {
    expect(canActivate(set({ mine: ["d:OP07-048"], don: { active: 1, rested: 8, leader: 1 } }), "d")).toBe(false);
    expect(canActivate(set({ mine: ["d:OP07-048!*"], don: { active: 2 } }), "d")).toBe(true);
  });
});

describe("OP07-049 Buckin", () => {
  const own = ["w:OP07-039", "z:EB01-023", "o:P-030"];
  it("plays an Edward Weevil from the hand, rested, and his effect works", () => {
    const g = enter("OP07-049", { hand: own });
    expect(targets(g)).toEqual(["w", "z"]);
    take(g, "z");
    expect([board(g, "p1"), isRested(g, "p1", "z"), active(g, "p1"), hand(g, "p1")]).toEqual([["n", "z"], true, 8, ["w", "o", top()]]);
  });
  it("may play none, or have none", () => {
    const g = enter("OP07-049", { hand: own });
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([["n"], 3]);
    expect(targets(enter("OP07-049", { hand: ["o:P-030"] }))).toEqual([]);
  });
});

describe("OP07-050 Boa Sandersonia", () => {
  const theirs = ["a:FIX-001", `b:${C3}!`, `c:${C4}`];
  it("with an Amazon Lily or Kuja Pirates companion, returns an opponent of cost 3 or less", () => {
    for (const number of [LILY, KUJA6]) {
      const g = enter("OP07-050", { mine: [`l:${number}`], theirs });
      expect(targets(g)).toEqual(["a", "b"]);
      take(g, "b");
      expect([hand(g, "p2"), board(g, "p2")]).toEqual([["b"], ["a", "c"]]);
    }
  });
  it("may return nobody", () => {
    const g = enter("OP07-050", { mine: [`l:${LILY}`], theirs });
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing alone, beside other types, or with companions on the other side", () => {
    const g = enter("OP07-050", { mine: ["m:FIX-001", "x:FIX-002"], theirs: [...theirs, `l:${LILY}`] });
    expect([offers(g), board(g, "p2").length]).toEqual([[], 4]);
  });
});

describe("OP07-052 Boa Marigold", () => {
  const theirs = ["a:FIX-001", `b:${C2}!`, `c:${C3}`];
  it("with a companion, places a Character of cost 2 or less, of either side, under its owner's deck", () => {
    for (const [id, p] of [["b", "p2"], ["m", "p1"]] as const) {
      const g = enter("OP07-052", { mine: [`l:${LILY}`, "m:FIX-001"], theirs });
      expect(targets(g)).toEqual(["a", "b", "m"]);
      take(g, id);
      expect([deck(g, p).at(-1), board(g, p).includes(id), deck(g, p).length]).toEqual([id, false, 21]);
    }
  });
  it("may place nobody", () => {
    const g = enter("OP07-052", { mine: [`l:${KUJA6}`], theirs });
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing alone, beside other types, or with companions on the other side", () => {
    const g = enter("OP07-052", { mine: ["m:FIX-001"], theirs: [...theirs, `l:${LILY}`] });
    expect([offers(g), board(g, "p2").length]).toEqual([[], 4]);
  });
});

describe("OP07-053 Portgas.D.Ace", () => {
  const t = { hand: [`x:${C2}`, `y:${C3}`], top: ["a:ST21-013", "b:OP08-027"] };
  it("blocks, unless rested", () => blocks("OP07-053"));
  it("draws two, then puts two from the hand on top or at the bottom, in any order", () => {
    for (const side of ["top", "bottom"] as const)
      for (const first of [0, 1]) {
        const g = enter("OP07-053", t);
        expect([targets(g), canDecline(g)]).toEqual([["a", "b", "x", "y"], false]);
        take(g, "x");
        take(g, "a");
        stack(g, side, first, 1 - first);
        const named = first === 0 ? ["x", "a"] : ["a", "x"];
        // On top the last named is the first to be drawn.
        if (side === "top") expect(deck(g, "p1").slice(0, 3)).toEqual([...named.reverse(), top()]);
        else expect([deck(g, "p1")[0], ...deck(g, "p1").slice(-2)]).toEqual([top(), ...named]);
        expect([hand(g, "p1"), deck(g, "p1").length, trash(g, "p1")]).toEqual([["y", "b"], 22, []]);
      }
  });
  it("gives back the two drawn cards from an empty hand", () => {
    const g = enter("OP07-053", { top: t.top });
    choose(g, "a", "b");
    stack(g, "bottom", 0, 1);
    expect([hand(g, "p1"), deck(g, "p1").slice(-2)]).toEqual([[], ["a", "b"]]);
  });
});

describe("OP07-054 Marguerite", () => {
  it("blocks, unless rested", () => blocks("OP07-054"));
  it("draws one card when played", () => {
    expect(hand(enter("OP07-054"), "p1")).toEqual([top()]);
  });
});

describe("OP07-055 Snake Dance", () => {
  const start = (target: string, t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP07-055"], mine: ["m:FIX-001!", "w:FIX-002"], theirs: ["o:FIX-001"], ...t });
    attack(g, FOE, target);
    toCounter(g);
    return g;
  };
  it("[Counter] gives 4000 for the battle, then returns one of our Characters", () => {
    const g = start(ME);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", "w", ME].sort());
    take(g, ME);
    expect([defense(g), active(g, "p1")]).toEqual([9000, 8]);
    expect(targets(g)).toEqual(["m", "w"]);
    take(g, "w");
    expect([hand(g, "p1"), board(g, "p1")]).toEqual([["w"], ["m"]]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter] can do either part alone", () => {
    const g = start("m");
    counterEvent(g, "e");
    take(g, "m");
    decline(g);
    expect([pw(g, "m"), board(g, "p1")]).toEqual([6000, ["m", "w"]]);
    settle(g);
    expect(board(g, "p1")).toEqual(["m", "w"]);
    const h = start(ME);
    counterEvent(h, "e");
    decline(h);
    take(h, "m");
    expect([defense(h), hand(h, "p1")]).toEqual([5000, ["m"]]);
  });
  it("[Counter] can take back the attacked Character, which ends the battle", () => {
    const g = start("m");
    counterEvent(g, "e");
    decline(g);
    take(g, "m");
    settle(g);
    expect([hand(g, "p1"), trash(g, "p1"), life(g, "p1").length, g.state.phase]).toEqual([["m"], ["e"], 3, "main"]);
  });
  it("[Counter] needs two active DON!!, and is no [Main] Event", () => {
    expect(canCounter(start(ME, { don: { active: 1, rested: 8 } }), "e")).toBe(false);
    expect(canPlay(set({ hand: ["e:OP07-055"], mine: ["m:FIX-001"] }), "e")).toBe(false);
  });
  const theirs = ["a:FIX-001", `five:${C5}`, `six:${C6}`];
  it("[Trigger] returns one of ours to return an opponent of cost 5 or less", () => {
    const g = hit("OP07-055", { mine: ["m:FIX-001", `w:${C7}`], theirs });
    trigger(g);
    accept(g);
    expect(targets(g)).toEqual(["m", "w"]);
    take(g, "w");
    expect(targets(g)).toEqual(["a", "five"]);
    take(g, "five");
    expect([hand(g, "p1"), hand(g, "p2"), board(g, "p2"), active(g, "p1")]).toEqual([["w"], ["five"], ["a", "six"], 10]);
  });
  it("[Trigger] can be refused, and returns nobody when we have no Character", () => {
    const g = hit("OP07-055", { mine: ["m:FIX-001"], theirs });
    trigger(g);
    decline(g);
    expect([board(g, "p1"), board(g, "p2").length]).toEqual([["m"], 3]);
    const h = hit("OP07-055", { theirs });
    if (canTrigger(h)) trigger(h);
    expect([targets(h), board(h, "p2").length]).toEqual([[], 3]);
  });
});

describe("OP07-058 Island of Women", () => {
  const mine = [`l:${LILY}`, `k:${KUJA6}!`, "m:FIX-001"];
  const t: Table = { lead: KUJA, stage: "OP07-058", hand: ["x:FIX-001", "y:FIX-002"], mine, theirs: [`o:${LILY}`] };
  const isleRested = (g: Game) => g.state.players.p1.stage!.rested === true;
  const go = (more: Table = {}) => {
    const g = set({ ...t, ...more });
    activate(g, "stage");
    accept(g);
    choose(g, "x");
    return g;
  };
  it("trashes a card and rests to return an Amazon Lily or Kuja Pirates Character of ours", () => {
    const g = go();
    expect([trash(g, "p1"), isleRested(g)]).toEqual([["x"], true]);
    expect(targets(g)).toEqual(["k", "l"]);
    take(g, "k");
    expect([hand(g, "p1"), board(g, "p1"), active(g, "p1")]).toEqual([["y", "k"], ["l", "m"], 10]);
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("may return nobody", () => {
    const g = go();
    decline(g);
    expect([board(g, "p1").length, trash(g, "p1")]).toEqual([3, ["x"]]);
  });
  it("returns nobody under another Leader", () => {
    const g = go({ lead: LORD });
    expect([targets(g), board(g, "p1").length]).toEqual([[], 3]);
  });
  it("cannot be used with an empty hand", () => {
    expect(canActivate(set({ ...t, hand: [] }), "stage")).toBe(false);
  });
});

describe("OP07-061 Vinsmoke Sanji", () => {
  const don = { active: 3, rested: 2, leader: 1 };
  const total = (g: Game) => active(g, "p1") + rested(g, "p1") + given(g, ME);
  it("returns a DON!! of our choice to draw one, under a Vinsmoke Leader", () => {
    for (const [pool, left] of [["active", [1, 3, 1]], ["rested", [2, 2, 1]], [ME, [2, 3, 0]]] as const) {
      const g = enter("OP07-061", { lead: GERMA, don });
      accept(g);
      expect(targets(g)).toEqual([`return-don:active`, `return-don:${ME}`, `return-don:rested`].sort());
      take(g, `return-don:${pool}`);
      expect([active(g, "p1"), rested(g, "p1"), given(g, ME)]).toEqual(left);
      expect([hand(g, "p1"), g.state.players.p1.donDeck.length]).toEqual([[top()], 5]);
    }
  });
  it("may refuse", () => {
    const g = enter("OP07-061", { lead: GERMA, don });
    decline(g);
    expect([hand(g, "p1"), total(g)]).toEqual([[], 6]);
  });
  it("draws nothing under another Leader", () => {
    const g = enter("OP07-061", { don });
    if (offers(g).includes("apply")) {
      take(g, "apply");
      choose(g, "return-don:rested");
    }
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP07-062 Vinsmoke Reiju", () => {
  const mine = ["s:OP07-061", "y2:OP06-066", "o:FIX-001"];
  const theirs = ["foe:OP07-061"];
  it("with as many DON!! as the opponent or fewer, returns a Vinsmoke of cost 1, herself included", () => {
    for (const don of [{ active: 5 }, { active: 4 }]) {
      const g = enter("OP07-062", { mine, theirs, don, foeDon: { active: 3, rested: 2 } });
      expect(targets(g)).toEqual(["n", "s"]);
      take(g, "s");
      expect([hand(g, "p1"), board(g, "p1")]).toEqual([["s"], ["y2", "o", "n"]]);
    }
    const h = enter("OP07-062", { mine, theirs });
    take(h, "n");
    expect(hand(h, "p1")).toEqual(["n"]);
  });
  it("may return nobody", () => {
    const g = enter("OP07-062", { mine, theirs });
    decline(g);
    expect(board(g, "p1")).toHaveLength(4);
  });
  it("does nothing with one DON!! more, given ones counted on both sides", () => {
    expect(offers(enter("OP07-062", { mine, don: { active: 6 }, foeDon: { active: 5 } }))).toEqual([]);
    expect(offers(enter("OP07-062", { mine, don: { active: 4, leader: 2 }, foeDon: { active: 5 } }))).toEqual([]);
    expect(targets(enter("OP07-062", { mine, don: { active: 6 }, foeDon: { active: 4, leader: 2 } }))).toEqual(["n", "s"]);
  });
});
