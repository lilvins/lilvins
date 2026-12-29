// Referee tests, group G34: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, defense, deck, decline, dons, finish, hand, isRested, life, noDefense, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";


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
const base = "FIX-001"; // cost 1, power 2000
const P3 = "EB01-005"; // cost 1, power 3000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
const faceUp = (g: Game, p: PlayerId = "p1") => g.state.players[p].life.map((c) => c.faceUp === true);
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
const SH = "EB02-010"; // Straw Hat Crew Leader
const MULTI = "OP05-002"; // two colours

const saver = (g: Game) => offers(g).find((o) => /^(mechanic|replace):/.test(o));
/** Passes every step of a battle until a replacement is asked or the battle is over. */
const untilSave = (g: Game) => {
  for (let i = 0; i < 12 && offers(g).length === 0 && g.state.phase !== "main" && g.state.phase !== "finished"; i += 1) g.pass();
};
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
const inHand = (g: Game, p: PlayerId = "p1") => hand(g, p).length;

const menuOf = (g: Game) => g.legalActions(g.player).map((a) => a.summary);

const NFM = "OP06-020"; // New Fish-Man Pirates Leader
const TB = "OP06-080"; // Thriller Bark Pirates Leader
const STAGE1 = "OP04-096"; // Stage, cost 1, no choice to make
const STAGE2 = "OP07-117"; // Stage, cost 2
/** p2's turn: a 10000 Character attacks the rested `id` of p1. */
const crush = (id: string, number: string, t: Table = {}) => {
  const g = set({ turn: "p2", theirs: [`big:${BIG}`], ...t, mine: [`${id}:${number}!`, ...(t.mine ?? [])] });
  strike(g, "big", id);
  return g;
};
/** p2's turn: an Event of p2 K.O.s `id` of p1. */
const shoot = (id: string, number: string, t: Table = {}) => {
  const g = set({ turn: "p2", ...t, foeHand: [`k:${KOE}`, ...(t.foeHand ?? [])], mine: [`${id}:${number}`, ...(t.mine ?? [])] });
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

describe("OP06-029 Daruma", () => {
  it("stands up with 1000 more and takes a Life card, once in the turn", () => {
    const g = set({ lead: NFM, mine: ["d:OP06-029"], don: { on: { d: 1 } } });
    attack(g, "d", FOE);
    expect([isRested(g, "p1", "d"), pw(g, "d")]).toEqual([false, 6000]);
    expect([hand(g, "p1"), life(g, "p1")]).toEqual([["p1-life-1"], ["p1-life-2", "p1-life-3"]]);
    settle(g);
    attack(g, "d", FOE);
    expect([isRested(g, "p1", "d"), pw(g, "d"), inHand(g)]).toEqual([true, 6000, 1]);
    settle(g);
    untilTurn(g, 12);
    expect(pw(g, "d")).toBe(4000);
  });
  it("does nothing without a DON!! or with another Leader", () => {
    for (const t of [{ lead: NFM, don: { leader: 1, active: 3 } }, { don: { on: { d: 1 } } }] as Table[]) {
      const g = set({ ...t, mine: ["d:OP06-029"] });
      attack(g, "d", FOE);
      expect([isRested(g, "p1", "d"), life(g, "p1").length, inHand(g)]).toEqual([true, 3, 0]);
    }
  });
  it("still stands up with no Life left", () => {
    const g = set({ lead: NFM, life: 0, mine: ["d:OP06-029"], don: { on: { d: 1 } } });
    attack(g, "d", FOE);
    expect([isRested(g, "p1", "d"), pw(g, "d"), inHand(g)]).toEqual([false, 6000, 0]);
  });
  it("stands up without taking Life when that is forbidden this turn", () => {
    const g = set({ lead: NFM, mine: ["d:OP06-029"], theirs: [`a:${C2}`], don: { on: { d: 1 } } });
    activate(g, ME);
    finish(g);
    attack(g, "d", FOE);
    expect([isRested(g, "p1", "d"), life(g, "p1").length, inHand(g)]).toEqual([false, 3, 0]);
  });
});

describe("OP06-030 Dosun", () => {
  it("gains 2000 and survives battles until its player's next turn", () => {
    const g = set({ lead: NFM, mine: ["d:OP06-030"], theirs: [`big:${BIG}`, `big2:${BIG}`] });
    attack(g, "d", FOE);
    expect([pw(g, "d"), hand(g, "p1")]).toEqual([6000, ["p1-life-1"]]);
    settle(g);
    untilTurn(g, 12);
    expect(pw(g, "d")).toBe(6000);
    beat(g, "big", "d");
    beat(g, "big2", "d");
    expect(board(g, "p1")).toEqual(["d"]);
    untilTurn(g, 13);
    expect(pw(g, "d")).toBe(4000);
    untilTurn(g, 14);
    g.state.players.p1.board[0]!.rested = true;
    beat(g, "big", "d");
    expect(trash(g, "p1")).toEqual(["d"]);
  });
  it("can still be K.O.'d by an effect", () => {
    const g = set({ lead: NFM, mine: ["d:OP06-030"], foeHand: [`k:${KOE}`] });
    beat(g, "d", FOE);
    untilTurn(g, 12);
    play(g, "k");
    choose(g, "d");
    expect(trash(g, "p1")).toEqual(["d"]);
  });
  it("does nothing under another Leader", () => {
    const g = set({ mine: ["d:OP06-030"], theirs: [`big:${BIG}`] });
    attack(g, "d", FOE);
    expect([pw(g, "d"), life(g, "p1").length]).toEqual([4000, 3]);
    settle(g);
    untilTurn(g, 12);
    beat(g, "big", "d");
    expect(trash(g, "p1")).toEqual(["d"]);
  });
  it("gives nothing before it attacks", () => {
    expect(trash(crush("d", "OP06-030", { lead: NFM }), "p1")).toEqual(["d"]);
  });
});

describe("OP06-031 Hatchan", () => {
  const mix = ["f:OP05-012", "m:OP06-025", "four:OP07-027", "isle:OP11-112", "e:OP06-040", "o:FIX-001"];
  it("[Trigger] plays a Fish-Man or a Merfolk of cost 3 or less", () => {
    const g = hit("OP06-031", { hand: mix });
    expect(triggerTargets(g)).toEqual(["f", "m"]);
    triggerOn(g, "f");
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["f"], 10]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
  it("[Trigger] plays a Merfolk too, whose own effect works", () => {
    const g = hit("OP06-031", { hand: mix, top: [`z:${C2}`] });
    trigger(g);
    take(g, "m");
    expect(board(g, "p1")).toEqual(["m"]);
    expect(targets(g)).toEqual(["z"]);
  });
  it("[Trigger] may play nobody, or be refused", () => {
    const g = hit("OP06-031", { hand: mix });
    trigger(g);
    decline(g);
    expect([board(g, "p1"), inHand(g)]).toEqual([[], 6]);
    const h = hit("OP06-031", { hand: mix });
    skipTrigger(h);
    expect(hand(h, "p1")).toContain("t");
  });
  it("does nothing when played", () => {
    const g = enter("OP06-031", { hand: mix });
    expect([offers(g), board(g, "p1")]).toEqual([[], ["n"]]);
  });
});

describe("OP06-032 Hammond", () => {
  it("blocks, unless rested", () => blocks("OP06-032"));
});

describe("OP06-034 Hyouzou", () => {
  const theirs = [`a:${C4}`, `b:${C5}`, `c:${base}`];
  it("rests one of cost 4 or less, gains 1000 and takes a Life card, once", () => {
    const g = set({ mine: ["h:OP06-034", `m:${C2}`], theirs });
    activate(g, "h");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p1", "h"), pw(g, "h"), pw(g, "m")]).toEqual([true, false, 7000, 4000]);
    expect([hand(g, "p1"), life(g, "p1").length]).toEqual([["p1-life-1"], 2]);
    expect(canActivate(g, "h")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "h")).toBe(6000);
    untilTurn(g, 13);
    expect(canActivate(g, "h")).toBe(true);
  });
  it("gives the rest when nobody is chosen", () => {
    const g = set({ mine: ["h:OP06-034"], theirs });
    activate(g, "h");
    decline(g);
    expect([isRested(g, "p2", "a"), pw(g, "h"), inHand(g)]).toEqual([false, 7000, 1]);
  });
  it("works with no Character to rest, the turn it is played", () => {
    const g = enter("OP06-034");
    expect(canActivate(g, "n")).toBe(true);
    activate(g, "n");
    finish(g);
    expect([pw(g, "n"), life(g, "p1").length]).toEqual([7000, 2]);
  });
  it("cannot be used on the other turn", () => {
    expect(canActivate(set({ turn: "p2", mine: ["h:OP06-034"], theirs }), "h")).toBe(false);
  });
});

describe("OP06-036 Ryuma", () => {
  const theirs = [`a:${C4}!`, `b:${C5}!`, `c:${base}`, `d:${base}!`];
  it("played, K.O.s a rested Character of cost 4 or less", () => {
    const g = enter("OP06-036", { theirs, mine: [`m:${base}!`] });
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    const h = enter("OP06-036", { theirs });
    decline(h);
    expect(board(h, "p2")).toHaveLength(4);
  });
  it("K.O.'d in battle, does it again", () => {
    const g = crush("r", "OP06-036", { theirs: [`big:${BIG}`, ...theirs] });
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "d");
    expect([trash(g, "p1"), trash(g, "p2")]).toEqual([["r"], ["d"]]);
  });
  it("K.O.'d by an effect, does it too", () => {
    const g = shoot("r", "OP06-036", { theirs });
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect(trash(g, "p2").sort()).toEqual(["a", "k"]);
  });
  it("does nothing when it returns to the hand", () => {
    const g = set({ turn: "p2", mine: ["r:OP06-036"], theirs, foeHand: [`k:${HAND}`] });
    play(g, "k");
    choose(g, "r");
    expect([hand(g, "p1"), offers(g), board(g, "p2").length]).toEqual([["r"], [], 4]);
  });
});

