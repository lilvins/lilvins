// Referee tests, group G19: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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

const same = (n: number, id = "v", number = "FIX-001") => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
/** The cards on offer, without the words that decline. */
const cardsOffered = (g: Game) => tails(g).filter((o) => o !== "done" && o !== "skip" && o !== "apply");
const bottom = (g: Game, n: number, p: PlayerId = "p1") => deck(g, p).slice(-n);
const isTired = (g: Game, id: string, p: PlayerId = "p1") => isRested(g, p, id);
/** Yes to a replacement, in either way it is asked. */
const save = (g: Game) =>
  mayReplace(g) ? replaceIt(g) : take(g, offers(g).find((o) => o !== "skip" && !o.startsWith("ko"))!);

const WANO = "EB01-001";
const WB = "OP17-001";
/** Can this blocker stop an attack of p2's Leader on ours? */
const blocksFor = (g: Game, id: string) => {
  attack(g, FOE, ME);
  return canBlock(g, id);
};
/** Lets p2 hit p1's Leader up to the Counter Step and uses the Event there. */
const counter = (g: Game, id: string, target = ME) => {
  attackOn(g, target);
  counterEvent(g, id);
};

const EGG = "ST29-001";
const SKY = "OP15-098";
const TEACH = "OP16-080";
const BEASTS = "OP17-058";
const MULTI = "OP16-022"; // green and blue
/** Changes the state of a finished table, for what the table cannot say. */
const weaken = (g: Game, amount: number, p: PlayerId = "p1") => {
  g.state.players[p].leaderPowerModifiers = [{ amount, expiresAtTurn: g.state.turn }];
  return g;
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

/** Pays "DON!! -N" by taking the first DON!! offered, when the engine asks which. */
const finishDon = (g: Game) => {
  for (let i = 0; i < 5 && offers(g).some((o) => /don/i.test(o) && o !== "done"); i += 1)
    take(g, offers(g).find((o) => /don/i.test(o) && o !== "done")!);
};

describe("OP13-099 The Empty Throne", () => {
  const S = "OP13-099";
  const elders = ["five:OP13-082", "seven:OP13-084", "six:OP13-091", "four:OP13-089", "x:FIX-001"];
  it("gives the Leader 1000 in its turn with 19 cards in the trash, not with 18", () => {
    expect(pw(set({ stage: S, trash: same(19) }), ME)).toBe(6000);
    expect(pw(set({ stage: S, trash: same(18) }), ME)).toBe(5000);
    expect(pw(set({ stage: S, trash: same(19), turn: "p2" }), ME)).toBe(5000);
  });
  it("rests itself and three DON!! to play a black Elder within the number of DON!!", () => {
    const g = set({ stage: S, hand: elders, don: { active: 3, rested: 1, leader: 2 } });
    activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual(["four", "six"]);
    take(g, "six");
    expect(board(g, "p1")).toEqual(["six"]);
    expect([active(g, "p1"), rested(g, "p1"), leaderDon(g)]).toEqual([0, 4, 2]);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("counts exactly ten for the most expensive", () => {
    const g = set({ stage: S, hand: elders });
    activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual(["five", "four", "seven", "six"]);
  });
  it("may play nobody after paying", () => {
    const g = set({ stage: S, hand: elders });
    activate(g, "stage");
    accept(g);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(active(g, "p1")).toBe(7);
  });
  it("needs three active DON!! and to be active, but no cards in the trash", () => {
    expect(canActivate(set({ stage: S, hand: elders, don: { active: 2, rested: 8 } }), "stage")).toBe(false);
    const g = set({ stage: S, hand: elders });
    g.state.players.p1.stage!.rested = true;
    expect(canActivate(g, "stage")).toBe(false);
  });
});

describe("OP13-116 The One Who Is the Most Free Is the Pirate King!!!", () => {
  const five = ["a:FIX-001", "s:OP10-101", "e:P-024", "z:P-022", "b:FIX-002"];
  it("takes a Supernovas Character of the first five and orders the others below", () => {
    const g = set({ hand: ["ev:OP13-116"], top: [...five, "six:OP10-105"] });
    play(g, "ev");
    expect(cardsOffered(g)).toEqual(["s", "z"]);
    pick(g, "s");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["s"]);
    expect(bottom(g, 4)).toEqual(["b", "z", "e", "a"]);
    expect(deck(g, "p1")[0]).toBe("six");
    expect(trash(g, "p1")).toEqual(["ev"]);
  });
  it("may take none", () => {
    const g = set({ hand: ["ev:OP13-116"], top: five });
    play(g, "ev");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "b", "e", "s", "z"]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("OP13-116", { top: five });
    trigger(g);
    pick(g, "z");
    finish(g);
    expect(hand(g, "p1")).toEqual(["z"]);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(life(g, "p1")).toHaveLength(2);
  });
});

describe("OP14-024 Kin'emon", () => {
  const K = "k:OP14-024";
  it("stands up three DON!!, or fewer", () => {
    const g = set({ hand: [K] });
    play(g, "k");
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
    const h = set({ hand: [K] });
    play(h, "k");
    expect(offers(h)).toEqual(expect.arrayContaining(["don-1", "don-2", "don-3"]));
    take(h, "don-1");
    expect([active(h, "p1"), rested(h, "p1")]).toEqual([7, 3]);
  });
  it("then forbids Characters for the turn, not Events, and only this turn", () => {
    const g = set({ hand: [K, "a:FIX-001", "e:OP15-117"] });
    expect(canPlay(g, "a")).toBe(true);
    play(g, "k");
    mostDon(g);
    expect(canPlay(g, "a")).toBe(false);
    expect(canPlay(g, "e")).toBe(true);
    untilTurn(g, 13);
    expect(canPlay(g, "a")).toBe(true);
  });
  it("forbids them also through an effect, and also when no DON!! stands up", () => {
    const g = set({ hand: [K, "four:OP13-089", "a:FIX-001"], stage: "OP13-099" });
    play(g, "k");
    decline(g);
    expect(canPlay(g, "a")).toBe(false);
    if (canActivate(g, "stage")) activate(g, "stage");
    finishYes(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("K.O.'d, rests a Leader, a Character, a Stage or a DON!!", () => {
    const foe = { mine: [K], theirs: ["a:FIX-001", "b:FIX-001!"], foeStage: "OP05-117" };
    const g = slain("k", foe);
    for (const id of ["a", FOE]) expect(tails(g)).toContain(id);
    expect(tails(g)).not.toContain("b");
    expect(offers(g).join(" ")).toMatch(/don-/);
    expect(offers(g).join(" ")).toMatch(/stage/i);
    pick(g, "a");
    expect(isTired(g, "a", "p2")).toBe(true);
    const h = slain("k", foe);
    take(h, offers(h).find((o) => /don-/.test(o))!);
    expect([active(h, "p2"), rested(h, "p2")]).toEqual([5, 5]);
  });
  it("K.O.'d, may rest nothing; returned to the hand, does nothing", () => {
    const g = slain("k", { mine: [K], theirs: ["a:FIX-001"] });
    decline(g);
    expect(isTired(g, "a", "p2")).toBe(false);
    const h = slain("k", { mine: [K], foeHand: [BOUNCE6] });
    expect(hand(h, "p1")).toEqual(["k"]);
    expect(h.player).toBe("p2");
  });
});

describe("OP15-013 Pincers", () => {
  const ready = (amount: number, t: Table = {}) => weaken(set({ hand: ["c:OP15-013"], don: { active: 2 }, ...t }), amount);
  it("costs 2 with a Leader at 0 power or below", () => {
    const g = ready(-5000);
    play(g, "c");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 2]);
    expect(cost(g.state, "p1", "c")).toBe(4);
    expect(canPlay(ready(-7000), "c")).toBe(true);
    expect(canPlay(ready(-5000, { don: { active: 1 } }), "c")).toBe(false);
  });
  it("costs 4 with a Leader at 1000, given DON!! included", () => {
    expect(canPlay(ready(-4000), "c")).toBe(false);
    expect(canPlay(ready(-5000, { don: { active: 2, leader: 1 } }), "c")).toBe(false);
    expect(canPlay(ready(0, { don: { active: 3 } }), "c")).toBe(false);
    const g = ready(0, { don: { active: 4 } });
    play(g, "c");
    expect(active(g, "p1")).toBe(0);
  });
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["c:OP15-013"] }), "c")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: ["c:OP15-013!"] }), "c")).toBe(false);
  });
});

