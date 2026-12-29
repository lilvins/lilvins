// Referee tests, group G08: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import {
  accept,
  activate,
  active,
  bare,
  block,
  board,
  canActivate,
  canAttack,
  canBlock,
  canCounter,
  canDecline,
  canPlay,
  canTrigger,
  cards,
  choose,
  counterEvent,
  deck,
  decline,
  defense,
  dons,
  finish,
  hand,
  isRested,
  life,
  lifeOf,
  noDefense,
  order,
  play,
  rested,
  strike,
  targets,
  toCounter,
  trash,
  trigger,
  untilTurn,
} from "./C-help.js";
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
  if (t.tired) b.withRestedLeader("p1");
  return b.build();
};
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const given = (g: Game, id: string, p: PlayerId = "p1") => {
  const side = g.state.players[p];
  return id === `${p}-leader`
    ? side.leaderAttachedDon.length
    : side.board.find((c) => c.instanceId === id)!.attachedDon!.length;
};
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
/** Returns DON!! for a cost, from one pool as long as the engine asks which. */
const pay = (g: Game, n: number, pool = "active") => {
  accept(g);
  for (let i = 0; i < n; i += 1) {
    const asked = offers(g).filter((o) => o.includes("return-don"));
    if (asked.length === 0) return;
    take(g, asked.find((o) => o.endsWith(`:${pool}`)) ?? asked[0]!);
  }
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
const faceUp = (g: Game, p: PlayerId = "p1") =>
  g.state.players[p].life.filter((c) => c.faceUp).map((c) => c.instanceId);
/** Printed Counters that can be used now, by card. */
const counters = (g: Game) =>
  [...new Set(g.legalActions(g.player).flatMap((a) => (a.type === "counter" ? [a.cardInstanceId] : [])))].sort();
const useCounter = (g: Game, id: string) => g.play({ type: "counter", cardInstanceId: id });
/** p2's turn: p2 removes a card of p1 with the Event "ko" of its hand. */
const KO5 = "ko:OP18-115"; // K.O., cost 5 or less
const BOUNCE6 = "ko:OP09-058"; // to the hand, cost 6 or less
const hitBy = (g: Game, target: string) => {
  play(g, "ko");
  accept(g);
  choose(g, target);
};
/** Yes to a cost, then these cards. */
const yes = (g: Game, ...picks: string[]) => {
  accept(g);
  for (const id of picks) if (offers(g).length > 0) pick(g, id);
};
const sorted = (list: string[]) => [...list].sort();
const top = (n = 1, p: PlayerId = "p1") => `${p}-deck-${n}`;
const attackOn = (g: Game, target = ME) => {
  attack(g, FOE, target);
  toCounter(g);
};

describe("OP10-109 Basil Hawkins", () => {
  const N = "OP10-109";
  const foes = { turn: "p2" as const, mine: [`h:${N}!`], foeLife: 3 };
  it("K.O.'d by an effect, trashes the opponent's top Life card", () => {
    const g = set({ ...foes, foeHand: [KO5] });
    hitBy(g, "h");
    finishYes(g);
    expect(life(g, "p2")).toEqual(["p2-l-2", "p2-l-3"]);
    expect(trash(g, "p2")).toContain("p2-l-1");
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("K.O.'d in battle does the same", () => {
    const g = set(foes);
    strike(g, FOE, "h");
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(life(g, "p2")).toHaveLength(2);
  });
  it("may trash no Life card", () => {
    const g = set(foes);
    strike(g, FOE, "h");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("returned to the hand, or with no opposing Life, does nothing", () => {
    const g = set({ ...foes, foeHand: [BOUNCE6] });
    hitBy(g, "h");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p2")).toHaveLength(3);
    const none = set({ ...foes, foeHand: [KO5], foeLife: 0 });
    hitBy(none, "h");
    finishYes(none);
    expect(none.state.phase).toBe("main");
    expect(trash(none, "p1")).toEqual(["h"]);
  });
  it("[Trigger]: draws two, then trashes one", () => {
    const g = hit(N, { hand: ["x:FIX-002"] });
    trigger(g);
    expect(targets(g)).toEqual(["x", top(1), top(2)].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(sorted(trash(g, "p1"))).toEqual(["t", "x"]);
    expect(life(g, "p2")).toHaveLength(3);
  });
});

describe("OP13-054 Yamato", () => {
  const N = "OP13-054";
  it("with three Life cards draws two and gives a rested DON!! to the Leader", () => {
    const g = set({ hand: [`y:${N}`], life: 3 });
    play(g, "y");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    mostDon(g);
    if (offers(g).length > 0) finishYes(g);
    expect([given(g, ME), rested(g, "p1"), active(g, "p1")]).toEqual([1, 4, 5]);
  });
  it("with four Life cards does neither", () => {
    const g = set({ hand: [`y:${N}`], life: 4 });
    play(g, "y");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
    expect(given(g, ME)).toBe(0);
  });
  it("may give no DON!!", () => {
    const g = set({ hand: [`y:${N}`], life: 0 });
    play(g, "y");
    expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
    if (canDecline(g)) decline(g);
    else take(g, "don-0");
    expect(given(g, ME)).toBe(0);
    expect(hand(g, "p1")).toHaveLength(2);
  });
});

/** "Look at three, take one of a type, the rest below", on play. */
const threeDeep = (n: string, good: string[], bad: string[]) => {
  it("takes one card of the type among three, any kind of card, and orders the rest below", () => {
    const g = set({ hand: [`k:${n}`], top: [`a:${good[0]}`, `b:${good[1]}`, `c:${bad[0]}`, `d:${good[0]}`] });
    play(g, "k");
    expect(tails(g).filter((o) => o.length === 1)).toEqual(["a", "b"]);
    pick(g, "b");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(deck(g, "p1").slice(-2)).toEqual(["c", "a"]);
  });
  it("may take none", () => {
    const g = set({ hand: [`k:${n}`], top: [`a:${good[0]}`] });
    play(g, "k");
    expect(canDecline(g)).toBe(true);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(deck(g, "p1").slice(-3))).toEqual(["a", top(1), top(2)]);
    expect(deck(g, "p1")).toHaveLength(21);
  });
  it("does not offer another type", () => {
    const g = set({ hand: [`k:${n}`], top: bad.map((b, i) => `b${i}:${b}`) });
    play(g, "k");
    expect(tails(g).filter((o) => /^b\d$/.test(o))).toEqual([]);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
  });
};

describe("OP15-108 Nami", () => {
  threeDeep("OP15-108", ["OP08-099", "OP05-114"], ["FIX-001", "OP05-044"]);
  it("can take another copy of itself", () => {
    const g = set({ hand: ["k:OP15-108"], top: ["a:OP15-108"] });
    play(g, "k");
    pick(g, "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
});

describe("OP17-061 Lead Performers", () => {
  const N = "OP17-061";
  const L = "OP17-058";
  it("returns a DON!! to put the top card of the deck on the Life cards", () => {
    const g = set({ lead: L, hand: [`p:${N}`] });
    play(g, "p");
    pay(g, 1);
    finishYes(g);
    expect(life(g, "p1")).toEqual([top(1), "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect(faceUp(g)).toEqual([]);
    expect(don(g)).toBe(9);
  });
  it("may keep the DON!!, or return it and add nothing", () => {
    const g = set({ lead: L, hand: [`p:${N}`] });
    play(g, "p");
    decline(g);
    expect([don(g), life(g, "p1").length]).toEqual([10, 3]);
    const paid = set({ lead: L, hand: [`p:${N}`] });
    play(paid, "p");
    pay(paid, 1);
    expect(canDecline(paid)).toBe(true);
    decline(paid);
    expect([don(paid), life(paid, "p1").length]).toEqual([9, 3]);
  });
  it("adds no Life card with a Leader of another type", () => {
    const g = set({ hand: [`p:${N}`] });
    play(g, "p");
    if (offers(g).length > 0) {
      pay(g, 1);
      finishYes(g);
    }
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("trashes itself to play a King, Queen or Jack from the hand, at no cost, with any Leader", () => {
    const g = set({ mine: [`p:${N}*`], hand: ["k:OP08-060", "q:OP08-080", "j:OP08-084", "w:OP17-006", "z:OP17-061"], don: {} });
    activate(g, "p");
    accept(g);
    expect(trash(g, "p1")).toEqual(["p"]);
    expect(targets(g)).toEqual(["j", "k", "q"]);
    expect(canDecline(g)).toBe(true);
    take(g, "j");
    finish(g);
    expect(cardsOnField(g)).toEqual(["OP08-084"]);
    expect(isRested(g, "p1", "j")).toBe(false);
  });
  it("does not reach the trash", () => {
    const g = set({ mine: [`p:${N}`], trash: ["k:OP08-060"] });
    if (canActivate(g, "p")) {
      activate(g, "p");
      finishYes(g);
    }
    expect(trash(g, "p1")).toContain("k");
  });
});

describe("OP06-106 Kouzuki Hiyori", () => {
  const N = "OP06-106";
  it.each(["p1-life-1", "p1-life-3"])("takes %s to the hand, then puts a hand card face-down on top", (which) => {
    const g = set({ hand: [`h:${N}`, "x:FIX-002"] });
    play(g, "h");
    accept(g);
    if (!hand(g, "p1").some((c) => c.includes("life"))) {
      const end = which === "p1-life-1" ? /top/ : /bottom/;
      take(g, offers(g).find((o) => o === which || end.test(o))!);
    }
    expect(hand(g, "p1")).toContain(which);
    expect(targets(g)).toEqual([which, "x"].sort());
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(life(g, "p1")[0]).toBe("x");
    expect(life(g, "p1")).toHaveLength(3);
    expect(faceUp(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([which]);
  });
  it("may be refused, or add no card back", () => {
    const g = set({ hand: [`h:${N}`, "x:FIX-002"] });
    play(g, "h");
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
    const taken = set({ hand: [`h:${N}`, "x:FIX-002"] });
    play(taken, "h");
    accept(taken);
    for (let i = 0; i < 3 && life(taken, "p1").length === 3; i += 1) take(taken, targets(taken)[0]!);
    decline(taken);
    expect(life(taken, "p1")).toHaveLength(2);
    expect(hand(taken, "p1")).toHaveLength(2);
  });
  it("cannot be used with no Life card", () => {
    const g = set({ hand: [`h:${N}`, "x:FIX-002"], life: 0 });
    play(g, "h");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toEqual(["x"]);
  });
  it("with a single Life card can swap it", () => {
    const g = set({ hand: [`h:${N}`, "x:FIX-002"], life: 1 });
    play(g, "h");
    accept(g);
    for (let i = 0; i < 3 && life(g, "p1").length > 0; i += 1) take(g, targets(g)[0]!);
    take(g, "x");
    expect(life(g, "p1")).toEqual(["x"]);
  });
});

describe("OP11-099 I'm Gonna Be a Navy Officer!!!", () => {
  const N = "OP11-099";
  const cardsOnTop = ["ok:OP05-044", `same:${N}`, "ev:OP05-057", "fourth:OP12-045"];
  it("takes a Navy card among three, never another copy, and trashes the rest", () => {
    const g = set({ hand: [`e:${N}`], top: cardsOnTop });
    play(g, "e");
    expect(tails(g).filter((o) => ["ok", "same", "ev", "fourth"].includes(o))).toEqual(["ev", "ok"]);
    pick(g, "ev");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(sorted(trash(g, "p1"))).toEqual(["e", "ok", "same"]);
    expect(deck(g, "p1")[0]).toBe("fourth");
    expect(active(g, "p1")).toBe(9);
  });
  it("may take none, and leaves out Former Navy and Neo Navy", () => {
    const g = set({ hand: [`e:${N}`], top: ["f:OP06-005", "n:OP07-002", "ok:OP05-044"] });
    play(g, "e");
    expect(tails(g).filter((o) => ["f", "n", "ok"].includes(o))).toEqual(["ok"]);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(trash(g, "p1"))).toEqual(["e", "f", "n", "ok"]);
  });
  it("[Trigger]: does the same", () => {
    const g = hit(N, { top: ["ok:OP05-044", "b:FIX-001", "c:FIX-001"] });
    trigger(g);
    pick(g, "ok");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ok"]);
    expect(sorted(trash(g, "p1"))).toEqual(["b", "c", "t"]);
  });
});

describe("OP17-063 Kaido", () => {
  const N = "OP17-063";
  it("gives a 1000 Counter to the Characters in hand that have none", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], hand: ["no:OP08-060", "one:FIX-001", "two:OP15-108", "ev:OP05-057"] });
    attackOn(g);
    expect(counters(g)).toEqual(["no", "one", "two"]);
    const before = defense(g);
    useCounter(g, "no");
    expect(defense(g)).toBe(before + 1000);
    useCounter(g, "one");
    expect(defense(g)).toBe(before + 2000);
    useCounter(g, "two");
    expect(defense(g)).toBe(before + 4000);
    expect(sorted(trash(g, "p1"))).toEqual(["no", "one", "two"]);
  });
  it("does it only while on the field, and only for its owner", () => {
    const g = set({ turn: "p2", theirs: [`k:${N}`], hand: ["no:OP08-060", `z:${N}`] });
    attackOn(g);
    expect(counters(g)).toEqual([]);
  });
  it("FAQ: with OP16-118 a Character of 8000 power without Counter is worth 2000", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`, "a:OP16-118"], hand: ["no:OP08-060"] });
    attackOn(g);
    const before = defense(g);
    useCounter(g, "no");
    expect(defense(g)).toBe(before + 2000);
  });
  it("played this turn, returns a DON!! to K.O. a Character of cost 6 at most, once per turn", () => {
    const g = set({ mine: [`k:${N}*`], theirs: ["six:OP12-045", "seven:OP08-065", "one:FIX-001"] });
    activate(g, "k");
    pay(g, 1);
    expect(targets(g)).toEqual(["one", "six"]);
    expect(canDecline(g)).toBe(true);
    take(g, "six");
    expect(trash(g, "p2")).toEqual(["six"]);
    expect(don(g)).toBe(9);
    expect(canActivate(g, "k")).toBe(false);
  });
  it("negates first: no [On K.O.], and no protection from K.O.", () => {
    const g = set({ mine: [`k:${N}*`], theirs: ["c:OP18-010"], foeTrash: ["one:FIX-001"] });
    activate(g, "k");
    pay(g, 1);
    choose(g, "c");
    expect(trash(g, "p2")).toContain("c");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p2")).toEqual([]);
    const wall = set({ mine: [`k:${N}*`], theirs: ["b:OP09-086"] });
    activate(wall, "k");
    pay(wall, 1);
    choose(wall, "b");
    expect(trash(wall, "p2")).toEqual(["b"]);
  });
  it("does nothing on a later turn", () => {
    const g = set({ mine: [`k:${N}`], theirs: ["one:FIX-001"] });
    if (canActivate(g, "k")) {
      activate(g, "k");
      finishYes(g);
    }
    expect(trash(g, "p2")).toEqual([]);
  });
  it("cannot be used without DON!!", () => {
    expect(canActivate(set({ mine: [`k:${N}*`], theirs: ["one:FIX-001"], don: {} }), "k")).toBe(false);
  });
});

describe("OP11-107 Topknot Neptunian", () => {
  const N = "OP11-107";
  const L = "OP11-022";
  const UP = "u:FIX-001^";
  it("turns the top Life card face-down and stands up at the end of the turn", () => {
    const g = set({ lead: L, mine: [`n:${N}!`], life: [UP, "v:FIX-001^"] });
    activate(g, "n");
    yes(g, "u");
    expect(faceUp(g)).toEqual(["v"]);
    expect(isRested(g, "p1", "n")).toBe(true);
    expect(canActivate(g, "n")).toBe(false);
    untilTurn(g, 12);
    expect(isRested(g, "p1", "n")).toBe(false);
  });
  it("also stands up when it was rested after using it", () => {
    const g = set({ lead: L, mine: [`n:${N}`], life: [UP] });
    activate(g, "n");
    yes(g, "u");
    strike(g, "n", FOE);
    settle(g);
    expect(isRested(g, "p1", "n")).toBe(true);
    untilTurn(g, 12);
    expect(isRested(g, "p1", "n")).toBe(false);
  });
  it("stays rested when it is not used", () => {
    const g = set({ lead: L, mine: [`n:${N}!`], life: [UP] });
    untilTurn(g, 12);
    expect(isRested(g, "p1", "n")).toBe(true);
  });
  it("cannot be used with the top card face-down, or no Life", () => {
    expect(canActivate(set({ lead: L, mine: [`n:${N}!`], life: ["d:FIX-001", UP] }), "n")).toBe(false);
    expect(canActivate(set({ lead: L, mine: [`n:${N}!`], life: 0 }), "n")).toBe(false);
  });
  it("does nothing for a Leader other than Shirahoshi", () => {
    const g = set({ mine: [`n:${N}!`], life: [UP] });
    if (canActivate(g, "n")) {
      activate(g, "n");
      finishYes(g);
    }
    untilTurn(g, 12);
    expect(isRested(g, "p1", "n")).toBe(true);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`n:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "n")).toBe(true);
  });
});

describe("OP16-113 Boa Marigold", () => {
  const N = "OP16-113";
  it.each([[2, true], [3, false], [0, true]])("with %i Life cards can block: %s", (n, can) => {
    const g = set({ turn: "p2", mine: [`m:${N}`], life: n });
    attack(g, FOE, ME);
    expect(g.state.phase === "block" && canBlock(g, "m")).toBe(can);
  });
  it("cannot block when rested", () => {
    const g = set({ turn: "p2", mine: [`m:${N}!`], life: 2 });
    attack(g, FOE, ME);
    expect(g.state.phase === "block" && canBlock(g, "m")).toBe(false);
  });
  it("[Trigger]: is played with a Kuja Pirates Leader", () => {
    const g = hit(N, { lead: "OP07-038" });
    trigger(g);
    expect(cardsOnField(g)).toEqual([N]);
    expect(hand(g, "p1")).toEqual([]);
    expect(active(g, "p1")).toBe(10);
  });
  it("[Trigger]: is not played with another Leader", () => {
    const g = hit(N);
    if (canTrigger(g)) trigger(g);
    settle(g);
    expect(cardsOnField(g)).toEqual([]);
  });
});

describe("OP18-039 Gum-Gum Giant Axe", () => {
  const N = "OP18-039";
  const luffy = (t: Table = {}) => set({ lead: "ST14-001", turn: "p2", hand: [`e:${N}`], ...t });
  const use = (g: Game, id: string) => {
    attackOn(g);
    counterEvent(g, "e");
    pick(g, id);
  };
  it("gives 2000 to the Luffy Leader for the battle and draws while the Leader is active", () => {
    const g = luffy({ mine: ["l:P-022", "z:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    expect(tails(g).filter((o) => o !== "skip" && o !== "done")).toEqual(["l", ME].sort());
    pick(g, ME);
    expect(defense(g)).toBe(7000);
    expect(hand(g, "p1")).toEqual([top(1)]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("can go to a Luffy Character, even one that is not attacked", () => {
    const g = luffy({ mine: ["l:P-022"] });
    use(g, "l");
    expect(pw(g, "l")).toBe(8000);
    expect(defense(g)).toBe(5000);
    settle(g);
    expect(pw(g, "l")).toBe(6000);
  });
  it("does not draw with the Leader rested", () => {
    const g = luffy({ tired: true, mine: ["l:P-022"] });
    use(g, ME);
    expect(defense(g)).toBe(7000);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("can choose nobody and still draw, any Leader", () => {
    const g = luffy({ mine: ["l:P-022"] });
    attackOn(g);
    counterEvent(g, "e");
    decline(g);
    expect(defense(g)).toBe(5000);
    expect(hand(g, "p1")).toEqual([top(1)]);
    const other = set({ turn: "p2", hand: [`e:${N}`] });
    attackOn(other);
    counterEvent(other, "e");
    finish(other);
    expect(defense(other)).toBe(5000);
    expect(hand(other, "p1")).toEqual([top(1)]);
  });
  it("costs a DON!! and cannot be played in the own main phase", () => {
    const g = luffy({ don: {} });
    attackOn(g);
    expect(canCounter(g, "e")).toBe(false);
    expect(canPlay(set({ lead: "ST14-001", hand: [`e:${N}`] }), "e")).toBe(false);
  });
});

describe("ST37-005 Nami", () => {
  const N = "ST37-005";
  it("trashes itself to take 2000 from an opposing Character for the turn", () => {
    const g = set({ lead: "EB03-001", mine: [`n:${N}*`, "z:FIX-001"], theirs: ["x:FIX-002", "y:FIX-001"] });
    activate(g, "n");
    accept(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect([pw(g, "x", "p2"), pw(g, "y", "p2"), pw(g, FOE, "p2")]).toEqual([2000, 2000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("takes nothing with a Leader of another type", () => {
    const g = set({ mine: [`n:${N}`], theirs: ["x:FIX-002"] });
    if (canActivate(g, "n")) {
      activate(g, "n");
      finishYes(g);
    }
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("can be used when rested", () => {
    const g = set({ lead: "EB03-001", mine: [`n:${N}!`], theirs: ["x:FIX-002"] });
    activate(g, "n");
    yes(g, "x");
    expect(pw(g, "x", "p2")).toBe(2000);
  });
});

describe("EB04-016 Bird Neptunian", () => {
  const N = "EB04-016";
  const stand = (g: Game, id: string) => {
    activate(g, id);
    accept(g);
    mostDon(g);
  };
  it("stands up one DON!!, then no other Character effect can this turn", () => {
    const g = set({ mine: [`n:${N}*`, "m:OP10-030", "u:OP07-021"], don: { active: 3, rested: 4 } });
    stand(g, "n");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 3]);
    if (canActivate(g, "m")) stand(g, "m");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 3]);
    untilTurn(g, 12);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 3]);
  });
  it("does not stop the effect of a Leader", () => {
    const g = set({ lead: "OP10-001", mine: [`n:${N}`], don: { active: 3, rested: 4 } });
    stand(g, "n");
    stand(g, ME);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([6, 1]);
  });
  it("the prohibition ends with the turn", () => {
    const g = set({ mine: [`n:${N}`], hand: ["q:FIX-001"], don: { active: 3, rested: 4 } });
    stand(g, "n");
    untilTurn(g, 13);
    play(g, "q");
    const before = active(g, "p1");
    stand(g, "n");
    expect(active(g, "p1")).toBe(before + 1);
  });
  it.each([[2, true], [1, false]])("attacking next to %i other Neptunians rests a Character of cost 8 or less: %s", (n, works) => {
    const g = set({ mine: [`n:${N}`, ...["a:OP11-026", "b:OP11-033"].slice(0, n), "z:FIX-001"], theirs: ["eight:OP05-044", "ten:P-041", "one:FIX-001"] });
    attack(g, "n", FOE);
    expect(targets(g)).toEqual(works ? ["eight", "one"] : []);
    if (!works) return;
    expect(canDecline(g)).toBe(true);
    take(g, "eight");
    expect(isRested(g, "p2", "eight")).toBe(true);
    expect(isRested(g, "p2", "one")).toBe(false);
  });
});

describe("OP11-036 Spotted Neptunian", () => {
  const N = "OP11-036";
  const pile = ["n:OP11-026", "s:OP12-102", "x:FIX-001", "f:OP06-037", `me:${N}`, "sixth:OP11-033"];
  it("takes a Neptunian or a Shirahoshi among five and orders the rest below", () => {
    const g = set({ lead: "OP11-022", hand: [`k:${N}`], top: pile });
    play(g, "k");
    expect(tails(g).filter((o) => ["n", "s", "x", "f", "me", "sixth"].includes(o))).toEqual(["me", "n", "s"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "s");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["s"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
    expect(deck(g, "p1").slice(-4)).toEqual(["me", "f", "x", "n"]);
  });
  it("may take none", () => {
    const g = set({ lead: "OP11-022", hand: [`k:${N}`], top: pile });
    play(g, "k");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(deck(g, "p1").slice(-5))).toEqual(["f", "me", "n", "s", "x"]);
  });
  it("does nothing with another Leader", () => {
    const g = set({ hand: [`k:${N}`], top: pile });
    play(g, "k");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("n");
  });
});

describe("OP16-011 Vista", () => {
  const N = "OP16-011";
  it("reveals a Character of exactly 8000 to draw", () => {
    const g = set({ hand: [`v:${N}`, "e:OP12-045", "n:OP08-065", "s:OP11-033"] });
    play(g, "v");
    accept(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["e"]);
      take(g, "e");
    }
    expect(sorted(hand(g, "p1"))).toEqual(["e", "n", top(1), "s"].sort());
  });
  it("cannot with 7000 or 9000 only, and may be refused", () => {
    const g = set({ hand: [`v:${N}`, "n:OP08-065", "s:OP11-033"] });
    play(g, "v");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["n", "s"]);
    const no = set({ hand: [`v:${N}`, "e:OP12-045"] });
    play(no, "v");
    decline(no);
    expect(hand(no, "p1")).toEqual(["e"]);
  });
  const foes = ["a:FIX-001", "b:OP15-040", "c:ST37-005", "d:ST12-009"];
  it("attacking with a DON!! K.O.s two Characters of base power 2000 or less", () => {
    const g = set({ mine: [`v:${N}`], theirs: foes, don: { active: 3, on: { v: 1 } } });
    attack(g, "v", FOE);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    expect(targets(g)).toEqual(["b", "c"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c");
    expect(sorted(trash(g, "p2"))).toEqual(["a", "c"]);
    expect(offers(g)).toEqual([]);
  });
  it("can K.O. only one, or none", () => {
    for (const n of [1, 0]) {
      const g = set({ mine: [`v:${N}`], theirs: foes, don: { on: { v: 1 } } });
      attack(g, "v", FOE);
      if (n === 1) take(g, "b");
      decline(g);
      expect(trash(g, "p2")).toEqual(n === 1 ? ["b"] : []);
    }
  });
  it("does nothing without a DON!!", () => {
    const g = set({ mine: [`v:${N}`], theirs: foes });
    attack(g, "v", FOE);
    expect(offers(g)).toEqual([]);
  });
  it("looks at the base power, not at the current one", () => {
    const g = set({ lead: "EB03-001", foe: "OP10-001", mine: [`v:${N}`, "n:ST37-005"], theirs: ["low:FIX-002", "up:ST21-007"], don: { on: { v: 1 } } });
    activate(g, "n");
    yes(g, "low");
    expect([pw(g, "low", "p2"), pw(g, "up", "p2")]).toEqual([2000, 3000]);
    attack(g, "v", FOE);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["up"]);
      take(g, "up");
    }
    expect(trash(g, "p2")).toEqual(["up"]);
  });
});

describe("OP17-083 Jinbe", () => {
  const N = "OP17-083";
  const JACK = "OP08-084"; // cost 11 by itself, 12 with the Leader's DON!!
  it.each([[1, true], [0, false]])("with a cost %i over 11 on the own side has 3000 more and can block: %s", (n, on) => {
    const g = set({ lead: "ST14-001", turn: "p2", mine: [`j:${N}`, `k:${JACK}`], don: { leader: n } });
    expect(cost(g.state, "p1", "k")).toBe(11 + n);
    expect(pw(g, "j")).toBe(on ? 5000 : 2000);
    attack(g, FOE, ME);
    expect(g.state.phase === "block" && canBlock(g, "j")).toBe(on);
  });
  it("counts a Character of the opponent", () => {
    const g = set({ foe: "ST14-001", turn: "p2", mine: [`j:${N}`], theirs: [`k:${JACK}`], foeDon: { active: 2, leader: 1 } });
    expect(pw(g, "j")).toBe(5000);
    attack(g, FOE, ME);
    block(g, "j");
    expect(g.state.activeAttack!.targetInstanceId).toBe("j");
  });
  it("loses it when that Character leaves", () => {
    const g = set({ foe: "ST14-001", mine: [`j:${N}`], theirs: [`k:${JACK}`], foeDon: { leader: 1 } });
    expect(pw(g, "j")).toBe(5000);
    g.state.players.p2.board = [];
    expect(pw(g, "j")).toBe(2000);
  });
});

describe("OP18-010 Tony Tony.Chopper", () => {
  const N = "OP18-010";
  const T = ["four:FIX-002", "five:OP05-012", "ev:OP05-057", "one:FIX-001"];
  it("K.O.'d, brings back a Character of 4000 power at most", () => {
    const g = set({ turn: "p2", mine: [`c:${N}`], trash: T, foeHand: [KO5] });
    hitBy(g, "c");
    expect(g.player).toBe("p1");
    accept(g);
    expect(tails(g).filter((o) => ["four", "five", "ev", "one", "c"].includes(o))).toEqual(["four", "one"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "four");
    expect(hand(g, "p1")).toEqual(["four"]);
    expect(trash(g, "p1")).toContain("c");
  });
  it("in battle too, and may bring back nobody", () => {
    const g = set({ turn: "p2", mine: [`c:${N}!`], trash: T });
    strike(g, FOE, "c");
    expect(tails(g)).toContain("one");
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("returned to the hand, does nothing", () => {
    const g = set({ turn: "p2", mine: [`c:${N}`], trash: T, foeHand: [BOUNCE6] });
    hitBy(g, "c");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(1);
  });
});

describe("ST26-005 Monkey.D.Luffy", () => {
  const N = "ST26-005";
  const MIX = "EB02-010";
  const start = (t: Table = {}) => set({ lead: MIX, hand: [`l:${N}`], ...t });
  it("on play returns two DON!! to give the Leader a base of 7000 until the end of the opponent's turn", () => {
    const g = start();
    play(g, "l");
    pay(g, 2);
    expect(don(g)).toBe(8);
    expect(pw(g, ME)).toBe(7000);
    g.play({ type: "attach-don", targetInstanceId: ME });
    expect(pw(g, ME)).toBe(8000);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("does it attacking, and a second time changes nothing", () => {
    const g = set({ lead: MIX, mine: [`l:${N}`], hand: [`m:${N}`] });
    attack(g, "l", FOE);
    pay(g, 2);
    expect([pw(g, ME), don(g)]).toEqual([7000, 8]);
    settle(g);
    play(g, "m");
    pay(g, 2);
    expect(pw(g, ME)).toBe(7000);
  });
  it("may be refused", () => {
    const g = start();
    play(g, "l");
    decline(g);
    expect([pw(g, ME), don(g)]).toEqual([5000, 10]);
  });
  it.each([
    ["the opponent has 5 DON!!, given ones included", MIX, { active: 2, rested: 1, leader: 2 }, 7000],
    ["the opponent has 4 DON!!", MIX, { active: 4 }, 5000],
    ["the Leader has one colour", "OP05-060", { active: 10 }, 5000],
    ["the Leader has two colours and another type", "OP05-041", { active: 10 }, 5000],
  ] as [string, string, Dons, number][])("when %s", (_, lead, foeDon, result) => {
    const g = start({ lead, foeDon });
    play(g, "l");
    if (offers(g).length > 0) pay(g, 2);
    expect(pw(g, ME)).toBe(result);
  });
});

describe("ST36-005 Eustass\"Captain\"Kid", () => {
  const N = "ST36-005";
  const target = (g: Game) => g.state.activeAttack!.targetInstanceId;
  const face = (g: Game, end: "top" | "bottom", id: string) => {
    for (let i = 0; i < 3 && offers(g).length > 0; i += 1) {
      const found = offers(g).find((o) => tail(o) === id || o.includes(end));
      if (found) return take(g, found);
      accept(g);
    }
  };
  it("under attack turns the top Life card face-down and takes the attack on itself, once per turn", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], theirs: ["x:FIX-002"], life: ["u:FIX-001^", "v:FIX-001^"] });
    attack(g, FOE, ME);
    face(g, "top", "u");
    choose(g, "k");
    expect(target(g)).toBe("k");
    expect(faceUp(g)).toEqual(["v"]);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    attack(g, "x", ME);
    expect(offers(g)).toEqual([]);
  });
  it("can turn the bottom card instead", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], life: ["u:FIX-001^", "v:FIX-001", "w:FIX-001^"] });
    attack(g, FOE, ME);
    face(g, "bottom", "w");
    choose(g, "k");
    expect(faceUp(g)).toEqual(["u"]);
    expect(target(g)).toBe("k");
  });
  it("can point to another Kid with 5000 base power, not to one with 4000", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`, "five:OP14-014", "four:P-003", "z:OP10-101"], life: ["u:FIX-001^"] });
    attack(g, FOE, ME);
    accept(g);
    if (!targets(g).includes("five")) face(g, "top", "u");
    expect(targets(g)).toEqual(["five", "k"]);
    take(g, "five");
    expect(target(g)).toBe("five");
  });
  it("FAQ: cannot with top and bottom face-down, even if the middle is face-up", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], life: ["u:FIX-001", "v:FIX-001^", "w:FIX-001"] });
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
  });
  it("may be refused", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], life: ["u:FIX-001^"] });
    attack(g, FOE, ME);
    decline(g);
    expect([target(g), faceUp(g).length]).toEqual([ME, 1]);
  });
  it("in the own turn turns a Life card face-up to give a rested DON!! to the Leader, once per turn", () => {
    const g = set({ mine: [`k:${N}*`], life: ["u:FIX-001", "v:FIX-001", "w:FIX-001"], don: { active: 2, rested: 2 } });
    activate(g, "k");
    face(g, "bottom", "w");
    mostDon(g);
    finishYes(g);
    expect(faceUp(g)).toEqual(["w"]);
    expect([given(g, ME), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 2]);
    expect(canActivate(g, "k")).toBe(false);
  });
  it("FAQ: cannot with top and bottom already face-up", () => {
    const g = set({ mine: [`k:${N}`], life: ["u:FIX-001^", "v:FIX-001", "w:FIX-001^"], don: { active: 2, rested: 2 } });
    expect(canActivate(g, "k")).toBe(false);
  });
});

describe("OP14-078 Bullet String", () => {
  const N = "OP14-078";
  const L = "OP12-061";
  it("gives 4000 in the battle, of which 2000 last for the turn", () => {
    const g = set({ lead: L, turn: "p2", hand: [`e:${N}`], mine: ["c:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    pay(g, 1);
    expect(targets(g)).toEqual(["c", ME].sort());
    take(g, ME);
    expect(defense(g)).toBe(9000);
    expect(don(g)).toBe(9);
    settle(g);
    expect(pw(g, ME)).toBe(7000);
    expect(life(g, "p1")).toHaveLength(3);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("can go to a Character that is not attacked", () => {
    const g = set({ lead: L, turn: "p2", hand: [`e:${N}`], mine: ["c:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    pay(g, 1);
    take(g, "c");
    expect(pw(g, "c")).toBe(6000);
    settle(g);
    expect(pw(g, "c")).toBe(4000);
  });
  it("can choose nobody", () => {
    const g = set({ lead: L, turn: "p2", hand: [`e:${N}`] });
    attackOn(g);
    counterEvent(g, "e");
    pay(g, 1);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(defense(g)).toBe(5000);
  });
  it("FAQ: gives nothing with another Leader", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`] });
    attackOn(g);
    if (canCounter(g, "e")) {
      counterEvent(g, "e");
      finishYes(g);
    }
    expect(defense(g)).toBe(5000);
    expect(pw(g, ME)).toBe(5000);
  });
  it("needs two active DON!! for its cost", () => {
    const g = set({ lead: L, turn: "p2", hand: [`e:${N}`], don: { active: 1, rested: 5 } });
    attackOn(g);
    expect(canCounter(g, "e")).toBe(false);
  });
});

/** "Look at five, take one of a type": the pile holds two good cards, two bad ones, one more, and a good sixth. */
const fiveDeep = (n: string, lead: string | undefined, good: [string, string], bad: [string, string]) => {
  const start = () => {
    const g = set({ lead, hand: [`k:${n}`], top: [`a:${good[0]}`, `b:${good[1]}`, `c:${bad[0]}`, `d:${bad[1]}`, "e:FIX-001", `f:${good[0]}`] });
    play(g, "k");
    return g;
  };
  it("takes one card of the type among five and orders the rest below", () => {
    const g = start();
    expect(tails(g).filter((o) => /^[a-f]$/.test(o))).toEqual(["a", "b"]);
    pick(g, "b");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "d", "c", "a"]);
  });
  it("may take none", () => {
    const g = start();
    expect(canDecline(g)).toBe(true);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(deck(g, "p1").slice(-5))).toEqual(["a", "b", "c", "d", "e"]);
  });
};

describe("OP17-019 I Don't Have Time to Chat with Snot-Nosed Brats", () => {
  const N = "OP17-019";
  fiveDeep(N, undefined, ["OP17-006", "ST22-004"], ["OP05-044", "OP09-006"]);
  it("an Event and a Former Whitebeard Pirates count too", () => {
    const g = set({ hand: [`k:${N}`], top: ["a:ST22-015", "b:ST28-002", `c:${N}`] });
    play(g, "k");
    expect(tails(g).filter((o) => /^[abc]$/.test(o))).toEqual(["a", "b", "c"]);
  });
  it("[Trigger]: the Leader has 1000 more for the turn", () => {
    const g = hit(N);
    trigger(g);
    settle(g);
    expect(pw(g, ME)).toBe(6000);
    expect(trash(g, "p1")).toEqual(["t"]);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP18-015 Eyelashes", () => {
  const N = "OP18-015";
  const under = (t: Table = {}) => {
    const g = set({ lead: "EB03-001", turn: "p2", mine: [`e:${N}`], theirs: ["x:P-022", "y:FIX-002"], ...t });
    attack(g, "x", ME);
    return g;
  };
  it("under attack trashes itself to take 3000 from the attacker for the turn", () => {
    const g = under();
    accept(g);
    expect(targets(g)).toEqual([FOE, "x", "y"].sort());
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(pw(g, "x", "p2")).toBe(3000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, "x", "p2")).toBe(3000);
    untilTurn(g, 13);
    expect(pw(g, "x", "p2")).toBe(6000);
  });
  it("FAQ: can choose the Leader that did not attack", () => {
    const g = under();
    accept(g);
    take(g, FOE);
    expect([pw(g, FOE, "p2"), pw(g, "x", "p2")]).toEqual([2000, 6000]);
  });
  it("may be refused", () => {
    const g = under();
    decline(g);
    expect(board(g, "p1")).toEqual(["e"]);
    expect(pw(g, "x", "p2")).toBe(6000);
  });
  it("takes nothing with another Leader, and nothing in the own turn", () => {
    const g = under({ lead: "FIX-LEADER-R" });
    if (offers(g).length > 0) finishYes(g);
    expect([pw(g, "x", "p2"), pw(g, FOE, "p2")]).toEqual([6000, 5000]);
    const own = set({ lead: "EB03-001", mine: [`e:${N}`] });
    attack(own, ME, FOE);
    expect(offers(own)).toEqual([]);
  });
});

describe("EB04-061 Monkey.D.Luffy", () => {
  const N = "EB04-061";
  it.each([[1, true], [0, true], [2, false]])("with %i Life cards costs 9: %s", (n, cheap) => {
    expect(canPlay(set({ hand: [`l:${N}`], life: n, don: { active: 9 } }), "l")).toBe(cheap);
    expect(canPlay(set({ hand: [`l:${N}`], life: n, don: { active: 8 } }), "l")).toBe(false);
  });
  it("trashing a card, gives the Leader 2000 and itself [Blocker] through the opponent's turn", () => {
    const g = set({ hand: [`l:${N}`, "x:FIX-001"] });
    play(g, "l");
    yes(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(7000);
    attack(g, FOE, ME);
    expect(g.state.phase === "block" && canBlock(g, "l")).toBe(true);
    settle(g);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
    untilTurn(g, 14);
    attack(g, FOE, ME);
    expect(g.state.phase === "block" && canBlock(g, "l")).toBe(false);
  });
  it("refused, gives neither", () => {
    const g = set({ hand: [`l:${N}`, "x:FIX-001"] });
    play(g, "l");
    decline(g);
    expect(hand(g, "p1")).toEqual(["x"]);
    expect(pw(g, ME)).toBe(5000);
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(g.state.phase === "block" && canBlock(g, "l")).toBe(false);
  });
  it("cannot be paid with an empty hand", () => {
    const g = set({ hand: [`l:${N}`] });
    play(g, "l");
    expect(offers(g)).toEqual([]);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP17-036 Withdraw Now and Allow Me to Save Face", () => {
  const N = "OP17-036";
  const foes = ["six:OP12-045", "seven:OP08-065!", "one:FIX-001!", "two:FIX-002!", "up:OP05-012"];
  it("rests six DON!! to rest a Character, then K.O.s two rested ones of cost 6 at most", () => {
    const g = set({ hand: [`e:${N}`], theirs: foes, don: { active: 7 } });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(expect.arrayContaining(["six", "up"]));
    take(g, "six");
    expect(isRested(g, "p2", "six")).toBe(true);
    expect(rested(g, "p1")).toBe(7);
    expect(targets(g)).toEqual(["one", "six", "two"]);
    take(g, "six");
    expect(canDecline(g)).toBe(true);
    take(g, "one");
    expect(offers(g)).toEqual([]);
    expect(sorted(trash(g, "p2"))).toEqual(["one", "six"]);
  });
  it("can rest nobody and still K.O., one or none", () => {
    for (const n of [1, 0]) {
      const g = set({ hand: [`e:${N}`], theirs: foes });
      play(g, "e");
      accept(g);
      decline(g);
      expect(targets(g)).toEqual(["one", "two"]);
      if (n === 1) take(g, "two");
      decline(g);
      expect(trash(g, "p2")).toEqual(n === 1 ? ["two"] : []);
      expect(isRested(g, "p2", "six")).toBe(false);
    }
  });
  it("does nothing when the six DON!! are refused or missing", () => {
    const g = set({ hand: [`e:${N}`], theirs: foes });
    play(g, "e");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([active(g, "p1"), trash(g, "p2").length]).toEqual([9, 0]);
    const few = set({ hand: [`e:${N}`], theirs: foes, don: { active: 6 } });
    if (canPlay(few, "e")) {
      play(few, "e");
      expect(offers(few)).toEqual([]);
    }
    expect(trash(few, "p2")).toEqual([]);
  });
  it("as a Counter gives 4000 to a Shanks only", () => {
    const g = set({ lead: "OP17-020", turn: "p2", hand: [`e:${N}`], mine: ["s:P-016", "z:OP09-006"] });
    attackOn(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual([ME, "s"].sort());
    expect(canDecline(g)).toBe(true);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    const other = set({ turn: "p2", hand: [`e:${N}`] });
    attackOn(other);
    if (canCounter(other, "e")) {
      counterEvent(other, "e");
      finishYes(other);
    }
    expect(defense(other)).toBe(5000);
  });
});

describe("OP17-037 Are You That Afraid of the New Era?!!", () => {
  const N = "OP17-037";
  fiveDeep(N, undefined, ["OP09-006", "OP17-021"], ["OP17-006", "P-022"]);
  it("as a Counter rests any own card, a DON!! too, to give 3000 for the battle", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["c:FIX-001", "r:FIX-002!"], stage: "OP06-079", don: { active: 3 } });
    attackOn(g);
    counterEvent(g, "e");
    accept(g);
    const asked = tails(g);
    expect(asked).toEqual(expect.arrayContaining(["c", ME, "stage"]));
    expect(asked).not.toContain("r");
    expect(asked.some((o) => /don/.test(o) && o !== "done")).toBe(true);
    pick(g, "c");
    expect(isRested(g, "p1", "c")).toBe(true);
    expect(targets(g)).toEqual(["c", ME, "r"].sort());
    take(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("paid with a DON!!, rests it", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["c:FIX-001"], don: { active: 3 } });
    attackOn(g);
    counterEvent(g, "e");
    accept(g);
    take(g, offers(g).find((o) => /don/.test(o) && o !== "done")!);
    mostDon(g);
    pick(g, "c");
    expect(pw(g, "c")).toBe(5000);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
  });
  it("gives nothing with nothing left to rest, or refused", () => {
    const g = set({ turn: "p2", tired: true, hand: [`e:${N}`], mine: ["r:FIX-002!"], don: { active: 1, rested: 3 } });
    attackOn(g);
    if (canCounter(g, "e")) {
      counterEvent(g, "e");
      expect(offers(g)).toEqual([]);
    }
    expect(defense(g)).toBe(5000);
    const no = set({ turn: "p2", hand: [`e:${N}`] });
    attackOn(no);
    counterEvent(no, "e");
    decline(no);
    expect([defense(no), active(no, "p1")]).toEqual([5000, 9]);
  });
});

describe("OP18-009 Super Spot-Billed Duck Troops", () => {
  const N = "OP18-009";
  it("can attack the turn it is played", () => {
    const g = set({ hand: [`d:${N}`] });
    play(g, "d");
    expect(canAttack(g, "d", FOE)).toBe(true);
  });
  it("with 9 DON!! on the field, given ones included, trashes itself to play a Karoo", () => {
    const g = set({ mine: [`d:${N}`], hand: ["k:EB02-001", "s:OP18-004", "z:OP18-003"], don: { rested: 6, leader: 3 } });
    activate(g, "d");
    accept(g);
    expect(trash(g, "p1")).toEqual(["d"]);
    expect(targets(g)).toEqual(["k", "s"]);
    expect(canDecline(g)).toBe(true);
    take(g, "k");
    expect(board(g, "p1")).toEqual(["k"]);
    expect(isRested(g, "p1", "k")).toBe(false);
  });
  it("with 8 DON!! plays nobody", () => {
    const g = set({ mine: [`d:${N}`], hand: ["k:EB02-001"], don: { active: 8 } });
    if (canActivate(g, "d")) {
      activate(g, "d");
      finishYes(g);
    }
    expect(hand(g, "p1")).toEqual(["k"]);
  });
  it("does not take a Karoo from the trash", () => {
    const g = set({ mine: [`d:${N}`], trash: ["k:EB02-001"] });
    if (canActivate(g, "d")) {
      activate(g, "d");
      finishYes(g);
    }
    expect(trash(g, "p1")).toContain("k");
  });
});

describe("EB04-011 Scaled Neptunian", () => {
  const N = "EB04-011";
  it("draws one for each Neptunian Character, itself included, then trashes as many", () => {
    const g = set({ hand: [`s:${N}`, "x:FIX-001"], mine: ["a:OP11-026", "b:OP13-010", "z:FIX-001"], theirs: ["q:OP11-033"] });
    play(g, "s");
    expect(hand(g, "p1")).toEqual(["x", top(1), top(2), top(3)]);
    expect(canDecline(g)).toBe(false);
    for (const id of ["x", top(1), top(3)]) take(g, id);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([top(2)]);
    expect(sorted(trash(g, "p1"))).toEqual([top(1), top(3), "x"].sort());
  });
  it("FAQ: alone, draws one and trashes one", () => {
    const g = set({ hand: [`s:${N}`, "x:FIX-001"] });
    play(g, "s");
    take(g, "x");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
  it("the turn it is played can attack rested Characters only, not the Leader", () => {
    const g = set({ mine: [`s:${N}*`], theirs: ["r:FIX-001!", "u:FIX-002"] });
    expect(["r", "u", FOE].map((t) => canAttack(g, "s", t))).toEqual([true, false, false]);
    const later = set({ mine: [`s:${N}`] });
    expect(canAttack(later, "s", FOE)).toBe(true);
  });
});

/** The two Vinsmoke that trade themselves for their bigger self. */
const upgrade = (n: string, big: string, bigBlue: string, wrong: string) => {
  const L = "OP06-042";
  const start = (t: Table = {}) => set({ lead: L, mine: [`v:${n}`], hand: [`h:${big}`, `w:${wrong}`], trash: [`t:${big}`, `u:${bigBlue}`, "z:OP06-065"], ...t });
  it("returns a DON!! and trashes itself to play the bigger one from hand or trash", () => {
    for (const from of ["h", "t"]) {
      const g = start();
      activate(g, "v");
      pay(g, 1);
      expect(don(g)).toBe(9);
      expect(board(g, "p1")).toEqual([]);
      expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["h", "t", "u"]);
      expect(canDecline(g)).toBe(true);
      pick(g, from);
      expect(cardsOnField(g)).toEqual([big]);
      expect(from === "h" ? hand(g, "p1") : trash(g, "p1")).not.toContain(from);
      expect(rested(g, "p1")).toBe(0);
    }
  });
  it("plays nobody with another Leader", () => {
    const g = start({ lead: "OP05-060" });
    if (canActivate(g, "v")) {
      activate(g, "v");
      finishYes(g);
    }
    expect(cardsOnField(g).includes(big)).toBe(false);
  });
  it("cannot be used without a DON!!, and can when just played", () => {
    expect(canActivate(start({ don: {} }), "v")).toBe(false);
    expect(canActivate(start({ mine: [`v:${n}*`] }), "v")).toBe(true);
  });
};
describe("OP06-060 Vinsmoke Ichiji", () => upgrade("OP06-060", "OP06-061", "OP11-043", "OP06-060"));

describe("OP06-061 Vinsmoke Ichiji", () => {
  const N = "OP06-061";
  const start = (foe: number, theirs = ["x:FIX-002", "y:FIX-001"]) => {
    const g = set({ hand: [`i:${N}`], theirs, don: { active: 8 }, foeDon: { active: foe - 1, leader: 1 } });
    play(g, "i");
    return g;
  };
  it.each([8, 9])("with 8 DON!! against %i takes 2000 for the turn and can attack at once", (n) => {
    const g = start(n);
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([2000, 2000]);
    expect(canAttack(g, "i", FOE)).toBe(true);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("against 7 does neither", () => {
    const g = start(7);
    expect(offers(g)).toEqual([]);
    expect(canAttack(g, "i")).toBe(false);
  });
  it("can attack at once even when it weakens nobody", () => {
    const g = start(8);
    decline(g);
    expect(canAttack(g, "i", FOE)).toBe(true);
    expect(canAttack(start(8, []), "i", FOE)).toBe(true);
  });
});

describe("OP06-068 Vinsmoke Reiju", () => {
  upgrade("OP06-068", "OP06-069", "OP11-047", "OP06-068");
  it("does not play a Reiju of another cost", () => {
    const g = set({ lead: "OP06-042", mine: ["v:OP06-068"], hand: ["f:EB03-031", "o:OP07-062"], trash: ["b:OP12-063"] });
    activate(g, "v");
    pay(g, 1);
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["b"]);
  });
});

describe("OP06-079 Kingdom of GERMA", () => {
  const N = "OP06-079";
  const pile = ["a:OP06-061", "b:OP10-064", "c:FIX-001", "d:OP06-078"];
  it("trashes a card and rests to take a GERMA card among three", () => {
    const g = set({ stage: N, hand: ["x:FIX-001", "y:FIX-002"], top: pile });
    activate(g, "stage");
    yes(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(tails(g).filter((o) => /^[a-d]$/.test(o))).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "b");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["y", "b"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(deck(g, "p1").slice(-2)).toEqual(["c", "a"]);
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("an Event or a Stage of the type is good too", () => {
    const g = set({ stage: N, hand: ["x:FIX-001"], top: ["d:OP06-078", `s:${N}`, "f:OP14-066"] });
    activate(g, "stage");
    yes(g, "x");
    expect(tails(g).filter((o) => /^[dsf]$/.test(o))).toEqual(["d", "s"]);
  });
  it("cannot be used with an empty hand", () => {
    expect(canActivate(set({ stage: N, top: pile }), "stage")).toBe(false);
  });
});

describe("OP10-063 Vinsmoke Sanji", () => {
  const N = "OP10-063";
  fiveDeep(N, "OP06-042", ["OP10-064", "OP06-077"], ["OP05-044", "P-022"]);
  it("does nothing with another Leader", () => {
    const g = set({ lead: "OP12-041", hand: [`k:${N}`], top: ["a:OP10-064"] });
    play(g, "k");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("a");
  });
});

describe("OP15-040 Viola", () => threeDeep("OP15-040", ["OP10-031", "OP05-094"], ["FIX-001", "OP14-066"]));

describe("OP16-039 Gum-Gum Twin Jet Pistol", () => {
  const N = "OP16-039";
  const L = "OP16-022";
  const foes = ["three:OP05-012", "four:OP07-027", "one:FIX-001"];
  it("gives a Luffy [Double Attack] for the turn, then rests two Characters of cost 3 or less", () => {
    const g = set({ lead: L, hand: [`e:${N}`], mine: ["l:P-022", "z:FIX-001"], theirs: foes });
    play(g, "e");
    expect(targets(g)).toEqual(["l", ME].sort());
    expect(canDecline(g)).toBe(true);
    take(g, "l");
    expect(targets(g)).toEqual(["one", "three"]);
    take(g, "three");
    expect(canDecline(g)).toBe(true);
    take(g, "one");
    expect(["three", "four", "one"].map((id) => isRested(g, "p2", id))).toEqual([true, false, true]);
    strike(g, "l", FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
    strike(g, ME, FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(0);
  });
  it("can go to the Leader, and ends with the turn", () => {
    const g = set({ lead: L, hand: [`e:${N}`], foeLife: 5 });
    play(g, "e");
    if (offers(g).length > 0) take(g, ME);
    finish(g);
    strike(g, ME, FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(3);
    untilTurn(g, 13);
    strike(g, ME, FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(2);
  });
  it("can rest one or nobody, also with no [Double Attack] given", () => {
    for (const n of [1, 0]) {
      const g = set({ lead: L, hand: [`e:${N}`], theirs: foes });
      play(g, "e");
      decline(g);
      if (n === 1) take(g, "one");
      decline(g);
      expect(["three", "four", "one"].map((id) => isRested(g, "p2", id))).toEqual([false, false, n === 1]);
    }
  });
  it("rests nobody with a Leader that is not of Impel Down", () => {
    const g = set({ lead: "ST14-001", hand: [`e:${N}`], theirs: foes });
    play(g, "e");
    choose(g, ME);
    expect(offers(g)).toEqual([]);
    strike(g, ME, FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
  });
  it("[Trigger]: rests the opposing Leader", () => {
    const g = set({ turn: "p2", life: [`t:${N}`], theirs: ["x:P-022"] });
    strike(g, "x", ME);
    trigger(g);
    finishYes(g);
    expect(g.state.players.p2.leaderRested).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(false);
    expect(canAttack(g, FOE)).toBe(false);
  });
});

describe("OP17-008 Jozu", () => {
  const N = "OP17-008";
  it("makes the base power of the Newgate Leader 8000 until the end of the opponent's turn", () => {
    const g = set({ lead: "OP17-001", hand: [`j:${N}`] });
    play(g, "j");
    expect(pw(g, ME)).toBe(8000);
    g.play({ type: "attach-don", targetInstanceId: ME });
    expect(pw(g, ME)).toBe(9000);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(8000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("FAQ: wins over a base power of 7000", () => {
    const g = set({ lead: "OP17-001", hand: [`j:${N}`], mine: ["z:EB04-004"] });
    attack(g, "z", FOE);
    settle(g);
    expect(pw(g, ME)).toBe(7000);
    play(g, "j");
    expect(pw(g, ME)).toBe(8000);
  });
  it("does nothing to another Leader, or to a Newgate Character", () => {
    const g = set({ hand: [`j:${N}`], mine: ["n:ST22-003"] });
    play(g, "j");
    expect(offers(g)).toEqual([]);
    expect([pw(g, ME), pw(g, "n")]).toEqual([5000, 10000]);
  });
});

describe("OP17-021 Crone Oli", () => {
  const N = "OP17-021";
  const under = (event: string, t: Table = {}) =>
    set({ turn: "p2", mine: [`o:${N}`, "c:OP09-016", "z:FIX-002"], foeHand: [event], don: { active: 1 }, ...t });
  it.each([["a K.O.", KO5], ["a return to the hand", BOUNCE6]])("saves a Red-Haired Pirates Character from %s by resting a card", (_, event) => {
    const g = under(event);
    hitBy(g, "c");
    expect(g.player).toBe("p1");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    if (offers(g).length > 0) pick(g, "o");
    expect(board(g, "p1")).toEqual(["o", "c", "z"]);
    expect([isRested(g, "p1", "o"), isRested(g, "p1", "c"), active(g, "p1"), g.state.players.p1.leaderRested]).toEqual([true, false, 1, false]);
  });
  it("lets any active card be rested: Leader, Character, DON!!", () => {
    const g = under(KO5);
    hitBy(g, "c");
    const asked: string[] = [...tails(g)];
    if (offers(g).filter((o) => o.startsWith("replace")).length === 1) {
      replaceIt(g);
      asked.push(...tails(g));
    }
    expect(asked).toEqual(expect.arrayContaining(["o", "z", ME]));
    expect(offers(g).some((o) => /don(?!e)/.test(o))).toBe(true);
  });
  it("may be refused", () => {
    const g = under(KO5);
    hitBy(g, "c");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["c"]);
    expect(isRested(g, "p1", "o")).toBe(false);
  });
  it("FAQ: saves itself by resting itself", () => {
    const g = under(KO5, { mine: [`o:${N}`], don: {}, tired: true });
    hitBy(g, "o");
    replaceIt(g);
    if (offers(g).length > 0) pick(g, "o");
    expect(board(g, "p1")).toEqual(["o"]);
    expect(isRested(g, "p1", "o")).toBe(true);
  });
  it("FAQ: a single rested card saves two that would leave together", () => {
    const g = under("ko:OP05-058", { mine: [`o:${N}`, "c:OP09-012", "z:FIX-002"], don: { active: 5 } });
    play(g, "ko");
    if (!mayReplace(g)) order(g, 0, 1, 2);
    replaceIt(g);
    if (tails(g).includes(ME)) pick(g, ME);
    if (mayReplace(g)) throw new Error("a second card is asked");
    finish(g);
    expect(board(g, "p1")).toEqual(["o", "c"]);
    const tired = [isRested(g, "p1", "o"), isRested(g, "p1", "c"), g.state.players.p1.leaderRested].filter(Boolean).length;
    expect(tired + rested(g, "p1")).toBe(1);
  });
  it("does not save another type, or with every card rested", () => {
    const g = under(KO5);
    hitBy(g, "z");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["z"]);
    const spent = under(KO5, { mine: [`o:${N}!`, "c:OP09-016!"], don: { rested: 4 }, tired: true });
    hitBy(spent, "c");
    expect(trash(spent, "p1")).toEqual(["c"]);
  });
  it("does not save from a battle, or from the owner's effect", () => {
    const g = under(KO5, { mine: [`o:${N}`, "c:OP09-011!"] });
    strike(g, FOE, "c");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["c"]);
    const own = set({ mine: [`o:${N}`, "c:OP09-016"], theirs: ["x:FIX-001"], hand: ["b:OP13-059"] });
    play(own, "b");
    yes(own, "c");
    expect(board(own, "p1")).toEqual(["o"]);
  });
});

describe("OP18-006 Koza", () => {
  const N = "OP18-006";
  it.each([
    ["a Vivi Leader", { lead: "EB03-001" }, true],
    ["a Vivi Character", { mine: [`k:${N}*`, "v:EB04-025"] }, true],
    ["another Leader", {}, false],
    ["a Vivi of the opponent", { foe: "EB03-001" }, false],
    ["a Vivi in hand", { hand: ["v:EB04-025"] }, false],
  ] as [string, Table, boolean][])("with %s: 1000 more and attacks at once", (_, t, on) => {
    const g = set({ mine: [`k:${N}*`], ...t });
    expect(pw(g, "k")).toBe(on ? 5000 : 4000);
    expect(canAttack(g, "k", FOE)).toBe(on);
  });
  it("has the 1000 in the opponent's turn too", () => {
    expect(pw(set({ turn: "p2", lead: "EB03-001", mine: [`k:${N}`] }), "k")).toBe(5000);
  });
});

describe("OP06-069 Vinsmoke Reiju", () => {
  const N = "OP06-069";
  const five = ["a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001", "e:FIX-001"];
  it.each([
    [8, 8, 5, true],
    [8, 9, 0, true],
    [9, 8, 5, false],
    [8, 8, 6, false],
  ])("with %i DON!! against %i and %i cards in hand draws two: %s", (mine, foe, n, draws) => {
    const g = set({ hand: [`r:${N}`, ...[...five, "f:FIX-001"].slice(0, n)], don: { active: 5, rested: mine - 5 }, foeDon: { active: foe - 2, leader: 2 } });
    play(g, "r");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(n + (draws ? 2 : 0));
  });
  it("FAQ: the small Reiju's returned DON!! draws one more with the Leader of the same name", () => {
    const g = set({ lead: "OP06-042", mine: ["s:OP06-068"], hand: five, trash: [`r:${N}`] });
    activate(g, "s");
    pay(g, 1);
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1) pick(g, tails(g).includes("r") ? "r" : tail(offers(g)[0]!));
    expect(cardsOnField(g)).toEqual([N]);
    expect(hand(g, "p1")).toHaveLength(8);
  });
});

describe("OP10-011 Tony Tony.Chopper", () => {
  const N = "OP10-011";
  it("has 6000 power in the opponent's turn and 4000 in its own", () => {
    expect(pw(set({ mine: [`c:${N}`] }), "c")).toBe(4000);
    const g = set({ turn: "p2", mine: [`c:${N}!`], theirs: ["x:FIX-002"] });
    expect(pw(g, "c")).toBe(6000);
    strike(g, FOE, "c");
    expect(board(g, "p1")).toEqual(["c"]);
  });
  it("blocks when active", () => {
    const g = set({ turn: "p2", mine: [`c:${N}`, `r:${N}!`] });
    attack(g, FOE, ME);
    expect([canBlock(g, "c"), canBlock(g, "r")]).toEqual([true, false]);
    block(g, "c");
    settle(g);
    expect(board(g, "p1")).toEqual(["c", "r"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("OP14-094 Mr.5(Gem)", () => {
  const N = "OP14-094";
  it.each([
    ["cost 8 of the opponent", { theirs: ["x:OP05-044"] }, true],
    ["cost 8 of its own", { mine: ["x:OP05-044"] }, true],
    ["a cost raised over 8", { theirs: ["x:OP08-084"] }, true],
    ["cost 7 at most", { mine: ["x:OP08-065"], theirs: ["y:FIX-001"] }, false],
    ["nobody else", {}, false],
  ] as [string, Table, boolean][])("with %s draws two and trashes one", (_, t, works) => {
    const g = set({ hand: [`g:${N}`, "h:FIX-001"], ...t });
    play(g, "g");
    if (works) {
      expect(targets(g)).toEqual(["h", top(1), top(2)].sort());
      expect(canDecline(g)).toBe(false);
      take(g, "h");
      expect(hand(g, "p1")).toEqual([top(1), top(2)]);
      expect(trash(g, "p1")).toEqual(["h"]);
    }
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(works ? 2 : 1);
  });
  it("sees a cost brought to 0", () => {
    const g = set({ hand: [`g:${N}`, "c:OP05-094"], theirs: ["x:OP05-012"] });
    play(g, "c");
    choose(g, "x");
    finish(g);
    expect(cost(g.state, "p2", "x")).toBe(0);
    play(g, "g");
    expect(targets(g)).toEqual([top(1), top(2)]);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`g:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "g")).toBe(true);
  });
});

describe("ST33-003 Smoker", () => {
  const N = "ST33-003";
  const foes = ["one:FIX-001", "two:ST21-005", "zero:OP15-040", "three:OP05-012"];
  it("trashes a card to put two Characters of cost 2 or less under their deck", () => {
    const g = set({ hand: [`s:${N}`, "x:FIX-001"], mine: ["own:FIX-001"], theirs: foes });
    play(g, "s");
    yes(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(["one", "two", "zero"]);
    take(g, "one");
    expect(canDecline(g)).toBe(true);
    take(g, "two");
    if (offers(g).length > 0) finish(g);
    expect(board(g, "p2")).toEqual(["zero", "three"]);
    expect(deck(g, "p2")).toHaveLength(22);
    expect(g.state.players.p2.deck.slice(-2).map((c) => c.cardNumber).sort()).toEqual(["FIX-001", "ST21-005"]);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("can take one, or none", () => {
    for (const n of [1, 0]) {
      const g = set({ hand: [`s:${N}`, "x:FIX-001"], theirs: foes });
      play(g, "s");
      yes(g, "x");
      if (n === 1) take(g, "two");
      decline(g);
      expect(board(g, "p2")).toHaveLength(4 - n);
      expect(trash(g, "p1")).toEqual(["x"]);
    }
  });
  it("may be refused, and FAQ: cannot with an empty hand", () => {
    const g = set({ hand: [`s:${N}`, "x:FIX-001"], theirs: foes });
    play(g, "s");
    decline(g);
    expect([hand(g, "p1").length, board(g, "p2").length]).toEqual([1, 4]);
    const empty = set({ hand: [`s:${N}`], theirs: foes });
    play(empty, "s");
    expect(offers(empty)).toEqual([]);
    expect(board(empty, "p2")).toHaveLength(4);
  });
});
