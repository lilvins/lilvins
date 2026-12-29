// Referee tests, group G26: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canDecline, canPlay, canTrigger, cards, choose, counterEvent, defense, deck, decline, dons, finish, hand, isRested, life, noDefense, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
import { mayReplace, refuseReplacement, replaceIt } from "./b-kit.js";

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
  /** Number of Life cards, or the cards on top of three. "^" means face-up. */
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
        ...l.map((s) => {
          const [id, number] = s.replace("^", "").split(":") as [string, string];
          return instance(id, number, s.endsWith("^") ? { faceUp: true } : {});
        }),
        ...lifeOf(p, Math.max(0, 3 - l.length)),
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
const don = (g: Game, p: PlayerId = "p1") => {
  const side = g.state.players[p];
  return (
    side.activeDon.length +
    side.restedDon.length +
    side.leaderAttachedDon.length +
    side.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0)
  );
};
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
/** The options without the prefix some searches put before the card. */
const tail = (o: string) => o.split(":").at(-1)!;
const tails = (g: Game) => offers(g).map(tail).sort();
const pick = (g: Game, id: string) => take(g, offers(g).find((o) => tail(o) === id) ?? id);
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
const cardsOnField = (g: Game, p: PlayerId = "p1") =>
  g.state.players[p].board.map((c) => c.cardNumber);
