// Referee tests, group G30: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canDecline, cards, choose, counterEvent, defense, deck, decline, dons, finish, hand, isRested, life, noDefense, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";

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
const KOE = "OP18-115"; // Event: K.O., cost 5 or less
const HAND = "OP09-058"; // Event: to the hand, cost 6 or less
const SH = "EB02-010"; // Straw Hat Crew Leader
const MULTI = "OP05-002"; // two colours

describe("EB01-053 Gastino", () => {
  const theirs = [`a:${C3}`, `b:${C4}`];
  const go = (side: string) => {
    const g = set({ hand: ["g:EB01-053"], mine: [`m:${base}`], theirs });
    play(g, "g");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    take(g, side);
    expect(board(g, "p2")).toEqual(["b"]);
    expect(life(g, "p2")).toHaveLength(4);
    return [life(g, "p2").indexOf("a"), faceUp(g, "p2").indexOf(true), faceUp(g, "p2").filter(Boolean).length];
  };
  it("sends a cost 3 Character to the top or the bottom of the opposing Life, face-up", () => {
    expect(go("top")).toEqual([0, 0, 1]);
    expect(go("bottom")).toEqual([3, 3, 1]);
  });
  it("may choose nobody", () => {
    const g = set({ hand: ["g:EB01-053"], theirs });
    play(g, "g");
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("works on a player without Life", () => {
    const g = set({ hand: ["g:EB01-053"], theirs, foeLife: 0 });
    play(g, "g");
    take(g, "a");
    if (offers(g).length > 0) take(g, "top");
    expect(life(g, "p2")).toEqual(["a"]);
  });
  it("[Trigger] takes 3000 from two opposing cards, the Leader included, this turn", () => {
    const g = hit("EB01-053", { mine: [`m:${base}`], theirs });
    trigger(g);
    expect(targets(g)).toEqual(["a", "b", FOE]);
    take(g, FOE);
    take(g, "b");
    expect(offers(g)).toEqual([]);
    expect([pw(g, FOE, "p2"), pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([2000, 5000, 3000]);
    untilTurn(g, 13);
    expect([pw(g, FOE, "p2"), pw(g, "b", "p2")]).toEqual([5000, 6000]);
  });
  it("[Trigger] may stop at one or none", () => {
    const g = hit("EB01-053", { theirs });
    trigger(g);
    take(g, "a");
    decline(g);
    expect([pw(g, FOE, "p2"), pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([5000, 2000, 6000]);
  });
});

describe("EB01-054 Gan.Fall", () => {
  const theirs = [`a:${C3}`, `b:${C4}`];
  it("K.O.s a cost 3 Character when the opponent has one Life card or none", () => {
    for (const foeLife of [1, 0]) {
      const g = set({ hand: ["g:EB01-054"], mine: [`m:${base}`], theirs, foeLife });
      play(g, "g");
      expect(targets(g)).toEqual(["a"]);
      take(g, "a");
      expect(trash(g, "p2")).toEqual(["a"]);
    }
  });
  it("may choose nobody", () => {
    const g = set({ hand: ["g:EB01-054"], theirs, foeLife: 1 });
    play(g, "g");
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("does nothing against two Life cards, whatever its own are", () => {
    const g = set({ hand: ["g:EB01-054"], theirs, foeLife: 2, life: 1 });
    play(g, "g");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("blocks while active", () => {
    const g = set({ turn: "p2", mine: ["g:EB01-054"] });
    attack(g, FOE, ME);
    block(g, "g");
    settle(g);
    expect(trash(g, "p1")).toEqual(["g"]);
    const h = set({ turn: "p2", mine: ["g:EB01-054!"] });
    attack(h, FOE, ME);
    expect(canBlock(h, "g")).toBe(false);
  });
});

describe("EB01-058 Mont Blanc Cricket", () => {
  const at = (life: number, n: number, turn: PlayerId = "p1") =>
    pw(set({ turn, life, foeLife: 1, mine: ["c:EB01-058"], don: n ? { on: { c: n } } : {} }), "c");
  it("gains 2000 with a DON!! and two Life cards or fewer", () => {
    expect([at(2, 1), at(1, 1), at(0, 2)]).toEqual([6000, 6000, 7000]);
  });
  it("needs the DON!! and at most two Life cards of its own", () => {
    expect([at(2, 0), at(3, 1)]).toEqual([3000, 4000]);
  });
  it("only in its own turn", () => {
    expect(at(2, 1, "p2")).toBe(3000);
  });
});

describe("EB01-060 Did Someone Say...Kami?", () => {
  const E7 = "OP05-100";
  it("plays an Enel of cost 7 from the hand or the trash, then leaves one Life card", () => {
    for (const from of ["h", "t"]) {
      const g = set({ hand: ["e:EB01-060", `h:${E7}`, "x:EB02-052", `y:${C7}`], trash: [`t:${E7}`, "z:EB02-052"], life: 4 });
      play(g, "e");
      expect(targets(g)).toEqual(["h", "t"]);
      take(g, from);
      expect(board(g, "p1")).toEqual([from]);
      expect(isRested(g, "p1", from)).toBe(false);
      expect(active(g, "p1")).toBe(6);
      expect(life(g, "p1")).toEqual(["p1-l-4"]);
      expect(trash(g, "p1")).toEqual(expect.arrayContaining(["e", "p1-l-1", "p1-l-2", "p1-l-3"]));
      expect(life(g, "p2")).toHaveLength(3);
    }
  });
  it("trashes Life also when nobody is played", () => {
    const g = set({ hand: ["e:EB01-060", `h:${E7}`] });
    play(g, "e");
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(life(g, "p1")).toHaveLength(1);
    const h = set({ hand: ["e:EB01-060"], life: 2 });
    play(h, "e");
    finish(h);
    expect(life(h, "p1")).toHaveLength(1);
  });
  it("leaves one Life card or none as they are", () => {
    for (const n of [1, 0]) {
      const g = set({ hand: ["e:EB01-060"], life: n });
      play(g, "e");
      finish(g);
      expect(life(g, "p1")).toHaveLength(n);
    }
  });
  it("[Trigger] draws two and trashes one", () => {
    const g = hit("EB01-060", { hand: ["h:FIX-001"] });
    trigger(g);
    expect(targets(g)).toEqual(["h", top(1), top(2)].sort());
    expect(canDecline(g)).toBe(false);
    take(g, top(1));
    expect(hand(g, "p1")).toEqual(["h", top(2)]);
    expect(life(g, "p1")).toHaveLength(2);
  });
});

describe("EB02-002 Sabo", () => {
  const mine = ["s:EB02-002", "r:EB05-041", "z:EB02-002", `x:${C3}`];
  it("rests to give another Revolutionary Army Character 2000 this turn", () => {
    const g = set({ mine, theirs: ["f:EB05-041"] });
    activate(g, "s");
    accept(g);
    expect(targets(g)).toEqual(["r"]);
    take(g, "r");
    expect(isRested(g, "p1", "s")).toBe(true);
    expect(pw(g, "r")).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, "r")).toBe(4000);
  });
  it("may choose nobody", () => {
    const g = set({ mine });
    activate(g, "s");
    accept(g);
    decline(g);
    expect(pw(g, "r")).toBe(4000);
    expect(isRested(g, "p1", "s")).toBe(true);
  });
  it("cannot be used rested, but can on the turn it is played", () => {
    expect(canActivate(set({ mine: ["s:EB02-002!", "r:EB05-041"] }), "s")).toBe(false);
    expect(canActivate(set({ mine: ["s:EB02-002*", "r:EB05-041"] }), "s")).toBe(true);
  });
});

describe("EB02-003 Tony Tony.Chopper", () => {
  it("gains 2000 with two DON!! in the opposing turn", () => {
    const at = (turn: PlayerId, n: number) => pw(set({ turn, mine: ["c:EB02-003"], don: { on: { c: n } } }), "c");
    expect([at("p2", 2), at("p2", 1), at("p2", 3), at("p1", 2)]).toEqual([5000, 3000, 5000, 5000]);
  });
  it("gives a rested DON!! to the Leader or any own Character", () => {
    for (const to of [ME, "v", "c"]) {
      const g = set({ lead: SH, hand: ["c:EB02-003"], mine: [`v:${C3}`], theirs: [`f:${C3}`], don: { active: 3, rested: 2 } });
      play(g, "c");
      expect(targets(g).filter((o) => !o.startsWith("don"))).toEqual(["c", ME, "v"].sort());
      take(g, to);
      mostDon(g);
      expect(given(g, to)).toBe(1);
      expect(rested(g, "p1")).toBe(4);
    }
  });
  it("may give none", () => {
    const g = set({ lead: SH, hand: ["c:EB02-003"], don: { active: 3, rested: 2 } });
    play(g, "c");
    decline(g);
    expect(rested(g, "p1")).toBe(5);
  });
  it("gives none under another Leader", () => {
    const g = set({ hand: ["c:EB02-003"], don: { active: 3, rested: 2 } });
    play(g, "c");
    expect(offers(g)).toEqual([]);
    expect(rested(g, "p1")).toBe(5);
  });
});

describe("EB02-005 Fake Straw Hat Crew", () => {
  it("is 5000 in its own turn and 1000 in the other", () => {
    const g = set({ mine: ["f:EB02-005"] });
    expect(pw(g, "f")).toBe(5000);
    untilTurn(g, 12);
    expect(pw(g, "f")).toBe(1000);
    untilTurn(g, 13);
    expect(pw(g, "f")).toBe(5000);
  });
  it("applies to each copy, and to no other card", () => {
    const g = set({ mine: ["f:EB02-005", "h:EB02-005", `x:${C3}`], theirs: ["o:EB02-005"] });
    expect([pw(g, "f"), pw(g, "h"), pw(g, "x"), pw(g, "o", "p2")]).toEqual([5000, 5000, 5000, 1000]);
  });
});

describe("EB02-006 Yamato", () => {
  const WANO = "OP16-079";
  const go = (t: Table = {}) => {
    const g = set({ lead: WANO, mine: ["y:EB02-006*", `x:${C3}*`], don: { active: 3, rested: 2 }, ...t });
    activate(g, "y");
    choose(g, ...offers(g).filter((o) => o === "apply" || o === ME));
    mostDon(g);
    return g;
  };
  it("gives the Leader a rested DON!! and gains Rush, under a Land of Wano or Ace Leader", () => {
    for (const lead of [WANO, "OP16-001"]) {
      const g = go({ lead });
      expect(given(g, ME)).toBe(1);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
      expect([canAttack(g, "y"), canAttack(g, "x")]).toEqual([true, false]);
    }
  });
  it("cannot attack at once without the effect", () => {
    const g = set({ lead: WANO, mine: ["y:EB02-006*"] });
    expect(canAttack(g, "y")).toBe(false);
  });
  it("works once per turn", () => {
    const g = go();
    expect(canActivate(g, "y")).toBe(false);
    untilTurn(g, 13);
    expect(canActivate(g, "y")).toBe(true);
  });
  it("gains no Rush under another Leader, also one with two names", () => {
    for (const lead of ["OP17-001", "ST22-001"]) {
      const g = set({ lead, mine: ["y:EB02-006*"], don: { active: 3, rested: 2 } });
      if (canActivate(g, "y")) {
        activate(g, "y");
        finish(g);
      }
      expect(canAttack(g, "y")).toBe(false);
      expect(given(g, ME)).toBe(0);
    }
  });
  it("gains Rush also without a rested DON!!", () => {
    const g = go({ don: { active: 3 } });
    expect(given(g, ME)).toBe(0);
    expect(canAttack(g, "y")).toBe(true);
  });
  it("can keep the DON!! and still gain Rush", () => {
    const g = set({ lead: WANO, mine: ["y:EB02-006*"], don: { active: 3, rested: 2 } });
    activate(g, "y");
    accept(g);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(given(g, ME)).toBe(0);
    expect(canAttack(g, "y")).toBe(true);
  });
});

describe("EB02-007 Cloven Rose Blizzard", () => {
  const mine = [`a:${base}`, `b:${C3}`, `c:${C4}`];
  const theirs = [`w:${P3}`, `v:${C2}`];
  it("gives 1000 to three own cards this turn, then K.O.s 3000 power", () => {
    const g = set({ hand: ["e:EB02-007"], mine, theirs });
    play(g, "e");
    expect(targets(g)).toEqual(["a", "b", "c", ME].sort());
    for (const id of [ME, "a", "b"]) take(g, id);
    expect([pw(g, ME), pw(g, "a"), pw(g, "b"), pw(g, "c")]).toEqual([6000, 3000, 6000, 6000]);
    expect(targets(g)).toEqual(["w"]);
    take(g, "w");
    expect(trash(g, "p2")).toEqual(["w"]);
    untilTurn(g, 12);
    expect([pw(g, ME), pw(g, "a")]).toEqual([5000, 2000]);
  });
  it("may choose fewer and K.O. nobody", () => {
    const g = set({ hand: ["e:EB02-007"], mine, theirs });
    play(g, "e");
    take(g, "a");
    decline(g);
    decline(g);
    expect([pw(g, ME), pw(g, "a")]).toEqual([5000, 3000]);
    expect(board(g, "p2")).toEqual(["w", "v"]);
  });
  it("K.O.s also when nobody was given power, and reads the present power", () => {
    const g = set({ turn: "p1", hand: ["e:EB02-007"], mine, theirs: [`w:${P3}`, "o:EB01-058"], foeLife: 1, foeDon: { on: { o: 1 } } });
    play(g, "e");
    decline(g);
    expect(targets(g)).toEqual(["o", "w"]);
  });
  it("[Trigger] K.O.s 4000 power", () => {
    const g = hit("EB02-007", { mine, theirs: [`w:${P3}`, `v:${C2}`, `u:${C3}`] });
    expect(triggerTargets(g)).toEqual(["v", "w"]);
    triggerOn(g, "v");
    expect(trash(g, "p2")).toEqual(["v"]);
  });
});

describe("EB02-009 Thousand Sunny", () => {
  const mine = [`a:${base}`, "b:ST21-005", "c:ST21-008"];
  const go = (don: Dons, to: string, from: string) => {
    const g = set({ stage: "EB02-009", mine, theirs: ["f:ST21-005"], don });
    activate(g, "stage");
    accept(g);
    choose(g, ...offers(g).filter((o) => o === from || o === to));
    return g;
  };
  it("rests to move a given DON!! to a Straw Hat Crew Character", () => {
    const g = go({ active: 2, rested: 1, leader: 1 }, "b", ME);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect([given(g, ME), given(g, "b"), active(g, "p1"), rested(g, "p1")]).toEqual([0, 1, 2, 1]);
    expect(pw(g, "b")).toBe(5000);
    const h = go({ on: { a: 2 } }, "c", "a");
    expect([given(h, "a"), given(h, "c")]).toEqual([1, 1]);
  });
  it("only gives to a Straw Hat Crew Character, or to nobody", () => {
    const g = set({ stage: "EB02-009", lead: SH, mine, theirs: ["f:ST21-005"], don: { leader: 1 } });
    activate(g, "stage");
    accept(g);
    choose(g, ...offers(g).filter((o) => o === ME));
    expect(targets(g)).toEqual(["b", "c"]);
    decline(g);
    expect(given(g, ME)).toBe(1);
  });
  it("lets its player say which given DON!! moves", () => {
    const g = set({ stage: "EB02-009", mine, don: { leader: 1, on: { a: 1 } } });
    activate(g, "stage");
    accept(g);
    const asked = targets(g);
    if (asked.includes("b")) take(g, "b");
    expect([...asked, ...targets(g)].join()).toMatch(/leader/);
  });
  it("can be rested with no given DON!!, for nothing", () => {
    const g = set({ stage: "EB02-009", mine, don: { active: 3 } });
    expect(canActivate(g, "stage")).toBe(true);
  });
  it("does not use DON!! of the cost area, and cannot be used rested", () => {
    const g = set({ stage: "EB02-009", mine, don: { active: 3, rested: 3 } });
    if (canActivate(g, "stage")) {
      activate(g, "stage");
      accept(g);
      choose(g, "b");
    }
    expect([given(g, "b"), active(g, "p1"), rested(g, "p1")]).toEqual([0, 3, 3]);
    const h = go({ leader: 2 }, "b", ME);
    expect(canActivate(h, "stage")).toBe(false);
  });
});

describe("EB02-012 Gaimon", () => {
  const blocks = (t: Table) => {
    const g = set({ turn: "p2", ...t });
    attack(g, FOE, ME);
    return canBlock(g, "g");
  };
  it("blocks while there is a Sarfunkel on its side", () => {
    expect(blocks({ mine: ["g:EB02-012", "s:EB02-014"] })).toBe(true);
    expect(blocks({ mine: ["g:EB02-012", "s:EB02-014!"] })).toBe(true);
  });
  it("does not block without one: opposing, in the hand or in the trash is not enough", () => {
    expect(blocks({ mine: ["g:EB02-012", `x:${base}`] })).toBe(false);
    expect(blocks({ mine: ["g:EB02-012"], theirs: ["s:EB02-014"], hand: ["h:EB02-014"], trash: ["t:EB02-014"] })).toBe(false);
  });
  it("does not make the others block, nor itself when rested", () => {
    const g = set({ turn: "p2", mine: ["g:EB02-012!", "s:EB02-014"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "g"), canBlock(g, "s")]).toEqual([false, false]);
  });
});

describe("EB02-014 Sarfunkel", () => {
  it("plays a Gaimon of any number from the hand for free", () => {
    const g = set({ hand: ["s:EB02-014", "a:EB02-012", "b:OP18-023", `x:${base}`], trash: ["t:EB02-012"] });
    play(g, "s");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["s", "a"]);
    expect(isRested(g, "p1", "a")).toBe(false);
    expect(active(g, "p1")).toBe(8);
    expect(hand(g, "p1")).toEqual(["b", "x"]);
  });
  it("may play nobody", () => {
    const g = set({ hand: ["s:EB02-014", "a:EB02-012"] });
    play(g, "s");
    decline(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("lets the [On Play] of the other Gaimon happen", () => {
    const g = set({ hand: ["s:EB02-014", "b:OP18-023"] });
    play(g, "s");
    take(g, "b");
    expect(targets(g)).toEqual(["b", "s"]);
  });
});

describe("EB02-015 Jewelry Bonney", () => {
  const theirs = [`a:${C4}!`, `c:${C3}!`, `u:${base}`];
  it("keeps one rested opposing Character rested through the next Refresh Phase only", () => {
    const g = set({ hand: ["b:EB02-015"], mine: [`m:${base}!`], theirs });
    play(g, "b");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    untilTurn(g, 12);
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([true, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = set({ hand: ["b:EB02-015"], theirs });
    play(g, "b");
    decline(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("sets one DON!! active, but only at the end of the turn", () => {
    const g = set({ hand: ["b:EB02-015"] });
    play(g, "b");
    finish(g);
    expect(active(g, "p1")).toBe(3);
    g.pass();
    mostDon(g);
    expect([g.state.turn, active(g, "p1"), rested(g, "p1")]).toEqual([12, 4, 6]);
  });
  it("may leave the DON!! rested, and does it at the end of that turn only", () => {
    const g = set({ hand: ["b:EB02-015"] });
    play(g, "b");
    finish(g);
    untilTurn(g, 12);
    expect(active(g, "p1")).toBe(3);
    const h = set({ mine: ["b:EB02-015"], don: { active: 2, rested: 2 } });
    h.pass();
    expect([h.state.turn, active(h, "p1")]).toEqual([12, 2]);
  });
  it("still sets the DON!! after leaving the field", () => {
    const g = set({ hand: ["b:EB02-015", `x:${base}`], mine: same(4, "m") });
    play(g, "b");
    finish(g);
    play(g, "x");
    choose(g, "b");
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(active(g, "p1")).toBe(2);
    g.pass();
    mostDon(g);
    expect(active(g, "p1")).toBe(3);
  });
});

describe("EB02-018 Buggy", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["b:EB02-018"], ...t });
    play(g, "b");
    return g;
  };
  it("gives the Leader Double Attack this turn, an opposing Buggy notwithstanding", () => {
    const g = go({ mine: [`x:${base}`], theirs: ["o:OP12-049"], foeLife: 4 });
    choose(g, ME);
    beat(g, ME, FOE);
    expect(life(g, "p2")).toHaveLength(2);
    untilTurn(g, 13);
    beat(g, ME, FOE);
    expect(life(g, "p2")).toHaveLength(1);
  });
  it("gives nothing when refused, or beside another Buggy", () => {
    const g = go();
    decline(g);
    beat(g, ME, FOE);
    expect(life(g, "p2")).toHaveLength(2);
    for (const other of ["OP12-049", "EB02-018"]) {
      const h = go({ mine: [`o:${other}`] });
      expect(offers(h)).toEqual([]);
      beat(h, ME, FOE);
      expect(life(h, "p2")).toHaveLength(2);
    }
  });
  it("[Trigger] rests an opposing Character of cost 4", () => {
    const g = hit("EB02-018", { mine: [`m:${base}`], theirs: [`a:${C4}`, `b:${C5}`] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
  });
});

describe("EB02-023 Crocodile", () => {
  const bounce = (t: Table = {}) => {
    const g = set({ mine: ["c:EB02-023"], hand: [`e:${HAND}`, `f:${HAND}`], theirs: [`a:${base}`, `b:${base}`], ...t });
    play(g, "e");
    choose(g, "a");
    return g;
  };
  it("puts three cards on top or at the bottom, in any order, after returning an opposing Character", () => {
    const g = bounce();
    expect(hand(g, "p2")).toEqual(["a"]);
    stack(g, "bottom", 1, 2, 0);
    expect(deck(g, "p1")[0]).toBe(top(4));
    expect(deck(g, "p1").slice(-3)).toEqual([top(2), top(3), top(1)]);
    const h = bounce();
    stack(h, "top", 1, 0, 2);
    expect(deck(h, "p1").slice(0, 4)).toEqual([top(3), top(1), top(2), top(4)]);
    expect(hand(h, "p1")).toEqual(["f"]);
  });
  it("only once per turn", () => {
    const g = bounce();
    stack(g, "bottom", 0, 1, 2);
    play(g, "f");
    choose(g, "b");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe(top(4));
  });
  it("not for an own Character, nor for one K.O.'d or put under the deck", () => {
    const g = set({ mine: ["c:EB02-023", `o:${base}`], hand: ["s:EB02-024"], theirs: [`a:${base}`] });
    play(g, "s");
    take(g, top(1));
    take(g, top(2));
    take(g, "o");
    expect(hand(g, "p1")).toEqual(["o"]);
    expect(offers(g)).toEqual([]);
    for (const event of [KOE, "OP10-060"]) {
      const h = set({ mine: ["c:EB02-023"], hand: [`e:${event}`], theirs: [`a:${base}`] });
      play(h, "e");
      choose(h, "a");
      expect(board(h, "p2")).toEqual([]);
      expect(offers(h)).toEqual([]);
    }
  });
  it("not in the opposing turn", () => {
    const g = hit(HAND, { mine: ["c:EB02-023"], theirs: [`a:${base}`] });
    trigger(g);
    choose(g, "a");
    expect(hand(g, "p2")).toEqual(["a"]);
    expect(offers(g)).toEqual([]);
  });
  it("not when it is not on the field", () => {
    expect(offers(bounce({ mine: [] }))).toEqual([]);
  });
});

describe("EB02-024 Sogeking", () => {
  const theirs = [`a:${base}`, `b:${C2}`];
  it("draws two, puts two cards of the hand under the deck in any order, returns a cost 1 Character of either side", () => {
    for (const [target, p] of [["a", "p2"], ["m", "p1"]] as const) {
      const g = set({ hand: ["s:EB02-024", "h:FIX-002"], mine: [`m:${base}`], theirs });
      play(g, "s");
      expect(targets(g)).toEqual(["h", top(1), top(2)].sort());
      expect(canDecline(g)).toBe(false);
      take(g, top(2));
      take(g, "h");
      if (offers(g)[0]!.startsWith("order")) order(g, 1, 0);
      expect(deck(g, "p1").slice(-2)).toEqual(["h", top(2)]);
      expect(targets(g)).toEqual(["a", "m"]);
      take(g, target);
      expect(hand(g, p)).toContain(target);
      expect(board(g, p)).not.toContain(target);
      expect(hand(g, "p1")).toContain(top(1));
    }
  });
  it("may return nobody", () => {
    const g = set({ hand: ["s:EB02-024"], theirs });
    play(g, "s");
    choose(g, top(1), top(2));
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
    expect([hand(g, "p1"), deck(g, "p1").length]).toEqual([[], 20]);
  });
});

describe("EB02-025 Donquixote Rosinante", () => {
  const ROSI = "OP05-022";
  const five = [`a:${base}`, `b:${C2}`, `c:${C3}`, `d:${HAND}`, `e:${C4}`, `f:${base}`];
  it("rests a DON!! and itself to play a cost 2 Character rested out of five cards", () => {
    const g = set({ lead: ROSI, mine: ["r:EB02-025*"], top: five, don: { active: 2 } });
    activate(g, "r");
    accept(g);
    expect([active(g, "p1"), rested(g, "p1"), isRested(g, "p1", "r")]).toEqual([1, 1, true]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    order(g, 3, 1, 0, 2);
    expect(board(g, "p1")).toEqual(["r", "b"]);
    expect(isRested(g, "p1", "b")).toBe(true);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "c", "a", "d"]);
    expect(active(g, "p1")).toBe(1);
  });
  it("may play nobody", () => {
    const g = set({ lead: "OP12-061", mine: ["r:EB02-025"], top: five });
    activate(g, "r");
    accept(g);
    finish(g);
    expect(board(g, "p1")).toEqual(["r"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(hand(g, "p1")).toEqual([]);
  });
  it("does not look under another Leader", () => {
    const g = set({ mine: ["r:EB02-025"], top: five });
    if (canActivate(g, "r")) {
      activate(g, "r");
      accept(g);
    }
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1").slice(0, 6)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
  it("needs an active DON!! and to be active", () => {
    expect(canActivate(set({ lead: ROSI, mine: ["r:EB02-025"], don: { rested: 3, leader: 1 } }), "r")).toBe(false);
    expect(canActivate(set({ lead: ROSI, mine: ["r:EB02-025!"] }), "r")).toBe(false);
  });
});

describe("EB02-027 Vista", () => {
  const theirs = ["a:EB01-015", `b:${base}`, "z:EB02-033"];
  it("puts a 1000 power opposing Character under its owner's deck", () => {
    const g = set({ hand: ["v:EB02-027"], mine: ["m:EB01-015"], theirs });
    play(g, "v");
    expect(targets(g)).toEqual(["a", "z"]);
    take(g, "a");
    expect(board(g, "p2")).toEqual(["b", "z"]);
    expect(deck(g, "p2").at(-1)).toBe("a");
    expect(trash(g, "p2")).toEqual([]);
  });
  it("may choose nobody", () => {
    const g = set({ hand: ["v:EB02-027"], theirs });
    play(g, "v");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("sees 1000 power despite a given DON!!, which only counts in the owner's turn", () => {
    const g = set({ hand: ["v:EB02-027"], theirs: ["a:EB01-015"], foeDon: { on: { a: 1 } } });
    play(g, "v");
    expect(targets(g)).toEqual(["a"]);
  });
  it("sees a power lowered this turn", () => {
    const g = set({ hand: ["v:EB02-027", "e:EB04-008"], theirs: [`c:${C2}`, `b:${base}`], life: 2 });
    play(g, "e");
    choose(g, "c");
    play(g, "v");
    expect(targets(g)).toEqual(["c"]);
  });
});

describe("EB02-028 Portgas.D.Ace", () => {
  const five = [`a:${base}`, `b:${C2}`, `c:${C3}`, `d:${HAND}`, "e:EB02-060", `f:${C2}`];
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP16-001", hand: ["p:EB02-028", `h:${C2}`, `i:${base}`], top: five, ...t });
    play(g, "p");
    return g;
  };
  it("adds a cost 2 Character out of five, then plays a cost 2 one from the hand rested", () => {
    const g = go();
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    order(g, 3, 2, 1, 0);
    expect(targets(g)).toEqual(["b", "h"]);
    take(g, "h");
    expect(board(g, "p1")).toEqual(["p", "h"]);
    expect([isRested(g, "p1", "h"), isRested(g, "p1", "p")]).toEqual([true, false]);
    expect(hand(g, "p1").sort()).toEqual(["b", "i"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "d", "c", "a"]);
    expect(active(g, "p1")).toBe(5);
  });
  it("can play the card just found", () => {
    const g = go({ hand: ["p:EB02-028"] });
    take(g, "b");
    order(g, 0, 1, 2, 3);
    take(g, "b");
    expect(isRested(g, "p1", "b")).toBe(true);
  });
  it("can take nothing and still play, or play nobody", () => {
    const g = go();
    decline(g);
    order(g, 0, 1, 2, 3, 4);
    expect(targets(g)).toEqual(["h"]);
    decline(g);
    expect(board(g, "p1")).toEqual(["p"]);
    expect(hand(g, "p1")).toEqual(["h", "i"]);
  });
  it("does nothing at all under another Leader", () => {
    const g = go({ lead: "OP05-022" });
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1").slice(0, 5)).toEqual(["a", "b", "c", "d", "e"]);
    expect(board(g, "p1")).toEqual(["p"]);
  });
});

describe("EB02-030 And That's When Somebody Makes Fun of Their Friend's Dream!!!!", () => {
  const go = (t: Table = {}, target = "a") => {
    const g = set({ turn: "p2", hand: ["e:EB02-030", `h:${KOE}`, `i:${KOE}`], mine: [`a:${base}!`, `b:${C2}!`], theirs: [`x:${C5}`, `y:${C5}`], ...t });
    attack(g, "x", target);
    toCounter(g);
    counterEvent(g, "e");
    noDefense(g);
    return g;
  };
  const save = (g: Game, id: string) => take(g, offers(g).find((o) => o.includes(`:${id}:`)) ?? id);
  it("trashes a card instead of a Character lost in battle, for any of them all turn long", () => {
    const g = go();
    expect(canDecline(g)).toBe(true);
    save(g, "a");
    choose(g, "h");
    expect(board(g, "p1")).toEqual(["a", "b"]);
    expect(trash(g, "p1")).toEqual(["e", "h"]);
    attack(g, "y", "b");
    noDefense(g);
    save(g, "b");
    choose(g, "i");
    expect(board(g, "p1")).toEqual(["a", "b"]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("can be refused", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["b"]);
    expect(hand(g, "p1")).toEqual(["h", "i"]);
  });
  it("saves nobody with an empty hand", () => {
    const g = go({ hand: ["e:EB02-030"] });
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["b"]);
  });
  it("does not help against an effect", () => {
    const g = go({ foeHand: [`k:${KOE}`] });
    save(g, "a");
    choose(g, "h");
    play(g, "k");
    choose(g, "b");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["a"]);
  });
  it("does not cover a Character played afterwards", () => {
    const g = set({ turn: "p2", hand: ["e:EB02-030", "k:EB01-009", `h:${KOE}`], top: ["r:OP09-054"], theirs: [`x:${C5}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    counterEvent(g, "k");
    choose(g, "r");
    settle(g);
    expect(board(g, "p1")).toEqual(["r"]);
    attack(g, "x", ME);
    block(g, "r");
    noDefense(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("is over the next turn", () => {
    const g = go();
    save(g, "a");
    choose(g, "h");
    untilTurn(g, 13);
    beat(g, "a", FOE);
    untilTurn(g, 14);
    attack(g, "x", "a");
    noDefense(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["b"]);
  });
  it("[Trigger] draws one", () => {
    const g = hit("EB02-030");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
});

describe("EB02-032 Iceburg", () => {
  const seven = [P3, C2, C3, C4, C5, C6, C7].map((n, i) => `q${i}:${n}`);
  it("with three DON!! looks at seven cards and puts them under the deck in any order", () => {
    for (const don of [{ active: 3 }, { active: 1, rested: 1, leader: 1 }]) {
      const g = set({ hand: ["i:EB02-032", `s:EB02-060`], top: seven, don });
      play(g, "i");
      expect(targets(g).filter((o) => !o.startsWith("order"))).toEqual([]);
      order(g, 6, 5, 4, 3, 2, 1, 0);
      finish(g);
      expect(deck(g, "p1")[0]).toBe(top(1));
      expect(deck(g, "p1").slice(-7)).toEqual(["q6", "q5", "q4", "q3", "q2", "q1", "q0"]);
      expect(hand(g, "p1")).toEqual(["s"]);
    }
  });
  it("with two DON!! does nothing", () => {
    const g = set({ hand: ["i:EB02-032"], top: seven, don: { active: 2 } });
    play(g, "i");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("q0");
  });
});

describe("EB02-033 Klabautermann", () => {
  const blocks = (t: Table) => {
    const g = set({ turn: "p2", mine: ["k:EB02-033"], ...t });
    attack(g, FOE, ME);
    return canBlock(g, "k");
  };
  it("blocks with either Merry Go on its side", () => {
    expect([blocks({ stage: "EB02-041" }), blocks({ stage: "EB02-060" })]).toEqual([true, true]);
  });
  it("does not without it, with another Stage, or with an opposing or unplayed one", () => {
    expect([blocks({}), blocks({ stage: "EB01-011" }), blocks({ foeStage: "EB02-041", hand: ["h:EB02-041"] })]).toEqual([false, false, false]);
  });
  it("does not when rested", () => {
    expect(blocks({ stage: "EB02-041", mine: ["k:EB02-033!"] })).toBe(false);
  });
});

describe("EB02-038 Magellan", () => {
  it("plays an Impel Down Character of cost 2 or less from the hand", () => {
    const g = set({ hand: ["m:EB02-038", "a:OP16-023", "b:EB05-025", "c:ST12-010", `x:${base}`], trash: ["t:OP16-023"] });
    play(g, "m");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["m", "a"]);
    expect(isRested(g, "p1", "a")).toBe(false);
    expect(active(g, "p1")).toBe(7);
  });
  it("may play nobody", () => {
    const g = set({ hand: ["m:EB02-038", "a:OP16-023"] });
    play(g, "m");
    decline(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("lets the [On Play] of the Character played happen", () => {
    const g = set({ hand: ["m:EB02-038", "b:EB05-025"], top: ["a:OP16-023", `y:${C2}`, `z:${C3}`] });
    play(g, "m");
    take(g, "b");
    expect(targets(g)).toEqual(["a"]);
  });
});

describe("EB02-039 GERMA 66", () => {
  const ICHI4 = "OP06-060", ICHI7 = "OP06-061", REIJU2 = "OP06-068", REIJU5 = "OP06-069";
  const trashed = [`t:${ICHI7}`, `u:${REIJU5}`, "v:OP06-062", "w:EB03-031"];
  const go = (t: Table = {}, pays = "h") => {
    const g = set({ hand: ["e:EB02-039", `h:${ICHI4}`, `r:${REIJU2}`, `n:${ICHI7}`, `x:${base}`], trash: trashed, ...t });
    play(g, "e");
    accept(g);
    choose(g, pays);
    return g;
  };
  it("trashes a GERMA 66 card of 4000 power or less to play its namesake of 5000 to 7000 from the trash", () => {
    const g = set({ hand: ["e:EB02-039", `h:${ICHI4}`, `r:${REIJU2}`, `n:${ICHI7}`, `x:${base}`], trash: trashed });
    play(g, "e");
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(targets(g)).toEqual(["h", "r"]);
    take(g, "h");
    expect(targets(g)).toEqual(["t"]);
    take(g, "t");
    expect(board(g, "p1")).toEqual(["t"]);
    expect(isRested(g, "p1", "t")).toBe(false);
    expect(trash(g, "p1")).toEqual(expect.arrayContaining(["e", "h"]));
    expect(active(g, "p1")).toBe(6);
    expect(targets(go({}, "r"))).toEqual(["u", "w"]);
  });
  it("can use a namesake that is not GERMA 66, but none of another power", () => {
    const g = go({ trash: ["a:OP07-062", "b:OP06-060", "c:OP06-062"] });
    expect(targets(g)).toEqual([]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("may play nobody after paying", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toContain("h");
  });
  it("trashes nothing when refused", () => {
    const g = set({ hand: ["e:EB02-039", `h:${ICHI4}`], trash: trashed });
    play(g, "e");
    decline(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("plays nobody with more DON!! than the opponent, given ones included", () => {
    const run = (don: Dons, foeDon: Dons) => {
      const g = set({ hand: ["e:EB02-039", `h:${ICHI4}`], trash: trashed, don, foeDon });
      play(g, "e");
      if (offers(g).length > 0) finishYes(g);
      return board(g, "p1");
    };
    expect(run({ active: 4, leader: 1 }, { active: 4 })).toEqual([]);
    expect(run({ active: 4, leader: 1 }, { active: 3, rested: 1, leader: 1 })).toEqual(["t"]);
    expect(run({ active: 4 }, { active: 5 })).toEqual(["t"]);
  });
});

describe("EB02-046 Hildon", () => {
  it("trashes two cards of the deck and takes 1 cost off an opposing Character this turn", () => {
    const g = set({ hand: ["h:EB02-046"], mine: [`m:${C4}`], theirs: [`a:${C6}`, `b:${C2}`] });
    play(g, "h");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(sorted(trash(g, "p1"))).toEqual([top(1), top(2)]);
    expect([cost(g.state, "p2", "a"), cost(g.state, "p2", "b")]).toEqual([5, 2]);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "a")).toBe(6);
  });
  it("trashes also when nobody is chosen, or there is nobody", () => {
    const g = set({ hand: ["h:EB02-046"], theirs: [`a:${C6}`] });
    play(g, "h");
    decline(g);
    expect(trash(g, "p1")).toHaveLength(2);
    expect(cost(g.state, "p2", "a")).toBe(6);
    const h = set({ hand: ["h:EB02-046"] });
    play(h, "h");
    expect(trash(h, "p1")).toHaveLength(2);
    expect(trash(h, "p2")).toHaveLength(0);
  });
});

describe("EB02-047 Blueno", () => {
  const dead = ["k:EB03-040", "w:OP08-091", "s:OP18-100", "z:EB02-047", `x:${C2}`, "e:EB01-051"];
  it("trashes a card and itself to play a CP Character of cost 5 from the trash, Former CP9 too", () => {
    const g = set({ mine: ["b:EB02-047*"], hand: [`h:${base}`], trash: dead });
    activate(g, "b");
    accept(g);
    choose(g, "h");
    expect(board(g, "p1")).toEqual([]);
    expect(targets(g)).toEqual(["k", "w"]);
    take(g, "k");
    expect(board(g, "p1")).toEqual(["k"]);
    expect(isRested(g, "p1", "k")).toBe(false);
    expect(trash(g, "p1")).toEqual(expect.arrayContaining(["h", "b"]));
    expect(active(g, "p1")).toBe(10);
  });
  it("can play the card just trashed from the hand", () => {
    const g = set({ mine: ["b:EB02-047"], hand: ["h:EB03-040", `i:${base}`] });
    activate(g, "b");
    accept(g);
    expect(targets(g)).toEqual(["h", "i"]);
    take(g, "h");
    take(g, "h");
    expect(board(g, "p1")).toEqual(["h"]);
    expect(hand(g, "p1")).toEqual(["i"]);
  });
  it("may play nobody", () => {
    const g = set({ mine: ["b:EB02-047"], hand: [`h:${base}`], trash: dead });
    activate(g, "b");
    accept(g);
    choose(g, "h");
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("can be used rested, not with an empty hand", () => {
    expect(canActivate(set({ mine: ["b:EB02-047!"], hand: [`h:${base}`], trash: dead }), "b")).toBe(true);
    expect(canActivate(set({ mine: ["b:EB02-047"], trash: dead }), "b")).toBe(false);
  });
});

describe("EB02-048 Brook", () => {
  const L2 = "EB01-047", L4 = "EB01-048";
  it("takes a Laboon back from the trash, or none", () => {
    const t = { hand: ["b:EB02-048", `h:${L2}`], trash: [`l:${L2}`, `m:${L4}`, `x:${base}`] };
    const g = set(t);
    play(g, "b");
    expect(targets(g)).toEqual(["l", "m"]);
    take(g, "m");
    expect(sorted(hand(g, "p1"))).toEqual(["h", "m"]);
    const h = set(t);
    play(h, "b");
    decline(h);
    expect(hand(h, "p1")).toEqual(["h"]);
  });
  it("K.O.'d in battle, plays a Laboon from the hand", () => {
    const g = set({ turn: "p2", mine: ["b:EB02-048!"], hand: [`l:${L2}`, `m:${L4}`, `x:${base}`], trash: [`t:${L2}`], theirs: [`a:${C5}`] });
    strike(g, "a", "b");
    expect(targets(g)).toEqual(["l", "m"]);
    take(g, "m");
    expect(board(g, "p1")).toEqual(["m"]);
    expect(isRested(g, "p1", "m")).toBe(false);
    expect(trash(g, "p1")).toContain("b");
  });
  it("K.O.'d by an effect too, and may play none", () => {
    const g = set({ turn: "p2", mine: ["b:EB02-048"], hand: [`m:${L4}`], foeHand: [`e:${KOE}`] });
    play(g, "e");
    choose(g, "b");
    expect(targets(g)).toEqual(["m"]);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], ["m"]]);
  });
  it("does not when it goes back to the hand", () => {
    const g = set({ turn: "p2", mine: ["b:EB02-048"], hand: [`m:${L4}`], foeHand: [`e:${HAND}`] });
    play(g, "e");
    choose(g, "b");
    expect(offers(g)).toEqual([]);
    expect(sorted(hand(g, "p1"))).toEqual(["b", "m"]);
  });
});

describe("EB02-049 Monkey.D.Garp", () => {
  const go = (don: Dons) => {
    const g = set({ hand: ["g:EB02-049"], mine: [`x:${base}`], don });
    play(g, "g");
    choose(g, ...offers(g).filter((o) => o === ME));
    return g;
  };
  it("gives two rested DON!! to the Leader, whoever it is", () => {
    const g = go({ active: 6, rested: 1 });
    mostDon(g);
    expect([given(g, ME), given(g, "g"), given(g, "x")]).toEqual([2, 0, 0]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
    expect(pw(g, ME)).toBe(7000);
  });
  it("can give one or none", () => {
    const g = go({ active: 5 });
    expect(canDecline(g)).toBe(true);
    const h = go({ active: 5 });
    take(g, offers(g).find((o) => /-1$/.test(o))!);
    decline(h);
    expect([given(g, ME), given(h, ME)]).toEqual([1, 0]);
  });
  it("K.O.s nobody under a Leader that is not Garp", () => {
    const g = set({ mine: ["g:EB02-049"], theirs: [`a:${base}`] });
    if (canActivate(g, "g")) {
      activate(g, "g");
      accept(g);
    }
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["a"]);
  });
});

for (const [number, name] of [["EB02-050", "Kokoro no Chizu"], ["EB02-058", "UUUUUS!"]] as const)
  describe(`${number} ${name}`, () => {
    const four = [`a:${C3}`, `b:${C4}`, `c:${KOE}`, "d:EB01-011", `f:${C6}`];
    it("adds a card of cost 4 or more out of four, of any kind, the rest under the deck in any order", () => {
      const g = set({ hand: [`e:${number}`], top: four });
      play(g, "e");
      expect(targets(g)).toEqual(["b", "c"]);
      take(g, "c");
      order(g, 2, 0, 1);
      expect(hand(g, "p1")).toEqual(["c"]);
      expect(deck(g, "p1")[0]).toBe("f");
      expect(deck(g, "p1").slice(-3)).toEqual(["d", "a", "b"]);
      expect([active(g, "p1"), trash(g, "p1")]).toEqual([8, ["e"]]);
    });
    it("can take a Stage of cost 4 or more", () => {
      const g = set({ hand: [`e:${number}`], top: [`a:${C3}`, "s:OP18-078", `b:${C2}`, `c:${base}`] });
      play(g, "e");
      expect(targets(g)).toEqual(["s"]);
    });
    it("may take nothing", () => {
      const g = set({ hand: [`e:${number}`], top: four });
      play(g, "e");
      decline(g);
      finish(g);
      expect(hand(g, "p1")).toEqual([]);
      expect(sorted(deck(g, "p1").slice(-4))).toEqual(["a", "b", "c", "d"]);
    });
    it("[Trigger] does the same for free", () => {
      const g = hit(number, { top: four });
      trigger(g);
      expect(targets(g)).toEqual(["b", "c"]);
      take(g, "b");
      finish(g);
      expect(hand(g, "p1")).toEqual(["b"]);
      expect(deck(g, "p1")[0]).toBe("f");
      expect([active(g, "p1"), trash(g, "p1")]).toEqual([10, ["t"]]);
    });
  });

describe("EB02-051 Three-Pace Hum Soul Notch Slash", () => {
  const go = () => {
    const g = set({ hand: ["e:EB02-051"], mine: [`m:${base}`], theirs: [`a:${C2}`, `b:${C3}`, `c:${C6}`] });
    play(g, "e");
    expect(targets(g)).toHaveLength(2);
    return g;
  };
  it("K.O.s a cost 2 Character", () => {
    const g = go();
    take(g, "ko");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(offers(g)).toEqual([]);
  });
  it("or takes 4 cost off any opposing one this turn, never below 0", () => {
    const g = go();
    take(g, "shrink");
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "c");
    expect([cost(g.state, "p2", "c"), cost(g.state, "p2", "a")]).toEqual([2, 2]);
    expect(board(g, "p2")).toHaveLength(3);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "c")).toBe(6);
    const h = go();
    take(h, "shrink");
    take(h, "b");
    expect(cost(h.state, "p2", "b")).toBe(0);
  });
  it("may choose nobody either way", () => {
    for (const way of ["ko", "shrink"]) {
      const g = go();
      take(g, way);
      decline(g);
      expect(board(g, "p2")).toHaveLength(3);
      expect(cost(g.state, "p2", "c")).toBe(6);
    }
  });
});

describe("EB02-057 Mad Treasure", () => {
  const theirs = [`a:${C3}`, `b:${C4}`];
  const go = (t: Table = {}) => {
    const g = set({ mine: ["m:EB02-057", `o:${base}`], theirs, ...t });
    attack(g, "m", FOE);
    return g;
  };
  it("takes a Life card from either end to send a cost 3 Character to either end of the opposing Life, face-up", () => {
    for (const [i, side, at] of [[1, "top", 0], [3, "bottom", 3]] as const) {
      const g = go();
      expect(canDecline(g)).toBe(true);
      accept(g);
      expect(targets(g)).toEqual(["p1-life-1", "p1-life-3"]);
      take(g, `p1-life-${i}`);
      expect(hand(g, "p1")).toEqual([`p1-life-${i}`]);
      expect(targets(g)).toEqual(["a"]);
      take(g, "a");
      take(g, side);
      expect(life(g, "p2")).toHaveLength(4);
      expect([life(g, "p2")[at], faceUp(g, "p2").indexOf(true)]).toEqual(["a", at]);
      expect(board(g, "p2")).toEqual(["b"]);
      expect(life(g, "p1")).toHaveLength(2);
    }
  });
  it("then deals its damage to the new Life", () => {
    const g = go();
    accept(g);
    take(g, "p1-life-1");
    take(g, "a");
    take(g, "top");
    settle(g);
    expect(hand(g, "p2")).toEqual(["a"]);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("may be refused, or choose nobody after paying", () => {
    const g = go();
    decline(g);
    expect([life(g, "p1").length, board(g, "p2").length]).toEqual([3, 2]);
    const h = go();
    accept(h);
    take(h, "p1-life-1");
    decline(h);
    expect([life(h, "p1").length, board(h, "p2").length]).toEqual([2, 2]);
  });
  it("cannot be paid without Life", () => {
    const g = go({ life: 0 });
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
});

describe("EB02-059 Without Your Help I Can't Become the King of the Pirates!!!!", () => {
  const cardsInHand = ["e:EB02-059", "y:OP07-107", "z:OP09-105", "s:P-034", "k:OP15-081", "r:ST21-005", "n:OP09-107", "v:EB01-055"];
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", life: 1, hand: cardsInHand, mine: [`m:${C3}!`], ...t });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 1000 for the battle, then with one Life card plays a yellow Straw Hat Crew or Sanji card of cost 5", () => {
    const g = go();
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(6000);
    expect(targets(g)).toEqual(["s", "y", "z"]);
    take(g, "s");
    expect(board(g, "p1")).toEqual(["m", "s"]);
    expect(isRested(g, "p1", "s")).toBe(false);
    settle(g);
    expect(life(g, "p1")).toHaveLength(1);
    expect(pw(g, ME)).toBe(5000);
    expect(active(g, "p1")).toBe(6);
  });
  it("plays also with no Life, after giving power to nobody; and may play none", () => {
    const g = go({ life: 0 });
    decline(g);
    expect(targets(g)).toEqual(["s", "y", "z"]);
    decline(g);
    expect(board(g, "p1")).toEqual(["m"]);
    expect(defense(g)).toBe(5000);
  });
  it("only gives power with two Life cards", () => {
    const g = go({ life: 2 });
    take(g, "m");
    expect(offers(g)).toEqual([]);
    expect(pw(g, "m")).toBe(6000);
    settle(g);
    expect(pw(g, "m")).toBe(5000);
    expect(board(g, "p1")).toEqual(["m"]);
  });
});

describe("EB02-060 Merry Go", () => {
  const mine = ["a:ST21-005", `b:${base}`];
  const go = (t: Table = {}) => {
    const g = set({ stage: "EB02-060", lead: SH, mine, theirs: ["f:ST21-005"], ...t });
    activate(g, "stage");
    accept(g);
    choose(g, ...offers(g).filter((o) => o.startsWith("p1-l")).slice(0, 1));
    return g;
  };
  it("rests and turns the top Life card up to give a Straw Hat Crew Character 1000 through the opposing turn", () => {
    const g = go();
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(faceUp(g)).toEqual([true, false, false]);
    expect(pw(g, "a")).toBe(5000);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(5000);
    untilTurn(g, 13);
    expect(pw(g, "a")).toBe(4000);
  });
  it("only turns the card on top", () => {
    const g = set({ stage: "EB02-060", mine });
    activate(g, "stage");
    expect(offers(g).filter((o) => o.startsWith("p1-l") && o !== "p1-life-1" && o !== ME)).toEqual([]);
  });
  it("may choose nobody after paying", () => {
    const g = go();
    decline(g);
    expect(pw(g, "a")).toBe(4000);
    expect(faceUp(g)[0]).toBe(true);
  });
  it("cannot be paid without Life or with the top card already face-up", () => {
    expect(canActivate(set({ stage: "EB02-060", mine, life: 0 }), "stage")).toBe(false);
    expect(canActivate(set({ stage: "EB02-060", mine, life: ["t:FIX-001^"] }), "stage")).toBe(false);
    expect(canActivate(set({ stage: "EB02-060", mine, life: ["t:FIX-001", "u:FIX-001^"] }), "stage")).toBe(true);
  });
  it("cannot be used twice in a turn", () => {
    const g = go();
    decline(g);
    expect(canActivate(g, "stage")).toBe(false);
  });
});

describe("EB03-003 Uta", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP06-001", hand: ["u:EB03-003", `a:${C4}`, `b:${C5}`, "t:OP07-107", "f:OP09-054"], ...t });
    play(g, "u");
    return g;
  };
  it("draws two, then plays a Character of 6000 power without any text, for free", () => {
    for (const lead of ["OP06-001", "P-011"]) {
      const g = go({ lead, top: [`c:${C5}`, `d:${C3}`] });
      expect(hand(g, "p1")).toHaveLength(6);
      expect(targets(g)).toEqual(["a", "d"]);
      take(g, "a");
      expect(board(g, "p1")).toEqual(["u", "a"]);
      expect(isRested(g, "p1", "a")).toBe(false);
      expect(active(g, "p1")).toBe(5);
    }
  });
  it("may play nobody", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["u"]);
    expect(hand(g, "p1")).toHaveLength(6);
  });
  it("neither draws nor plays under another Leader", () => {
    const g = go({ lead: MULTI });
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["a", "b", "t", "f"]);
    expect(board(g, "p1")).toEqual(["u"]);
  });
});

describe("EB03-004 Carina", () => {
  const at = (t: Table = {}, id = "c") => pw(set({ turn: "p2", lead: MULTI, mine: ["c:EB03-004"], ...t }), id);
  it("has 6000 in the opposing turn under a Leader of two colours", () => {
    expect(at()).toBe(6000);
    expect(at({ turn: "p1" })).toBe(2000);
    expect(at({ lead: "FIX-LEADER-R" })).toBe(2000);
  });
  it("not beside an own Character of 6000 base power; an opposing one does not matter", () => {
    expect(at({ mine: ["c:EB03-004", `x:${C4}`] })).toBe(2000);
    expect(at({ mine: ["c:EB03-004", `x:${C6}`] })).toBe(2000);
    expect(at({ mine: ["c:EB03-004", `x:${C3}`], theirs: [`y:${C6}`] })).toBe(6000);
  });
  it("is not stopped by another Carina, whose 6000 is not base power", () => {
    expect(at({ mine: ["c:EB03-004", "d:EB03-004"] })).toBe(6000);
  });
  it("loses it when Shuraiya's base power becomes 6000", () => {
    const g = set({ turn: "p2", lead: MULTI, foe: "OP13-002", mine: ["c:EB03-004", "s:OP06-009"] });
    expect(pw(g, "c")).toBe(6000);
    attack(g, FOE, ME);
    block(g, "s");
    if (offers(g).length > 0) finishYes(g);
    expect(pw(g, "s")).toBe(6000);
    expect(pw(g, "c")).toBe(2000);
  });
  it("blocks, and survives 5000 power", () => {
    const g = set({ turn: "p2", lead: MULTI, mine: ["c:EB03-004"] });
    attack(g, FOE, ME);
    block(g, "c");
    settle(g);
    expect(board(g, "p1")).toEqual(["c"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("EB03-005 Sugar", () => {
  const go = (lead = "OP10-003") => {
    const g = set({ lead, hand: ["s:EB03-005", "a:OP10-073", "b:OP10-068", "c:EB03-010", `x:${C4}`], trash: ["t:OP10-073"], don: { active: 3 } });
    play(g, "s");
    return g;
  };
  it("under Sugar plays a Donquixote Pirates Character of 6000 power rested, for free", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["s", "a"]);
    expect([isRested(g, "p1", "a"), isRested(g, "p1", "s")]).toEqual([true, false]);
  });
  it("may play nobody", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["s"]);
  });
  it("plays nobody under another Donquixote Pirates Leader", () => {
    const g = go("OP05-022");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["s"]);
  });
});

describe("EB03-007 Baccarat", () => {
  const inHand = [`a:${C4}`, `b:${C5}`, "t:OP07-107", "f:OP09-054"];
  it("blocks; K.O.'d so, plays a Character of 6000 power without any text", () => {
    const g = set({ turn: "p2", mine: ["c:EB03-007"], hand: inHand, theirs: [`x:${C5}`] });
    attack(g, "x", ME);
    block(g, "c");
    noDefense(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["a"]);
    expect(isRested(g, "p1", "a")).toBe(false);
    expect(trash(g, "p1")).toEqual(["c"]);
  });
  it("K.O.'d by an effect too, and may play nobody", () => {
    const g = set({ turn: "p2", mine: ["c:EB03-007"], hand: inHand, foeHand: [`e:${KOE}`] });
    play(g, "e");
    choose(g, "c");
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("not when trashed to make room", () => {
    const g = set({ mine: ["c:EB03-007", ...same(4, "m")], hand: [`y:${P3}`, `a:${C4}`] });
    play(g, "y");
    choose(g, "c");
    expect(trash(g, "p1")).toEqual(["c"]);
    expect(offers(g)).toEqual([]);
  });
});

describe("EB03-009 Makino", () => {
  const mine = ["k:EB03-009", `a:${C6}`, "t:OP07-107", "f:OP09-054"];
  it("rests to give 2000 this turn to a Character without any text", () => {
    const g = set({ mine, theirs: [`o:${C3}`] });
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(pw(g, "a")).toBe(10000);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(8000);
  });
  it("may choose nobody", () => {
    const g = set({ mine });
    activate(g, "k");
    accept(g);
    decline(g);
    expect(pw(g, "a")).toBe(8000);
  });
  it("cannot be used rested", () => {
    expect(canActivate(set({ mine: ["k:EB03-009!", `a:${C6}`] }), "k")).toBe(false);
  });
});

describe("EB03-010 Monet", () => {
  const five = ["a:EB01-015", `b:${base}`, `c:${HAND}`, "d:EB02-060", "e:EB03-009", "f:EB01-015"];
  it("adds one Event or Character of 1000 power out of five, the rest under the deck in any order", () => {
    for (const [pickId, rest] of [["a", ["e", "d", "b", "c"]], ["c", ["e", "d", "a", "b"]]] as const) {
      const g = set({ hand: ["m:EB03-010"], top: five });
      play(g, "m");
      expect(targets(g)).toEqual(["a", "c", "e"]);
      take(g, pickId);
      expect(hand(g, "p1")).toEqual([pickId]);
      order(g, 3, 2, 0, 1);
      expect(deck(g, "p1")[0]).toBe("f");
      expect(deck(g, "p1").slice(-4)).toEqual(rest);
      expect(offers(g)).toEqual([]);
    }
  });
  it("may take nothing", () => {
    const g = set({ hand: ["m:EB03-010"], top: five });
    play(g, "m");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("f");
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: ["m:EB03-010"] });
    attack(g, FOE, ME);
    block(g, "m");
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(board(g, "p1")).toEqual(["m"]);
  });
});