describe("OP06-039 You Ain't Even Worth Killing Time!!", () => {
  const theirs = [`a:${C6}`, `b:${C6}!`, `c:${C7}`, `d:${C7}!`];
  it("rests a Character of cost 6 or less", () => {
    const g = enter("OP06-039", { theirs });
    expect(targets(g).sort()).toEqual(["ko", "rest"]);
    take(g, "rest");
    expect(targets(g)).not.toContain("c");
    choose(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c"), board(g, "p2").length]).toEqual([true, false, 4]);
    expect([active(g, "p1"), trash(g, "p1")]).toEqual([6, ["n"]]);
  });
  it("or K.O.s a rested one of cost 6 or less, not both", () => {
    const g = enter("OP06-039", { theirs });
    take(g, "ko");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect([trash(g, "p2"), isRested(g, "p2", "a"), offers(g)]).toEqual([["b"], false, []]);
  });
  it("may choose nobody either way", () => {
    for (const mode of ["rest", "ko"]) {
      const g = enter("OP06-039", { theirs });
      take(g, mode);
      decline(g);
      expect([isRested(g, "p2", "a"), board(g, "p2").length]).toEqual([false, 4]);
    }
  });
  it("[Trigger] does the same for free", () => {
    const g = hit("OP06-039", { theirs });
    trigger(g);
    take(g, "ko");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect([trash(g, "p2"), active(g, "p1"), trash(g, "p1")]).toEqual([["b"], 10, ["t"]]);
  });
});

describe("OP06-040 Shark Arrows", () => {
  const theirs = [`a:${C3}!`, `b:${base}!`, `c:${C2}!`, `d:${C4}!`, `e:${base}`];
  it("K.O.s up to two rested ones of cost 3 or less", () => {
    const g = enter("OP06-040", { theirs, mine: [`m:${base}!`] });
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    take(g, "c");
    expect([sorted(trash(g, "p2")), offers(g), active(g, "p1")]).toEqual([["a", "c"], [], 8]);
  });
  it("may stop at one or at none", () => {
    const g = enter("OP06-040", { theirs });
    take(g, "b");
    decline(g);
    expect(trash(g, "p2")).toEqual(["b"]);
    const h = enter("OP06-040", { theirs });
    decline(h);
    expect(trash(h, "p2")).toEqual([]);
  });
  it("[Trigger] does the same for free", () => {
    const g = hit("OP06-040", { theirs });
    trigger(g);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    take(g, "b");
    expect([sorted(trash(g, "p2")), active(g, "p1")]).toEqual([["a", "b"], 10]);
  });
});

describe("OP06-045 Kuzan", () => {
  it("draws two and puts two from the hand at the bottom, in the order wanted", () => {
    const g = enter("OP06-045", { hand: ["x:FIX-001", `y:${C2}`] });
    expect(targets(g)).toEqual([top(1), top(2), "x", "y"].sort());
    for (const id of ["y", top(2)]) take(g, id);
    if (offers(g).length > 0) order(g, 0, 1);
    expect(sorted(hand(g, "p1"))).toEqual([top(1), "x"].sort());
    expect(deck(g, "p1")).toHaveLength(20);
    expect(sorted(deck(g, "p1").slice(-2))).toEqual([top(2), "y"].sort());
    expect(deck(g, "p1")[0]).toBe(top(3));
    expect(trash(g, "p1")).toEqual([]);
  });
  it("lets the player fix which of the two is last", () => {
    const ends = (a: string, b: string) => {
      const g = enter("OP06-045", { hand: ["x:FIX-001", `y:${C2}`] });
      take(g, a);
      take(g, b);
      if (offers(g).length > 0) order(g, 0, 1);
      return deck(g, "p1").slice(-2);
    };
    expect(ends("x", "y")).toEqual([...ends("y", "x")].reverse());
  });
  it("takes back the two drawn cards from an empty hand, with no refusal", () => {
    const g = enter("OP06-045");
    expect(canDecline(g)).toBe(false);
    choose(g, top(1), top(2));
    if (offers(g).length > 0) order(g, 0, 1);
    expect([hand(g, "p1"), deck(g, "p1").length]).toEqual([[], 20]);
  });
});

describe("OP06-046 Sakazuki", () => {
  const t = { theirs: [`a:${C2}`, `b:${C3}`, `c:${base}!`], mine: [`m:${base}`, `k:${C3}`] };
  it("sends a Character of cost 2 or less, of either side, under its owner's deck", () => {
    const g = enter("OP06-046", t);
    expect(targets(g)).toEqual(["a", "c", "m"]);
    take(g, "a");
    expect([deck(g, "p2").at(-1), trash(g, "p2"), board(g, "p2")]).toEqual(["a", [], ["b", "c"]]);
    const h = enter("OP06-046", t);
    take(h, "m");
    expect([deck(h, "p1").at(-1), board(h, "p1")]).toEqual(["m", ["k", "n"]]);
  });
  it("may choose nobody", () => {
    const g = enter("OP06-046", t);
    decline(g);
    expect([board(g, "p1").length, board(g, "p2").length]).toEqual([3, 3]);
  });
  it("goes by the cost of the moment", () => {
    const g = set({ hand: ["n:OP06-046", `t:${TSURU}`], theirs: [`b:${C6}`, `d:${C7}`] });
    cheaper(g, "b");
    play(g, "n");
    expect(targets(g)).toEqual(["b"]);
  });
});

const EB = "P-117"; // East Blue Leader
const FILM = "ST11-001"; // FILM Leader
const fieldDon = (g: Game, p: PlayerId = "p1") => 10 - g.state.players[p].donDeck.length;
/** Accepts "DON!! -1" and returns whichever DON!! is offered first, when asked. */
const payDon = (g: Game) => {
  accept(g);
  const don = offers(g).find((o) => /don|cost-area|leader:|rested|active/i.test(o));
  if (don) take(g, don);
};

describe("OP06-048 Zeff", () => {
  const t = { lead: EB, mine: ["z:OP06-048"], theirs: ["b:EB01-017"], foeHand: ["k:OP06-059"] };
  it("on its player's turn, a Blocker lets it trash four from the deck", () => {
    const g = set(t);
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
    block(g, "b");
    expect(g.player).toBe("p1");
    accept(g);
    expect([trash(g, "p1"), deck(g, "p1")[0]]).toEqual([[1, 2, 3, 4].map((n) => top(n)), top(5)]);
    expect(isRested(g, "p2", "b")).toBe(true);
  });
  it("so does an opposing Event, once it is resolved", () => {
    const g = set(t);
    attack(g, ME, FOE);
    toCounter(g);
    counterEvent(g, "k");
    take(g, FOE);
    expect(hand(g, "p2")).toEqual([top(1, "p2")]);
    expect(g.player).toBe("p1");
    accept(g);
    expect(trash(g, "p1")).toHaveLength(4);
  });
  it("may be refused", () => {
    const g = set(t);
    attack(g, ME, FOE);
    block(g, "b");
    decline(g);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("needs an East Blue Leader", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    attack(g, ME, FOE);
    block(g, "b");
    expect([offers(g), trash(g, "p1")]).toEqual([[], []]);
  });
  it("is silent on the other turn, and for its player's own Event", () => {
    const g = set({ ...t, turn: "p2", foeHand: [`k:${KOE}`] });
    play(g, "k");
    decline(g);
    expect([g.player, offers(g), trash(g, "p1")]).toEqual(["p2", [], []]);
    const h = set({ ...t, hand: [`e:${KOE}`] });
    play(h, "e");
    decline(h);
    expect([offers(h), trash(h, "p1")]).toEqual([[], ["e"]]);
  });
  it("is silent for an Event used through its [Trigger]", () => {
    const g = set({ ...t, theirs: [], foeHand: [], foeLife: ["t:OP06-097"], hand: same(2) });
    strike(g, ME, FOE);
    trigger(g);
    while (g.player === "p2" && offers(g).length > 0) take(g, offers(g)[0]!);
    expect(trash(g, "p2")).toEqual(["t"]);
    expect([offers(g), trash(g, "p1").length]).toEqual([[], 1]);
  });
});

describe("OP06-052 Tokikake", () => {
  const don = { on: { x: 1 } };
  it("survives battles with a DON!! and four cards in hand or fewer", () => {
    for (const n of [0, 4]) expect(board(crush("x", "OP06-052", { don, hand: same(n) }), "p1")).toEqual(["x"]);
  });
  it("falls with five, or without a DON!!", () => {
    expect(trash(crush("x", "OP06-052", { don, hand: same(5) }), "p1")).toEqual(["x"]);
    expect(trash(crush("x", "OP06-052", { hand: same(4), don: { active: 5 } }), "p1")).toEqual(["x"]);
  });
  it("falls to an effect", () => {
    expect(trash(shoot("x", "OP06-052", { don }), "p1")).toEqual(["x"]);
  });
  it("protects nobody else", () => {
    expect(trash(crush("y", base, { mine: ["x:OP06-052"], don }), "p1")).toEqual(["y"]);
  });
});

describe("OP06-053 Jaguar.D.Saul", () => {
  const t = { theirs: [`big:${BIG}`, `a:${C2}`, `b:${C3}`], mine: [`m:${base}`, `n:${C3}`] };
  it("K.O.'d in battle, sends one of cost 2 or less, of either side, under its owner's deck", () => {
    const g = crush("s", "OP06-053", t);
    expect([g.player, targets(g)]).toEqual(["p1", ["a", "m"]]);
    take(g, "a");
    expect([deck(g, "p2").at(-1), board(g, "p2"), trash(g, "p1")]).toEqual(["a", ["big", "b"], ["s"]]);
    const h = crush("s", "OP06-053", t);
    take(h, "m");
    expect([deck(h, "p1").at(-1), board(h, "p1")]).toEqual(["m", ["n"]]);
  });
  it("does it K.O.'d by an effect, and may choose nobody", () => {
    const g = shoot("s", "OP06-053", t);
    expect([g.player, targets(g)]).toEqual(["p1", ["a", "m"]]);
    decline(g);
    expect([board(g, "p1"), board(g, "p2").length]).toEqual([["m", "n"], 3]);
  });
  it("does nothing when it returns to the hand or is played", () => {
    const g = set({ ...t, turn: "p2", mine: ["s:OP06-053", `m:${base}`], foeHand: [`k:${HAND}`] });
    play(g, "k");
    choose(g, "s");
    expect([hand(g, "p1"), offers(g)]).toEqual([["s"], []]);
    expect(offers(enter("OP06-053", { theirs: [`a:${C2}`] }))).toEqual([]);
  });
});

describe("OP06-054 Borsalino", () => {
  const foeAttack = (n: number, spec = "b:OP06-054") => {
    const g = set({ turn: "p2", mine: [spec], hand: same(n) });
    attack(g, FOE, ME);
    return g;
  };
  it("blocks with five cards in hand or fewer", () => {
    expect([0, 5, 6].map((n) => canBlock(foeAttack(n), "b"))).toEqual([true, true, false]);
    expect(canBlock(foeAttack(0, "b:OP06-054!"), "b")).toBe(false);
  });
  it("stays the target when the hand grows during the battle", () => {
    const g = foeAttack(5);
    block(g, "b");
    g.state.players.p1.hand.push(...cards("w1:FIX-001", "w2:FIX-001"));
    expect([inHand(g), g.state.activeAttack!.targetInstanceId]).toEqual([7, "b"]);
    settle(g);
    expect([life(g, "p1").length, trash(g, "p1")]).toEqual([3, ["b"]]);
  });
});

describe("OP06-055 Monkey.D.Garp", () => {
  const theirs = ["b:EB01-017", "c:EB03-019"];
  it("stops every Blocker, in its battle only", () => {
    for (const n of [0, 4]) {
      const g = set({ mine: ["g:OP06-055", `x:${C3}`], theirs, hand: same(n), don: { on: { g: 2 } } });
      attack(g, "g", FOE);
      expect([canBlock(g, "b"), canBlock(g, "c")]).toEqual([false, false]);
      settle(g);
      expect(life(g, "p2")).toHaveLength(2);
      attack(g, "x", FOE);
      expect(canBlock(g, "b")).toBe(true);
    }
  });
  it("does nothing with five cards in hand, or one DON!!", () => {
    for (const t of [{ hand: same(5), don: { on: { g: 2 } } }, { don: { active: 4, on: { g: 1 } } }] as Table[]) {
      const g = set({ ...t, mine: ["g:OP06-055"], theirs });
      attack(g, "g", FOE);
      expect(canBlock(g, "b")).toBe(true);
    }
  });
});

describe("OP06-057 But I Will Never Doubt a Woman's Tears!!!!", () => {
  it("gives 1000 for the turn, then plays the revealed Character of cost 2", () => {
    const g = enter("OP06-057", { mine: [`m:${C3}`], theirs: [`a:${C3}`], top: [`q:${C2}`] });
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, "m");
    take(g, "q");
    expect([pw(g, "m"), board(g, "p1"), isRested(g, "p1", "q"), active(g, "p1")]).toEqual([6000, ["m", "q"], false, 9]);
    expect([offers(g), deck(g, "p1")[0]]).toEqual([[], top(1)]);
    untilTurn(g, 12);
    expect(pw(g, "m")).toBe(5000);
  });
  it("may leave it, on top or at the bottom", () => {
    for (const side of ["top", "bottom"] as const) {
      const g = enter("OP06-057", { top: [`q:${C2}`] });
      decline(g);
      expect(pw(g, ME)).toBe(5000);
      decline(g);
      stack(g, side, 0);
      expect(deck(g, "p1").at(side === "top" ? 0 : -1)).toBe("q");
      expect(board(g, "p1")).toEqual([]);
    }
  });
  it("cannot play a cost other than 2, nor an Event of cost 2", () => {
    for (const number of [base, C3, "OP06-040"]) {
      const g = enter("OP06-057", { top: [`q:${number}`] });
      take(g, ME);
      expect(offers(g)).not.toContain("q");
      if (canDecline(g)) decline(g);
      stack(g, "bottom", 0);
      expect([deck(g, "p1").at(-1), deck(g, "p1")[0], pw(g, ME)]).toEqual(["q", top(1), 6000]);
    }
  });
  it("[Trigger] plays a Character of cost 2 from the hand, or none", () => {
    const own = ["a:FIX-001", `b:${C2}`, `c:${C3}`, "e:OP06-040"];
    const g = hit("OP06-057", { hand: own });
    expect(triggerTargets(g)).toEqual(["b"]);
    triggerOn(g, "b");
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["b"], 10]);
    const h = hit("OP06-057", { hand: own });
    trigger(h);
    if (offers(h).length > 0) decline(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP06-059 White Snake", () => {
  const start = (t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP06-059"], ...t });
    attack(g, FOE, ME);
    toCounter(g);
    return g;
  };
  it("[Counter] gives 1000 for the whole turn and draws one", () => {
    const g = start({ mine: [`m:${C3}`] });
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, ME);
    expect([defense(g), hand(g, "p1"), active(g, "p1")]).toEqual([6000, [top()], 8]);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 6000]);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] draws even when nobody is chosen", () => {
    const g = start();
    counterEvent(g, "e");
    decline(g);
    expect([defense(g), hand(g, "p1")]).toEqual([5000, [top()]]);
  });
  it("needs two active DON!! and is no [Main] Event", () => {
    expect(canCounter(start({ don: { active: 1, rested: 6 } }), "e")).toBe(false);
    expect(canPlay(set({ hand: ["e:OP06-059"] }), "e")).toBe(false);
  });
  it("[Trigger] reorders five cards on top or at the bottom", () => {
    for (const side of ["top", "bottom"] as const) {
      const g = hit("OP06-059");
      trigger(g);
      // On top the cards go one by one: the last named is the first to be drawn.
      stack(g, side, 1, 0, 2, 4, 3);
      const five = (side === "top" ? [4, 5, 3, 1, 2] : [2, 1, 3, 5, 4]).map((n) => top(n));
      expect(side === "top" ? deck(g, "p1").slice(0, 5) : deck(g, "p1").slice(-5)).toEqual(five);
      expect([deck(g, "p1").length, hand(g, "p1")]).toEqual([20, []]);
    }
  });
});