describe("OP15-117 Heso!!", () => {
  const E = "e:OP15-117";
  it("draws, then gives a rested DON!! to a Sky Island card", () => {
    const g = set({ lead: SKY, hand: [E], mine: ["s:OP05-110", "a:FIX-001"], don: { active: 1 } });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(sorted([ME, "s"]));
    pick(g, "s");
    expect(given(g, "s")).toBe(1);
    expect(rested(g, "p1")).toBe(0);
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("may give nothing", () => {
    const g = set({ lead: SKY, hand: [E] });
    play(g, "e");
    decline(g);
    expect(rested(g, "p1")).toBe(1);
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("only draws without a Sky Island card", () => {
    const g = set({ hand: [E], mine: ["a:FIX-001"] });
    play(g, "e");
    expect(targets(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(rested(g, "p1")).toBe(1);
  });
  it("[Trigger] draws two under a Sky Island Leader", () => {
    const g = hit("OP15-117", { lead: SKY });
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    const h = hit("OP15-117");
    if (canTrigger(h)) trigger(h);
    expect(hand(h, "p1").filter((c) => c !== "t")).toEqual([]);
  });
});

describe("OP16-115 Black Vortex", () => {
  const E = "e:OP16-115";
  const bin = ["old:OP16-115", "black:OP09-097", "pi:OP16-102", "ev:OP06-097", "no:FIX-001"];
  it("brings back a card with a [Trigger], never one of its own name", () => {
    const g = set({ lead: TEACH, hand: [E], trash: bin });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["ev", "pi"]);
    pick(g, "ev");
    expect(hand(g, "p1")).toEqual(["ev"]);
  });
  it("may bring back none", () => {
    const g = set({ lead: TEACH, hand: [E], trash: bin });
    play(g, "e");
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("does nothing under another Leader", () => {
    const g = set({ hand: [E], trash: bin });
    play(g, "e");
    finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("[Trigger] negates an opposing Character for the turn", () => {
    const g = hit("OP16-115", { theirs: ["gold:OP18-086"], mine: ["mine:OP18-086"] });
    expect(cost(g.state, "p2", "gold")).toBe(15);
    expect(triggerTargets(g).filter((o) => o !== "done")).toEqual(sorted(["gold", FOE]));
    triggerOn(g, "gold");
    expect(cost(g.state, "p2", "gold")).toBe(3);
    untilTurn(g, 13);
    expect(cost(g.state, "p2", "gold")).toBe(15);
  });
  it("[Trigger] negates the opposing Leader too", () => {
    const t = { foe: "OP05-041", foeHand: ["x:FIX-001"] };
    const g = hit("OP16-115", t);
    triggerTargets(g);
    triggerOn(g, FOE);
    settle(g);
    expect(canActivate(g, FOE)).toBe(false);
    const h = hit("OP16-115", t);
    settle(h);
    expect(canActivate(h, FOE)).toBe(true);
  });
});

describe("OP17-077 Kundali Dragon Swarm", () => {
  const H = ["e:OP17-077", "a:FIX-001", "b:FIX-001", "c:FIX-001"];
  const ready = (t: Table = {}) => set({ lead: BEASTS, hand: H, don: { active: 4 }, ...t });
  it("rests three DON!! and trashes two cards for three rested DON!!", () => {
    const g = ready();
    play(g, "e");
    accept(g);
    choose(g, "a", "b");
    mostDon(g);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "b", "e"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 7]);
  });
  it("can add fewer", () => {
    const g = ready();
    play(g, "e");
    accept(g);
    choose(g, "a", "b");
    const word = offers(g).find((o) => o.endsWith("-1"))!;
    take(g, word);
    expect(don(g)).toBe(5);
  });
  it("can be refused", () => {
    const g = ready();
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["a", "b", "c"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
  });
  it("cannot be paid with two active DON!!", () => {
    const g = ready({ don: { active: 3, rested: 1 } });
    play(g, "e");
    finishYes(g);
    expect(hand(g, "p1")).toEqual(["a", "b", "c"]);
    expect([active(g, "p1"), rested(g, "p1"), don(g)]).toEqual([2, 2, 4]);
  });
  it("cannot be paid with one card in hand", () => {
    const g = ready({ hand: H.slice(0, 2) });
    play(g, "e");
    finishYes(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect([active(g, "p1"), rested(g, "p1"), don(g)]).toEqual([3, 1, 4]);
  });
  it("adds nothing under another Leader", () => {
    const g = ready({ lead: "FIX-LEADER-R" });
    play(g, "e");
    finishYes(g);
    expect(don(g)).toBe(4);
  });
  it("[Counter] returns a DON!! for 4000 to the Leader, for the battle, under any Leader", () => {
    const g = set({ turn: "p2", hand: H, don: { active: 2 }, mine: ["m:FIX-001"] });
    counter(g, "e");
    accept(g);
    finishDon(g);
    expect(defense(g)).toBe(9000);
    expect(don(g)).toBe(1);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] can return the very DON!! rested to pay for it", () => {
    const g = set({ turn: "p2", hand: H, don: { active: 1 } });
    counter(g, "e");
    accept(g);
    finishDon(g);
    expect(defense(g)).toBe(9000);
    expect(don(g)).toBe(0);
  });
});

describe("P-096 Girl", () => {
  const G = "g:P-096";
  it("draws one and trashes one, any card of the hand", () => {
    const g = set({ hand: [G, "a:FIX-001"] });
    play(g, "g");
    expect(targets(g)).toEqual(sorted(["a", top()]));
    take(g, top());
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual([top()]);
  });
  it("gives a rested DON!! to a Nami only, once per turn", () => {
    const g = set({ mine: [G, "n:OP10-013", "a:FIX-001"], don: { active: 3, rested: 2 } });
    activate(g, "g");
    expect(targets(g).filter((o) => o !== "n")).toEqual([]);
    finishYes(g);
    expect(given(g, "n")).toBe(1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
    expect(isTired(g, "g")).toBe(false);
    expect(canActivate(g, "g")).toBe(false);
  });
  it("reaches a Nami Leader, and may give nothing", () => {
    const t = { lead: "OP11-041", mine: [G, "n:OP10-013"], don: { rested: 2 } };
    const g = set(t);
    activate(g, "g");
    expect(cardsOffered(g)).toEqual(sorted(["n", ME]));
    take(g, ME);
    expect(leaderDon(g)).toBe(1);
    const h = set(t);
    activate(h, "g");
    decline(h);
    expect(rested(h, "p1")).toBe(2);
  });
  it("never gives an active DON!!", () => {
    const g = set({ mine: [G, "n:OP10-013"], don: { active: 3 } });
    if (canActivate(g, "g")) activate(g, "g");
    finishYes(g);
    expect(given(g, "n")).toBe(0);
  });
});

describe("P-101 Tony Tony.Chopper", () => {
  it("blocks, unless rested", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["c:P-101"] }), "c")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: ["c:P-101!"] }), "c")).toBe(false);
  });
  it("gives a rested DON!! to the Leader when played", () => {
    const g = set({ hand: ["c:P-101"], mine: ["a:FIX-001"] });
    play(g, "c");
    expect(offers(g)).not.toContain("a");
    finishYes(g);
    expect(leaderDon(g)).toBe(1);
    expect(rested(g, "p1")).toBe(3);
  });
  it("lets the player give none", () => {
    const g = set({ hand: ["c:P-101"] });
    play(g, "c");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(leaderDon(g)).toBe(0);
  });
});

describe("ST13-015 Monkey.D.Luffy", () => {
  const ready = (n: number) => set({ mine: ["l:ST13-015"], life: n });
  it("gains 2000 and trades the top Life card for a card, once per turn", () => {
    const g = ready(2);
    activate(g, "l");
    expect(pw(g, "l")).toBe(8000);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(trash(g, "p1")).toEqual(["p1-l-1"]);
    expect(life(g, "p1")).toEqual(["p1-l-2"]);
    expect(isTired(g, "l")).toBe(false);
    expect(canActivate(g, "l")).toBe(false);
  });
  it("works down to no Life, where it gains only the power", () => {
    const g = ready(1);
    activate(g, "l");
    expect(life(g, "p1")).toEqual([]);
    const h = ready(0);
    activate(h, "l");
    expect(pw(h, "l")).toBe(8000);
    expect(hand(h, "p1")).toEqual([]);
  });
  it("keeps the power through the opposing turn, until its own begins", () => {
    const g = ready(2);
    activate(g, "l");
    untilTurn(g, 12);
    expect(pw(g, "l")).toBe(8000);
    untilTurn(g, 13);
    expect(pw(g, "l")).toBe(6000);
    expect(canActivate(g, "l")).toBe(true);
  });
  it("does not use the [Trigger] of the trashed card", () => {
    const g = set({ mine: ["l:ST13-015"], life: ["t:OP06-097"] });
    activate(g, "l");
    expect(canTrigger(g)).toBe(false);
    expect(hand(g, "p1")).toEqual([top()]);
  });
});

describe("ST24-004 Law & Bepo", () => {
  const L = "l:ST24-004";
  it("rests a Character that stays rested in the next Refresh Phase only", () => {
    const g = set({ hand: [L], theirs: ["a:FIX-001", "b:FIX-001"] });
    play(g, "l");
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(isTired(g, "a", "p2")).toBe(true);
    expect(isTired(g, "b", "p2")).toBe(false);
    expect(pw(g, ME)).toBe(5000);
    untilTurn(g, 12);
    expect(isTired(g, "a", "p2")).toBe(true);
    untilTurn(g, 14);
    expect(isTired(g, "a", "p2")).toBe(false);
  });
  it("gives the Leader 2000 to the end of the opposing turn when two are rested", () => {
    const g = set({ hand: [L], theirs: ["a:FIX-001", "b:FIX-001!"] });
    play(g, "l");
    take(g, "a");
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 12);
    expect(isTired(g, "a", "p2")).toBe(true);
    expect(isTired(g, "b", "p2")).toBe(false);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("FAQ: works on one of two already rested, holding it", () => {
    const g = set({ hand: [L], theirs: ["a:FIX-001!", "b:FIX-001!"] });
    play(g, "l");
    take(g, "b");
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 12);
    expect(isTired(g, "a", "p2")).toBe(false);
    expect(isTired(g, "b", "p2")).toBe(true);
  });
  it("gives the power even when nobody is chosen", () => {
    const g = set({ hand: [L], theirs: ["a:FIX-001!", "b:FIX-001!"] });
    play(g, "l");
    decline(g);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 12);
    expect(isTired(g, "b", "p2")).toBe(false);
  });
  it("gives nothing with a single rested Character", () => {
    const g = set({ hand: [L], theirs: ["a:FIX-001!"], mine: ["m:FIX-001!", "n:FIX-001!"] });
    play(g, "l");
    choose(g, "a");
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("EB01-002 Izo", () => {
  const I = "i:EB01-002";
  it("gives a rested DON!! to the Leader or any own Character, or to nobody", () => {
    const g = set({ hand: [I], mine: ["a:FIX-001"], don: { active: 5 } });
    play(g, "i");
    expect(cardsOffered(g)).toEqual(sorted(["a", "i", ME]));
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(given(g, "a")).toBe(1);
    expect(rested(g, "p1")).toBe(4);
  });
  const ready = (t: Table = {}) =>
    set({ turn: "p2", lead: WANO, mine: [I], theirs: ["a:FIX-001"], hand: ["x:FIX-001", "y:FIX-001"], ...t });
  it("trashes a card to take 2000 from a Leader or Character for the turn", () => {
    const g = ready();
    attack(g, FOE, ME);
    yes(g, "x");
    expect(cardsOffered(g)).toEqual(sorted(["a", FOE]));
    expect(canDecline(g)).toBe(true);
    take(g, FOE);
    expect(pw(g, FOE, "p2")).toBe(3000);
    expect(trash(g, "p1")).toEqual(["x"]);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, FOE, "p2")).toBe(3000);
    untilTurn(g, 13);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("is asked once per turn, also after another attack", () => {
    const g = ready();
    attack(g, FOE, ME);
    yes(g, "x", "a");
    settle(g);
    attack(g, "a", ME);
    expect(offers(g)).toEqual([]);
    settle(g);
    expect(hand(g, "p1")).toContain("y");
  });
  it("can be refused, and kept for the next attack", () => {
    const g = ready();
    attack(g, FOE, ME);
    decline(g);
    expect(hand(g, "p1")).toEqual(["x", "y"]);
    settle(g);
    attack(g, "a", ME);
    expect(canDecline(g)).toBe(true);
  });
  it("works under a Whitebeard Pirates Leader, does nothing under another", () => {
    const g = ready({ lead: "OP08-002" });
    attack(g, FOE, ME);
    yes(g, "x", FOE);
    expect(pw(g, FOE, "p2")).toBe(3000);
    const h = ready({ lead: "FIX-LEADER-R" });
    attack(h, FOE, ME);
    if (offers(h).length > 0) finishYes(h);
    expect(pw(h, FOE, "p2")).toBe(5000);
  });
  it("cannot be paid with an empty hand", () => {
    const g = ready({ hand: [] });
    attack(g, FOE, ME);
    finishYes(g);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
});

describe("EB02-036 Nico Robin", () => {
  const R = "r:EB02-036";
  const three = ["s:ST21-003", "e:OP12-059", "a:FIX-001", "s4:ST21-003"];
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [R] }), "r")).toBe(true);
  });
  it("K.O.'d, returns a DON!! to take a Straw Hat card of three", () => {
    const g = slain("r", { mine: [R], top: three, don: { active: 3 } });
    accept(g);
    finishDon(g);
    expect(cardsOffered(g)).toEqual(["e", "s"]);
    pick(g, "e");
    finish(g);
    expect(hand(g, "p1")).toEqual(["e"]);
    expect(don(g)).toBe(2);
    expect(sorted(bottom(g, 2))).toEqual(["a", "s"]);
    expect(deck(g, "p1")[0]).toBe("s4");
  });
  it("can be refused, or take nothing", () => {
    const g = slain("r", { mine: [R], top: three, don: { active: 3 } });
    decline(g);
    expect(don(g)).toBe(3);
    expect(deck(g, "p1")[0]).toBe("s");
    const h = slain("r", { mine: [R], top: three, don: { active: 3 } });
    accept(h);
    finishDon(h);
    decline(h);
    finish(h);
    expect(hand(h, "p1")).toEqual([]);
    expect(sorted(bottom(h, 3))).toEqual(["a", "e", "s"]);
  });
  it("cannot be paid without DON!!", () => {
    const g = slain("r", { mine: [R], top: three, don: {} });
    if (g.player === "p1") finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("s");
  });
});

