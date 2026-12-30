// Referee tests, group G23: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
  board,
  canActivate,
  canAttack,
  block,
  canBlock,
  canDecline,
  canPlay,
  cards,
  choose,
  counterEvent,
  defense,
  deck,
  decline,
  dons,
  finish,
  hand,
  isRested,
  life,
  lifeOf,
  order,
  play,
  rested,
  strike,
  targets,
  toCounter,
  trash,
  trigger,
  triggerOn,
  triggerTargets,
  untilTurn,
} from "./C-help.js";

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
/** The cards on offer, without the words that decline. */
const cardsOffered = (g: Game) => tails(g).filter((o) => o !== "done" && o !== "skip" && o !== "apply");
const bottom = (g: Game, n: number, p: PlayerId = "p1") => deck(g, p).slice(-n);
const isTired = (g: Game, id: string, p: PlayerId = "p1") => isRested(g, p, id);
const WB = "OP17-001";
/** Can this blocker stop an attack of p2's Leader on ours? */
const blocksFor = (g: Game, id: string) => {
  attack(g, FOE, ME);
  return canBlock(g, id);
};

const given = (g: Game, id: string, p: PlayerId = "p1") =>
  g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon!.length;
const leaderDon = (g: Game, p: PlayerId = "p1") => g.state.players[p].leaderAttachedDon.length;
/** p2 K.O.s that Character of p1 with an Event, in its own turn. */
const slain = (id: string, t: Table = {}) => {
  const g = set({ turn: "p2", foeHand: [KO5], ...t });
  hitBy(g, id);
  return g;
};

const CROC = "ST38-001";
const fire = (g: Game, id = "n") => (activate(g, id), accept(g), g);

/** The first offer that can be refused is refused; used when "none" must be possible. */
const nobody = (g: Game) => {
  expect(canDecline(g)).toBe(true);
  decline(g);
};
const use = (g: Game, id = "n") => (play(g, id), g);
const deckSize = (g: Game, p: PlayerId = "p1") => g.state.players[p].deck.length;
/** p2's Leader attacks; p1 stands in the Counter Step. */
const threatened = (t: Table, target = ME) => {
  const g = set({ turn: "p2", ...t });
  attack(g, FOE, target);
  toCounter(g);
  return g;
};
const costOf = (g: Game, id: string, p: PlayerId = "p2") => cost(g.state, p, id);
const MINUS1 = "minus:OP17-097"; // every opposing Character −1 cost