describe("OP06-067 Vinsmoke Yonji", () => {
  const at = (don: Dons, foeDon: Dons, turn: PlayerId = "p1") => pw(set({ turn, mine: ["y:OP06-067"], don, foeDon }), "y");
  it("has 1000 more with as many DON!! as the opponent, or fewer", () => {
    expect([at({ active: 5 }, { active: 5 }), at({ active: 4 }, { active: 5 }), at({ active: 6 }, { active: 5 })]).toEqual([6000, 6000, 5000]);
  });
  it("counts rested and given DON!!, on both turns", () => {
    expect(at({ active: 1, rested: 2, leader: 2 }, { active: 4 }, "p2")).toBe(5000);
    expect(at({ active: 5 }, { active: 1, rested: 2, leader: 2 }, "p2")).toBe(6000);
  });
  it("blocks, unless rested", () => blocks("OP06-067"));
});

describe("OP06-071 Gild Tesoro", () => {
  const bin = ["a:OP06-008", "b:OP07-007", "c:OP11-011", `d:${C3}`, "e:ST11-004", "f:OP06-073"];
  it("returns a DON!! to take back up to two FILM Characters of cost 4 or less", () => {
    const g = enter("OP06-071", { lead: FILM, trash: bin });
    payDon(g);
    expect(targets(g)).toEqual(["a", "b", "f"]);
    take(g, "a");
    take(g, "f");
    expect([sorted(hand(g, "p1")), offers(g), fieldDon(g)]).toEqual([["a", "f"], [], 9]);
  });
  it("may take one, or none", () => {
    for (const picks of [["b"], []]) {
      const g = enter("OP06-071", { lead: FILM, trash: bin });
      payDon(g);
      for (const id of picks) take(g, id);
      decline(g);
      expect([hand(g, "p1"), fieldDon(g)]).toEqual([picks, 9]);
    }
  });
  it("may be refused", () => {
    const g = enter("OP06-071", { lead: FILM, trash: bin });
    decline(g);
    expect([hand(g, "p1"), fieldDon(g)]).toEqual([[], 10]);
  });
  it("takes nothing under another Leader", () => {
    const g = enter("OP06-071", { trash: bin });
    payDon(g);
    expect([offers(g), hand(g, "p1")]).toEqual([[], []]);
  });
});

