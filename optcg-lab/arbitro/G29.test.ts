// Referee tests, group G29: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, defense, deck, decline, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets } from "./C-help.js";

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
const faceUp = (g: Game, p: PlayerId = "p1") => g.state.players[p].life.map((c) => c.faceUp === true);
/** Plays a card and pays its optional cost with these cards. */
const pay = (g: Game, id: string, ...cost: string[]) => {
  play(g, id);
  accept(g);
  choose(g, ...cost);
};

const field = (g: Game, p: PlayerId = "p2") => sorted(board(g, p));
const bottom = (g: Game, p: PlayerId, n: number) => deck(g, p).slice(-n);
const price = (g: Game, id: string, p: PlayerId = "p1") => cost(g.state, p, id);
/** p2 attacks p1's Leader and p1 answers with the Counter Event "e" of its hand. */
const counter = (g: Game, attacker = FOE, target = ME) => {
  attack(g, attacker, target);
  toCounter(g);
  counterEvent(g, "e");
};
/** Pays with the top Life card, however it is asked. */
const topLife = (g: Game) => {
  accept(g);
  const first = life(g, "p1")[0];
  if (offers(g).some((o) => tail(o) === first)) pick(g, first!);
};
const payLife = (g: Game, id: string) => {
  play(g, id);
  topLife(g);
};
/** The cards on offer, in a fixed order. */
const answers = (g: Game) => sorted(targets(g));
const ALABASTA = "EB03-001";
const FISH = "OP14-040";
const MERFOLK = "OP11-022";
const REDHAIR = "OP09-001";