/** p2's turn: p2 removes a card of p1 with the Event "ko" of its hand. */
const KO5 = "ko:OP18-115"; // K.O., cost 5 or less
const BOUNCE6 = "ko:OP09-058"; // to the hand, cost 6 or less
const hitBy = (g: Game, target: string) => {
  play(g, "ko");
  accept(g);
  choose(g, target);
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
const P10 = "OP05-044"; // cost 8, power 10000
const BLOCKER = "ST21-007"; // cost 2, power 2000, Navy
const GUARD = "ST30-016"; // Counter Event, +3000

describe("ST37-002 Usopp", () => {
  it("can block, and K.O.'d in that battle takes a 2000 power Character along", () => {
    const g = set({ turn: "p2", mine: ["u:ST37-002"], theirs: [`a:${base}`, `b:${P3}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "u")).toBe(true);
    block(g, "u");
    noDefense(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toContain("a");
    expect(trash(g, "p1")).toContain("u");
    expect(board(g, "p2")).toEqual(["b"]);
  });
  it("does it when an effect removes it too, and may choose nobody", () => {
    const g = set({ turn: "p2", mine: ["u:ST37-002"], theirs: [`a:${base}`], foeHand: [KO5] });
    hitBy(g, "u");
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
  it("does nothing when it goes back to the hand", () => {
    const g = set({ turn: "p2", mine: ["u:ST37-002"], theirs: [`a:${base}`], foeHand: [BOUNCE6] });
    hitBy(g, "u");
    expect(hand(g, "p1")).toHaveLength(1);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["a"]);
  });
  it("cannot block when rested", () => {
    const g = set({ turn: "p2", mine: ["u:ST37-002!"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "u")).toBe(false);
  });
});

describe("ST37-010 Koza", () => {
  it("draws one, then must trash one, the drawn card included", () => {
    const g = set({ hand: ["k:ST37-010", "x:FIX-001"] });
    play(g, "k");
    expect(targets(g)).toEqual([top(), "x"].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect(hand(g, "p1")).toEqual([top()]);
    expect(trash(g, "p1")).toEqual(["x"]);
  });
  it("K.O.'d by an effect, makes the opponent choose a card to trash", () => {
    const g = set({ turn: "p2", mine: ["k:ST37-010"], foeHand: [KO5, "a:FIX-001", "b:FIX-001"], hand: ["m:FIX-001"] });
    hitBy(g, "k");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(hand(g, "p2")).toEqual(["a"]);
    expect(hand(g, "p1")).toEqual(["m"]);
  });
  it("does it in battle, and nothing with an empty hand", () => {
    const run = (foeHand: string[]) => {
      const g = set({ turn: "p2", mine: ["k:ST37-010!"], foeHand });
      attack(g, FOE, "k");
      settle(g);
      if (offers(g).length > 0) take(g, "a");
      return g;
    };
    expect(hand(run(["a:FIX-001"]), "p2")).toEqual([]);
    const g = run([]);
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(g.state.phase).toBe("main");
  });
});

describe("EB03-018 Tashigi", () => {
  it("in the opponent's turn blocks, and survives their effects", () => {
    const g = set({ turn: "p2", mine: ["t:EB03-018"], foeHand: [KO5] });
    hitBy(g, "t");
    expect(board(g, "p1")).toEqual(["t"]);
    attack(g, FOE, ME);
    expect(canBlock(g, "t")).toBe(true);
  });
  it("can still be K.O.'d in battle", () => {
    const g = set({ turn: "p2", mine: ["t:EB03-018!"], theirs: [`a:${C5}`] });
    beat(g, "a", "t");
    expect(trash(g, "p1")).toEqual(["t"]);
  });
  it("still goes back to the hand by an effect", () => {
    const h = set({ turn: "p2", mine: ["t:EB03-018"], foeHand: [BOUNCE6] });
    hitBy(h, "t");
    expect(cardsOnField(h)).toEqual([]);
  });
  it("in its own turn can be K.O.'d by an effect", () => {
    const g = set({ mine: ["t:EB03-018"], foeLife: ["l:OP15-115"] });
    strike(g, ME, FOE);
    expect(triggerTargets(g)).toEqual(["t"]);
    triggerOn(g, "t");
    expect(trash(g, "p1")).toEqual(["t"]);
  });
  it("at the end of its turn stands up for a DON!! and a card", () => {
    const g = set({ mine: ["t:EB03-018!"], hand: ["x:FIX-001"], don: { active: 1 } });
    g.pass();
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "x");
    expect(isRested(g, "p1", "t")).toBe(false);
    expect(rested(g, "p1")).toBe(1);
    expect(trash(g, "p1")).toEqual(["x"]);
  });
  it("may refuse, and cannot without a card or an active DON!!", () => {
    const g = set({ mine: ["t:EB03-018!"], hand: ["x:FIX-001"], don: { active: 1 } });
    g.pass();
    decline(g);
    expect(isRested(g, "p1", "t")).toBe(true);
    expect(hand(g, "p1")).toEqual(["x"]);
    const a = set({ mine: ["t:EB03-018!"], don: { active: 1 } });
    a.pass();
    expect(offers(a)).toEqual([]);
    const b = set({ mine: ["t:EB03-018!"], hand: ["x:FIX-001"], don: { rested: 1 } });
    b.pass();
    expect(offers(b)).toEqual([]);
    expect(isRested(b, "p1", "t")).toBe(true);
  });
});

describe("EB04-013 Carrot", () => {
  const MINKS = "OP08-021";
  const mine = ["a:OP08-027!", "b:OP08-035!", "c:P-070!", `x:${C2}!`];
  it("stands up two Minks at most and the Leader", () => {
    const g = set({ lead: MINKS, tired: true, mine, hand: ["k:EB04-013"] });
    play(g, "k");
    expect(targets(g)).not.toContain("x");
    expect(targets(g)).toEqual(expect.arrayContaining(["a", "b", "c"]));
    choose(g, "a", "c");
    if (offers(g).includes(ME)) take(g, ME);
    finish(g);
    expect(["a", "b", "c", "x"].map((i) => isRested(g, "p1", i))).toEqual([false, true, false, true]);
    expect(g.state.players.p1.leaderRested).toBe(false);
  });
  it("stands up the Leader alone when no Character is chosen", () => {
    const g = set({ lead: MINKS, tired: true, mine, hand: ["k:EB04-013"] });
    play(g, "k");
    decline(g);
    if (offers(g).includes(ME)) take(g, ME);
    expect(isRested(g, "p1", "a")).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(false);
  });
  it("does nothing under another Leader", () => {
    const g = set({ tired: true, mine, hand: ["k:EB04-013"] });
    play(g, "k");
    expect(offers(g)).toEqual([]);
    expect(isRested(g, "p1", "a")).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(true);
  });
});

describe("EB04-019 Eleclaw", () => {
  const MINKS = "OP08-021";
  it("rests any one card of its side to take 3 cost off a Character this turn", () => {
    const g = set({ lead: MINKS, mine: [`m:${C2}`], theirs: [`a:${C6}`, `b:${C2}`], hand: ["e:EB04-019"], stage: "OP06-117", don: { active: 2 } });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(expect.arrayContaining(["m", ME, "stage"]));
    expect(targets(g).some((o) => o.includes("don"))).toBe(true);
    take(g, "m");
    expect(isRested(g, "p1", "m")).toBe(true);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(cost(g.state, "p2", "a")).toBe(3);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "a")).toBe(6);
  });
  it("can be refused, paying nothing more than its own cost", () => {
    const g = set({ lead: MINKS, theirs: [`a:${C6}`], hand: ["e:EB04-019"], don: { active: 2 } });
    play(g, "e");
    decline(g);
    finish(g);
    expect(cost(g.state, "p2", "a")).toBe(6);
    expect(active(g, "p1")).toBe(1);
  });
  it("lowers nothing under another Leader", () => {
    const g = set({ theirs: [`a:${C6}`], hand: ["e:EB04-019"], don: { active: 2 } });
    play(g, "e");
    finishYes(g);
    expect(cost(g.state, "p2", "a")).toBe(6);
  });
  it("as a Counter helps only a Minks card, +3000 in that battle", () => {
    const g = set({ turn: "p2", mine: ["m:OP08-035!", `x:${C2}!`], theirs: [`a:${C6}`], hand: ["e:EB04-019"] });
    attack(g, "a", "m");
    toCounter(g);
    counterEvent(g, "e");
    expect(targets(g)).not.toContain("x");
    expect(targets(g)).not.toContain(ME);
    choose(g, "m");
    expect(defense(g)).toBe(7000);
    settle(g);
    expect(trash(g, "p1")).toContain("m");
    const h = set({ lead: MINKS, turn: "p2", hand: ["e:EB04-019"] });
    attack(h, FOE, ME);
    toCounter(h);
    counterEvent(h, "e");
    choose(h, ME);
    expect(defense(h)).toBe(8000);
  });
});

describe("EB04-055 Bartholomew Kuma", () => {
  const REV = "OP07-001";
  const cards4 = ["m:OP09-113", "k:OP12-083", "o:OP07-027", "e:OP09-116"];
  it("K.O.'d, plays a Revolutionary Character of cost 4 or less from the hand, or none", () => {
    const g = set({ turn: "p2", mine: ["b:EB04-055"], hand: cards4, foeHand: [KO5] });
    hitBy(g, "b");
    expect(targets(g)).toEqual(["m"]);
    expect(canDecline(g)).toBe(true);
    take(g, "m");
    expect(board(g, "p1")).toEqual(["m"]);
    expect(isRested(g, "p1", "m")).toBe(false);
  });
  it("does it in battle, whatever the Leader, and may play nobody", () => {
    const g = set({ turn: "p2", mine: ["b:EB04-055!"], hand: cards4 });
    strike(g, FOE, "b");
    expect(targets(g)).toEqual(["m"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("[Trigger] plays it with 5 Life cards in all", () => {
    const g = hit("EB04-055", { lead: REV });
    if (canTrigger(g)) trigger(g);
    expect(life(g, "p1").length + life(g, "p2").length).toBe(5);
    expect(board(g, "p1")).toEqual(["t"]);
  });
  it("[Trigger] plays nothing with 6, or under another Leader", () => {
    const six = hit("EB04-055", { lead: REV, foeLife: 4 });
    if (canTrigger(six)) trigger(six);
    expect(board(six, "p1")).toEqual([]);
    const other = hit("EB04-055");
    if (canTrigger(other)) trigger(other);
    expect(board(other, "p1")).toEqual([]);
  });
});

describe("OP06-009 Shuraiya", () => {
  const BIG = "ST10-002"; // 6000 power
  it("attacking takes the power of the opposing Leader as base, until its next turn", () => {
    const g = set({ foe: BIG, mine: ["s:OP06-009"], don: { active: 2, on: { s: 1 } } });
    attack(g, "s", FOE);
    if (offers(g).length > 0) accept(g);
    expect(pw(g, "s")).toBe(7000);
    settle(g);
    g.pass();
    untilTurn(g, 12);
    expect(pw(g, "s")).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, "s")).toBe(4000);
  });
  it("does not follow the Leader when its power changes afterwards", () => {
    const g = set({ mine: ["s:OP06-009"], foeHand: [`c:${GUARD}`] });
    attack(g, "s", FOE);
    accept(g);
    toCounter(g);
    counterEvent(g, "c");
    choose(g, FOE);
    expect(pw(g, "s")).toBe(5000);
    settle(g);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("blocking matches a Leader boosted by DON!!, and a Counter adds to it", () => {
    const g = set({ turn: "p2", mine: ["s:OP06-009"], hand: ["c:FIX-001"], foeDon: { leader: 3 } });
    attack(g, FOE, ME);
    block(g, "s");
    accept(g);
    expect(pw(g, "s")).toBe(8000);
    toCounter(g);
    g.play({ type: "counter", cardInstanceId: "c" });
    expect(defense(g)).toBeGreaterThan(8000);
    settle(g);
    expect(board(g, "p1")).toEqual(["s"]);
  });
  it("blocks the Character that attacks, still copying the Leader; then it ends with the next turn", () => {
    const g = set({ turn: "p2", mine: ["s:OP06-009"], theirs: [`a:${C2}`] });
    attack(g, "a", ME);
    block(g, "s");
    accept(g);
    expect(pw(g, "s")).toBe(5000);
    settle(g);
    expect(pw(g, "s")).toBe(5000);
    g.pass();
    untilTurn(g, 13);
    expect(pw(g, "s")).toBe(4000);
  });
});

describe("OP06-044 Gion", () => {
  const t: Table = { mine: ["g:OP06-044", `z:${C4}`], foeHand: [`c:${GUARD}`, `d:${GUARD}`, "a:FIX-001", "b:FIX-001"] };
  const use = (g: Game, id: string) => {
    toCounter(g);
    counterEvent(g, id);
    choose(g, FOE);
  };
  it("after an opposing Event, the opponent puts a card of their choice under their deck, once a turn", () => {
    const g = set(t);
    attack(g, "z", FOE);
    use(g, "c");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["a", "b", "d"]);
    expect(canDecline(g)).toBe(false);
    take(g, "b");
    expect(deck(g, "p2").at(-1)).toBe("b");
    counterEvent(g, "d");
    choose(g, FOE);
    expect(hand(g, "p2")).toEqual(["a"]);
  });
  it("waits for the Event to be over: the card just drawn can go", () => {
    const g = set({ mine: t.mine!, foeHand: ["c:ST13-018"], foeLife: 0 });
    attack(g, "z", FOE);
    use(g, "c");
    choose(g, "p2-deck-1");
    expect(hand(g, "p2")).toEqual([]);
    expect(deck(g, "p2").at(-1)).toBe("p2-deck-1");
  });
  it("ignores a [Trigger] and its own player's Events", () => {
    const g = set({ mine: t.mine!, foeHand: ["a:FIX-001"], foeLife: ["l:OP15-115"], hand: ["e:ST12-016"] });
    play(g, "e");
    finish(g);
    expect(hand(g, "p2")).toEqual(["a"]);
    strike(g, ME, FOE);
    triggerTargets(g);
    finish(g);
    expect(hand(g, "p2")).toEqual(["a"]);
  });
  it("is silent in the opponent's turn", () => {
    const g = set({ turn: "p2", mine: ["g:OP06-044"], foeHand: ["e:ST12-016", "a:FIX-001"] });
    play(g, "e");
    finish(g);
    expect(hand(g, "p2")).toEqual(["a"]);
  });
});

describe("OP06-077 Black Bug", () => {
  const theirs = [`a:${C5}`, `b:${C6}`, `c:${C4}`];
  it("with as many DON!! as the opponent, puts a Character of cost 5 or less under the deck", () => {
    const g = set({ theirs, hand: ["e:OP06-077"], don: { active: 5 }, foeDon: { active: 2, rested: 1, leader: 2 } });
    play(g, "e");
    expect(targets(g)).toEqual(["a", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(board(g, "p2")).toEqual(["b", "c"]);
    expect(g.state.players.p2.deck.at(-1)!.cardNumber).toBe(C5);
  });
  it("does nothing with one DON!! more, a given one included", () => {
    const g = set({ theirs, hand: ["e:OP06-077"], don: { active: 5, leader: 1 }, foeDon: { active: 5 } });
    play(g, "e");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["a", "b", "c"]);
  });
  it("[Trigger] reaches cost 4 only, whatever the DON!!", () => {
    const g = hit("OP06-077", { theirs, foeDon: { active: 1 } });
    expect(triggerTargets(g)).toEqual(["c"]);
    triggerOn(g, "c");
    expect(board(g, "p2")).toEqual(["a", "b"]);
    expect(g.state.players.p2.deck.at(-1)!.cardNumber).toBe(C4);
  });
});

describe("OP06-117 The Ark Maxim", () => {
  const theirs = [`a:${base}`, `b:${BLOCKER}`, `c:${C3}`];
  const ENEL = "OP05-098";
  it("rests itself and an Enel to K.O. every opposing Character of cost 2 or less", () => {
    const g = set({ lead: ENEL, stage: "OP06-117", mine: [`m:${base}`], theirs });
    activate(g, "stage");
    accept(g);
    choose(g, ME);
    expect(board(g, "p2")).toEqual(["c"]);
    expect(board(g, "p1")).toEqual(["m"]);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("can rest an Enel Character instead of the Leader", () => {
    const g = set({ lead: ENEL, stage: "OP06-117", mine: ["e:OP15-060"], theirs });
    activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual(["e", ME]);
    take(g, "e");
    expect(isRested(g, "p1", "e")).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(false);
    expect(board(g, "p2")).toEqual(["c"]);
  });
  it("needs an Enel that is not rested yet", () => {
    expect(canActivate(set({ stage: "OP06-117", theirs }), "stage")).toBe(false);
    expect(canActivate(set({ lead: ENEL, tired: true, stage: "OP06-117", theirs }), "stage")).toBe(false);
    expect(canActivate(set({ lead: ENEL, tired: true, stage: "OP06-117", mine: ["e:OP15-060!"], theirs }), "stage")).toBe(false);
  });
  it("counts the cost as lowered in that turn", () => {
    const g = set({ lead: ENEL, stage: "OP06-117", theirs, hand: ["w:OP05-094"] });
    play(g, "w");
    choose(g, "c");
    finish(g);
    activate(g, "stage");
    accept(g);
    choose(g, ME);
    expect(board(g, "p2")).toEqual([]);
  });
});

describe("OP07-031 Bartolomeo", () => {
  const REST = "ST12-016"; // rests a card of cost 4 or less
  const t: Table = { mine: ["b:OP07-031"], theirs: [`x:${base}`, `y:${C2}`], hand: [`e:${REST}`, `f:${REST}`, "h:FIX-001"] };
  const rest = (g: Game, e: string, x: string) => {
    play(g, e);
    choose(g, x);
  };
  it("draws and trashes once when its player's effect rests a Character", () => {
    const g = set(t);
    rest(g, "e", "x");
    accept(g);
    expect(targets(g)).toEqual(["f", "h", top()].sort());
    take(g, "h");
    expect(hand(g, "p1").sort()).toEqual(["f", top()].sort());
    rest(g, "f", "y");
    expect(isRested(g, "p2", "y")).toBe(true);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("counts an own Character rested as a cost, not one rested by attacking", () => {
    const g = set({ mine: ["b:OP07-031", "k:OP11-014"], hand: ["h:FIX-001"] });
    attack(g, "b", FOE);
    settle(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    activate(g, "k");
    finishYes(g);
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(trash(g, "p1")).toHaveLength(1);
    expect(deck(g, "p1")).toHaveLength(19);
  });
  it("blocks, and stays silent in the opponent's turn", () => {
    const g = set({ turn: "p2", mine: ["b:OP07-031"], theirs: [`x:${base}`], hand: [`e:${REST}`, "h:FIX-001"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "b")).toBe(true);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, "x");
    expect(isRested(g, "p2", "x")).toBe(true);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
});

describe("OP08-019 Munch-Munch Mutation", () => {
  it("takes 3000 power from one and gives 3000 to one of its own, for the turn", () => {
    const g = set({ mine: [`m:${C2}`], theirs: [`a:${C5}`], hand: ["e:OP08-019"] });
    play(g, "e");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(targets(g)).toEqual(["m"]);
    take(g, "m");
    expect([pw(g, "a", "p2"), pw(g, "m")]).toEqual([4000, 7000]);
    untilTurn(g, 12);
    expect([pw(g, "a", "p2"), pw(g, "m")]).toEqual([7000, 4000]);
  });
  it("either half may be left out", () => {
    const g = set({ mine: [`m:${C2}`], theirs: [`a:${C5}`], hand: ["e:OP08-019"] });
    play(g, "e");
    decline(g);
    take(g, "m");
    expect([pw(g, "a", "p2"), pw(g, "m")]).toEqual([7000, 7000]);
    const h = set({ mine: [`m:${C2}`], hand: ["e:OP08-019"] });
    play(h, "e");
    expect(targets(h)).toEqual(["m"]);
    decline(h);
    expect(pw(h, "m")).toBe(4000);
  });
  it("works as a Counter, and lasts after the battle", () => {
    const g = set({ turn: "p2", mine: [`m:${C2}!`], theirs: [`a:${C5}`], hand: ["e:OP08-019"] });
    attack(g, "a", "m");
    toCounter(g);
    counterEvent(g, "e");
    take(g, "a");
    choose(g, "m");
    settle(g);
    expect(board(g, "p1")).toEqual(["m"]);
    expect([pw(g, "a", "p2"), pw(g, "m")]).toEqual([4000, 7000]);
  });
  it("[Trigger] K.O.s a Character of 5000 power or less", () => {
    const g = hit("OP08-019", { theirs: [`a:${C3}`, `b:${C4}`] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
});

describe("OP09-036 Monkey.D.Luffy", () => {
  const mine = [`x:${base}!`, `y:${base}!`];
  const theirs = [`a:${C6}`, `b:${C7}`, `c:${base}`];
  it("with two rested Characters rests a Character of cost 6 or less", () => {
    const g = set({ mine, theirs, hand: ["l:OP09-036"] });
    play(g, "l");
    expect(targets(g)).toEqual(expect.arrayContaining(["a", "c"]));
    expect(targets(g)).not.toContain("b");
    expect(targets(g)).not.toContain(FOE);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
    expect(rested(g, "p2")).toBe(0);
    expect(offers(g)).toEqual([]);
  });
  it("or one DON!!, or nothing", () => {
    const g = set({ mine, theirs, hand: ["l:OP09-036"] });
    play(g, "l");
    take(g, offers(g).find((o) => /don(?!e)/i.test(o))!);
    finish(g);
    expect(rested(g, "p2")).toBe(1);
    const h = set({ mine, theirs, hand: ["l:OP09-036"] });
    play(h, "l");
    decline(h);
    expect(rested(h, "p2")).toBe(0);
    expect(isRested(h, "p2", "a")).toBe(false);
  });
  it("does nothing with one rested Character, a rested Leader aside", () => {
    const g = set({ tired: true, mine: [`x:${base}!`, `y:${base}`], theirs, hand: ["l:OP09-036"] });
    play(g, "l");
    expect(offers(g)).toEqual([]);
  });
});

describe("OP09-101 Kuzan", () => {
  const theirs = [`a:${C3}`, `b:${C4}`];
  const foeHand = ["p:FIX-001", "q:FIX-001"];
  for (const place of ["top", "bottom"] as const)
    it(`puts a Character of cost 3 or less face-up at the ${place} of the opposing Life, then they trash a card of theirs`, () => {
      const g = set({ theirs, foeHand, hand: ["k:OP09-101"] });
      play(g, "k");
      accept(g);
      expect(targets(g).some((o) => o.includes("b") && !/[oa]/.test(o))).toBe(false);
      const by = (test: (o: string) => boolean) => {
        const o = offers(g).find(test);
        if (o) take(g, o);
      };
      by((o) => tail(o) === "a" || (o.includes("a") && o.includes(place) && o.length > 6));
      by((o) => o.includes(place));
      expect(board(g, "p2")).toEqual(["b"]);
      const l = g.state.players.p2.life;
      expect(l).toHaveLength(4);
      const placed = l[place === "top" ? 0 : 3]!;
      expect([placed.cardNumber, placed.faceUp]).toEqual([C3, true]);
      expect(g.player).toBe("p2");
      expect(targets(g)).toEqual(["p", "q"]);
      take(g, "q");
      expect(hand(g, "p2")).toEqual(["p"]);
      expect(life(g, "p1")).toHaveLength(3);
    });
  it("makes nobody trash anything when no Character is cheap enough", () => {
    const g = set({ theirs: [`b:${C4}`], foeHand, hand: ["k:OP09-101"], mine: [`m:${base}`] });
    play(g, "k");
    finish(g);
    expect(hand(g, "p2")).toEqual(["p", "q"]);
    expect(board(g, "p2")).toEqual(["b"]);
    expect(board(g, "p1")).toEqual(["m", "k"]);
  });
});

describe("OP10-024 Edward.Newgate", () => {
  const mine = [`x:${base}!`, `y:${base}!`];
  const theirs = [`a:${C5}`, `b:${C6}`, `c:${C3}`, `d:${C4}!`];
  it("rests a Character of cost 5 or less, then may K.O. a rested one of cost 3 or less", () => {
    const g = set({ mine, theirs, hand: ["n:OP10-024"] });
    play(g, "n");
    expect(targets(g)).toEqual(expect.arrayContaining(["a", "c"]));
    expect(targets(g)).not.toContain("b");
    take(g, "c");
    expect(targets(g)).toEqual(["c"]);
    take(g, "c");
    expect(trash(g, "p2")).toEqual(["c"]);
    expect(board(g, "p2")).toEqual(["a", "b", "d"]);
  });
  it("can skip the first half and still K.O.", () => {
    const g = set({ mine, theirs: [`a:${C5}`, `c:${C3}!`], hand: ["n:OP10-024"] });
    play(g, "n");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
    expect(targets(g)).toEqual(["c"]);
    take(g, "c");
    expect(board(g, "p2")).toEqual(["a"]);
  });
  it("can rest without K.O.'ing", () => {
    const g = set({ mine, theirs, hand: ["n:OP10-024"] });
    play(g, "n");
    take(g, "c");
    decline(g);
    expect(isRested(g, "p2", "c")).toBe(true);
  });
  it("does neither with one rested Character", () => {
    const g = set({ tired: true, mine: [`x:${base}!`], theirs: [`c:${C3}!`, `a:${C5}`], hand: ["n:OP10-024"] });
    play(g, "n");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["c", "a"]);
  });
});

describe("OP10-055 Marco", () => {
  const theirs = [`a:${C4}`, `b:${C5}`];
  it("K.O.'d while blocking, sends a Character of cost 4 or less to its owner's hand", () => {
    const g = set({ turn: "p2", mine: ["m:OP10-055", `o:${base}`], theirs });
    attack(g, "b", ME);
    block(g, "m");
    noDefense(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(board(g, "p2")).toEqual(["b"]);
    expect(g.state.players.p2.hand.map((c) => c.cardNumber)).toEqual([C4]);
    expect(trash(g, "p1")).toEqual(["m"]);
  });
  it("does it after an effect too, and may choose nobody", () => {
    const g = set({ turn: "p2", mine: ["m:OP10-055"], theirs, foeHand: [KO5] });
    hitBy(g, "m");
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("does nothing when it is returned to the hand", () => {
    const g = set({ turn: "p2", mine: ["m:OP10-055"], theirs, foeHand: [BOUNCE6] });
    hitBy(g, "m");
    expect(board(g, "p1")).toEqual([]);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP10-090 Franky", () => {
  const pile = ["a:OP10-054", "b:EB05-041", "c:OP10-089", `d:${C3}`, "e:OP05-094"];
  it("K.O.'d, brings back a rested Dressrosa Character of cost 3 or less", () => {
    const g = set({ turn: "p2", mine: ["f:OP10-090"], trash: pile, hand: ["h:OP10-054"], foeHand: [KO5] });
    hitBy(g, "f");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(cardsOnField(g)).toEqual(["OP10-054"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(true);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  it("does it after blocking, and may bring back nobody", () => {
    const g = set({ turn: "p2", mine: ["f:OP10-090"], trash: pile });
    attack(g, FOE, ME);
    block(g, "f");
    noDefense(g);
    expect(targets(g)).toEqual(["a", "b"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("cannot bring back itself", () => {
    const g = set({ turn: "p2", mine: ["f:OP10-090"], foeHand: [KO5] });
    hitBy(g, "f");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["f"]);
  });
});

describe("OP10-098 Liberation", () => {
  const theirs = [`a:${C6}`, `b:${C5}`, `c:${C4}`, `d:${C7}`];
  it("two Characters behind, K.O.s one of base cost 6 or less and one of 4 or less", () => {
    const g = set({ mine: [`m:${base}`, `n:${base}`], theirs, hand: ["e:OP10-098"] });
    play(g, "e");
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    expect(targets(g)).toEqual(["c"]);
    take(g, "c");
    expect(trash(g, "p2").sort()).toEqual(["a", "c"]);
    expect(board(g, "p1")).toEqual(["m", "n"]);
  });
  it("may use either half alone", () => {
    const g = set({ theirs, hand: ["e:OP10-098"] });
    play(g, "e");
    take(g, "b");
    decline(g);
    expect(trash(g, "p2")).toEqual(["b"]);
    const h = set({ theirs, hand: ["e:OP10-098"] });
    play(h, "e");
    decline(h);
    expect(targets(h)).toEqual(["c"]);
    take(h, "c");
    expect(trash(h, "p2")).toEqual(["c"]);
  });
  it("reads the base cost, not the lowered one", () => {
    const g = set({ theirs: [`b:${C5}`, `d:${C7}`, `f:${C6}`], hand: ["w:OP05-094", "v:OP05-094", "e:OP10-098"] });
    play(g, "w");
    choose(g, "d");
    finish(g);
    play(g, "v");
    choose(g, "b");
    finish(g);
    expect([cost(g.state, "p2", "d"), cost(g.state, "p2", "b")]).toEqual([4, 2]);
    play(g, "e");
    expect(targets(g)).toEqual(["b", "f"]);
    take(g, "f");
    expect(targets(g)).toEqual([]);
    expect(trash(g, "p2")).toEqual(["f"]);
  });
  it("does nothing when only one Character behind", () => {
    const g = set({ mine: [`m:${base}`], theirs: [`a:${C4}`, `b:${C4}`], hand: ["e:OP10-098"] });
    play(g, "e");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("[Trigger] silences the opposing Leader and one Character for the turn", () => {
    const g = set({ turn: "p2", life: ["t:OP10-098"], foe: "OP13-004", foeLife: 4, theirs: [`a:${C5}`, "k:OP10-045", "z:OP10-045"] });
    expect(pw(g, FOE, "p2")).toBe(4000);
    strike(g, "a", ME);
    trigger(g);
    choose(g, FOE);
    expect(targets(g)).toEqual(expect.arrayContaining(["k", "z"]));
    take(g, "k");
    finish(g);
    expect(pw(g, FOE, "p2")).toBe(5000);
    attack(g, "k", ME);
    settle(g);
    expect(hand(g, "p2")).toEqual([]);
    attack(g, "z", ME);
    expect(offers(g)).toHaveLength(2);
    take(g, offers(g)[0]!);
    settle(g);
    untilTurn(g, 13);
    expect(pw(g, FOE, "p2")).toBe(4000);
  });
  it("[Trigger] keeps a silenced Character from doing anything when K.O.'d; both picks are optional", () => {
    const t: Table = { turn: "p2", life: ["t:OP10-098"], theirs: ["a:EB01-032", "u:ST37-010"], hand: ["c:ST29-017", "h:FIX-001"] };
    const run = (silence: boolean) => {
      const g = set(t);
      strike(g, "a", ME);
      trigger(g);
      for (let i = 0; i < 4 && offers(g).length > 0; i += 1)
        if (silence && offers(g).includes("u")) take(g, "u");
        else decline(g);
      attack(g, FOE, ME);
      toCounter(g);
      counterEvent(g, "c");
      choose(g, ME);
      choose(g, "u");
      if (g.player === "p1" && targets(g).includes("h")) take(g, "h");
      expect(trash(g, "p2")).toEqual(["u"]);
      return hand(g, "p1");
    };
    expect(run(true)).toEqual(["h"]);
    expect(run(false)).toEqual([]);
  });
});

describe("OP10-106 Killer", () => {
  const t: Table = { turn: "p2", lead: "OP10-099", mine: ["k:OP10-106"], top: ["a:OP14-008", "b:OP10-115", `c:${base}`], foeHand: [KO5] };
  it("K.O.'d, finds a card of its two types among three and puts the rest under the deck in the order chosen", () => {
    const g = set(t);
    hitBy(g, "k");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1").slice(-2)).toEqual(["c", "a"]);
    expect(deck(g, "p1")[0]).toBe(top());
  });
  it("does it in battle, and may take nothing", () => {
    const g = set({ ...t, mine: ["k:OP10-106!"] });
    strike(g, FOE, "k");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-3).sort()).toEqual(["a", "b", "c"]);
  });
  it("does nothing under a Leader of another type", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    hitBy(g, "k");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1").slice(0, 3)).toEqual(["a", "b", "c"]);
    expect(trash(g, "p1")).toEqual(["k"]);
  });
});

describe("OP10-118 Monkey.D.Luffy", () => {
  const LOWER = "OP05-094"; // -3 cost
  const KO4 = "OP15-115"; // K.O., cost 4 or less
  const ko = (g: Game, id: string) => {
    play(g, id);
    choose(g, "l");
    if (mayReplace(g)) replaceIt(g);
    finishYes(g);
  };
  it("survives the first opposing K.O. effect of a turn, not the second, and starts over next turn", () => {
    const foeHand = [`w:${LOWER}`, `x:${KO4}`, `y:${KO4}`, `v:${LOWER}`, `z:${KO4}`];
    const g = set({ turn: "p2", mine: ["l:OP10-118"], foeHand, foeLife: 5 });
    ko(g, "w");
    ko(g, "x");
    expect(board(g, "p1")).toEqual(["l"]);
    untilTurn(g, 14);
    ko(g, "v");
    ko(g, "y");
    expect(board(g, "p1")).toEqual(["l"]);
    ko(g, "z");
    expect(trash(g, "p1")).toEqual(["l"]);
  });
  it("still falls in battle or goes back to the hand", () => {
    const g = set({ turn: "p2", mine: ["l:OP10-118!"], theirs: [`a:${C6}`] });
    beat(g, "a", "l");
    expect(trash(g, "p1")).toEqual(["l"]);
    const h = set({ turn: "p2", mine: ["l:OP10-118"], foeHand: [BOUNCE6] });
    hitBy(h, "l");
    expect(board(h, "p1")).toEqual([]);
  });
  const pile = ["a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001"];
  const cards5 = same(5, "q");
  const pay3 = (g: Game) => {
    attack(g, "l", FOE);
    accept(g);
    choose(g, "a", "c", "d");
    if (g.player === "p1" && offers(g)[0]?.startsWith("order:")) finish(g);
  };
  it("attacking, returns three cards to the deck to make a hand of five lose one", () => {
    const g = set({ mine: ["l:OP10-118"], trash: pile, foeHand: cards5 });
    pay3(g);
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1").slice(-3).sort()).toEqual(["a", "c", "d"]);
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(sorted(cards5.map((s) => s.split(":")[0]!)));
    take(g, "q3");
    expect(hand(g, "p2")).toEqual(["q0", "q1", "q2", "q4"]);
  });
  it("pays for nothing against a hand of four", () => {
    const g = set({ mine: ["l:OP10-118"], trash: pile, foeHand: same(4, "q") });
    pay3(g);
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(hand(g, "p2")).toHaveLength(4);
  });
  it("may be refused, and is not possible with two cards in the trash", () => {
    const g = set({ mine: ["l:OP10-118"], trash: pile, foeHand: cards5 });
    attack(g, "l", FOE);
    decline(g);
    expect(trash(g, "p1")).toHaveLength(4);
    const h = set({ mine: ["l:OP10-118"], trash: pile.slice(0, 2), foeHand: cards5 });
    attack(h, "l", FOE);
    expect(offers(h)).toEqual([]);
    expect(hand(h, "p2")).toHaveLength(5);
  });
});

describe("OP11-014 Borsalino", () => {
  const t: Table = { mine: ["k:OP11-014", `n:${C7}`, `x:${C5}`], theirs: [`a:${base}`] };
  it("rests to let one Navy Character attack active ones, for the turn", () => {
    const g = set(t);
    expect(canAttack(g, "n", "a")).toBe(false);
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["k", "n"]);
    take(g, "n");
    expect(isRested(g, "p1", "k")).toBe(true);
    expect([canAttack(g, "n", "a"), canAttack(g, "n", FOE), canAttack(g, "x", "a"), canAttack(g, ME, "a")]).toEqual([true, true, false, false]);
    beat(g, "n", "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("ends with the turn", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    take(g, "n");
    untilTurn(g, 13);
    expect(canAttack(g, "n", FOE)).toBe(true);
    expect(canAttack(g, "n", "a")).toBe(false);
  });
  it("can choose a Navy Leader, but a Character played this turn still cannot attack", () => {
    const g = set({ ...t, lead: "OP12-040", mine: ["k:OP11-014", `n:${C7}*`] });
    activate(g, "k");
    accept(g);
    expect(targets(g)).toContain(ME);
    take(g, ME);
    expect(canAttack(g, ME, "a")).toBe(true);
    const h = set({ ...t, mine: ["k:OP11-014", `n:${C7}*`] });
    activate(h, "k");
    accept(h);
    choose(h, "n");
    expect(canAttack(h, "n")).toBe(false);
  });
  it("cannot when rested; blocks in the opponent's turn", () => {
    expect(canActivate(set({ mine: ["k:OP11-014!", `n:${C7}`] }), "k")).toBe(false);
    const g = set({ turn: "p2", mine: ["k:OP11-014"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP11-016 Roronoa Zoro", () => {
  const given = (g: Game, id: string, p: PlayerId = "p1") => g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon!.length;
  it("gives one rested DON!! to a Character, once a turn", () => {
    const g = set({ mine: ["z:OP11-016", `m:${base}`], theirs: [`a:${base}`], don: { active: 1, rested: 2 } });
    activate(g, "z");
    expect(targets(g)).toEqual(["m", ME, "z"].sort());
    take(g, "m");
    finish(g);
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 1]);
    expect(pw(g, "m")).toBe(3000);
    expect(canActivate(g, "z")).toBe(false);
  });
  it("can give it to the Leader, or give none", () => {
    const g = set({ mine: ["z:OP11-016"], don: { rested: 1 } });
    activate(g, "z");
    take(g, ME);
    expect(pw(g, ME)).toBe(6000);
    const h = set({ mine: ["z:OP11-016"], don: { rested: 1 } });
    activate(h, "z");
    decline(h);
    expect(rested(h, "p1")).toBe(1);
  });
  it("does not use active DON!!", () => {
    const g = set({ mine: ["z:OP11-016"], don: { active: 3 } });
    if (canActivate(g, "z")) {
      activate(g, "z");
      finishYes(g);
    }
    expect(active(g, "p1")).toBe(3);
  });
  it("works while it is rested, and on itself", () => {
    const g = set({ mine: ["z:OP11-016"], don: { rested: 2 } });
    attack(g, "z", FOE);
    settle(g);
    activate(g, "z");
    take(g, "z");
    expect(given(g, "z")).toBe(1);
  });
});

describe("OP11-084 Kuzan", () => {
  it("played, trashes the top three cards of its deck", () => {
    const g = set({ hand: ["k:OP11-084"] });
    play(g, "k");
    expect(trash(g, "p1").sort()).toEqual([top(1), top(2), top(3)]);
    expect(deck(g, "p1")).toHaveLength(17);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("attacking, lets a Navy card attack active Characters this turn", () => {
    const g = set({ mine: ["k:OP11-084", `n:${C7}`, `x:${C5}`], theirs: [`a:${base}`] });
    expect(canAttack(g, "k", "a")).toBe(false);
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(expect.arrayContaining(["n"]));
    expect(targets(g)).not.toContain("x");
    expect(targets(g)).not.toContain(ME);
    take(g, "n");
    settle(g);
    expect([canAttack(g, "n", "a"), canAttack(g, "x", "a")]).toEqual([true, false]);
    untilTurn(g, 13);
    expect(canAttack(g, "n", "a")).toBe(false);
  });
  it("can choose a Navy Leader, or nobody", () => {
    const t: Table = { lead: "OP12-040", mine: ["k:OP11-084"], theirs: [`a:${base}`] };
    const g = set(t);
    attack(g, "k", FOE);
    take(g, ME);
    settle(g);
    expect(canAttack(g, ME, "a")).toBe(true);
    const h = set(t);
    attack(h, "k", FOE);
    decline(h);
    settle(h);
    expect(canAttack(h, ME, "a")).toBe(false);
  });
});

describe("OP13-030 Tony Tony.Chopper", () => {
  const go = (don: Dons, answer?: string) => {
    const g = set({ hand: ["c:OP13-030"], don });
    play(g, "c");
    if (answer) take(g, answer);
    return [active(g, "p1"), rested(g, "p1")];
  };
  it("stands up two rested DON!!, one or none", () => {
    expect(go({ active: 5, rested: 3 }, "don-2")).toEqual([2, 6]);
    expect(go({ active: 5, rested: 3 }, "don-1")).toEqual([1, 7]);
    expect(go({ active: 5, rested: 3 }, "skip")).toEqual([0, 8]);
  });
  it("counts the DON!! just spent to play it, and leaves given ones alone", () => {
    expect(go({ active: 5 }, "don-2")).toEqual([2, 3]);
    expect(go({ active: 6, leader: 2 }, "don-2")).toEqual([3, 3]);
  });
});

describe("OP13-087 Saint Charlos", () => {
  it("played, trashes the top card of its deck", () => {
    const g = set({ hand: ["k:OP13-087"] });
    play(g, "k");
    expect(trash(g, "p1")).toEqual([top()]);
    expect(deck(g, "p1")).toHaveLength(19);
  });
  it("blocks when active only", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-087", "j:OP13-087!"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "j")]).toEqual([true, false]);
    block(g, "k");
    settle(g);
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("OP13-093 Morgans", () => {
  it("draws two and must trash two, drawn cards included", () => {
    const g = set({ hand: ["k:OP13-093", "x:FIX-001"] });
    play(g, "k");
    expect(targets(g)).toEqual([top(1), top(2), "x"].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    take(g, top(2));
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(trash(g, "p1").sort()).toEqual([top(2), "x"].sort());
  });
  it("with an empty hand loses both cards drawn", () => {
    const g = set({ hand: ["k:OP13-093"] });
    play(g, "k");
    choose(g, top(1), top(2));
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(2);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-093"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP13-109 Jewelry Bonney", () => {
  const UNDER = "ko:OP10-060"; // under the deck, 6000 power or less
  for (const [how, card] of [["K.O.", KO5], ["return to the hand", BOUNCE6], ["trip under the deck", UNDER]] as const)
    it(`turns the top Life card face-up instead of an opposing ${how}`, () => {
      const g = set({ turn: "p2", mine: ["j:OP13-109"], foeHand: [card] });
      hitBy(g, "j");
      expect(g.player).toBe("p1");
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      finishYes(g);
      expect(board(g, "p1")).toEqual(["j"]);
      expect(g.state.players.p1.life.map((c) => !!c.faceUp)).toEqual([true, false, false]);
    });
  it("may be refused", () => {
    const g = set({ turn: "p2", mine: ["j:OP13-109"], foeHand: [KO5] });
    hitBy(g, "j");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["j"]);
    expect(g.state.players.p1.life.some((c) => c.faceUp)).toBe(false);
  });
  it("is not possible with the top card face-up already, or without Life", () => {
    for (const l of [["l:FIX-001^"], 0]) {
      const g = set({ turn: "p2", mine: ["j:OP13-109"], life: l, foeHand: [KO5] });
      hitBy(g, "j");
      expect(mayReplace(g)).toBe(false);
      expect(trash(g, "p1")).toEqual(["j"]);
    }
  });
  it("does not help in battle or against its own player's cards", () => {
    const g = set({ turn: "p2", mine: ["j:OP13-109!"], theirs: [`a:${C5}`] });
    strike(g, "a", "j");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["j"]);
    const h = set({ mine: ["j:OP13-109"], theirs: [`a:${C4}`], hand: ["e:OP18-058"] });
    play(h, "e");
    accept(h);
    choose(h, "j");
    expect(mayReplace(h)).toBe(false);
    expect(board(h, "p1")).toEqual([]);
  });
  it("[Trigger] draws two and trashes one; it is not played", () => {
    const g = hit("OP13-109", { hand: ["x:FIX-001"] });
    trigger(g);
    expect(targets(g)).toEqual([top(1), top(2), "x"].sort());
    take(g, "x");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(trash(g, "p1").sort()).toEqual(["t", "x"]);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP13-114 S-Snake", () => {
  const theirs = [`a:${C4}`, `b:${C2}`];
  const faces = (g: Game) => g.state.players.p1.life.map((c) => !!c.faceUp);
  it("played, turns the top Life card to take 2000 power off a Character this turn", () => {
    const g = set({ theirs, hand: ["s:OP13-114"] });
    play(g, "s");
    accept(g);
    if (!targets(g).includes("a")) take(g, targets(g)[0]!);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(faces(g)).toEqual([true, false, false]);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([4000, 4000]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(6000);
  });
  it("does it when attacking too, and may be refused", () => {
    const g = set({ theirs, mine: ["s:OP13-114"] });
    attack(g, "s", FOE);
    accept(g);
    if (!targets(g).includes("a")) take(g, targets(g)[0]!);
    take(g, "b");
    expect(pw(g, "b", "p2")).toBe(2000);
    const h = set({ theirs, mine: ["s:OP13-114"] });
    attack(h, "s", FOE);
    decline(h);
    expect(faces(h)).toEqual([false, false, false]);
    expect(pw(h, "a", "p2")).toBe(6000);
  });
  it("cannot pay with a card already face-up, or without Life", () => {
    for (const l of [["l:FIX-001^"], 0]) {
      const g = set({ theirs, life: l, hand: ["s:OP13-114"] });
      play(g, "s");
      finishYes(g);
      expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([6000, 4000]);
    }
  });
  it("[Trigger] is played for a card of the hand, then does its thing", () => {
    const g = hit("OP13-114", { theirs, hand: ["x:FIX-001"] });
    trigger(g);
    accept(g);
    choose(g, "x");
    expect(board(g, "p1")).toEqual(["t"]);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(g.player).toBe("p1");
    expect(offers(g).length).toBeGreaterThan(0);
  });
  it("[Trigger] is not played with an empty hand", () => {
    const g = hit("OP13-114", { theirs });
    if (canTrigger(g)) {
      trigger(g);
      finishYes(g);
    }
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP14-039 Coffin Boat", () => {
  const HAWK = "OP14-020";
  it("played under Mihawk, draws a card", () => {
    const g = set({ lead: HAWK, hand: ["c:OP14-039"] });
    play(g, "c");
    expect(hand(g, "p1")).toEqual([top()]);
    expect(g.state.players.p1.stage!.instanceId).toBe("c");
  });
  it("at the end of its turn stands up one DON!!, or none", () => {
    const g = set({ lead: HAWK, stage: "OP14-039", don: { rested: 3 } });
    g.pass();
    expect(canDecline(g)).toBe(true);
    mostDon(g);
    if (offers(g).includes("apply")) accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
    const h = set({ lead: HAWK, stage: "OP14-039", don: { rested: 3 } });
    h.pass();
    decline(h);
    expect(active(h, "p1")).toBe(0);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", lead: HAWK, stage: "OP14-039", don: { rested: 3 } });
    g.pass();
    expect(offers(g)).toEqual([]);
  });
  it("does neither under another Leader", () => {
    const g = set({ hand: ["c:OP14-039"], don: { active: 1, rested: 2 } });
    play(g, "c");
    expect(hand(g, "p1")).toEqual([]);
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1")).toBe(0);
  });
});

describe("OP15-010 Nezumi", () => {
  const t: Table = { mine: ["n:OP15-010", `m:${base}`], theirs: [`a:${base}`], don: { active: 1, rested: 2 }, foeDon: { active: 1, rested: 2 } };
  const given = (g: Game, p: PlayerId, id: string) => g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon!.length;
  it("gives a rested DON!! of its player to one of their cards, once a turn", () => {
    const g = set(t);
    activate(g, "n");
    expect(targets(g)).toEqual(["a", "m", "n", ME, FOE].sort());
    take(g, "m");
    finish(g);
    expect([given(g, "p1", "m"), rested(g, "p1"), rested(g, "p2"), active(g, "p1")]).toEqual([1, 1, 2, 1]);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("gives the opponent's own DON!! to the opponent's card", () => {
    const g = set(t);
    activate(g, "n");
    take(g, "a");
    finish(g);
    expect([given(g, "p2", "a"), rested(g, "p1"), rested(g, "p2"), active(g, "p2")]).toEqual([1, 2, 1, 1]);
    const h = set(t);
    activate(h, "n");
    take(h, FOE);
    expect(h.state.players.p2.leaderAttachedDon).toHaveLength(1);
  });
  it("never crosses sides, and may give none", () => {
    const g = set({ ...t, don: { active: 3 } });
    activate(g, "n");
    expect(targets(g)).toEqual(["a", FOE]);
    decline(g);
    expect([rested(g, "p1"), rested(g, "p2")]).toEqual([0, 2]);
    const h = set({ ...t, foeDon: { active: 3 } });
    activate(h, "n");
    expect(targets(h)).toEqual(["m", "n", ME].sort());
  });
});

describe("OP15-104 Conis", () => {
  const go = (mine: number, theirs: number) => {
    const g = set({ life: mine, foeLife: theirs, hand: ["k:OP15-104", "x:FIX-001"] });
    play(g, "k");
    return g;
  };
  it("behind on Life, draws two and trashes two", () => {
    const g = go(2, 3);
    expect(targets(g)).toEqual([top(1), top(2), "x"].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    take(g, top(1));
    expect(hand(g, "p1")).toEqual([top(2)]);
    expect(trash(g, "p1").sort()).toEqual([top(1), "x"].sort());
  });
  it("does nothing when level or ahead", () => {
    for (const [a, b] of [[3, 3], [4, 3]] as const) {
      const g = go(a, b);
      expect(offers(g)).toEqual([]);
      expect(hand(g, "p1")).toEqual(["x"]);
    }
  });
  it("[Trigger] draws two and trashes one", () => {
    const g = hit("OP15-104", { hand: ["x:FIX-001"], life: ["t:OP15-104", "u:FIX-001", "v:FIX-001", "w:FIX-001"] });
    trigger(g);
    take(g, top(1));
    expect(hand(g, "p1").sort()).toEqual([top(2), "x"].sort());
    expect(trash(g, "p1").sort()).toEqual([top(1), "t"].sort());
  });
});

describe("OP16-074 Magellan", () => {
  const JAIL = "ST30-001";
  const back = (g: Game, where: string) => take(g, `return-don:${where}`);
  it("played under an Impel Down Leader, the opponent chooses a DON!! to give back", () => {
    const g = set({ lead: JAIL, hand: ["m:OP16-074"], theirs: [`a:${base}`], foeDon: { active: 2, rested: 1, on: { a: 1 } } });
    play(g, "m");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["return-don:a", "return-don:active", "return-don:rested"]);
    expect(canDecline(g)).toBe(false);
    back(g, "a");
    expect(don(g, "p2")).toBe(3);
    expect(active(g, "p2")).toBe(2);
    expect(offers(g)).toEqual([]);
    expect(don(g)).toBe(10);
  });
  it("does nothing under another Leader when played", () => {
    const g = set({ hand: ["m:OP16-074"] });
    play(g, "m");
    expect(don(g, "p2")).toBe(10);
  });
  it("K.O.'d, costs the opponent four DON!!, whatever the Leader", () => {
    const g = set({ turn: "p2", mine: ["m:OP16-074!"], theirs: ["a:P-041"], foeDon: { active: 3, rested: 3 } });
    beat(g, "a", "m");
    expect(g.player).toBe("p2");
    for (const w of ["active", "active", "rested", "rested"]) back(g, w);
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([1, 1]);
    expect(g.state.players.p2.donDeck).toHaveLength(8);
  });
  it("does it when an effect K.O.s it, taking all when there are fewer", () => {
    const g = set({ turn: "p2", mine: ["m:OP16-074"], foeHand: ["ko:EB01-059"], foeDon: { active: 7 } });
    hitBy(g, "m");
    while (offers(g).length > 0) take(g, offers(g)[0]!);
    expect(don(g, "p2")).toBe(3);
    const h = set({ turn: "p2", mine: ["m:OP16-074!"], theirs: ["a:P-041"], foeDon: { active: 2, rested: 1 } });
    beat(h, "a", "m");
    while (offers(h).length > 0) take(h, offers(h)[0]!);
    expect(don(h, "p2")).toBe(0);
  });
});

describe("OP16-100 Hallowed Glacier Slash", () => {
  const YAMATO = "OP16-079";
  const t: Table = { lead: YAMATO, mine: [`m:${C5}`], theirs: [`a:${base}!`], hand: ["e:OP16-100"], don: { active: 3 } };
  const go = (g: Game) => {
    play(g, "e");
    accept(g);
    finishYes(g);
    return g.state.players.p1.leaderRested;
  };
  it("stands the Leader up for two DON!! after a battle K.O. in that turn", () => {
    const g = set(t);
    beat(g, ME, "a");
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(go(g)).toBe(false);
    expect(rested(g, "p1")).toBe(3);
    expect(canAttack(g, ME, FOE)).toBe(true);
  });
  it("counts a K.O. by an effect too", () => {
    const g = set({ ...t, tired: true, hand: ["e:OP16-100", "ko:OP05-116"], don: { active: 5 } });
    play(g, "ko");
    choose(g, "a");
    expect(board(g, "p2")).toEqual([]);
    expect(go(g)).toBe(false);
  });
  it("does nothing without a K.O. in that turn, or with an own Character K.O.'d", () => {
    expect(go(set({ ...t, tired: true }))).toBe(true);
    const g = set({ ...t, tired: true, mine: ["b:ST38-014"], theirs: [], hand: ["e:OP16-100", "ko:ST38-017"], don: { active: 8 } });
    play(g, "ko");
    choose(g, "b");
    expect(trash(g, "p1")).toContain("b");
    expect(go(g)).toBe(true);
  });
  it("forgets a K.O. of the turn before", () => {
    const g = set({ ...t, turn: "p2", mine: [], theirs: [`a:${base}`], life: 2, hand: ["c:ST29-017", "e:OP16-100"], don: { active: 10 } });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "c");
    choose(g, ME);
    choose(g, "a");
    settle(g);
    expect(trash(g, "p2")).toEqual(["a"]);
    untilTurn(g, 13);
    attack(g, ME, FOE);
    settle(g);
    expect(go(g)).toBe(true);
  });
  it("needs Yamato as Leader, and the DON!! can be refused", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    beat(g, ME, "a");
    expect(go(g)).toBe(true);
    const h = set(t);
    beat(h, ME, "a");
    play(h, "e");
    decline(h);
    expect(h.state.players.p1.leaderRested).toBe(true);
    expect(active(h, "p1")).toBe(2);
  });
  it("as a Counter gives any Leader 3000 for that battle", () => {
    const g = set({ turn: "p2", hand: ["e:OP16-100"], don: { active: 1 } });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP17-013 Portgas.D.Ace", () => {
  const NEWGATE = "OP17-001";
  const at = (n: number, theirs: string[], mine: string[] = []) => canPlay(set({ hand: ["k:OP17-013"], mine, theirs, don: { active: n } }), "k");
  it("costs 4 in the hand while an opposing Character has 10000 power, 6 otherwise", () => {
    expect([at(4, [`a:${P10}`]), at(3, [`a:${P10}`])]).toEqual([true, false]);
    expect([at(5, [`a:${C7}`]), at(6, [`a:${C7}`])]).toEqual([false, true]);
    expect(at(5, [], [`m:${P10}`])).toBe(false);
  });
  it("costs 6 again on the field", () => {
    const g = set({ hand: ["k:OP17-013"], theirs: [`a:${P10}`], don: { active: 10 } });
    play(g, "k");
    expect(active(g, "p1")).toBe(6);
    expect(cost(g.state, "p1", "k")).toBe(6);
  });
  it("under Newgate, takes 6000 from a rested Character for the turn", () => {
    const g = set({ lead: NEWGATE, hand: ["k:OP17-013"], theirs: [`a:${P10}!`, `b:${C5}`] });
    play(g, "k");
    expect(targets(g)).toEqual(["a"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([4000, 7000]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
  it("does not under another Leader", () => {
    const g = set({ hand: ["k:OP17-013"], theirs: [`a:${P10}!`] });
    play(g, "k");
    expect(offers(g)).toEqual([]);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
});

describe("OP17-034 Rockstar", () => {
  const SIX = "ST10-002";
  const t: Table = { lead: "OP09-001", foe: SIX, mine: ["r:OP17-034"], don: { active: 1, rested: 2 } };
  it("stands up a DON!! and makes its Red-Haired Leader 6000 through the opponent's turn", () => {
    const g = set(t);
    activate(g, "r");
    mostDon(g);
    accept(g);
    finish(g);
    expect([active(g, "p1"), rested(g, "p1"), pw(g, ME)]).toEqual([2, 1, 6000]);
    expect(canActivate(g, "r")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("sets the base: a given DON!! still adds; and the DON!! to stand up may be none", () => {
    const g = set({ ...t, don: { active: 1, rested: 2, leader: 1 } });
    activate(g, "r");
    decline(g);
    expect([active(g, "p1"), pw(g, ME)]).toEqual([1, 7000]);
  });
  it("does neither against a Leader of 5000", () => {
    const g = set({ ...t, foe: "FIX-LEADER-B" });
    if (canActivate(g, "r")) {
      activate(g, "r");
      finishYes(g);
    }
    expect([active(g, "p1"), pw(g, ME)]).toEqual([1, 5000]);
  });
  it("leaves a Leader of another type alone, standing up the DON!! all the same", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    activate(g, "r");
    finishYes(g);
    expect([active(g, "p1"), pw(g, ME)]).toEqual([2, 5000]);
  });
});

describe("OP18-019 Quack!!!", () => {
  const theirs = [`a:${C5}`, `b:${C2}`];
  it("takes 3000 power off a Character for the turn, with no Characters or only small ones", () => {
    for (const mine of [[], [`m:${C4}`]]) {
      const g = set({ mine, theirs, hand: ["e:OP18-019"] });
      play(g, "e");
      expect(targets(g)).toEqual(["a", "b"]);
      take(g, "a");
      expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([4000, 4000]);
      untilTurn(g, 12);
      expect(pw(g, "a", "p2")).toBe(7000);
    }
  });
  it("reads base power: 7000 stops it, a boosted 6000 does not", () => {
    const g = set({ mine: [`m:${C5}`], theirs, hand: ["e:OP18-019"] });
    play(g, "e");
    expect(offers(g)).toEqual([]);
    const h = set({ mine: [`m:${C4}`], theirs, hand: ["e:OP18-019"], don: { active: 1, on: { m: 2 } } });
    expect(pw(h, "m")).toBe(8000);
    play(h, "e");
    decline(h);
    expect(pw(h, "a", "p2")).toBe(7000);
  });
  it("as a Counter gives its Leader 3000, whoever is on the field", () => {
    const g = set({ turn: "p2", mine: [`m:${C5}`], hand: ["e:OP18-019"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect(targets(g)).not.toContain("m");
    choose(g, ME);
    expect(defense(g)).toBe(8000);
  });
});

describe("OP18-023 Gaimon", () => {
  const EAST = "P-117";
  const foeLife = ["l:OP15-115", "k:OP15-115"];
  it("lets an East Blue Leader trash the Life card it hits, without its [Trigger]", () => {
    const g = set({ lead: EAST, mine: [`e:${C3}`, `x:${C5}`], hand: ["g:OP18-023"], foeLife });
    play(g, "g");
    expect(targets(g)).toEqual(["e", "g", ME].sort());
    expect(canDecline(g)).toBe(true);
    take(g, ME);
    strike(g, ME, FOE);
    expect(canTrigger(g)).toBe(false);
    expect(trash(g, "p2")).toEqual(["l"]);
    expect(hand(g, "p2")).toEqual([]);
    strike(g, "x", FOE);
    expect(canTrigger(g)).toBe(true);
  });
  it("can help a Character under any Leader, for the turn only", () => {
    const g = set({ mine: [`e:${C3}`], hand: ["g:OP18-023"], foeLife });
    play(g, "g");
    expect(targets(g)).toEqual(["e", "g"]);
    take(g, "e");
    strike(g, "e", FOE);
    expect(trash(g, "p2")).toEqual(["l"]);
    untilTurn(g, 13);
    strike(g, "e", FOE);
    expect(canTrigger(g)).toBe(true);
  });
});

describe("OP18-045 Mr.Prince", () => {
  const ev = (n: number) => same(n, "e", "OP18-019");
  const at = (trash: string[], more: Table = {}) => pw(set({ mine: ["s:OP18-045"], trash, ...more }), "s");
  it("gains 1000 power for every five Events in its player's trash, in both turns", () => {
    expect([0, 4, 5, 9, 10].map((n) => at(ev(n)))).toEqual([4000, 4000, 5000, 5000, 6000]);
    expect(at(ev(5), { turn: "p2" })).toBe(5000);
  });
  it("counts neither other cards nor the opponent's trash", () => {
    expect(at([...ev(4), ...same(6)], { foeTrash: same(5, "o", "OP18-019") })).toBe(4000);
  });
  it("is a Sanji on the field", () => {
    const g = set({ turn: "p2", mine: ["s:OP18-045!", `x:${C4}!`], theirs: [`a:${C5}`], hand: ["c:EB04-029", "h:FIX-001"] });
    attack(g, "a", "s");
    toCounter(g);
    counterEvent(g, "c");
    accept(g);
    choose(g, "h");
    choose(g, "s");
    expect(defense(g)).toBe(8000);
  });
  it("is a Sanji in the deck", () => {
    const g = set({ hand: ["p:OP12-071"], top: ["s:OP18-045", `x:${C4}`, `y:${C4}`, `z:${C4}`] });
    play(g, "p");
    expect(tails(g)).toContain("s");
    expect(tails(g)).not.toContain("x");
  });
  it("is a Sanji in the hand: a card that plays anyone but Sanji cannot play it", () => {
    const g = set({ hand: ["p:ST31-001", "s:OP18-045", "x:ST21-008"] });
    play(g, "p");
    expect(targets(g)).toContain("x");
    expect(targets(g)).not.toContain("s");
  });
});

/** The same [Trigger] on two cards: one Character of cost 5 or less, of either side, under its owner's deck. */
const underTrigger = (number: string) => {
  const t: Table = { mine: [`m:${C2}`, `n:${C6}`], theirs: [`a:${C5}`, `b:${C6}`] };
  it("[Trigger] under a CP Leader puts a Character of cost 5 or less of either side under its owner's deck", () => {
    for (const [id, p, card] of [["a", "p2", C5], ["m", "p1", C2]] as const) {
      const g = hit(number, { ...t, lead: "OP07-079" });
      expect(triggerTargets(g)).toEqual(["a", "m"]);
      triggerOn(g, id);
      expect(board(g, p)).toEqual([p === "p2" ? "b" : "n"]);
      expect(g.state.players[p].deck.at(-1)!.cardNumber).toBe(card);
      expect(trash(g, "p1")).toEqual(["t"]);
    }
  });
  it("[Trigger] may choose nobody, and does nothing under another Leader", () => {
    const g = hit(number, { ...t, lead: "OP07-079" });
    trigger(g);
    decline(g);
    expect([...board(g, "p1"), ...board(g, "p2")]).toEqual(["m", "n", "a", "b"]);
    const h = hit(number, t);
    if (canTrigger(h)) trigger(h);
    expect(offers(h)).toEqual([]);
    expect([...board(h, "p1"), ...board(h, "p2")]).toEqual(["m", "n", "a", "b"]);
  });
};

describe("OP18-107 Nero", () => {
  underTrigger("OP18-107");
  it("blocks when active", () => {
    const g = set({ turn: "p2", mine: ["k:OP18-107", "j:OP18-107!"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "j")]).toEqual([true, false]);
  });
});

describe("OP18-114 Wanze", () => {
  underTrigger("OP18-114");
  it("played, puts all its Life cards back in any order", () => {
    const seen = new Set<string>();
    for (const p of [[0, 1, 2], [2, 0, 1], [2, 1, 0]]) {
      const g = set({ hand: ["w:OP18-114"], life: ["a:FIX-001", `b:${C2}`, `c:${C3}`] });
      play(g, "w");
      order(g, ...p);
      expect(life(g, "p1").sort()).toEqual(["a", "b", "c"]);
      expect(life(g, "p2")).toEqual(["p2-life-1", "p2-life-2", "p2-life-3"]);
      expect(g.state.players.p1.life.some((c) => c.faceUp)).toBe(false);
      seen.add(g.state.players.p1.life.map((c) => c.instanceId).join(""));
    }
    expect(seen.size).toBe(3);
  });
  it("is harmless with one Life card or none", () => {
    for (const n of [0, 1]) {
      const g = set({ hand: ["w:OP18-114"], life: n });
      play(g, "w");
      finish(g);
      expect(life(g, "p1")).toHaveLength(n);
      expect(board(g, "p1")).toEqual(["w"]);
    }
  });
});