describe("OP06-073 Shiki", () => {
  it("blocks, unless rested", () => blocks("OP06-073"));
  it("draws one and trashes one of any with eight DON!!, given and rested ones included", () => {
    const g = enter("OP06-073", { hand: ["x:FIX-001"], don: { active: 3, rested: 3, leader: 2 } });
    expect(targets(g)).toEqual([top(), "x"].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["x"]]);
  });
  it("does nothing with seven", () => {
    const g = enter("OP06-073", { hand: ["x:FIX-001"], don: { active: 4, rested: 3 } });
    expect([offers(g), hand(g, "p1"), deck(g, "p1").length]).toEqual([[], ["x"], 20]);
  });
});

describe("OP06-074 Zephyr (Navy)", () => {
  const zephyr = (id: string, t: Table) => {
    const g = enter("OP06-074", t);
    payDon(g);
    choose(g, id);
    return g;
  };
  it("negates a Blocker of more than 5000 for this turn only", () => {
    const g = zephyr("w", { theirs: ["w:EB03-019", "v:EB03-019"] });
    expect([board(g, "p2"), fieldDon(g)]).toEqual([["w", "v"], 9]);
    attack(g, ME, FOE);
    expect([canBlock(g, "w"), canBlock(g, "v")]).toEqual([false, true]);
    settle(g);
    untilTurn(g, 13);
    attack(g, ME, FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("K.O.s it at 5000 or less, and not at 6000", () => {
    const theirs = [`a:${C3}`, `b:${C4}`];
    expect(trash(zephyr("a", { theirs }), "p2")).toEqual(["a"]);
    expect(trash(zephyr("b", { theirs }), "p2")).toEqual([]);
  });
  it("silences the [On K.O.] of what it K.O.s", () => {
    const g = zephyr("r", { theirs: ["r:OP06-036"], don: { active: 10 } });
    expect(board(g, "p2")).toEqual(["r"]);
    const h = zephyr("s", { theirs: ["s:OP06-053"], mine: [`m:${base}`] });
    expect([trash(h, "p2"), offers(h), board(h, "p1")]).toEqual([["s"], [], ["m", "n"]]);
  });
  it("looks at the power left once the effect is negated", () => {
    const g = set({ hand: ["n:OP06-074"], theirs: ["y:OP06-067"], foeDon: { active: 5 } });
    expect(pw(g, "y", "p2")).toBe(6000);
    play(g, "n");
    payDon(g);
    choose(g, "y");
    expect(trash(g, "p2")).toEqual(["y"]);
  });
  it("counts power taken away this turn", () => {
    const g = set({ hand: ["n:OP06-074"], mine: ["p:OP05-014"], theirs: ["w:EB03-019"], don: { active: 8, on: { p: 1 } } });
    attack(g, "p", FOE);
    take(g, "w");
    settle(g);
    play(g, "n");
    payDon(g);
    choose(g, "w");
    expect(trash(g, "p2")).toContain("w");
  });
  it("does not undo a boost already received", () => {
    const g = set({ turn: "p2", foe: NFM, theirs: ["d:OP06-030"], hand: ["n:OP06-074"] });
    beat(g, "d", ME);
    untilTurn(g, 13);
    play(g, "n");
    payDon(g);
    choose(g, "d");
    expect([board(g, "p2"), pw(g, "d", "p2")]).toEqual([["d"], 6000]);
  });
  it("cannot K.O. what is protected from effects", () => {
    const g = set({ turn: "p2", theirs: [`a:${C3}`], foeHand: ["s:OP04-083"], hand: ["n:OP06-074"] });
    play(g, "s");
    finishYes(g);
    untilTurn(g, 13);
    play(g, "n");
    payDon(g);
    choose(g, "a");
    expect(board(g, "p2")).toContain("a");
  });
  it("may choose nobody, or not pay", () => {
    const g = enter("OP06-074", { theirs: [`a:${C3}`] });
    payDon(g);
    decline(g);
    expect([board(g, "p2"), fieldDon(g)]).toEqual([["a"], 9]);
    const h = enter("OP06-074", { theirs: [`a:${C3}`] });
    decline(h);
    expect([board(h, "p2"), fieldDon(h), offers(h)]).toEqual([["a"], 10, []]);
  });
});

describe("OP06-075 Count Battler", () => {
  const theirs = [`a:${C2}`, `b:${base}`, `c:${C3}`, `d:${P3}`];
  it("returns a DON!! to rest up to two of cost 2 or less", () => {
    const g = enter("OP06-075", { theirs });
    payDon(g);
    expect(targets(g)).toEqual(["a", "b", "d"]);
    take(g, "a");
    take(g, "d");
    expect([..."abcd"].map((id) => isRested(g, "p2", id))).toEqual([true, false, false, true]);
    expect([offers(g), fieldDon(g)]).toEqual([[], 9]);
  });
  it("may rest one, or none", () => {
    for (const picks of [["b"], []]) {
      const g = enter("OP06-075", { theirs });
      payDon(g);
      for (const id of picks) take(g, id);
      decline(g);
      expect([..."abcd"].filter((id) => isRested(g, "p2", id))).toEqual(picks);
    }
  });
  it("does nothing when not paid", () => {
    const g = enter("OP06-075", { theirs });
    decline(g);
    expect([offers(g), fieldDon(g), isRested(g, "p2", "a")]).toEqual([[], 10, false]);
  });
});

/** Answers an order question, when it is asked, with the cards as listed. */
const asListed = (g: Game) => {
  if (offers(g)[0]?.startsWith("order:")) take(g, offers(g)[0]!);
};

/** `n` Life cards with that one on top. */
const lifeSpec = (number: string, n: number) => [`t:${number}`, ...same(n - 1, "l"), "."];

describe("OP06-081 Absalom", () => {
  const t = { trash: ["x:FIX-001", "y:OP06-040", `z:${C3}`], theirs: [`a:${C2}`, `b:${C3}`], mine: [`m:${base}`] };
  it("puts two cards of the trash under the deck to K.O. one of cost 2 or less, of either side", () => {
    const g = enter("OP06-081", t);
    accept(g);
    expect(targets(g)).toEqual(["x", "y", "z"]);
    take(g, "y");
    take(g, "x");
    asListed(g);
    expect([sorted(deck(g, "p1").slice(-2)), trash(g, "p1")]).toEqual([["x", "y"], ["z"]]);
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("orders the two as wished", () => {
    const g = enter("OP06-081", t);
    accept(g);
    take(g, "x");
    take(g, "y");
    order(g, 1, 0);
    const last = deck(g, "p1").slice(-2);
    const h = enter("OP06-081", t);
    accept(h);
    take(h, "x");
    take(h, "y");
    order(h, 0, 1);
    expect(last).toEqual([...deck(h, "p1").slice(-2)].reverse());
  });
  it("can K.O. its player's own, or nobody", () => {
    for (const own of [true, false]) {
      const g = enter("OP06-081", { ...t, trash: ["x:FIX-001", "y:FIX-001"] });
      accept(g);
      if (targets(g).includes("x")) choose(g, "x", "y");
      asListed(g);
      if (own) take(g, "m");
      else decline(g);
      expect([board(g, "p1"), trash(g, "p1"), board(g, "p2").length]).toEqual(own ? [["n"], ["m"], 2] : [["m", "n"], [], 2]);
    }
  });
  it("may be refused, and cannot be paid with one card", () => {
    const g = enter("OP06-081", t);
    decline(g);
    expect([trash(g, "p1").length, board(g, "p2").length, offers(g)]).toEqual([3, 2, []]);
    const h = enter("OP06-081", { ...t, trash: ["x:FIX-001"] });
    expect([offers(h), trash(h, "p1")]).toEqual([[], ["x"]]);
  });
});

describe("OP06-082 Inuppe", () => {
  it("played under a Thriller Bark Leader, draws two and trashes two", () => {
    const g = enter("OP06-082", { lead: TB, hand: ["x:FIX-001"] });
    expect(targets(g)).toEqual([top(1), top(2), "x"].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    take(g, top(1));
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[top(2)], [top(1), "x"].sort()]);
  });
  it("does it again K.O.'d in battle or by an effect", () => {
    for (const fall of [crush, shoot]) {
      const g = fall("i", "OP06-082", { lead: TB, hand: ["x:FIX-001"] });
      expect(g.player).toBe("p1");
      take(g, "x");
      take(g, top(2));
      expect([hand(g, "p1"), trash(g, "p1").includes("i")]).toEqual([[top(1)], true]);
      expect(trash(g, "p1")).toHaveLength(3);
    }
  });
  it("does nothing under another Leader", () => {
    const g = enter("OP06-082", { hand: ["x:FIX-001"] });
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["x"]]);
    const h = crush("i", "OP06-082", { hand: ["x:FIX-001"] });
    expect([offers(h), hand(h, "p1"), trash(h, "p1")]).toEqual([[], ["x"], ["i"]]);
  });
});

describe("OP06-084 Jigoro of the Wind", () => {
  it("K.O.'d in battle or by an effect, gives 1000 to one card for the turn", () => {
    for (const fall of [crush, shoot]) {
      const g = fall("j", "OP06-084", { mine: [`m:${C3}`], theirs: [`big:${BIG}`] });
      expect([g.player, targets(g)]).toEqual(["p1", ["m", ME].sort()]);
      take(g, ME);
      expect([pw(g, ME), pw(g, "m")]).toEqual([6000, 5000]);
      untilTurn(g, 13);
      expect(pw(g, ME)).toBe(5000);
    }
  });
  it("may choose a Character, or nobody", () => {
    const g = crush("j", "OP06-084", { mine: [`m:${C3}`] });
    take(g, "m");
    expect([pw(g, ME), pw(g, "m")]).toEqual([5000, 6000]);
    const h = crush("j", "OP06-084", { mine: [`m:${C3}`] });
    decline(h);
    expect([pw(h, ME), pw(h, "m")]).toEqual([5000, 5000]);
  });
  it("does nothing when it returns to the hand", () => {
    const g = set({ turn: "p2", mine: ["j:OP06-084"], foeHand: [`k:${HAND}`] });
    play(g, "k");
    choose(g, "j");
    expect([hand(g, "p1"), offers(g)]).toEqual([["j"], []]);
  });
});

describe("OP06-085 Kumacy", () => {
  const at = (n: number, don: number, turn: PlayerId = "p1") =>
    pw(set({ turn, mine: ["k:OP06-085"], trash: same(n, "t"), foeTrash: same(10, "f"), don: { on: { k: don } } }), "k");
  it("gains 1000 for every five cards in its player's trash", () => {
    expect([0, 4, 5, 9, 10, 15].map((n) => at(n, 2) - 5000)).toEqual([0, 0, 1000, 1000, 2000, 3000]);
  });
  it("needs two DON!!", () => expect(at(10, 1)).toBe(4000));
  it("has nothing on the other turn", () => expect(at(10, 2, "p2")).toBe(3000));
});

describe("OP06-087 Cerberus", () => {
  it("blocks, unless rested", () => blocks("OP06-087"));
});

describe("OP06-088 Sai", () => {
  const D = "OP13-004"; // Dressrosa Leader
  it("has 2000 more with an active Dressrosa Leader, on both turns", () => {
    for (const turn of ["p1", "p2"] as const) expect(pw(set({ turn, lead: D, mine: ["s:OP06-088"] }), "s")).toBe(6000);
  });
  it("loses it as soon as the Leader is rested", () => {
    expect(pw(set({ lead: D, tired: true, mine: ["s:OP06-088"] }), "s")).toBe(4000);
    const g = set({ lead: D, mine: ["s:OP06-088"] });
    attack(g, ME, FOE);
    expect(pw(g, "s")).toBe(4000);
  });
  it("has nothing under another Leader", () => expect(pw(set({ mine: ["s:OP06-088"] }), "s")).toBe(4000));
});

describe("OP06-089 Taralan", () => {
  it("played, trashes three from the deck", () => {
    const g = enter("OP06-089");
    expect([trash(g, "p1"), deck(g, "p1")[0], trash(g, "p2")]).toEqual([[1, 2, 3].map((n) => top(n)), top(4), []]);
  });
  it("does it again K.O.'d in battle or by an effect", () => {
    for (const fall of [crush, shoot]) {
      const g = fall("w", "OP06-089");
      expect(sorted(trash(g, "p1"))).toEqual([top(1), top(2), top(3), "w"].sort());
    }
  });
  it("does nothing when it returns to the hand", () => {
    const g = set({ turn: "p2", mine: ["w:OP06-089"], foeHand: [`k:${HAND}`] });
    play(g, "k");
    choose(g, "w");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["w"], []]);
  });
});

