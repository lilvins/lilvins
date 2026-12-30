// Referee tests, group G13: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
/** Passes until the battle asks something or ends. */
const settleTo = (g: Game) => {
  for (let i = 0; i < 6 && g.state.phase !== "main" && offers(g).length === 0; i += 1) g.pass();
};
const attackOn = (g: Game, target = ME) => {
  attack(g, FOE, target);
  toCounter(g);
};

const TOP5 = ["a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001", "e:FIX-001"];
/** The first cards of the deck of p1, some replaced: "position:NUMBER" counted from 0. */
const top5 = (...named: string[]) =>
  TOP5.map((x, i) => {
    const found = named.find((n) => n.startsWith(`${i}:`));
    return found ? `${x[0]}:${found.slice(2)}` : x;
  });
/** The last cards of the deck of p1. */
const bottom = (g: Game, n: number, p: PlayerId = "p1") => deck(g, p).slice(-n);
/** Names in the hand of p1 that are not filler. */
const inHand = (g: Game, id: string) => hand(g, "p1").includes(id);

describe("EB04-024 Terracotta", () => {
  const N = "EB04-024";
  const W = "ST29-011"; // Blocker
  const start = (more: Table = {}) =>
    set({ mine: [`t:${N}*`, "a:OP18-003", "b:FIX-001"], theirs: [`w:${W}`], hand: ["h:FIX-001"], ...more });
  it("rested with a card trashed, makes one Alabasta Character impossible to block", () => {
    const g = start();
    activate(g, "t");
    yes(g, "h");
    expect(tails(g).filter((o) => o !== "done" && o !== "skip")).toEqual(["a", "t"]);
    pick(g, "a");
    expect([isRested(g, "p1", "t"), trash(g, "p1")]).toEqual([true, ["h"]]);
    attack(g, "a", FOE);
    expect(canBlock(g, "w")).toBe(false);
  });
  it("other cards can still be blocked", () => {
    const g = start();
    activate(g, "t");
    yes(g, "h", "a");
    attack(g, "b", FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("the Leader is not a possible choice, even of the right type", () => {
    const g = start({ lead: "EB03-001" });
    activate(g, "t");
    yes(g, "h");
    expect(tails(g)).not.toContain(ME);
  });
  it("cannot be used without a card in hand or when rested", () => {
    expect(canActivate(start({ hand: [] }), "t")).toBe(false);
    expect(canActivate(start({ mine: [`t:${N}!`, "a:OP18-003"] }), "t")).toBe(false);
  });
  it("may choose nobody, and the gain ends with the turn", () => {
    const no = start();
    activate(no, "t");
    yes(no, "h");
    decline(no);
    attack(no, "a", FOE);
    expect(canBlock(no, "w")).toBe(true);
    const g = start();
    activate(g, "t");
    yes(g, "h", "a");
    untilTurn(g, 13);
    attack(g, "a", FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
});

describe("EB04-028 Ice Time", () => {
  const N = "EB04-028";
  const start = (more: Table = {}) =>
    set({
      lead: "OP16-060",
      hand: [`e:${N}`, "h:FIX-001"],
      theirs: ["a:FIX-001", "b:OP05-044", "c:P-041", "d:FIX-001!"],
      mine: ["m:FIX-001"],
      ...more,
    });
  it("chooses up to two opposing Characters of 10000 or less, not 12000", () => {
    const g = start();
    play(g, "e");
    yes(g, "h");
    expect(tails(g).filter((o) => o !== "done" && o !== "skip")).toEqual(["a", "b", "d"]);
    pick(g, "a");
    pick(g, "b");
    expect(offers(g)).toEqual([]);
    expect(sorted(trash(g, "p1"))).toEqual(["e", "h"]);
    untilTurn(g, 12);
    expect(["a", "b", "c", "d"].map((x) => canAttack(g, x))).toEqual([false, false, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("may choose only one", () => {
    const g = start();
    play(g, "e");
    yes(g, "h", "a");
    decline(g);
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b")]).toEqual([false, true]);
  });
  it("does nothing when the card is not trashed", () => {
    const g = start();
    play(g, "e");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["e"], ["h"]]);
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("does nothing under a Leader of another type", () => {
    const g = start({ lead: undefined });
    play(g, "e");
    finishYes(g);
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b")]).toEqual([true, true]);
  });
  it("[Trigger] returns any Character of cost 5 or less, of either player", () => {
    const g = hit(N, { mine: ["m:FIX-001"], theirs: ["a:OP06-049", "b:OP12-045"] });
    expect(triggerTargets(g)).toEqual(["a", "m"]);
    triggerOn(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), trash(g, "p1")]).toEqual([["a"], ["b"], ["t"]]);
  });
  it("[Trigger] only from the Life cards, and may return nobody", () => {
    const g = hit(N, { mine: ["m:FIX-001"] });
    if (triggerTargets(g).length > 0 && offers(g).length > 0) decline(g);
    else g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(board(g, "p1")).toEqual(["m"]);
    const no = hit("FIX-001");
    expect(canTrigger(no)).toBe(false);
  });
});

describe("OP07-051 Boa Hancock", () => {
  const N = "OP07-051";
  const start = (more: Table = {}) =>
    set({
      hand: [`k:${N}`],
      theirs: ["a:P-041", "b:OP05-044", "l:P-022", "s:FIX-001", "t:FIX-002"],
      mine: ["m:FIX-001"],
      ...more,
    });
  it("stops an opposing Character that is not Luffy for the opponent's next turn only", () => {
    const g = start();
    play(g, "k");
    expect(targets(g)).toEqual(["b", "s", "t"]);
    take(g, "b");
    finish(g);
    untilTurn(g, 12);
    expect([canAttack(g, "b"), canAttack(g, "s")]).toEqual([false, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "b")).toBe(true);
  });
  it("then puts a Character of cost 1, not 2, of either player under its owner's deck", () => {
    const g = start();
    play(g, "k");
    take(g, "b");
    expect(targets(g)).toEqual(["m", "s"]);
    take(g, "s");
    expect(bottom(g, 1, "p2")).toEqual(["s"]);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it("the second part works without the first, and both may be declined", () => {
    const g = start();
    play(g, "k");
    decline(g);
    take(g, "m");
    expect(bottom(g, 1)).toEqual(["m"]);
    const no = start();
    play(no, "k");
    decline(no);
    decline(no);
    expect([board(no, "p1").length, board(no, "p2").length]).toEqual([2, 5]);
  });
  it("works when the opponent has only Luffy", () => {
    const g = start({ theirs: ["l:P-022"] });
    play(g, "k");
    expect(targets(g)).toEqual(["m"]);
    finish(g);
    untilTurn(g, 12);
    expect(canAttack(g, "l")).toBe(true);
  });
});

describe("OP07-100 Edison", () => {
  const N = "OP07-100";
  it("with two Life cards draws two and trashes two", () => {
    const g = set({ hand: [`k:${N}`, "h:FIX-001"], life: 2 });
    play(g, "k");
    expect(tails(g)).toEqual(sorted(["h", top(1), top(2)]));
    pick(g, "h");
    pick(g, top(2));
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[top(1)], ["h", top(2)].sort()]);
  });
  it("with three Life cards does nothing", () => {
    const g = set({ hand: [`k:${N}`, "h:FIX-001"], life: 3 });
    play(g, "k");
    expect([offers(g), hand(g, "p1"), trash(g, "p1")]).toEqual([[], ["h"], []]);
  });
  it("[Trigger] plays it under Vegapunk, and its effect counts the Life cards left", () => {
    const g = hit(N, { lead: "OP07-097", life: [`t:${N}`] });
    trigger(g);
    finishYes(g);
    expect(cardsOnField(g)).toEqual([N]);
    expect([life(g, "p1").length, hand(g, "p1").length, trash(g, "p1").length]).toEqual([2, 0, 2]);
  });
  it("[Trigger] under another Leader does not play it", () => {
    const g = hit(N);
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP11-012 Franky", () => {
  const N = "OP11-012";
  const C = "OP12-098"; // [Counter] Event, cost 1
  const start = (more: Table = {}) =>
    set({ mine: [`f:${N}`, "m:FIX-001"], theirs: ["x:FIX-001"], foeHand: [`c:${C}`, `d:${C}`], ...more });
  const answer = (g: Game, ev: string) => {
    toCounter(g);
    counterEvent(g, ev);
    finishYes(g);
  };
  it("an Event of the opponent in the own turn strengthens every own Character until the turn ends", () => {
    const g = start();
    attack(g, ME, FOE);
    answer(g, "c");
    expect([pw(g, "f"), pw(g, "m"), pw(g, ME), pw(g, "x", "p2")]).toEqual([6000, 4000, 5000, 2000]);
    settle(g);
    expect(pw(g, "m")).toBe(4000);
    untilTurn(g, 12);
    expect([pw(g, "f"), pw(g, "m")]).toEqual([4000, 2000]);
  });
  it("works only once in a turn", () => {
    const g = start();
    attack(g, ME, FOE);
    answer(g, "c");
    answer(g, "d");
    expect(pw(g, "m")).toBe(4000);
  });
  it("not for an own Event, nor in the opponent's turn", () => {
    const g = start({ hand: ["e:OP15-021"] });
    play(g, "e");
    finishYes(g);
    expect(pw(g, "m")).toBe(2000);
    const t = start({ turn: "p2", foeHand: ["e:OP15-021"] });
    play(t, "e");
    pick(t, "m");
    expect([pw(t, "f"), pw(t, "m")]).toEqual([4000, -1000]);
  });
  it("FAQ: not for a [Trigger] of an Event", () => {
    const s = start({ foeLife: ["t:OP07-037"] });
    strike(s, ME, FOE);
    trigger(s);
    expect([hand(s, "p2").length, pw(s, "m")]).toEqual([3, 2000]);
  });
  it("FAQ: the Event resolves first and can K.O. it, and then nothing is gained", () => {
    const g = start({ foeHand: ["c:EB01-010"] });
    attack(g, ME, FOE);
    toCounter(g);
    counterEvent(g, "c");
    pick(g, "f");
    finish(g);
    expect([trash(g, "p1"), pw(g, "m")]).toEqual([["f"], 2000]);
  });
});

describe("OP11-031 Jinbe", () => {
  const N = "OP11-031";
  const theirs = ["a:OP06-049", "b:OP12-045", "r:FIX-001!"];
  it("rests an opposing Character of cost 5, not 6, under a Fish-Man or Merfolk Leader", () => {
    for (const lead of ["OP11-021", "OP11-022"]) {
      const g = set({ lead, hand: [`j:${N}`], theirs, mine: ["m:FIX-001"] });
      play(g, "j");
      expect(targets(g)).toContain("a");
      expect(targets(g)).not.toContain("b");
      expect(targets(g)).not.toContain("m");
      take(g, "a");
      expect(isRested(g, "p2", "a")).toBe(true);
    }
  });
  it("not under another Leader; may rest nobody", () => {
    const g = set({ hand: [`j:${N}`], theirs });
    play(g, "j");
    expect(offers(g)).toEqual([]);
    const no = set({ lead: "OP11-021", hand: [`j:${N}`], theirs });
    play(no, "j");
    decline(no);
    expect(isRested(no, "p2", "a")).toBe(false);
  });
  it("lets a Character just played attack Characters but not the Leader", () => {
    const g = set({ mine: [`j:${N}`, "f:OP07-027*", "m:OP11-111*", "x:FIX-001*", "s:OP11-032*"], theirs: ["r:FIX-001!", "a:FIX-001"] });
    expect(canAttack(g, "f")).toBe(false);
    activate(g, "j");
    expect(targets(g)).toEqual(expect.arrayContaining(["f", "m"]));
    expect(targets(g)).not.toContain("x");
    expect(targets(g)).not.toContain("s");
    take(g, "f");
    expect([canAttack(g, "f", "r"), canAttack(g, "f", "a"), canAttack(g, "f", FOE), canAttack(g, "m")]).toEqual([true, false, false, false]);
  });
  it("can choose itself on the turn it is played, whatever the Leader", () => {
    const g = set({ hand: [`j:${N}`], theirs: ["r:FIX-001!"] });
    play(g, "j");
    activate(g, "j");
    choose(g, "j");
    expect([canAttack(g, "j", "r"), canAttack(g, "j", FOE)]).toEqual([true, false]);
  });
  it("works once per turn", () => {
    const g = set({ mine: [`j:${N}`, "f:OP07-027*", "m:OP11-111*"] });
    activate(g, "j");
    choose(g, "f");
    expect(canActivate(g, "j")).toBe(false);
  });
});

describe("OP13-067 Scopper Gaban", () => {
  const N = "OP13-067";
  const start = (lead: string | undefined, active = 6) =>
    set({ lead, hand: [`k:${N}`, "h:FIX-001"], don: { active } });
  it("under Roger, or a former member, draws two, trashes one and adds a rested DON!!", () => {
    for (const lead of ["OP13-003", "OP12-001"]) {
      const g = start(lead);
      play(g, "k");
      pick(g, "h");
      mostDon(g);
      finishYes(g);
      expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top(1), top(2)], ["h"]]);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 7]);
    }
  });
  it("lets the player add no DON!!", () => {
    const g = start("OP13-003");
    play(g, "k");
    pick(g, "h");
    expect(offers(g)).not.toEqual([]);
    take(g, offers(g).find((o) => ["done", "skip", "don-0"].includes(o))!);
    expect(don(g)).toBe(6);
  });
  it("with an empty DON!! deck only draws and trashes", () => {
    const g = start("OP13-003", 10);
    play(g, "k");
    pick(g, "h");
    finishYes(g);
    expect([don(g), hand(g, "p1").length]).toEqual([10, 2]);
  });
  it("under another Leader does nothing at all", () => {
    const g = start(undefined);
    play(g, "k");
    finishYes(g);
    expect([hand(g, "p1"), don(g)]).toEqual([["h"], 6]);
  });
});

describe("PRB02-016 Otama", () => {
  const N = "PRB02-016";
  const start = (more: Table = {}) =>
    set({ mine: [`o:${N}*`, "m:FIX-001"], theirs: ["x:FIX-001"], life: ["t:FIX-001", "u:FIX-001", "v:FIX-001"], ...more });
  it("rested with the top Life card taken, gives 3000 to one own card for the turn", () => {
    const g = start();
    activate(g, "o");
    accept(g);
    take(g, "t");
    expect([hand(g, "p1"), life(g, "p1"), isRested(g, "p1", "o")]).toEqual([["t"], ["u", "v"], true]);
    expect(targets(g)).toEqual(sorted(["m", "o", ME]));
    take(g, ME);
    expect([pw(g, ME), pw(g, "m")]).toEqual([8000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("can take the bottom one, and give the power to nobody", () => {
    const g = start();
    activate(g, "o");
    accept(g);
    take(g, "v");
    decline(g);
    expect([hand(g, "p1"), life(g, "p1"), pw(g, ME)]).toEqual([["v"], ["t", "u"], 5000]);
  });
  it("cannot be used without Life cards or when rested", () => {
    expect(canActivate(start({ life: 0 }), "o")).toBe(false);
    expect(canActivate(start({ mine: [`o:${N}!`] }), "o")).toBe(false);
  });
  it("[Trigger] rests an opposing Character of cost 4, not 5", () => {
    const g = hit(N, { mine: ["m:FIX-001"], theirs: ["a:OP07-027", "b:OP06-049"] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("ST28-005 Yamato", () => {
  const N = "ST28-005";
  it("has 3000 more with two DON!!, not one, in the own turn", () => {
    expect(pw(set({ mine: [`y:${N}`], don: { on: { y: 2 } } }), "y")).toBe(5000);
    expect(pw(set({ mine: [`y:${N}`], don: { on: { y: 1 } } }), "y")).toBe(1000);
    expect(pw(set({ turn: "p2", mine: [`y:${N}`], don: { on: { y: 2 } } }), "y")).toBe(0);
  });
  it("finds a Land of Wano card of cost 2 or more among five, any kind", () => {
    const g = set({ hand: [`y:${N}`], top: [...top5("0:PRB02-016", "1:ST28-005", "2:OP16-101", "4:OP12-025"), "z:OP12-025"] });
    play(g, "y");
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["a", "c", "e"]);
    pick(g, "c");
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), bottom(g, 4), deck(g, "p1")[0]]).toEqual([["c"], ["e", "d", "b", "a"], "z"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`y:${N}`], top: top5("0:PRB02-016") });
    play(g, "y");
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 5))]).toEqual([[], ["a", "b", "c", "d", "e"]]);
  });
});

describe("EB05-012 Camie", () => {
  const N = "EB05-012";
  const start = () => set({ hand: [`k:${N}`], mine: ["m:FIX-001"], theirs: ["a:OP12-045", "b:EB02-043"] });
  it("rests an opposing Character of cost 6, not 7, under any Leader", () => {
    const g = start();
    play(g, "k");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), isRested(g, "p1", "m")]).toEqual([true, false, false]);
  });
  it("may rest nobody", () => {
    const g = start();
    play(g, "k");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
});

describe("OP05-015 Belo Betty", () => {
  const N = "OP05-015";
  it("finds a Revolutionary Army card of any kind among five, not another copy", () => {
    const g = set({ hand: [`k:${N}`], top: [...top5("0:OP05-012", `1:${N}`, "3:OP12-098"), "z:OP05-012"] });
    play(g, "k");
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["a", "d"]);
    pick(g, "d");
    order(g, 1, 0, 3, 2);
    expect([hand(g, "p1"), bottom(g, 4), deck(g, "p1")[0]]).toEqual([["d"], ["b", "a", "e", "c"], "z"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`k:${N}`], top: top5("0:OP05-012") });
    play(g, "k");
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 5))]).toEqual([[], ["a", "b", "c", "d", "e"]]);
  });
  it("finds nothing when nothing fits", () => {
    const g = set({ hand: [`k:${N}`], top: top5(`1:${N}`) });
    play(g, "k");
    finishYes(g);
    expect([hand(g, "p1"), sorted(bottom(g, 5))]).toEqual([[], ["a", "b", "c", "d", "e"]]);
  });
});