describe("EB02-054 Sanji", () => {
  const S = "s:EB02-054";
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [S] }), "s")).toBe(true);
  });
  it("with two Life draws two and trashes one", () => {
    const g = set({ hand: [S, "a:FIX-001"], life: 2 });
    play(g, "s");
    expect(targets(g)).toEqual(sorted(["a", top(1), top(2)]));
    expect(canDecline(g)).toBe(false);
    take(g, "a");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
  it("with three Life does nothing", () => {
    const g = set({ hand: [S, "a:FIX-001"], life: 3 });
    play(g, "s");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
});

describe("EB03-059 S-Snake", () => {
  const S = "s:EB03-059";
  const H = [S, "t1:OP07-104", "ev:OP06-097", "no:FIX-001"];
  it("puts a Character with a [Trigger] face-up on top of the Life", () => {
    const g = set({ lead: EGG, hand: H, life: 2 });
    play(g, "s");
    expect(cardsOffered(g)).toEqual(["t1"]);
    expect(canDecline(g)).toBe(true);
    take(g, "t1");
    expect(life(g, "p1")).toEqual(["t1", "p1-l-1", "p1-l-2"]);
    expect(faceUp(g)).toEqual(["t1"]);
    expect(hand(g, "p1")).toEqual(["ev", "no"]);
  });
  it("does nothing with one Life, or under another Leader", () => {
    for (const t of [{ lead: EGG, life: 1 }, { life: 3 }]) {
      const g = set({ hand: H, ...t });
      play(g, "s");
      expect(offers(g)).toEqual([]);
      expect(hand(g, "p1")).toContain("t1");
    }
  });
  it("[Trigger] stops a Character of cost 6 or less from attacking, for the turn", () => {
    const g = hit("EB03-059", { theirs: ["six:OP10-105", "one:FIX-001", "seven:OP08-065", "luffy:P-022"] });
    expect(triggerTargets(g).filter((o) => o !== "done")).toEqual(["one", "six"]);
    triggerOn(g, "six");
    settle(g);
    expect(canAttack(g, "six")).toBe(false);
    expect(canAttack(g, "one")).toBe(true);
    expect(canAttack(g, "luffy")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "six")).toBe(true);
  });
  it("[Trigger] may stop nobody", () => {
    const g = hit("EB03-059", { theirs: ["one:FIX-001"] });
    if (canTrigger(g) && triggerTargets(g).includes("one")) decline(g);
    settle(g);
    expect(canAttack(g, "one")).toBe(true);
  });
});

describe("EB04-052 Sanji", () => {
  const S = "s:EB04-052";
  it("attacking, takes the power of the opposing Leader as its base, for the turn", () => {
    const g = set({ foe: "OP11-040", mine: [S], don: { on: { s: 1 } } });
    attack(g, "s", FOE);
    expect(pw(g, "s")).toBe(7000);
    settle(g);
    expect(pw(g, "s")).toBe(7000);
    untilTurn(g, 12);
    expect(pw(g, "s")).toBe(4000);
  });
  it("keeps what was added to it, and copies a lowered Leader", () => {
    const g = weaken(set({ mine: [S] }), -2000, "p2");
    attack(g, "s", FOE);
    expect(pw(g, "s")).toBe(3000);
  });
  const H = ["six:ST29-010", "seven:ST29-006", "red:FIX-001", "ev:OP15-117"];
  it("K.O.'d with two Life, plays a yellow Character of up to 6000", () => {
    const g = slain("s", { mine: [S], hand: H, life: 2 });
    expect(cardsOffered(g)).toEqual(["six"]);
    expect(canDecline(g)).toBe(true);
    take(g, "six");
    expect(board(g, "p1")).toEqual(["six"]);
    expect(active(g, "p1")).toBe(10);
  });
  it("K.O.'d with three Life, plays nobody", () => {
    const g = slain("s", { mine: [S], hand: H, life: 3 });
    expect(g.player).toBe("p2");
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP05-105 Satori", () => {
  it("[Trigger] is played for a card of the hand", () => {
    const g = hit("OP05-105", { hand: ["x:FIX-001", "y:FIX-001"] });
    trigger(g);
    yes(g, "x");
    expect(cardsOnField(g)).toEqual(["OP05-105"]);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(active(g, "p1")).toBe(10);
  });
  it("[Trigger] can be refused: the card goes to the hand", () => {
    const g = hit("OP05-105", { hand: ["x:FIX-001"] });
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(sorted(hand(g, "p1"))).toEqual(["t", "x"]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("[Trigger] cannot be paid with an empty hand", () => {
    const g = hit("OP05-105");
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("played from the hand asks nothing", () => {
    const g = set({ hand: ["s:OP05-105", "x:FIX-001"] });
    play(g, "s");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["x"]);
  });
});

describe("OP06-107 Kouzuki Momonosuke", () => {
  const M = "m:OP06-107";
  const field = ["w:OP12-023", "a:FIX-001", "old:OP10-028"];
  const toLife = (where: RegExp) => {
    const g = set({ hand: [M], mine: field, life: 2 });
    play(g, "m");
    const first = offers(g);
    expect(first.some((o) => /(^|:)(a|old|m)($|:)/.test(o))).toBe(false);
    take(g, first.find((o) => /(^|:)w($|:)/.test(o) && (where.test(o) || !/top|bottom/.test(o)))!);
    if (offers(g).length > 0) take(g, offers(g).find((o) => where.test(o))!);
    return g;
  };
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [M] }), "m")).toBe(true);
  });
  it("puts another Land of Wano Character on top of the Life, face-up", () => {
    const g = toLife(/top/);
    expect(life(g, "p1")).toEqual(["w", "p1-l-1", "p1-l-2"]);
    expect(faceUp(g)).toEqual(["w"]);
    expect(sorted(board(g, "p1"))).toEqual(["a", "m", "old"]);
  });
  it("or at the bottom of the Life, face-up", () => {
    const g = toLife(/bottom/);
    expect(life(g, "p1")).toEqual(["p1-l-1", "p1-l-2", "w"]);
    expect(faceUp(g)).toEqual(["w"]);
  });
  it("may move nobody, and never an opposing Character", () => {
    const g = set({ hand: [M], mine: ["w:OP12-023"], theirs: ["foe:OP12-023"] });
    play(g, "m");
    expect(offers(g).join(" ")).not.toContain("foe");
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
    const h = set({ hand: [M], mine: ["a:FIX-001"], theirs: ["foe:OP12-023"] });
    play(h, "m");
    finishYes(h);
    expect(sorted(board(h, "p1"))).toEqual(["a", "m"]);
    expect(life(h, "p1")).toHaveLength(3);
  });
});

describe("OP06-118 Roronoa Zoro", () => {
  const Z = "z:OP06-118";
  it("attacking, rests a DON!! to stand up, once per turn", () => {
    const g = set({ mine: [Z], don: { active: 3 } });
    attack(g, "z", FOE);
    accept(g);
    expect(isTired(g, "z")).toBe(false);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
    settle(g);
    attack(g, "z", FOE);
    expect(offers(g)).toEqual([]);
    expect(isTired(g, "z")).toBe(true);
  });
  it("can be refused, and still used at the second attack", () => {
    const g = set({ mine: [Z], don: { active: 3 } });
    attack(g, "z", FOE);
    decline(g);
    expect(isTired(g, "z")).toBe(true);
    expect(active(g, "p1")).toBe(3);
    settle(g);
    activate(g, "z");
    accept(g);
    expect(isTired(g, "z")).toBe(false);
    expect(active(g, "p1")).toBe(1);
    expect(canActivate(g, "z")).toBe(false);
    attack(g, "z", FOE);
    accept(g);
    expect(isTired(g, "z")).toBe(false);
    expect(active(g, "p1")).toBe(0);
  });
  it("cannot be paid: no DON!! attacking, one in the main phase", () => {
    const g = set({ mine: [Z], don: { rested: 3 } });
    attack(g, "z", FOE);
    if (g.player === "p1") finishYes(g);
    expect(isTired(g, "z")).toBe(true);
    expect(canActivate(set({ mine: ["z:OP06-118!"], don: { active: 1 } }), "z")).toBe(false);
    expect(canActivate(set({ mine: ["z:OP06-118!"], don: { active: 2 } }), "z")).toBe(true);
  });
  it("stood up in the turn it is played, still cannot attack", () => {
    const g = set({ mine: ["z:OP06-118*!"], don: { active: 2 } });
    activate(g, "z");
    accept(g);
    expect(isTired(g, "z")).toBe(false);
    expect(canAttack(g, "z")).toBe(false);
  });
});

describe("OP07-119 Portgas.D.Ace", () => {
  const A = "a:OP07-119";
  it("adds the top card to the Life and with two Life can attack at once", () => {
    const g = set({ hand: [A], life: 1 });
    play(g, "a");
    finishYes(g);
    expect(life(g, "p1")).toEqual([top(), "p1-l-1"]);
    expect(faceUp(g)).toEqual([]);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("counts after adding: three Life give no [Rush]", () => {
    const g = set({ hand: [A], life: 2 });
    play(g, "a");
    finishYes(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(canAttack(g, "a")).toBe(false);
  });
  it("FAQ: can add none and still attack with two Life", () => {
    const g = set({ hand: [A], life: 2 });
    play(g, "a");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toHaveLength(2);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("adding none with three Life, does not attack", () => {
    const g = set({ hand: [A], life: 3 });
    play(g, "a");
    decline(g);
    expect(canAttack(g, "a")).toBe(false);
  });
});

describe("OP09-104 Sabo", () => {
  const S = "s:OP09-104";
  const H = [S, "r:OP09-113", "e:FIX-001"];
  it("puts a Revolutionary Character on the Life, then takes one end to the hand", () => {
    const g = set({ hand: H, life: 2 });
    play(g, "s");
    expect(cardsOffered(g)).toEqual(["r"]);
    pick(g, "r");
    expect(life(g, "p1")).toEqual(["r", "p1-l-1", "p1-l-2"]);
    expect(faceUp(g)).toEqual(["r"]);
    expect(canDecline(g)).toBe(false);
    take(g, offers(g).find((o) => /bottom|l-2/.test(o))!);
    expect(life(g, "p1")).toEqual(["r", "p1-l-1"]);
    expect(sorted(hand(g, "p1"))).toEqual(["e", "p1-l-2"]);
  });
  it("can take back the top one", () => {
    const g = set({ hand: H, life: 1 });
    play(g, "s");
    pick(g, "r");
    take(g, offers(g).find((o) => /top|^r$/.test(o))!);
    expect(life(g, "p1")).toEqual(["p1-l-1"]);
    expect(sorted(hand(g, "p1"))).toEqual(["e", "r"]);
  });
  it("FAQ: adding none, still must take one with two Life", () => {
    const g = set({ hand: H, life: 2 });
    play(g, "s");
    decline(g);
    expect(canDecline(g)).toBe(false);
    take(g, offers(g).find((o) => /top|l-1/.test(o))!);
    expect(life(g, "p1")).toEqual(["p1-l-2"]);
    expect(hand(g, "p1")).toHaveLength(3);
  });
  it("takes nothing when the Life is one after that", () => {
    const g = set({ hand: H, life: 1 });
    play(g, "s");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(1);
    const h = set({ hand: H, life: 0 });
    play(h, "s");
    pick(h, "r");
    expect(offers(h)).toEqual([]);
    expect(life(h, "p1")).toEqual(["r"]);
  });
  it("[Trigger] draws two under a multicolored Leader only", () => {
    const g = hit("OP09-104", { lead: MULTI });
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    const h = hit("OP09-104");
    if (canTrigger(h)) trigger(h);
    expect(hand(h, "p1").filter((c) => c !== "t")).toEqual([]);
  });
});

describe("OP11-060 Let's Crash This Wedding!!!", () => {
  const E = "e:OP11-060";
  const five = ["same:OP11-060", "s:ST21-003", "ev:OP12-059", "a:FIX-001", "b:FIX-002"];
  it("takes any other Straw Hat card of five, under a multicolored Leader", () => {
    const g = set({ lead: MULTI, hand: [E], top: [...five, "six:ST21-003"] });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["ev", "s"]);
    pick(g, "ev");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    finish(g);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(sorted(bottom(g, 4))).toEqual(["a", "b", "s", "same"]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("may take none", () => {
    const g = set({ lead: MULTI, hand: [E], top: five });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "b", "ev", "s", "same"]);
  });
  it("does nothing under a Leader of one color", () => {
    const g = set({ hand: [E], top: five });
    play(g, "e");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1").slice(0, 5)).toEqual(["same", "s", "ev", "a", "b"]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("OP11-060", { lead: MULTI, top: five });
    trigger(g);
    pick(g, "s");
    finish(g);
    expect(hand(g, "p1")).toEqual(["s"]);
  });
});

describe("OP11-074 Streusen", () => {
  const S = "s:OP11-074";
  const ready = (t: Table = {}) => {
    const { don: d = { active: 2 }, ...rest } = t;
    const b = set({ mine: [S], theirs: ["four:OP07-027", "five:OP12-076", "one:FIX-001"], don: d, ...rest });
    return b;
  };
  const guess = (g: Game, n: number) => {
    activate(g, "s");
    accept(g);
    finishDon(g);
    accept(g);
    take(g, offers(g).find((o) => new RegExp(`(^|\\D)${n}$`).test(o))!);
  };
  it("naming the right cost, rests a Character of cost 4 or less", () => {
    const g = ready();
    guess(g, 1);
    expect(cardsOffered(g)).toEqual(["four", "one"]);
    expect(canDecline(g)).toBe(true);
    take(g, "four");
    expect(isTired(g, "four", "p2")).toBe(true);
    expect(isTired(g, "s")).toBe(true);
    expect(don(g)).toBe(1);
    expect(deck(g, "p2")).toHaveLength(20);
    expect(deck(g, "p2")[0]).toBe("p2-deck-1");
  });
  it("naming a wrong cost, rests nobody but has paid", () => {
    const g = ready();
    guess(g, 2);
    expect(offers(g)).toEqual([]);
    expect(isTired(g, "four", "p2")).toBe(false);
    expect(isTired(g, "s")).toBe(true);
    expect(don(g)).toBe(1);
    expect(deck(g, "p2")[0]).toBe("p2-deck-1");
  });
  it("cannot be used rested or without DON!!", () => {
    expect(canActivate(ready({ mine: ["s:OP11-074!"] }), "s")).toBe(false);
    expect(canActivate(ready({ don: {} }), "s")).toBe(false);
    expect(canActivate(ready({ don: { rested: 1 } }), "s")).toBe(true);
  });
  it("can name a cost from 0 up to 10", () => {
    const g = ready();
    activate(g, "s");
    accept(g);
    finishDon(g);
    accept(g);
    for (const n of [0, 5, 10]) expect(offers(g).some((o) => new RegExp(`(^|\\D)${n}$`).test(o))).toBe(true);
  });
});

describe("OP12-059 Concasser", () => {
  const E = "e:OP12-059";
  const SANJI = "OP12-041";
  it("draws under Sanji, and under a Leader that is not him does not", () => {
    const g = set({ lead: SANJI, hand: [E] });
    play(g, "e");
    expect(hand(g, "p1")).toEqual([top()]);
    const h = set({ hand: [E] });
    if (canPlay(h, "e")) play(h, "e");
    expect(hand(h, "p1").filter((c) => c !== "e")).toEqual([]);
  });
  it("FAQ: three Events in the trash and itself give 4000 for the battle, under any Leader", () => {
    const g = set({ turn: "p2", hand: [E], trash: same(3, "o", "OP15-117"), mine: ["a:FIX-001!"] });
    counter(g, "e");
    expect(targets(g).filter((o) => o !== ME)).toEqual([]);
    finishYes(g);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("gives nothing with two other Events, whatever else is there", () => {
    const g = set({ turn: "p2", hand: [E], trash: [...same(2, "o", "OP15-117"), ...same(5)] });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP13-057 If I Bowed Down to Power, What's the Point in Living?", () => {
  const E = "e:OP13-057";
  const ready = (t: Table = {}) =>
    set({ hand: [E], life: 1, don: { active: 2 }, mine: ["a:FIX-002"], theirs: ["b:ST22-009"], ...t });
  it("rests a DON!!: with one Life the Leader cannot be blocked, others can", () => {
    const g = ready();
    play(g, "e");
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 2]);
    attack(g, ME, FOE);
    expect(canBlock(g, "b")).toBe(false);
    settle(g);
    attack(g, "a", FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("lasts for that turn only", () => {
    const g = ready();
    play(g, "e");
    accept(g);
    untilTurn(g, 13);
    attack(g, ME, FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("does nothing with two Life, refused, or without a DON!! to rest", () => {
    const two = ready({ life: 2 });
    play(two, "e");
    finishYes(two);
    attack(two, ME, FOE);
    expect(canBlock(two, "b")).toBe(true);
    const no = ready();
    play(no, "e");
    decline(no);
    expect(active(no, "p1")).toBe(1);
    attack(no, ME, FOE);
    expect(canBlock(no, "b")).toBe(true);
    const poor = ready({ don: { active: 1 } });
    play(poor, "e");
    finishYes(poor);
    attack(poor, ME, FOE);
    expect(canBlock(poor, "b")).toBe(true);
  });
  it("[Counter] gives the Leader 3000 for the battle, at any Life", () => {
    const g = set({ turn: "p2", hand: [E], mine: ["a:FIX-001!"] });
    counter(g, "e");
    expect(targets(g)).toEqual([]);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    const h = set({ turn: "p2", hand: [E], mine: ["a:FIX-001!"] });
    counter(h, "e", "a");
    finishYes(h);
    expect(defense(h)).toBe(2000);
    expect(pw(h, ME)).toBe(8000);
  });
});

describe("OP13-104 Kouzuki Hiyori", () => {
  const K = "k:OP13-104";
  const H = ["x:FIX-001", "y:FIX-001"];
  it("blocks and has no power", () => {
    const g = set({ turn: "p2", mine: [K] });
    expect(pw(g, "k")).toBe(0);
    expect(blocksFor(g, "k")).toBe(true);
  });
  it("K.O.'d, trades a card for a Life card under a multicolored Leader", () => {
    const g = slain("k", { lead: MULTI, mine: [K], hand: H, life: 1 });
    yes(g, "x");
    finishYes(g);
    expect(life(g, "p1")).toEqual([top(), "p1-l-1"]);
    expect(faceUp(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["y"]);
  });
  it("can be refused", () => {
    const g = slain("k", { lead: MULTI, mine: [K], hand: H, life: 1 });
    decline(g);
    expect(life(g, "p1")).toHaveLength(1);
    expect(hand(g, "p1")).toEqual(["x", "y"]);
  });
  it("having trashed, lets the player add none", () => {
    const g = slain("k", { lead: MULTI, mine: [K], hand: H, life: 1 });
    yes(g, "x");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toHaveLength(1);
  });
  it("adds nothing with an empty hand, or under a Leader of one color", () => {
    for (const t of [{ lead: MULTI }, { hand: H }]) {
      const g = slain("k", { mine: [K], life: 1, ...t });
      if (g.player === "p1") finishYes(g);
      expect(life(g, "p1")).toHaveLength(1);
    }
  });
});

describe("OP14-047 Shirahoshi", () => {
  const S = "s:OP14-047";
  const H = [S, "fish:OP05-012", "mer:EB05-012", "dear:OP07-027", "island:OP11-032", "a:FIX-001"];
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [S] }), "s")).toBe(true);
  });
  it("draws, then plays a Fish-Man or Merfolk of cost 3 or less", () => {
    const g = set({ hand: H });
    play(g, "s");
    expect(hand(g, "p1")).toContain(top());
    expect(cardsOffered(g)).toEqual(["fish", "mer"]);
    take(g, "fish");
    expect(sorted(board(g, "p1"))).toEqual(["fish", "s"]);
    expect(active(g, "p1")).toBe(6);
  });
  it("can play the card just drawn, or nobody", () => {
    const g = set({ hand: [S], top: ["f:OP05-012"] });
    play(g, "s");
    expect(canDecline(g)).toBe(true);
    take(g, "f");
    expect(sorted(board(g, "p1"))).toEqual(["f", "s"]);
    const h = set({ hand: H });
    play(h, "s");
    decline(h);
    expect(board(h, "p1")).toEqual(["s"]);
    expect(hand(h, "p1")).toHaveLength(6);
  });
});

describe("OP16-107 Jesus Burgess", () => {
  const J = "j:OP16-107";
  it("K.O.'d, sends the top opposing Life card to its owner's hand", () => {
    const g = slain("j", { mine: [J], foeLife: 2 });
    if (g.player === "p1") finishYes(g);
    expect(life(g, "p2")).toEqual(["p2-l-2"]);
    expect(hand(g, "p2")).toEqual(["p2-l-1"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("lets its player leave that Life alone", () => {
    const g = slain("j", { mine: [J], foeLife: 2 });
    expect(g.player).toBe("p1");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p2")).toHaveLength(2);
  });
  it("[Trigger] is played for a card of the hand", () => {
    const g = hit("OP16-107", { hand: ["x:FIX-001"] });
    trigger(g);
    yes(g, "x");
    expect(cardsOnField(g)).toEqual(["OP16-107"]);
    expect(trash(g, "p1")).toEqual(["x"]);
  });
  it("FAQ: [Trigger] cannot be paid with an empty hand", () => {
    const g = hit("OP16-107");
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
    expect(don(g)).toBe(10);
  });
});

describe("OP17-067 Kurozumi Kanjuro", () => {
  const K = "k:OP17-067";
  const ready = (t: Table = {}) =>
    set({ hand: [K], mine: ["ten:P-041"], theirs: ["a:FIX-001", "b:OP08-065"], don: { active: 4 }, ...t });
  it("returns a DON!! to rest a Character of any cost, with a cost of 10 beside it", () => {
    const g = ready();
    play(g, "k");
    accept(g);
    finishDon(g);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect(isTired(g, "b", "p2")).toBe(true);
    expect(don(g)).toBe(3);
  });
  it("can be refused", () => {
    const g = ready();
    play(g, "k");
    decline(g);
    finish(g);
    expect(don(g)).toBe(4);
    expect(isTired(g, "b", "p2")).toBe(false);
  });
  it("rests nobody without such a Character of its own", () => {
    for (const t of [{ mine: ["eight:OP05-044"] }, { mine: [], theirs: ["a:FIX-001", "b:P-041"] }]) {
      const g = ready(t);
      play(g, "k");
      accept(g);
      finishDon(g);
      expect(cardsOffered(g)).toEqual([]);
      expect(isTired(g, "a", "p2")).toBe(false);
      expect(isTired(g, "b", "p2")).toBe(false);
    }
  });
  it("counts the current cost, not the base one", () => {
    const g = ready({ mine: ["gold:OP18-086"] });
    play(g, "k");
    accept(g);
    finishDon(g);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
  });
});

describe("OP18-086 Goldberg", () => {
  const G = "g:OP18-086";
  it("costs 15 on the field, in both turns, and 3 to play", () => {
    const g = set({ hand: [G], don: { active: 3 } });
    play(g, "g");
    expect(cost(g.state, "p1", "g")).toBe(15);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "g")).toBe(15);
  });
  it("is out of reach of a K.O. of cost 5 or less", () => {
    const g = set({ turn: "p2", mine: [G, "a:FIX-001"], foeHand: [KO5] });
    play(g, "ko");
    accept(g);
    expect(cardsOffered(g)).toEqual(["a"]);
  });
  const battle = (theirs: string[]) => {
    const g = set({ turn: "p2", mine: ["g:OP18-086!"], theirs });
    strike(g, FOE, "g");
    return g;
  };
  it("K.O.'d in battle, K.O.s a Character of cost 4 or less", () => {
    const g = battle(["four:OP07-027", "five:OP12-076", "gold:OP18-086"]);
    expect(trash(g, "p1")).toEqual(["g"]);
    expect(cardsOffered(g)).toEqual(["four"]);
    expect(canDecline(g)).toBe(true);
    take(g, "four");
    expect(trash(g, "p2")).toEqual(["four"]);
  });
  it("may K.O. nobody", () => {
    const g = battle(["four:OP07-027"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["four"]);
  });
});

describe("P-162 Mr.Prince", () => {
  const P = "p:P-162";
  const five = ["al:OP13-011", "ev:OP15-117", "a:FIX-001", "al2:OP05-009", "b:FIX-002"];
  it("takes an Alabasta card of five, then must trash a card", () => {
    const g = set({ hand: [P, "h:FIX-001"], top: [...five, "six:OP13-011"] });
    play(g, "p");
    expect(cardsOffered(g)).toEqual(["al", "al2"]);
    pick(g, "al");
    while (offers(g).some((o) => o.startsWith("order:"))) take(g, offers(g)[0]!);
    expect(sorted(bottom(g, 4))).toEqual(["a", "al2", "b", "ev"]);
    expect(targets(g)).toEqual(["al", "h"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual(["al"]);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("trashes also when it takes none", () => {
    const g = set({ hand: [P, "h:FIX-001"], top: five });
    play(g, "p");
    decline(g);
    while (offers(g).length > 0) take(g, offers(g)[0]!);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "al", "al2", "b", "ev"]);
  });
  it("counts as Sanji in the deck", () => {
    const g = set({ hand: ["c:OP12-071"], top: [P, "x:FIX-001"] });
    play(g, "c");
    expect(cardsOffered(g)).toEqual(["p"]);
  });
  it("counts as Sanji in the hand", () => {
    const g = set({ lead: "OP12-041", hand: ["e:EB04-041", P, "o:ST21-003", "a:FIX-001"] });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["o", "p"]);
    const h = set({ hand: ["l:ST31-001", P, "o:ST21-003", "f:OP18-010"] });
    play(h, "l");
    expect(cardsOffered(h)).toEqual(["f"]);
  });
  it("counts as Sanji on the field", () => {
    const g = set({ hand: ["m:ST26-001"], mine: [P, "a:FIX-001"] });
    play(g, "m");
    finishYes(g);
    expect(hand(g, "p1")).toEqual(["p"]);
    expect(sorted(board(g, "p1"))).toEqual(["a", "m"]);
  });
});

describe("ST12-010 Emporio.Ivankov", () => {
  const I = "i:ST12-010";
  const ends = (g: Game, where: RegExp) => g.play((a) => a.type === "resolve-effect" && where.test(a.summary));
  it("plays the revealed Character of cost 2, for free", () => {
    const g = set({ hand: [I, "h2:FIX-002"], top: ["two:FIX-002"] });
    play(g, "i");
    expect(offers(g)).not.toContain("h2");
    expect(offers(g).join(" ")).not.toContain("p1-deck");
    pick(g, offers(g).some((o) => tail(o) === "two") ? "two" : "apply");
    expect(sorted(board(g, "p1"))).toEqual(["i", "two"]);
    expect(active(g, "p1")).toBe(7);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h2"]);
  });
  it("can leave it, on top or at the bottom", () => {
    for (const [where, at] of [[/top/, 0], [/bottom/, 20]] as const) {
      const g = set({ hand: [I], top: ["two:FIX-002"] });
      play(g, "i");
      decline(g);
      ends(g, where);
      expect(deck(g, "p1").indexOf("two")).toBe(at);
      expect(board(g, "p1")).toEqual(["i"]);
    }
  });
  it("does not play a cost of 1 or 3, nor an Event of cost 2, but still places it", () => {
    for (const card of ["FIX-001", "OP05-012", "OP09-058"]) {
      const g = set({ hand: [I], top: [`c:${card}`] });
      play(g, "i");
      expect(offers(g).some((o) => tail(o) === "c")).toBe(false);
      if (canDecline(g)) decline(g);
      ends(g, /bottom/);
      expect(board(g, "p1")).toEqual(["i"]);
      expect(deck(g, "p1").at(-1)).toBe("c");
    }
  });
  it("attacking, draws with six cards in hand, not with seven", () => {
    const g = set({ mine: [I], hand: same(6) });
    attack(g, "i", FOE);
    expect(hand(g, "p1")).toHaveLength(7);
    const h = set({ mine: [I], hand: same(7) });
    attack(h, "i", FOE);
    expect(hand(h, "p1")).toHaveLength(7);
  });
  it("draws once per turn", () => {
    const g = set({ mine: [I] });
    attack(g, "i", FOE);
    settle(g);
    g.state.players.p1.board[0]!.rested = false;
    attack(g, "i", FOE);
    expect(hand(g, "p1")).toHaveLength(1);
  });
});

describe("ST15-005 Portgas.D.Ace", () => {
  const A = "a:ST15-005";
  it("can attack at once under a Whitebeard Pirates Leader only", () => {
    const g = set({ lead: WB, hand: [A] });
    play(g, "a");
    expect(canAttack(g, "a", FOE)).toBe(true);
    const h = set({ hand: [A] });
    play(h, "a");
    expect(canAttack(h, "a")).toBe(false);
  });
  it("loses 2000 for the turn instead of leaving, once per turn, under any Leader", () => {
    const g = set({ turn: "p2", mine: [A], foeHand: [KO5, "ko2:OP09-058"] });
    hitBy(g, "a");
    save(g);
    expect(board(g, "p1")).toEqual(["a"]);
    expect(pw(g, "a")).toBe(4000);
    play(g, "ko2");
    accept(g);
    choose(g, "a");
    expect(mayReplace(g)).toBe(false);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("gets the power back when the turn ends", () => {
    const g = set({ turn: "p2", mine: [A], foeHand: [BOUNCE6] });
    hitBy(g, "a");
    save(g);
    untilTurn(g, 13);
    expect(pw(g, "a")).toBe(6000);
  });
  it("may leave all the same", () => {
    const g = set({ turn: "p2", mine: [A], foeHand: [KO5] });
    hitBy(g, "a");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
  it("is not saved from a K.O. in battle, nor saves others", () => {
    const g = set({ turn: "p2", mine: ["a:ST15-005!"], theirs: ["big:P-041"] });
    strike(g, "big", "a");
    expect(trash(g, "p1")).toEqual(["a"]);
    const h = set({ turn: "p2", mine: [A, "b:FIX-001"], foeHand: [KO5] });
    hitBy(h, "b");
    expect(trash(h, "p1")).toEqual(["b"]);
  });
});

describe("ST22-003 Edward.Newgate", () => {
  const N = "n:ST22-003";
  it("draws two when the revealed card is Whitebeard Pirates, allies included", () => {
    for (const card of ["ST22-010", "ST22-004"]) {
      const g = set({ hand: [N], top: [`w:${card}`] });
      play(g, "n");
      finish(g);
      expect(hand(g, "p1")).toEqual(["w", top()]);
    }
  });
  it("otherwise leaves it on top", () => {
    const g = set({ hand: [N], top: ["x:FIX-001"] });
    play(g, "n");
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("x");
    expect(deck(g, "p1")).toHaveLength(21);
  });
  it("deals two damage", () => {
    const g = set({ mine: [N] });
    strike(g, "n", FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
  });
});

describe("ST28-001 Ashura Doji", () => {
  const D = "d:ST28-001";
  const theirs = ["five:OP12-076", "six:OP10-105", "gold:OP18-086"];
  it("K.O.s a Character of base cost 5 or less against three Life", () => {
    const g = set({ lead: WANO, hand: [D], theirs, foeLife: 3, mine: ["m:FIX-001"] });
    play(g, "d");
    expect(cardsOffered(g)).toEqual(["five", "gold"]);
    expect(canDecline(g)).toBe(true);
    take(g, "gold");
    finish(g);
    expect(sorted(board(g, "p2"))).toEqual(["five", "six"]);
  });
  it("does nothing against two Life, or under another Leader", () => {
    for (const t of [{ lead: WANO, foeLife: 2 }, { foeLife: 3 }]) {
      const g = set({ hand: [D], theirs, ...t });
      play(g, "d");
      expect(offers(g)).toEqual([]);
      expect(board(g, "p2")).toHaveLength(3);
    }
  });
  it("does not look at a cost lowered for the turn", () => {
    const g = set({ lead: WANO, hand: [D, "h:ST06-008"], theirs: ["six:OP10-105", "one:FIX-001"] });
    play(g, "h");
    take(g, "six");
    expect(cost(g.state, "p2", "six")).toBe(2);
    play(g, "d");
    expect(cardsOffered(g)).toEqual(["one"]);
  });
});

describe("ST30-003 Edward.Newgate", () => {
  it("in its turn gives 1000 to Characters of exactly 6000 base power, itself included", () => {
    const t = { mine: ["n:ST30-003", "six:ST22-010", "five:OP05-012", "seven:ST22-013"], theirs: ["foe:ST22-010"] };
    const g = set(t);
    expect(["n", "six", "five", "seven"].map((id) => pw(g, id))).toEqual([7000, 7000, 5000, 7000]);
    expect(pw(g, "foe", "p2")).toBe(6000);
    const h = set({ ...t, turn: "p2" });
    expect(["n", "six", "five", "seven"].map((id) => pw(h, id))).toEqual([6000, 6000, 5000, 7000]);
  });
  it("does not count given DON!! as base power", () => {
    const g = set({ mine: ["n:ST30-003", "five:OP05-012", "six:ST22-010"], don: { on: { five: 1, six: 1 } } });
    expect(pw(g, "five")).toBe(6000);
    expect(pw(g, "six")).toBe(8000);
  });
  it("does not reach the Leader, and two of them add up", () => {
    const g = set({ lead: "OP13-002", mine: ["n:ST30-003", "m:ST30-003"] });
    expect(pw(g, ME)).toBe(6000);
    expect(pw(g, "n")).toBe(8000);
  });
});

describe("EB02-019 Roronoa Zoro", () => {
  const Z = "z:EB02-019";
  it("attacks Characters at once against two of them, not the Leader", () => {
    const g = set({ hand: [Z], theirs: ["a:FIX-001!", "b:FIX-001"] });
    play(g, "z");
    expect(canAttack(g, "z", "a")).toBe(true);
    expect(canAttack(g, "z", "b")).toBe(false);
    expect(canAttack(g, "z", FOE)).toBe(false);
  });
  it("does not against a single one", () => {
    const g = set({ hand: [Z], theirs: ["a:FIX-001!"] });
    play(g, "z");
    expect(canAttack(g, "z")).toBe(false);
  });
  it("FAQ: loses it when they become one", () => {
    const g = set({ hand: [Z, "ko:OP09-058"], theirs: ["a:FIX-001!", "b:FIX-001"] });
    play(g, "z");
    hitBy(g, "b");
    expect(canAttack(g, "z")).toBe(false);
  });
  it("in later turns attacks the Leader too", () => {
    expect(canAttack(set({ mine: [Z] }), "z", FOE)).toBe(true);
  });
  it("under a Straw Hat Leader rests a Character of cost 4 or less", () => {
    const g = set({ lead: EGG, hand: [Z], theirs: ["four:OP07-027", "five:OP12-076"] });
    play(g, "z");
    expect(cardsOffered(g)).toEqual(["four"]);
    expect(canDecline(g)).toBe(true);
    take(g, "four");
    expect(isTired(g, "four", "p2")).toBe(true);
    expect(canAttack(g, "z", "four")).toBe(true);
    const h = set({ hand: [Z], theirs: ["four:OP07-027", "five:OP12-076"] });
    play(h, "z");
    expect(offers(h)).toEqual([]);
  });
});

describe("EB03-051 Charlotte Smoothie", () => {
  const S = "s:EB03-051";
  const up = ["u:FIX-001^", "v:FIX-001", "w:FIX-001^"];
  const theirs = ["two:FIX-002", "three:OP05-012"];
  it("with a face-up Life card K.O.s a cost of 2 or less and turns all down", () => {
    const g = set({ hand: [S], life: up, theirs });
    play(g, "s");
    expect(cardsOffered(g)).toEqual(["two"]);
    take(g, "two");
    expect(board(g, "p2")).toEqual(["three"]);
    expect(faceUp(g)).toEqual([]);
    expect(life(g, "p1")).toEqual(["u", "v", "w"]);
  });
  it("FAQ: turns them down also without a K.O.", () => {
    const g = set({ hand: [S], life: up, theirs });
    play(g, "s");
    decline(g);
    expect(faceUp(g)).toEqual([]);
    const h = set({ hand: [S], life: up, theirs: ["three:OP05-012"] });
    play(h, "s");
    finish(h);
    expect(faceUp(h)).toEqual([]);
    expect(board(h, "p2")).toEqual(["three"]);
  });
  it("finds a face-up card that is not on top", () => {
    const g = set({ hand: [S], life: ["v:FIX-001", "w:FIX-001", "u:FIX-001^"], theirs });
    play(g, "s");
    expect(cardsOffered(g)).toEqual(["two"]);
  });
  it("K.O.s nobody when all are face-down, or only the opponent's is up", () => {
    const g = set({ hand: [S], foeLife: up, theirs });
    play(g, "s");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["two", "three"]);
    expect(faceUp(g, "p2")).toEqual(["u", "w"]);
  });
});

describe("OP11-043 Vinsmoke Ichiji", () => {
  const I = "i:OP11-043";
  const ready = (t: Table = {}) => set({ turn: "p2", mine: [I, "c:OP10-064"], theirs: ["a:FIX-001"], ...t });
  it("blocks", () => {
    const g = ready();
    attack(g, FOE, ME);
    finish(g);
    expect(canBlock(g, "i")).toBe(true);
  });
  it("gives 1000 for the battle to a Leader or Character, then trashes two of the deck", () => {
    const g = ready();
    attack(g, FOE, ME);
    accept(g);
    expect(cardsOffered(g)).toEqual(sorted(["c", "i", ME]));
    expect(canDecline(g)).toBe(true);
    take(g, ME);
    expect(trash(g, "p1")).toEqual(expect.arrayContaining([top(1), top(2)]));
    expect(deck(g, "p1")).toHaveLength(18);
    toCounter(g);
    expect(defense(g)).toBe(6000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
    attack(g, "a", ME);
    expect(offers(g)).toEqual([]);
  });
  it("does not when another type stands beside it", () => {
    const g = ready({ mine: [I, "x:FIX-001"] });
    attack(g, FOE, ME);
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(20);
  });
  it("can be left for a later attack of the turn", () => {
    const g = ready();
    attack(g, FOE, ME);
    decline(g);
    finish(g);
    expect(deck(g, "p1")).toHaveLength(20);
    settle(g);
    attack(g, "a", ME);
    expect(offers(g).length).toBeGreaterThan(0);
  });
  it("FAQ: can be used once the other type has left during the same attack", () => {
    const g = ready({ mine: [I, "x:FIX-001"], theirs: ["l:OP07-091"] });
    attack(g, "l", ME);
    expect(g.player).toBe("p2");
    pick(g, "x");
    while (g.player === "p2" && offers(g).length > 0) finish(g);
    expect(board(g, "p1")).toEqual(["i"]);
    expect(offers(g)).toContain("apply");
  });
  it("trashes two also when nobody is chosen", () => {
    const g = ready();
    attack(g, FOE, ME);
    expect(offers(g)).toContain("apply");
    take(g, "apply");
    decline(g);
    expect(deck(g, "p1")).toHaveLength(18);
  });
});

describe("OP11-065 Charlotte Anana", () => {
  const A = "a:OP11-065";
  it("blocks beside another purple Big Mom Pirates Character", () => {
    expect(blocksFor(set({ turn: "p2", mine: [A, "x:OP08-065"] }), "a")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: [A, "x:OP08-065!"] }), "a")).toBe(true);
  });
  it("does not alone, or beside a wrong color or type", () => {
    for (const mine of [[A], [A, "x:OP17-107"], [A, "x:P-041"]])
      expect(blocksFor(set({ turn: "p2", mine }), "a")).toBe(false);
  });
  it("does not beside its double", () => {
    expect(blocksFor(set({ turn: "p2", mine: [A, "b:OP11-065"] }), "a")).toBe(false);
  });
  it("does not count an opposing one", () => {
    expect(blocksFor(set({ turn: "p2", mine: [A], theirs: ["x:OP08-065"] }), "a")).toBe(false);
  });
});
