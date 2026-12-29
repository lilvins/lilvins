// Referee tests, group G14: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, menu, offers, power, take } from "./table.js";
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
const attackOn = (g: Game, target = ME) => {
  attack(g, FOE, target);
  toCounter(g);
};

const events = (n: number) => Array.from({ length: n }, (_, i) => `ev${i}:OP18-115`);
/** The cards on offer among the looked ones or in a list, without the words that decline. */
const cardsOffered = (g: Game) => tails(g).filter((o) => o !== "done" && o !== "skip");
const bottom = (g: Game, n: number) => deck(g, "p1").slice(-n);

describe("OP12-060 Boeuf Burst", () => {
  const N = "OP12-060";
  const TWO = "OP05-041"; // two colours
  const field = { lead: TWO, theirs: ["four:EB02-034", "five:EB01-032", "one:FIX-001!"], mine: ["m:FIX-001"] };
  const mode = (g: Game, word: string) => take(g, offers(g).find((o) => o.includes(word))!);
  it("returns an opposing Character of cost 4 or less to the hand", () => {
    const g = set({ ...field, hand: [`e:${N}`] });
    play(g, "e");
    mode(g, "bounce");
    expect(targets(g)).toEqual(["four", "one"]);
    take(g, "four");
    expect(g.state.players.p2.hand.map((c) => c.cardNumber)).toEqual(["EB02-034"]);
    expect([board(g, "p2"), hand(g, "p1")]).toEqual([["five", "one"], []]);
  });
  it("may return nobody, and does not draw then", () => {
    const g = set({ ...field, hand: [`e:${N}`] });
    play(g, "e");
    mode(g, "bounce");
    decline(g);
    expect([board(g, "p2").length, hand(g, "p1").length]).toEqual([3, 0]);
  });
  it("FAQ: draws two with six other cards in hand, not with seven", () => {
    const six = Array.from({ length: 6 }, (_, i) => `h${i}:FIX-001`);
    const g = set({ ...field, hand: [`e:${N}`, ...six] });
    play(g, "e");
    mode(g, "draw");
    expect(hand(g, "p1")).toHaveLength(8);
    expect(board(g, "p2")).toHaveLength(3);
    const no = set({ ...field, hand: [`e:${N}`, "h:FIX-001", ...six] });
    play(no, "e");
    const draw = offers(no).find((o) => o.includes("draw"));
    if (draw) take(no, draw);
    finish(no);
    expect(hand(no, "p1")).toHaveLength(7);
  });
  it("does nothing under a Leader of one colour", () => {
    const g = set({ ...field, lead: "FIX-LEADER-R", hand: [`e:${N}`] });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(3);
    expect(hand(g, "p1").filter((c) => c !== "e")).toEqual([]);
  });
});

describe("OP12-070 Sanji", () => {
  const N = "OP12-070";
  it("gains 1000 for every five Events in its owner's trash", () => {
    const at = (n: number, extra: string[] = []) => pw(set({ mine: [`s:${N}`], trash: [...events(n), ...extra], foeTrash: ["z:OP18-115"] }), "s");
    expect([0, 4, 5, 9, 10, 15].map((n) => at(n))).toEqual([5000, 5000, 6000, 6000, 7000, 8000]);
    expect(at(4, ["c:FIX-001", "st:EB01-011"])).toBe(5000);
  });
  it("counts in the opponent's turn too", () => {
    expect(pw(set({ turn: "p2", mine: [`s:${N}`], trash: events(5) }), "s")).toBe(6000);
  });
  it("returning a DON!! saves it from the opponent's K.O. and from any other removal", () => {
    // K.O., to the hand, under the deck, to Life
    for (const ko of [KO5, BOUNCE6, "ko:OP10-060", "ko:OP11-116"]) {
      const g = set({ turn: "p2", mine: [`s:${N}`], foeHand: [ko] });
      hitBy(g, "s");
      if (g.player === "p2") take(g, offers(g)[0]!); // top or bottom of Life
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      pay(g, 1);
      expect([board(g, "p1"), don(g), don(g, "p2")]).toEqual([["s"], 9, 10]);
    }
  });
  it("can be refused, and is not possible without DON!!", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`], foeHand: [KO5] });
    hitBy(g, "s");
    refuseReplacement(g);
    expect([trash(g, "p1"), don(g)]).toEqual([["s"], 10]);
    const none = set({ turn: "p2", mine: [`s:${N}`], foeHand: [KO5], don: {} });
    hitBy(none, "s");
    expect(trash(none, "p1")).toEqual(["s"]);
  });
  it("saves neither from a battle nor another Character", () => {
    const g = set({ turn: "p2", mine: [`s:${N}!`], theirs: ["a:OP05-044"] });
    strike(g, "a", "s");
    expect([trash(g, "p1"), don(g)]).toEqual([["s"], 10]);
    const o = set({ turn: "p2", mine: [`s:${N}`, "m:FIX-001"], foeHand: [KO5] });
    hitBy(o, "m");
    expect(trash(o, "p1")).toEqual(["m"]);
  });
  it("can save itself again in the same turn", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`], foeHand: [KO5, "k2:OP18-115"] });
    hitBy(g, "s");
    replaceIt(g);
    pay(g, 1);
    play(g, "k2");
    choose(g, "s");
    replaceIt(g);
    pay(g, 1);
    expect([board(g, "p1"), don(g)]).toEqual([["s"], 8]);
  });
});

describe("OP12-079 Luffy Is the Man Who Will Be King", () => {
  const N = "OP12-079";
  const looked = ["a:FIX-001", "b:OP18-115", "c:EB01-011", "d:FIX-001"];
  it("under Sanji takes any one of the top three; the others go to the bottom", () => {
    const g = set({ lead: "OP12-041", hand: [`e:${N}`], top: looked });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["a", "b", "c"]);
    pick(g, "b");
    finish(g);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(sorted(bottom(g, 2))).toEqual(["a", "c"]);
  });
  it("may take none", () => {
    const g = set({ lead: "OP12-041", hand: [`e:${N}`], top: looked });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 3))).toEqual(["a", "b", "c"]);
  });
  it("lets the player order the cards that go to the bottom", () => {
    const g = set({ lead: "OP12-041", hand: [`e:${N}`], top: looked });
    play(g, "e");
    pick(g, "b");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    order(g, 1, 0);
    expect(bottom(g, 2)).toEqual(["c", "a"]);
  });
  it("does nothing under another Leader", () => {
    const g = set({ lead: "OP05-060", hand: [`e:${N}`], top: looked });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect(hand(g, "p1").filter((c) => c !== "e")).toEqual([]);
    expect(deck(g, "p1").slice(0, 4)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("OP14-050 Chew", () => {
  const N = "OP14-050";
  const drawn = (lead?: string) => {
    const g = set({ ...(lead ? { lead } : {}), hand: [`c:${N}`] });
    play(g, "c");
    return hand(g, "p1");
  };
  it("draws one under a Fish-Man Leader", () => {
    expect(drawn("OP14-040")).toEqual([top()]);
    expect(drawn("OP11-021")).toEqual([top()]);
  });
  it("draws nothing under another Leader, Fish-Man Island alone included", () => {
    expect(drawn()).toEqual([]);
    expect(drawn("OP11-022")).toEqual([]);
  });
});

describe("OP15-035 Laboon", () => {
  const N = "OP15-035";
  const hurt = (target: string, t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`l:${N}`, "m:EB01-032", "big:EB01-041"], foeHand: [KO5], ...t });
    hitBy(g, target);
    return g;
  };
  it("resting two cards saves a Character of 7000 base power", () => {
    const g = hurt("m");
    replaceIt(g);
    expect(targets(g)).toEqual(expect.arrayContaining(["big", "l", "m", ME]));
    choose(g, ME, "l");
    expect(board(g, "p1")).toHaveLength(3);
    expect([g.state.players.p1.leaderRested, isRested(g, "p1", "l"), isRested(g, "p1", "m")]).toEqual([true, true, false]);
  });
  it("DON!! cards can be the two rested cards", () => {
    const g = hurt("m");
    replaceIt(g);
    for (let i = 0; i < 2; i += 1) if (offers(g).length > 0) take(g, offers(g).find((o) => o.includes("don-"))!);
    expect([board(g, "p1").length, rested(g, "p1"), active(g, "p1")]).toEqual([3, 2, 8]);
  });
  it("FAQ: can save itself; and can be refused", () => {
    const g = hurt("l");
    replaceIt(g);
    choose(g, ME, "big");
    expect(board(g, "p1")).toHaveLength(3);
    const no = hurt("l");
    refuseReplacement(no);
    expect(trash(no, "p1")).toEqual(["l"]);
  });
  it("does not save a Character of 8000 base power", () => {
    const g = hurt("big", { foeHand: [BOUNCE6] });
    expect(board(g, "p1")).toEqual(["l", "m"]);
  });
  it("needs two active cards", () => {
    const g = hurt("m", { mine: [`l:${N}!`, "m:EB01-032"], tired: true, don: { rested: 10 } });
    expect(trash(g, "p1")).toEqual(["m"]);
    const ok = hurt("m", { mine: [`l:${N}!`, "m:EB01-032"], don: {} });
    replaceIt(ok);
    choose(ok, ME, "m");
    expect(board(ok, "p1")).toHaveLength(2);
  });
  it("does not save from a battle", () => {
    const g = set({ turn: "p2", mine: [`l:${N}`, "m:EB01-032!"], theirs: ["a:OP05-044"] });
    strike(g, "a", "m");
    expect(trash(g, "p1")).toEqual(["m"]);
  });
  it("FAQ: rests two cards to save both Characters removed at once", () => {
    const g = set({ turn: "p2", mine: [`l:${N}`, "m:EB01-032"], theirs: ["k:OP08-119"], foeHand: [] });
    attack(g, "k", ME);
    pay(g, 10);
    for (let i = 0; i < 4 && g.player === "p2" && !mayReplace(g) && offers(g).length > 0; i += 1) decline(g);
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    for (let i = 0; i < 2; i += 1) take(g, offers(g).find((o) => o.includes("don-"))!);
    expect(mayReplace(g)).toBe(false);
    expect([board(g, "p1"), rested(g, "p1")]).toEqual([["l", "m"], 2]);
  });
});