describe("OP06-092 Brook", () => {
  const theirs = [`a:${C4}`, `b:${C5}`, `c:${base}!`];
  const four = ["w:FIX-001", `x:${C2}`, `y:${C3}`, `z:${C4}`];
  it("trashes one of cost 4 or less, or none", () => {
    const g = enter("OP06-092", { theirs, foeTrash: four });
    expect(targets(g)).toHaveLength(2);
    take(g, "trash");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2").length]).toEqual([["b", "c"], 5]);
    const h = enter("OP06-092", { theirs });
    take(h, "trash");
    decline(h);
    expect(board(h, "p2")).toHaveLength(3);
  });
  it("is no K.O.: no [On K.O.], and no protection from it", () => {
    const g = enter("OP06-092", { theirs: ["r:OP06-053"], mine: [`m:${base}`] });
    take(g, "trash");
    choose(g, "r");
    expect([trash(g, "p2"), offers(g), board(g, "p1").length]).toEqual([["r"], [], 2]);
    const h = set({ turn: "p2", theirs: [`a:${C3}`], foeHand: ["s:OP04-083"], hand: ["n:OP06-092"] });
    play(h, "s");
    finishYes(h);
    untilTurn(h, 13);
    play(h, "n");
    take(h, "trash");
    choose(h, "a");
    expect(trash(h, "p2")).toContain("a");
  });
  it("or the opponent chooses three cards of the trash, and their order, for the bottom of the deck", () => {
    const g = enter("OP06-092", { theirs, foeTrash: four });
    take(g, "bury-trash");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["w", "x", "y", "z"]);
    for (const id of ["z", "w", "y"]) take(g, id);
    asListed(g);
    expect([trash(g, "p2"), sorted(deck(g, "p2").slice(-3)), board(g, "p2").length]).toEqual([["x"], ["w", "y", "z"], 3]);
  });
  it("puts back whatever there is with two cards or none", () => {
    const g = enter("OP06-092", { foeTrash: ["w:FIX-001", `x:${C2}`] });
    take(g, "bury-trash");
    if (offers(g).some((o) => o === "w")) choose(g, "w", "x");
    asListed(g);
    expect([trash(g, "p2"), sorted(deck(g, "p2").slice(-2))]).toEqual([[], ["w", "x"]]);
    const h = enter("OP06-092", { trash: ["v:FIX-001"] });
    if (offers(h).includes("bury-trash")) take(h, "bury-trash");
    expect([deck(h, "p2").length, trash(h, "p1")]).toEqual([20, ["v"]]);
  });
});