describe("ST37-016 You Still Don't Get It!!", () => {
  const t: Table = { hand: ["e:ST37-016"], theirs: [`a:${P3}`, `b:${C2}`, `c:${base}`] };
  it("[Main] with the right Leader, K.O.s one of base power 3000 or less", () => {
    const g = set({ ...t, lead: ALABASTA });
    play(g, "e");
    expect(answers(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([trash(g, "p2"), offers(g)]).toEqual([["a"], []]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("[Main] may K.O. nobody", () => {
    const g = set({ ...t, lead: ALABASTA });
    play(g, "e");
    decline(g);
    expect(board(g, "p2").length).toBe(3);
  });
  it("[Main] looks at the base power, not at the reduced one", () => {
    const g = set({ ...t, hand: ["e:ST37-016", "m:OP13-020"], lead: ALABASTA });
    play(g, "m");
    take(g, "b");
    expect(pw(g, "b", "p2")).toBe(-1000);
    play(g, "e");
    expect(answers(g)).toEqual(["a", "c"]);
  });
  it("[Main] K.O.s nobody with another Leader", () => {
    const g = set(t);
    if (canPlay(g, "e")) play(g, "e");
    expect([offers(g), board(g, "p2").length]).toEqual([[], 3]);
  });
  it("[Counter] gives the Leader 3000 for the battle, whatever the Leader", () => {
    const g = set({ ...t, turn: "p2" });
    counter(g);
    expect([offers(g), defense(g)]).toEqual([[], 8000]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    expect(life(g, "p1").length).toBe(3);
  });
  it("[Counter] reaches the Leader only, even when a Character is attacked", () => {
    const g = set({ ...t, turn: "p2", mine: [`r!:${C2}`] });
    counter(g, FOE, "r");
    expect([pw(g, "r"), pw(g, ME)]).toEqual([4000, 8000]);
  });
});

describe("EB02-055 Jinbe", () => {
  it("[Trigger] FAQ: is played with 2 other Life cards left", () => {
    for (const lead of [FISH, MERFOLK]) {
      const g = hit("EB02-055", { lead });
      expect(canTrigger(g)).toBe(true);
      trigger(g);
      accept(g);
      expect([board(g, "p1"), isRested(g, "p1", "t"), life(g, "p1").length]).toEqual([["t"], false, 2]);
    }
  });
  it("[Trigger] is not played with 3 others left", () => {
    const g = hit("EB02-055", { lead: FISH, life: ["t:EB02-055", "a:FIX-001", "b:FIX-001", "c:FIX-001"] });
    if (canTrigger(g)) trigger(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("[Trigger] is not played with a Leader of another type", () => {
    const g = hit("EB02-055");
    if (canTrigger(g)) trigger(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("[Trigger] may be refused, and the card goes to the hand", () => {
    const g = hit("EB02-055", { lead: FISH });
    settle(g);
    expect([hand(g, "p1"), board(g, "p1")]).toEqual([["t"], []]);
  });
});

describe("EB04-046 Doll", () => {
  const navy = ["d:EB04-046", "n:ST19-002", "neo:OP11-011", "o:FIX-001"];
  it("blocks when active, not when rested", () => {
    const g = set({ turn: "p2", mine: ["d:EB04-046", "r!:EB04-046"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "d"), canBlock(g, "r")]).toEqual([true, false]);
    block(g, "d");
    expect([g.state.activeAttack!.targetInstanceId, isRested(g, "p1", "d")]).toEqual(["d", true]);
  });
  it("in the opponent's turn adds 2 cost to every Navy Character, herself included", () => {
    const g = set({ turn: "p2", mine: navy, theirs: ["z:ST19-002"] });
    expect(["d", "n", "neo", "o"].map((id) => price(g, id))).toEqual([4, 3, 5, 1]);
    expect(price(g, "z", "p2")).toBe(1);
  });
  it("adds nothing in her own turn", () => {
    const g = set({ mine: navy });
    expect(["d", "n"].map((id) => price(g, id))).toEqual([2, 1]);
  });
  it("two of them add 4", () => {
    const g = set({ turn: "p2", mine: ["d:EB04-046", "f:EB04-046", "n:ST19-002"] });
    expect([price(g, "d"), price(g, "n")]).toEqual([6, 5]);
  });
  it("the added cost protects from an effect that counts it", () => {
    const g = set({ turn: "p2", mine: ["d:EB04-046", "n:EB02-034", `o:${C4}`], foeHand: ["f:EB01-051"] });
    play(g, "f");
    accept(g);
    expect(answers(g)).toEqual(["d", "o"]);
  });
});

describe("OP05-095 Dragon Claw", () => {
  const t = (inTrash: number): Table => ({ turn: "p2", hand: ["e:OP05-095"], trash: same(inTrash, "h"), mine: [`m:${base}`], theirs: [`x:${C4}`, `y:${C5}`] });
  it("[Counter] gives 4000 to any one of mine, for the battle", () => {
    const g = set(t(0));
    counter(g);
    expect(answers(g)).toEqual(["m", ME]);
    take(g, ME);
    expect([defense(g), offers(g)]).toEqual([9000, []]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] FAQ: with 14 in the trash it is the fifteenth, and K.O.s cost 4 or less", () => {
    const g = set(t(14));
    counter(g);
    take(g, "m");
    expect(pw(g, "m")).toBe(6000);
    expect(answers(g)).toEqual(["x"]);
    take(g, "x");
    expect(trash(g, "p2")).toEqual(["x"]);
  });
  it("[Counter] with 13 in the trash K.O.s nobody", () => {
    const g = set(t(13));
    counter(g);
    take(g, ME);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2").length).toBe(2);
  });
  it("[Counter] each half may be declined", () => {
    const g = set(t(14));
    counter(g);
    decline(g);
    expect(answers(g)).toEqual(["x"]);
    decline(g);
    expect([defense(g), board(g, "p2").length]).toEqual([5000, 2]);
  });
  it("[Counter] K.O.ing the attacker ends the battle without damage", () => {
    const g = set(t(14));
    counter(g, "x");
    decline(g);
    take(g, "x");
    settle(g);
    expect([life(g, "p1").length, trash(g, "p2"), g.state.phase]).toEqual([3, ["x"], "main"]);
  });
});

describe("OP06-056 Ama no Murakumo Sword", () => {
  const t: Table = { hand: ["e:OP06-056"], theirs: [`a:${C2}`, `b:${C2}`, `c:${base}`, `d:${P3}`, `z:${C3}`], mine: [`m:${base}`] };
  it("[Main] places one of cost 2 or less and one of cost 1 or less", () => {
    const g = set(t);
    play(g, "e");
    expect(answers(g)).toEqual(["a", "b", "c", "d"]);
    take(g, "a");
    expect(answers(g)).toEqual(["c", "d"]);
    take(g, "c");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
    expect(field(g)).toEqual(["b", "d", "z"]);
    expect(sorted(bottom(g, "p2", 2))).toEqual(["a", "c"]);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("[Main] FAQ: the owner decides the order", () => {
    const g = set(t);
    play(g, "e");
    take(g, "a");
    take(g, "c");
    expect(g.player).toBe("p2");
    order(g, 1, 0);
    const one = bottom(g, "p2", 2);
    const h = set(t);
    play(h, "e");
    take(h, "a");
    take(h, "c");
    order(h, 0, 1);
    expect(bottom(h, "p2", 2)).toEqual([...one].reverse());
    expect(h.player).toBe("p1");
  });
  it("[Main] may take two of cost 1, or only the second, or none", () => {
    const g = set(t);
    play(g, "e");
    take(g, "c");
    expect(answers(g)).toEqual(["d"]);
    take(g, "d");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
    expect(field(g)).toEqual(["a", "b", "z"]);
    const h = set(t);
    play(h, "e");
    decline(h);
    expect(answers(h)).toEqual(["c", "d"]);
    decline(h);
    expect(board(h, "p2").length).toBe(5);
  });
  it("[Main] never takes two of cost 2", () => {
    const g = set({ ...t, theirs: [`a:${C2}`, `b:${C2}`] });
    play(g, "e");
    take(g, "a");
    expect([targets(g), board(g, "p2")]).toEqual([[], ["b"]]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("OP06-056", { theirs: [`a:${C2}`, `c:${base}`] });
    trigger(g);
    expect(answers(g)).toEqual(["a", "c"]);
    take(g, "a");
    choose(g, "c");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
    expect([board(g, "p2"), deck(g, "p2").length, trash(g, "p1")]).toEqual([[], 22, ["t"]]);
  });
});

describe("OP07-081 Kalifa", () => {
  const t: Table = { mine: ["k:OP07-081", `m:${C2}`], theirs: [`x:${C2}`, `y:${C5}`] };
  it("with a DON!!, takes 1 cost from every opposing Character in her turn", () => {
    const g = set({ ...t, don: { active: 3, on: { k: 1 } } });
    expect([price(g, "x", "p2"), price(g, "y", "p2"), price(g, "m"), price(g, "k")]).toEqual([1, 4, 2, 4]);
  });
  it("without a DON!! does nothing", () => {
    const g = set({ ...t, don: { active: 3, on: { m: 1 } } });
    expect(price(g, "x", "p2")).toBe(2);
  });
  it("does nothing in the opponent's turn", () => {
    const g = set({ ...t, turn: "p2", don: { on: { k: 1 } } });
    expect(price(g, "x", "p2")).toBe(2);
  });
  it("two of them take 2, and effects count the lower cost", () => {
    const g = set({ ...t, mine: ["k:OP07-081", "l:OP07-081"], hand: ["f:EB01-051"], theirs: ["w:EB02-043", "v:OP05-044"], don: { active: 4, on: { k: 1, l: 2 } } });
    expect([price(g, "w", "p2"), price(g, "v", "p2")]).toEqual([5, 6]);
    play(g, "f");
    accept(g);
    expect(answers(g)).toEqual(["w"]);
  });
});

describe("OP08-117 Burn Blade", () => {
  const t: Table = { hand: ["e:OP08-117"], theirs: ["x:EB02-043", "y:OP05-044", "k:ST35-005"] };
  it("[Main] trashes the top Life card to K.O. one of cost 7 or less", () => {
    const g = set(t);
    const first = life(g, "p1")[0]!;
    payLife(g, "e");
    expect(answers(g)).toEqual(["x"]);
    take(g, "x");
    expect([trash(g, "p2"), life(g, "p1").length]).toEqual([["x"], 2]);
    expect(trash(g, "p1")).toContain(first);
  });
  it("[Main] nothing happens when the cost is refused", () => {
    const g = set(t);
    play(g, "e");
    decline(g);
    expect([life(g, "p1").length, board(g, "p2").length, offers(g)]).toEqual([3, 3, []]);
  });
  it("[Main] cannot be paid without Life", () => {
    const g = set({ ...t, life: 0 });
    if (canPlay(g, "e")) play(g, "e");
    expect([offers(g).filter((o) => o !== "skip"), board(g, "p2").length]).toEqual([[], 3]);
  });
  it("[Main] may be paid and K.O. nobody", () => {
    const g = set(t);
    payLife(g, "e");
    decline(g);
    expect([life(g, "p1").length, board(g, "p2").length]).toEqual([2, 3]);
  });
  it("[Trigger] swaps the top Life card with one of the hand", () => {
    const g = hit("OP08-117", { life: ["t:OP08-117", "n:EB01-005", `q:${base}`], hand: ["h:FIX-002"] });
    trigger(g);
    topLife(g);
    expect(sorted(hand(g, "p1"))).toEqual(["h", "n"]);
    expect(answers(g)).toEqual(["h", "n"]);
    take(g, "h");
    expect([life(g, "p1"), hand(g, "p1"), trash(g, "p1")]).toEqual([["h", "q"], ["n"], ["t"]]);
    expect(faceUp(g)).toEqual([false, false]);
  });
  it("[Trigger] may put no card back, or may be left unpaid", () => {
    const g = hit("OP08-117", { life: ["t:OP08-117", "n:EB01-005", `q:${base}`] });
    trigger(g);
    topLife(g);
    decline(g);
    expect([life(g, "p1"), hand(g, "p1")]).toEqual([["q"], ["n"]]);
    const h = hit("OP08-117", { hand: ["h:FIX-002"] });
    trigger(h);
    decline(h);
    expect([life(h, "p1").length, hand(h, "p1"), offers(h)]).toEqual([2, ["h"], []]);
  });
  it("[Trigger] adds nothing with no Life card left to take", () => {
    const g = hit("OP08-117", { life: ["t:OP08-117", "."], hand: ["h:FIX-002"] });
    if (canTrigger(g)) trigger(g);
    for (const o of ["apply", "h"]) if (offers(g).includes(o)) take(g, o);
    expect(life(g, "p1")).toEqual([]);
  });
});

describe("OP09-019 Nobody Hurts a Friend of Mine!!!!", () => {
  const t = (...theirs: string[]): Table => ({ lead: REDHAIR, hand: ["e:OP09-019"], theirs });
  it("[Main] takes 3000 from one, and draws while one of 5000 or more is there", () => {
    const g = set(t(`x:${C6}`));
    play(g, "e");
    take(g, "x");
    expect([pw(g, "x", "p2"), hand(g, "p1")]).toEqual([5000, [top()]]);
    g.pass();
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("[Main] does not draw when the loss leaves none of 5000", () => {
    const g = set(t(`x:${C5}`));
    play(g, "e");
    take(g, "x");
    expect([pw(g, "x", "p2"), hand(g, "p1")]).toEqual([4000, []]);
  });
  it("[Main] may take nothing and still draw", () => {
    const g = set(t(`x:${C3}`));
    play(g, "e");
    decline(g);
    expect([pw(g, "x", "p2"), hand(g, "p1")]).toEqual([5000, [top()]]);
  });
  it("[Main] does not draw without opposing Characters, nor for the opposing Leader", () => {
    const g = set({ ...t(), mine: [`m:${C6}`] });
    if (canPlay(g, "e")) play(g, "e");
    expect(hand(g, "p1").filter((id) => id !== "e")).toEqual([]);
  });
  it("[Main] with another Leader neither takes nor draws", () => {
    const g = set({ ...t(`x:${C6}`), lead: ALABASTA });
    if (canPlay(g, "e")) play(g, "e");
    expect([offers(g), pw(g, "x", "p2"), hand(g, "p1").filter((id) => id !== "e")]).toEqual([[], 8000, []]);
  });
  it("[Trigger] draws one, whatever the Leader", () => {
    const g = hit("OP09-019");
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["t"]]);
  });
});

describe("OP10-066 Giolla", () => {
  const t: Table = { turn: "p2", mine: ["g:OP10-066"], theirs: [`x:${C4}`, `y:${C5}`, "k:ST35-005"], don: { active: 4 } };
  it("when attacked, rests 2 DON!! to rest one of cost 4 or less", () => {
    const g = set(t);
    attack(g, FOE, ME);
    accept(g);
    expect(answers(g)).toEqual(["x"]);
    take(g, "x");
    expect([isRested(g, "p2", "x"), active(g, "p1"), rested(g, "p1")]).toEqual([true, 2, 2]);
  });
  it("works once in a turn", () => {
    const g = set({ ...t, theirs: [`x:${C4}`, `y:${C5}`] });
    attack(g, FOE, ME);
    accept(g);
    choose(g, "x");
    settle(g);
    attack(g, "y", ME);
    expect(offers(g)).toEqual([]);
  });
  it("may be refused, and is then still there for the next attack", () => {
    const g = set(t);
    attack(g, FOE, ME);
    decline(g);
    expect([active(g, "p1"), isRested(g, "p2", "x")]).toEqual([4, false]);
    settle(g);
    attack(g, "y", ME);
    expect(offers(g).length).toBeGreaterThan(0);
  });
  it("cannot be paid with 1 active DON!!", () => {
    const g = set({ ...t, don: { active: 1, rested: 5 } });
    attack(g, FOE, ME);
    expect(offers(g).filter((o) => o !== "skip")).toEqual([]);
  });
  it("works while rested, and when a Character is attacked", () => {
    const g = set({ ...t, mine: ["g!:OP10-066"] });
    attack(g, FOE, "g");
    accept(g);
    choose(g, "x");
    expect(isRested(g, "p2", "x")).toBe(true);
  });
  it("does nothing in its own turn", () => {
    const g = set({ ...t, turn: "p1" });
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP10-094 Ryuma", () => {
  const fight = (dons: number) => {
    const g = set({ mine: ["r:OP10-094"], don: { on: { r: dons } } });
    beat(g, "r", FOE);
    return life(g, "p2").length;
  };
  it("deals 2 damage with a DON!!", () => {
    expect([fight(1), fight(2)]).toEqual([1, 1]);
  });
  it("deals 1 damage without a DON!!", () => {
    expect(fight(0)).toBe(2);
  });
});

const PISTOL = "f:EB01-051"; // K.O., cost 5 or less
/** p2's turn: p2 uses its Event "f" on one of p1's Characters. */
const shoot = (g: Game, target: string) => {
  play(g, "f");
  accept(g);
  choose(g, target);
};
/** Returns DON!! for a "DON!! -X" from one pool, as long as the engine asks which. */
const fee = (g: Game, n = 1, pool = "rested") => {
  accept(g);
  for (let i = 0; i < n; i += 1) {
    const asked = offers(g).filter((o) => o.includes("return-don"));
    if (asked.length === 0) return;
    take(g, asked.find((o) => o.endsWith(`:${pool}`)) ?? asked[0]!);
  }
};
const SUPERNOVA = "OP12-020";
const BIGMOM = "OP17-099";
const yes = (g: Game) => offers(g).filter((o) => o !== "skip" && o !== "done");

describe("OP11-046 Vinsmoke Yonji", () => {
  const t = (...mates: string[]): Table => ({ turn: "p2", mine: ["y:OP11-046", ...mates], foeHand: [PISTOL], foe: "FIX-LEADER-B" });
  it("blocks", () => {
    const g = set(t());
    attack(g, FOE, ME);
    block(g, "y");
    expect(isRested(g, "p1", "y")).toBe(true);
  });
  it("cannot be K.O.'d by an opposing effect while alone or with GERMA types only", () => {
    for (const mates of [[], ["n:OP11-045"], ["s:OP10-064"]]) {
      const g = set(t(...mates));
      shoot(g, "y");
      expect(board(g, "p1")).toContain("y");
    }
  });
  it("is K.O.'d when any other type is there", () => {
    const g = set(t("n:OP11-045", `o:${base}`));
    shoot(g, "y");
    expect(trash(g, "p1")).toEqual(["y"]);
  });
  it("protects only itself", () => {
    const g = set(t("n:OP11-045"));
    shoot(g, "n");
    expect(board(g, "p1")).toEqual(["y"]);
  });
  it("cannot be rested by an opposing effect, unless another type is there", () => {
    const rest = (...mates: string[]) => {
      const g = set({ ...t(...mates), turn: "p1", theirs: ["g:OP10-066"] });
      attack(g, ME, FOE);
      accept(g);
      choose(g, "y");
      return isRested(g, "p1", "y");
    };
    expect([rest(), rest(`o:${base}`)]).toEqual([false, true]);
  });
  it("is K.O.'d in battle, and returned to the hand by effects", () => {
    const g = set({ ...t(), mine: ["y!:OP11-046"], theirs: [`x:${C6}`] });
    beat(g, "x", "y");
    expect(trash(g, "p1")).toEqual(["y"]);
    const h = set({ ...t(), foeHand: ["f:OP09-058"] });
    shoot(h, "y");
    expect(hand(h, "p1")).toEqual(["y"]);
  });
});

describe("OP11-073 Charlotte Linlin", () => {
  it("has Rush with a Big Mom Pirates Leader only", () => {
    const can = (lead?: string) => canAttack(set({ lead, mine: ["l*:OP11-073"] }), "l", FOE);
    expect([can(BIGMOM), can("OP08-058"), can()]).toEqual([true, true, false]);
  });
  const t: Table = { turn: "p2", mine: ["l:OP11-073"], theirs: [`x:${base}`], don: { active: 3, rested: 3 } };
  const guess = (n: number, more: Table = {}) => {
    const g = set({ ...t, ...more });
    attack(g, FOE, ME);
    fee(g, 5);
    take(g, `cost-${n}`);
    return g;
  };
  it("returns 5 DON!! and, guessing the cost, gives the Leader 2000 for the turn", () => {
    const g = guess(1);
    choose(g, ME);
    expect([don(g), pw(g, ME)]).toEqual([1, 7000]);
    expect([deck(g, "p2")[0], deck(g, "p2").length]).toEqual([top(1, "p2"), 20]);
    settle(g);
    expect(pw(g, ME)).toBe(7000);
    g.pass();
    expect(pw(g, ME)).toBe(5000);
  });
  it("gives nothing with a wrong guess", () => {
    for (const n of [0, 2]) {
      const g = guess(n);
      expect([yes(g), don(g), pw(g, ME)]).toEqual([[], 1, 5000]);
    }
  });
  it("needs 5 DON!!, and given ones may be returned", () => {
    const g = set({ ...t, don: { active: 2, rested: 2 } });
    attack(g, FOE, ME);
    expect(yes(g)).toEqual([]);
    const h = set({ ...t, don: { active: 1, rested: 1, leader: 1, on: { l: 2 } } });
    attack(h, FOE, ME);
    fee(h, 5);
    take(h, "cost-1");
    choose(h, ME);
    expect([don(h), pw(h, ME)]).toEqual([0, 7000]);
  });
  it("may be refused, and works once in a turn", () => {
    const g = set({ ...t, don: { active: 10 } });
    attack(g, FOE, ME);
    decline(g);
    expect(don(g)).toBe(10);
    settle(g);
    attack(g, "x", ME);
    fee(g, 5, "active");
    take(g, "cost-1");
    expect(don(g)).toBe(5);
    const h = set({ ...t, don: { active: 10 } });
    attack(h, FOE, ME);
    fee(h, 5, "active");
    take(h, "cost-3");
    settle(h);
    attack(h, "x", ME);
    expect(offers(h)).toEqual([]);
  });
  it("may give the Leader nothing after a right guess", () => {
    const g = guess(1);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("does nothing on its own attack", () => {
    const g = set({ ...t, turn: "p1" });
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP12-038 Two-Sword Style Rashomon", () => {
  const t: Table = { hand: ["e:OP12-038"], theirs: [`a!:${C4}`, `b!:${C2}`, `c!:${base}`, `s:${base}`, `z!:${C5}`], don: { active: 3 } };
  it("[Main] rests 2 DON!! to K.O. two rested ones of base cost 4 or less", () => {
    const g = set(t);
    pay(g, "e");
    expect(answers(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    take(g, "c");
    expect([field(g), offers(g), rested(g, "p1")]).toEqual([["b", "s", "z"], [], 3]);
  });
  it("[Main] may K.O. one or none", () => {
    const g = set(t);
    pay(g, "e");
    take(g, "b");
    decline(g);
    expect(field(g)).toEqual(["a", "c", "s", "z"]);
    const h = set(t);
    pay(h, "e");
    decline(h);
    expect([board(h, "p2").length, rested(h, "p1")]).toEqual([5, 3]);
  });
  it("[Main] cannot be paid with 1 DON!! left, and may be refused", () => {
    const g = set({ ...t, don: { active: 2, rested: 4 } });
    if (canPlay(g, "e")) play(g, "e");
    expect(yes(g)).toEqual([]);
    const h = set(t);
    play(h, "e");
    decline(h);
    expect([board(h, "p2").length, rested(h, "p1"), offers(h)]).toEqual([5, 1, []]);
  });
  it("[Main] looks at the base cost, not at the present one", () => {
    const g = set({ ...t, mine: ["k:OP07-081"], theirs: ["m!:ST25-002", "u!:ST35-005", `z!:${C5}`], don: { active: 3, on: { k: 1 } } });
    expect([price(g, "z", "p2"), price(g, "m", "p2")]).toEqual([4, 4]);
    pay(g, "e");
    expect(answers(g)).toEqual(["m"]);
    const h = set({ ...t, theirs: ["m!:ST25-002", "u:ST35-005", `z:${C5}`] });
    expect(price(h, "m", "p2")).toBe(5);
    pay(h, "e");
    expect(answers(h)).toEqual(["m"]);
  });
  it("[Counter] gives the Leader 3000 for the battle", () => {
    const g = set({ ...t, turn: "p2" });
    counter(g);
    expect([offers(g), defense(g), active(g, "p1")]).toEqual([[], 8000, 2]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP16-101 Mahoroba", () => {
  const t = (n: number): Table => ({ hand: ["e:OP16-101"], trash: same(n, "h"), mine: [`m:${base}`], theirs: [`a:${C2}`, `b:${C3}`, `c:${base}`] });
  it("[Main] gives 3000 for the turn to the Leader or a Character", () => {
    const g = set(t(0));
    play(g, "e");
    expect(answers(g)).toEqual(["m", ME]);
    take(g, "m");
    expect([pw(g, "m"), offers(g)]).toEqual([5000, []]);
    g.pass();
    expect(pw(g, "m")).toBe(2000);
  });
  it("[Main] FAQ: with 9 in the trash it is the tenth, and K.O.s cost 2 or less", () => {
    const g = set(t(9));
    play(g, "e");
    take(g, ME);
    expect(answers(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([pw(g, ME), trash(g, "p2")]).toEqual([8000, ["a"]]);
  });
  it("[Main] with 8 in the trash K.O.s nobody", () => {
    const g = set(t(8));
    play(g, "e");
    take(g, ME);
    expect([offers(g), board(g, "p2").length]).toEqual([[], 3]);
  });
  it("[Main] each half may be declined", () => {
    const g = set(t(9));
    play(g, "e");
    decline(g);
    expect(answers(g)).toEqual(["a", "c"]);
    decline(g);
    expect([pw(g, ME), board(g, "p2").length]).toEqual([5000, 3]);
  });
  it("[Trigger] takes a Yamato back from the trash, and no other card", () => {
    const g = hit("OP16-101", { trash: ["y:OP13-054", "z:EB05-046", `o:${base}`] });
    trigger(g);
    expect(answers(g)).toEqual(["y", "z"]);
    take(g, "z");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["z"], ["o", "t", "y"]]);
    const h = hit("OP16-101", { trash: ["y:OP13-054"] });
    trigger(h);
    if (canDecline(h)) decline(h);
    expect(hand(h, "p1")).toEqual([]);
  });
});

describe("OP17-018 The Power to Destroy the World", () => {
  const t: Table = { hand: ["e:OP17-018"], theirs: [`x:${base}`], foeStage: "EB01-011", stage: "EB01-011", don: { active: 3 } };
  it("[Main] rests 2 DON!! to K.O. an opposing Stage", () => {
    const g = set(t);
    pay(g, "e");
    expect(yes(g)).toEqual(["foeStage"]);
    take(g, "foeStage");
    expect([g.state.players.p2.stage, trash(g, "p2"), rested(g, "p1"), g.state.players.p1.stage?.instanceId]).toEqual([null, ["foeStage"], 3, "stage"]);
  });
  it("[Main] may K.O. nothing, or be left unpaid", () => {
    const g = set(t);
    pay(g, "e");
    decline(g);
    const h = set(t);
    play(h, "e");
    decline(h);
    expect([g, h].map((x) => [x.state.players.p2.stage?.instanceId, rested(x, "p1")])).toEqual([["foeStage", 3], ["foeStage", 1]]);
  });
  it("[Main] cannot be paid with 1 DON!! left", () => {
    const g = set({ ...t, don: { active: 2, rested: 5 } });
    if (canPlay(g, "e")) play(g, "e");
    expect([yes(g), g.state.players.p2.stage?.instanceId]).toEqual([[], "foeStage"]);
  });
  const defend = (...mine: string[]) => {
    const g = set({ ...t, turn: "p2", mine });
    attack(g, FOE, ME);
    toCounter(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    return g;
  };
  it("[Counter] with two of base power 8000 or more gives 4000 for the battle", () => {
    const g = defend(`a:${C6}`, "b:EB02-043", `c:${base}`);
    expect(answers(g)).toEqual(["a", "b", "c", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] gives nothing with one of them, or for opposing ones", () => {
    const g = defend(`a:${C6}`, `b:${C5}`);
    expect([yes(g), defense(g)]).toEqual([[], 5000]);
    const h = set({ ...t, turn: "p2", mine: [`a:${C6}`], theirs: [`x:${C6}`, `y:${C6}`] });
    attack(h, FOE, ME);
    toCounter(h);
    if (canCounter(h, "e")) counterEvent(h, "e");
    expect(yes(h)).toEqual([]);
  });
  it("[Counter] may give it to nobody", () => {
    const g = defend(`a:${C6}`, `b:${C6}`);
    decline(g);
    expect(defense(g)).toBe(5000);
  });
});

/** Answers a "give up to 1 rested DON!!" to that card. */
const giveTo = (g: Game, id: string) => {
  for (let i = 0; i < 3 && offers(g).length > 0; i += 1) {
    const all = offers(g);
    take(g, all.find((o) => tail(o) === id) ?? all.find((o) => /-1$/.test(o) && !o.startsWith("p")) ?? "stuck");
  }
};
const given = (g: Game, id: string) =>
  id === ME ? g.state.players.p1.leaderAttachedDon.length : g.state.players.p1.board.find((c) => c.instanceId === id)!.attachedDon!.length;

describe("EB01-007 Yamato", () => {
  const t: Table = { mine: ["y:EB01-007", `m:${base}`], theirs: [`x:${base}`], don: { active: 2, rested: 2 } };
  it("gives a rested DON!! to the Leader or a Character, itself included", () => {
    for (const id of [ME, "m", "y"]) {
      const g = set(t);
      activate(g, "y");
      expect(offers(g).map(tail)).not.toContain("x");
      giveTo(g, id);
      expect([given(g, id), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 2]);
    }
  });
  it("works once in a turn, without resting, and rested too", () => {
    const g = set({ ...t, mine: ["y!:EB01-007", `m:${base}`] });
    activate(g, "y");
    giveTo(g, "m");
    expect([given(g, "m"), canActivate(g, "y")]).toEqual([1, false]);
    const h = set(t);
    activate(h, "y");
    giveTo(h, "m");
    expect(isRested(h, "p1", "y")).toBe(false);
  });
  it("may give none", () => {
    const g = set(t);
    activate(g, "y");
    const none = offers(g).find((o) => /-0$/.test(o)) ?? offers(g).find((o) => o === "skip" || o === "done");
    expect(none).toBeDefined();
    take(g, none!);
    finish(g);
    expect(rested(g, "p1")).toBe(2);
  });
  it("never gives an active DON!!", () => {
    const g = set({ ...t, don: { active: 3 } });
    if (canActivate(g, "y")) {
      activate(g, "y");
      finishYes(g);
    }
    expect(active(g, "p1")).toBe(3);
  });
});

describe("EB01-010 There's No Way You Could Defeat Me!!", () => {
  const theirs = [`a:${C4}`, `b:${C5}`, `c:${C3}`];
  it("[Counter] K.O.s one of base power 6000 or less, given DON!! notwithstanding", () => {
    const g = set({ turn: "p2", hand: ["e:EB01-010"], theirs, foeDon: { on: { a: 3 } } });
    expect(pw(g, "a", "p2")).toBe(9000);
    counter(g);
    expect(answers(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([trash(g, "p2"), active(g, "p1")]).toEqual([["a"], 7]);
  });
  it("[Counter] may K.O. nobody, and K.O.ing the attacker ends the battle", () => {
    const g = set({ turn: "p2", hand: ["e:EB01-010"], theirs });
    counter(g);
    decline(g);
    expect(board(g, "p2").length).toBe(3);
    const h = set({ turn: "p2", hand: ["e:EB01-010"], theirs });
    counter(h, "a");
    take(h, "a");
    settle(h);
    expect([life(h, "p1").length, trash(h, "p2")]).toEqual([3, ["a"]]);
  });
  it("[Trigger] K.O.s one of base power 5000 or less", () => {
    const g = hit("EB01-010", { theirs });
    expect(triggerTargets(g)).toEqual(["c"]);
    triggerOn(g, "c");
    expect(trash(g, "p2")).toEqual(["c"]);
  });
});

describe("EB01-011 Mini-Merry", () => {
  const t: Table = { stage: "EB01-011", mine: ["k:ST12-014", `m:${base}`, "z:ST28-005", "r!:ST33-001"], don: { active: 2, on: { k: 1 } } };
  it("FAQ: rests and places one of base power 1000 at the bottom, given DON!! or not, to draw", () => {
    const g = set(t);
    expect(pw(g, "k")).toBe(2000);
    activate(g, "stage");
    accept(g);
    expect(answers(g)).toEqual(["k", "r"]);
    take(g, "k");
    expect([hand(g, "p1"), bottom(g, "p1", 1), g.state.players.p1.stage?.rested]).toEqual([[top()], ["k"], true]);
    expect([board(g, "p1").length, rested(g, "p1"), active(g, "p1")]).toEqual([3, 1, 2]);
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("cannot be paid without one of base power 1000", () => {
    const g = set({ ...t, mine: [`m:${base}`, "z:ST28-005"], theirs: ["k:ST12-014"], don: { active: 2 } });
    if (canActivate(g, "stage")) {
      activate(g, "stage");
      finishYes(g);
    }
    expect([hand(g, "p1"), board(g, "p1").length, board(g, "p2").length]).toEqual([[], 2, 1]);
  });
  it("cannot be used while rested", () => {
    const g = set(t);
    g.state.players.p1.stage!.rested = true;
    expect(canActivate(g, "stage")).toBe(false);
  });
});

describe("EB01-017 Blueno", () => {
  it("blocks when active, not when rested", () => {
    const g = set({ turn: "p2", mine: ["b:EB01-017", "r!:EB01-017"] });
    attack(g, FOE, "r");
    expect([canBlock(g, "b"), canBlock(g, "r")]).toEqual([true, false]);
    block(g, "b");
    settle(g);
    expect([trash(g, "p1"), board(g, "p1")]).toEqual([["b"], ["r"]]);
  });
});

/** Lets the cards looked at go to the bottom in the first order offered. */
const anyOrder = (g: Game) => {
  const o = offers(g).find((x) => x.startsWith("order:"));
  if (o) take(g, o);
};
const looked = (g: Game) => tails(g).filter((o) => !["done", "skip", "apply", "none"].includes(o));

describe("EB01-019 Off-White", () => {
  const t: Table = { turn: "p2", hand: ["e:EB01-019"], mine: [`m:${base}`], top: ["a:OP12-111", "b:EB01-019", `c:${C4}`, "d:OP12-111"] };
  it("[Counter] gives 4000 for the battle, then finds a Donquixote Pirates Character among 3", () => {
    const g = set(t);
    counter(g);
    expect(answers(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    expect(looked(g)).toEqual(["a"]);
    pick(g, "a");
    anyOrder(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(bottom(g, "p1", 2))]).toEqual([["a"], "d", ["b", "c"]]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] may take nobody and give nothing; the three go to the bottom", () => {
    const g = set(t);
    counter(g);
    decline(g);
    decline(g);
    anyOrder(g);
    expect([defense(g), hand(g, "p1"), deck(g, "p1")[0], sorted(bottom(g, "p1", 3))]).toEqual([5000, [], "d", ["a", "b", "c"]]);
  });
  it("[Counter] the order at the bottom is chosen", () => {
    const laid = [[0, 1], [1, 0]].map((way) => {
      const g = set(t);
      counter(g);
      take(g, "m");
      pick(g, "a");
      order(g, ...way);
      return bottom(g, "p1", 2);
    });
    expect(sorted(laid[0]!)).toEqual(["b", "c"]);
    expect(laid[1]).toEqual([...laid[0]!].reverse());
  });
});

describe("EB01-020 Chambres", () => {
  const RED = `r:${C2}`; // cost 2
  const YELLOW = "y:OP12-111"; // cost 2
  const t: Table = { lead: SUPERNOVA, mine: [`a:${P3}`, "g:OP18-035"], hand: ["e:EB01-020", RED, YELLOW, "b:OP10-054", "v:EB01-019"] };
  it("[Main] returns a Character to play one of cost 2 or less of another colour", () => {
    const g = set(t);
    play(g, "e");
    expect(answers(g)).toEqual(["a", "g"]);
    expect(canDecline(g)).toBe(false);
    take(g, "a");
    expect(answers(g)).toEqual(["y"]);
    take(g, "y");
    expect([field(g, "p1"), isRested(g, "p1", "y"), active(g, "p1")]).toEqual([["g", "y"], false, 9]);
    expect(hand(g, "p1")).toContain("a");
  });
  it("[Main] the colour that matters is that of the returned one", () => {
    const g = set(t);
    play(g, "e");
    take(g, "g");
    expect(answers(g)).toEqual(["r", "y"]);
    decline(g);
    expect([board(g, "p1"), sorted(hand(g, "p1"))]).toEqual([["a"], ["b", "g", "r", "v", "y"]]);
  });
  it("[Main] FAQ: plays nobody without a Character to return", () => {
    const g = set({ ...t, mine: [], theirs: [`x:${base}`] });
    if (canPlay(g, "e")) play(g, "e");
    expect([yes(g), board(g, "p1"), board(g, "p2")]).toEqual([[], [], ["x"]]);
  });
  it("[Main] does nothing with another Leader", () => {
    const g = set({ ...t, lead: undefined });
    if (canPlay(g, "e")) play(g, "e");
    expect([yes(g), board(g, "p1").length]).toEqual([[], 2]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("EB01-020", { lead: SUPERNOVA, mine: [`a:${P3}`, "g:OP18-035"], hand: [RED, YELLOW] });
    trigger(g);
    take(g, "a");
    expect(answers(g)).toEqual(["y"]);
    take(g, "y");
    expect([field(g, "p1"), trash(g, "p1")]).toEqual([["g", "y"], ["t"]]);
  });
});

describe("EB01-022 Inazuma", () => {
  const end = (cardsInHand: number, t: Table = {}) => {
    const g = set({ mine: ["i:EB01-022"], hand: same(cardsInHand, "h"), ...t });
    g.pass();
    finishYes(g);
    return hand(g, "p1").length;
  };
  it("draws 2 at the end of its turn with 2 cards or less", () => {
    expect([end(0), end(2)]).toEqual([2, 4]);
  });
  it("draws nothing with 3 cards", () => {
    expect(end(3)).toBe(3);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", mine: ["i:EB01-022"] });
    g.pass();
    expect(hand(g, "p1").length).toBe(1);
  });
  it("two of them both draw from an empty hand, a third does not", () => {
    expect(end(0, { mine: ["i:EB01-022", "j:EB01-022"] })).toBe(4);
    expect(end(0, { mine: ["i:EB01-022", "j:EB01-022", "k:EB01-022"] })).toBe(4);
  });
});

describe("EB01-024 Hamlet", () => {
  const t = (n: number, turn: PlayerId = "p1"): Table => ({ turn, hand: same(n, "h"), mine: ["h:EB01-024", "s:EB01-025", `o:${C3}`], theirs: ["x:EB01-025"] });
  const powers = (g: Game) => [pw(g, "h"), pw(g, "s"), pw(g, "o"), pw(g, "x", "p2")];
  it("with 4 cards in hand gives 1000 to its SMILE Characters, itself included, in both turns", () => {
    expect(powers(set(t(4)))).toEqual([5000, 6000, 5000, 5000]);
    expect(powers(set(t(0, "p2")))).toEqual([5000, 6000, 5000, 5000]);
  });
  it("gives nothing with 5", () => {
    expect(powers(set(t(5)))).toEqual([4000, 5000, 5000, 5000]);
  });
  it("two of them give 2000", () => {
    const g = set({ ...t(2), mine: ["h:EB01-024", "i:EB01-024"] });
    expect([pw(g, "h"), pw(g, "i")]).toEqual([6000, 6000]);
  });
});

describe("EB01-026 Prince Bellett", () => {
  const t: Table = { mine: ["b:EB01-026", `m:${base}`, `n:${C4}`], theirs: [`x:${C3}`, `y:${C4}`], hand: [`h:${base}`], don: { on: { b: 1 } } };
  it("attacking with a DON!! and 1 card in hand, returns any Character of cost 3 or less", () => {
    const g = set(t);
    attack(g, "b", FOE);
    expect(answers(g)).toEqual(["b", "m", "x"]);
    take(g, "x");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["x"], ["y"]]);
  });
  it("may return an own one, itself included, or none", () => {
    const g = set(t);
    attack(g, "b", FOE);
    take(g, "b");
    settle(g);
    expect([hand(g, "p1"), life(g, "p2").length]).toEqual([["h", "b"], 3]);
    const h = set(t);
    attack(h, "b", FOE);
    decline(h);
    expect([board(h, "p1").length, board(h, "p2").length]).toEqual([3, 2]);
  });
  it("does nothing with 2 cards in hand, or without a DON!!", () => {
    for (const more of [{ hand: same(2, "h") }, { don: { active: 2 } }] as Table[]) {
      const g = set({ ...t, ...more });
      attack(g, "b", FOE);
      expect(offers(g)).toEqual([]);
    }
  });
});

describe("EB01-029 Sorry. I'm a Goner.", () => {
  const t = (first: string): Table => ({ turn: "p2", hand: ["e:EB01-029"], top: [`c:${first}`, "n:FIX-002"], mine: [`m:${base}`, `r!:${C6}`], theirs: [`x:${C2}`] });
  it("[Counter] revealing a cost of 4 or more, returns an own Character, and the card goes to the bottom", () => {
    for (const first of [C4, "OP05-059", "OP18-075"]) {
      const g = set(t(first));
      counter(g);
      expect(answers(g)).toEqual(["m", "r"]);
      take(g, "r");
      expect([hand(g, "p1"), bottom(g, "p1", 1), deck(g, "p1")[0]]).toEqual([["r"], ["c"], "n"]);
    }
  });
  it("[Counter] returning the attacked Character ends the battle", () => {
    const g = set(t(C4));
    counter(g, FOE, "r");
    take(g, "r");
    settle(g);
    expect([hand(g, "p1"), trash(g, "p1"), life(g, "p1").length]).toEqual([["r"], ["e"], 3]);
  });
  it("[Counter] may return none, and the card still goes to the bottom", () => {
    const g = set(t(C4));
    counter(g);
    decline(g);
    expect([board(g, "p1").length, bottom(g, "p1", 1)]).toEqual([2, ["c"]]);
  });
  it("[Counter] FAQ: a cost of 3 returns nobody, and the card stays on top", () => {
    const g = set(t(C3));
    counter(g);
    expect(yes(g)).toEqual([]);
    expect([board(g, "p1").length, deck(g, "p1")[0]]).toEqual([2, "c"]);
  });
  it("[Trigger] returns any Character of cost 8 or less to its owner", () => {
    const g = hit("EB01-029", { mine: [`m:${base}`], theirs: ["x:OP05-044", "y:P-041"] });
    expect(triggerTargets(g)).toEqual(["m", "x"]);
    triggerOn(g, "x");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["x"], ["y"]]);
  });
});

const WATER = "OP18-022";
const WORKS = "OP18-041";

describe("EB01-031 Kalifa", () => {
  const t: Table = { lead: WATER, hand: ["k:EB01-031"], trash: [`a:${C4}`, `b:${base}`, `c:${C2}`, `z:${C5}`, "v:EB01-019"], don: { active: 6 } };
  it("returns a DON!! to take 2 Characters of cost 4 or less from the trash", () => {
    const g = set(t);
    play(g, "k");
    fee(g);
    expect(answers(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    take(g, "c");
    expect([hand(g, "p1"), don(g), offers(g)]).toEqual([["a", "c"], 5, []]);
  });
  it("may take one or none", () => {
    const g = set(t);
    play(g, "k");
    fee(g);
    take(g, "b");
    decline(g);
    const h = set(t);
    play(h, "k");
    fee(h);
    decline(h);
    expect([hand(g, "p1"), hand(h, "p1"), don(h)]).toEqual([["b"], [], 5]);
  });
  it("may be refused, and gives nothing with another Leader", () => {
    const g = set(t);
    play(g, "k");
    decline(g);
    expect([hand(g, "p1"), don(g)]).toEqual([[], 6]);
    const h = set({ ...t, lead: undefined });
    play(h, "k");
    finishYes(h);
    expect(hand(h, "p1")).toEqual([]);
  });
});

describe("EB01-033 Blueno", () => {
  const t: Table = { lead: WATER, hand: ["b:EB01-033", "h:OP18-073", "l:OP18-035", "n:EB01-032"], trash: ["t:OP18-073", "k:EB01-031", "s:OP18-034", "u:EB01-033"], don: { active: 6 } };
  it("returns a DON!! to play a Water Seven Character of cost 5 from the hand or the trash", () => {
    for (const id of ["h", "t"]) {
      const g = set(t);
      play(g, "b");
      fee(g);
      expect(answers(g)).toEqual(["h", "k", "t"]);
      take(g, id);
      expect([cardsOnField(g), don(g), hand(g, "p1").includes("h"), trash(g, "p1").includes("t")]).toEqual([["EB01-033", "OP18-073"], 5, id !== "h", id !== "t"]);
      expect(g.state.players.p1.board[1]!.rested).toBe(false);
    }
  });
  it("the Character it plays uses its own [On Play]", () => {
    const g = set(t);
    play(g, "b");
    fee(g);
    take(g, "k");
    fee(g);
    expect(answers(g)).toEqual(["u"]);
    take(g, "u");
    expect([don(g), hand(g, "p1").includes("u")]).toEqual([4, true]);
  });
  it("may play none, or be refused", () => {
    const g = set(t);
    play(g, "b");
    fee(g);
    decline(g);
    const h = set(t);
    play(h, "b");
    decline(h);
    expect([board(g, "p1"), don(g), board(h, "p1"), don(h)]).toEqual([["b"], 5, ["b"], 6]);
  });
  it("plays none with another Leader", () => {
    const g = set({ ...t, lead: undefined });
    play(g, "b");
    finishYes(g);
    expect(board(g, "p1")).toEqual(["b"]);
  });
});

describe("EB01-034 Ms. Wednesday", () => {
  const t: Table = { lead: WORKS, turn: "p2", mine: ["w:EB01-034"], theirs: [`x:${base}`], don: { active: 1, rested: 2 } };
  it("when attacked, returns a DON!! and adds an active one", () => {
    const g = set(t);
    attack(g, FOE, ME);
    fee(g);
    mostDon(g);
    accept(g);
    expect([active(g, "p1"), rested(g, "p1"), don(g)]).toEqual([2, 1, 3]);
    settle(g);
    attack(g, "x", ME);
    expect(offers(g)).toEqual([]);
  });
  it("may be refused", () => {
    const g = set(t);
    attack(g, FOE, ME);
    decline(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
  });
  it("may add none after paying", () => {
    const g = set(t);
    attack(g, FOE, ME);
    fee(g);
    const none = offers(g).find((o) => o === "don-0" || o === "skip" || o === "done");
    expect(none).toBeDefined();
    take(g, none!);
    expect(don(g)).toBe(2);
  });
  it("adds nothing with another Leader, or without DON!! to return", () => {
    for (const more of [{ lead: undefined }, { don: {} }] as Table[]) {
      const g = set({ ...t, ...more });
      attack(g, FOE, ME);
      fee(g);
      finishYes(g);
      expect(active(g, "p1")).toBeLessThanOrEqual(more.don ? 0 : 1);
    }
  });
  it("blocks", () => {
    const g = set(t);
    attack(g, FOE, ME);
    decline(g);
    block(g, "w");
    expect(isRested(g, "p1", "w")).toBe(true);
  });
});

describe("EB01-035 Ms. Monday", () => {
  const t: Table = { lead: WORKS, hand: ["w:EB01-035"], mine: [`m:${base}`] };
  it("[On Play] gives 1000 for the turn to the Leader or a Character, itself included", () => {
    const g = set(t);
    play(g, "w");
    expect(answers(g)).toEqual(["m", ME, "w"]);
    take(g, "w");
    expect(pw(g, "w")).toBe(6000);
    g.pass();
    expect(pw(g, "w")).toBe(5000);
  });
  it("[On Play] may give nothing, and gives nothing with another Leader", () => {
    const g = set(t);
    play(g, "w");
    decline(g);
    expect([pw(g, "w"), pw(g, ME)]).toEqual([5000, 5000]);
    const h = set({ ...t, lead: undefined });
    play(h, "w");
    expect(offers(h)).toEqual([]);
  });
  it("[Trigger] returns a DON!! to play this card, with any Leader", () => {
    const g = hit("EB01-035", { don: { active: 2 } });
    trigger(g);
    fee(g, 1, "active");
    expect([board(g, "p1"), don(g), trash(g, "p1")]).toEqual([["t"], 1, []]);
  });
  it("[Trigger] cannot be paid without DON!!, and its [On Play] works", () => {
    const g = hit("EB01-035", { don: {} });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
    const h = hit("EB01-035", { lead: WORKS, don: { active: 1 } });
    trigger(h);
    fee(h, 1, "active");
    expect(answers(h)).toEqual([ME, "t"]);
    take(h, ME);
    expect(pw(h, ME)).toBe(6000);
  });
});

const JAIL = "EB01-021";

describe("EB01-036 Minochihuahua", () => {
  it("attacks in the turn it is played", () => {
    const g = set({ hand: ["m:EB01-036", `n:${C4}`] });
    play(g, "m");
    play(g, "n");
    expect([canAttack(g, "m", FOE), canAttack(g, "n")]).toEqual([true, false]);
  });
  const t: Table = { lead: JAIL, turn: "p2", mine: ["m!:EB01-036"], theirs: [`x:${C6}`], foeHand: [PISTOL], don: { active: 2 } };
  it("K.O.'d in battle or by an effect, adds a rested DON!!", () => {
    const g = set(t);
    attack(g, "x", "m");
    for (let i = 0; i < 6 && !trash(g, "p1").includes("m"); i += 1) g.pass();
    finishYes(g);
    const h = set(t);
    shoot(h, "m");
    finishYes(h);
    for (const x of [g, h]) expect([trash(x, "p1"), active(x, "p1"), rested(x, "p1")]).toEqual([["m"], 2, 1]);
  });
  it("may add none", () => {
    const g = set(t);
    shoot(g, "m");
    const none = offers(g).find((o) => o === "don-0" || o === "skip" || o === "done");
    expect(none).toBeDefined();
    take(g, none!);
    expect(don(g)).toBe(2);
  });
  it("adds nothing with another Leader, or when it only returns to the hand", () => {
    const g = set({ ...t, lead: undefined });
    shoot(g, "m");
    finishYes(g);
    const h = set({ ...t, foeHand: ["f:OP09-058"] });
    shoot(h, "m");
    finishYes(h);
    expect([trash(g, "p1"), don(g), hand(h, "p1"), don(h)]).toEqual([["m"], 2, ["m"], 2]);
  });
});

describe("EB01-037 Mr. 9", () => {
  const t: Table = { turn: "p2", mine: ["n!:EB01-037"], theirs: [`a:${C2}`, `b:${C3}`, `c:${base}`], don: { active: 1, rested: 1 } };
  it("when attacked, returns a DON!! to K.O. one of cost 2 or less, once in a turn", () => {
    const g = set(t);
    attack(g, FOE, "n");
    fee(g);
    expect(answers(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([trash(g, "p2"), don(g), active(g, "p1")]).toEqual([["a"], 1, 1]);
    settle(g);
    const h = set(t);
    attack(h, "b", ME);
    fee(h);
    take(h, "a");
    settle(h);
    attack(h, "c", ME);
    expect(offers(h)).toEqual([]);
  });
  it("may K.O. nobody, or be refused", () => {
    const g = set(t);
    attack(g, FOE, ME);
    fee(g);
    decline(g);
    const h = set(t);
    attack(h, FOE, ME);
    decline(h);
    expect([board(g, "p2").length, don(g), board(h, "p2").length, don(h)]).toEqual([3, 1, 3, 2]);
  });
  it("needs a DON!! to return", () => {
    const g = set({ ...t, don: {} });
    attack(g, FOE, ME);
    expect(yes(g)).toEqual([]);
  });
  it("K.O.ing the attacker ends the battle", () => {
    const g = set(t);
    attack(g, "a", ME);
    fee(g);
    take(g, "a");
    settle(g);
    expect([life(g, "p1").length, trash(g, "p2")]).toEqual([3, ["a"]]);
  });
});

describe("EB01-042 Scarlet", () => {
  const t: Table = { mine: ["s:EB01-042"], hand: ["a:OP10-054", "b:OP04-077", "c:EB01-042", "d:EB01-020", "e:EB02-029", "f:OP05-090"], theirs: [`x:${C3}`, `y:${base}`] };
  it("is trashed to play, rested, another Dressrosa Character of cost 3 or less; then takes 2 cost", () => {
    const g = set(t);
    activate(g, "s");
    accept(g);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(answers(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a")]).toEqual([["a"], true]);
    expect(answers(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([price(g, "x", "p2"), active(g, "p1")]).toEqual([1, 10]);
    g.pass();
    expect(price(g, "x", "p2")).toBe(3);
  });
  it("may play nobody and still take the cost, and may take none", () => {
    const g = set(t);
    activate(g, "s");
    accept(g);
    decline(g);
    expect(answers(g)).toEqual(["x", "y"]);
    decline(g);
    expect([board(g, "p1"), price(g, "x", "p2"), trash(g, "p1")]).toEqual([[], 3, ["s"]]);
  });
  it("takes the cost with no card to play", () => {
    const g = set({ ...t, hand: [] });
    activate(g, "s");
    accept(g);
    expect(answers(g)).toEqual(["x", "y"]);
  });
  it("FAQ: the fifteenth card of the trash is Scarlet, which makes a dearer card playable", () => {
    const plays = (n: number) => {
      const g = set({ ...t, hand: ["q:PRB02-014", "a:OP10-054"], trash: same(n, "h") });
      activate(g, "s");
      accept(g);
      return answers(g);
    };
    expect([plays(14), plays(13)]).toEqual([["a", "q"], ["a"]]);
  });
});

describe("EB01-043 Spandine", () => {
  const CP = ["a:OP09-038", "b:OP18-102", "c:EB01-017", "d:OP17-071", "p:EB01-051"];
  const t: Table = { hand: ["s:EB01-043"], trash: [...CP, "v:EB03-040", "z:EB01-043", `o:${base}`] };
  it("places 3 CP cards at the bottom to play a CP Character of cost 4 or less, rested, from the trash", () => {
    const g = set(t);
    play(g, "s");
    accept(g);
    expect(answers(g)).toEqual(["a", "b", "c", "d", "p", "v", "z"]);
    choose(g, "a", "p", "v");
    anyOrder(g);
    expect(sorted(bottom(g, "p1", 3))).toEqual(["a", "p", "v"]);
    expect(answers(g)).toEqual(["b", "c", "d"]);
    take(g, "b");
    expect([cardsOnField(g), g.state.players.p1.board[1]!.rested]).toEqual([["EB01-043", "OP18-102"], true]);
    expect(sorted(trash(g, "p1"))).toEqual(["c", "d", "o", "z"]);
  });
  it("the order at the bottom is chosen", () => {
    const g = set(t);
    play(g, "s");
    accept(g);
    choose(g, "a", "p", "v");
    order(g, 2, 0, 1);
    expect(bottom(g, "p1", 3)).toEqual(["v", "a", "p"]);
  });
  it("cannot be paid with 2 CP cards", () => {
    const g = set({ ...t, trash: ["a:OP09-038", "b:OP18-102", ...same(4, "h")] });
    play(g, "s");
    expect(yes(g)).toEqual([]);
    expect([board(g, "p1"), trash(g, "p1").length]).toEqual([["s"], 6]);
  });
  it("may be refused, or play nobody after paying", () => {
    const g = set(t);
    play(g, "s");
    decline(g);
    expect([board(g, "p1"), trash(g, "p1").length]).toEqual([["s"], 8]);
    const h = set(t);
    play(h, "s");
    accept(h);
    choose(h, "a", "p", "v");
    anyOrder(h);
    decline(h);
    expect([board(h, "p1"), trash(h, "p1").length]).toEqual([["s"], 5]);
  });
});

describe("EB01-044 Funkfreed", () => {
  const t: Table = { lead: "OP18-079", mine: ["f:EB01-044", "s:OP07-086", "u:OP18-105", `o:${base}`] };
  it("rests to give a Spandam Character 3000 for the turn, never the Leader", () => {
    const g = set(t);
    activate(g, "f");
    accept(g);
    expect(answers(g)).toEqual(["s", "u"]);
    take(g, "s");
    expect([pw(g, "s"), isRested(g, "p1", "f"), canActivate(g, "f")]).toEqual([7000, true, false]);
    g.pass();
    expect(pw(g, "s")).toBe(4000);
  });
  it("may give nothing, and cannot be used while rested", () => {
    const g = set(t);
    activate(g, "f");
    accept(g);
    decline(g);
    expect([pw(g, "s"), pw(g, "u")]).toEqual([4000, 1000]);
    expect(canActivate(set({ ...t, mine: ["f!:EB01-044", "s:OP07-086"] }), "f")).toBe(false);
  });
});

describe("EB01-045 Brook", () => {
  const t: Table = { hand: ["b:EB01-045", "f:EB01-051"], mine: ["k:OP07-081"], theirs: [`x:${base}`], don: { active: 8, on: { k: 1 } } };
  it("played while an opposing Character costs 0, attacks at once", () => {
    const g = set(t);
    expect(price(g, "x", "p2")).toBe(0);
    play(g, "b");
    expect(canAttack(g, "b", FOE)).toBe(true);
  });
  it("FAQ: still attacks when that Character has left", () => {
    const g = set(t);
    play(g, "b");
    pay(g, "f");
    take(g, "x");
    expect([board(g, "p2"), canAttack(g, "b", FOE)]).toEqual([[], true]);
  });
  it("does not when the lowest cost is 1, or without opposing Characters", () => {
    for (const theirs of [[`x:${C2}`], []]) {
      const g = set({ ...t, theirs });
      play(g, "b");
      expect(canAttack(g, "b")).toBe(false);
    }
  });
  it("gains nothing when the cost drops after it was played", () => {
    const g = set({ ...t, don: { active: 8 } });
    play(g, "b");
    g.play({ type: "attach-don", targetInstanceId: "k" });
    expect([price(g, "x", "p2"), canAttack(g, "b")]).toEqual([0, false]);
  });
});

describe("EB01-046 Brook", () => {
  const t: Table = { hand: ["b:EB01-046"], theirs: [`x:${base}`, `y:${C2}`] };
  it("[On Play] takes 1 cost and K.O.s one that costs 0", () => {
    const g = set(t);
    play(g, "b");
    expect(answers(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(answers(g)).toEqual(["x"]);
    take(g, "x");
    expect([trash(g, "p2"), offers(g)]).toEqual([["x"], []]);
  });
  it("[On Play] K.O.s nobody at cost 1, and the cost comes back after the turn", () => {
    const g = set(t);
    play(g, "b");
    take(g, "y");
    expect([offers(g), price(g, "y", "p2")]).toEqual([[], 1]);
    g.pass();
    expect(price(g, "y", "p2")).toBe(2);
  });
  it("[When Attacking] does it again, adding up in the turn", () => {
    const g = set({ ...t, mine: ["c:EB01-046"] });
    play(g, "b");
    take(g, "y");
    attack(g, "c", FOE);
    take(g, "y");
    expect(answers(g)).toEqual(["y"]);
    take(g, "y");
    expect(trash(g, "p2")).toEqual(["y"]);
  });
  it("either half may be declined, and the second reaches one already at 0", () => {
    const g = set({ ...t, mine: ["k:OP07-081"], don: { active: 5, on: { k: 1 } } });
    play(g, "b");
    decline(g);
    expect(answers(g)).toEqual(["x"]);
    decline(g);
    expect(board(g, "p2").length).toBe(2);
  });
});

describe("EB01-047 Laboon", () => {
  const t: Table = { mine: ["l:EB01-047"], hand: ["f:EB01-051", `h:${C2}`], theirs: [`x:${base}`, `y:${C2}`], life: 3 };
  const cycle = (g: Game, id = "h") => {
    expect(offers(g)).toContain(id);
    take(g, id);
  };
  it("a Character K.O.'d by an effect draws 1 and trashes 1 from the hand", () => {
    const g = set(t);
    pay(g, "f");
    take(g, "x");
    expect(answers(g)).toEqual(["h", top(3)]);
    expect(canDecline(g)).toBe(false);
    cycle(g);
    expect([hand(g, "p1"), trash(g, "p1").includes("h")]).toEqual([[top(3)], true]);
  });
  it("works in battle too, for either side, but once in a turn", () => {
    const g = set({ ...t, mine: ["l:EB01-047", `c:${C6}`, `d:${C6}`], theirs: [`x!:${base}`, `y!:${C2}`] });
    strike(g, "c", "x");
    cycle(g);
    settle(g);
    strike(g, "d", "y");
    expect([trash(g, "p2"), offers(g), hand(g, "p1").length]).toEqual([["x", "y"], [], 2]);
    const h = set({ ...t, turn: "p2", mine: ["l:EB01-047", `m!:${base}`], theirs: [`x:${C6}`] });
    strike(h, "x", "m");
    cycle(h);
    expect([trash(h, "p1").includes("m"), trash(h, "p1").includes("h")]).toEqual([true, true]);
  });
  it("FAQ: works when it is itself the only one K.O.'d", () => {
    const g = set({ ...t, turn: "p2", foeHand: ["g:EB01-051"] });
    play(g, "g");
    accept(g);
    choose(g, "l");
    cycle(g);
    expect(sorted(trash(g, "p1"))).toEqual(["h", "l"]);
    expect(hand(g, "p1").length).toBe(2);
  });
  it("does nothing for a Character trashed or returned", () => {
    const g = set({ ...t, mine: ["l:EB01-047", "s:EB01-042"] });
    activate(g, "s");
    finish(g);
    expect([trash(g, "p1"), hand(g, "p1").length]).toEqual([["s"], 2]);
    const h = set({ ...t, hand: ["f:OP09-058", `h:${C2}`] });
    play(h, "f");
    take(h, "x");
    expect([offers(h), hand(h, "p1")]).toEqual([[], ["h"]]);
  });
});

describe("EB01-050 ...I Want to Live!!", () => {
  const t = (n: number): Table => ({ turn: "p2", hand: ["e:EB01-050"], trash: same(n, "h"), top: ["n:FIX-002"] });
  it("[Counter] being itself the thirtieth card, adds the top of the deck to the top of the Life, face-down", () => {
    const g = set(t(29));
    counter(g);
    finishYes(g);
    expect([life(g, "p1")[0], life(g, "p1").length, faceUp(g)[0], deck(g, "p1").length]).toEqual(["n", 4, false, 20]);
    settle(g);
    expect(hand(g, "p1")).toEqual(["n"]);
  });
  it("[Counter] adds nothing with one card less", () => {
    const g = set(t(28));
    attack(g, FOE, ME);
    toCounter(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect([yes(g), life(g, "p1").length]).toEqual([[], 3]);
  });
  it("[Counter] may add none", () => {
    const g = set(t(29));
    counter(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1").length).toBe(3);
  });
});

describe("EB01-051 Finger Pistol", () => {
  const t: Table = { hand: ["e:EB01-051"], theirs: [`x:${C5}`, `y:${C6}`, "k:ST35-005"] };
  it("[Main] trashes 2 from the deck to K.O. one of cost 5 or less", () => {
    const g = set(t);
    pay(g, "e");
    expect(answers(g)).toEqual(["x"]);
    take(g, "x");
    expect([trash(g, "p2"), sorted(trash(g, "p1")), deck(g, "p1").length]).toEqual([["x"], ["e", top(1), top(2)], 18]);
  });
  it("[Main] may be refused, or K.O. nobody after paying", () => {
    const g = set(t);
    play(g, "e");
    decline(g);
    const h = set(t);
    pay(h, "e");
    decline(h);
    expect([deck(g, "p1").length, board(g, "p2").length, deck(h, "p1").length, board(h, "p2").length]).toEqual([20, 3, 18, 3]);
  });
  it("[Main] FAQ: cannot be paid with 1 card in the deck", () => {
    const b = bare().withHand("p1", cards("e:EB01-051")).withBoard("p2", chars(11, [`x:${C5}`]));
    b.withState((s) => {
      s.players.p1.deck = s.players.p1.deck.slice(0, 1);
    });
    const g = b.build();
    if (canPlay(g, "e")) play(g, "e");
    expect(yes(g)).toEqual([]);
    expect([deck(g, "p1").length, board(g, "p2")]).toEqual([1, ["x"]]);
  });
  it("[Main] FAQ: under a Leader that forbids it, trashes the cards but removes nobody", () => {
    const g = set({ ...t, lead: "OP14-079" });
    pay(g, "e", "x");
    expect([deck(g, "p1").length, board(g, "p2").length]).toEqual([18, 3]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("EB01-051", { theirs: [`x:${C5}`, `y:${C6}`] });
    trigger(g);
    accept(g);
    expect(answers(g)).toEqual(["x"]);
    take(g, "x");
    expect([trash(g, "p2"), deck(g, "p1").length]).toEqual([["x"], 18]);
  });
});

describe("EB01-052 Viola", () => {
  const t: Table = { hand: ["v:EB01-052"], life: [`u:${base}^`, "w:FIX-002", `k:${P3}^`], foeLife: [`a:${base}^`, "b:FIX-002", `c:${P3}`] };
  const look = () => {
    const g = set(t);
    play(g, "v");
    take(g, "look");
    return g;
  };
  it("blocks", () => {
    const g = set({ turn: "p2", mine: ["v:EB01-052"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "v")).toBe(true);
  });
  it("[On Play] offers two choices, and one must be made", () => {
    const g = set(t);
    play(g, "v");
    expect([offers(g).length, canDecline(g)]).toEqual([2, false]);
  });
  it("[On Play] FAQ: puts the opposing Life back in any order, each card facing as it was", () => {
    const orders = [[0, 1, 2], [2, 0, 1], [2, 1, 0]].map((way) => {
      const g = look();
      order(g, ...way);
      expect(g.state.players.p2.life.map((c) => [c.instanceId, c.faceUp === true]).sort()).toEqual([["a", true], ["b", false], ["c", false]]);
      expect([life(g, "p1"), faceUp(g), offers(g)]).toEqual([["u", "w", "k"], [true, false, true], []]);
      return life(g, "p2").join("");
    });
    expect(new Set(orders).size).toBe(3);
  });
  it("[On Play] FAQ: or turns all of the own Life face-down, in the same order", () => {
    const g = set(t);
    play(g, "v");
    take(g, "hide");
    expect([life(g, "p1"), faceUp(g), faceUp(g, "p2"), offers(g)]).toEqual([["u", "w", "k"], [false, false, false], [true, false, false], []]);
  });
});