describe("OP15-054 Our Memento of Him", () => {
  const N = "OP15-054";
  const field = { lead: "OP15-002", hand: [`e:${N}`, "k:EB05-041", "five:EB03-030", "x:FIX-001"] };
  const mode = (g: Game, word: string) => take(g, offers(g).find((o) => o.includes(word))!);
  it("draws two, trashes one, then plays a Dressrosa Character of cost 4 or less", () => {
    const g = set({ ...field, hand: [...field.hand, "four:EB02-002"] });
    play(g, "e");
    mode(g, "draw");
    expect(targets(g)).toEqual(["five", "four", "k", "p1-deck-1", "p1-deck-2", "x"]);
    take(g, "x");
    expect(targets(g)).toEqual(["four", "k"]);
    take(g, "k");
    expect([board(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["k"], ["e", "x"]]);
    expect([sorted(hand(g, "p1")), active(g, "p1")]).toEqual([["five", "four", top(1), top(2)], 6]);
  });
  it("must trash one, but may play nobody", () => {
    const g = set(field);
    play(g, "e");
    mode(g, "draw");
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 4]);
  });
  it("or returns a Stage, of either player, to its owner's hand", () => {
    const g = set({ ...field, stage: "EB01-011", foeStage: "EB02-009" });
    play(g, "e");
    mode(g, "stage");
    if (!targets(g).includes("foeStage")) decline(g); // the engine asks one side after the other
    take(g, "foeStage");
    expect(offers(g)).toEqual([]);
    expect(g.state.players.p1.stage).not.toBeNull();
    expect(g.state.players.p2.stage).toBeNull();
    expect(g.state.players.p2.hand.map((c) => c.cardNumber)).toEqual(["EB02-009"]);
    expect(hand(g, "p1")).toHaveLength(3);
  });
  it("returns only one, when it is its own", () => {
    const g = set({ ...field, stage: "EB01-011", foeStage: "EB02-009" });
    play(g, "e");
    mode(g, "stage");
    take(g, "stage");
    finishYes(g);
    expect([g.state.players.p1.stage === null, g.state.players.p2.stage === null]).toEqual([true, false]);
  });
  it("can return the opponent's Stage when it is the only one", () => {
    const g = set({ ...field, foeStage: "EB02-009" });
    play(g, "e");
    mode(g, "stage");
    choose(g, "foeStage");
    expect(g.state.players.p2.stage).toBeNull();
  });
  it("does nothing under another Leader", () => {
    const g = set({ ...field, lead: "OP13-004", foeStage: "EB02-009" });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect([board(g, "p1"), deck(g, "p1").length, g.state.players.p2.stage === null]).toEqual([[], 20, false]);
  });
});

describe("OP16-073 Borsalino", () => {
  const N = "OP16-073";
  it("played, adds one active and one rested DON!!", () => {
    const g = set({ hand: [`b:${N}`], don: { active: 7 } });
    play(g, "b");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 8]);
  });
  it("adds only the active one when one is left in the DON!! deck, and may add none", () => {
    const g = set({ hand: [`b:${N}`], don: { active: 9 } });
    play(g, "b");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 7]);
    const no = set({ hand: [`b:${N}`], don: { active: 7 } });
    play(no, "b");
    for (let i = 0; i < 2 && offers(no).length > 0; i += 1) decline(no);
    expect(don(no)).toBe(7);
  });
  it("at the end of its turn, for two DON!!, becomes active and blocks until the opponent's turn is over", () => {
    const g = set({ mine: [`b:${N}!`] });
    g.pass();
    accept(g);
    if (offers(g).includes("b")) take(g, "b");
    pay(g, 2);
    expect(g.state.turn).toBe(12);
    expect([isRested(g, "p1", "b"), don(g)]).toEqual([false, 8]);
    attack(g, FOE, ME);
    expect(canBlock(g, "b")).toBe(true);
    settle(g);
    untilTurn(g, 13);
    untilTurn(g, 14);
    attack(g, FOE, ME);
    expect(canBlock(g, "b")).toBe(false);
  });
  it("FAQ: gains [Blocker] even when it is already active", () => {
    const g = set({ mine: [`b:${N}`] });
    g.pass();
    expect(offers(g).length).toBeGreaterThan(0);
    take(g, offers(g).find((o) => o !== "skip")!);
    pay(g, 2);
    attack(g, FOE, ME);
    expect([canBlock(g, "b"), don(g)]).toEqual([true, 8]);
  });
  it("may decline; with one DON!! it cannot pay", () => {
    const g = set({ mine: [`b:${N}!`] });
    g.pass();
    decline(g);
    expect([don(g), isRested(g, "p1", "b")]).toEqual([10, true]);
    attack(g, FOE, ME);
    expect(canBlock(g, "b")).toBe(false);
    const one = set({ mine: [`b:${N}!`], don: { active: 1 } });
    one.pass();
    expect(one.state.turn).toBe(12);
    expect([don(one), isRested(one, "p1", "b")]).toEqual([1, true]);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`b:${N}!`] });
    g.pass();
    expect([g.state.turn, offers(g).length, don(g)]).toEqual([13, 0, 10]);
  });
});

describe("OP17-075 X.Drake", () => {
  const N = "OP17-075";
  it("for two DON!! its player trashes a face-down card of the opponent's hand", () => {
    const g = set({ hand: [`d:${N}`, "own:FIX-001"], foeHand: ["q:FIX-001", "r:FIX-002"] });
    play(g, "d");
    pay(g, 2);
    expect([g.player, offers(g).length]).toEqual(["p1", 2]);
    expect(offers(g).some((o) => /(^|:)[qr]$/.test(o))).toBe(false);
    take(g, offers(g)[1]!);
    expect([hand(g, "p2").length, trash(g, "p2").length, don(g), hand(g, "p1")]).toEqual([1, 1, 8, ["own"]]);
  });
  it("may refuse the cost", () => {
    const g = set({ hand: [`d:${N}`], foeHand: ["q:FIX-001"] });
    play(g, "d");
    decline(g);
    expect([hand(g, "p2"), don(g)]).toEqual([["q"], 10]);
  });
  it("DON!! rested to play it can be returned", () => {
    const g = set({ hand: [`d:${N}`], foeHand: ["q:FIX-001"], don: { active: 2 } });
    play(g, "d");
    pay(g, 2, "rested");
    if (offers(g).length > 0) take(g, offers(g)[0]!);
    expect([hand(g, "p2"), don(g)]).toEqual([[], 0]);
  });
});