describe("OP06-095 Shadows Asgard", () => {
  const mine = ["a:OP06-087", "b:OP06-089!", `c:${base}`, "d:OP06-094", "e:OP06-082"];
  it("[Main] gives 1000 to the Leader, and 1000 for each of its small Thriller Bark K.O.'d", () => {
    const g = enter("OP06-095", { mine });
    expect(targets(g)).toEqual(["a", "b", "e"]);
    take(g, "a");
    take(g, "e");
    decline(g);
    expect([pw(g, ME), board(g, "p1"), active(g, "p1")]).toEqual([8000, ["b", "c", "d"], 8]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Main] can K.O. all of them, whose [On K.O.] work", () => {
    const g = enter("OP06-095", { mine });
    for (const id of ["a", "b", "e"]) take(g, id);
    finishYes(g);
    expect([pw(g, ME), board(g, "p1")]).toEqual([9000, ["c", "d"]]);
    expect(trash(g, "p1")).toContain(top(3));
  });
  it("[Main] can K.O. none", () => {
    const g = enter("OP06-095", { mine });
    decline(g);
    expect([pw(g, ME), board(g, "p1").length]).toEqual([6000, 5]);
    expect(pw(enter("OP06-095"), ME)).toBe(6000);
  });
  it("[Counter] does the same for the whole turn", () => {
    const g = set({ turn: "p2", mine, hand: ["n:OP06-095"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "n");
    expect(targets(g)).toEqual(["a", "b", "e"]);
    take(g, "a");
    decline(g);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 7000]);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Trigger] draws two and trashes one", () => {
    const g = hit("OP06-095", { hand: ["x:FIX-001"] });
    trigger(g);
    expect(targets(g)).toEqual([top(1), top(2), "x"].sort());
    take(g, "x");
    expect([sorted(hand(g, "p1")), sorted(trash(g, "p1")), pw(g, ME)]).toEqual([[top(1), top(2)].sort(), ["t", "x"], 5000]);
  });
});