describe("OP06-025 Camie", () => {
  const N = "OP06-025";
  it("finds a Fish-Man or Merfolk card among four, not a Camie nor one only of the island", () => {
    const g = set({
      hand: [`k:${N}`],
      top: ["a:OP11-111", "b:EB05-012", "c:OP11-039", "d:OP11-032", "z:OP07-027"],
    });
    play(g, "k");
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["a", "c"]);
    pick(g, "a");
    order(g, 2, 1, 0);
    expect([hand(g, "p1"), bottom(g, 3), deck(g, "p1")[0]]).toEqual([["a"], ["d", "c", "b"], "z"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`k:${N}`], top: ["a:OP11-111", "b:FIX-001", "c:FIX-001", "d:FIX-001"] });
    play(g, "k");
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 4))]).toEqual([[], ["a", "b", "c", "d"]]);
  });
});

describe("OP07-115 I Re-Quasar Helllp!!", () => {
  const N = "OP07-115";
  it("with two Life cards gives 3000 for the battle to the chosen card", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["m:FIX-001"], life: 2 });
    attackOn(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 2]);
  });
  it("may choose nobody", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["m:FIX-001"], life: 2 });
    attackOn(g);
    counterEvent(g, "e");
    decline(g);
    expect(defense(g)).toBe(5000);
  });
  it("with three Life cards gives nothing", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], life: 3 });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger] plays an active Egghead Character of cost 5, not 6, from the trash", () => {
    const g = hit(N, { trash: ["a:ST29-010", "b:ST29-006", "c:ST29-016", "d:FIX-001", "e:OP07-108"] });
    expect(triggerTargets(g)).toEqual(["a", "e"]);
    triggerOn(g, "a");
    expect(cardsOnField(g)).toEqual(["ST29-010"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(false);
    expect(trash(g, "p1")).toContain("t");
  });
});