describe("ST17-002 Trafalgar Law", () => {
  const N = "ST17-002";
  const field = { lead: "OP14-040", hand: [`l:${N}`], mine: ["own:FIX-002"], theirs: ["four:EB02-034", "five:EB01-032"] };
  it("returning an own Character, returns one of cost 4 or less of either player", () => {
    const g = set({ ...field, mine: ["own:FIX-002", "m:FIX-001"] });
    play(g, "l");
    accept(g);
    expect(targets(g)).toEqual(["l", "m", "own"]);
    take(g, "own");
    expect(targets(g)).toEqual(["four", "l", "m"]);
    take(g, "four");
    expect([board(g, "p2"), sorted(board(g, "p1"))]).toEqual([["five"], ["l", "m"]]);
    expect([g.state.players.p1.hand[0]!.cardNumber, g.state.players.p2.hand[0]!.cardNumber]).toEqual(["FIX-002", "EB02-034"]);
  });
  it("can return itself as the cost, and may then return nobody", () => {
    const g = set({ ...field, mine: [] });
    play(g, "l");
    accept(g);
    choose(g, "l");
    expect(targets(g)).toEqual(["four"]);
    decline(g);
    expect([board(g, "p1"), board(g, "p2").length]).toEqual([[], 2]);
    expect(g.state.players.p1.hand[0]!.cardNumber).toBe(N);
  });
  it("may refuse", () => {
    const g = set(field);
    play(g, "l");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([board(g, "p1").length, board(g, "p2").length]).toEqual([2, 2]);
  });
  it("FAQ: under another Leader the cost can be paid, the rest does nothing", () => {
    const g = set({ ...field, lead: "OP11-022" });
    play(g, "l");
    accept(g);
    choose(g, "own");
    expect(offers(g)).toEqual([]);
    expect([board(g, "p1"), hand(g, "p1").length, board(g, "p2").length]).toEqual([["l"], 1, 2]);
  });
});

describe("ST37-003 Sanji", () => {
  const N = "ST37-003";
  const field = { lead: "ST37-001", hand: [`s:${N}`], mine: ["m:FIX-001"], theirs: ["four:FIX-002", "five:EB02-029", "one:FIX-001"] };
  it("K.O.s an opposing Character of 4000 base power or less", () => {
    const g = set(field);
    play(g, "s");
    expect(targets(g)).toEqual(["four", "one"]);
    take(g, "four");
    expect(trash(g, "p2")).toEqual(["four"]);
  });
  it("looks at base power, not at the present one", () => {
    const g = set({ ...field, theirs: ["four:FIX-002", "five:EB02-029"], hand: [`s:${N}`, "red:OP13-020"] });
    play(g, "red");
    choose(g, "five");
    play(g, "s");
    expect(targets(g)).toEqual(["four"]);
  });
  it("may K.O. nobody, and does nothing under another Leader", () => {
    const g = set(field);
    play(g, "s");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
    const no = set({ ...field, lead: "OP05-060" });
    play(no, "s");
    expect(offers(no)).toEqual([]);
    expect(board(no, "p2")).toHaveLength(3);
  });
});

describe("EB02-022 Usopp", () => {
  const N = "EB02-022";
  const inHand = ["a:EB02-034", "seven:EB01-032", "c:FIX-001", "t:ST28-003", "eff:ST37-003", "ev:OP18-115"];
  const start = (mine: string[], theirs: string[] = []) => {
    const g = set({ hand: [`u:${N}`, ...inHand], mine, theirs });
    play(g, "u");
    return g;
  };
  it("plays a Character without effect of 6000 or less, itself and one more at 5000 or more", () => {
    const g = start(["m:EB02-029", "small:FIX-002"]);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(sorted(board(g, "p1"))).toEqual(["a", "m", "small", "u"]);
    expect([active(g, "p1"), isRested(g, "p1", "a")]).toEqual([6, false]);
  });
  it("does nothing with two others at 5000 or more; the opponent's do not count", () => {
    expect(offers(start(["m:EB02-029", "n:EB02-029"]))).toEqual([]);
    expect(targets(start(["m:EB02-029"], ["x:EB02-029", "y:EB02-029"]))).toEqual(["a", "c"]);
  });
  it("FAQ: Shanks on the other side brings Usopp to 4000, so two others are fine", () => {
    expect(targets(start(["m:EB02-034", "n:EB02-034"], ["x:OP09-004"]))).toEqual(["a", "c"]);
    expect(offers(start(["m:EB02-034", "n:EB02-034", "o:EB02-034"], ["x:OP09-004"]))).toEqual([]);
  });
  it("may play nobody", () => {
    const g = start([]);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([["u"], 6]);
  });
});