describe("OP06-096 ...Nothing...at All!!!", () => {
  const start = (t: Table, target: string) => {
    const g = set({ turn: "p2", hand: ["e:OP06-096"], theirs: [`big:${BIG}`, `big2:${BIG}`], ...t });
    attack(g, "big", target);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  const mine = [`a:${C7}!`, `b:${base}!`, `c:${BIG}!`];
  const pay = (g: Game) => {
    accept(g);
    choose(g, ...targets(g));
  };
  it("takes a Life card to keep those of cost 7 or less alive in battle all turn", () => {
    const g = start({ mine }, "a");
    pay(g);
    expect([hand(g, "p1"), life(g, "p1").length, active(g, "p1")]).toEqual([["p1-life-1"], 2, 7]);
    settle(g);
    beat(g, "big2", "b");
    expect(board(g, "p1")).toEqual(["a", "b", "c"]);
    untilTurn(g, 14);
    g.state.players.p1.board[0]!.rested = true;
    beat(g, "big", "a");
    expect(trash(g, "p1")).toContain("a");
  });
  it("does not save a cost of 8", () => {
    const g = start({ mine }, "c");
    pay(g);
    settle(g);
    expect(trash(g, "p1")).toEqual(["e", "c"]);
  });
  it("saves nobody when not paid, or with no Life left", () => {
    const g = start({ mine }, "b");
    decline(g);
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["e", "b"], 3]);
    const h = start({ mine, life: 0 }, "b");
    if (offers(h).length > 0) finishYes(h);
    settle(h);
    expect(trash(h, "p1")).toEqual(["e", "b"]);
  });
  it("does not stop an effect", () => {
    const g = start({ mine, foeHand: [`k:${KOE}`] }, "a");
    pay(g);
    settle(g);
    play(g, "k");
    choose(g, "b");
    expect(trash(g, "p1")).toEqual(["e", "b"]);
  });
  it("[Trigger] does the same, for a Life card too", () => {
    const g = hit("OP06-096", { mine, theirs: [`big:${BIG}`] });
    trigger(g);
    pay(g);
    expect([life(g, "p1").length, inHand(g), active(g, "p1")]).toEqual([1, 1, 10]);
    beat(g, "big", "b");
    expect(board(g, "p1")).toHaveLength(3);
  });
});

describe("OP06-097 Negative Hollow", () => {
  it("trashes one card from the opposing hand, chosen unseen by its player", () => {
    const g = enter("OP06-097", { hand: ["x:FIX-001"], foeHand: ["a:FIX-001", `b:${C2}`, `c:${C3}`] });
    expect([g.player, targets(g).length]).toEqual(["p1", 3]);
    expect(targets(g).some((o) => ["a", "b", "c"].includes(o))).toBe(false);
    expect(canDecline(g)).toBe(false);
    take(g, targets(g)[1]!);
    expect([hand(g, "p2").length, trash(g, "p2").length, hand(g, "p1"), active(g, "p1")]).toEqual([2, 1, ["x"], 8]);
  });
  it("can be used against an empty hand", () => {
    const g = enter("OP06-097");
    expect([offers(g), trash(g, "p1"), trash(g, "p2")]).toEqual([[], ["n"], []]);
  });
  it("[Trigger] does the same for free", () => {
    const g = hit("OP06-097", { foeHand: ["a:FIX-001", `b:${C2}`], hand: ["x:FIX-001"] });
    trigger(g);
    if (offers(g).length > 0) take(g, targets(g)[0]!);
    expect([hand(g, "p2").length, trash(g, "p2").length, hand(g, "p1"), active(g, "p1")]).toEqual([1, 1, ["x"], 10]);
  });
});

