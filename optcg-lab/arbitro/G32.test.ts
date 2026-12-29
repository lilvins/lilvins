// Referee tests, group G32: 40 cards. Expectations come from the official texts, FAQs and rules only.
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

describe("OP05-014 Pell", () => {
  const theirs = [`a:${C3}`, `b:${C4}!`];
  it("takes 2000 from an opposing Character for the turn", () => {
    const g = set({ mine: ["p:OP05-014", `m:${C3}`], theirs, don: { on: { p: 1 } } });
    attack(g, "p", FOE);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(pw(g, "a", "p2")).toBe(3000);
    settle(g);
    expect(pw(g, "a", "p2")).toBe(3000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("may choose nobody", () => {
    const g = set({ mine: ["p:OP05-014"], theirs, don: { on: { p: 1 } } });
    attack(g, "p", FOE);
    decline(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([5000, 6000]);
  });
  it("needs a DON!! on itself", () => {
    const g = set({ mine: ["p:OP05-014", `m:${C3}`], theirs, don: { active: 3, leader: 1, on: { m: 1 } } });
    attack(g, "p", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP05-016 Morley", () => {
  const wall = ["b:EB01-017", "c:EB03-019"];
  it("stops every Blocker for that battle from 7000 power", () => {
    for (const n of [2, 3]) {
      const g = set({ mine: ["m:OP05-016", `x:${C3}`], theirs: wall, don: { on: { m: n } } });
      attack(g, "m", FOE);
      expect([canBlock(g, "b"), canBlock(g, "c")]).toEqual([false, false]);
      settle(g);
      expect(life(g, "p2")).toHaveLength(2);
      attack(g, "x", FOE);
      expect(canBlock(g, "b")).toBe(true);
    }
  });
  it("does nothing at 6000", () => {
    const g = set({ mine: ["m:OP05-016"], theirs: wall, don: { on: { m: 1 } } });
    attack(g, "m", FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  for (const number of ["OP05-016", "OP05-017"])
    it(`[Trigger] of ${number} trashes a card to play it under a two-colour Leader`, () => {
      const g = hit(number, { lead: MULTI, hand: ["h:FIX-001", "i:FIX-001"] });
      trigger(g);
      accept(g);
      take(g, "i");
      expect(board(g, "p1")).toEqual(["t"]);
      expect(isRested(g, "p1", "t")).toBe(false);
      expect(trash(g, "p1")).toEqual(["i"]);
      expect(active(g, "p1")).toBe(10);
      const no = hit(number, { lead: MULTI, hand: ["h:FIX-001"] });
      no.play({ type: "resolve-trigger", optionId: "skip" });
      expect(hand(no, "p1")).toEqual(["h", "t"]);
    });
  for (const number of ["OP05-016", "OP05-017"])
    it(`[Trigger] of ${number} plays nothing with one colour or an empty hand`, () => {
      const g = hit(number, { hand: ["h:FIX-001"] });
      if (canTrigger(g)) trigger(g);
      finishYes(g);
      expect(board(g, "p1")).toEqual([]);
      const h = hit(number, { lead: MULTI });
      if (canTrigger(h)) trigger(h);
      finishYes(h);
      expect(board(h, "p1")).toEqual([]);
    });
});

describe("OP05-017 Lindbergh", () => {
  const theirs = [`a:${P3}`, `b:${C2}`, `c:${base}!`];
  it("K.O.s a Character of 3000 or less from 7000 power", () => {
    const g = set({ mine: ["l:OP05-017", `m:${base}`], theirs, don: { on: { l: 2 } } });
    attack(g, "l", FOE);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("may choose nobody and does nothing at 6000", () => {
    const g = set({ mine: ["l:OP05-017"], theirs, don: { on: { l: 2 } } });
    attack(g, "l", FOE);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
    const h = set({ mine: ["l:OP05-017"], theirs, don: { on: { l: 1 } } });
    attack(h, "l", FOE);
    expect(offers(h)).toEqual([]);
  });
  it("looks at the power of the moment, on both sides", () => {
    const g = set({ mine: ["p:OP05-014", "l:OP05-017"], theirs: [`d:${C3}`, `e:${C4}`], don: { on: { p: 1, l: 2 } } });
    attack(g, "p", FOE);
    take(g, "d");
    settle(g);
    attack(g, "l", FOE);
    expect(targets(g)).toEqual(["d"]);
  });
});

describe("OP05-018 Emporio Energy Hormone", () => {
  const inHands = ["e:OP05-018", "r:EB05-041", "h:OP05-012", "k:OP09-113", "x:FIX-001", "v:OP05-020"];
  it("[Counter] gives 3000 for the battle, then plays a Revolutionary Army Character of 5000 or less", () => {
    const g = set({ turn: "p2", hand: inHands, mine: [`m:${base}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, ME);
    expect(defense(g)).toBe(8000);
    expect(targets(g)).toEqual(["h", "r"]);
    take(g, "h");
    expect(board(g, "p1")).toEqual(["m", "h"]);
    expect(isRested(g, "p1", "h")).toBe(false);
    expect(active(g, "p1")).toBe(7);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] may choose neither, and can boost a card outside the battle", () => {
    const g = set({ turn: "p2", hand: inHands, mine: [`m:${base}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    take(g, "m");
    expect([defense(g), pw(g, "m")]).toEqual([5000, 5000]);
    decline(g);
    expect(board(g, "p1")).toEqual(["m"]);
    const h = set({ turn: "p2", hand: inHands });
    attack(h, FOE, ME);
    toCounter(h);
    counterEvent(h, "e");
    decline(h);
    take(h, "r");
    expect(board(h, "p1")).toEqual(["r"]);
    expect(defense(h)).toBe(5000);
  });
  it("needs three active DON!! and is no [Main] Event", () => {
    const g = set({ turn: "p2", hand: inHands, don: { active: 2, rested: 5 } });
    attack(g, FOE, ME);
    toCounter(g);
    expect(canCounter(g, "e")).toBe(false);
    expect(canPlay(set({ hand: inHands }), "e")).toBe(false);
  });
  it("[Trigger] plays one, or none", () => {
    const g = hit("OP05-018", { hand: inHands });
    expect(triggerTargets(g)).toEqual(["h", "r"]);
    triggerOn(g, "r");
    expect(board(g, "p1")).toEqual(["r"]);
    expect(active(g, "p1")).toBe(10);
    const h = hit("OP05-018", { hand: inHands });
    trigger(h);
    decline(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP05-020 Four Thousand-Brick Fist", () => {
  const theirs = [`a:${base}`, `b:${P3}`];
  it("gives 2000 this turn, then K.O.s a Character of 2000 or less", () => {
    const g = set({ hand: ["e:OP05-020"], mine: [`m:${base}`], theirs });
    play(g, "e");
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, ME);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    expect([pw(g, ME), active(g, "p1")]).toEqual([7000, 8]);
    beat(g, ME, FOE);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("may choose only one half", () => {
    const g = set({ hand: ["e:OP05-020"], mine: [`m:${base}`], theirs });
    play(g, "e");
    decline(g);
    take(g, "a");
    expect([pw(g, ME), pw(g, "m")]).toEqual([5000, 2000]);
    expect(board(g, "p2")).toEqual(["b"]);
    const h = set({ hand: ["e:OP05-020"], mine: [`m:${base}`], theirs });
    play(h, "e");
    take(h, "m");
    decline(h);
    expect(pw(h, "m")).toBe(4000);
    expect(board(h, "p2")).toEqual(["a", "b"]);
  });
  it("[Trigger] gives 1000 this turn, or nothing", () => {
    const g = hit("OP05-020", { mine: [`m:${base}`] });
    expect(triggerTargets(g)).toEqual(["m", ME].sort());
    triggerOn(g, ME);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
    const h = hit("OP05-020", { mine: [`m:${base}`] });
    trigger(h);
    decline(h);
    expect([pw(h, ME), pw(h, "m")]).toEqual([5000, 2000]);
  });
  it("K.O.s by the power of the moment", () => {
    const g = set({ hand: ["e:OP05-020"], mine: ["p:OP05-014"], theirs: [`a:${C2}`, `b:${C2}`], don: { active: 2, on: { p: 1 } } });
    attack(g, "p", FOE);
    take(g, "a");
    settle(g);
    play(g, "e");
    decline(g);
    expect(targets(g)).toEqual(["a"]);
  });
});

describe("OP05-023 Vergo", () => {
  const theirs = [`a:${C3}!`, `b:${C4}!`, `c:${C2}`];
  it("K.O.s a rested opposing Character of cost 3 or less, or none", () => {
    const g = set({ mine: ["v:OP05-023", `m:${base}!`], theirs, don: { on: { v: 1 } } });
    attack(g, "v", FOE);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    const h = set({ mine: ["v:OP05-023"], theirs, don: { on: { v: 1 } } });
    attack(h, "v", FOE);
    decline(h);
    expect(board(h, "p2")).toHaveLength(3);
  });
  it("needs its DON!!", () => {
    const g = set({ mine: ["v:OP05-023"], theirs, don: { active: 2, leader: 1 } });
    attack(g, "v", FOE);
    expect(offers(g)).toEqual([]);
  });
  it("counts the cost of the moment", () => {
    const g = set({ hand: [`t:${TSURU}`], mine: ["v:OP05-023"], theirs: [`f:${C7}!`, `s:${BIG}!`], don: { active: 3, on: { v: 1 } } });
    cheaper(g, "f");
    attack(g, "v", FOE);
    expect(targets(g)).toEqual(["f"]);
  });
});

describe("OP05-024 Kuween", () => {
  it("blocks while active", () => blocks("OP05-024"));
});

describe("OP05-025 Gladius", () => {
  const theirs = [`a:${C3}`, `b:${C4}`];
  it("rests to rest an opposing Character of cost 3 or less, even just played", () => {
    const g = set({ mine: ["g:OP05-025*", `m:${base}`], theirs });
    activate(g, "g");
    accept(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p1", "g"), isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, true, false]);
    expect(canActivate(g, "g")).toBe(false);
  });
  it("may choose nobody, and cannot be used rested", () => {
    const g = set({ mine: ["g:OP05-025"], theirs });
    activate(g, "g");
    accept(g);
    decline(g);
    expect([isRested(g, "p1", "g"), isRested(g, "p2", "a")]).toEqual([true, false]);
    expect(canActivate(set({ mine: ["g:OP05-025!"], theirs }), "g")).toBe(false);
  });
  it("counts the cost of the moment", () => {
    const g = set({ hand: [`t:${TSURU}`], mine: ["g:OP05-025"], theirs: [`f:${C7}`, `s:${BIG}`] });
    cheaper(g, "f");
    activate(g, "g");
    accept(g);
    expect(targets(g)).toEqual(["f"]);
  });
});

describe("OP05-026 Sarquiss", () => {
  const mine = ["s:OP05-026", `a:${C3}`, `b:${C2}`, `c:${C4}!`, `d:${C5}`];
  it("rests a Character of cost 3 or more to stand up, once a turn", () => {
    const g = set({ mine, theirs: [`f:${C3}`], don: { on: { s: 1 } } });
    attack(g, "s", FOE);
    accept(g);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect([isRested(g, "p1", "s"), isRested(g, "p1", "a")]).toEqual([false, true]);
    settle(g);
    attack(g, "s", FOE);
    expect(offers(g)).toEqual([]);
    expect(isRested(g, "p1", "s")).toBe(true);
  });
  it("may be refused", () => {
    const g = set({ mine, don: { on: { s: 1 } } });
    attack(g, "s", FOE);
    decline(g);
    expect([isRested(g, "p1", "s"), isRested(g, "p1", "a"), isRested(g, "p1", "d")]).toEqual([true, false, false]);
  });
  it("needs its DON!! and somebody to rest", () => {
    const g = set({ mine, don: { active: 3 } });
    attack(g, "s", FOE);
    expect(offers(g)).toEqual([]);
    const h = set({ mine: ["s:OP05-026", `b:${C2}`, `c:${C4}!`], don: { on: { s: 1 } } });
    attack(h, "s", FOE);
    finishYes(h);
    expect([isRested(h, "p1", "s"), isRested(h, "p1", "b")]).toEqual([true, false]);
  });
});

describe("OP05-027 Trafalgar Law", () => {
  const theirs = [`a:${C3}`, `b:${C4}`];
  it("leaves for the trash to rest a Character of cost 3 or less, even rested or just played", () => {
    for (const mark of ["*", "!"]) {
      const g = set({ mine: [`l:OP05-027${mark}`, `m:${base}`], theirs });
      activate(g, "l");
      accept(g);
      expect(targets(g)).toEqual(["a"]);
      take(g, "a");
      expect(trash(g, "p1")).toEqual(["l"]);
      expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
    }
  });
  it("may choose nobody", () => {
    const g = set({ mine: ["l:OP05-027"], theirs });
    activate(g, "l");
    accept(g);
    decline(g);
    expect(trash(g, "p1")).toEqual(["l"]);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("counts the cost of the moment", () => {
    const g = set({ hand: [`t:${TSURU}`], mine: ["l:OP05-027"], theirs: [`f:${C7}`, `s:${BIG}`] });
    cheaper(g, "f");
    activate(g, "l");
    accept(g);
    expect(targets(g)).toEqual(["f"]);
  });
});

describe("OP05-028 Donquixote Doflamingo", () => {
  const theirs = [`a:${C2}!`, `b:${C3}!`, `c:${base}`];
  it("leaves for the trash to K.O. a rested Character of cost 2 or less, or none", () => {
    const g = set({ mine: ["d:OP05-028", `m:${base}!`], theirs });
    activate(g, "d");
    accept(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([trash(g, "p1"), trash(g, "p2")]).toEqual([["d"], ["a"]]);
    const h = set({ mine: ["d:OP05-028"], theirs });
    activate(h, "d");
    accept(h);
    decline(h);
    expect([trash(h, "p1"), trash(h, "p2")]).toEqual([["d"], []]);
  });
  it("counts the cost of the moment", () => {
    const g = set({ hand: [`t:${TSURU}`], mine: ["d:OP05-028"], theirs: [`f:${C6}!`, `s:${C7}!`] });
    cheaper(g, "f");
    activate(g, "d");
    accept(g);
    expect(targets(g)).toEqual(["f"]);
  });
  it("can be used with nobody to K.O.", () => {
    const g = set({ mine: ["d:OP05-028"], theirs: [`c:${base}`] });
    expect(canActivate(g, "d")).toBe(true);
  });
});

describe("OP05-029 Donquixote Doflamingo", () => {
  const theirs = [`a:${C6}`, `b:${C7}`, `c:${P3}`, `e:${C3}`];
  it("rests a DON!! to rest a Character of cost 6 or less when the opponent attacks, once a turn", () => {
    const g = set({ turn: "p2", mine: ["d:OP05-029", `m:${base}`], theirs });
    attack(g, FOE, ME);
    accept(g);
    expect(targets(g)).toEqual(["a", "c", "e"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), active(g, "p1"), rested(g, "p1")]).toEqual([true, 9, 1]);
    settle(g);
    attack(g, "e", ME);
    expect(offers(g)).toEqual([]);
    settle(g);
    untilTurn(g, 14);
    attack(g, FOE, ME);
    expect(offers(g)).not.toEqual([]);
  });
  it("a refusal keeps it for the next attack", () => {
    const g = set({ turn: "p2", mine: ["d:OP05-029"], theirs });
    attack(g, FOE, ME);
    decline(g);
    settle(g);
    expect(active(g, "p1")).toBe(10);
    attack(g, "e", ME);
    accept(g);
    take(g, "c");
    expect(isRested(g, "p2", "c")).toBe(true);
  });
  it("needs an active DON!!, and is silent on its own attacks", () => {
    const g = set({ turn: "p2", mine: ["d:OP05-029"], theirs, don: { rested: 3, leader: 1 } });
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
    const h = set({ mine: ["d:OP05-029"], theirs });
    attack(h, "d", FOE);
    expect(offers(h)).toEqual([]);
  });
  it("works while rested", () => {
    const g = set({ turn: "p2", mine: ["d:OP05-029!"], theirs });
    attack(g, FOE, "d");
    accept(g);
    expect(targets(g)).toContain("a");
  });
});

describe("OP05-030 Donquixote Rosinante", () => {
  const R = "OP05-030";
  it("blocks while active", () => blocks(R));
  it("goes to the trash to save a rested Character from a battle", () => {
    const g = set({ turn: "p2", mine: [`r:${R}!`, `c:${C3}!`], theirs: [`f:${C5}`] });
    attack(g, "f", "c");
    untilSave(g);
    save(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["c"], ["r"]]);
    expect(isRested(g, "p1", "c")).toBe(true);
  });
  it("may let it go", () => {
    const g = set({ turn: "p2", mine: [`r:${R}`, `c:${C3}!`], theirs: [`f:${C5}`] });
    attack(g, "f", "c");
    untilSave(g);
    expect(saver(g)).toBeDefined();
    decline(g);
    settle(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["r"], ["c"]]);
  });
  it("saves from effects, but only a rested Character", () => {
    const mine = [`r:${R}`, `c:${C3}!`, `d:${C3}`];
    const g = set({ turn: "p2", mine, foeHand: [`k:${KOE}`] });
    play(g, "k");
    take(g, "c");
    save(g);
    expect(board(g, "p1")).toEqual(["c", "d"]);
    const h = set({ turn: "p2", mine, foeHand: [`k:${KOE}`] });
    play(h, "k");
    take(h, "d");
    expect(offers(h)).toEqual([]);
    expect(trash(h, "p1")).toEqual(["d"]);
  });
  it("saves two rested Characters K.O.'d together", () => {
    const g = set({ turn: "p2", mine: [`r:${R}!`, `a:${C3}!`, `b:${C4}!`, `c:${C5}`], theirs: ["k:OP08-119"] });
    attack(g, "k", ME);
    accept(g);
    choose(g);
    for (let i = 0; i < 12 && g.player === "p2" && offers(g).length > 0 && !saver(g); i += 1) take(g, targets(g)[0] ?? "done");
    save(g);
    expect(board(g, "p1")).toEqual(["a", "b"]);
    expect([...trash(g, "p1")].sort()).toEqual(["c", "r"]);
  });
  it("does nothing in its own turn", () => {
    const g = set({ mine: [`r:${R}`, `c:${C3}`], foeHand: ["m:OP05-039"] });
    attack(g, "c", FOE);
    toCounter(g);
    counterEvent(g, "m");
    take(g, FOE);
    take(g, "c");
    expect(saver(g)).toBeUndefined();
    expect(trash(g, "p1")).toEqual(["c"]);
  });
  it("does not help against a return to the hand", () => {
    const g = set({ turn: "p2", mine: [`r:${R}`, `c:${C3}!`], foeHand: [`h:${HAND}`] });
    play(g, "h");
    take(g, "c");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["c"]);
  });
});

describe("OP05-031 Buffalo", () => {
  it("stands up a rested Character of cost 1, itself counted among the two", () => {
    const g = set({ mine: ["b:OP05-031", `a:${base}!`, `c:${base}`, `f:${C2}`], theirs: [`x:${base}!`] });
    attack(g, "b", FOE);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p1", "a"), isRested(g, "p1", "b")]).toEqual([false, true]);
  });
  it("may choose nobody, and never a cost 2", () => {
    const g = set({ mine: ["b:OP05-031", `a:${base}!`, `f:${C2}!`], theirs: [] });
    attack(g, "b", FOE);
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("finds nobody when it is the only rested one", () => {
    const g = set({ mine: ["b:OP05-031", `a:${base}`], theirs: [`x:${base}!`], tired: true });
    attack(g, "b", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP05-032 Pica", () => {
  const P = "OP05-032";
  it("rests a DON!! at the end of its turn to stand up", () => {
    const g = set({ mine: [`p:${P}!`] });
    g.pass();
    accept(g);
    expect(isRested(g, "p1", "p")).toBe(false);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
    expect(g.state.turn).toBe(12);
  });
  it("may stay down, and does without active DON!!", () => {
    const g = set({ mine: [`p:${P}!`] });
    g.pass();
    decline(g);
    expect([isRested(g, "p1", "p"), active(g, "p1")]).toEqual([true, 10]);
    const h = set({ mine: [`p:${P}!`], don: { rested: 4 } });
    h.pass();
    expect(h.state.turn).toBe(12);
    expect(isRested(h, "p1", "p")).toBe(true);
  });
  it("does not stand up at the end of the opposing turn", () => {
    const g = set({ turn: "p2", mine: [`p:${P}!`], don: { active: 5 } });
    g.pass();
    expect(g.state.turn).toBe(13);
    expect(active(g, "p1")).toBe(7);
  });
  it("rests another Character of cost 3 or more to survive, once a turn", () => {
    const g = set({ turn: "p2", mine: [`p:${P}!`, `a:${C2}`, `b:${C3}`, `c:${C4}`, `d:${P}`], theirs: [`f:${C5}`, `h:${C5}`] });
    attack(g, "f", "p");
    untilSave(g);
    save(g);
    expect(targets(g)).toEqual(["b", "c"]);
    take(g, "b");
    expect([isRested(g, "p1", "b"), isRested(g, "p1", "c"), isRested(g, "p1", "d")]).toEqual([true, false, false]);
    expect(board(g, "p1")).toContain("p");
    attack(g, "h", "p");
    settle(g);
    expect(trash(g, "p1")).toEqual(["p"]);
  });
  it("may be let go", () => {
    const g = set({ turn: "p2", mine: [`p:${P}!`, `b:${C3}`], theirs: [`f:${C5}`] });
    attack(g, "f", "p");
    settle(g);
    expect(trash(g, "p1")).toEqual(["p"]);
    expect(isRested(g, "p1", "b")).toBe(false);
  });
  it("finds no help in rested, cheap or other Pica cards", () => {
    const g = set({ turn: "p2", mine: [`p:${P}!`, `a:${C2}`, `b:${C3}!`, `d:${P}`], theirs: [`f:${C5}`] });
    attack(g, "f", "p");
    untilSave(g);
    expect(saver(g)).toBeUndefined();
    expect(trash(g, "p1")).toEqual(["p"]);
  });
  it("survives an effect, resting even a Character K.O.'d with it", () => {
    const g = set({ turn: "p2", mine: [`p:${P}`, `b:${C3}`], foeHand: [`k:${KOE}`] });
    play(g, "k");
    take(g, "p");
    save(g);
    choose(g, "b");
    expect([board(g, "p1"), isRested(g, "p1", "b")]).toEqual([["p", "b"], true]);
    const h = set({ turn: "p2", mine: [`b:${C3}`, `p:${P}`], theirs: ["k:OP08-119"] });
    attack(h, "k", ME);
    accept(h);
    for (let i = 0; i < 12 && h.player === "p2" && offers(h).length > 0 && !saver(h); i += 1) take(h, targets(h)[0] ?? "done");
    save(h);
    choose(h, "b");
    expect(board(h, "p1")).toEqual(["p"]);
    expect(trash(h, "p1")).toEqual(["b"]);
  });
  it("can be saved again in another turn", () => {
    const g = set({ turn: "p2", mine: [`p:${P}!`, `b:${C3}`], theirs: [`f:${C5}`], don: {} });
    const saved = () => {
      attack(g, "f", "p");
      untilSave(g);
      save(g);
      choose(g, "b");
      settle(g);
      expect(board(g, "p1")).toContain("p");
    };
    saved();
    untilTurn(g, 13);
    beat(g, "p", FOE);
    untilTurn(g, 14);
    saved();
  });
});

describe("OP05-033 Baby 5", () => {
  const inHands = ["a:OP12-111", "b:OP12-110", "c:OP05-033", "x:FIX-001", "e:OP05-039"];
  it("rests a DON!! and itself to play a Donquixote Pirates Character of cost 2 or less", () => {
    const g = set({ mine: ["y:OP05-033*"], hand: inHands });
    activate(g, "y");
    accept(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["y", "a"]);
    expect([isRested(g, "p1", "y"), isRested(g, "p1", "a"), active(g, "p1"), rested(g, "p1")]).toEqual([true, false, 9, 1]);
  });
  it("may play none", () => {
    const g = set({ mine: ["y:OP05-033"], hand: inHands });
    activate(g, "y");
    accept(g);
    decline(g);
    expect(board(g, "p1")).toEqual(["y"]);
    expect([isRested(g, "p1", "y"), active(g, "p1")]).toEqual([true, 9]);
  });
  for (const number of ["OP05-033", "OP05-034"])
    it(`${number} needs an active DON!! and to be active`, () => {
      expect(canActivate(set({ mine: [`y:${number}`], hand: inHands, don: { rested: 3 } }), "y")).toBe(false);
      expect(canActivate(set({ mine: [`y:${number}!`], hand: inHands }), "y")).toBe(false);
      expect(canActivate(set({ mine: [`y:${number}`], hand: inHands, don: { active: 1 } }), "y")).toBe(true);
    });
});

describe("OP05-034 Baby 5", () => {
  const top5 = ["a:OP12-110", "b:FIX-001", "c:OP05-039", "d:OP05-026", "e:OP05-040", "f:OP12-111"];
  it("finds one Donquixote Pirates card of any kind among five and orders the rest at the bottom", () => {
    const g = set({ mine: ["y:OP05-034"], top: top5 });
    const n = deck(g, "p1").length;
    activate(g, "y");
    accept(g);
    expect(targets(g)).toEqual(["a", "c", "e"]);
    take(g, "c");
    order(g, 3, 1, 0, 2);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "b", "a", "d"]);
    expect(deck(g, "p1")).toHaveLength(n - 1);
    expect([isRested(g, "p1", "y"), active(g, "p1"), rested(g, "p1")]).toEqual([true, 9, 1]);
  });
  it("may take none", () => {
    const g = set({ mine: ["y:OP05-034"], top: top5 });
    activate(g, "y");
    accept(g);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(sorted(deck(g, "p1").slice(-5))).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("OP05-036 Monet", () => {
  const theirs = [`a:${C4}`, `b:${C5}`, `c:${base}`];
  it("blocks while active", () => blocks("OP05-036"));
  it("rests a Character of cost 4 or less when it blocks", () => {
    const g = set({ turn: "p2", mine: ["m:OP05-036", `x:${base}`], theirs });
    attack(g, FOE, ME);
    block(g, "m");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([true, false]);
  });
  it("may choose nobody, and does nothing when simply attacked", () => {
    const g = set({ turn: "p2", mine: ["m:OP05-036"], theirs });
    attack(g, FOE, ME);
    block(g, "m");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
    const h = set({ turn: "p2", mine: ["m:OP05-036!"], theirs });
    attack(h, FOE, "m");
    expect(offers(h)).toEqual([]);
  });
});

describe("OP05-039 Stick-Stickem Meteora", () => {
  const theirs = [`a:${C3}`, `b:${C4}!`, `c:${base}`, `d:${base}!`];
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP05-039"], mine: [`m:${base}!`], theirs, ...t });
    attack(g, "a", ME);
    toCounter(g);
    return g;
  };
  it("[Counter] gives 4000 for the battle, then K.O.s a rested Character of cost 3 or less", () => {
    const g = go();
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, ME);
    expect(defense(g)).toBe(9000);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "d");
    expect(trash(g, "p2")).toEqual(["d"]);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect([pw(g, ME), active(g, "p1")]).toEqual([5000, 8]);
  });
  it("[Counter] ends the battle when it K.O.s the attacker", () => {
    const g = go();
    counterEvent(g, "e");
    decline(g);
    take(g, "a");
    settle(g);
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(life(g, "p1")).toHaveLength(3);
    expect(canAttack(g, FOE, ME)).toBe(true);
  });
  it("[Counter] may K.O. nobody, costs two and is no [Main]", () => {
    const g = go();
    counterEvent(g, "e");
    take(g, "m");
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
    settle(g);
    expect(life(g, "p1")).toHaveLength(2);
    expect(canCounter(go({ don: { active: 1, rested: 4 } }), "e")).toBe(false);
    expect(canPlay(set({ hand: ["e:OP05-039"], theirs }), "e")).toBe(false);
  });
  it("[Trigger] K.O.s a rested Character of cost 5 or less, or none", () => {
    const t = { theirs: [`a:${C5}!`, `b:${C6}!`, `c:${C5}`] };
    const g = hit("OP05-039", t);
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    const h = hit("OP05-039", t);
    trigger(h);
    decline(h);
    expect(trash(h, "p2")).toEqual([]);
  });
});

describe("OP05-040 Birdcage", () => {
  const DOFFY = "OP14-060";
  const mine = [`a:${C5}!`, `b:${C6}!`];
  const theirs = [`c:${C5}!`, `d:${C6}!`, `e:${base}!`];
  const state = (g: Game) => ["a", "b"].map((id) => isRested(g, "p1", id)).concat(["c", "d", "e"].map((id) => isRested(g, "p2", id)));
  it("keeps Characters of cost 5 or less rested in both Refresh Phases under Doflamingo", () => {
    const g = set({ lead: DOFFY, stage: "OP05-040", mine, theirs, don: { active: 3 } });
    untilTurn(g, 12);
    expect(state(g)).toEqual([true, true, true, false, true]);
    untilTurn(g, 13);
    expect(state(g)).toEqual([true, false, true, false, true]);
    expect(active(g, "p1")).toBe(5);
  });
  it("lets everybody stand up under another Leader, or when it is the opponent who has him", () => {
    for (const foe of ["FIX-LEADER-B", DOFFY]) {
      const g = set({ stage: "OP05-040", foe, mine, theirs, don: { active: 3 } });
      untilTurn(g, 13);
      expect(state(g)).toEqual([false, false, false, false, false]);
    }
  });
  it("K.O.s every rested Character of cost 5 or less at the end of its turn with ten DON!!, whatever the Leader, and leaves", () => {
    const g = set({ stage: "OP05-040", mine: [...mine, `x:${base}`], theirs: [...theirs, `y:${base}`], don: { active: 4, rested: 3, leader: 1, on: { b: 2 } } });
    g.pass();
    finishYes(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["b", "x"], ["d", "y"]]);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "stage"]);
    expect(g.state.players.p1.stage ?? null).toBeNull();
  });
  it("leaves also with nobody to K.O.", () => {
    const g = set({ stage: "OP05-040" });
    g.pass();
    expect(trash(g, "p1")).toEqual(["stage"]);
  });
  it("does nothing with nine DON!!, or at the end of the opposing turn", () => {
    const g = set({ stage: "OP05-040", mine, theirs, don: { active: 9 } });
    g.pass();
    expect([trash(g, "p1"), trash(g, "p2")]).toEqual([[], []]);
    const h = set({ turn: "p2", stage: "OP05-040", mine, theirs });
    h.pass();
    expect([trash(h, "p1"), trash(h, "p2")]).toEqual([[], []]);
  });
  it("K.O.s by the cost of the moment", () => {
    const g = set({ stage: "OP05-040", hand: [`t:${TSURU}`], theirs: [`f:${C7}!`, `s:${C7}!`] });
    cheaper(g, "f");
    g.pass();
    expect(board(g, "p2")).toEqual(["s"]);
  });
});

describe("OP05-042 Issho", () => {
  const theirs = [`a:${C7}`, `b:${BIG}`, `c:${base}`];
  it("stops the attacks of a Character of cost 7 or less for one opposing turn", () => {
    const g = set({ hand: ["i:OP05-042"], mine: [`m:${base}`], theirs });
    play(g, "i");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b"), canAttack(g, "c"), canAttack(g, FOE)]).toEqual([false, true, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("may choose nobody", () => {
    const g = set({ hand: ["i:OP05-042"], theirs });
    play(g, "i");
    decline(g);
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("still lets the Character block", () => {
    const g = set({ hand: ["i:OP05-042"], mine: [`m:${C3}`], theirs: ["w:EB03-019"] });
    play(g, "i");
    take(g, "w");
    attack(g, "m", FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("counts the cost of the moment", () => {
    const g = set({ hand: [`t:${TSURU}`, "i:OP05-042"], theirs: [`f:${BIG}`, `s:${BIG}`] });
    cheaper(g, "f");
    play(g, "i");
    expect(targets(g)).toEqual(["f"]);
  });
});

describe("OP05-043 Ulti", () => {
  const three = ["a:OP12-110", "b:FIX-001", "c:OP05-039", "d:OP05-026"];
  it("takes any one of three under a two-colour Leader, the rest above or below", () => {
    const g = set({ lead: MULTI, hand: ["u:OP05-043"], top: three });
    play(g, "u");
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "b");
    stack(g, "bottom", 1, 0);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(deck(g, "p1").slice(-2)).toEqual(["c", "a"]);
    const h = set({ lead: MULTI, hand: ["u:OP05-043"], top: three });
    play(h, "u");
    take(h, "a");
    stack(h, "top", 0, 1);
    expect(sorted(deck(h, "p1").slice(0, 2))).toEqual(["b", "c"]);
    expect(deck(h, "p1")[2]).toBe("d");
  });
  it("may take none", () => {
    const g = set({ lead: MULTI, hand: ["u:OP05-043"], top: three });
    play(g, "u");
    decline(g);
    stack(g, "bottom", 2, 0, 1);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-3)).toEqual(["c", "a", "b"]);
  });
  it("does nothing under one colour", () => {
    const g = set({ hand: ["u:OP05-043"], top: three });
    play(g, "u");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1").slice(0, 3)).toEqual(["a", "b", "c"]);
  });
});

describe("OP05-045 Stainless", () => {
  const mine = ["s:OP05-045*", `a:${C2}`, `b:${C3}`];
  const theirs = [`c:${C2}`, `d:${C3}`, `e:${base}!`];
  const inHands = ["h:FIX-001", "i:FIX-001"];
  it("trashes a card and rests to send a Character of cost 2 or less, of either side, under its owner's deck", () => {
    for (const [id, p] of [["c", "p2"], ["a", "p1"]] as const) {
      const g = set({ mine, theirs, hand: inHands });
      activate(g, "s");
      accept(g);
      choose(g, "i");
      expect(targets(g)).toEqual(["a", "c", "e"]);
      take(g, id);
      expect(deck(g, p).at(-1)).toBe(id);
      expect(board(g, p)).not.toContain(id);
      expect([trash(g, "p1"), hand(g, "p1"), isRested(g, "p1", "s")]).toEqual([["i"], ["h"], true]);
    }
  });
  it("may choose nobody", () => {
    const g = set({ mine, theirs, hand: inHands });
    activate(g, "s");
    accept(g);
    choose(g, "h");
    decline(g);
    expect([board(g, "p1").length, board(g, "p2").length, trash(g, "p1")]).toEqual([3, 3, ["h"]]);
  });
  it("needs a card in hand and to be active", () => {
    expect(canActivate(set({ mine, theirs }), "s")).toBe(false);
    expect(canActivate(set({ mine: ["s:OP05-045!"], theirs, hand: inHands }), "s")).toBe(false);
  });
  it("counts the cost of the moment", () => {
    const g = set({ hand: [`t:${TSURU}`, "h:FIX-001"], mine: ["s:OP05-045"], theirs: [`f:${C6}`, `z:${C7}`] });
    cheaper(g, "f");
    activate(g, "s");
    accept(g);
    choose(g, "h");
    expect(targets(g)).toEqual(["f"]);
  });
});

describe("OP05-046 Dalmatian", () => {
  it("draws one and puts any one card under the deck when K.O.'d in battle", () => {
    const g = set({ turn: "p2", mine: ["d:OP05-046!"], theirs: [`f:${C5}`], hand: ["h:FIX-001"] });
    attack(g, "f", "d");
    for (let i = 0; i < 6 && offers(g).length === 0 && g.state.phase !== "main"; i += 1) g.pass();
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["h", top()].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([hand(g, "p1"), deck(g, "p1").at(-1), trash(g, "p1")]).toEqual([[top()], "h", ["d"]]);
  });
  it("does it when K.O.'d by an effect, even with an empty hand", () => {
    const g = set({ turn: "p2", mine: ["d:OP05-046"], foeHand: [`k:${KOE}`] });
    play(g, "k");
    take(g, "d");
    choose(g, top());
    expect([hand(g, "p1"), deck(g, "p1").at(-1), deck(g, "p1").length]).toEqual([[], top(), 20]);
  });
  it("does nothing when it returns to the hand", () => {
    const g = set({ turn: "p2", mine: ["d:OP05-046"], foeHand: [`k:${HAND}`] });
    play(g, "k");
    take(g, "d");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["d"]);
  });
});

describe("OP05-047 Basil Hawkins", () => {
  const go = (n: number, t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["b:OP05-047"], hand: same(n, "h"), ...t });
    attack(g, FOE, ME);
    block(g, "b");
    return g;
  };
  /** Should the engine ask who gains the power, it is Hawkins. */
  const himself = (g: Game) => choose(g, ...targets(g).filter((o) => o === "b"));
  it("gives the 1000 to itself, without a choice", () => {
    const g = go(3);
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(6000);
  });
  it("draws and gains 1000 for the battle with three cards or fewer", () => {
    for (const n of [3, 0]) {
      const g = go(n);
      himself(g);
      expect(inHand(g)).toBe(n + 1);
      expect(defense(g)).toBe(6000);
      settle(g);
      expect(board(g, "p1")).toEqual(["b"]);
      expect(pw(g, "b")).toBe(5000);
      expect(life(g, "p1")).toHaveLength(3);
    }
  });
  it("gets neither with four", () => {
    const g = go(4);
    expect(offers(g)).toEqual([]);
    expect([inHand(g), defense(g)]).toEqual([4, 5000]);
    settle(g);
    expect(trash(g, "p1")).toEqual(["b"]);
  });
  it("is not looked at again when the hand shrinks in the Counter Step", () => {
    const g = go(3, { hand: [...same(3, "h"), "e:OP05-039"], don: { active: 2 } });
    toCounter(g);
    counterEvent(g, "e");
    finish(g);
    expect([inHand(g), defense(g)]).toEqual([3, 5000]);
  });
  it("does nothing when attacked directly, and cannot block rested", () => {
    const g = set({ turn: "p2", mine: ["b:OP05-047!"] });
    attack(g, FOE, "b");
    expect(canBlock(g, "b")).toBe(false);
    expect([inHand(g), defense(g)]).toEqual([0, 5000]);
  });
});

describe("OP05-048 Bastille", () => {
  const board2 = { mine: ["s:OP05-048", `a:${C2}`, `b:${C3}`], theirs: [`c:${C2}`, `d:${C3}`, `e:${base}!`] };
  it("puts a Character of cost 2 or less, of either side, under its owner's deck", () => {
    for (const [id, p] of [["c", "p2"], ["a", "p1"]] as const) {
      const g = set({ ...board2, don: { on: { s: 1 } } });
      attack(g, "s", FOE);
      expect(targets(g)).toEqual(["a", "c", "e"]);
      take(g, id);
      expect(deck(g, p).at(-1)).toBe(id);
      expect(board(g, p)).not.toContain(id);
    }
  });
  it("may choose nobody and needs its DON!!", () => {
    const g = set({ ...board2, don: { on: { s: 1 } } });
    attack(g, "s", FOE);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
    const h = set({ ...board2, don: { active: 1, leader: 1, on: { a: 1 } } });
    attack(h, "s", FOE);
    expect(offers(h)).toEqual([]);
  });
  it("ends the battle when it removes the attacked Character", () => {
    const g = set({ ...board2, don: { on: { s: 1 } } });
    attack(g, "s", "e");
    take(g, "e");
    settle(g);
    expect([deck(g, "p2").at(-1), trash(g, "p2")]).toEqual(["e", []]);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("counts the cost of the moment", () => {
    const g = set({ hand: [`t:${TSURU}`], mine: ["s:OP05-048"], theirs: [`f:${C6}`, `z:${C7}`], don: { active: 3, on: { s: 1 } } });
    cheaper(g, "f");
    attack(g, "s", FOE);
    expect(targets(g).filter((o) => o !== "t")).toEqual(["f"]);
  });
});

describe("OP05-049 Haccha", () => {
  const board2 = { mine: ["s:OP05-049", `a:${C3}`, `b:${C4}`], theirs: [`c:${C3}`, `d:${C4}`] };
  it("returns a Character of cost 3 or less, of either side, to its owner's hand", () => {
    const g = set({ ...board2, don: { on: { s: 1 } } });
    attack(g, "s", FOE);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "c");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["c"], ["d"]]);
    const h = set({ ...board2, don: { on: { s: 1, a: 2 } } });
    attack(h, "s", FOE);
    take(h, "a");
    expect([hand(h, "p1"), board(h, "p1"), rested(h, "p1")]).toEqual([["a"], ["s", "b"], 2]);
  });
  it("may choose nobody and needs its DON!!", () => {
    const g = set({ ...board2, don: { on: { s: 1 } } });
    attack(g, "s", FOE);
    decline(g);
    expect([hand(g, "p1"), hand(g, "p2")]).toEqual([[], []]);
    const h = set({ ...board2, don: { active: 2, leader: 1 } });
    attack(h, "s", FOE);
    expect(offers(h)).toEqual([]);
  });
  it("counts the cost of the moment", () => {
    const g = set({ hand: [`t:${TSURU}`], mine: ["s:OP05-049"], theirs: [`f:${C7}`, `z:${BIG}`], don: { active: 3, on: { s: 1 } } });
    cheaper(g, "f");
    attack(g, "s", FOE);
    expect(targets(g).filter((o) => o !== "t")).toEqual(["f"]);
  });
});

describe("OP05-050 Hina", () => {
  it("draws with five other cards in hand or fewer, not with six", () => {
    for (const [n, after] of [[5, 6], [0, 1], [6, 6], [7, 7]] as const) {
      const g = set({ hand: ["x:OP05-050", ...same(n, "h")] });
      play(g, "x");
      expect(inHand(g)).toBe(after);
      expect(offers(g)).toEqual([]);
    }
  });
});

describe("OP05-052 Maynard", () => {
  it("blocks while active", () => blocks("OP05-052"));
});

describe("OP05-053 Mozambia", () => {
  const M = "m:OP05-053";
  it("gains 2000 on a draw in its turn, only once, until the turn ends", () => {
    const g = set({ mine: [M], hand: ["x:OP05-050", "y:OP05-050"] });
    expect(pw(g, "m")).toBe(2000);
    play(g, "x");
    expect(pw(g, "m")).toBe(4000);
    play(g, "y");
    expect(pw(g, "m")).toBe(4000);
    untilTurn(g, 12);
    expect(pw(g, "m")).toBe(2000);
  });
  it("counts two cards of one effect once", () => {
    const g = set({ mine: [M], hand: ["x:OP05-054", "h:FIX-001"] });
    play(g, "x");
    choose(g, "h", top(1));
    expect(pw(g, "m")).toBe(4000);
  });
  it("ignores the Draw Phase, then works again in the new turn", () => {
    const g = set({ mine: [M], hand: ["x:OP05-050", "y:OP05-050"] });
    play(g, "x");
    untilTurn(g, 13);
    expect(pw(g, "m")).toBe(2000);
    play(g, "y");
    expect(pw(g, "m")).toBe(4000);
  });
  it("ignores draws in the opposing turn and those of the opponent", () => {
    const g = set({ turn: "p2", mine: [M, "d:OP05-046"], foeHand: [`k:${KOE}`] });
    play(g, "k");
    take(g, "d");
    choose(g, top());
    expect(pw(g, "m")).toBe(2000);
    const h = set({ mine: [M], theirs: ["d:OP05-046"], hand: [`k:${KOE}`] });
    play(h, "k");
    take(h, "d");
    choose(h, top(1, "p2"));
    expect(trash(h, "p2")).toEqual(["d"]);
    expect(pw(h, "m")).toBe(2000);
  });
  it("ignores a draw made before it came into play, and adding from the deck without drawing", () => {
    const g = set({ hand: ["x:OP05-050", M] });
    play(g, "x");
    play(g, "m");
    expect(pw(g, "m")).toBe(2000);
    const h = set({ mine: [M, "b:OP05-034"], top: ["a:OP12-110"] });
    activate(h, "b");
    accept(h);
    take(h, "a");
    finish(h);
    expect(hand(h, "p1")).toEqual(["a"]);
    expect(pw(h, "m")).toBe(2000);
  });
});

describe("OP05-054 Monkey.D.Garp", () => {
  it("draws two, then puts any two under the deck in the order wanted", () => {
    for (const picks of [["h", top(2)], [top(2), "h"]]) {
      const g = set({ hand: ["x:OP05-054", "h:OP12-110", "i:FIX-001"] });
      play(g, "x");
      expect(targets(g)).toEqual(["h", "i", top(1), top(2)].sort());
      expect(canDecline(g)).toBe(false);
      take(g, picks[0]!);
      take(g, picks[1]!);
      finish(g);
      expect(sorted(hand(g, "p1"))).toEqual(["i", top(1)]);
      expect(sorted(deck(g, "p1").slice(-2))).toEqual(sorted(picks));
      expect(deck(g, "p1")).toHaveLength(20);
    }
  });
  it("puts both drawn cards back with an empty hand", () => {
    const g = set({ hand: ["x:OP05-054"] });
    play(g, "x");
    choose(g, top(1), top(2));
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(deck(g, "p1").slice(-2))).toEqual([top(1), top(2)]);
  });
});

describe("OP05-055 X.Drake", () => {
  const five = ["a:OP12-110", "b:FIX-001", "c:OP05-039", "d:OP05-026", "e:OP05-040", "f:OP12-111"];
  it("blocks while active", () => blocks("OP05-055"));
  it("puts the five cards all above or all below, in the order wanted", () => {
    const g = set({ hand: ["x:OP05-055"], top: five });
    play(g, "x");
    stack(g, "bottom", 4, 2, 0, 1, 3);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-5)).toEqual(["e", "c", "a", "b", "d"]);
    const seen = [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0]].map((o) => {
      const h = set({ hand: ["x:OP05-055"], top: five });
      play(h, "x");
      stack(h, "top", ...o);
      expect(deck(h, "p1")[5]).toBe("f");
      expect(hand(h, "p1")).toEqual([]);
      return deck(h, "p1").slice(0, 5);
    });
    expect(sorted(seen[0]!)).toEqual(["a", "b", "c", "d", "e"]);
    expect(seen[1]).toEqual([...seen[0]!].reverse());
  });
});

describe("OP05-056 X.Barrels", () => {
  it("puts another own Character under the deck to draw", () => {
    const g = set({ hand: ["x:OP05-056"], mine: [`a:${C7}`, `b:${base}!`], theirs: [`c:${base}`], don: { active: 4, on: { a: 1 } } });
    play(g, "x");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([board(g, "p1"), deck(g, "p1").at(-1), hand(g, "p1")]).toEqual([["b", "x"], "a", [top()]]);
    expect(rested(g, "p1")).toBe(3);
  });
  it("may be refused, and is nothing without another Character", () => {
    const g = set({ hand: ["x:OP05-056"], mine: [`a:${C7}`] });
    play(g, "x");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["a", "x"], []]);
    const h = set({ hand: ["x:OP05-056"], theirs: [`c:${base}`] });
    play(h, "x");
    finishYes(h);
    expect([board(h, "p1"), board(h, "p2"), hand(h, "p1")]).toEqual([["x"], ["c"], []]);
  });
});

describe("OP05-058 It's a Waste of Human Life!!", () => {
  const E = "e:OP05-058";
  const field = { mine: [`a:${C3}`, `b:${C4}`], theirs: [`c:${C3}!`, `d:${C4}`] };
  it("puts every Character of cost 3 or less under the decks, on both sides", () => {
    const g = set({ hand: [E], ...field });
    play(g, "e");
    finishYes(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["b"], ["d"]]);
    expect([deck(g, "p1").at(-1), deck(g, "p2").at(-1)]).toEqual(["a", "c"]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("cuts both hands to five, its player first, each choosing", () => {
    const g = set({ hand: [E, ...same(6, "h")], foeHand: same(7, "k") });
    play(g, "e");
    expect(g.player).toBe("p1");
    expect(targets(g)).toHaveLength(6);
    expect(canDecline(g)).toBe(false);
    take(g, "h3");
    expect(g.player).toBe("p2");
    expect(targets(g)).toHaveLength(7);
    take(g, "k6");
    take(g, "k1");
    expect([inHand(g), inHand(g, "p2")]).toEqual([5, 5]);
    expect(sorted(trash(g, "p2"))).toEqual(["k1", "k6"]);
    expect(trash(g, "p1")).toContain("h3");
  });
  it("leaves hands of five or fewer alone", () => {
    const g = set({ hand: [E, ...same(5, "h")], foeHand: same(3, "k") });
    play(g, "e");
    expect(offers(g)).toEqual([]);
    expect([inHand(g), inHand(g, "p2")]).toEqual([5, 3]);
  });
  it("lets each player order the own Characters, the turn player first", () => {
    const g = set({ hand: [E], mine: [`a:${C3}`, `b:${C2}`], theirs: [`c:${C3}`, `d:${C2}`] });
    play(g, "e");
    const asked: PlayerId[] = [];
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1) {
      if (asked.at(-1) !== g.player) asked.push(g.player);
      take(g, offers(g).at(-1)!);
    }
    expect(asked).toEqual(["p1", "p2"]);
  });
  it("[Trigger] takes those of cost 2 or less and no cards from the hands", () => {
    const g = hit("OP05-058", { mine: [`a:${C2}`, `b:${C3}`], theirs: [`c:${base}`, `d:${C3}`], hand: same(7, "h"), foeHand: same(7, "k") });
    trigger(g);
    finishYes(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["b"], ["d"]]);
    expect([deck(g, "p1").at(-1), deck(g, "p2").at(-1)]).toEqual(["a", "c"]);
    expect([inHand(g), inHand(g, "p2")]).toEqual([7, 7]);
  });
});

describe("OP05-059 Let Us Begin the World of Violence!!!", () => {
  const field = { mine: [`a:${C5}`], theirs: [`c:${C5}`, `d:${C6}`] };
  it("draws, then returns a Character of cost 5 or less of either side", () => {
    for (const [id, p] of [["c", "p2"], ["a", "p1"]] as const) {
      const g = set({ lead: MULTI, hand: ["e:OP05-059"], ...field });
      play(g, "e");
      expect(targets(g)).toEqual(["a", "c"]);
      expect(hand(g, "p1")).toEqual([top()]);
      take(g, id);
      expect(hand(g, p)).toContain(id);
    }
  });
  it("may return nobody", () => {
    const g = set({ lead: MULTI, hand: ["e:OP05-059"], ...field });
    play(g, "e");
    decline(g);
    expect([hand(g, "p1"), board(g, "p2")]).toEqual([[top()], ["c", "d"]]);
  });
  it("does nothing at all under one colour", () => {
    const g = set({ hand: ["e:OP05-059"], ...field });
    play(g, "e");
    expect(offers(g)).toEqual([]);
    expect([hand(g, "p1"), board(g, "p2")]).toEqual([[], ["c", "d"]]);
  });
  it("[Trigger] draws two, only with two colours", () => {
    const g = hit("OP05-059", { lead: MULTI });
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    const h = hit("OP05-059");
    if (canTrigger(h)) trigger(h);
    expect(hand(h, "p1").filter((c) => c !== "t")).toEqual([]);
  });
  it("counts the cost of the moment", () => {
    const g = set({ lead: MULTI, hand: [`t:${TSURU}`, "e:OP05-059"], theirs: [`f:${C7}`, `z:${C6}`] });
    cheaper(g, "f");
    play(g, "e");
    expect(targets(g)).toEqual(["f", "t"]);
  });
});

describe("OP05-062 O-Nami", () => {
  const N = "OP05-062";
  const can = (don: Dons, foeDon: Dons = {}, mark = "") => {
    const g = set({ turn: "p2", mine: [`n:${N}${mark}`], don, foeDon: { active: 1, ...foeDon } });
    attack(g, FOE, ME);
    return canBlock(g, "n");
  };
  it("blocks with ten DON!! on the field, rested and given ones included", () => {
    expect(can({ active: 10 })).toBe(true);
    expect(can({ active: 3, rested: 4, leader: 2, on: { n: 1 } })).toBe(true);
    expect(can({ active: 10 }, {}, "!")).toBe(false);
  });
  it("cannot with nine, whatever the opponent has", () => {
    expect(can({ active: 9 }, { active: 10 })).toBe(false);
  });
  it("loses it when a DON!! goes back", () => {
    const g = set({ turn: "p2", mine: [`n:${N}`, "z:OP05-075"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "n") || offers(g).length > 0).toBe(true);
    accept(g);
    choose(g, ...targets(g).slice(0, 1));
    finish(g);
    expect(active(g, "p1")).toBe(9);
    expect(canBlock(g, "n")).toBe(false);
  });
  it("is not a card named Nami", () => {
    const g = set({ hand: ["n:EB02-017"], top: [`o:${N}`, "p:OP01-016"] });
    play(g, "n");
    expect(targets(g)).toEqual(["o"]);
  });
});

describe("OP05-064 Killer", () => {
  const five = ["a:OP05-074", "b:OP05-064", "c:OP05-078", "d:FIX-001", "e:OP09-064", "f:OP05-074"];
  it("finds a Kid Pirates card that is not a Killer among five and orders the rest", () => {
    const g = set({ hand: ["k:OP05-064"], top: five });
    play(g, "k");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "c");
    order(g, 2, 0, 3, 1);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-4)).toEqual(["d", "a", "e", "b"]);
  });
  it("may take none", () => {
    const g = set({ hand: ["k:OP05-064"], top: five });
    play(g, "k");
    decline(g);
    order(g, 4, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-5)).toEqual(["e", "d", "c", "b", "a"]);
  });
});

describe("OP05-069 Trafalgar Law", () => {
  const five = ["a:OP05-071", "b:OP05-069", "c:OP05-077", "d:FIX-001", "e:OP05-074", "f:OP05-071"];
  const go = (mine: Dons, theirs: Dons) => {
    const g = set({ mine: ["l:OP05-069"], theirs: [`o:${C3}`], top: five, don: mine, foeDon: theirs });
    attack(g, "l", FOE);
    return g;
  };
  it("finds a Heart Pirates card among five when the opponent has more DON!!", () => {
    const g = go({ active: 5, rested: 1, on: { l: 1 } }, { active: 5, rested: 1, leader: 1, on: { o: 1 } });
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "b");
    order(g, 1, 3, 2, 0);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-4)).toEqual(["c", "e", "d", "a"]);
  });
  it("may take none", () => {
    const g = go({ active: 1 }, { active: 2 });
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("f");
  });
  it("does nothing with as many DON!! or more", () => {
    for (const n of [7, 6]) {
      const g = go({ active: 5, leader: 1, on: { l: 1 } }, { active: n });
      expect(offers(g)).toEqual([]);
      expect(deck(g, "p1")[0]).toBe("a");
    }
  });
});

describe("OP05-071 Bepo", () => {
  const go = (mine: number, theirs: number) => {
    const g = set({ mine: ["l:OP05-071", `m:${C3}`], theirs: [`o:${C3}`, `q:${C4}!`], don: { active: mine }, foeDon: { rested: theirs } });
    attack(g, "l", FOE);
    return g;
  };
  it("takes 2000 this turn from an opposing Character when the opponent has more DON!!", () => {
    const g = go(6, 7);
    expect(targets(g)).toEqual(["o", "q"]);
    take(g, "q");
    settle(g);
    expect(pw(g, "q", "p2")).toBe(4000);
    untilTurn(g, 12);
    expect(pw(g, "q", "p2")).toBe(6000);
  });
  it("may choose nobody, and does nothing with as many", () => {
    const g = go(6, 7);
    decline(g);
    expect([pw(g, "o", "p2"), pw(g, "q", "p2")]).toEqual([5000, 6000]);
    expect(offers(go(7, 7))).toEqual([]);
    expect(offers(go(8, 7))).toEqual([]);
  });
});

describe("OP05-075 Mr.1(Daz.Bonez)", () => {
  const D = "OP05-075";
  const inHands = ["a:EB01-034", "b:OP05-073", `c:${D}`, "f:OP16-037", "x:FIX-001", "e:EB01-038"];
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`d:${D}`], theirs: [`o:${P3}`], hand: inHands, ...t });
    attack(g, FOE, ME);
    return g;
  };
  const pay = (g: Game) => {
    accept(g);
    for (let i = 0; i < 3 && targets(g).some((o) => /don/i.test(o)); i += 1) take(g, targets(g)[0]!);
  };
  it("returns a DON!! to play a Baroque Works Character of cost 3 or less, once a turn", () => {
    const g = go();
    pay(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["d", "a"]);
    expect([active(g, "p1"), rested(g, "p1"), g.state.players.p1.donDeck.length]).toEqual([9, 0, 1]);
    settle(g);
    attack(g, "o", ME);
    while (offers(g).length > 0) {
      expect(menuOf(g).join()).not.toContain(D);
      decline(g);
    }
  });
  it("a second copy played by it stays silent during the same attack", () => {
    const g = go();
    pay(g);
    take(g, "c");
    expect(offers(g)).toEqual([]);
  });
  it("that second copy speaks in the next attack", () => {
    const g = go();
    pay(g);
    take(g, "c");
    settle(g);
    attack(g, "o", ME);
    expect(offers(g)).toContain("apply");
  });
  it("may be refused, or play nobody after paying", () => {
    const g = go();
    decline(g);
    expect([active(g, "p1"), board(g, "p1")]).toEqual([10, ["d"]]);
    const h = go();
    pay(h);
    decline(h);
    expect([active(h, "p1"), board(h, "p1")]).toEqual([9, ["d"]]);
  });
  it("can pay with a rested or given DON!!, not without any", () => {
    const g = go({ don: { rested: 1 } });
    pay(g);
    take(g, "a");
    expect([rested(g, "p1"), board(g, "p1")]).toEqual([0, ["d", "a"]]);
    const h = go({ don: { leader: 1 } });
    pay(h);
    take(h, "a");
    expect([given(h, ME), board(h, "p1")]).toEqual([0, ["d", "a"]]);
    expect(offers(go({ don: {} }))).toEqual([]);
  });
});