describe("EB04-008 Distorted Future", () => {
  const N = "EB04-008";
  const field = { hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: ["a:OP05-044", "b:FIX-001"] };
  it("with two Life cards takes 3000 from an opposing Character for the turn", () => {
    const g = set({ ...field, life: 2 });
    play(g, "e");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(pw(g, "a", "p2")).toBe(7000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
  it("does nothing with three Life cards; may choose nobody with two", () => {
    const g = set({ ...field, life: 3, foeLife: 1 });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect(pw(g, "a", "p2")).toBe(10000);
    const no = set({ ...field, life: 2 });
    play(no, "e");
    decline(no);
    expect([pw(no, "a", "p2"), trash(no, "p1")]).toEqual([10000, ["e"]]);
  });
  it("as a Counter gives the Leader 3000 for the battle, whatever its Life", () => {
    const g = set({ turn: "p2", ...field, life: 3 });
    attackOn(g);
    counterEvent(g, "e");
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("does not raise an attacked Character", () => {
    const g = set({ turn: "p2", ...field, mine: ["m:FIX-001!"] });
    attackOn(g, "m");
    const before = defense(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect(defense(g)).toBe(before);
  });
});

describe("OP06-076 Hitokiri Kamazo", () => {
  const N = "OP06-076";
  const theirs = ["two:FIX-002", "three:EB02-029", "one:FIX-001"];
  it("K.O.s a Character of cost 2 or less when its owner returns DON!!, once for two of them", () => {
    const g = set({ mine: [`k:${N}`], theirs, hand: ["d:OP17-075"] });
    play(g, "d");
    pay(g, 2);
    expect(targets(g)).toEqual(["one", "two"]);
    take(g, "two");
    expect([trash(g, "p2"), offers(g)]).toEqual([["two"], []]);
  });
  it("works once per turn", () => {
    const g = set({ mine: [`k:${N}`], theirs, hand: ["d:OP17-075", "d2:OP17-075"] });
    play(g, "d");
    pay(g, 2);
    take(g, "two");
    play(g, "d2");
    pay(g, 2);
    expect([don(g), offers(g), trash(g, "p2")]).toEqual([6, [], ["two"]]);
  });
  it("may K.O. nobody", () => {
    const g = set({ mine: [`k:${N}`], theirs, hand: ["d:OP17-075"] });
    play(g, "d");
    pay(g, 2);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("starts too when the opponent's effect makes its owner return one", () => {
    const g = set({ mine: [`k:${N}`], theirs: ["p:OP14-065!", "one:FIX-001"], hand: [KO5] });
    play(g, "ko");
    choose(g, "p");
    pay(g, 1);
    expect(don(g)).toBe(9);
    expect(targets(g)).toEqual(["one"]);
    take(g, "one");
    expect(sorted(trash(g, "p2"))).toEqual(["one", "p"]);
  });
  it("does not start for the opponent's DON!!, nor in the opponent's turn", () => {
    const g = set({ mine: [`k:${N}`], theirs: ["b:OP14-072", "one:FIX-001"], hand: [KO5] });
    play(g, "ko");
    choose(g, "b");
    pay(g, 1);
    if (g.player === "p2") finish(g);
    expect(don(g, "p2")).toBe(9);
    expect([offers(g), board(g, "p2")]).toEqual([[], ["one"]]);
    const o = set({ turn: "p2", mine: [`k:${N}`, "s:OP12-070"], theirs: ["one:FIX-001"], foeHand: [KO5] });
    hitBy(o, "s");
    replaceIt(o);
    pay(o, 1);
    expect([don(o), offers(o), board(o, "p2")]).toEqual([9, [], ["one"]]);
  });
});

describe("OP09-020 Come On!! We'll Fight You!!", () => {
  const N = "OP09-020";
  const looked = ["a:OP09-016", `same:${N}`, "allies:OP17-026", "ev:OP09-018", "x:FIX-001", "six:OP09-016"];
  it("takes a Red-Haired Pirates card among five, never its namesake", () => {
    const g = set({ hand: [`e:${N}`], top: looked });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["a", "ev"]);
    pick(g, "ev");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(bottom(g, 4)).toEqual(["x", "allies", "same", "a"]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("may take none", () => {
    const g = set({ hand: [`e:${N}`], top: looked });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "allies", "ev", "same", "x"]);
  });
  it("from Life draws one", () => {
    const g = hit(N);
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["t"]]);
  });
});

describe("OP12-008 Shanks", () => {
  const N = "OP12-008";
  const field = { turn: "p2" as const, mine: [`s:${N}`], hand: ["h:FIX-001"], theirs: ["a:OP05-044", "b:FIX-001"] };
  it("trashing a card, takes 2000 from the attacker or any opposing card for the turn", () => {
    const g = set({ ...field, hand: ["h:FIX-001", "i:FIX-001"] });
    attack(g, FOE, ME);
    accept(g);
    choose(g, "h");
    expect(targets(g)).toEqual(["a", "b", FOE]);
    take(g, "a");
    expect([pw(g, "a", "p2"), trash(g, "p1")]).toEqual([8000, ["h"]]);
    settle(g);
    expect(pw(g, "a", "p2")).toBe(8000);
    untilTurn(g, 13);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
  it("weakening the attacking Leader stops the attack", () => {
    const g = set(field);
    attack(g, FOE, ME);
    accept(g);
    choose(g, "h", FOE);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("works once per turn, and can block besides", () => {
    const g = set({ ...field, hand: ["h:FIX-001", "i:FIX-001"] });
    attack(g, FOE, ME);
    accept(g);
    choose(g, "h", "a");
    expect(canBlock(g, "s")).toBe(true);
    block(g, "s");
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    attack(g, "a", ME);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["i"]]);
  });
  it("declined, can still be used in the next attack; with no card in hand it cannot", () => {
    const g = set(field);
    attack(g, FOE, ME);
    decline(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    block(g, "s");
    settle(g);
    attack(g, "a", ME);
    expect(offers(g)).toContain("apply");
    const none = set({ ...field, hand: [] });
    attack(none, FOE, ME);
    expect(offers(none)).toEqual([]);
  });
  it("does nothing in its own attack, and cannot block rested", () => {
    const own = set({ mine: [`s:${N}`], hand: ["h:FIX-001"] });
    attack(own, "s", FOE);
    expect(offers(own)).toEqual([]);
    const g = set({ ...field, mine: [`s:${N}!`] });
    attack(g, FOE, ME);
    expect(offers(g)).toContain("apply");
    decline(g);
    expect(canBlock(g, "s")).toBe(false);
  });
});

describe("OP14-046 Koala", () => {
  const N = "OP14-046";
  const mine = [`k:${N}*`, "fish:OP07-027", "mer:OP11-113", "isl:OP11-032", "x:FIX-001"];
  it("trashed, gives 2000 to a Fish-Man or Merfolk card for the turn", () => {
    const g = set({ lead: "OP14-040", mine, theirs: ["f:OP07-027"] });
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["fish", "mer", ME]);
    take(g, "mer");
    expect([trash(g, "p1"), pw(g, "mer")]).toEqual([["k"], 9000]);
    untilTurn(g, 12);
    expect(pw(g, "mer")).toBe(7000);
  });
  it("can choose a Merfolk Leader, not a Leader of another type", () => {
    const g = set({ lead: "OP11-022", mine });
    const before = pw(g, ME);
    activate(g, "k");
    accept(g);
    take(g, ME);
    expect(pw(g, ME)).toBe(before + 2000);
    const o = set({ mine });
    activate(o, "k");
    accept(o);
    expect(targets(o)).toEqual(["fish", "mer"]);
  });
  it("may choose nobody", () => {
    const g = set({ mine });
    activate(g, "k");
    accept(g);
    decline(g);
    expect([trash(g, "p1"), pw(g, "fish")]).toEqual([["k"], 6000]);
  });
});

describe("OP16-018 Rockstar", () => {
  const N = "OP16-018";
  const field = { turn: "p2" as const, mine: [`r:${N}`, "gab:OP09-006", "x:FIX-001", "al:OP17-026"], hand: ["six:OP09-016", "five:EB02-029", "ev:OP18-115"], foeHand: [KO5, "k2:OP18-115"] };
  it("trashing a Character of 6000 or more saves a Red-Haired Pirates Character from an effect", () => {
    const g = set({ ...field, hand: [...field.hand, "ten:OP05-044"] });
    hitBy(g, "gab");
    replaceIt(g);
    expect(targets(g)).toEqual(["six", "ten"]);
    take(g, "six");
    expect([board(g, "p1").length, trash(g, "p1")]).toEqual([4, ["six"]]);
  });
  it("saves in battle too, itself included", () => {
    const g = set({ ...field, mine: [`r:${N}!`], theirs: ["a:OP05-044"] });
    strike(g, "a", "r");
    expect(mayReplace(g) || offers(g).length > 0).toBe(true);
    take(g, offers(g).find((o) => o !== "skip" && !o.startsWith("ko:"))!);
    choose(g, "six");
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["r"], ["six"]]);
  });
  it("saves only once per turn", () => {
    const g = set({ ...field, hand: ["six:OP09-016", "seven:OP09-006"] });
    hitBy(g, "gab");
    replaceIt(g);
    choose(g, "six");
    play(g, "k2");
    choose(g, "gab");
    expect(mayReplace(g)).toBe(false);
    expect([sorted(trash(g, "p1")), hand(g, "p1")]).toEqual([["gab", "six"], ["seven"]]);
  });
  it("FAQ: not with weaker Characters or an Event only; can be refused", () => {
    const g = set({ ...field, hand: ["five:EB02-029", "ev:OP18-115"] });
    hitBy(g, "gab");
    expect(trash(g, "p1")).toEqual(["gab"]);
    const no = set(field);
    hitBy(no, "gab");
    refuseReplacement(no);
    expect([trash(no, "p1"), hand(no, "p1").length]).toEqual([["gab"], 3]);
  });
  it("does not save other types, allies of the crew included, nor from going to the hand", () => {
    for (const id of ["x", "al"]) {
      const g = set(field);
      hitBy(g, id);
      expect(trash(g, "p1")).toEqual([id]);
    }
    const g = set({ ...field, foeHand: [BOUNCE6] });
    hitBy(g, "gab");
    expect(board(g, "p1")).toEqual(["r", "x", "al"]);
  });
});

describe("OP17-111 Charlotte Mont-d'or", () => {
  const N = "OP17-111";
  const field = { hand: [`m:${N}`, "a:EB03-011", "b:ST28-003", "c:FIX-001"], theirs: ["o1:FIX-001", "o2:FIX-001", "o3:FIX-001", "two:FIX-002"] };
  it("showing two cards with a [Trigger], K.O.s up to two of cost 1 or less", () => {
    const g = set({ ...field, hand: [...field.hand, "d:OP09-020"] });
    play(g, "m");
    accept(g);
    expect(targets(g)).toEqual(["a", "b", "d"]);
    choose(g, "a", "b");
    expect(targets(g)).toEqual(["o1", "o2", "o3"]);
    choose(g, "o1", "o3");
    expect(offers(g)).toEqual([]);
    expect([board(g, "p2"), sorted(hand(g, "p1"))]).toEqual([["o2", "two"], ["a", "b", "c", "d"]]);
  });
  it("may K.O. one or none", () => {
    const g = set(field);
    play(g, "m");
    yes(g, "a", "b");
    if (!targets(g).includes("o1")) finish(g);
    take(g, "o1");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("cannot be used with one such card, and can be refused", () => {
    const g = set({ ...field, hand: [`m:${N}`, "a:EB03-011", "c:FIX-001"] });
    play(g, "m");
    expect(offers(g)).toEqual([]);
    const no = set(field);
    play(no, "m");
    decline(no);
    expect(offers(no)).toEqual([]);
    expect(board(no, "p2")).toHaveLength(4);
  });
  it("from Life is played free, and its [On Play] works", () => {
    const g = hit(N, { don: {}, hand: field.hand.slice(1), theirs: field.theirs });
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    yes(g, "a", "b");
    choose(g, "o1", "o2");
    expect(board(g, "p2")).toEqual(["o3", "two"]);
  });
});

describe("PRB02-002 Trafalgar Law", () => {
  const N = "PRB02-002";
  const field = { turn: "p2" as const, mine: [`l:${N}`, "m:FIX-001"], foeHand: [BOUNCE6, "k2:OP09-058"] };
  it("losing 2000 for the turn, stays on the field, once per turn", () => {
    const g = set(field);
    hitBy(g, "l");
    replaceIt(g);
    expect([board(g, "p1").length, pw(g, "l")]).toEqual([2, 5000]);
    play(g, "k2");
    choose(g, "l");
    expect(mayReplace(g)).toBe(false);
    expect(board(g, "p1")).toEqual(["m"]);
  });
  it("gets its power back after the turn, and can do it again", () => {
    const g = set(field);
    hitBy(g, "l");
    replaceIt(g);
    untilTurn(g, 13);
    expect(pw(g, "l")).toBe(7000);
    untilTurn(g, 14);
    play(g, "k2");
    choose(g, "l");
    expect(mayReplace(g)).toBe(true);
  });
  it("saves itself from a K.O. by an effect, not from a battle, nor another card", () => {
    const g = set({ ...field, foeHand: ["ko:OP10-096"] });
    hitBy(g, "l");
    replaceIt(g);
    expect(board(g, "p1")).toHaveLength(2);
    const b = set({ ...field, mine: [`l:${N}!`], theirs: ["a:OP05-044"] });
    strike(b, "a", "l");
    expect(trash(b, "p1")).toEqual(["l"]);
    const o = set(field);
    hitBy(o, "m");
    expect(board(o, "p1")).toEqual(["l"]);
  });
  it("can be refused; FAQ: can be used at 0 power or less", () => {
    const g = set(field);
    hitBy(g, "l");
    refuseReplacement(g);
    expect(board(g, "p1")).toEqual(["m"]);
    const low = set({ ...field, foeHand: ["r1:OP13-020", "r2:OP13-020", BOUNCE6] });
    for (const r of ["r1", "r2"]) {
      play(low, r);
      choose(low, "l");
    }
    expect(pw(low, "l")).toBe(-3000);
    hitBy(low, "l");
    replaceIt(low);
    expect([board(low, "p1").length, pw(low, "l")]).toEqual([2, -5000]);
  });
  it("FAQ: with its base power swapped for 0 after losing 2000, has -2000", () => {
    const g = set({ lead: "OP14-001", foe: "OP07-079", mine: [`l:${N}`, "m:OP14-013"], foeLife: ["t:OP18-115"] });
    strike(g, ME, FOE);
    trigger(g);
    choose(g, "l");
    replaceIt(g);
    activate(g, ME);
    choose(g, "l", "m");
    expect([pw(g, "l"), pw(g, "m")]).toEqual([-2000, 7000]);
  });
  it("attacking, takes 2000 from an opposing Character for the turn, or from nobody", () => {
    const g = set({ mine: [`l:${N}`], theirs: ["a:OP05-044", "b:FIX-001"] });
    attack(g, "l", FOE);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    settle(g);
    expect(pw(g, "a", "p2")).toBe(8000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(10000);
    const no = set({ mine: [`l:${N}`], theirs: ["a:OP05-044"] });
    attack(no, "l", FOE);
    decline(no);
    expect(pw(no, "a", "p2")).toBe(10000);
  });
});

describe("OP07-114 He Possesses the World's Most Brilliant Mind", () => {
  const N = "OP07-114";
  const looked = ["a:OP07-108", `same:${N}`, "ev:EB04-008", "st:OP07-117", "x:OP08-099", "six:OP07-108"];
  it("takes an Egghead card of any kind among five, never its namesake", () => {
    const g = set({ hand: [`e:${N}`], top: looked });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["a", "ev", "st"]);
    pick(g, "st");
    order(g, 1, 0, 3, 2);
    expect(hand(g, "p1")).toEqual(["st"]);
    expect(bottom(g, 4)).toEqual(["same", "a", "x", "ev"]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("may take none", () => {
    const g = set({ hand: [`e:${N}`], top: looked });
    play(g, "e");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([[], "six"]);
  });
  it("from Life draws one", () => {
    const g = hit(N);
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["t"]]);
  });
});

describe("OP10-119 Trafalgar Law", () => {
  const N = "OP10-119";
  const inHand = ["a:OP10-101", "ev:EB04-059", "x:FIX-001"];
  it("puts a Supernovas Character from the hand on top of Life face-down, then gives the Leader a rested DON!!", () => {
    const g = set({ lead: "OP10-099", hand: [`l:${N}`, ...inHand] });
    play(g, "l");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    finishYes(g);
    expect(life(g, "p1").length).toBe(4);
    expect(g.state.players.p1.life[0]!.cardNumber).toBe("OP10-101");
    expect(faceUp(g)).toEqual([]);
    expect([given(g, ME), rested(g, "p1"), active(g, "p1")]).toEqual([1, 6, 3]);
  });
  it("may put no card and still give the DON!!", () => {
    const g = set({ lead: "OP10-099", hand: [`l:${N}`, ...inHand] });
    play(g, "l");
    decline(g);
    finishYes(g);
    expect([life(g, "p1").length, hand(g, "p1").length, given(g, ME)]).toEqual([3, 3, 1]);
  });
  it("lets the player give no DON!!", () => {
    const g = set({ lead: "OP10-099", hand: [`l:${N}`, ...inHand] });
    play(g, "l");
    take(g, "a");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(given(g, ME)).toBe(0);
  });
  it("FAQ: under a Leader of another type adds the card but gives no DON!!", () => {
    const g = set({ hand: [`l:${N}`, ...inHand] });
    play(g, "l");
    take(g, "a");
    finishYes(g);
    expect([life(g, "p1").length, given(g, ME), rested(g, "p1")]).toEqual([4, 0, 7]);
  });
  it("a Supernovas Leader gets the DON!! even with nothing to put in Life", () => {
    const g = set({ lead: "OP12-020", hand: [`l:${N}`, "x:FIX-001"] });
    play(g, "l");
    finishYes(g);
    expect([life(g, "p1").length, given(g, ME)]).toEqual([3, 1]);
  });
});

describe("OP11-018 Honesty Impact", () => {
  const N = "OP11-018";
  const field = { hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: ["ten:OP05-044", "seven:EB01-032", "six:EB02-034"] };
  it("takes 4000 from one, then K.O.s one of 6000 or less: the same one", () => {
    const g = set(field);
    play(g, "e");
    expect(targets(g)).toEqual(["seven", "six", "ten"]);
    take(g, "ten");
    expect(pw(g, "ten", "p2")).toBe(6000);
    expect(targets(g)).toEqual(["six", "ten"]);
    take(g, "ten");
    expect(board(g, "p2")).toEqual(["seven", "six"]);
  });
  it("FAQ: or another one; the loss lasts for the turn", () => {
    const g = set(field);
    play(g, "e");
    take(g, "ten");
    take(g, "six");
    expect(board(g, "p2")).toEqual(["ten", "seven"]);
    untilTurn(g, 12);
    expect(pw(g, "ten", "p2")).toBe(10000);
  });
  it("either half can be left out", () => {
    const g = set(field);
    play(g, "e");
    decline(g);
    expect(targets(g)).toEqual(["six"]);
    take(g, "six");
    expect(board(g, "p2")).toEqual(["ten", "seven"]);
    const h = set(field);
    play(h, "e");
    take(h, "seven");
    decline(h);
    expect([board(h, "p2").length, pw(h, "seven", "p2")]).toEqual([3, 3000]);
  });
  it("from Life K.O.s one of 6000 or less, without weakening anyone", () => {
    const g = hit(N, { theirs: field.theirs });
    expect(triggerTargets(g)).toEqual(["six"]);
    triggerOn(g, "six");
    expect(board(g, "p2")).toEqual(["ten", "seven"]);
    expect(pw(g, "ten", "p2")).toBe(10000);
  });
});

describe("OP16-020 Kiss Your Lives Goodbye", () => {
  const N = "OP16-020";
  it("resting a DON!! and showing an 8000 Character, draws one", () => {
    const g = set({ hand: [`e:${N}`, "a:EB01-041", "b:EB05-026", "n:EB02-043", "s:EB01-032", "ev:OP18-115"] });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([rested(g, "p1"), hand(g, "p1").length]).toEqual([1, 6]);
    expect(hand(g, "p1")).toEqual(expect.arrayContaining(["a", top()]));
  });
  it("FAQ: a Character of 7000 or 9000 will not do", () => {
    const g = set({ hand: [`e:${N}`, "n:EB02-043", "s:EB01-032"] });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect([rested(g, "p1"), hand(g, "p1").filter((c) => c !== "e")]).toEqual([0, ["n", "s"]]);
  });
  it("needs an active DON!!, and can be refused", () => {
    const g = set({ hand: [`e:${N}`, "a:EB01-041"], don: { rested: 5 } });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect(hand(g, "p1").filter((c) => c !== "e")).toEqual(["a"]);
    const no = set({ hand: [`e:${N}`, "a:EB01-041"] });
    play(no, "e");
    decline(no);
    expect([rested(no, "p1"), hand(no, "p1")]).toEqual([0, ["a"]]);
  });
  it("as a Counter, trashing a card, gives 3000 to the Leader or a Character for the battle", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`, "x:FIX-001"], mine: ["m:FIX-001!"], don: {} });
    attackOn(g);
    counterEvent(g, "e");
    accept(g);
    choose(g, "x");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect([defense(g), sorted(trash(g, "p1"))]).toEqual([8000, ["e", "x"]]);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("as a Counter without paying, or with no other card, gives nothing", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`, "x:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    decline(g);
    expect([defense(g), hand(g, "p1")]).toEqual([5000, ["x"]]);
    const none = set({ turn: "p2", hand: [`e:${N}`] });
    attackOn(none);
    if (canCounter(none, "e")) counterEvent(none, "e");
    finishYes(none);
    expect(defense(none)).toBe(5000);
  });
});

describe("OP16-088 Shimotsuki Ushimaru", () => {
  const N = "OP16-088";
  it("blocks when active, and takes the hit", () => {
    const g = set({ turn: "p2", mine: [`u:${N}`] });
    attack(g, FOE, ME);
    block(g, "u");
    settle(g);
    expect([life(g, "p1").length, trash(g, "p1")]).toEqual([3, ["u"]]);
  });
  it("cannot block when rested", () => {
    const g = set({ turn: "p2", mine: [`u:${N}!`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "u")).toBe(false);
  });
});

describe("OP17-076 I Think I've Sobered Up", () => {
  const N = "OP17-076";
  it("as a Counter, trashing a card, gives 3000 to the Leader or a Character for the battle", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`, "x:FIX-001"], mine: ["m:EB02-029!"], don: {} });
    attackOn(g, "m");
    counterEvent(g, "e");
    accept(g);
    choose(g, "x");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, "m");
    expect([defense(g), sorted(trash(g, "p1"))]).toEqual([8000, ["e", "x"]]);
    settle(g);
    expect([board(g, "p1"), pw(g, "m")]).toEqual([["m"], 5000]);
  });
  it("can be refused, or aimed at nobody", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`, "x:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    decline(g);
    expect([defense(g), hand(g, "p1")]).toEqual([5000, ["x"]]);
    const no = set({ turn: "p2", hand: [`e:${N}`, "x:FIX-001"], mine: ["m:FIX-001"] });
    attackOn(no);
    counterEvent(no, "e");
    accept(no);
    choose(no, "x");
    decline(no);
    expect(defense(no)).toBe(5000);
  });
  it("cannot be used in the main phase", () => {
    expect(canPlay(set({ hand: [`e:${N}`, "x:FIX-001"] }), "e")).toBe(false);
  });
  it("from Life, for one DON!!, draws two", () => {
    const g = hit(N);
    trigger(g);
    pay(g, 1);
    expect([hand(g, "p1"), don(g), trash(g, "p1")]).toEqual([[top(1), top(2)], 9, ["t"]]);
  });
  it("from Life without DON!! draws nothing; unused, goes to the hand", () => {
    const g = hit(N, { don: {} });
    if (canTrigger(g)) trigger(g);
    settle(g);
    expect(hand(g, "p1").filter((c) => c !== "t")).toEqual([]);
    const no = hit(N);
    settle(no);
    expect([hand(no, "p1"), don(no)]).toEqual([["t"], 10]);
  });
});

describe("ST18-003 San-Gorou", () => {
  const N = "ST18-003";
  const drawn = (d: Dons) => {
    const g = set({ mine: [`s:${N}`], don: d });
    attack(g, "s", FOE);
    finishYes(g);
    return hand(g, "p1").length;
  };
  it("attacking, draws one with eight DON!! on the field, given and rested ones included", () => {
    expect(drawn({ active: 8 })).toBe(1);
    expect(drawn({ active: 2, rested: 3, leader: 2, on: { s: 1 } })).toBe(1);
  });
  it("draws nothing with seven, whatever the opponent has", () => {
    expect(drawn({ active: 7 })).toBe(0);
  });
  it("works once per turn, and not when another card attacks", () => {
    const g = set({ mine: [`s:${N}`] });
    attack(g, ME, FOE);
    settle(g);
    expect(hand(g, "p1")).toEqual([]);
    attack(g, "s", FOE);
    finishYes(g);
    settle(g);
    expect(hand(g, "p1")).toHaveLength(1);
    g.state.players.p1.board[0]!.rested = false;
    attack(g, "s", FOE);
    finishYes(g);
    expect(hand(g, "p1")).toHaveLength(1);
  });
});

describe("ST36-004 Bartolomeo", () => {
  const N = "ST36-004";
  it("trashing a Supernovas card of any kind, draws two", () => {
    const g = set({ hand: [`b:${N}`, "ch:OP10-101", "ev:OP10-117", "x:FIX-001"] });
    play(g, "b");
    accept(g);
    expect(targets(g)).toEqual(["ch", "ev"]);
    take(g, "ev");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["ch", "x", top(1), top(2)], ["ev"]]);
  });
  it("can be refused", () => {
    const g = set({ hand: [`b:${N}`, "ch:OP10-101"] });
    play(g, "b");
    decline(g);
    expect([hand(g, "p1"), offers(g)]).toEqual([["ch"], []]);
  });
  it("FAQ: draws nothing without a Supernovas card in hand", () => {
    const g = set({ hand: [`b:${N}`, "x:FIX-001"] });
    play(g, "b");
    finishYes(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["x"], []]);
  });
});

describe("EB03-011 Will You Call Me Your Shipmate", () => {
  const N = "EB03-011";
  it("under Vivi gives 4000 to the Leader or a Character for the battle", () => {
    const g = set({ turn: "p2", lead: "EB03-001", hand: [`e:${N}`], mine: ["m:EB02-029!"] });
    attackOn(g, "m");
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, "m");
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, "m")).toBe(5000);
  });
  it("gives nothing under another Leader of the same type; may be aimed at nobody", () => {
    const g = set({ turn: "p2", lead: "ST37-001", hand: [`e:${N}`] });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
    const no = set({ turn: "p2", lead: "EB03-001", hand: [`e:${N}`], mine: ["m:FIX-001"] });
    attackOn(no);
    counterEvent(no, "e");
    decline(no);
    expect(defense(no)).toBe(5000);
  });
  it("from Life takes 2000 from an opposing Character, under any Leader", () => {
    const g = hit(N, { mine: ["m:FIX-001"], theirs: ["a:OP05-044", "b:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["a", "b"]);
    triggerOn(g, "a");
    expect(pw(g, "a", "p2")).toBe(8000);
    untilTurn(g, 13);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
});

describe("EB05-008 Luffy, Now's Your Chance", () => {
  const N = "EB05-008";
  const inHand = [`e:${N}`, "r1:EB03-011", "r2:EB04-008", "y:OP18-115", "rc:FIX-001"];
  const theirs = ["a:OP05-044!", "b:OP05-044"];
  it("giving a DON!! and showing two red Events, takes 7000 from a rested opposing Character", () => {
    const g = set({ hand: [...inHand, "r3:OP09-020"], theirs });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["r1", "r2", "r3"]);
    choose(g, "r1", "r2");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(pw(g, "a", "p2")).toBe(3000);
    expect([given(g, ME), active(g, "p1"), rested(g, "p1"), hand(g, "p1").length]).toEqual([1, 8, 1, 5]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
  it("cannot be paid with one red Event, nor without a second active DON!!", () => {
    const one = set({ hand: [`e:${N}`, "r1:EB03-011", "y:OP18-115", "rc:FIX-001"], theirs });
    const broke = set({ hand: inHand, theirs, don: { active: 1, rested: 3 } });
    for (const g of [one, broke]) {
      if (canPlay(g, "e")) play(g, "e");
      finishYes(g);
      expect([pw(g, "a", "p2"), given(g, ME)]).toEqual([10000, 0]);
    }
  });
  it("can be refused, or aimed at nobody", () => {
    const g = set({ hand: inHand, theirs });
    play(g, "e");
    decline(g);
    expect([offers(g), given(g, ME)]).toEqual([[], 0]);
    const no = set({ hand: inHand, theirs });
    play(no, "e");
    accept(no);
    choose(no, "r1", "r2");
    if (offers(no).length > 0) decline(no);
    expect([pw(no, "a", "p2"), given(no, ME)]).toEqual([10000, 1]);
  });
  const counter = (mine: string[], stage?: string) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine, ...(stage ? { stage } : {}) });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    return g;
  };
  it("as a Counter gives 4000 to one card with no Character of cost 5 or more", () => {
    const g = counter(["m:EB02-034"]);
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("FAQ: works with no Characters at all", () => {
    const g = counter([]);
    choose(g, ME);
    expect(defense(g)).toBe(9000);
  });
  it("gives nothing with a Character of cost 5, also when a Stage makes it so", () => {
    for (const g of [counter(["m:EB01-032"]), counter(["m:ST14-005"], "ST14-017")]) {
      finishYes(g);
      expect(defense(g)).toBe(5000);
    }
  });
});

describe("OP05-102 Gedatsu", () => {
  const N = "OP05-102";
  const field = { hand: [`g:${N}`], mine: ["m:FIX-001"], theirs: ["one:FIX-001", "three:EB02-029", "four:EB02-034"] };
  it("K.O.s a Character whose cost is at most the opponent's Life", () => {
    const g = set({ ...field, life: 5, foeLife: 3 });
    play(g, "g");
    expect(targets(g)).toEqual(["one", "three"]);
    take(g, "three");
    expect(trash(g, "p2")).toEqual(["three"]);
  });
  it("follows the number of Life cards", () => {
    const four = set({ ...field, life: 1, foeLife: 4 });
    play(four, "g");
    expect(targets(four)).toEqual(["four", "one", "three"]);
    const none = set({ ...field, foeLife: 0 });
    play(none, "g");
    expect(offers(none)).toEqual([]);
  });
  it("may K.O. nobody", () => {
    const g = set(field);
    play(g, "g");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("OP10-059 Fo...llow...Me", () => {
  const N = "OP10-059";
  const looked = ["a:EB05-041", "ev:OP15-054", "st:OP04-096", "x:FIX-001", "b:EB03-030", "six:EB05-041"];
  it("takes a Dressrosa Character among five; Events and Stages will not do", () => {
    const g = set({ hand: [`e:${N}`], top: looked });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    pick(g, "b");
    order(g, 3, 0, 1, 2);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(bottom(g, 4)).toEqual(["x", "a", "ev", "st"]);
  });
  it("may take none", () => {
    const g = set({ hand: [`e:${N}`], top: looked });
    play(g, "e");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([[], "six"]);
  });
  it("from Life does the same", () => {
    const g = hit(N, { top: looked });
    trigger(g);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    pick(g, "a");
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], trash(g, "p1")]).toEqual([["a"], "six", ["t"]]);
  });
});

describe("OP11-028 Lord of the Coast", () => {
  const N = "OP11-028";
  const theirs = ["a:OP05-044!", "b:FIX-001!", "c:FIX-001"];
  it("keeps a rested opposing Character rested in the next Refresh Phase only", () => {
    const g = set({ hand: [`l:${N}`], mine: ["m:FIX-001!"], theirs });
    play(g, "l");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    untilTurn(g, 12);
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = set({ hand: [`l:${N}`], theirs });
    play(g, "l");
    decline(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("from Life K.O.s a rested Character of cost 3 or less", () => {
    const g = hit(N, { theirs: ["three:EB02-029!", "four:EB02-034!", "act:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["three"]);
    triggerOn(g, "three");
    expect([board(g, "p2"), board(g, "p1")]).toEqual([["four", "act"], []]);
  });
});

describe("OP12-093 Morley", () => {
  const N = "OP12-093";
  it("costs 8 on the field under a Revolutionary Army Leader, 4 under another", () => {
    expect(cost(set({ lead: "OP13-004", mine: [`m:${N}`] }).state, "p1", "m")).toBe(8);
    expect(cost(set({ turn: "p2", lead: "OP13-004", mine: [`m:${N}`] }).state, "p1", "m")).toBe(8);
    expect(cost(set({ foe: "OP13-004", mine: [`m:${N}`] }).state, "p1", "m")).toBe(4);
  });
  it("is then out of reach of effects on cost 5 or less", () => {
    const g = set({ turn: "p2", lead: "OP13-004", mine: [`m:${N}`, "x:FIX-001"], foeHand: [KO5] });
    play(g, "ko");
    expect(targets(g)).toEqual(["x"]);
  });
  it("is still played for 4", () => {
    const g = set({ lead: "OP13-004", hand: [`m:${N}`], don: { active: 4 } });
    play(g, "m");
    expect([active(g, "p1"), cost(g.state, "p1", "m")]).toEqual([0, 8]);
  });
});

describe("OP12-100 Sabo", () => {
  const N = "OP12-100";
  const blocks = (n: number, foeLife = 3) => {
    const g = set({ turn: "p2", mine: [`s:${N}`], life: n, foeLife });
    attack(g, FOE, ME);
    return [canBlock(g, "s"), cost(g.state, "p1", "s")];
  };
  it("blocks and costs 8 with three Life cards, not with four", () => {
    expect(blocks(3)).toEqual([true, 8]);
    expect(blocks(0)).toEqual([true, 8]);
    expect(blocks(4, 1)).toEqual([false, 5]);
  });
  it("played, takes the top Life card, draws two and trashes one", () => {
    const g = set({ hand: [`s:${N}`, "h:FIX-001"], life: 4 });
    play(g, "s");
    accept(g);
    choose(g, "p1-l-1");
    expect(life(g, "p1")).toHaveLength(3);
    expect(canDecline(g)).toBe(false);
    expect(targets(g)).toHaveLength(4);
    take(g, "h");
    expect([hand(g, "p1").length, trash(g, "p1"), cost(g.state, "p1", "s")]).toEqual([3, ["h"], 8]);
  });
  it("can be refused, and cannot be paid without Life", () => {
    const g = set({ hand: [`s:${N}`] });
    play(g, "s");
    decline(g);
    expect([life(g, "p1").length, hand(g, "p1")]).toEqual([3, []]);
    const none = set({ hand: [`s:${N}`, "h:FIX-001"], life: 0 });
    play(none, "s");
    finishYes(none);
    expect([hand(none, "p1"), trash(none, "p1")]).toEqual([["h"], []]);
  });
});

describe("OP13-063 Kouzuki Oden", () => {
  const N = "OP13-063";
  const played = (d: Dons, foeDon?: Dons) => {
    const g = set({ hand: [`o:${N}`], mine: ["m:FIX-001"], theirs: ["x:FIX-001"], don: d, ...(foeDon ? { foeDon } : {}) });
    play(g, "o");
    return g;
  };
  it("with a DON!! given to its Leader or a Character, adds a rested one", () => {
    for (const d of [{ active: 5, leader: 1 }, { active: 5, on: { m: 1 } }]) {
      const g = played(d);
      finishYes(g);
      expect([don(g), active(g, "p1"), rested(g, "p1")]).toEqual([7, 0, 6]);
    }
  });
  it("adds nothing without given DON!!; the opponent's do not count", () => {
    const g = played({ active: 6 }, { leader: 2, on: { x: 1 } });
    finishYes(g);
    expect(don(g)).toBe(6);
  });
  it("lets the player add none", () => {
    const g = played({ active: 5, leader: 1 });
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(don(g)).toBe(6);
  });
  it("blocks when active, not when rested", () => {
    for (const mark of ["", "!"]) {
      const g = set({ turn: "p2", mine: [`o:${N}${mark}`] });
      attack(g, FOE, ME);
      expect(canBlock(g, "o")).toBe(mark === "");
    }
  });
});

describe("OP17-004 Inuarashi & Nekomamushi", () => {
  const N = "OP17-004";
  const mine = ["wano:OP12-025*", "wb:OP09-049*", "ally:EB01-005*", "x:FIX-001*"];
  it("lets one Land of Wano or Whitebeard Pirates Character attack at once, itself included", () => {
    const g = set({ hand: [`i:${N}`], mine, theirs: ["f:OP09-049"] });
    expect(canAttack(g, "wb")).toBe(false);
    play(g, "i");
    expect(targets(g)).toEqual(["ally", "i", "wano", "wb"]);
    take(g, "wb");
    expect(offers(g)).toEqual([]);
    expect(["i", "wano", "wb", "ally", "x"].filter((id) => canAttack(g, id, FOE))).toEqual(["wb"]);
  });
  it("can choose itself or a Land of Wano Character", () => {
    for (const id of ["i", "wano"]) {
      const g = set({ hand: [`i:${N}`], mine });
      play(g, "i");
      take(g, id);
      expect(canAttack(g, id, FOE)).toBe(true);
    }
  });
  it("may choose nobody", () => {
    const g = set({ hand: [`i:${N}`], mine });
    play(g, "i");
    decline(g);
    expect(["i", "wano", "wb"].some((id) => canAttack(g, id))).toBe(false);
  });
});

describe("ST14-017 Thousand Sunny", () => {
  const N = "ST14-017";
  it("raises by 1 the cost of its owner's black Straw Hat Crew Characters only", () => {
    const g = set({ stage: N, mine: ["b:ST14-005", "red:OP11-003", "blk:EB01-041"], theirs: ["f:ST14-005"] });
    expect(["b", "red", "blk"].map((id) => cost(g.state, "p1", id))).toEqual([5, 5, 6]);
    expect(cost(g.state, "p2", "f")).toBe(4);
  });
  it("FAQ: not the cards in the hand", () => {
    const g = set({ stage: N, hand: ["b:ST14-005"], don: { active: 4 } });
    play(g, "b");
    expect([active(g, "p1"), cost(g.state, "p1", "b")]).toEqual([0, 5]);
  });
  it("played, draws one under a Straw Hat Crew Leader only", () => {
    const g = set({ lead: "OP05-060", hand: [`s:${N}`] });
    play(g, "s");
    expect(hand(g, "p1")).toEqual([top()]);
    const no = set({ hand: [`s:${N}`] });
    play(no, "s");
    expect([hand(no, "p1"), no.state.players.p1.stage?.cardNumber]).toEqual([[], N]);
  });
});

describe("ST28-003 Kin'emon", () => {
  const N = "ST28-003";
  const from = (t: Table) => {
    const g = hit(N, { don: {}, ...t });
    if (canTrigger(g)) trigger(g);
    settle(g);
    return board(g, "p1");
  };
  it("from Life is played free under a Land of Wano Leader, the opponent at three Life or less", () => {
    const g = hit(N, { lead: "EB01-001", foeLife: 3, don: {} });
    trigger(g);
    expect([board(g, "p1"), isRested(g, "p1", "t")]).toEqual([["t"], false]);
    expect(from({ lead: "EB01-001", foeLife: 1 })).toEqual(["t"]);
  });
  it("is not played with the opponent at four, or under another Leader", () => {
    expect(from({ lead: "EB01-001", foeLife: 4 })).toEqual([]);
    expect(from({ lead: "OP05-060", foeLife: 1 })).toEqual([]);
  });
  it("can go to the hand instead", () => {
    const g = hit(N, { lead: "EB01-001" });
    settle(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], ["t"]]);
  });
});

describe("ST31-003 Brook", () => {
  const N = "ST31-003";
  const field = { turn: "p2" as const, mine: [`b:${N}`, "m:FIX-001"] };
  it("in the opponent's turn, with three given DON!! in all, blocks and gains 3000", () => {
    for (const d of [{ leader: 1, on: { b: 1, m: 1 } }, { leader: 3 }, { on: { m: 4 } }]) {
      const g = set({ ...field, don: d });
      expect(pw(g, "b")).toBe(6000);
      attack(g, FOE, ME);
      expect(canBlock(g, "b")).toBe(true);
    }
  });
  it("with two gets neither; the opponent's given DON!! do not count", () => {
    const g = set({ ...field, don: { active: 5, leader: 1, on: { m: 1 } }, foeDon: { leader: 3 } });
    expect(pw(g, "b")).toBe(3000);
    attack(g, FOE, ME);
    expect(canBlock(g, "b")).toBe(false);
  });
  it("gains nothing in its own turn", () => {
    expect(pw(set({ mine: [`b:${N}`], don: { leader: 3 } }), "b")).toBe(3000);
  });
  it("FAQ: cannot block when the attacker's effect removes given DON!! first", () => {
    const g = set({ ...field, don: { leader: 2, on: { m: 1 } }, theirs: ["h:OP05-049"], foeDon: { on: { h: 1 } } });
    attack(g, "h", ME);
    expect(targets(g)).toContain("m");
    take(g, "m");
    expect(board(g, "p1")).toEqual(["b"]);
    expect([canBlock(g, "b"), pw(g, "b")]).toEqual([false, 3000]);
  });
});

describe("ST36-001 Cavendish", () => {
  const N = "ST36-001";
  const beaten = (cardsInHand: string[]) => {
    const g = set({ turn: "p2", mine: [`c:${N}!`], theirs: ["a:OP05-044"], hand: cardsInHand });
    strike(g, "a", "c");
    return g;
  };
  it("K.O.'d in battle, trashing a card puts the top card of the deck on top of Life", () => {
    const g = beaten(["h:FIX-001", "i:FIX-001"]);
    accept(g);
    take(g, "h");
    finishYes(g);
    expect([life(g, "p1")[0], life(g, "p1").length]).toEqual([top(), 4]);
    expect([sorted(trash(g, "p1")), hand(g, "p1"), faceUp(g)]).toEqual([["c", "h"], ["i"], []]);
  });
  it("does it too when it is K.O.'d by an effect", () => {
    const g = set({ turn: "p2", mine: [`c:${N}`], hand: ["h:FIX-001"], foeHand: [KO5] });
    hitBy(g, "c");
    expect(trash(g, "p1")).toEqual(["c"]);
    expect(offers(g).length).toBeGreaterThan(0);
    accept(g);
    choose(g, "h");
    finishYes(g);
    expect(life(g, "p1")).toHaveLength(4);
  });
  it("can be refused; FAQ: with an empty hand nothing happens", () => {
    const g = beaten(["h:FIX-001"]);
    decline(g);
    expect([life(g, "p1").length, hand(g, "p1")]).toEqual([3, ["h"]]);
    const none = beaten([]);
    expect(offers(none)).toEqual([]);
    expect(life(none, "p1")).toHaveLength(3);
  });
  it("having paid, the player may still add no card", () => {
    const g = beaten(["h:FIX-001"]);
    accept(g);
    take(g, "h");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("does nothing when it goes back to the hand", () => {
    const g = set({ turn: "p2", mine: [`c:${N}`], hand: ["h:FIX-001"], foeHand: [BOUNCE6] });
    hitBy(g, "c");
    expect([offers(g), life(g, "p1").length]).toEqual([[], 3]);
  });
});