describe("OP06-098 Thriller Bark", () => {
  const bin = ["a:OP06-087", "b:OP06-089", "c:OP06-094", `d:${C2}`, "e:OP06-097"];
  const stage = "OP06-098";
  const stageRested = (g: Game) => g.state.players.p1.stage?.rested === true;
  it("rests itself and a DON!! to play one of cost 2 or less from the trash, rested", () => {
    const g = set({ lead: TB, stage, trash: bin });
    activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([board(g, "p1"), isRested(g, "p1", "b"), stageRested(g), active(g, "p1"), rested(g, "p1")]).toEqual([["b"], true, true, 9, 1]);
    expect(trash(g, "p1")).toContain(top(3));
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("may play none, once paid", () => {
    const g = set({ lead: TB, stage, trash: bin });
    activate(g, "stage");
    accept(g);
    decline(g);
    expect([board(g, "p1"), stageRested(g), active(g, "p1")]).toEqual([[], true, 9]);
  });
  it("needs an active DON!!, and its player's turn", () => {
    expect(canActivate(set({ lead: TB, stage, trash: bin, don: { rested: 5 } }), "stage")).toBe(false);
    expect(canActivate(set({ turn: "p2", lead: TB, stage, trash: bin }), "stage")).toBe(false);
  });
  it("plays nothing under another Leader", () => {
    const g = set({ stage, trash: bin });
    activate(g, "stage");
    accept(g);
    expect([offers(g), board(g, "p1"), stageRested(g)]).toEqual([[], [], true]);
  });
});

describe("OP06-099 Aisa", () => {
  it("looks at the top Life card of either player and puts it on top or at the bottom", () => {
    for (const [side, p] of [["own-life", "p1"], ["opponent-life", "p2"]] as const)
      for (const end of [0, 1]) {
        const g = enter("OP06-099");
        accept(g);
        take(g, side);
        take(g, `order:0|${end}`);
        const [a, b, c] = [1, 2, 3].map((n) => `${p}-life-${n}`);
        expect(life(g, p)).toEqual(end === 0 ? [a, b, c] : [b, c, a]);
        expect(life(g, p === "p1" ? "p2" : "p1")).toEqual([1, 2, 3].map((n) => `${p === "p1" ? "p2" : "p1"}-life-${n}`));
        expect([inHand(g), faceUp(g, p)]).toEqual([0, [false, false, false]]);
      }
  });
  it("may look at none", () => {
    const g = enter("OP06-099");
    decline(g);
    expect([offers(g), life(g, "p1").length]).toEqual([[], 3]);
  });
});

describe("OP06-100 Inuarashi", () => {
  const theirs = [`a:${C3}`, `b:${C4}`, `c:${base}`];
  const own = { mine: ["i:OP06-100"], theirs, hand: ["x:FIX-001", `y:${C2}`], don: { on: { i: 2 } } };
  const go = (t: Table) => {
    const g = set({ ...own, ...t });
    attack(g, "i", FOE);
    return g;
  };
  it("trashes a card to K.O. one whose cost is within the opposing Life", () => {
    const g = go({});
    accept(g);
    take(g, "y");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([trash(g, "p2"), trash(g, "p1"), hand(g, "p1")]).toEqual([["a"], ["y"], ["x"]]);
  });
  it("follows the opponent's Life, not its player's", () => {
    for (const [n, list] of [[4, ["a", "b", "c"]], [1, ["c"]]] as const) {
      const g = go({ foeLife: n, life: 5 });
      accept(g);
      take(g, "x");
      expect(targets(g)).toEqual(list);
      decline(g);
      expect(board(g, "p2")).toHaveLength(3);
    }
  });
  it("may be refused, and needs two DON!! and a card to trash", () => {
    const g = go({});
    decline(g);
    expect([inHand(g), offers(g)]).toEqual([2, []]);
    expect(offers(go({ don: { active: 2, on: { i: 1 } } }))).toEqual([]);
    expect(offers(go({ hand: [] }))).toEqual([]);
  });
  for (const number of ["OP06-100", "OP06-103"])
    it(`[Trigger] of ${number} plays it when the opponent has three Life cards or fewer`, () => {
      for (const n of [0, 3]) {
        const g = hit(number, { foeLife: n });
        trigger(g);
        expect([board(g, "p1"), isRested(g, "p1", "t"), active(g, "p1")]).toEqual([["t"], false, 10]);
      }
      const no = hit(number, { foeLife: 4 });
      if (canTrigger(no)) trigger(no);
      expect(board(no, "p1")).toEqual([]);
    });
});

for (const [name, number, theirs, list] of [
  ["OP06-102 Kamakiri", "OP06-102", [`a:${C2}`, `b:${C3}`, `c:${base}!`], ["a", "c"]],
  ["OP06-111 Braham", "OP06-111", [`a:${C4}`, `b:${C5}`, `c:${base}`], ["a", "c"]],
] as [string, string, string[], string[]][])
  describe(name, () => {
    const hurt = (g: Game, id: string) => (number === "OP06-102" ? trash(g, "p2").includes(id) : isRested(g, "p2", id));
    const at = (t: Table) => set({ mine: [`k:${number}`], theirs, ...t });
    it("puts its player's Stage of cost 1 under the deck to hit one Character, once in the turn", () => {
      const g = at({ stage: STAGE1, mine: [`k:${number}`, `k2:${number}`] });
      activate(g, "k");
      accept(g);
      choose(g, ...targets(g).filter((o) => o === "stage"));
      expect(targets(g)).toEqual(list);
      take(g, "a");
      expect([hurt(g, "a"), deck(g, "p1").at(-1), g.state.players.p1.stage ?? null, isRested(g, "p1", "k")]).toEqual([true, "stage", null, false]);
      g.state.players.p1.stage = { ...character("s2", STAGE1) } as never;
      expect([canActivate(g, "k"), canActivate(g, "k2")]).toEqual([false, true]);
    });
    it("can use the opponent's Stage, which goes under the opponent's deck", () => {
      const g = at({ foeStage: STAGE1 });
      activate(g, "k");
      accept(g);
      choose(g, ...targets(g).filter((o) => o === "foeStage"));
      decline(g);
      expect([deck(g, "p2").at(-1), g.state.players.p2.stage ?? null, hurt(g, "a")]).toEqual(["foeStage", null, false]);
    });
    it("asks which of the two Stages", () => {
      const g = at({ stage: STAGE1, foeStage: STAGE1 });
      activate(g, "k");
      accept(g);
      expect(targets(g)).toEqual(["foeStage", "stage"]);
    });
    it("cannot pay without a Stage of cost 1", () => {
      expect(canActivate(at({}), "k")).toBe(false);
      expect(canActivate(at({ stage: STAGE2 }), "k")).toBe(false);
      expect(canActivate(at({ turn: "p2", stage: STAGE1 }), "k")).toBe(false);
    });
    it("[Trigger] plays it with two Life cards or fewer", () => {
      for (const n of [1, 3]) {
        const g = hit(number, { life: lifeSpec(number, n) });
        trigger(g);
        expect([board(g, "p1"), active(g, "p1")]).toEqual([["t"], 10]);
      }
      const no = hit(number, { life: lifeSpec(number, 4) });
      if (canTrigger(no)) trigger(no);
      expect([board(no, "p1"), life(no, "p1").length]).toEqual([[], 3]);
    });
  });

describe("OP06-103 Kawamatsu", () => {
  const go = (t: Table) => {
    const g = set({ hand: ["x:FIX-001", "y:FIX-001", "w:FIX-001"], ...t, mine: ["i:OP06-103", ...(t.mine ?? [])] });
    attack(g, "i", FOE);
    return g;
  };
  const pay = (g: Game) => {
    accept(g);
    if (targets(g).includes("x")) choose(g, "x", "y");
  };
  it("trashes two to put a Character of 0 power on top of Life or below it, face-up", () => {
    for (const end of ["life-top", "life-bottom"]) {
      const g = go({ mine: ["z:OP06-099", `m:${base}`], theirs: ["o:OP06-099"] });
      pay(g);
      expect([trash(g, "p1"), targets(g)]).toEqual([["x", "y"], ["z"]]);
      take(g, "z");
      take(g, end);
      expect([life(g, "p1").at(end === "life-top" ? 0 : -1), life(g, "p1").length, board(g, "p1")]).toEqual(["z", 4, ["i", "m"]]);
      expect(faceUp(g).filter((up) => up)).toHaveLength(1);
      expect(faceUp(g).at(end === "life-top" ? 0 : -1)).toBe(true);
    }
  });
  it("does not see a 0 raised by a DON!!", () => {
    const g = go({ mine: ["z:OP06-099"], don: { on: { z: 1 } } });
    pay(g);
    expect(targets(g)).not.toContain("z");
    finishYes(g);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["i", "z"], 3]);
  });
  it("counts the power of the moment: lowered to 0 counts, below 0 does not", () => {
    for (const [id, list] of [["m", ["m", "z"]], ["z", []]] as [string, string[]][]) {
      const g = set({ turn: "p2", theirs: ["r:OP11-009"], foeDon: { active: 1, on: { r: 2 } }, mine: ["i:OP06-103", "z:OP06-099", `m:${base}`], hand: ["x:FIX-001", "y:FIX-001", "w:FIX-001"] });
      attack(g, "r", ME);
      take(g, id);
      settle(g);
      untilTurn(g, 13);
      expect(pw(g, id)).toBe(id === "m" ? 0 : -2000);
      attack(g, "i", FOE);
      pay(g);
      expect(targets(g).filter((o) => !o.startsWith("life-"))).toEqual(list);
    }
  });
  it("may choose nobody, be refused, and needs two cards", () => {
    const g = go({ mine: ["z:OP06-099"] });
    pay(g);
    decline(g);
    expect([life(g, "p1").length, inHand(g)]).toEqual([3, 1]);
    const h = go({ mine: ["z:OP06-099"] });
    decline(h);
    expect([offers(h), inHand(h)]).toEqual([[], 3]);
    expect(offers(go({ mine: ["z:OP06-099"], hand: ["x:FIX-001"] }))).toEqual([]);
  });
});

describe("OP06-108 Tenguyama Hitetsu", () => {
  const W = "OP16-079"; // Land of Wano Leader
  const t = { lead: W, mine: ["k:OP12-025", `m:${C3}`], theirs: ["o:OP12-025"] };
  it("[Trigger] gives 2000 to a Land of Wano Leader or Character for the turn", () => {
    for (const id of [ME, "k"]) {
      const g = hit("OP06-108", t);
      expect(triggerTargets(g)).toEqual(["k", ME].sort());
      const before = pw(g, id);
      triggerOn(g, id);
      expect([pw(g, id) - before, trash(g, "p1")]).toEqual([2000, ["t"]]);
      untilTurn(g, 13);
      expect(pw(g, id)).toBe(before);
    }
  });
  it("[Trigger] leaves out a Leader of another type, and may choose nobody", () => {
    const g = hit("OP06-108", { ...t, lead: "FIX-LEADER-R" });
    expect(triggerTargets(g)).toEqual(["k"]);
    const h = hit("OP06-108", t);
    trigger(h);
    decline(h);
    expect([pw(h, ME), pw(h, "k")]).toEqual([5000, 8000]);
  });
});
