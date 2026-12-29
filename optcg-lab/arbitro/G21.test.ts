// Referee tests, group G21: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
  canBlock,
  canDecline,
  canPlay,
  canTrigger,
  cards,
  choose,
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
  trash,
  trigger,
  triggerOn,
  triggerTargets,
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
/** Yes to a replacement, in either way it is asked. */
const save = (g: Game) =>
  mayReplace(g) ? replaceIt(g) : take(g, offers(g).find((o) => o !== "skip" && !o.startsWith("ko"))!);

const WB = "OP17-001";
/** Can this blocker stop an attack of p2's Leader on ours? */
const blocksFor = (g: Game, id: string) => {
  attack(g, FOE, ME);
  return canBlock(g, id);
};

const EGG = "ST29-001";
const given = (g: Game, id: string, p: PlayerId = "p1") =>
  g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon!.length;
const leaderDon = (g: Game, p: PlayerId = "p1") => g.state.players[p].leaderAttachedDon.length;
/** p2 K.O.s that Character of p1 with an Event, in its own turn. */
const slain = (id: string, t: Table = {}) => {
  const g = set({ turn: "p2", foeHand: [KO5], ...t });
  hitBy(g, id);
  return g;
};


const spare = (n: number) => same(n, "h");
/** Cards on the field of p1 after its card "n" is played with five others there: n is trashed by the rule, not K.O.'d. */
const crowd = (number: string, t: Table = {}) => {
  const g = set({ ...t, mine: [`n:${number}`, ...same(4, "c")], hand: ["new:FIX-001", ...(t.hand ?? [])] });
  play(g, "new");
  if (offers(g).includes("n")) take(g, "n");
  else if (board(g, "p1").includes("n")) g.play((a) => JSON.stringify(a).includes('"n"'));
  return g;
};
const CROC = "ST38-001";
const fire = (g: Game, id = "n") => (activate(g, id), accept(g), g);