describe("OP10-062 Violet", () => {
  const violet = (t: Table = {}) => slain("v", { lead: "OP10-003", mine: ["v:OP10-062"], trash: ["e:OP05-076", "red:OP13-020", "ch:OP05-065"], ...t });
  const pay = (g: Game) => {
    accept(g);
    if (!cardsOffered(g).includes("e") && offers(g).length > 0) take(g, offers(g).find((o) => o !== "skip" && o !== "done")!);
  };
  it("blocks", () => {
    const g = set({ turn: "p2", mine: ["v:OP10-062"] });
    expect(blocksFor(g, "v")).toBe(true);
  });
  it("K.O.'d, returns a DON!! and takes back a purple Event, nothing else", () => {
    const g = violet();
    pay(g);
    expect(cardsOffered(g)).toEqual(["e"]);
    pick(g, "e");
    expect(hand(g, "p1")).toEqual(["e"]);
    expect(don(g)).toBe(9);
  });
  it("works in a lost battle too", () => {
    const g = set({ turn: "p2", lead: "OP10-003", mine: ["v!:OP10-062"], trash: ["e:OP05-076"] });
    strike(g, FOE, "v");
    pay(g);
    if (offers(g).length) pick(g, "e");
    expect(hand(g, "p1")).toEqual(["e"]);
  });
  it("may be refused: the DON!! stays", () => {
    const g = violet();
    nobody(g);
    expect(don(g)).toBe(10);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("takes nothing under a Leader of another type", () => {
    const g = violet({ lead: "FIX-LEADER-R" });
    finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("takes nothing without a DON!! to return", () => {
    const g = violet({ don: {} });
    finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP11-114 Gum-Gum Fire-Fist Pistol Red Hawk", () => {
  const X = ["five:OP11-064", "x5:OP12-076", "x1:FIX-001"]; // 6, 5 and 1
  const hawk = (t: Table = {}) => {
    const g = set({ hand: ["n:OP11-114"], theirs: X, life: 2, foeLife: 3, ...t });
    play(g, "n");
    return g;
  };
  it("with 5 Life in total, rests three DON!! and K.O.s a Character of base cost 5 or less", () => {
    const g = hawk();
    accept(g);
    expect(cardsOffered(g)).toEqual(["x1", "x5"]);
    take(g, "x5");
    expect(trash(g, "p2")).toEqual(["x5"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([6, 4]);
  });
  it("does nothing with 4 Life in total", () => {
    const g = hawk({ foeLife: 2 });
    finishYes(g);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("cannot be paid with two DON!! left", () => {
    const g = hawk({ don: { active: 3, rested: 5 } });
    finishYes(g);
    expect(trash(g, "p2")).toEqual([]);
    expect(active(g, "p1")).toBe(2);
  });
  it("may be refused, or hit nobody", () => {
    const no = hawk();
    nobody(no);
    expect([active(no, "p1"), trash(no, "p2")]).toEqual([9, []]);
    const none = hawk();
    accept(none);
    nobody(none);
    expect([active(none, "p1"), trash(none, "p2")]).toEqual([6, []]);
  });
  it("reads the base cost, not the lowered one", () => {
    const g = set({ hand: ["n:OP11-114", MINUS1], theirs: X });
    play(g, "minus");
    expect(costOf(g, "five")).toBe(5);
    play(g, "n");
    accept(g);
    expect(cardsOffered(g)).toEqual(["x1", "x5"]);
  });
  it("as a Counter gives the Leader 3000 for that battle, never a Character", () => {
    const g = threatened({ hand: ["n:OP11-114"], mine: ["c:FIX-001"] });
    counterEvent(g, "n");
    expect(cardsOffered(g)).not.toContain("c");
    choose(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
});

describe("OP12-029 Shimotsuki Kouzaburou", () => {
  const T = ["a:FIX-001", "b:FIX-002", "c:EB02-029", "d!:FIX-001", "e!:FIX-002"];
  const smith = (t: Table = {}) => use(set({ hand: ["n:OP12-029"], theirs: T, ...t }));
  it("rests one of cost 2 or less, then K.O.s a rested one of base cost 1 or less", () => {
    const g = smith();
    expect(cardsOffered(g)).toEqual(expect.arrayContaining(["a", "b"]));
    expect(cardsOffered(g)).not.toContain("c");
    take(g, "a");
    expect(isTired(g, "a", "p2")).toBe(true);
    expect(cardsOffered(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("rests nobody and still K.O.s one that was rested already", () => {
    const g = smith();
    nobody(g);
    expect(cardsOffered(g)).toEqual(["d"]);
    take(g, "d");
    expect(board(g, "p2")).toEqual(["a", "b", "c", "e"]);
    expect(isTired(g, "a", "p2")).toBe(false);
  });
  it("K.O.s nobody if so wished", () => {
    const g = smith();
    take(g, "a");
    nobody(g);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("rests by current cost but K.O.s by base cost", () => {
    const g = set({ hand: ["n:OP12-029", MINUS1], theirs: ["b:FIX-002", "c:EB02-029"] });
    play(g, "minus");
    play(g, "n");
    expect(cardsOffered(g)).toEqual(["b", "c"]);
    take(g, "b");
    finishYes(g);
    expect(trash(g, "p2")).toEqual([]);
  });
});

describe("OP12-058 I Will Make Whitebeard the King of the Pirates", () => {
  const king = (first: string, t: Table = {}) => use(set({ lead: "OP16-001", hand: ["n:OP12-058"], top: [`r:${first}`], ...t }));
  const yes = (g: Game) => {
    for (let i = 0; i < 3 && deck(g, "p1")[0] === "r" && offers(g).length; i += 1)
      take(g, offers(g).find((o) => o !== "skip" && o !== "done")!);
  };
  it.each(["OP09-049", "OP09-047"])("plays %s from the top for free, and it can attack", (n) => {
    const g = king(n);
    yes(g);
    expect(cardsOnField(g)).toEqual([n]);
    expect(active(g, "p1")).toBe(1);
    expect(canAttack(g, "r", FOE)).toBe(true);
  });
  it("counts a type that contains those words", () => {
    const g = king("ST22-014");
    yes(g);
    expect(cardsOnField(g)).toEqual(["ST22-014"]);
  });
  it("may be refused: the card goes back on top", () => {
    const g = king("OP09-049");
    nobody(g);
    expect([deck(g, "p1")[0], board(g, "p1"), hand(g, "p1")]).toEqual(["r", [], []]);
  });
  it.each(["P-152", "FIX-001", "OP12-058"])("does not play %s", (n) => {
    const g = king(n);
    yes(g);
    finish(g);
    expect([deck(g, "p1")[0], board(g, "p1")]).toEqual(["r", []]);
  });
  it("on a full field, one Character makes room", () => {
    const g = king("OP09-049", { mine: same(5, "c") });
    take(g, "r");
    take(g, "c2");
    expect(board(g, "p1").length).toBe(5);
    expect(cardsOnField(g)).toContain("OP09-049");
    expect(trash(g, "p1")).toContain("c2");
  });
  it("does nothing under another Leader", () => {
    const g = king("OP09-049", { lead: "FIX-LEADER-R" });
    yes(g);
    expect([deck(g, "p1")[0], board(g, "p1")]).toEqual(["r", []]);
  });
  it("[Trigger] draws one", () => {
    const g = hit("OP12-058");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP13-020 Meteor Fist", () => {
  it("takes 5000 from an opposing Character, for this turn only", () => {
    const g = use(set({ hand: ["n:OP13-020"], theirs: ["x:EB01-041", "y:FIX-001"], mine: ["m:FIX-001"] }));
    expect(cardsOffered(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(pw(g, "x", "p2")).toBe(3000);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("does not K.O. at zero or below", () => {
    const g = use(set({ hand: ["n:OP13-020"], theirs: ["y:FIX-001"] }));
    choose(g, "y");
    expect(board(g, "p2")).toEqual(["y"]);
    expect(pw(g, "y", "p2")).toBe(-3000);
  });
  it("may choose nobody", () => {
    const g = use(set({ hand: ["n:OP13-020"], theirs: ["x:EB01-041"] }));
    nobody(g);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("[Trigger] does the same", () => {
    const g = hit("OP13-020", { theirs: ["x:EB01-041"] });
    expect(triggerTargets(g).filter((o) => o !== "done")).toEqual(["x"]);
    triggerOn(g, "x");
    expect(pw(g, "x", "p2")).toBe(3000);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP14-077 Penta-Chromatic String", () => {
  const D: Dons = { active: 2, rested: 3 };
  const string = (theirs: string[], t: Table = {}, target = ME) => {
    const g = threatened({ hand: ["n:OP14-077"], theirs, mine: ["c!:FIX-001"], don: D, ...t }, target);
    counterEvent(g, "n");
    return g;
  };
  it("gives 4000 to the Leader and, facing 6000 power, adds a rested DON!!", () => {
    const g = string(["x:OP07-027"]);
    expect(cardsOffered(g)).toEqual(["c", ME]);
    take(g, ME);
    finishYes(g);
    expect(defense(g)).toBe(9000);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 6]);
  });
  it("can go to a Character, for that battle only", () => {
    const g = string([], {}, "c");
    choose(g, "c");
    expect(defense(g)).toBe(6000);
    settle(g);
    expect(pw(g, "c")).toBe(2000);
    expect(board(g, "p1")).toEqual(["c"]);
  });
  it("adds no DON!! facing 5000 power, or only a strong Leader", () => {
    for (const t of [{ theirs: ["x:EB02-029"] }, { foe: "ST30-001" }] as Table[]) {
      const g = string(t.theirs ?? [], t.foe ? { foe: t.foe } : {});
      choose(g, ME);
      finishYes(g);
      expect(don(g)).toBe(5);
    }
  });
  it("counts the power as it is now", () => {
    const g = string(["x:EB02-029"], { foeDon: { active: 5, on: { x: 1 } } });
    choose(g, ME);
    finishYes(g);
    expect(don(g)).toBe(6);
  });
  it("adds the DON!! even when nobody gains power", () => {
    const g = string(["x:OP07-027"]);
    nobody(g);
    finishYes(g);
    expect(defense(g)).toBe(5000);
    expect(don(g)).toBe(6);
  });
});

describe("OP15-048 Chinjao", () => {
  const elder = (h: string[]) => use(set({ hand: ["n:OP15-048", ...h] }));
  it("trashes an Event to draw two; other cards cannot pay", () => {
    const g = elder(["e:OP13-020", "e2:OP05-076", "c:FIX-001"]);
    accept(g);
    expect(cardsOffered(g)).toEqual(["e", "e2"]);
    take(g, "e");
    expect(sorted(hand(g, "p1"))).toEqual(sorted(["e2", "c", top(1), top(2)]));
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("may be refused", () => {
    const g = elder(["e:OP13-020"]);
    nobody(g);
    expect(hand(g, "p1")).toEqual(["e"]);
  });
  it("draws nothing without an Event", () => {
    const g = elder(["c:FIX-001"]);
    finishYes(g);
    expect(hand(g, "p1")).toEqual(["c"]);
  });
  it("K.O.'d in the opponent's turn, that player puts a card of their choice under the deck", () => {
    const g = slain("n", { mine: ["n:OP15-048"], foeHand: [KO5, "a:FIX-001", "b:FIX-002"] });
    expect(g.player).toBe("p2");
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(hand(g, "p2")).toEqual(["a"]);
    expect(deck(g, "p2").at(-1)).toBe("b");
    expect(deckSize(g, "p2")).toBe(21);
  });
  it("K.O.'d in its own player's turn, takes nothing", () => {
    const g = set({ mine: ["n:OP15-048", "h:OP05-087"], don: { active: 5, on: { h: 1 } }, theirs: ["x:FIX-001"], foeHand: ["a:FIX-001", "b:FIX-002"] });
    attack(g, "h", FOE);
    accept(g);
    choose(g, "n");
    expect(trash(g, "p1")).toEqual(["n"]);
    finish(g);
    expect(hand(g, "p2")).toEqual(["a", "b"]);
  });
  it("does not stop on an empty hand", () => {
    const g = slain("n", { mine: ["n:OP15-048"] });
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(g.state.phase).toBe("main");
    expect(offers(g)).toEqual([]);
  });
});

describe("OP17-097 I'll Feed on This Rage", () => {
  it("lowers every opposing Character's cost by one, this turn only, and no own one", () => {
    const g = use(set({ hand: ["n:OP17-097"], theirs: ["x:FIX-002", "y:EB01-041"], mine: ["m:FIX-002"] }));
    expect([costOf(g, "x"), costOf(g, "y"), costOf(g, "m", "p1")]).toEqual([1, 5, 2]);
    untilTurn(g, 12);
    expect([costOf(g, "x"), costOf(g, "y")]).toEqual([2, 6]);
  });
  it("does not touch a Character that comes later in the turn", () => {
    const g = use(set({ hand: ["n:OP17-097"], theirs: ["x:FIX-002"], foeLife: ["t:OP17-103"] }));
    strike(g, ME, FOE);
    trigger(g);
    finish(g);
    const late = g.state.players.p2.board.find((c) => c.cardNumber === "OP17-103")!;
    expect([costOf(g, late.instanceId), costOf(g, "x")]).toEqual([6, 1]);
  });
  it("as a Counter gives the Leader 3000 for that battle", () => {
    const g = threatened({ hand: ["n:OP17-097"], mine: ["c:FIX-001"] });
    counterEvent(g, "n");
    expect(cardsOffered(g)).not.toContain("c");
    choose(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("ST15-004 Thatch", () => {
  const cook = (t: Table = {}) => use(set({ lead: WB, hand: ["n:ST15-004"], theirs: ["x:FIX-002"], ...t }));
  it("takes 2000 from a Character this turn, then takes the top Life card", () => {
    const g = cook();
    choose(g, "x");
    expect(pw(g, "x", "p2")).toBe(2000);
    expect([hand(g, "p1"), life(g, "p1")]).toEqual([["p1-life-1"], ["p1-life-2", "p1-life-3"]]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("takes the Life card even when nobody is chosen", () => {
    const g = cook();
    nobody(g);
    expect(pw(g, "x", "p2")).toBe(4000);
    expect(hand(g, "p1")).toEqual(["p1-life-1"]);
  });
  it("works without Life cards", () => {
    const g = cook({ life: 0 });
    choose(g, "x");
    expect(pw(g, "x", "p2")).toBe(2000);
    expect(hand(g, "p1")).toEqual([]);
    expect(g.state.phase).toBe("main");
  });
  it("does nothing under another Leader", () => {
    const g = cook({ lead: "FIX-LEADER-R" });
    finishYes(g);
    expect(pw(g, "x", "p2")).toBe(4000);
    expect(life(g, "p1").length).toBe(3);
  });
});

describe("EB01-006 Tony Tony.Chopper", () => {
  const deer = (n: number, t: Table = {}) => {
    const g = set({ mine: ["d:EB01-006"], theirs: ["x:EB01-041", "y!:FIX-001"], don: { active: 5, on: { d: n } }, ...t });
    attack(g, "d", FOE);
    return g;
  };
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["d:EB01-006"] }), "d")).toBe(true);
  });
  it("attacking with two DON!!, takes 3000 from a Character until the turn ends", () => {
    const g = deer(2);
    expect(cardsOffered(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(pw(g, "x", "p2")).toBe(5000);
    settle(g);
    expect(pw(g, "x", "p2")).toBe(5000);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("does nothing with one DON!!", () => {
    const g = deer(1);
    expect(offers(g)).toEqual([]);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("may choose nobody", () => {
    const g = deer(2);
    nobody(g);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
});

describe("EB01-009 Just Shut Up and Come with Us!!!!", () => {
  const TOP = ["a3:ST12-004", "a4:ST14-005", "beasts:EB01-025", "ev:OP08-018", "v:FIX-001", "late:ST12-004"];
  const come = (first = TOP) => {
    const g = threatened({ hand: ["n:EB01-009"], top: first });
    counterEvent(g, "n");
    return g;
  };
  it("plays an Animal Character of cost 3 or less among five, in the opponent's turn", () => {
    const g = come();
    expect(cardsOffered(g)).toEqual(["a3"]);
    pick(g, "a3");
    finish(g);
    expect(cardsOnField(g)).toEqual(["ST12-004"]);
    expect(deck(g, "p1")[0]).toBe("late");
    expect(sorted(bottom(g, 4))).toEqual(["a4", "beasts", "ev", "v"]);
    expect(active(g, "p1")).toBe(9);
  });
  it("may play none: all five go under the deck", () => {
    const g = come();
    nobody(g);
    finish(g);
    expect(board(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a3", "a4", "beasts", "ev", "v"]);
  });
  it("lets the player choose the order of the rest", () => {
    const g = come();
    pick(g, "a3");
    order(g, 3, 2, 1, 0);
    expect(bottom(g, 4)).toEqual(["v", "ev", "beasts", "a4"]);
  });
});

describe("EB01-028 Gum-Gum Champion Rifle", () => {
  const T = ["x:FIX-001", "big:EB01-041", "r!:FIX-002"];
  const rifle = (t: Table = {}, target = ME) => {
    const g = threatened({ lead: "EB01-021", hand: ["n:EB01-028"], theirs: T, mine: ["c!:FIX-001"], ...t }, target);
    counterEvent(g, "n");
    return g;
  };
  it("gives 2000, then the opponent picks an active Character of theirs to take back", () => {
    const g = rifle();
    expect(g.player).toBe("p1");
    expect(cardsOffered(g)).toEqual(["c", ME]);
    take(g, ME);
    expect(g.player).toBe("p2");
    expect(cardsOffered(g)).toEqual(["big", "x"]);
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect(hand(g, "p2")).toEqual(["x"]);
    expect(g.state.activeAttack ? defense(g) : 0).toBe(7000);
  });
  it("still sends one back when nobody gains power", () => {
    const g = rifle({ theirs: ["x:FIX-001"] });
    nobody(g);
    choose(g, "x");
    expect(defense(g)).toBe(5000);
    expect(hand(g, "p2")).toEqual(["x"]);
  });
  it("leaves rested Characters alone, and can help a Character", () => {
    const g = rifle({ theirs: ["r!:FIX-002"] }, "c");
    choose(g, "c");
    expect(defense(g)).toBe(4000);
    expect(board(g, "p2")).toEqual(["r"]);
  });
  it("does nothing at all under another Leader", () => {
    const g = rifle({ lead: "FIX-LEADER-R" });
    finishYes(g);
    expect(defense(g)).toBe(5000);
    expect(board(g, "p2")).toEqual(["x", "big", "r"]);
  });
  it("[Trigger] puts a Character of cost 3 or less of either side under its owner's deck", () => {
    const g = hit("EB01-028", { theirs: ["x:EB02-029", "y:EB04-033", "z:OP07-027"], mine: ["c:FIX-001"] });
    expect(triggerTargets(g).filter((o) => o !== "done")).toEqual(["c", "x"]);
    triggerOn(g, "x");
    expect(deck(g, "p2").at(-1)).toBe("x");
    expect(board(g, "p2")).toEqual(["y", "z"]);
  });
  it("[Trigger] may choose nobody", () => {
    const g = hit("EB01-028", { theirs: ["x:FIX-001"] });
    triggerTargets(g);
    if (g.state.phase !== "trigger") nobody(g);
    expect(board(g, "p2")).toEqual(["x"]);
  });
});

describe("EB01-049 T-Bone", () => {
  const T = ["x1:FIX-001", "x2!:FIX-002", "x3:EB02-029"];
  it("K.O.s one opposing Character of cost 2 or less", () => {
    const g = use(set({ hand: ["n:EB01-049"], theirs: T, mine: ["m:FIX-001"] }));
    expect(cardsOffered(g)).toEqual(["x1", "x2"]);
    take(g, "x2");
    expect(trash(g, "p2")).toEqual(["x2"]);
    expect(board(g, "p2")).toEqual(["x1", "x3"]);
  });
  it("may K.O. nobody", () => {
    const g = use(set({ hand: ["n:EB01-049"], theirs: T }));
    nobody(g);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("reads the cost as it is now", () => {
    const g = set({ hand: ["n:EB01-049", MINUS1], theirs: ["x3:EB02-029", "x4:OP07-027"] });
    play(g, "minus");
    play(g, "n");
    expect(cardsOffered(g)).toEqual(["x3"]);
  });
});

describe("EB01-057 Shirahoshi", () => {
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["s:EB01-057"] }), "s")).toBe(true);
  });
  it("K.O.'d by an opposing effect, puts the top card of the deck on top of the Life cards", () => {
    const g = slain("s", { mine: ["s:EB01-057"] });
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(life(g, "p1")).toEqual([top(), "p1-life-1", "p1-life-2", "p1-life-3"]);
  });
  it("may add none", () => {
    const g = slain("s", { mine: ["s:EB01-057"] });
    nobody(g);
    expect(life(g, "p1").length).toBe(3);
  });
  it("adds none when lost in battle", () => {
    const g = set({ turn: "p2", mine: ["s!:EB01-057"] });
    strike(g, FOE, "s");
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1").length).toBe(3);
  });
  it("adds none when K.O.'d by its own player's effect", () => {
    const g = set({ mine: ["s:EB01-057", "h:OP05-087"], theirs: ["x:FIX-001"], don: { active: 5, on: { h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    choose(g, "s");
    expect(trash(g, "p1")).toEqual(["s"]);
    finishYes(g);
    expect(life(g, "p1").length).toBe(3);
  });
  it("adds none when negated before the K.O.", () => {
    const g = set({ turn: "p2", foe: "OP09-081", mine: ["s:EB01-057"], foeHand: ["ko:OP09-098"] });
    hitBy(g, "s");
    expect(trash(g, "p1")).toEqual(["s"]);
    finishYes(g);
    expect(life(g, "p1").length).toBe(3);
  });
  it("adds none when returned to the hand", () => {
    const g = set({ turn: "p2", mine: ["s:EB01-057"], foeHand: [BOUNCE6] });
    hitBy(g, "s");
    expect(hand(g, "p1")).toEqual(["s"]);
    expect(life(g, "p1").length).toBe(3);
  });
});

describe("EB02-011 Arlong", () => {
  const T = ["x:OP05-066", "six:EB01-041"]; // cost 5 with [Blocker], cost 6
  const saw = (t: Table = {}) => use(set({ lead: "OP14-040", hand: ["n:EB02-011"], theirs: T, ...t }));
  const giveOne = (g: Game) => {
    if (offers(g).includes(ME)) take(g, ME);
    else mostDon(g);
  };
  it.each(["OP14-040", "P-117"])("under %s, gives the Leader a rested DON!! and holds a Character of cost 5 or less", (lead) => {
    const g = saw({ lead });
    giveOne(g);
    expect(leaderDon(g)).toBe(1);
    expect(cardsOffered(g)).toEqual(["x"]);
    take(g, "x");
    attack(g, ME, FOE);
    expect(canBlock(g, "x")).toBe(false);
  });
  it("the held Character cannot attack in the opponent's next turn, but can in the one after", () => {
    const g = saw();
    giveOne(g);
    take(g, "x");
    untilTurn(g, 12);
    expect([canAttack(g, "x"), canAttack(g, "six")]).toEqual([false, true]);
    untilTurn(g, 13);
    attack(g, ME, FOE);
    expect(canBlock(g, "x")).toBe(true);
    settle(g);
    untilTurn(g, 14);
    expect(canAttack(g, "x")).toBe(true);
  });
  it("other effects cannot rest the held one either", () => {
    const g = saw({ theirs: ["y:FIX-001"], hand: ["n:EB02-011", "k:OP12-029"] });
    giveOne(g);
    choose(g, "y");
    play(g, "k");
    if (offers(g).includes("y")) take(g, "y");
    finishYes(g);
    expect(board(g, "p2")).toEqual(["y"]);
    expect(isTired(g, "y", "p2")).toBe(false);
  });
  it("may give no DON!!", () => {
    const g = saw({ theirs: [] });
    finish(g);
    expect(leaderDon(g)).toBe(0);
  });
  it("may hold nobody", () => {
    const g = saw();
    giveOne(g);
    nobody(g);
    attack(g, ME, FOE);
    expect(canBlock(g, "x")).toBe(true);
  });
  it.each(["FIX-LEADER-R", "OP11-022"])("does neither under %s", (lead) => {
    const g = saw({ lead });
    finishYes(g);
    expect(leaderDon(g)).toBe(0);
    untilTurn(g, 12);
    expect(canAttack(g, "x")).toBe(true);
  });
});

describe("EB02-013 Carrot", () => {
  const seven = (at: number) => Array.from({ length: 8 }, (_, i) => (i === at ? "zou:OP08-039" : `d${i}:FIX-002`));
  const carrot = (t: Table = {}) => use(set({ hand: ["n:EB02-013"], top: seven(6), don: { active: 3 }, ...t }));
  const stage = (g: Game) => g.state.players.p1.stage?.instanceId;
  it("with three DON!!, finds the Stage among seven cards and may play it at once for free", () => {
    const g = carrot();
    expect(cardsOffered(g)).toEqual(["zou"]);
    pick(g, "zou");
    for (let i = 0; i < 4 && offers(g).length && stage(g) === undefined; i += 1) {
      const o = offers(g).find((x) => x.startsWith("order:")) ?? offers(g).find((x) => tail(x) === "zou") ?? "apply";
      take(g, o);
    }
    expect(stage(g)).toBe("zou");
    expect([active(g, "p1"), hand(g, "p1")]).toEqual([2, []]);
    expect(deck(g, "p1")[0]).toBe("d7");
    expect(bottom(g, 6).every((c) => c.startsWith("d"))).toBe(true);
  });
  it("may keep the found card in hand", () => {
    const g = carrot();
    pick(g, "zou");
    finish(g);
    expect(hand(g, "p1")).toEqual(["zou"]);
    expect(stage(g)).toBeUndefined();
  });
  it("does not see the eighth card", () => {
    const g = carrot({ top: seven(7) });
    expect(cardsOffered(g)).toEqual([]);
    finish(g);
    expect(deck(g, "p1")[0]).toBe("zou");
    expect(hand(g, "p1")).toEqual([]);
  });
  it("can play one already in hand when none is found", () => {
    const g = carrot({ hand: ["n:EB02-013", "own:OP08-039"], top: seven(7) });
    for (let i = 0; i < 4 && offers(g).length && stage(g) === undefined; i += 1)
      take(g, offers(g).find((x) => tail(x) === "own") ?? offers(g).find((x) => x.startsWith("order:")) ?? offers(g).find((x) => x === "apply") ?? "done");
    expect(stage(g)).toBe("own");
  });
  it("with two DON!!, does nothing, even with the Stage in hand", () => {
    const g = carrot({ don: { active: 2 }, hand: ["n:EB02-013", "own:OP08-039"] });
    finishYes(g);
    expect(stage(g)).toBeUndefined();
    expect(deck(g, "p1").slice(0, 2)).toEqual(["d0", "d1"]);
  });
});

describe("EB02-016 Chopperman", () => {
  const hero = (t: Table = {}) => use(set({ hand: ["n:EB02-016", "a:ST12-004", "a4:ST14-005", "beasts:EB01-025", "v:FIX-001", "ev:OP08-018"], ...t }));
  it("plays an Animal Character of cost 3 or less from the hand, for free", () => {
    const g = hero();
    expect(cardsOffered(g)).toEqual(["a"]);
    take(g, "a");
    expect(cardsOnField(g)).toEqual(["EB02-016", "ST12-004"]);
    expect(active(g, "p1")).toBe(5);
    expect(canAttack(g, "a")).toBe(false);
  });
  it("may play none", () => {
    const g = hero();
    nobody(g);
    expect(cardsOnField(g)).toEqual(["EB02-016"]);
  });
  it("answers to the other name on the field and in the deck", () => {
    const g = set({ lead: "OP08-001", mine: ["c:EB02-016", "h:OP08-016"], hand: ["k:OP08-015"], top: ["m:EB02-016", "v:FIX-001"] });
    fire(g, "h");
    expect(pw(g, "c")).toBe(8000);
    play(g, "k");
    expect(cardsOffered(g)).toEqual(["m"]);
  });
});

describe("EB02-020 We Are!", () => {
  const TOP = ["a:OP07-027", "b:OP06-039", "c:EB02-029", "d:P-041", "late:OP07-027"];
  it("takes any card of cost 4 or more among four, and puts the rest under the deck", () => {
    const g = use(set({ hand: ["n:EB02-020"], top: TOP }));
    expect(cardsOffered(g)).toEqual(["a", "b", "d"]);
    pick(g, "b");
    order(g, 2, 0, 1);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("late");
    expect(bottom(g, 3)).toEqual(["d", "a", "c"]);
  });
  it("may take none", () => {
    const g = use(set({ hand: ["n:EB02-020"], top: TOP }));
    nobody(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 4))).toEqual(["a", "b", "c", "d"]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("EB02-020", { top: TOP });
    trigger(g);
    expect(cardsOffered(g)).toEqual(["a", "b", "d"]);
    pick(g, "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("EB03-016 Kouzuki Hiyori", () => {
  it("draws one under Oden, none under another Leader of the same land", () => {
    for (const [lead, n] of [["EB01-001", 1], ["OP16-079", 0]] as const) {
      const g = use(set({ lead, hand: ["n:EB03-016"] }));
      expect(hand(g, "p1").length).toBe(n);
    }
  });
  it("trashes itself to give a rested DON!! to a Land of Wano Leader", () => {
    const g = set({ lead: "OP16-079", mine: ["n:EB03-016"], don: { active: 2, rested: 3 } });
    fire(g);
    if (offers(g).includes(ME)) take(g, ME);
    else mostDon(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect([leaderDon(g), rested(g, "p1"), active(g, "p1")]).toEqual([1, 2, 2]);
  });
  it("gives nothing to another Leader", () => {
    const g = set({ mine: ["n:EB03-016"], don: { active: 2, rested: 3 } });
    if (canActivate(g, "n")) {
      fire(g);
      finishYes(g);
    }
    expect([leaderDon(g), rested(g, "p1")]).toEqual([0, 3]);
  });
  it("gives no active DON!!", () => {
    const g = set({ lead: "OP16-079", mine: ["n:EB03-016"], don: { active: 2 } });
    if (canActivate(g, "n")) {
      fire(g);
      finishYes(g);
    }
    expect([leaderDon(g), active(g, "p1")]).toEqual([0, 2]);
  });
  it("may give none", () => {
    const g = set({ lead: "OP16-079", mine: ["n:EB03-016"], don: { active: 2, rested: 3 } });
    fire(g);
    finish(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(leaderDon(g)).toBe(0);
  });
});

describe("EB03-025 Hina", () => {
  const T = ["x:OP07-027", "y:EB02-029", "z:EB01-032"]; // 6000, 5000, 7000
  const cage = (t: Table = {}) => use(set({ hand: ["n:EB03-025", "h:FIX-001"], theirs: T, mine: ["m:ST14-005"], ...t }));
  it("trashes a card to return a Character of 6000 base power, of either side, itself too", () => {
    const g = cage();
    accept(g);
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(cardsOffered(g)).toEqual(["m", "n", "x"]);
    take(g, "x");
    expect(hand(g, "p2")).toEqual(["x"]);
  });
  it("reads the base power, whatever the present one", () => {
    const g = set({ hand: ["n:EB03-025", "h:FIX-001", "e:OP13-020"], theirs: ["x:OP07-027", "k:OP05-065"] });
    play(g, "e");
    choose(g, "x");
    play(g, "n");
    accept(g);
    choose(g, "h");
    expect(cardsOffered(g)).toEqual(["n", "x"]);
  });
  it("may be refused, or return nobody", () => {
    const g = cage();
    nobody(g);
    expect([hand(g, "p1"), hand(g, "p2")]).toEqual([["h"], []]);
    const none = cage();
    accept(none);
    choose(none, "h");
    nobody(none);
    expect([trash(none, "p1"), hand(none, "p2")]).toEqual([["h"], []]);
  });
  it("does nothing with an empty hand", () => {
    const g = cage({ hand: ["n:EB03-025"] });
    finishYes(g);
    expect(hand(g, "p2")).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("EB03-026 Boa Hancock", () => {
  const five = same(5, "h");
  it("facing five cards in hand, makes the opponent put one of their choice under the deck", () => {
    const g = use(set({ hand: ["n:EB03-026"], foeHand: five }));
    expect(g.player).toBe("p2");
    expect(cardsOffered(g)).toEqual(["h0", "h1", "h2", "h3", "h4"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h3");
    expect(hand(g, "p2")).toEqual(["h0", "h1", "h2", "h4"]);
    expect(deck(g, "p2").at(-1)).toBe("h3");
  });
  it("does nothing facing four", () => {
    const g = use(set({ hand: ["n:EB03-026"], foeHand: same(4, "h") }));
    expect(g.player).toBe("p1");
    expect(hand(g, "p2").length).toBe(4);
  });
  const queen = (t: Table = {}) => {
    const g = set({ mine: ["n:EB03-026", "a:FIX-001", "b:FIX-002"], theirs: ["x:FIX-001"], don: { active: 2, rested: 3 }, ...t });
    fire(g);
    return g;
  };
  /** Takes the DON!! for the Leader and then for that Character, however it is asked. */
  const both = (g: Game, id: string) => {
    for (let i = 0; i < 6 && offers(g).length; i += 1) {
      const all = offers(g);
      take(g, all.find((o) => o === ME) ?? all.find((o) => tail(o) === id) ?? all.find((o) => /^(don|give)-1$/.test(o)) ?? all[0]!);
    }
  };
  it("once a turn puts an own Character under the deck to give a rested DON!! to the Leader and to a Character", () => {
    const g = queen();
    expect(cardsOffered(g)).toEqual(["a", "b", "n"]);
    take(g, "a");
    both(g, "b");
    expect(deck(g, "p1").at(-1)).toBe("a");
    expect([leaderDon(g), given(g, "b"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 1, 2]);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("can pay with itself", () => {
    const g = queen({ mine: ["n:EB03-026", "a:FIX-001"] });
    take(g, "n");
    both(g, "a");
    expect(board(g, "p1")).toEqual(["a"]);
    expect([leaderDon(g), given(g, "a")]).toEqual([1, 1]);
  });
  it("can give to nobody", () => {
    const g = queen();
    take(g, "a");
    finish(g);
    expect([leaderDon(g), given(g, "b"), given(g, "n"), rested(g, "p1")]).toEqual([0, 0, 0, 3]);
  });
  it("can give the only rested DON!! to the Character", () => {
    const g = queen({ don: { active: 2, rested: 1 } });
    take(g, "a");
    nobody(g);
    take(g, "b");
    expect([leaderDon(g), given(g, "b"), rested(g, "p1")]).toEqual([0, 1, 0]);
  });
  it("gives no active DON!!", () => {
    const g = set({ mine: ["n:EB03-026", "a:FIX-001"], don: { active: 4 } });
    if (canActivate(g, "n")) {
      fire(g);
      finishYes(g);
    }
    expect(active(g, "p1")).toBe(4);
  });
});

describe("EB03-027 Marguerite", () => {
  const T = ["x:EB01-032", "y:EB01-041", "z:OP07-027"]; // 7000, 8000, 6000
  const maid = (t: Table = {}) => use(set({ hand: ["n:EB03-027"], theirs: T, mine: ["m:OP14-007"], ...t }));
  it("returns a Character of 7000 base power of either side, itself too", () => {
    const g = maid();
    expect(cardsOffered(g)).toEqual(["m", "n", "x"]);
    take(g, "x");
    expect(hand(g, "p2")).toEqual(["x"]);
    expect(board(g, "p2")).toEqual(["y", "z"]);
  });
  it("may return nobody", () => {
    const g = maid();
    nobody(g);
    expect(board(g, "p2").length).toBe(3);
  });
  it("reads the base power, whatever the present one", () => {
    const g = set({ hand: ["n:EB03-027", "e:OP13-020"], theirs: ["x:EB01-032", "k:P-041"] });
    play(g, "e");
    choose(g, "k"); // 12000 falls to 7000
    play(g, "n");
    expect(cardsOffered(g)).toEqual(["n", "x"]);
  });
});

describe("EB03-032 Charlotte Flampe", () => {
  it("gives 2000 to a Katakuri, Leader or Character, for this turn", () => {
    const g = use(set({ lead: "OP11-062", hand: ["n:EB03-032"], mine: ["k:ST34-001", "o:FIX-001"] }));
    expect(cardsOffered(g)).toEqual(["k", ME]);
    take(g, "k");
    expect([pw(g, "k"), pw(g, ME)]).toEqual([9000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(7000);
  });
  it("can raise the Leader, or nobody", () => {
    const g = use(set({ lead: "OP11-062", hand: ["n:EB03-032"] }));
    choose(g, ME);
    expect(pw(g, ME)).toBe(7000);
    const none = use(set({ lead: "OP11-062", hand: ["n:EB03-032"], mine: ["k:ST34-001"] }));
    nobody(none);
    expect([pw(none, "k"), pw(none, ME)]).toEqual([7000, 5000]);
  });
  it("does nothing without a Katakuri of its own player", () => {
    const g = use(set({ foe: "OP11-062", hand: ["n:EB03-032"], theirs: ["k:ST34-001"], mine: ["o:FIX-001"] }));
    expect(offers(g)).toEqual([]);
    expect([pw(g, "o"), pw(g, "k", "p2")]).toEqual([2000, 7000]);
  });
});

describe("EB04-012 Kikunojo", () => {
  it("played this turn, once sets the Land of Wano Leader as active", () => {
    const g = set({ lead: "OP16-079", hand: ["n:EB04-012"], tired: true });
    play(g, "n");
    activate(g, "n");
    accept(g);
    expect(g.state.players.p1.leaderRested).toBe(false);
    attack(g, ME, FOE);
    settle(g);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(canActivate(g, "n")).toBe(false);
  });
  it.each([
    ["it came in an earlier turn", { lead: "OP16-079", mine: ["n:EB04-012"] }],
    ["the Leader is of another land", { mine: ["n*:EB04-012"] }],
  ] as [string, Table][])("does nothing when %s", (_, t) => {
    const g = set({ ...t, tired: true });
    if (canActivate(g, "n")) {
      fire(g);
      finishYes(g);
    }
    expect(g.state.players.p1.leaderRested).toBe(true);
  });
});

describe("EB04-033 Groggy Monsters", () => {
  const T = ["x:OP07-027", "y:EB01-032", "z:FIX-001"]; // 6000, 7000, 2000
  const game = (t: Table = {}) => use(set({ hand: ["n:EB04-033"], mine: ["f1:EB02-034", "f2:EB02-034"], theirs: T, ...t }));
  it("as the third Foxy Pirate, returns a DON!! and K.O.s one of 6000 base power or less", () => {
    const g = game();
    accept(g);
    if (!cardsOffered(g).includes("x")) take(g, offers(g)[0]!);
    expect(don(g)).toBe(9);
    expect(cardsOffered(g)).toEqual(["x", "z"]);
    take(g, "x");
    expect(trash(g, "p2")).toEqual(["x"]);
  });
  it("K.O.s nobody as the second one", () => {
    const g = game({ mine: ["f1:EB02-034", "o:FIX-001"] });
    finishYes(g);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("may be refused: the DON!! stays", () => {
    const g = game();
    nobody(g);
    expect([don(g), trash(g, "p2")]).toEqual([10, []]);
  });
  it("reads the base power, whatever the present one", () => {
    const g = set({ hand: ["n:EB04-033", "e:OP13-020"], mine: ["f1:EB02-034", "f2:EB02-034"], theirs: ["y:EB01-032", "x:OP07-027"] });
    play(g, "e");
    choose(g, "y");
    play(g, "n");
    accept(g);
    if (!cardsOffered(g).includes("x")) take(g, offers(g)[0]!);
    expect(cardsOffered(g)).toEqual(["x"]);
  });
});

describe("EB04-049 Finger Pistol Yellow Lotus", () => {
  const T = ["x5:OP12-076", "x6:EB01-041", "x1:FIX-001"];
  const lotus = (t: Table = {}) => use(set({ hand: ["n:EB04-049"], theirs: T, ...t }));
  it("trashes two cards from the deck to K.O. one of base cost 5 or less", () => {
    const g = lotus();
    accept(g);
    expect(sorted(trash(g, "p1"))).toEqual(["n", top(1), top(2)]);
    expect(cardsOffered(g)).toEqual(["x1", "x5"]);
    take(g, "x5");
    expect(trash(g, "p2")).toEqual(["x5"]);
  });
  it("may be refused, or K.O. nobody", () => {
    const g = lotus();
    nobody(g);
    expect([deckSize(g), trash(g, "p2")]).toEqual([20, []]);
    const none = lotus();
    accept(none);
    nobody(none);
    expect([deckSize(none), trash(none, "p2")]).toEqual([18, []]);
  });
  it("reads the base cost, not the lowered one", () => {
    const g = set({ hand: ["n:EB04-049", MINUS1], theirs: T });
    play(g, "minus");
    play(g, "n");
    accept(g);
    expect(cardsOffered(g)).toEqual(["x1", "x5"]);
  });
  it("cannot be paid with one card in the deck", () => {
    const g = set({ hand: ["n:EB04-049"], theirs: T });
    g.state.players.p1.deck.splice(1);
    play(g, "n");
    finishYes(g);
    expect([deckSize(g), trash(g, "p2"), g.state.phase]).toEqual([1, [], "main"]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("EB04-049", { theirs: T });
    trigger(g);
    accept(g);
    choose(g, "x1");
    expect(trash(g, "p2")).toEqual(["x1"]);
    expect(deckSize(g)).toBe(18);
  });
});

describe("EB04-056 Pacifista", () => {
  const guard = (t: Table) => blocksFor(set({ turn: "p2", ...t }), "n");
  it("blocks with a Bonney Character and no Life cards", () => {
    expect(guard({ mine: ["n:EB04-056", "b:OP14-007"], life: 0 })).toBe(true);
  });
  it("blocks with a Bonney Leader too", () => {
    const g = set({ turn: "p2", lead: "OP07-019", mine: ["n:EB04-056"], life: 0 });
    attack(g, FOE, ME);
    finish(g);
    expect(canBlock(g, "n")).toBe(true);
  });
  it("does not with one Life card, or without Bonney", () => {
    expect(guard({ mine: ["n:EB04-056", "b:OP14-007"], life: 1 })).toBe(false);
    expect(guard({ mine: ["n:EB04-056", "b:FIX-001"], life: 0 })).toBe(false);
    expect(guard({ mine: ["n:EB04-056"], theirs: ["b:OP14-007"], life: 0 })).toBe(false);
  });
});

describe("EB05-036 Tsuru", () => {
  const tsuru = (t: Table = {}) => use(set({ lead: "OP16-060", hand: ["n:EB05-036"], don: { active: 5 }, ...t }));
  it("under a Navy Leader, draws one and adds a rested DON!!", () => {
    const g = tsuru();
    finishYes(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 5]);
  });
  it("may add no DON!!", () => {
    const g = tsuru();
    finish(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(don(g)).toBe(5);
  });
  it("draws even with an empty DON!! deck", () => {
    const g = tsuru({ don: { active: 10 } });
    finish(g);
    expect([hand(g, "p1").length, don(g)]).toEqual([1, 10]);
  });
  it("does nothing under another Leader", () => {
    const g = tsuru({ lead: "FIX-LEADER-R" });
    finishYes(g);
    expect([hand(g, "p1").length, don(g)]).toEqual([0, 5]);
  });
});

describe("EB05-044 Ms. Father's Day", () => {
  const shot = (t: Table = {}, lower = true) => {
    const g = set({ lead: CROC, hand: ["n:EB05-044", MINUS1], theirs: ["x:FIX-001"], ...t });
    if (lower) play(g, "minus");
    play(g, "n");
    finishYes(g);
    return g;
  };
  it("facing a Character of cost 0, takes 1000 from the opposing Leader this turn", () => {
    const g = shot();
    expect(pw(g, FOE, "p2")).toBe(4000);
    expect(pw(g, "x", "p2")).toBe(2000);
    untilTurn(g, 12);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("does nothing facing cost 1, or nobody", () => {
    expect(pw(shot({}, false), FOE, "p2")).toBe(5000);
    expect(pw(shot({ theirs: [] }), FOE, "p2")).toBe(5000);
  });
  it("does nothing under another Leader", () => {
    expect(pw(shot({ lead: "FIX-LEADER-R" }), FOE, "p2")).toBe(5000);
  });
});

describe("EB05-048 Hedgehog Stinger", () => {
  const T = ["w:OP04-077", "x:OP05-066"]; // both with [Blocker], cost 2 and 5
  const spikes = (t: Table = {}) => {
    const g = set({ hand: ["n:EB05-048", MINUS1, "again:OP17-097"], theirs: T, mine: ["b:ST38-014", "o:FIX-001", "f:ST30-013"], ...t });
    play(g, "minus");
    play(g, "again");
    play(g, "n");
    return g;
  };
  it("rests a DON!! and K.O.s an own Baroque Works Character: those of cost 0 cannot block this turn", () => {
    const g = spikes();
    accept(g);
    expect(cardsOffered(g)).toEqual(["b", "f"]);
    take(g, "b");
    expect(trash(g, "p1")).toContain("b");
    expect(active(g, "p1")).toBe(6);
    attack(g, ME, FOE);
    expect([canBlock(g, "w"), canBlock(g, "x")]).toEqual([false, true]);
  });
  it("wears off with the turn", () => {
    const g = spikes();
    accept(g);
    choose(g, "b");
    untilTurn(g, 13);
    attack(g, ME, FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("may be refused", () => {
    const g = spikes();
    nobody(g);
    expect([active(g, "p1"), board(g, "p1").length]).toEqual([7, 3]);
    attack(g, ME, FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("cannot be paid without such a Character, or without a DON!!", () => {
    for (const [t, left] of [[{ mine: ["o:FIX-001"] }, 7], [{ don: { active: 3 } }, 0]] as [Table, number][]) {
      const g = spikes(t);
      finishYes(g);
      expect(active(g, "p1")).toBe(left);
      expect(trash(g, "p1").length).toBe(3);
      attack(g, ME, FOE);
      expect(canBlock(g, "w")).toBe(true);
    }
  });
  it("as a Counter gives the Leader 3000 for that battle", () => {
    const g = threatened({ hand: ["n:EB05-048"], mine: ["c:FIX-001"] });
    counterEvent(g, "n");
    expect(cardsOffered(g)).not.toContain("c");
    choose(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP04-077 Ideo", () => {
  it("blocks when active, not when rested", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP04-077"] }), "n")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: ["n!:OP04-077"] }), "n")).toBe(false);
  });
  it("takes the attack on itself", () => {
    const g = set({ turn: "p2", mine: ["n:OP04-077"] });
    attack(g, FOE, ME);
    block(g, "n");
    settle(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(life(g, "p1").length).toBe(3);
  });
});

describe("OP04-096 Corrida Coliseum", () => {
  const T = ["x!:FIX-001", "y:FIX-001"];
  const arena = (t: Table = {}) => set({ lead: "OP15-002", stage: "OP04-096", mine: ["d*:OP10-054", "o*:FIX-001", "old:OP10-054"], theirs: T, ...t });
  it("lets a Dressrosa Character just played attack rested Characters, not the Leader", () => {
    const g = arena();
    expect([canAttack(g, "d", "x"), canAttack(g, "d", "y"), canAttack(g, "d", FOE)]).toEqual([true, false, false]);
    strike(g, "d", "x");
    expect(trash(g, "p2")).toEqual(["x"]);
  });
  it("does not help other Characters, nor limit those of earlier turns", () => {
    const g = arena();
    expect(canAttack(g, "o")).toBe(false);
    expect([canAttack(g, "old", "x"), canAttack(g, "old", FOE)]).toEqual([true, true]);
  });
  it("does nothing under another Leader", () => {
    expect(canAttack(arena({ lead: "FIX-LEADER-R" }), "d")).toBe(false);
  });
  it("works at once when the Stage arrives after the Character", () => {
    const g = set({ lead: "OP15-002", hand: ["s:OP04-096", "d:OP10-054"], theirs: T });
    play(g, "d");
    expect(canAttack(g, "d")).toBe(false);
    play(g, "s");
    expect([canAttack(g, "d", "x"), canAttack(g, "d", FOE)]).toEqual([true, false]);
  });
});

describe("OP05-021 Revolutionary Army HQ", () => {
  const TOP = ["a:OP05-012", "b:ST13-017", "c:FIX-001", "late:OP05-012"];
  const base = (t: Table = {}) => set({ stage: "OP05-021", hand: ["h:FIX-001", "h2:FIX-001"], top: TOP, ...t });
  it("trashes a card and rests to take a Revolutionary Army card among three", () => {
    const g = base();
    fire(g, "stage");
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    pick(g, "b");
    order(g, 1, 0);
    expect(sorted(hand(g, "p1"))).toEqual(["b", "h2"]);
    expect([deck(g, "p1")[0], ...bottom(g, 2)]).toEqual(["late", "c", "a"]);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("may take none", () => {
    const g = base();
    fire(g, "stage");
    choose(g, "h");
    nobody(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["h2"]);
    expect(sorted(bottom(g, 3))).toEqual(["a", "b", "c"]);
  });
  it("cannot be used with an empty hand, or rested", () => {
    expect(canActivate(base({ hand: [] }), "stage")).toBe(false);
    const g = base();
    g.state.players.p1.stage!.rested = true;
    expect(canActivate(g, "stage")).toBe(false);
  });
});

describe("OP05-063 O-Robi", () => {
  const T = ["x3:EB02-029", "x4:OP07-027", "x1:FIX-001"];
  const robi = (d: Dons, theirs = T, mine: string[] = ["m:FIX-001"]) => use(set({ hand: ["n:OP05-063"], theirs, mine, don: d }));
  it("with exactly eight DON!!, given ones too, K.O.s one of cost 3 or less", () => {
    const g = robi({ active: 5, rested: 1, leader: 1, on: { m: 1 } });
    expect(cardsOffered(g)).toEqual(["x1", "x3"]);
    take(g, "x3");
    expect(trash(g, "p2")).toEqual(["x3"]);
  });
  it("may K.O. nobody", () => {
    const g = robi({ active: 10 });
    nobody(g);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("does nothing with seven", () => {
    const g = robi({ active: 7 });
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p2")).toEqual([]);
  });
});

describe("OP05-068 Chopa-Emon", () => {
  const M = ["six!:OP09-063", "eight!:OP05-065", "red!:P-022", "other!:EB05-032", "blk!:OP05-066"];
  const emon = (t: Table = {}) => use(set({ hand: ["n:OP05-068"], mine: M.slice(0, 4), don: { active: 8 }, ...t }));
  it("with eight DON!!, sets a purple Straw Hat of 6000 power or less as active", () => {
    const g = emon();
    expect(cardsOffered(g).filter((o) => o !== "n")).toEqual(["six"]);
    take(g, "six");
    expect(isTired(g, "six")).toBe(false);
    expect(canAttack(g, "six")).toBe(true);
    expect([isTired(g, "eight"), isTired(g, "red"), isTired(g, "other")]).toEqual([true, true, true]);
  });
  it("counts the power as it is now", () => {
    const g = emon({ mine: ["six!:OP09-063", "blk!:OP05-066"], don: { active: 7, on: { six: 1 } } });
    expect(cardsOffered(g)).not.toContain("six");
    expect(cardsOffered(g)).toContain("blk");
  });
  it("may choose nobody, and does nothing with seven DON!!", () => {
    const g = emon();
    nobody(g);
    expect(isTired(g, "six")).toBe(true);
    const seven = emon({ don: { active: 7 } });
    finishYes(seven);
    expect(isTired(seven, "six")).toBe(true);
  });
});

describe("OP05-072 Hone-Kichi", () => {
  const T = ["x:FIX-002", "y:EB01-041", "z:FIX-002"];
  const bones = (n = 8) => use(set({ hand: ["n:OP05-072"], theirs: T, mine: ["m:FIX-002"], don: { active: n } }));
  const powers = (g: Game) => ["x", "y", "z"].map((id) => pw(g, id, "p2"));
  it("with eight DON!!, takes 2000 from two Characters, for this turn", () => {
    const g = bones();
    expect(cardsOffered(g)).toEqual(["x", "y", "z"]);
    take(g, "x");
    expect(cardsOffered(g)).toEqual(["y", "z"]);
    take(g, "y");
    expect(offers(g)).toEqual([]);
    expect(powers(g)).toEqual([2000, 6000, 4000]);
    untilTurn(g, 12);
    expect(powers(g)).toEqual([4000, 8000, 4000]);
  });
  it("may take it from one, or from none", () => {
    const g = bones();
    take(g, "z");
    nobody(g);
    expect(powers(g)).toEqual([4000, 8000, 2000]);
    const none = bones();
    nobody(none);
    expect(powers(none)).toEqual([4000, 8000, 4000]);
  });
  it("does nothing with seven", () => {
    const g = bones(7);
    expect(offers(g)).toEqual([]);
    expect(powers(g)).toEqual([4000, 8000, 4000]);
  });
});

describe("OP05-091 Rebecca", () => {
  const PIT = ["c2:EB05-041", "c3:OP09-094", "c7:OP08-089", "c8:OP12-082", "reb:OP05-091", "red:OP05-012", "ev:EB04-049"];
  const reb = (t: Table = {}) => use(set({ hand: ["n:OP05-091", "h2:OP05-083", "h4:OP06-094", "r1:FIX-001"], trash: PIT, ...t }));
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP05-091"] }), "n")).toBe(true);
  });
  it("takes back a black Character of cost 3 to 7 that is not a Rebecca, and can play it rested", () => {
    const g = reb();
    expect(cardsOffered(g)).toEqual(["c3", "c7"]);
    take(g, "c3");
    expect(cardsOffered(g)).toEqual(["c3", "h2"]);
    take(g, "c3");
    expect(board(g, "p1")).toEqual(["n", "c3"]);
    expect(isTired(g, "c3")).toBe(true);
    expect(active(g, "p1")).toBe(6);
  });
  it("can play another card of the hand", () => {
    const g = reb();
    take(g, "c7");
    expect(cardsOffered(g)).toEqual(["h2"]);
    take(g, "h2");
    expect(isTired(g, "h2")).toBe(true);
    expect(sorted(hand(g, "p1"))).toEqual(["c7", "h4", "r1"]);
  });
  it("may take none and still play, or play none", () => {
    const g = reb();
    nobody(g);
    expect(cardsOffered(g)).toEqual(["h2"]);
    nobody(g);
    expect(board(g, "p1")).toEqual(["n"]);
    expect(sorted(hand(g, "p1"))).toEqual(["h2", "h4", "r1"]);
  });
  it("plays one even with an empty trash", () => {
    const g = reb({ trash: [] });
    choose(g, "h2");
    expect(board(g, "p1")).toEqual(["n", "h2"]);
  });
});

describe("OP05-097 Mary Geoise", () => {
  const land = (n: string, d: number, t: Table = {}) => set({ stage: "OP05-097", hand: [`n:${n}`], don: { active: d }, ...t });
  it("lowers by one the cost of a Celestial Dragon of cost 2 or more", () => {
    const g = land("OP13-085", 3);
    play(g, "n");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
    expect(canPlay(land("OP13-085", 1), "n")).toBe(true);
    expect(canPlay(land("OP13-085", 0), "n")).toBe(false);
  });
  it("does not lower a cost of 1", () => {
    expect(canPlay(land("OP13-086", 0), "n")).toBe(false);
    const g = land("OP13-086", 3);
    play(g, "n");
    expect(rested(g, "p1")).toBe(1);
  });
  it("does not lower other Characters, nor anything while it is not there", () => {
    expect(canPlay(land("EB05-041", 1), "n")).toBe(false);
    expect(canPlay(set({ hand: ["n:OP13-085"], don: { active: 1 } }), "n")).toBe(false);
  });
  it("does not serve the opponent", () => {
    const g = set({ foeStage: "OP05-097", hand: ["n:OP13-085"], don: { active: 1 } });
    expect(canPlay(g, "n")).toBe(false);
  });
  it("applies to each one played in the turn, and leaves the cost on the field alone", () => {
    const g = land("OP13-085", 4, { hand: ["n:OP13-085", "n2:OP13-085"] });
    play(g, "n");
    play(g, "n2");
    expect(active(g, "p1")).toBe(2);
    expect(costOf(g, "n", "p1")).toBe(2);
  });
});

describe("OP07-015 Monkey.D.Dragon", () => {
  const storm = () => use(set({ hand: ["n:OP07-015"], mine: ["a:FIX-001"], theirs: ["x:FIX-001"] }));
  it("can attack in the turn it is played", () => {
    const g = storm();
    finish(g);
    expect(canAttack(g, "n", FOE)).toBe(true);
  });
  const onto = (g: Game, id: string, n: number) =>
    take(g, n === 1 ? `give:${id}:1` : id);
  it("offers the Leader or any own Character, itself too, one or two DON!!", () => {
    const all = [ME, "a", "n"].flatMap((id) => [id, `give:${id}:1`]);
    expect(sorted(targets(storm()))).toEqual(sorted(all));
  });
  it.each([ME, "a", "n"])("gives two rested DON!! to %s", (id) => {
    const g = storm();
    onto(g, id, 2);
    expect(id === ME ? leaderDon(g) : given(g, id)).toBe(2);
    expect([active(g, "p1"), rested(g, "p1"), offers(g)]).toEqual([2, 6, []]);
  });
  it("may give one, or none", () => {
    const g = storm();
    onto(g, "a", 1);
    expect([given(g, "a"), rested(g, "p1"), offers(g)]).toEqual([1, 7, []]);
    const none = storm();
    finish(none);
    expect(rested(none, "p1")).toBe(8);
  });
});

describe("OP08-018 Cloven Rose", () => {
  const M = ["a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001"];
  const rose = (t: Table = {}) => use(set({ hand: ["n:OP08-018"], mine: M, theirs: ["x:FIX-002", "y:FIX-002"], ...t }));
  const mine = (g: Game) => M.map((s) => pw(g, s[0]!));
  it("raises three own Characters by 1000, then lowers an opposing one by 2000, for this turn", () => {
    const g = rose();
    expect(cardsOffered(g)).toEqual(["a", "b", "c", "d"]);
    for (const id of ["a", "b", "d"]) take(g, id);
    expect(cardsOffered(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(mine(g)).toEqual([3000, 3000, 2000, 3000]);
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([2000, 4000]);
    untilTurn(g, 12);
    expect(mine(g)).toEqual([2000, 2000, 2000, 2000]);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("may raise fewer or none, and still lowers", () => {
    const g = rose();
    take(g, "b");
    nobody(g);
    take(g, "y");
    expect([...mine(g), pw(g, "y", "p2")]).toEqual([2000, 3000, 2000, 2000, 2000]);
    const alone = rose({ mine: [] });
    choose(alone, "x");
    expect(pw(alone, "x", "p2")).toBe(2000);
  });
  it("may lower nobody", () => {
    const g = rose();
    nobody(g);
    nobody(g);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("[Trigger] takes 3000 from the opposing Leader or a Character for that turn", () => {
    const g = hit("OP08-018", { mine: M, theirs: ["x:FIX-002"] });
    expect(triggerTargets(g).filter((o) => o !== "done")).toEqual([FOE, "x"].sort());
    triggerOn(g, FOE);
    expect([pw(g, FOE, "p2"), pw(g, "x", "p2")]).toEqual([2000, 4000]);
    untilTurn(g, 13);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
});