describe("OP09-015 Lucky.Roux", () => {
  const N = "OP09-015";
  const RED = "OP17-020";
  const start = (more: Table = {}) =>
    set({ turn: "p2", lead: RED, mine: [`l:${N}!`, "m:FIX-001"], theirs: ["a:OP07-027", "b:OP06-049"], ...more });
  it("K.O.'d in battle takes with it a Character of base power 6000, not 7000", () => {
    const g = start({ foeDon: { on: { a: 2 } } });
    expect(pw(g, "a", "p2")).toBe(8000);
    strike(g, FOE, "l");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([trash(g, "p1"), trash(g, "p2")]).toEqual([["l"], ["a"]]);
  });
  it("works when an effect K.O.s it too, and may choose nobody", () => {
    const g = start({ foeHand: [KO5] });
    hitBy(g, "l");
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("a reduced power does not count: the base one does", () => {
    const g = start({ hand: ["e:OP15-021"] });
    attackOn(g, "l");
    counterEvent(g, "e");
    pick(g, "b");
    expect(pw(g, "b", "p2")).toBe(4000);
    settleTo(g);
    expect(targets(g)).toEqual(["a"]);
  });
  it("not under another Leader, nor when it leaves the field otherwise", () => {
    const g = start({ lead: undefined });
    strike(g, FOE, "l");
    expect([trash(g, "p1"), offers(g)]).toEqual([["l"], []]);
    const b = start({ foeHand: [BOUNCE6] });
    hitBy(b, "l");
    expect([hand(b, "p1"), offers(b)]).toEqual([["l"], []]);
  });
  it("blocks", () => {
    const g = start({ mine: [`l:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "l")).toBe(true);
  });
});

describe("OP12-098 Hair Removal Fist", () => {
  const N = "OP12-098";
  const start = (mine: string[]) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["m:FIX-001", ...mine] });
    attackOn(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 2000, and 2000 more with a Revolutionary Army Character of cost 8", () => {
    const g = start(["r:OP12-094"]);
    choose(g, ME);
    finishYes(g);
    expect([defense(g), pw(g, "r")]).toEqual([9000, 8000]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("only 2000 with one of cost 7, or with a cost 8 of another type", () => {
    for (const other of ["r:OP09-104", "r:OP05-044"]) {
      const g = start([other]);
      choose(g, ME);
      finishYes(g);
      expect(defense(g)).toBe(7000);
    }
  });
  it("lets the player strengthen another card, or nobody", () => {
    const g = start(["r:OP12-094"]);
    expect(targets(g)).toEqual(["m", ME, "r"]);
    take(g, "m");
    finishYes(g);
    expect([pw(g, "m"), defense(g), pw(g, "r")]).toEqual([6000, 5000, 8000]);
    const no = start(["r:OP12-094"]);
    decline(no);
    finishYes(no);
    expect([pw(no, "m"), defense(no), pw(no, "r")]).toEqual([2000, 5000, 8000]);
  });
  it("[Trigger] draws one and trashes the top card of the deck", () => {
    const g = hit(N);
    trigger(g);
    expect([hand(g, "p1"), sorted(trash(g, "p1")), deck(g, "p1").length]).toEqual([[top(1)], [top(2), "t"], 18]);
  });
});

describe("OP13-118 Monkey.D.Luffy", () => {
  const N = "OP13-118";
  const MULTI = "OP13-001";
  const start = (more: Table = {}) => set({ lead: MULTI, hand: [`k:${N}`], ...more });
  const enter = (g: Game) => {
    play(g, "k");
    mostDon(g);
    finishYes(g);
  };
  it("under a multicolored Leader sets four DON!! as active", () => {
    const g = start();
    enter(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([8, 2]);
  });
  it("lets the player choose fewer, or none, and the ban stays", () => {
    for (const n of [0, 1, 3]) {
      const g = start({ hand: [`k:${N}`, "a:OP06-049"] });
      play(g, "k");
      const o = offers(g);
      take(g, n === 0 ? o.find((x) => ["done", "skip", "don-0"].includes(x))! : `don-${n}`);
      expect(active(g, "p1")).toBe(4 + n);
      expect(canPlay(g, "a")).toBe(false);
    }
  });
  it("then no Character of base cost 5 can be played in that turn; other cards can", () => {
    const g = start({ hand: [`k:${N}`, "a:OP06-049", "b:OP07-027", "c:EB04-028", "h:FIX-001"] });
    enter(g);
    expect([canPlay(g, "a"), canPlay(g, "b"), canPlay(g, "c")]).toEqual([false, true, true]);
    untilTurn(g, 13);
    expect(canPlay(g, "a")).toBe(true);
  });
  it("a reduced cost does not help: the base one counts", () => {
    const cards2 = { theirs: ["x:OP05-044"], trash: Array.from({ length: 15 }, (_, i) => `x${i}:FIX-001`) };
    const g = start({ hand: [`k:${N}`, "s:PRB02-014"], ...cards2 });
    enter(g);
    expect(canPlay(g, "s")).toBe(false);
    expect(canPlay(start({ hand: ["s:PRB02-014"], ...cards2 }), "s")).toBe(true);
  });
  it("an effect cannot play such a Character either", () => {
    const free = start({ hand: ["e:OP16-116", "t:OP16-119"] });
    play(free, "e");
    finishYes(free);
    expect(board(free, "p1")).toEqual(["t"]);
    const g = start({ hand: [`k:${N}`, "e:OP16-116", "t:OP16-119"] });
    enter(g);
    play(g, "e");
    finishYes(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("FAQ: under a Leader of one color neither part happens", () => {
    const g = start({ lead: undefined });
    enter(g);
    expect(active(g, "p1")).toBe(4);
    const free = start({ lead: "OP06-020", hand: [`k:${N}`, "b:PRB02-014"], trash: Array.from({ length: 15 }, (_, i) => `x${i}:FIX-001`) });
    enter(free);
    expect(canPlay(free, "b")).toBe(true);
  });
  it("deals two damage to the Leader", () => {
    const g = set({ mine: [`k:${N}`] });
    strike(g, "k", FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
  });
});

describe("OP17-096 I'm Luffy!! The Man Who Will Be King of the Pirates!!", () => {
  const N = "OP17-096";
  /** p2 raises the cost of its Character by 3, then attacks. */
  const start = (big: string, more: Table = {}) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: [`x:${big}`], foeHand: ["u:ST14-016"], ...more });
    play(g, "u");
    pick(g, "x");
    attackOn(g);
    return g;
  };
  it("gives 4000 for the battle when an opposing Character costs 12", () => {
    const g = start("ST23-002");
    expect(cost(g.state, "p2", "x")).toBe(12);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("gives nothing when the highest cost is 11", () => {
    const g = start("P-061");
    expect(cost(g.state, "p2", "x")).toBe(11);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
  it("counts an own Character too, and may choose nobody", () => {
    const pile = Array.from({ length: 10 }, (_, i) => `x${i}:FIX-001`);
    const g = start("FIX-001", { mine: ["l:OP15-092"], trash: pile });
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["l", ME]);
    decline(g);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger] takes an Elbaph card of any kind back from the trash, not itself", () => {
    const g = hit(N, { trash: ["a:OP17-088", "b:OP17-097", "c:ST29-016"] });
    expect(triggerTargets(g)).toEqual(["a", "b"]);
    triggerOn(g, "b");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["b"], ["a", "c", "t"]]);
  });
});

describe("ST23-002 Shanks", () => {
  const N = "ST23-002";
  const can = (active: number, theirs: string[], more: Table = {}) =>
    canPlay(set({ hand: [`s:${N}`], theirs, don: { active }, ...more }), "s");
  it("costs 6 with an opposing Character of base power 8000, 9 with 7000 or an own one", () => {
    expect([can(6, ["a:OP12-045"]), can(5, ["a:OP12-045"])]).toEqual([true, false]);
    expect([can(8, ["a:OP06-049"]), can(9, ["a:OP06-049"])]).toEqual([false, true]);
    expect(can(8, [], { mine: ["a:OP05-044"] })).toBe(false);
  });
  it("counts a base power raised by an effect", () => {
    const pile = (n: number) => Array.from({ length: n }, (_, i) => `x${i}:FIX-001`);
    expect(can(6, ["a:OP15-092"], { foeTrash: pile(10) })).toBe(true);
    expect(can(6, ["a:OP15-092"], { foeTrash: pile(9) })).toBe(false);
  });
  it("rests six DON!! and costs 9 on the field", () => {
    const g = set({ hand: [`s:${N}`], theirs: ["a:OP12-045"] });
    play(g, "s");
    expect([rested(g, "p1"), cost(g.state, "p1", "s")]).toEqual([6, 9]);
  });
  it("gives a Red-Haired Pirates or Uta Leader 2000 until the end of the opponent's turn", () => {
    for (const lead of ["OP17-020", "OP06-001", "ST11-001"]) {
      const g = set({ lead, hand: [`s:${N}`] });
      play(g, "s");
      expect([pw(g, ME), pw(g, "s")]).toEqual([7000, 10000]);
      untilTurn(g, 12);
      expect(pw(g, ME)).toBe(7000);
      untilTurn(g, 13);
      expect(pw(g, ME)).toBe(5000);
    }
  });
  it("gives nothing to another Leader", () => {
    const g = set({ hand: [`s:${N}`] });
    play(g, "s");
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("ST29-016 Kizaru!! Compared to Two Years Ago We're a Hundred Times Stronger Now!!", () => {
  const N = "ST29-016";
  const start = (more: Table = {}) =>
    set({ lead: "ST29-001", hand: [`e:${N}`], mine: ["l:P-022"], theirs: ["w:ST29-011"], ...more });
  it("makes a Luffy Leader impossible to block for the turn, not a Luffy Character", () => {
    const g = start();
    play(g, "e");
    attack(g, ME, FOE);
    expect(canBlock(g, "w")).toBe(false);
    settle(g);
    attack(g, "l", FOE);
    expect(canBlock(g, "w")).toBe(true);
    const next = start();
    play(next, "e");
    untilTurn(next, 13);
    attack(next, ME, FOE);
    expect(canBlock(next, "w")).toBe(true);
  });
  it("does nothing for a Leader with another name", () => {
    const g = start({ lead: undefined });
    if (canPlay(g, "e")) play(g, "e");
    attack(g, ME, FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("[Counter] gives 3000 to any own Leader for the battle", () => {
    const g = start({ turn: "p2", lead: undefined });
    attackOn(g);
    counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter] does not help an attacked Character", () => {
    const g = start({ turn: "p2", mine: ["l:P-022!"] });
    attackOn(g, "l");
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(6000);
  });
});

describe("OP07-105 Pythagoras", () => {
  const N = "OP07-105";
  const pile = ["a:OP07-108", "b:ST29-010", "c:ST29-016", "d:FIX-001", "e:ST21-013"];
  const start = (more: Table = {}) =>
    set({ turn: "p2", mine: [`p:${N}!`], theirs: ["x:OP12-045"], life: 2, trash: pile, ...more });
  it("K.O.'d with two Life cards plays a rested Egghead Character of cost 4, not 5, from the trash", () => {
    const g = start();
    strike(g, "x", "p");
    expect(targets(g)).toEqual(["a", "e"]);
    take(g, "a");
    expect(cardsOnField(g)).toEqual(["OP07-108"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(true);
  });
  it("works when an effect K.O.s it, and may play nobody", () => {
    const g = start({ foeHand: [KO5] });
    hitBy(g, "p");
    expect(targets(g)).toEqual(["a", "e"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("with three Life cards plays nobody", () => {
    const g = start({ life: 3 });
    strike(g, "x", "p");
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("[Trigger] plays it under Vegapunk only", () => {
    const g = hit(N, { lead: "OP07-097" });
    trigger(g);
    expect(cardsOnField(g)).toEqual([N]);
    expect(g.state.players.p1.board[0]!.rested).toBe(false);
    const no = hit(N);
    if (canTrigger(no)) trigger(no);
    expect(board(no, "p1")).toEqual([]);
  });
});

describe("OP10-111 Monkey.D.Luffy", () => {
  const N = "OP10-111";
  it("finds a Supernovas card of any kind among five, not a Luffy", () => {
    const g = set({ hand: [`k:${N}`], top: [...top5("0:OP14-008", "1:P-022", "2:OP07-036", `4:${N}`), "z:OP14-008"] });
    play(g, "k");
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["a", "c"]);
    pick(g, "a");
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 4)), deck(g, "p1")[0]]).toEqual([["a"], ["b", "c", "d", "e"], "z"]);
  });
  it("lets the player order the cards that go to the bottom", () => {
    // Four different cards: the engine asks no order for identical ones.
    const g = set({ hand: [`k:${N}`], top: top5("0:OP14-008", "1:P-015", "2:EB01-005", "3:OP18-003") });
    play(g, "k");
    pick(g, "a");
    order(g, 3, 0, 1, 2);
    expect(bottom(g, 4)).toEqual(["e", "b", "c", "d"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`k:${N}`], top: top5("0:OP14-008") });
    play(g, "k");
    pick(g, "skip");
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 5))]).toEqual([[], ["a", "b", "c", "d", "e"]]);
  });
});

describe("OP12-027 Koushirou", () => {
  const N = "OP12-027";
  const start = (more: Table = {}) =>
    set({ turn: "p2", mine: [`k:${N}`, "s:ST38-002", "x:OP07-108", "b:FIX-001"], foeHand: [KO5], ...more });
  it("rested instead, saves another Slash Character of cost 5 from an opposing effect", () => {
    const g = start();
    hitBy(g, "s");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect([board(g, "p1").length, isRested(g, "p1", "k"), isRested(g, "p1", "s")]).toEqual([4, true, false]);
  });
  it("may let it go", () => {
    const g = start();
    hitBy(g, "s");
    refuseReplacement(g);
    expect([trash(g, "p1"), isRested(g, "p1", "k")]).toEqual([["s"], false]);
  });
  it("not another attribute, not itself, not when already rested", () => {
    for (const [t, mine] of [
      ["b", undefined],
      ["k", undefined],
      ["s", [`k:${N}!`, "s:ST38-002"]],
    ] as const) {
      const g = start(mine ? { mine: [...mine] } : {});
      hitBy(g, t);
      expect(mayReplace(g)).toBe(false);
      expect(trash(g, "p1")).toEqual([t]);
    }
  });
  it("not one of cost 6", () => {
    const g = start({ mine: [`k:${N}`, "s:OP12-045"], foeHand: ["ko:OP08-117"] });
    play(g, "ko");
    accept(g);
    choose(g, "p2-life-1", "s");
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["s"]);
  });
  it("not in battle, nor against a return to the hand", () => {
    const g = start({ mine: [`k:${N}`, "s:ST38-002!"], theirs: ["a:OP12-045"] });
    strike(g, "a", "s");
    expect(trash(g, "p1")).toEqual(["s"]);
    const b = start({ foeHand: [BOUNCE6] });
    hitBy(b, "s");
    expect(hand(b, "p1")).toEqual(["s"]);
  });
  it("FAQ: two of them save each other from the same effect", () => {
    const g = start({ mine: [`k:${N}`, `j:${N}`, "b:FIX-001"], foeHand: [], theirs: ["a:OP08-119"] });
    attack(g, "a", ME);
    for (let i = 0; i < 14 && offers(g).length > 0; i += 1) {
      const r = offers(g).find((o) => o.startsWith("replace"));
      const rest = offers(g).filter((o) => o !== "skip" && o !== "done");
      take(g, r ?? rest[0] ?? offers(g)[0]!);
    }
    expect(sorted(board(g, "p1"))).toEqual(["j", "k"]);
    expect([isRested(g, "p1", "j"), isRested(g, "p1", "k")]).toEqual([true, true]);
  });
  it("blocks", () => {
    const g = start();
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP12-043 Kuzan", () => {
  const N = "OP12-043";
  const five = (n: number) => Array.from({ length: n }, (_, i) => `h${i}:FIX-001`);
  it("costs one more on the field with five cards in hand, not four", () => {
    expect(cost(set({ mine: [`k:${N}`], hand: five(5) }).state, "p1", "k")).toBe(7);
    expect(cost(set({ mine: [`k:${N}`], hand: five(4) }).state, "p1", "k")).toBe(6);
    expect(cost(set({ mine: [`k:${N}`], foeHand: five(6) }).state, "p1", "k")).toBe(6);
  });
  it("a card trashed stops any opposing Character for the opponent's next turn", () => {
    const g = set({ hand: [`k:${N}`, "h:FIX-001"], theirs: ["a:P-041", "b:FIX-001!"] });
    play(g, "k");
    yes(g, "h");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b")]).toEqual([false, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("may be refused, and is not payable with an empty hand", () => {
    const g = set({ hand: [`k:${N}`, "h:FIX-001"], theirs: ["a:P-041"] });
    play(g, "k");
    decline(g);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["h"]]);
    const e = set({ hand: [`k:${N}`], theirs: ["a:P-041"] });
    play(e, "k");
    finishYes(e);
    untilTurn(e, 12);
    expect(canAttack(e, "a")).toBe(true);
  });
  it("the card trashed makes the Leader Kuzan draw", () => {
    const g = set({ lead: "OP12-040", hand: [`k:${N}`, "h:FIX-001"], theirs: ["a:P-041"] });
    play(g, "k");
    yes(g, "h");
    finishYes(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top(1)], ["h"]]);
  });
});

describe("OP12-099 Kalgara", () => {
  const N = "OP12-099";
  const count = (g: Game) => hand(g, "p1").length;
  it("draws when a Life card of the opponent is taken by damage, once in the turn", () => {
    const g = set({ mine: [`k:${N}`, "m:P-041"] });
    strike(g, "m", FOE);
    finishYes(g);
    expect(count(g)).toBe(1);
    strike(g, ME, FOE);
    finishYes(g);
    expect([count(g), life(g, "p2").length]).toEqual([1, 1]);
  });
  it("draws when an own Life card goes to the hand by an effect", () => {
    const g = set({ mine: [`k:${N}`, "o:PRB02-016"] });
    activate(g, "o");
    yes(g, "p1-life-1");
    finishYes(g);
    expect(sorted(hand(g, "p1"))).toHaveLength(2);
    expect(hand(g, "p1")).toContain(top(1));
  });
  it("then own effects draw nothing in that turn, but do in the next", () => {
    const g = set({ mine: [`k:${N}`, "m:P-041"], hand: ["e:ST14-016", "f:ST14-016"] });
    strike(g, "m", FOE);
    finishYes(g);
    play(g, "e");
    finishYes(g);
    expect(sorted(hand(g, "p1"))).toEqual(sorted(["f", top(1)]));
    untilTurn(g, 13);
    const before = count(g);
    play(g, "f");
    finishYes(g);
    expect(count(g)).toBe(before);
  });
  it("FAQ: two of them draw one card in all", () => {
    const g = set({ mine: [`k:${N}`, `j:${N}`, "m:P-041"] });
    strike(g, "m", FOE);
    finishYes(g);
    expect(count(g)).toBe(1);
  });
  it("draws nothing in the opponent's turn, nor for a hit on a Character", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`] });
    strike(g, FOE, ME);
    finishYes(g);
    expect(count(g)).toBe(1);
    const c = set({ mine: [`k:${N}`], theirs: ["r:FIX-001!"] });
    strike(c, ME, "r");
    expect([count(c), trash(c, "p2")]).toEqual([0, ["r"]]);
  });
});

describe("OP14-103 Gloriosa (Grandma Nyon)", () => {
  const N = "OP14-103";
  const start = (more: Table = {}) =>
    set({ hand: [`k:${N}`, "h:FIX-002"], life: ["t:FIX-001", "u:FIX-001", "v:FIX-001"], ...more });
  it("takes the top or bottom Life card and puts a card from the hand on top", () => {
    for (const [out, rest] of [["t", ["u", "v"]], ["v", ["t", "u"]]] as const) {
      const g = start();
      play(g, "k");
      yes(g, out);
      expect(targets(g)).toEqual(sorted(["h", out]));
      take(g, "h");
      expect([hand(g, "p1"), life(g, "p1")]).toEqual([[out], ["h", ...rest]]);
    }
  });
  it("may put nothing back, or refuse the whole", () => {
    const g = start();
    play(g, "k");
    yes(g, "t");
    decline(g);
    expect([sorted(hand(g, "p1")), life(g, "p1")]).toEqual([["h", "t"], ["u", "v"]]);
    const no = start();
    play(no, "k");
    decline(no);
    expect([offers(no), hand(no, "p1"), life(no, "p1")]).toEqual([[], ["h"], ["t", "u", "v"]]);
  });
  it("without Life cards nothing can be paid or added", () => {
    const g = start({ life: 0 });
    play(g, "k");
    finishYes(g);
    expect([hand(g, "p1"), life(g, "p1")]).toEqual([["h"], []]);
  });
  it("[Trigger] plays it, and its effect follows", () => {
    const g = hit(N);
    trigger(g);
    expect(cardsOnField(g)).toEqual([N]);
    expect(offers(g)).not.toEqual([]);
  });
});

describe("ST18-002 O-Nami", () => {
  const N = "ST18-002";
  const start = (more: Table = {}) => set({ hand: [`k:${N}`, "h:FIX-001", "i:FIX-001"], ...more });
  it("with eight DON!! on the field, given ones included, trashes one and draws two", () => {
    for (const d of [{ active: 8 }, { active: 5, on: { m: 3 } }]) {
      const g = start({ mine: ["m:FIX-001"], don: d });
      play(g, "k");
      pick(g, "h");
      expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["h"], ["i", top(1), top(2)]]);
    }
  });
  it("with seven does nothing", () => {
    const g = start({ don: { active: 7 } });
    play(g, "k");
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["h", "i"]]);
  });
  it("FAQ: with an empty hand still draws two", () => {
    const g = start({ hand: [`k:${N}`] });
    play(g, "k");
    finishYes(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top(1), top(2)], []]);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("EB01-012 Cavendish", () => {
  const N = "EB01-012";
  const LEAD = "OP13-001";
  it("sets two DON!! as active when played, and again when attacking", () => {
    const g = set({ lead: LEAD, hand: [`k:${N}`] });
    play(g, "k");
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([7, 3]);
    const a = set({ lead: LEAD, mine: [`k:${N}`], don: { rested: 5 }, theirs: ["c:OP10-105"] });
    attack(a, "k", FOE);
    mostDon(a);
    expect([active(a, "p1"), rested(a, "p1")]).toEqual([2, 3]);
  });
  it("lets the player choose one or none", () => {
    for (const n of [1, 0]) {
      const g = set({ lead: LEAD, hand: [`k:${N}`] });
      play(g, "k");
      take(g, n ? "don-1" : offers(g).find((o) => ["done", "skip", "don-0"].includes(o))!);
      expect(active(g, "p1")).toBe(5 + n);
    }
  });
  it("FAQ: not with another Cavendish, whatever its number", () => {
    for (const twin of [N, "OP15-006"]) {
      const g = set({ lead: LEAD, hand: [`k:${N}`], mine: [`j:${twin}`] });
      play(g, "k");
      finishYes(g);
      expect(active(g, "p1")).toBe(5);
    }
  });
  it("not under a Leader of another type", () => {
    const g = set({ hand: [`k:${N}`] });
    play(g, "k");
    finishYes(g);
    expect(active(g, "p1")).toBe(5);
  });
});