describe("ST15-002 Edward.Newgate", () => {
  it("played, gives one rested DON!! to the Leader or to any own Character, itself too", () => {
    const g = set({ hand: ["n:ST15-002"], mine: ["a:FIX-001"], theirs: ["x:FIX-001"], don: { active: 8, rested: 1 } });
    play(g, "n");
    expect(targets(g)).toEqual(["a", "n", ME]);
    take(g, "n");
    finish(g);
    expect(given(g, "n")).toBe(1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 7]);
  });
  it("may give none", () => {
    const g = set({ hand: ["n:ST15-002"] });
    play(g, "n");
    decline(g);
    expect([active(g, "p1"), rested(g, "p1"), leaderDon(g)]).toEqual([3, 7, 0]);
  });
  it("rests itself to K.O. an opposing Character with exactly 5000, not 6000, nor an own one", () => {
    const g = set({ mine: ["n:ST15-002", "a:FIX-001"], theirs: ["x:FIX-001", "five:ST22-004", "six:ST22-010"] });
    fire(g);
    expect(isTired(g, "n")).toBe(true);
    expect(targets(g)).toEqual(["five", "x"]);
    take(g, "five");
    finish(g);
    expect(trash(g, "p2")).toEqual(["five"]);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("can do it in the turn it is played, but not rested", () => {
    expect(canActivate(set({ mine: ["n:ST15-002*"], theirs: ["x:FIX-001"] }), "n")).toBe(true);
    expect(canActivate(set({ mine: ["n:ST15-002!"], theirs: ["x:FIX-001"] }), "n")).toBe(false);
  });
  it("may K.O. nobody after resting", () => {
    const g = fire(set({ mine: ["n:ST15-002"], theirs: ["x:FIX-001"] }));
    decline(g);
    expect(board(g, "p2")).toEqual(["x"]);
    expect(isTired(g, "n")).toBe(true);
  });
  it("looks at the power of the moment", () => {
    const g = set({ mine: ["n:ST15-002", "l:ST23-004"], theirs: ["six:ST22-010", "seven:ST22-013"] });
    fire(g, "l");
    choose(g, "six");
    finish(g);
    fire(g);
    choose(g, "six");
    finish(g);
    expect(board(g, "p2")).toEqual(["seven"]);
  });
});

describe("ST22-006 Jozu", () => {
  const top3 = (first: string) => set({ hand: ["n:ST22-006", "h:FIX-002"], top: [`r:${first}`] });
  it.each(["ST22-010", "ST22-008", "PRB02-008"])("with %s on top draws two, that card too, and trashes one", (number) => {
    const g = top3(number);
    play(g, "n");
    accept(g);
    expect(sorted(cardsOffered(g))).toEqual(["h", top(1), "r"].sort());
    take(g, "h");
    expect(hand(g, "p1")).toEqual(["r", top(1)]);
    expect(trash(g, "p1")).toEqual(["h"]);
  });
  it("can trash the revealed card itself, and must trash one", () => {
    const g = top3("ST22-010");
    play(g, "n");
    accept(g);
    expect(canDecline(g)).toBe(false);
    take(g, "r");
    expect(sorted(hand(g, "p1"))).toEqual(["h", top(1)]);
    expect(trash(g, "p1")).toEqual(["r"]);
  });
  it("leaves any other card on top, and nothing else happens", () => {
    const g = top3("FIX-001");
    play(g, "n");
    finish(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(deck(g, "p1").slice(0, 2)).toEqual(["r", top(1)]);
    expect(trash(g, "p1")).toEqual([]);
  });
});

describe("ST23-004 Monkey.D.Luffy", () => {
  it("rests itself and a DON!! to take 1000 from an opposing Character for the turn", () => {
    const g = set({ mine: ["n:ST23-004", "a:FIX-001"], theirs: ["x:FIX-001", "y:FIX-002"] });
    fire(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([1000, 4000]);
    expect([active(g, "p1"), rested(g, "p1"), isTired(g, "n")]).toEqual([9, 1, true]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(2000);
  });
  it("cannot when rested or without an active DON!!", () => {
    expect(canActivate(set({ mine: ["n:ST23-004!"], theirs: ["x:FIX-001"] }), "n")).toBe(false);
    expect(canActivate(set({ mine: ["n:ST23-004"], theirs: ["x:FIX-001"], don: { rested: 5, leader: 2 } }), "n")).toBe(false);
    expect(canActivate(set({ mine: ["n:ST23-004*"], theirs: ["x:FIX-001"], don: { active: 1 } }), "n")).toBe(true);
  });
  it("may choose nobody, the cost being paid", () => {
    const g = fire(set({ mine: ["n:ST23-004"], theirs: ["x:FIX-001"] }));
    decline(g);
    expect(pw(g, "x", "p2")).toBe(2000);
    expect([rested(g, "p1"), isTired(g, "n")]).toEqual([1, true]);
  });
});

describe("ST23-005 Yasopp", () => {
  it("gives one rested DON!! to the Leader or an own Character, once in a turn, without resting", () => {
    const g = set({ mine: ["n:ST23-005", "a:FIX-001"], theirs: ["x:FIX-001"], don: { active: 3, rested: 3 } });
    activate(g, "n");
    expect(targets(g)).toEqual(["a", "n", ME]);
    take(g, "a");
    finish(g);
    expect([given(g, "a"), active(g, "p1"), rested(g, "p1")]).toEqual([1, 3, 2]);
    expect(isTired(g, "n")).toBe(false);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("each copy has its own use, and the next turn it can again", () => {
    const g = set({ mine: ["n:ST23-005", "m:ST23-005!"], don: { rested: 3 } });
    for (const id of ["n", "m"]) {
      activate(g, id);
      choose(g, ME);
      finish(g);
    }
    expect(leaderDon(g)).toBe(2);
    untilTurn(g, 13);
    expect(leaderDon(g)).toBe(0);
    play(g, hand(g, "p1")[0]!);
    expect(canActivate(g, "n")).toBe(true);
  });
  it("may give none, and never an active one", () => {
    const g = set({ mine: ["n:ST23-005"], don: { active: 3, rested: 1 } });
    activate(g, "n");
    decline(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
    const dry = set({ mine: ["n:ST23-005"], don: { active: 3 } });
    if (canActivate(dry, "n")) {
      activate(dry, "n");
      choose(dry, ME);
      finish(dry);
    }
    expect([active(dry, "p1"), leaderDon(dry)]).toEqual([3, 0]);
  });
});

describe("ST28-004 Kouzuki Momonosuke", () => {
  const M = "ST28-004";
  it("gives the Leader 1000 in its turn with two Life cards or fewer", () => {
    expect(pw(set({ mine: [`n:${M}`], life: 2 }), ME)).toBe(6000);
    expect(pw(set({ mine: [`n:${M}`], life: 0 }), ME)).toBe(6000);
    expect(pw(set({ mine: [`n:${M}`], life: 3 }), ME)).toBe(5000);
    expect(pw(set({ mine: [`n:${M}`], life: 2, turn: "p2" }), ME)).toBe(5000);
    expect(pw(set({ mine: [`n:${M}`, `m:${M}`], life: 2 }), ME)).toBe(7000);
  });
  it("takes back two given DON!!, one each from Leader and Character, to attack at once with 1000 more", () => {
    const g = set({ mine: [`n:${M}*`, "a:FIX-001"], don: { active: 1, rested: 1, leader: 2, on: { a: 1 } } });
    expect(canAttack(g, "n")).toBe(false);
    fire(g);
    choose(g, "a", ME);
    finish(g);
    expect([given(g, "a"), leaderDon(g), active(g, "p1"), rested(g, "p1")]).toEqual([0, 1, 1, 3]);
    expect(pw(g, "n")).toBe(8000);
    expect(canAttack(g, "n", FOE)).toBe(true);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("can take both from one card", () => {
    const g = set({ mine: [`n:${M}*`, "a:FIX-001"], don: { leader: 1, on: { a: 2 } } });
    fire(g);
    choose(g, "a", "a");
    finish(g);
    expect([given(g, "a"), leaderDon(g), rested(g, "p1")]).toEqual([0, 1, 2]);
    expect(pw(g, "n")).toBe(8000);
  });
  it("cannot with fewer than two given, whatever the cost area holds", () => {
    expect(canActivate(set({ mine: [`n:${M}*`], don: { active: 5, rested: 3, leader: 1 } }), "n")).toBe(false);
    expect(canActivate(set({ mine: [`n:${M}*`], don: { leader: 1 }, foeDon: { leader: 3 } }), "n")).toBe(false);
  });
  it("keeps the 1000 for that turn only, and can do it again in the next", () => {
    const g = set({ mine: [`n:${M}`], don: { active: 2, leader: 2 } });
    fire(g);
    choose(g, ME, ME);
    finish(g);
    expect(pw(g, "n")).toBe(8000);
    untilTurn(g, 12);
    expect(pw(g, "n")).toBe(7000);
    untilTurn(g, 13);
    for (const id of [ME, "n"]) g.play({ type: "attach-don", targetInstanceId: id });
    expect(canActivate(g, "n")).toBe(true);
  });
});

describe("ST29-011 Brook", () => {
  it("blocks when active, not when rested", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:ST29-011"] }), "n")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: ["n:ST29-011!"] }), "n")).toBe(false);
  });
});

describe("ST29-012 Monkey.D.Luffy", () => {
  it("gives one rested DON!! to a card of that name, the Leader too, once in a turn", () => {
    const g = set({ lead: EGG, mine: ["n:ST29-012", "l:P-022", "a:FIX-001"], theirs: ["x:P-022"], don: { rested: 3 } });
    activate(g, "n");
    expect(targets(g)).toEqual(["l", "n", ME]);
    take(g, ME);
    finish(g);
    expect([leaderDon(g), rested(g, "p1")]).toEqual([1, 2]);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("not to a Leader of another name, and may give none", () => {
    const g = set({ mine: ["n:ST29-012", "l:P-022"], don: { rested: 3 } });
    activate(g, "n");
    expect(targets(g)).toEqual(["l", "n"]);
    decline(g);
    expect(rested(g, "p1")).toBe(3);
  });
  it("[Trigger] plays it from the Life, or it goes to the hand", () => {
    const g = hit("ST29-012");
    trigger(g);
    settle(g);
    expect(cardsOnField(g)).toEqual(["ST29-012"]);
    expect(active(g, "p1")).toBe(10);
    const no = hit("ST29-012");
    settle(no);
    expect(board(no, "p1")).toEqual([]);
    expect(hand(no, "p1")).toEqual(["t"]);
  });
});

describe("ST37-008 Roronoa Zoro", () => {
  it("has 1000 more with one DON!! or more", () => {
    expect(pw(set({ mine: ["n:ST37-008"] }), "n")).toBe(4000);
    expect(pw(set({ mine: ["n:ST37-008"], don: { on: { n: 1 } } }), "n")).toBe(6000);
    expect(pw(set({ mine: ["n:ST37-008"], don: { on: { n: 2 } } }), "n")).toBe(7000);
  });
  it("in the opponent's turn too, though the DON!! itself gives nothing then", () => {
    expect(pw(set({ turn: "p2", mine: ["n:ST37-008", "m:ST37-008"], don: { on: { n: 1 } } }), "n")).toBe(5000);
    expect(pw(set({ turn: "p2", mine: ["n:ST37-008", "m:ST37-008"], don: { on: { n: 1 } } }), "m")).toBe(4000);
  });
});

describe("ST38-004 Miss.Goldenweek(Marianne)", () => {
  const field = { mine: ["a:FIX-002", "b:ST22-004"], theirs: ["x:FIX-002", "y:ST22-004"] };
  it("played, returns a Character costing two or less, of either side, to its owner", () => {
    for (const [id, p] of [["a", "p1"], ["x", "p2"]] as const) {
      const g = set({ ...field, hand: ["n:ST38-004"] });
      play(g, "n");
      expect(targets(g)).toEqual(["a", "x"]);
      take(g, id);
      finish(g);
      expect([hand(g, p), board(g, p)].map((z) => z.includes(id))).toEqual([true, false]);
    }
  });
  it("may return nobody", () => {
    const g = set({ ...field, hand: ["n:ST38-004"] });
    play(g, "n");
    decline(g);
    expect([...board(g, "p1"), ...board(g, "p2")]).toEqual(["a", "b", "n", "x", "y"]);
  });
  it("K.O.'d by an effect or in battle, does it again", () => {
    const g = slain("n", { mine: ["n:ST38-004", "b:ST22-004"], theirs: field.theirs });
    expect(g.player).toBe("p1");
    choose(g, "x");
    finish(g);
    expect(hand(g, "p2")).toEqual(["x"]);
    const b = set({ turn: "p2", mine: ["n:ST38-004!"], theirs: field.theirs });
    strike(b, FOE, "n");
    choose(b, "x");
    finish(b);
    expect(trash(b, "p1")).toEqual(["n"]);
    expect(hand(b, "p2")).toEqual(["x"]);
  });
  it("does not when it is only trashed", () => {
    const g = crowd("ST38-004", { theirs: field.theirs });
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["x", "y"]);
  });
});

describe("ST38-006 Miss.Valentine(Mikita)", () => {
  const V = "ST38-006";
  it("K.O.'d by an effect or in battle under a Baroque Works Leader, draws two", () => {
    const g = slain("n", { lead: CROC, mine: [`n:${V}`] });
    finish(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    const b = set({ turn: "p2", lead: CROC, mine: [`n:${V}!`] });
    strike(b, FOE, "n");
    finish(b);
    expect(hand(b, "p1")).toEqual([top(1), top(2)]);
  });
  it("draws nothing under another Leader", () => {
    const g = slain("n", { mine: [`n:${V}`] });
    finish(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("draws nothing when only trashed, or when another card is K.O.'d", () => {
    expect(hand(crowd(V, { lead: CROC }), "p1")).toEqual([]);
    const g = slain("a", { lead: CROC, mine: [`n:${V}`, "a:FIX-001"] });
    expect(hand(g, "p1")).toEqual([]);
  });
  it("K.O.'d by its own Leader, draws two after the one of the Leader", () => {
    const g = set({ lead: CROC, mine: [`n:${V}`] });
    fire(g, ME);
    choose(g, "n");
    finish(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2), top(3)]);
  });
});

describe("ST38-007 Miss.MerryChristmas(Drophy)", () => {
  const D = "ST38-007";
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [`n:${D}`] }), "n")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: [`n:${D}!`] }), "n")).toBe(false);
  });
  it("K.O.'d with four cards in hand draws one, with five none, under any Leader", () => {
    for (const [n, after] of [[0, 1], [4, 5], [5, 5]] as const) {
      const g = slain("n", { mine: [`n:${D}`], hand: spare(n) });
      finish(g);
      expect(hand(g, "p1")).toHaveLength(after);
    }
  });
  it("draws when it dies blocking", () => {
    const g = set({ turn: "p2", mine: [`n:${D}`] });
    attack(g, FOE, ME);
    g.play({ type: "block", blockerInstanceId: "n" });
    settle(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("FAQ: K.O.'d by its Leader with four in hand, the Leader draws first and this one no more", () => {
    for (const [n, after] of [[4, 5], [3, 5]] as const) {
      const g = set({ lead: CROC, mine: [`n:${D}`], hand: spare(n) });
      fire(g, ME);
      choose(g, "n");
      finish(g);
      expect(hand(g, "p1")).toHaveLength(after);
    }
  });
});
const FOXY = "OP07-059";
/** Yes to "DON!! -N", returning the DON!! from this place when the engine asks. */
const returnDon = (g: Game, from = "rested") => {
  accept(g);
  const asks = offers(g).filter((o) => o.startsWith("return-don"));
  if (asks.length > 0) take(g, asks.find((o) => o.endsWith(from)) ?? asks[0]!);
};
/** Sends an order question with this permutation and this many cards on top. */
const place = (g: Game, permutation: string, up: number) => {
  const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:"));
  const swap = (s: string) => s.replace(/order:.*$/, `order:${permutation}|${up}`);
  g.submit({ ...asked, optionId: swap((asked as { optionId: string }).optionId), actionId: swap(asked.actionId) } as typeof asked);
};

describe("EB04-036 Foxy", () => {
  const F = "EB04-036";
  const nine = "OP18-118"; // costs 9
  it("returns a DON!!, draws two, trashes one, and rests a Character costing nine at most", () => {
    const g = set({ lead: FOXY, hand: [`n:${F}`, "h:FIX-001"], theirs: [`x:${nine}`, "y:P-041", "z:FIX-001"], don: { active: 8, rested: 2 } });
    play(g, "n");
    returnDon(g);
    expect(don(g)).toBe(9);
    expect(sorted(cardsOffered(g))).toEqual(["h", top(1), top(2)]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(targets(g)).toEqual(["x", "z"]);
    take(g, "x");
    finish(g);
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2"), isTired(g, "z", "p2")]).toEqual([true, false, false]);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
  it("can return a given DON!!, and rest nobody", () => {
    const g = set({ lead: FOXY, hand: [`n:${F}`], theirs: ["z:FIX-001"], don: { active: 8, leader: 1 } });
    play(g, "n");
    returnDon(g, ME);
    expect([leaderDon(g), rested(g, "p1")]).toEqual([0, 8]);
    take(g, top(1));
    decline(g);
    expect(isTired(g, "z", "p2")).toBe(false);
  });
  it("does nothing when the DON!! is not returned", () => {
    const g = set({ lead: FOXY, hand: [`n:${F}`], theirs: ["z:FIX-001"] });
    play(g, "n");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([don(g), hand(g, "p1").length]).toEqual([10, 0]);
  });
  it("under another Leader neither draws nor rests", () => {
    const g = set({ hand: [`n:${F}`], theirs: ["z:FIX-001"] });
    play(g, "n");
    returnDon(g);
    finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(isTired(g, "z", "p2")).toBe(false);
  });
  it("once in a turn adds a rested DON!!, under any Leader", () => {
    const g = set({ mine: [`n:${F}*`], don: { active: 2, rested: 1 } });
    activate(g, "n");
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 2]);
    expect(isTired(g, "n")).toBe(false);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("may add none, and cannot with an empty DON!! deck", () => {
    const g = set({ mine: [`n:${F}`], don: { active: 2 } });
    activate(g, "n");
    decline(g);
    expect(don(g)).toBe(2);
    const full = set({ mine: [`n:${F}`] });
    if (canActivate(full, "n")) (activate(full, "n"), mostDon(full));
    expect(don(full)).toBe(10);
  });
});

describe("EB04-042 Alpha", () => {
  const A = "EB04-042";
  it("trashes three cards of the deck to lower a cost by one for the turn", () => {
    const g = set({ hand: [`n:${A}`], mine: ["a:FIX-002"], theirs: ["x:FIX-002", "y:FIX-002"] });
    play(g, "n");
    accept(g);
    expect(trash(g, "p1")).toEqual(expect.arrayContaining([top(1), top(2), top(3)]));
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    expect([cost(g.state, "p2", "x"), cost(g.state, "p2", "y")]).toEqual([1, 2]);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "x")).toBe(2);
  });
  it("may not do it, or choose nobody after paying", () => {
    const g = set({ hand: [`n:${A}`], theirs: ["x:FIX-002"] });
    play(g, "n");
    decline(g);
    expect([trash(g, "p1").length, cost(g.state, "p2", "x")]).toEqual([0, 2]);
    const h = set({ hand: [`n:${A}`], theirs: ["x:FIX-002", "y:FIX-002"] });
    play(h, "n");
    accept(h);
    decline(h);
    expect([trash(h, "p1").length, cost(h.state, "p2", "x")]).toEqual([3, 2]);
  });
  it("cannot pay with two cards in the deck", () => {
    const b = bare().withHand("p1", cards(`n:${A}`)).withBoard("p2", [character("x", "FIX-002")]);
    const g = b.withState((s) => { s.players.p1.deck = cards("d1:FIX-001", "d2:FIX-001"); }).build();
    play(g, "n");
    finishYes(g);
    expect(deck(g, "p1")).toEqual(["d1", "d2"]);
    expect(cost(g.state, "p2", "x")).toBe(2);
  });
});

describe("EB05-045 Ms. Monday", () => {
  const W = "EB05-045";
  const tops = ["t1:OP14-095", "t2:FIX-001", "t3:OP09-055"];
  it("played, may K.O. an own Baroque Works Character, a former one or itself, not others", () => {
    const g = set({ hand: [`n:${W}`], mine: ["b:OP14-095", "f:OP09-055", "c:FIX-001"], theirs: ["x:OP14-095"] });
    play(g, "n");
    expect(targets(g)).toEqual(["b", "f", "n"]);
    take(g, "b");
    finish(g);
    expect(trash(g, "p1")).toEqual(["b"]);
    const no = set({ hand: [`n:${W}`], mine: ["b:OP14-095"] });
    play(no, "n");
    decline(no);
    expect(board(no, "p1")).toEqual(["b", "n"]);
  });
  it("FAQ: K.O.s itself, then takes a Baroque Works card among three and trashes the others", () => {
    const g = set({ hand: [`n:${W}`], top: tops });
    play(g, "n");
    choose(g, "n");
    expect(cardsOffered(g)).toEqual(["t1", "t3"]);
    pick(g, "t3");
    finish(g);
    expect(hand(g, "p1")).toEqual(["t3"]);
    expect(sorted(trash(g, "p1"))).toEqual(["n", "t1", "t2"]);
    expect(deck(g, "p1")[0]).toBe(top(1));
  });
  it("K.O.'d by the opponent, may take none, and trashes all three", () => {
    const g = slain("n", { mine: [`n:${W}`], top: tops });
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(trash(g, "p1"))).toEqual(["n", "t1", "t2", "t3"]);
  });
  it("K.O.'d in battle does it too, and with no such card trashes all three", () => {
    const g = set({ turn: "p2", mine: [`n:${W}!`] });
    strike(g, FOE, "n");
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(4);
  });
  it("does nothing when only trashed", () => {
    const g = crowd(W, { top: tops });
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP06-093 Perona", () => {
  const P = "OP06-093";
  const seen = (n: number) => {
    const g = set({ hand: [`n:${P}`, "h:FIX-001"], mine: ["a:FIX-001"], theirs: ["x:ST22-010", "y:FIX-002"], foeHand: same(n, "f") });
    play(g, "n");
    return g;
  };
  it("makes an opponent with five cards trash one of its own choice", () => {
    const g = seen(5);
    take(g, "discard");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["f0", "f1", "f2", "f3", "f4"]);
    take(g, "f3");
    finish(g);
    expect([hand(g, "p2").length, trash(g, "p2"), hand(g, "p1")]).toEqual([4, ["f3"], ["h"]]);
    expect(cost(g.state, "p2", "x")).toBe(5);
  });
  it("or lowers a cost by three for the turn", () => {
    const g = seen(6);
    take(g, "cost");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    expect([cost(g.state, "p2", "x"), hand(g, "p2").length]).toEqual([2, 6]);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "x")).toBe(5);
  });
  it("lowers no cost below zero, and may choose nobody", () => {
    const g = seen(5);
    take(g, "cost");
    take(g, "y");
    expect(cost(g.state, "p2", "y")).toBe(0);
    const no = seen(5);
    take(no, "cost");
    decline(no);
    expect(cost(no.state, "p2", "x")).toBe(5);
  });
  it("does nothing with four cards in the opponent's hand", () => {
    expect(offers(seen(4))).toEqual([]);
    expect(hand(seen(4), "p2")).toHaveLength(4);
  });
});

describe("OP07-003 Outlook III", () => {
  const O = "OP07-003";
  const foes = { theirs: ["x:FIX-001", "y:FIX-002", "z:ST22-004"] };
  it("trashes itself to take 2000 from two opposing Characters for the turn", () => {
    const g = fire(set({ mine: [`n:${O}`, "a:FIX-001"], ...foes }));
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(targets(g)).toEqual(["x", "y", "z"]);
    choose(g, "x", "z");
    expect(offers(g)).toEqual([]);
    expect(["x", "y", "z"].map((id) => pw(g, id, "p2"))).toEqual([0, 4000, 3000]);
    untilTurn(g, 12);
    expect(["x", "y", "z"].map((id) => pw(g, id, "p2"))).toEqual([2000, 4000, 5000]);
  });
  it("cannot choose the same one twice, and may choose one or none", () => {
    const g = fire(set({ mine: [`n:${O}`], ...foes }));
    take(g, "y");
    expect(targets(g)).toEqual(["x", "z"]);
    decline(g);
    expect(["x", "y", "z"].map((id) => pw(g, id, "p2"))).toEqual([2000, 2000, 5000]);
    const no = fire(set({ mine: [`n:${O}`], ...foes }));
    decline(no);
    expect(["x", "y", "z"].map((id) => pw(no, id, "p2"))).toEqual([2000, 4000, 5000]);
  });
  it("can do it rested and in the turn it is played", () => {
    expect(canActivate(set({ mine: [`n:${O}!`], ...foes }), "n")).toBe(true);
    expect(canActivate(set({ mine: [`n:${O}*`], ...foes }), "n")).toBe(true);
  });
});

describe("OP07-026 Jewelry Bonney", () => {
  const B = "OP07-026";
  const seen = (t: Table) => {
    const g = set({ hand: [`n:${B}`], ...t });
    play(g, "n");
    return g;
  };
  it("keeps a rested Character rested through the next Refresh Phase, and only that", () => {
    const g = seen({ theirs: ["x:ST22-004!", "y:FIX-001!", "z:FIX-001"], foeDon: { active: 4 } });
    if (offers(g).includes("character")) take(g, "character");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    untilTurn(g, 12);
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([true, false]);
    untilTurn(g, 14);
    expect(isTired(g, "x", "p2")).toBe(false);
  });
  it("or one rested DON!! instead", () => {
    const g = seen({ theirs: ["x:ST22-004!"], foeDon: { active: 2, rested: 3, leader: 1 } });
    take(g, "don");
    finish(g);
    untilTurn(g, 12);
    expect([active(g, "p2"), rested(g, "p2"), isTired(g, "x", "p2")]).toEqual([7, 1, false]);
    untilTurn(g, 14);
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([10, 0]);
  });
  it("FAQ: not an active DON!!, nor one given to a card", () => {
    const g = seen({ theirs: ["z:FIX-001"], foeDon: { active: 3, leader: 1, on: { z: 1 } } });
    finishYes(g);
    untilTurn(g, 12);
    expect([active(g, "p2"), rested(g, "p2"), isTired(g, "z", "p2")]).toEqual([7, 0, false]);
  });
  it("may choose nothing", () => {
    const g = seen({ theirs: ["x:ST22-004!", "y:FIX-001!"], foeDon: { active: 4 } });
    if (offers(g).includes("character")) take(g, "character");
    expect(canDecline(g)).toBe(true);
    decline(g);
    untilTurn(g, 12);
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([false, false]);
  });
});

describe("OP07-069 Pickles", () => {
  const K = "OP07-069";
  const side = { mine: [`n:${K}`, "f:EB02-034", "a:ST22-014"] };
  it("with as many DON!! as the opponent, given ones too, no opposing effect K.O.s its Foxy Pirates", () => {
    const g = slain("f", { ...side, don: { active: 3, on: { a: 2 } }, foeDon: { active: 5 } });
    finish(g);
    expect(board(g, "p1")).toContain("f");
    const less = slain("f", { ...side, don: { active: 3 } });
    expect(board(less, "p1")).toContain("f");
  });
  it("not with one more", () => {
    const g = slain("f", { ...side, don: { active: 3, on: { a: 3 } }, foeDon: { active: 5 } });
    expect(trash(g, "p1")).toEqual(["f"]);
  });
  it("protects neither itself, nor another Pickles, nor another type", () => {
    for (const id of ["n", "a", "m"]) {
      const g = slain(id, { mine: [...side.mine, `m:${K}`] });
      expect(trash(g, "p1")).toEqual([id]);
    }
  });
  it("does not protect from a battle, or from going back to the hand", () => {
    const g = set({ turn: "p2", mine: [`n:${K}`, "f:EB02-034!"], theirs: ["big:P-041"] });
    strike(g, "big", "f");
    finish(g);
    expect(trash(g, "p1")).toEqual(["f"]);
    const b = slain("f", { ...side, foeHand: [BOUNCE6] });
    finish(b);
    expect(hand(b, "p1")).toEqual(["f"]);
  });
  it("does not protect from an effect of its own player", () => {
    const g = set({ mine: [...side.mine, "h:OP05-087"], don: { on: { h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    choose(g, "f");
    finish(g);
    expect(trash(g, "p1")).toEqual(["f"]);
  });
});

describe("OP08-043 Edward.Newgate", () => {
  const E = "OP08-043";
  /** p1 has played it; it is now the turn of p2, that draws a card. */
  const after = (t: Table = {}) => {
    const g = set({ lead: WB, life: 2, hand: [`n:${E}`], theirs: ["x:ST22-010", "y:ST22-010"], foeHand: same(3, "f"), ...t });
    play(g, "n");
    finish(g);
    untilTurn(g, 12);
    return g;
  };
  it("makes each opposing Character pay two cards whenever it attacks", () => {
    const g = after();
    attack(g, "x", ME);
    expect(g.player).toBe("p2");
    choose(g, "f0");
    choose(g, "f1");
    expect(trash(g, "p2")).toEqual(["f0", "f1"]);
    expect(g.state.activeAttack).not.toBeNull();
    settle(g);
    expect(life(g, "p1")).toHaveLength(1);
    attack(g, "y", ME);
    while (offers(g).length > 0 && g.player === "p2") take(g, cardsOffered(g)[0]!);
    expect(hand(g, "p2")).toHaveLength(0);
  });
  it("lets none attack with one card in hand, but the Leader can", () => {
    const g = after({ foeHand: [] });
    expect(hand(g, "p2")).toHaveLength(1);
    expect([canAttack(g, "x"), canAttack(g, "y"), canAttack(g, FOE)]).toEqual([false, false, true]);
    attack(g, FOE, ME);
    expect(hand(g, "p2")).toHaveLength(1);
  });
  it("FAQ: does not hold a Character played later", () => {
    const g = after({ foeHand: ["r:ST31-004"], foeDon: { active: 7, leader: 3 } });
    for (let i = 0; i < 3; i += 1) g.play({ type: "attach-don", targetInstanceId: FOE });
    play(g, "r");
    finish(g);
    attack(g, "r", ME);
    expect(hand(g, "p2")).toHaveLength(1);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("ends with that turn", () => {
    const g = after({ foeHand: [] });
    untilTurn(g, 14);
    attack(g, "x", ME);
    expect(trash(g, "p2")).toEqual([]);
    expect(g.state.activeAttack).not.toBeNull();
  });
  it("needs the Whitebeard Pirates Leader and two Life cards at most, when played", () => {
    for (const t of [{ life: 3 }, { lead: "FIX-LEADER-R" }]) {
      const g = after({ foeHand: [], ...t });
      expect(canAttack(g, "x")).toBe(true);
    }
    const g = after({ foeHand: [], life: 3 });
    strike(g, FOE, ME);
    settle(g);
    expect(life(g, "p1")).toHaveLength(2);
    expect(canAttack(g, "x")).toBe(true);
  });
});

describe("OP08-050 Namule", () => {
  const N = "OP08-050";
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [`n:${N}`] }), "n")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: [`n:${N}!`] }), "n")).toBe(false);
  });
  const seen = () => {
    const g = set({ hand: [`n:${N}`, "h:FIX-002"] });
    play(g, "n");
    expect(sorted(cardsOffered(g))).toEqual(["h", top(1), top(2)]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    take(g, top(2));
    return g;
  };
  it("draws two, then puts two cards of the hand on top of the deck in either order", () => {
    const seenTops = ["0,1", "1,0"].map((o) => {
      const g = seen();
      place(g, o, 2);
      expect(hand(g, "p1")).toEqual([top(1)]);
      return deck(g, "p1").slice(0, 3).join(" ");
    });
    expect(sorted(seenTops)).toEqual(sorted([`h ${top(2)} ${top(3)}`, `${top(2)} h ${top(3)}`]));
  });
  it("or under it, in either order", () => {
    for (const [o, want] of [["0,1", ["h", top(2)]], ["1,0", [top(2), "h"]]] as const) {
      const g = seen();
      place(g, o, 0);
      expect(bottom(g, 2)).toEqual(want);
      expect(deck(g, "p1")[0]).toBe(top(3));
    }
  });
  it("with no other card in hand puts back the two drawn", () => {
    const g = set({ hand: [`n:${N}`] });
    play(g, "n");
    finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(20);
  });
});

describe("OP08-079 Kaido", () => {
  const K = "OP08-079";
  const foes = { theirs: ["x:ST38-006", "seven:OP08-065", "eight:P-061"], foeHand: same(2, "f") };
  it("in the turn it is played, trashes a Character costing seven and makes the opponent trash a card", () => {
    const g = set({ mine: [`n:${K}*`, "a:FIX-001"], hand: ["h:FIX-001", "i:FIX-001"], ...foes });
    fire(g);
    if (offers(g).includes("h")) take(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(targets(g)).toEqual(["seven", "x"]);
    take(g, "seven");
    expect(g.player).toBe("p2");
    take(g, "f1");
    expect(sorted(trash(g, "p2"))).toEqual(["f1", "seven"]);
    expect(g.player).toBe("p1");
    expect(canActivate(g, "n")).toBe(false);
  });
  it("does not K.O.: no [On K.O.] follows", () => {
    const g = set({ mine: [`n:${K}*`], hand: ["h:FIX-001"], ...foes, foe: CROC, foeHand: [] });
    fire(g);
    choose(g, "h");
    choose(g, "x");
    finish(g);
    expect(trash(g, "p2")).toEqual(["x"]);
    expect(hand(g, "p2")).toEqual([]);
  });
  it("may trash no Character, and the opponent trashes a card all the same", () => {
    const g = set({ mine: [`n:${K}*`], hand: ["h:FIX-001"], ...foes });
    fire(g);
    if (offers(g).includes("h")) take(g, "h");
    decline(g);
    choose(g, "f0");
    expect(trash(g, "p2")).toEqual(["f0"]);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("FAQ: in a later turn the card can be trashed, and nothing happens", () => {
    const g = set({ mine: [`n:${K}`], hand: ["h:FIX-001", "i:FIX-001"], ...foes });
    expect(canActivate(g, "n")).toBe(true);
    fire(g);
    if (offers(g).includes("h")) take(g, "h");
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect([board(g, "p2").length, hand(g, "p2").length]).toEqual([3, 2]);
  });
  it("cannot without a card to trash", () => {
    expect(canActivate(set({ mine: [`n:${K}*`], ...foes }), "n")).toBe(false);
  });
});
describe("OP10-033 Nami", () => {
  const N = "OP10-033";
  const two = ["a:OP09-038!", "b:P-078!"];
  const seen = (mine: string[], foeDon: Dons = { active: 2, rested: 3, leader: 1 }) => {
    const g = set({ hand: [`n:${N}`], mine, foeDon, theirs: ["x:FIX-001!"] });
    play(g, "n");
    return g;
  };
  const held = (g: Game) => {
    finishYes(g);
    untilTurn(g, 12);
    return rested(g, "p2");
  };
  it("with two rested ODYSSEY Characters keeps one rested DON!! rested, for one Refresh Phase", () => {
    const g = seen(two);
    expect(held(g)).toBe(1);
    expect(active(g, "p2")).toBe(7);
    expect(isTired(g, "x", "p2")).toBe(false);
    untilTurn(g, 14);
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([10, 0]);
  });
  it("not with one, itself being active, nor with active ones or of another type", () => {
    expect(held(seen(["a:OP09-038!"]))).toBe(0);
    expect(held(seen(["a:OP09-038!", "b:P-078"]))).toBe(0);
    expect(held(seen(["a:OP09-038!", "b:FIX-001!"]))).toBe(0);
  });
  it("finds nothing among active or given DON!!", () => {
    const g = seen(two, { active: 3, leader: 2 });
    finishYes(g);
    untilTurn(g, 12);
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([7, 0]);
  });
  it("may choose none", () => {
    expect(canDecline(seen(two))).toBe(true);
  });
});

describe("OP10-036 Perona", () => {
  const P = "OP10-036";
  const start = (hand: string[], t: Table = {}) =>
    set({ mine: [`n:${P}`], hand, theirs: ["x:FIX-001", "y:FIX-001"], don: { active: 8, rested: 1 }, ...t });
  /** Plays a card that rests an opposing Character, and says yes to what follows. */
  const rest = (g: Game, id: string, target: string) => {
    play(g, id);
    take(g, target);
    finishYes(g);
  };
  it("sets a DON!! as active when an own effect rests an opposing Character", () => {
    const g = start(["j:P-063"]);
    rest(g, "j", "x");
    expect(isTired(g, "x", "p2")).toBe(true);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 4]);
  });
  it("only the first time in a turn", () => {
    const g = start(["j:EB01-015", "k:EB01-015"]);
    rest(g, "j", "x");
    expect(active(g, "p1")).toBe(8);
    rest(g, "k", "y");
    expect(active(g, "p1")).toBe(7);
  });
  it("not when a Character is rested by attacking, or when nobody is rested", () => {
    const g = start([]);
    attack(g, "n", FOE);
    settle(g);
    expect(active(g, "p1")).toBe(8);
    const no = start(["j:P-063"]);
    play(no, "j");
    decline(no);
    expect(offers(no)).toEqual([]);
    expect(active(no, "p1")).toBe(4);
  });
  it("not in the opponent's turn, when an effect of the opponent rests one", () => {
    const g = set({ turn: "p2", mine: [`n:${P}`, "a:FIX-001"], foeHand: ["j:P-063"], don: { active: 4, rested: 2 } });
    play(g, "j");
    choose(g, "a");
    expect(offers(g)).toEqual([]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 2]);
  });
});

describe("OP10-079 God Thread", () => {
  const T = "OP10-079";
  const foes = { theirs: ["x:ST22-010", "six:OP11-068"], mine: ["a:FIX-001"] };
  it("K.O.s an opposing Character costing five, then adds an active DON!!", () => {
    const g = set({ hand: [`e:${T}`], ...foes, don: { active: 6 } });
    play(g, "e");
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    mostDon(g);
    expect(trash(g, "p2")).toEqual(["x"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 5]);
  });
  it("adds it without a K.O. too, or adds none", () => {
    for (const [yes, sum] of [[true, 6], [false, 5]] as const) {
      const g = set({ hand: [`e:${T}`], ...foes, don: { active: 5 } });
      play(g, "e");
      decline(g);
      if (yes) mostDon(g);
      else decline(g);
      expect(board(g, "p2")).toHaveLength(2);
      expect([don(g), active(g, "p1")]).toEqual([sum, sum - 5]);
    }
  });
  it("with nobody to K.O. still adds, and with an empty DON!! deck still K.O.s", () => {
    const g = set({ hand: [`e:${T}`], don: { active: 5 } });
    play(g, "e");
    mostDon(g);
    expect(active(g, "p1")).toBe(1);
    const full = set({ hand: [`e:${T}`], ...foes });
    play(full, "e");
    choose(full, "x");
    finish(full);
    expect(trash(full, "p2")).toEqual(["x"]);
    expect(don(full)).toBe(10);
  });
  it("[Trigger] only adds the DON!!", () => {
    const g = hit(T, { ...foes, don: { active: 3, rested: 2 } });
    trigger(g);
    mostDon(g);
    settle(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 2]);
    expect(board(g, "p2")).toHaveLength(2);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP11-061 Gum-Gum Jet Culverin", () => {
  const C = "OP11-061";
  it("puts an opposing Character with a base cost of four under its owner's deck, whatever it costs now", () => {
    const g = set({ hand: [`e:${C}`], mine: ["a:FIX-001"], theirs: ["four:ST22-014", "big:OP18-086", "five:ST22-010"] });
    play(g, "e");
    expect(targets(g)).toEqual(["big", "four"]);
    take(g, "four");
    finish(g);
    expect(deck(g, "p2").at(-1)).toBe("four");
    expect(board(g, "p2")).toEqual(["big", "five"]);
  });
  it("does not reach a base cost of five lowered for the turn, and may choose nobody", () => {
    const g = set({ hand: ["l:ST06-008", `e:${C}`], theirs: ["five:ST22-010", "x:FIX-001"] });
    play(g, "l");
    choose(g, "five");
    finish(g);
    expect(cost(g.state, "p2", "five")).toBe(1);
    play(g, "e");
    expect(targets(g)).toEqual(["x"]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("[Trigger] takes a Character of either side that costs one now", () => {
    const field = { mine: ["a:FIX-001", "b:FIX-002"], theirs: ["x:FIX-001", "y:FIX-002", "r:OP18-086"] };
    expect(triggerTargets(hit(C, field))).toEqual(["a", "x"]);
    for (const [id, p] of [["a", "p1"], ["x", "p2"]] as const) {
      const g = hit(C, field);
      triggerOn(g, id);
      settle(g);
      expect(deck(g, p).at(-1)).toBe(id);
    }
  });
});

describe("OP12-046 Zephyr(Navy)", () => {
  const Z = "OP12-046";
  it("played, trashes two cards of the hand, or the only one", () => {
    const g = set({ hand: [`n:${Z}`, ...spare(3)] });
    play(g, "n");
    expect(canDecline(g)).toBe(false);
    take(g, "h0");
    choose(g, "h2");
    expect(hand(g, "p1")).toEqual(["h1"]);
    const one = set({ hand: [`n:${Z}`, "h:FIX-001"] });
    play(one, "n");
    choose(one, "h");
    expect(hand(one, "p1")).toEqual([]);
    expect(board(one, "p1")).toEqual(["n"]);
  });
  it("trashes itself to return a Character costing five, of either side, to its owner", () => {
    for (const [id, p] of [["b", "p1"], ["x", "p2"]] as const) {
      const g = fire(set({ mine: [`n:${Z}*`, "b:FIX-001"], theirs: ["x:ST22-010", "six:OP11-068"] }));
      expect(trash(g, "p1")).toEqual(["n"]);
      expect(targets(g)).toEqual(["b", "x"]);
      take(g, id);
      finish(g);
      expect(hand(g, p)).toEqual([id]);
    }
  });
  it("can do it rested, and may return nobody", () => {
    const g = fire(set({ mine: [`n:${Z}!`], theirs: ["x:ST22-010"] }));
    decline(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(board(g, "p2")).toEqual(["x"]);
  });
});

describe("OP12-078 Brochette Blow", () => {
  const B = "OP12-078";
  const seen = (mine: Dons, foeDon: Dons, theirs = ["x:ST22-010", "y:FIX-001"]) => {
    const g = set({ hand: [`e:${B}`], mine: ["a:FIX-001"], theirs, don: mine, foeDon });
    play(g, "e");
    return g;
  };
  it("with as many DON!! as the opponent draws one and takes 3000 from a Character for the turn", () => {
    const g = seen({ active: 3, leader: 2 }, { active: 4, rested: 1 });
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    expect(pw(g, "x", "p2")).toBe(3000);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(6000);
  });
  it("FAQ: with one more does neither", () => {
    const g = seen({ active: 3, leader: 3 }, { active: 4, rested: 1 });
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([6000, 2000]);
  });
  it("counts the given DON!! of the opponent, and draws with nobody to weaken or chosen", () => {
    const g = seen({ active: 5 }, { active: 1, on: { x: 4 } });
    decline(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(pw(g, "x", "p2")).toBe(6000);
    expect(hand(seen({ active: 3 }, { active: 5 }, []), "p1")).toEqual([top(1)]);
  });
});

describe("OP13-028 Shanks", () => {
  const S = "OP13-028";
  const seen = (t: Table = {}) => {
    const g = set({ hand: [`n:${S}`, "c:FIX-001", "s:OP08-020", "e:EB01-059", ...(t.hand ?? [])], don: { active: 10 }, ...t, ...{ theirs: ["x:FIX-001"] } });
    expect(canPlay(g, "c")).toBe(true);
    play(g, "n");
    mostDon(g);
    finish(g);
    return g;
  };
  it("sets all its DON!! as active, and then no card can be played from the hand", () => {
    const g = seen();
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([10, 0]);
    expect(["c", "s", "e"].map((id) => canPlay(g, id))).toEqual([false, false, false]);
  });
  it("sets all of them, not a number of choice", () => {
    const g = set({ hand: [`n:${S}`] });
    play(g, "n");
    expect(offers(g).filter((o) => o !== "don-10")).toEqual([]);
  });
  it("FAQ: an effect can still play a card from the hand", () => {
    const g = set({ hand: [`n:${S}`, "k:OP09-017", "c:FIX-001"], mine: ["kid:EB04-039"] });
    play(g, "n");
    mostDon(g);
    fire(g, "kid");
    choose(g, "k");
    finish(g);
    expect(board(g, "p1")).toEqual(["n", "k"]);
    expect(canPlay(g, "c")).toBe(false);
  });
  it("leaves [Activate: Main] effects and the DON!! usable, and binds the opponent in nothing", () => {
    const g = set({ hand: [`n:${S}`], mine: ["l:ST23-004"], theirs: ["x:FIX-001"], foeHand: ["f:FIX-001"] });
    play(g, "n");
    mostDon(g);
    g.play({ type: "attach-don", targetInstanceId: ME });
    expect(canActivate(g, "l")).toBe(true);
    untilTurn(g, 12);
    expect(canPlay(g, "f")).toBe(true);
  });
  it("ends with the turn", () => {
    const g = seen();
    untilTurn(g, 13);
    expect(["c", "s", "e"].map((id) => canPlay(g, id))).toEqual([true, true, true]);
  });
});

describe("OP16-035 Roronoa Zoro", () => {
  const Z = "OP16-035";
  const seen = (t: Table = {}) => {
    const g = set({ hand: [`n:${Z}`, "h:FIX-001", "i:FIX-001"], theirs: ["x:ST22-010"], foeStage: "OP08-020", foeDon: { active: 2, rested: 1, leader: 1 }, ...t });
    play(g, "n");
    return g;
  };
  it("rests any one opposing card: Leader, Character, Stage or DON!!", () => {
    const g = seen();
    expect(targets(g).slice(0, 3)).toEqual(["foeStage", expect.stringMatching(/^p2-don/), FOE]);
    expect(targets(g)).toContain("x");
    take(g, FOE);
    expect(g.state.players.p2.leaderRested).toBe(true);
    const c = seen();
    take(c, "x");
    expect(isTired(c, "x", "p2")).toBe(true);
    const s = seen();
    take(s, "foeStage");
    expect(s.state.players.p2.stage!.rested).toBe(true);
    const d = seen();
    take(d, targets(d).find((o) => o.startsWith("p2-don"))!);
    expect([active(d, "p2"), rested(d, "p2")]).toEqual([1, 2]);
  });
  it("then trashes a card to give three rested DON!! to the Leader", () => {
    const g = seen();
    take(g, "x");
    accept(g);
    choose(g, "h");
    expect(targets(g).some((o) => o === "n")).toBe(false);
    choose(g, ME);
    finish(g);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect([leaderDon(g), rested(g, "p1"), active(g, "p1")]).toEqual([3, 4, 3]);
  });
  it("may give fewer, or none", () => {
    for (const n of [0, 1, 2]) {
      const g = seen();
      take(g, "x");
      accept(g);
      choose(g, "h");
      if (n === 0) decline(g);
      else take(g, offers(g).find((o) => o === `don-${n}` || o === `give-${n}` || (o.startsWith("give:") && o.endsWith(`:${n}`)))!);
      finish(g);
      expect(leaderDon(g)).toBe(n);
    }
  });
  it("FAQ: having rested nothing can still trash and give", () => {
    const g = seen();
    decline(g);
    accept(g);
    choose(g, "i");
    choose(g, ME);
    finish(g);
    expect(trash(g, "p1")).toEqual(["i"]);
    expect(leaderDon(g)).toBe(3);
  });
  it("gives nothing without the trashed card, by choice or with an empty hand", () => {
    const g = seen();
    take(g, "x");
    decline(g);
    expect([offers(g).length, leaderDon(g), hand(g, "p1").length]).toEqual([0, 0, 2]);
    const no = seen({ hand: [`n:${Z}`] });
    take(no, "x");
    finishYes(no);
    expect([leaderDon(no), rested(no, "p1")]).toEqual([0, 7]);
  });
});

describe("P-090 Charlotte Smoothie", () => {
  const S = "P-090";
  const ANY = "ko:EB01-059"; // K.O., any cost
  const big = ["six:OP11-068", "seven:EB01-055", "eight:OP11-067", "same:OP08-065", "former:OP11-105", "x:FIX-001"];
  const fall = (t: Table = {}) => slain("n", { mine: [`n:${S}`], hand: big, foeHand: [ANY], foeDon: { active: 7 }, ...t });
  it("K.O.'d in the opponent's turn, returns a DON!! to play one within the opponent's DON!!, free", () => {
    const g = fall();
    returnDon(g);
    expect(targets(g)).toEqual(["seven", "six"]);
    take(g, "seven");
    finish(g);
    expect(board(g, "p1")).toEqual(["seven"]);
    expect(isTired(g, "seven")).toBe(false);
    expect(don(g)).toBe(9);
    expect(active(g, "p1")).toBe(9);
  });
  it("counts the given and rested DON!! of the opponent", () => {
    const g = fall({ foeDon: { active: 6, leader: 2 } });
    returnDon(g);
    expect(targets(g)).toEqual(["eight", "seven", "six"]);
  });
  it("in battle too", () => {
    const g = set({ turn: "p2", mine: [`n:${S}!`], theirs: ["b:P-041"], hand: big, foeDon: { active: 6 } });
    strike(g, "b", "n");
    returnDon(g);
    choose(g, "six");
    finish(g);
    expect(board(g, "p1")).toEqual(["six"]);
  });
  it("need not pay, and having paid may play nobody", () => {
    const g = fall();
    decline(g);
    finish(g);
    expect([don(g), board(g, "p1").length]).toEqual([10, 0]);
    const no = fall();
    returnDon(no);
    decline(no);
    finish(no);
    expect([don(no), board(no, "p1").length]).toEqual([9, 0]);
  });
  it("does nothing when K.O.'d in its own turn, or without DON!!", () => {
    const g = set({ mine: [`n:${S}`, "h:OP05-087"], hand: big, don: { active: 3, on: { h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    choose(g, "n");
    finish(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect([don(g), board(g, "p1")]).toEqual([4, ["h"]]);
    const dry = fall({ don: {} });
    expect(offers(dry)).toEqual([]);
    expect(board(dry, "p1")).toEqual([]);
  });
});

describe("P-111 Nico Robin", () => {
  const R = "P-111";
  const crew = { mine: [`n:${R}`, "s:ST21-005", "a:FIX-001"] };
  it.each([["K.O.", KO5], ["return to the hand", BOUNCE6], ["go under the deck", "ko:OP10-060"], ["trash", "ko:OP09-009"]])(
    "rests a DON!! instead when an opposing effect would %s a Straw Hat",
    (_, how) => {
      const g = slain("s", { ...crew, foeHand: [how] });
      expect(g.player).toBe("p1");
      save(g);
      finish(g);
      expect(sorted(board(g, "p1"))).toEqual(["a", "n", "s"]);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
    },
  );
  it("saves itself too", () => {
    const g = slain("n", crew);
    save(g);
    expect(board(g, "p1")).toContain("n");
    expect(rested(g, "p1")).toBe(1);
  });
  it("only once in a turn", () => {
    const g = slain("s", { ...crew, foeHand: [KO5, "again:OP18-115"] });
    save(g);
    play(g, "again");
    choose(g, "s");
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(rested(g, "p1")).toBe(1);
  });
  it("may refuse", () => {
    const g = slain("s", crew);
    if (mayReplace(g)) refuseReplacement(g);
    else decline(g);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(rested(g, "p1")).toBe(0);
  });
  it("not for another type, nor without an active DON!!", () => {
    expect(trash(slain("a", crew), "p1")).toEqual(["a"]);
    expect(trash(slain("s", { ...crew, don: { rested: 5, leader: 2 } }), "p1")).toEqual(["s"]);
  });
  it("not in a battle, nor for an effect of its own player", () => {
    const g = set({ turn: "p2", mine: [`n:${R}`, "s:ST21-005!"] });
    strike(g, FOE, "s");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["s"]);
    const own = set({ mine: [...crew.mine, "h:OP05-087"], don: { active: 5, on: { h: 1 } } });
    attack(own, "h", FOE);
    accept(own);
    choose(own, "s");
    finish(own);
    expect(trash(own, "p1")).toEqual(["s"]);
    expect(active(own, "p1")).toBe(5);
  });
});

describe("PRB02-006 Roronoa Zoro", () => {
  const Z = "PRB02-006";
  const JINBE = "j:EB05-012"; // its effect rests a Character costing six or less
  const rest = (t: Table) => {
    const g = set({ turn: "p2", mine: [`n:${Z}`, "a:FIX-001", "b:FIX-002!"], foeHand: [JINBE], ...t });
    play(g, "j");
    choose(g, "n");
    return g;
  };
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [`n:${Z}`, "a:FIX-001"] }), "n")).toBe(true);
    const g = set({ turn: "p2", mine: [`n:${Z}`, "a:FIX-001"] });
    attack(g, FOE, ME);
    g.play({ type: "block", blockerInstanceId: "n" });
    expect([isTired(g, "n"), isTired(g, "a"), offers(g).length]).toEqual([true, false, 0]);
  });
  it("rests another active Character instead, when the effect of an opposing Character would rest it", () => {
    const g = rest({});
    expect(g.player).toBe("p1");
    save(g);
    expect(offers(g)).not.toContain("b");
    choose(g, "a");
    expect([isTired(g, "n"), isTired(g, "a")]).toEqual([false, true]);
  });
  it("may refuse", () => {
    const g = rest({});
    if (mayReplace(g)) refuseReplacement(g);
    else decline(g);
    expect([isTired(g, "n"), isTired(g, "a")]).toEqual([true, false]);
  });
  it("cannot without another active Character", () => {
    const g = rest({ mine: [`n:${Z}`, "b:FIX-002!"] });
    expect(offers(g)).toEqual([]);
    expect(isTired(g, "n")).toBe(true);
  });
  it("FAQ: cannot with one that cannot be rested", () => {
    const g = set({ turn: "p2", mine: [`n:${Z}`, "a:FIX-001"], foeHand: ["k:OP15-029", JINBE] });
    play(g, "k");
    choose(g, "a");
    finish(g);
    play(g, "j");
    choose(g, "n");
    expect(offers(g)).toEqual([]);
    expect([isTired(g, "n"), isTired(g, "a")]).toEqual([true, false]);
  });
  it("not against an Event, nor a Leader", () => {
    const h = rest({ foeHand: ["j:OP13-038"], mine: [`n:${Z}`, "a:FIX-001"] });
    expect([h.player, isTired(h, "n"), isTired(h, "a")]).toEqual(["p2", true, false]);
    const l = set({ turn: "p2", foe: "OP06-021", mine: [`n:${Z}`, "a:FIX-001"] });
    activate(l, FOE);
    if (!targets(l).includes("n")) take(l, offers(l)[0]!);
    take(l, "n");
    expect([l.player, isTired(l, "n"), isTired(l, "a")]).toEqual(["p2", true, false]);
  });
});
describe("ST29-013 Rob Lucci", () => {
  const L = "ST29-013";
  const foes = { mine: ["a:FIX-001"], theirs: ["four:ST22-014", "five:ST22-010", "x:FIX-001"] };
  const own = (n: number) => [`t:${L}`, ...same(n, "l")];
  /** Its life after the hit is n; the table fills short lists up to three. */
  const lucci = (n: number, foeLife: number, t: Table = {}) => {
    const b = bare("p2").withBoard("p1", chars(12, foes.mine)).withBoard("p2", chars(12, t.theirs ?? foes.theirs));
    const g = b.withLife("p1", cards(...own(n))).withLife("p2", lifeOf("p2", foeLife)).build();
    strike(g, FOE, ME);
    return g;
  };
  it("FAQ: [Trigger] counts both Lives without the card itself, and reaches exactly that cost", () => {
    expect(triggerTargets(lucci(2, 2))).toEqual(["four", "x"]);
    expect(triggerTargets(lucci(2, 3))).toEqual(["five", "four", "x"]);
    expect(triggerTargets(lucci(3, 0))).toEqual(["x"]);
    expect(triggerTargets(lucci(0, 4))).toEqual(["four", "x"]);
  });
  it("K.O.s it and goes to the trash", () => {
    const g = lucci(2, 2);
    if (triggerTargets(g).length > 0) triggerOn(g, "four");
    settle(g);
    expect(trash(g, "p2")).toEqual(["four"]);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("used, may K.O. nobody", () => {
    const g = lucci(2, 2);
    if (canTrigger(g)) trigger(g);
    decline(g);
    settle(g);
    expect(board(g, "p2")).toHaveLength(3);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
  it("unused, goes to the hand", () => {
    const g = lucci(2, 2);
    settle(g);
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing when played", () => {
    const g = set({ hand: [`n:${L}`], ...foes });
    play(g, "n");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("ST30-009 LittleOars Jr.", () => {
  const O = "ST30-009";
  const crew = { mine: [`n:${O}`, "s:ST22-010", "seven:ST22-013", "a:ST22-004"] };
  it.each([["K.O.", KO5], ["return to the hand", BOUNCE6], ["go under the deck", "ko:OP10-060"], ["trash", "ko:OP09-009"]])(
    "is trashed instead, and draws one, when an opposing effect would %s one with 6000",
    (_, how) => {
      const g = slain("s", { ...crew, foeHand: [how] });
      expect(g.player).toBe("p1");
      save(g);
      finish(g);
      expect(board(g, "p1")).toEqual(["s", "seven", "a"]);
      expect(trash(g, "p1")).toEqual(["n"]);
      expect(hand(g, "p1")).toEqual([top(1)]);
    },
  );
  it("FAQ: not for a base power of 5000 or 7000, nor for itself", () => {
    for (const id of ["seven", "a", "n"]) {
      const g = slain(id, crew);
      expect(trash(g, "p1")).toEqual([id]);
      expect(hand(g, "p1")).toEqual([]);
    }
  });
  it("looks at the base power, not at the power of the moment", () => {
    const low = slain("p", { mine: [`n:${O}`, "p:ST37-008"], don: { on: { p: 2 } } });
    expect(trash(low, "p1")).toEqual(["p"]);
    const g = set({ turn: "p2", mine: crew.mine, theirs: ["l:ST23-004"], foeHand: [KO5] });
    fire(g, "l");
    choose(g, "s");
    finish(g);
    expect(pw(g, "s")).toBe(5000);
    hitBy(g, "s");
    save(g);
    expect(board(g, "p1")).toContain("s");
    expect(trash(g, "p1")).toEqual(["n"]);
  });
  it("may refuse", () => {
    const g = slain("s", crew);
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect([board(g, "p1").includes("n"), hand(g, "p1").length]).toEqual([true, 0]);
  });
  it("not in a battle, nor for an effect of its own player", () => {
    const g = set({ turn: "p2", mine: [`n:${O}`, "s:ST22-010!"], theirs: ["b:P-041"] });
    strike(g, "b", "s");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["s"]);
    const own = set({ mine: [...crew.mine, "h:OP05-087"], don: { on: { h: 1 } } });
    attack(own, "h", FOE);
    accept(own);
    choose(own, "s");
    finish(own);
    expect(trash(own, "p1")).toEqual(["s"]);
  });
});

describe("ST38-009 Mr.1(Daz.Bonez)", () => {
  const D = "ST38-009";
  it("can attack in the turn it is played with ten cards in the trash, not with nine", () => {
    for (const [n, can] of [[10, true], [12, true], [9, false], [0, false]] as const) {
      const g = set({ hand: [`n:${D}`], trash: same(n) });
      play(g, "n");
      expect(canAttack(g, "n", FOE)).toBe(can);
    }
  });
  it("does not count the trash of the opponent", () => {
    expect(canAttack(set({ mine: [`n:${D}*`], trash: same(9), foeTrash: same(12, "w") }), "n")).toBe(false);
  });
  it("gives it to no other card, and attacks normally later", () => {
    expect(canAttack(set({ mine: [`n:${D}*`, "a:FIX-001*"], trash: same(10) }), "a")).toBe(false);
    expect(canAttack(set({ mine: [`n:${D}`] }), "n")).toBe(true);
  });
});

describe("EB02-008 The Peak", () => {
  const E = "EB02-008";
  const tops = ["t1:ST22-014", "t2:ST22-004", "t3:FIX-001", "t4:OP18-115", "t5:P-041"];
  it("takes a card of any kind costing four or more among four, and puts the rest under the deck", () => {
    const g = set({ hand: [`e:${E}`], top: tops });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["t1", "t4"]);
    pick(g, "t4");
    order(g, 2, 0, 1);
    expect(hand(g, "p1")).toEqual(["t4"]);
    expect(bottom(g, 3)).toEqual(["t3", "t1", "t2"]);
    expect(deck(g, "p1")[0]).toBe("t5");
    expect(active(g, "p1")).toBe(8);
  });
  it("may take none, and finds none below four", () => {
    const g = set({ hand: [`e:${E}`], top: tops });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 4))).toEqual(["t1", "t2", "t3", "t4"]);
    const no = set({ hand: [`e:${E}`], top: ["u1:FIX-001", "u2:ST22-004", "u3:FIX-002", "u4:FIX-001", "u5:P-041"] });
    play(no, "e");
    finishYes(no);
    expect(hand(no, "p1")).toEqual([]);
    expect(deck(no, "p1")[0]).toBe("u5");
  });
  it("[Trigger] does the same for free", () => {
    const g = hit(E, { top: tops });
    trigger(g);
    pick(g, "t1");
    finish(g);
    settle(g);
    expect(hand(g, "p1")).toEqual(["t1"]);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect([active(g, "p1"), deck(g, "p1")[0]]).toEqual([10, "t5"]);
  });
});

describe("EB03-036 Baby 5", () => {
  const B = "EB03-036";
  const foes = { theirs: ["x:FIX-001", "three:ST22-004", "big:OP18-086", "four:ST22-014"], mine: ["a:FIX-001"] };
  it("returns a DON!! to K.O. two with a base cost of three at most, whatever they cost now", () => {
    const g = set({ hand: [`n:${B}`], ...foes });
    play(g, "n");
    returnDon(g);
    expect(targets(g)).toEqual(["big", "three", "x"]);
    choose(g, "three", "x");
    finish(g);
    expect(sorted(trash(g, "p2"))).toEqual(["three", "x"]);
    expect(don(g)).toBe(9);
  });
  it("may K.O. one or none", () => {
    const g = set({ hand: [`n:${B}`], ...foes });
    play(g, "n");
    returnDon(g);
    take(g, "big");
    decline(g);
    expect(board(g, "p2")).toEqual(["x", "three", "four"]);
    const no = set({ hand: [`n:${B}`], ...foes });
    play(no, "n");
    returnDon(no);
    decline(no);
    expect(board(no, "p2")).toHaveLength(4);
  });
  it("does not reach a base cost of four lowered for the turn", () => {
    const g = set({ hand: ["l:ST06-008", `n:${B}`], theirs: ["four:ST22-014", "x:FIX-001"] });
    play(g, "l");
    choose(g, "four");
    finish(g);
    expect(cost(g.state, "p2", "four")).toBe(0);
    play(g, "n");
    returnDon(g);
    expect(targets(g)).toEqual(["x"]);
  });
  it("need not return the DON!!, and then K.O.s nobody", () => {
    const g = set({ hand: [`n:${B}`], ...foes });
    play(g, "n");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([don(g), board(g, "p2").length]).toEqual([10, 4]);
  });
});

describe("EB03-060 Will You Be My Servant?", () => {
  const E = "EB03-060";
  const NAMI = "OP11-041";
  const tops = ["t1:FIX-001", "t2:FIX-002", "t8:P-061", "t9:OP09-047", "t5:P-041"];
  it("under [Nami] takes a card costing two to eight among four, the rest under the deck", () => {
    const g = set({ lead: NAMI, hand: [`e:${E}`], top: tops });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["t2", "t8"]);
    pick(g, "t8");
    order(g, 1, 2, 0);
    expect(hand(g, "p1")).toEqual(["t8"]);
    expect(bottom(g, 3)).toEqual(["t2", "t9", "t1"]);
    expect(deck(g, "p1")[0]).toBe("t5");
  });
  it("may take none, but the four still go under the deck", () => {
    const g = set({ lead: NAMI, hand: [`e:${E}`], top: tops });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 4))).toEqual(["t1", "t2", "t8", "t9"]);
  });
  it("takes an Event too", () => {
    const g = set({ lead: NAMI, hand: [`e:${E}`], top: ["ev:OP18-115", ...tops] });
    play(g, "e");
    expect(cardsOffered(g)).toContain("ev");
  });
  it("under another Leader does not touch the deck, by [Trigger] either", () => {
    const g = set({ hand: [`e:${E}`], top: tops });
    if (canPlay(g, "e")) play(g, "e");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1").slice(0, 2)).toEqual(["t1", "t2"]);
    const h = hit(E, { top: tops });
    if (canTrigger(h)) trigger(h);
    finishYes(h);
    settle(h);
    expect(deck(h, "p1").slice(0, 2)).toEqual(["t1", "t2"]);
  });
  it("[Trigger] does the same under [Nami]", () => {
    const g = hit(E, { lead: NAMI, top: tops });
    trigger(g);
    pick(g, "t2");
    finish(g);
    settle(g);
    expect(hand(g, "p1")).toEqual(["t2"]);
    expect(deck(g, "p1")[0]).toBe("t5");
  });
});

describe("EB05-005 Belo Betty", () => {
  const B = "EB05-005";
  const army = ["r:EB05-051", "s:OP09-112", "q:OP05-016", "k:OP05-011", "plain:OP05-012", "x:OP17-107"];
  it("played, gives 2000 for the turn to three Revolutionary Army Characters that have a [Trigger]", () => {
    const g = set({ hand: [`n:${B}`], mine: army.filter((c) => !c.startsWith("x")).slice(0, 4), theirs: ["y:EB05-051"] });
    play(g, "n");
    expect(targets(g)).toEqual(["k", "q", "r", "s"]);
    choose(g, "k", "q", "r");
    expect(offers(g)).toEqual([]);
    expect(["k", "q", "r", "s"].map((id) => pw(g, id))).toEqual([4000, 7000, 6000, 4000]);
    untilTurn(g, 12);
    expect(["k", "q", "r", "s"].map((id) => pw(g, id))).toEqual([2000, 5000, 4000, 4000]);
  });
  it("not to one without a [Trigger], to another type, or to itself", () => {
    const g = set({ hand: [`n:${B}`], mine: ["plain:OP05-012", "x:OP17-107", "r:EB05-051", "s:OP09-112"] });
    play(g, "n");
    expect(targets(g)).toEqual(["r", "s"]);
    take(g, "r");
    decline(g);
    expect(["plain", "x", "r", "s", "n"].map((id) => pw(g, id))).toEqual([5000, 4000, 6000, 4000, 3000]);
  });
  it("may strengthen nobody", () => {
    const g = set({ hand: [`n:${B}`], mine: ["r:EB05-051", "s:OP09-112"] });
    play(g, "n");
    decline(g);
    expect([pw(g, "r"), pw(g, "s")]).toEqual([4000, 4000]);
  });
  it("trashes itself to take 2000 from an opposing Character for the turn", () => {
    const g = fire(set({ mine: [`n:${B}*`, "a:FIX-001"], theirs: ["x:ST22-004", "y:FIX-001"] }));
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([3000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(5000);
    const no = fire(set({ mine: [`n:${B}!`], theirs: ["x:ST22-004"] }));
    decline(no);
    expect(pw(no, "x", "p2")).toBe(5000);
  });
});

describe("EB05-007 Monet", () => {
  const M = "EB05-007";
  const seen = (...held: string[]) => {
    const g = set({ hand: [`n:${M}`, ...held] });
    play(g, "n");
    return g;
  };
  /** Shows cards until nothing is asked, never saying no. */
  const show = (g: Game) => {
    accept(g);
    finishYes(g);
  };
  it("shows three Events or Punk Hazard cards in any mix to draw one, and keeps them", () => {
    for (const held of [
      ["a:OP11-015", "b:OP18-115", `c:${M}`],
      ["a:OP18-115", "b:OP18-115", "c:EB02-008"],
      ["a:OP11-015", "b:OP12-064", "c:OP10-021"],
    ]) {
      const g = seen(...held, "d:FIX-001");
      show(g);
      expect(sorted(hand(g, "p1"))).toEqual(sorted(["a", "b", "c", "d", top(1)]));
      expect(trash(g, "p1")).toEqual([]);
    }
  });
  it("cannot with two, whatever else is in the hand, and need not", () => {
    const g = seen("a:OP11-015", "b:OP18-115", "d:FIX-001", "e:FIX-002");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(4);
    const no = seen("a:OP11-015", "b:OP18-115", `c:${M}`);
    decline(no);
    expect(hand(no, "p1")).toEqual(["a", "b", "c"]);
  });
  it("has 5000 more from the end of its turn to the end of the opponent's", () => {
    const g = set({ mine: [`n:${M}`, "a:FIX-001"] });
    expect(pw(g, "n")).toBe(1000);
    untilTurn(g, 12);
    expect([pw(g, "n"), pw(g, "a")]).toEqual([6000, 2000]);
    untilTurn(g, 13);
    expect(pw(g, "n")).toBe(1000);
    untilTurn(g, 14);
    expect(pw(g, "n")).toBe(6000);
  });
  it("does not get it at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`n:${M}`] });
    expect(pw(g, "n")).toBe(1000);
    untilTurn(g, 13);
    expect(pw(g, "n")).toBe(1000);
  });
  it("resists with it in the opponent's turn", () => {
    const g = set({ mine: [`n:${M}!`] });
    untilTurn(g, 12);
    strike(g, FOE, "n");
    settle(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
});