describe("EB04-053 Sentomaru", () => {
  const N = "EB04-053";
  const start = (n: number) => {
    const g = set({ turn: "p2", mine: [`k:${N}`], life: n });
    attack(g, FOE, ME);
    block(g, "k");
    finishYes(g);
    return g;
  };
  it("draws one when it blocks with two Life cards, not three", () => {
    expect(hand(start(2), "p1")).toEqual([top(1)]);
    expect(hand(start(3), "p1")).toEqual([]);
  });
  it("draws nothing when it is attacked without blocking", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`], life: 2 });
    strike(g, FOE, "k");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[], ["k"]]);
  });
});

describe("OP05-070 Fra-Nosuke", () => {
  const N = "OP05-070";
  const can = (d: Dons) => canAttack(set({ mine: [`k:${N}*`, "m:FIX-001"], don: d }), "k", FOE);
  it("can attack at once with a DON!! given and eight on the field, given ones included", () => {
    expect(can({ active: 7, on: { k: 1 } })).toBe(true);
    expect(can({ rested: 4, leader: 2, on: { k: 1, m: 1 } })).toBe(true);
  });
  it("not with seven, nor without a DON!! given to it", () => {
    expect(can({ active: 6, on: { k: 1 } })).toBe(false);
    expect(can({ active: 9, on: { m: 1 } })).toBe(false);
  });
});

describe("OP13-086 Saint Shalria", () => {
  const N = "OP13-086";
  const start = (h: string[] = ["h:FIX-001"]) =>
    set({ hand: [`k:${N}`, ...h], top: ["a:OP13-085", `b:${N}`, "c:OP05-096", "z:OP13-085"] });
  it("takes a Celestial Dragons card among three, not another copy, trashes the rest and one from the hand", () => {
    const g = start();
    play(g, "k");
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["a", "c"]);
    pick(g, "c");
    expect(tails(g)).toEqual(["c", "h"]);
    pick(g, "h");
    expect([hand(g, "p1"), sorted(trash(g, "p1")), deck(g, "p1")[0]]).toEqual([["c"], ["a", "b", "h"], "z"]);
  });
  it("may take nothing, and still trashes from the hand", () => {
    const g = start(["h:FIX-001", "i:FIX-001"]);
    play(g, "k");
    decline(g);
    pick(g, "i");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["h"], ["a", "b", "c", "i"]]);
  });
});

describe("OP15-021 Just Watch Me, Ace!!!", () => {
  const N = "OP15-021";
  const events = (n: number) => Array.from({ length: n }, (_, i) => `v${i}:ST14-016`);
  const start = (more: Table = {}) => set({ hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: ["a:OP06-049", "b:FIX-001"], ...more });
  it("[Main] takes 3000 from one opposing Character until the turn ends, without K.O.", () => {
    const g = start();
    play(g, "e");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), rested(g, "p1")]).toEqual([7000, -1000, 4]);
    expect(board(g, "p2")).toEqual(["a", "b"]);
    untilTurn(g, 12);
    expect(pw(g, "b", "p2")).toBe(2000);
  });
  it("costs 1 with four Events in the trash, 4 with three", () => {
    const can = (t: string[], d: number, more: Table = {}) => canPlay(start({ trash: t, don: { active: d }, ...more }), "e");
    expect([can(events(4), 1), can(events(4), 0)]).toEqual([true, false]);
    expect([can(events(3), 3), can(events(3), 4)]).toEqual([false, true]);
    expect(can([...events(3), "x:FIX-001"], 3)).toBe(false);
    expect(can([], 3, { foeTrash: events(5) })).toBe(false);
  });
  it("[Counter] weakens the attacker, and the cost is reduced there too", () => {
    const g = start({ turn: "p2", trash: events(4), don: { active: 1 } });
    attack(g, "a", ME);
    toCounter(g);
    counterEvent(g, "e");
    expect(targets(g)).not.toContain(FOE);
    take(g, "a");
    settle(g);
    expect([life(g, "p1").length, pw(g, "a", "p2"), rested(g, "p1")]).toEqual([3, 4000, 1]);
    const no = start({ turn: "p2", trash: events(3), don: { active: 3 } });
    attackOn(no);
    expect(canCounter(no, "e")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = start();
    play(g, "e");
    decline(g);
    expect(pw(g, "b", "p2")).toBe(2000);
  });
});

describe("OP17-015 Marco", () => {
  const N = "OP17-015";
  const start = (more: Table = {}) =>
    set({ turn: "p2", mine: [`k:${N}`, "a:FIX-001"], hand: ["w:ST22-014", "n:FIX-001"], foeHand: [KO5], ...more });
  it("is K.O.'d in place of another Character, from a K.O. or a return to the hand", () => {
    for (const c of [KO5, BOUNCE6]) {
      const g = start({ foeHand: [c], hand: [] });
      hitBy(g, "a");
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      finishYes(g);
      expect([board(g, "p1"), trash(g, "p1")]).toEqual([["a"], ["k"]]);
    }
  });
  it("may let the other one go", () => {
    const g = start();
    hitBy(g, "a");
    refuseReplacement(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["k"], ["a"]]);
  });
  it("FAQ: can be K.O.'d instead of being returned to the hand itself", () => {
    const g = start({ foeHand: [BOUNCE6], hand: [] });
    hitBy(g, "k");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    finishYes(g);
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1")]).toEqual([["a"], ["k"], []]);
  });
  it("K.O.'d in that way, comes back for a Whitebeard Pirates card from the hand, allies included", () => {
    const g = start();
    hitBy(g, "a");
    replaceIt(g);
    accept(g);
    expect(tails(g)).not.toContain("n");
    choose(g, "w");
    expect(sorted(cardsOnField(g))).toEqual(["FIX-001", N]);
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["w"], ["n"]]);
    expect(g.state.players.p1.board.every((c) => !c.rested)).toBe(true);
  });
  it("comes back from a K.O. in battle too; may stay in the trash", () => {
    const start2 = () => {
      const g = start({ mine: [`k:${N}!`], theirs: ["x:OP12-045"] });
      strike(g, "x", "k");
      expect(mayReplace(g)).toBe(false);
      return g;
    };
    const g = start2();
    yes(g, "w");
    expect(cardsOnField(g)).toEqual([N]);
    const no = start2();
    decline(no);
    expect([board(no, "p1"), hand(no, "p1")]).toEqual([[], ["w", "n"]]);
  });
  it("without such a card in hand stays in the trash", () => {
    const g = start({ hand: ["n:FIX-001"] });
    hitBy(g, "k");
    if (mayReplace(g)) refuseReplacement(g);
    finishYes(g);
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1")]).toEqual([["a"], ["k"], ["n"]]);
  });
  it("does not save a Character lost in battle", () => {
    const g = start({ mine: [`k:${N}`, "a:FIX-001!"] });
    strike(g, FOE, "a");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
  it("FAQ: K.O.'d together with another one, can save it", () => {
    const g = start({ foeHand: [], hand: [], theirs: ["x:OP08-119"] });
    attack(g, "x", ME);
    for (let i = 0; i < 14 && offers(g).length > 0; i += 1) {
      const r = offers(g).find((o) => o.startsWith("replace"));
      const rest = offers(g).filter((o) => o !== "skip" && o !== "done");
      take(g, r ?? rest[0] ?? offers(g)[0]!);
    }
    expect(board(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toContain("k");
  });
});

describe("OP17-026 Fugar", () => {
  const N = "OP17-026";
  const start = (more: Table = {}) =>
    set({ lead: "OP17-020", mine: [`k:${N}`], theirs: ["a:FIX-002", "b:OP05-012"], ...more });
  it("attacking, rests an opposing Character of cost 2, not 3", () => {
    const g = start();
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
  });
  it("not under another Leader; may rest nobody", () => {
    const g = start({ lead: undefined });
    attack(g, "k", FOE);
    finishYes(g);
    expect(isRested(g, "p2", "a")).toBe(false);
    const no = start();
    attack(no, "k", FOE);
    decline(no);
    expect(isRested(no, "p2", "a")).toBe(false);
  });
  it("K.O.'d in battle or by an effect draws one, under any Leader", () => {
    const g = start({ turn: "p2", lead: undefined, mine: [`k:${N}!`] });
    strike(g, FOE, "k");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top(1)], ["k"]]);
    const e = start({ turn: "p2", foeHand: [KO5] });
    hitBy(e, "k");
    expect(hand(e, "p1")).toEqual([top(1)]);
    const b = start({ turn: "p2", foeHand: [BOUNCE6] });
    hitBy(b, "k");
    expect(hand(b, "p1")).toEqual(["k"]);
  });
});

describe("ST30-016 Can You Still Fight, Luffy?! Of Course!!", () => {
  const N = "ST30-016";
  const start = (mine: string[], more: Table = {}) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine, ...more });
    attackOn(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 3000 for the battle, and draws with Ace and Luffy of base power 6000", () => {
    const g = start(["a:P-119", "l:P-022"]);
    expect(targets(g)).toEqual(["a", "l", ME]);
    take(g, ME);
    expect([defense(g), hand(g, "p1")]).toEqual([8000, [top(1)]]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("draws nothing with only one of the two", () => {
    for (const one of ["a:P-119", "l:P-022"]) {
      const g = start([one]);
      take(g, ME);
      expect([defense(g), hand(g, "p1")]).toEqual([8000, []]);
    }
  });
  it("FAQ: the base power must be exactly 6000", () => {
    for (const luffy of ["l:P-061", "l:OP10-111"]) {
      const g = start(["a:P-119", luffy]);
      take(g, ME);
      finishYes(g);
      expect(hand(g, "p1")).toEqual([]);
    }
  });
  it("an Ace Leader is not a Character", () => {
    const g = set({ turn: "p2", lead: "OP13-002", hand: [`e:${N}`], mine: ["l:P-022"] });
    attack(g, FOE, ME);
    finish(g);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, ME);
    expect([defense(g), hand(g, "p1")]).toEqual([9000, []]);
  });
  it("can strengthen a Character, or nobody and still draw", () => {
    const g = start(["a:P-119", "l:P-022"]);
    take(g, "l");
    expect([pw(g, "l"), defense(g)]).toEqual([9000, 5000]);
    const no = start(["a:P-119", "l:P-022"]);
    decline(no);
    expect([defense(no), hand(no, "p1")]).toEqual([5000, [top(1)]]);
  });
});

describe("ST37-012 Chaka & Pell", () => {
  const N = "ST37-012";
  const start = (more: Table = {}) =>
    set({ turn: "p2", lead: "EB03-001", mine: [`k:${N}`, "m:FIX-001!"], hand: ["h:FIX-001", "i:FIX-001"], theirs: ["a:OP05-044"], ...more });
  const aimed = (g: Game) => g.state.activeAttack!.targetInstanceId;
  it("can attack in the turn it is played", () => {
    const g = set({ hand: [`k:${N}`], theirs: ["r:FIX-001!"] });
    play(g, "k");
    expect([canAttack(g, "k", FOE), canAttack(g, "k", "r")]).toEqual([true, true]);
  });
  it("for a card trashed becomes the target of an attack on the Leader or on a Character", () => {
    for (const t of [ME, "m"]) {
      const g = start();
      attack(g, FOE, t);
      yes(g, "h");
      expect([aimed(g), trash(g, "p1"), isRested(g, "p1", "k")]).toEqual(["k", ["h"], false]);
      settle(g);
      expect([life(g, "p1").length, sorted(board(g, "p1"))]).toEqual([3, ["k", "m"]]);
    }
  });
  it("is K.O.'d when it takes a stronger attack", () => {
    const g = start();
    attack(g, "a", ME);
    yes(g, "h");
    settle(g);
    expect([sorted(trash(g, "p1")), life(g, "p1").length]).toEqual([["h", "k"], 3]);
  });
  it("works once in a turn, also when rested, and can be refused", () => {
    const g = start({ mine: [`k:${N}!`] });
    attack(g, FOE, ME);
    yes(g, "h");
    expect(aimed(g)).toBe("k");
    settle(g);
    attack(g, "a", ME);
    expect(offers(g)).toEqual([]);
    const no = start();
    attack(no, FOE, ME);
    decline(no);
    expect([aimed(no), hand(no, "p1").length]).toEqual([ME, 2]);
  });
  it("not with an empty hand, nor under another Leader", () => {
    const g = start({ hand: [] });
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
    const o = start({ lead: undefined });
    attack(o, FOE, ME);
    finishYes(o);
    expect(aimed(o)).toBe(ME);
  });
});

describe("ST38-016 Do You Realize Who I Am?!", () => {
  const N = "ST38-016";
  const pile = (n: number) => Array.from({ length: n }, (_, i) => `x${i}:FIX-001`);
  const bw = ["a:ST38-002", "b:OP09-055", "c:FIX-001", "d:ST38-017"];
  it("[Main] for one more DON!! rested takes a Baroque Works card back", () => {
    const g = set({ hand: [`e:${N}`], trash: bw });
    play(g, "e");
    accept(g);
    expect(tails(g)).toEqual(expect.arrayContaining(["a", "d"]));
    expect(tails(g)).not.toContain("c");
    pick(g, "a");
    expect([hand(g, "p1"), rested(g, "p1")]).toEqual([["a"], 2]);
  });
  it("[Main] accepts a former member too", () => {
    const g = set({ hand: [`e:${N}`], trash: bw });
    play(g, "e");
    accept(g);
    expect(tails(g)).toContain("b");
  });
  it("[Main] can take itself back: it is already in the trash", () => {
    const g = set({ hand: [`e:${N}`], trash: bw });
    play(g, "e");
    accept(g);
    expect(tails(g)).toContain("e");
  });
  it("[Main] can be refused, and needs the second DON!!", () => {
    const g = set({ hand: [`e:${N}`], trash: bw });
    play(g, "e");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), rested(g, "p1")]).toEqual([[], 1]);
    const poor = set({ hand: [`e:${N}`], trash: bw, don: { active: 1, rested: 5 } });
    if (canPlay(poor, "e")) play(poor, "e");
    finishYes(poor);
    expect(hand(poor, "p1")).not.toContain("a");
  });
  it("FAQ: [Counter] gives 4000 with nine cards in the trash before it, not eight", () => {
    for (const [n, total] of [[9, 9000], [8, 5000]] as const) {
      const g = set({ turn: "p2", hand: [`e:${N}`], trash: pile(n), don: { active: 1 } });
      attackOn(g);
      if (canCounter(g, "e")) counterEvent(g, "e");
      choose(g, ME);
      expect(defense(g)).toBe(total);
      settle(g);
      expect(pw(g, ME)).toBe(5000);
    }
  });
  it("[Counter] can go to a Character or to nobody", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], trash: pile(10), mine: ["m:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME]);
    decline(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("EB05-002 Doll", () => {
  const N = "EB05-002";
  const T = [...top5("0:OP12-052", "1:EB05-002", "2:OP11-020", "3:OP05-044"), "z:OP12-052"];
  it("takes two Navy cards of cost 2 or more among five, then trashes one from the hand", () => {
    const g = set({ hand: [`k:${N}`, "h:FIX-001"], top: T });
    play(g, "k");
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["a", "c", "d"]);
    pick(g, "a");
    pick(g, "c");
    order(g, 2, 1, 0);
    expect([bottom(g, 3), deck(g, "p1")[0]]).toEqual([["e", "d", "b"], "z"]);
    expect(tails(g)).toEqual(["a", "c", "h"]);
    pick(g, "h");
    expect([sorted(hand(g, "p1")), trash(g, "p1"), offers(g)]).toEqual([["a", "c"], ["h"], []]);
  });
  it("may take one, or none, and still trashes a card", () => {
    const g = set({ hand: [`k:${N}`, "h:FIX-001"], top: T });
    play(g, "k");
    pick(g, "a");
    decline(g);
    order(g, 0, 1, 2, 3);
    pick(g, "h");
    expect([hand(g, "p1"), bottom(g, 4)]).toEqual([["a"], ["b", "c", "d", "e"]]);
    const no = set({ hand: [`k:${N}`, "h:FIX-001"], top: T });
    play(no, "k");
    decline(no);
    order(no, 0, 1, 2, 3, 4);
    finishYes(no);
    expect([hand(no, "p1"), trash(no, "p1")]).toEqual([[], ["h"]]);
  });
});

describe("OP11-039 Vagabond Drill", () => {
  const N = "OP11-039";
  const theirs = ["a:OP05-012", "b:OP07-108"];
  const start = (more: Table = {}) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["m:FIX-001", "f:OP07-027", "w:OP11-111", "s:OP11-032"], theirs, ...more });
    attackOn(g);
    counterEvent(g, "e");
    return g;
  };
  it("strengthens a Fish-Man or Merfolk Leader or Character, then rests one of cost 3, not 4", () => {
    const g = start({ lead: "OP11-021" });
    expect(targets(g)).toEqual(["f", ME, "w"]);
    take(g, ME);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([defense(g), isRested(g, "p2", "a")]).toEqual([8000, true]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("another Leader cannot be strengthened, but the second part still works", () => {
    const g = start({ mine: ["m:FIX-001"] });
    if (targets(g).includes("a")) take(g, "a");
    else {
      decline(g);
      take(g, "a");
    }
    expect([defense(g), pw(g, "m"), isRested(g, "p2", "a")]).toEqual([5000, 2000, true]);
  });
  it("both parts may be declined", () => {
    const g = start({ lead: "OP11-021" });
    decline(g);
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect([defense(g), isRested(g, "p2", "a")]).toEqual([5000, false]);
  });
  it("[Trigger] rests an opposing Character of cost 4, not 5", () => {
    const g = hit(N, { theirs: ["a:OP07-108", "b:OP06-049"], mine: ["m:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([isRested(g, "p2", "a"), trash(g, "p1")]).toEqual([true, ["t"]]);
  });
});

describe("OP11-097 After All These Years I'm Losing My Edge!!!", () => {
  const N = "OP11-097";
  const pile = (n: number) => Array.from({ length: n }, (_, i) => `x${i}:FIX-001`);
  const start = (t: string[], more: Table = {}) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], trash: t, mine: ["m:FIX-001"], ...more });
    attackOn(g);
    return g;
  };
  it("FAQ: with nine cards before it takes back a black Character of cost 3, not 4", () => {
    const g = start([...pile(5), "a:OP09-094", "b:OP06-094", "c:ST14-016", "d:OP13-085"]);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect([defense(g), hand(g, "p1")]).toEqual([6000, ["a"]]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("with eight only gives 1000", () => {
    const g = start([...pile(7), "a:OP09-094"]);
    counterEvent(g, "e");
    choose(g, ME);
    expect([offers(g), defense(g), hand(g, "p1")]).toEqual([[], 6000, []]);
  });
  it("both parts may be declined, and the second works alone", () => {
    const g = start([...pile(9), "a:OP09-094"]);
    counterEvent(g, "e");
    decline(g);
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect([defense(g), hand(g, "p1")]).toEqual([5000, []]);
  });
  it("FAQ: can take back the Character just used as a counter", () => {
    const g = start(pile(9), { hand: [`e:${N}`, "k:OP09-094"] });
    g.play({ type: "counter", cardInstanceId: "k" });
    counterEvent(g, "e");
    choose(g, ME);
    choose(g, "k");
    expect(hand(g, "p1")).toEqual(["k"]);
  });
});

describe("OP12-006 Shakuyaku", () => {
  const N = "OP12-006";
  it("finds a Luffy of any color or a red Event among five", () => {
    const g = set({ hand: [`k:${N}`], top: ["a:P-110", "b:OP15-021", "c:ST14-016", "d:OP05-012", "e:P-022", "z:P-022"] });
    play(g, "k");
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual(["a", "b", "e"]);
    pick(g, "a");
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), bottom(g, 4), deck(g, "p1")[0]]).toEqual([["a"], ["e", "d", "c", "b"], "z"]);
  });
  it("takes one card only, even with both kinds there; or none", () => {
    const g = set({ hand: [`k:${N}`], top: top5("0:P-022", "1:OP15-021") });
    play(g, "k");
    pick(g, "b");
    expect(tails(g).filter((o) => /^[a-z]$/.test(o))).toEqual([]);
    finish(g);
    expect(hand(g, "p1")).toEqual(["b"]);
    const no = set({ hand: [`k:${N}`], top: top5("0:P-022") });
    play(no, "k");
    finish(no);
    expect(hand(no, "p1")).toEqual([]);
  });
});
