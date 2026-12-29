// Referee tests, group G25: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
  canTrigger,
  cards,
  choose,
  counterEvent,
  canCounter,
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
/** Cards seen in a search: only the ones that can be chosen are offered. */
const MINUS1 = "minus:OP17-097"; // every opposing Character −1 cost

/** Cards that are now rested DON!!, active DON!! and all DON!! on the field. */
const dons3 = (g: Game, p: PlayerId = "p1") => [active(g, p), rested(g, p), don(g, p)];
const up = (life = "a") => [`${life}:FIX-001^`];
const isUp = (g: Game, id: string) => g.state.players.p1.life.find((c) => c.instanceId === id)!.faceUp === true;
const MINK = "OP08-021";
const say = (g: Game, option: string) => { if (offers(g).includes(option)) take(g, option); };
const cardsInHand = (g: Game, p: PlayerId) => g.state.players[p].hand.map((c) => c.cardNumber);
const noQuestion = (g: Game) => expect(offers(g)).toEqual([]);

/** A [Counter] that raises only the Leader by 3000, for the battle. */
const leaderPlus3000 = (number: string) => {
  const g = threatened({ hand: [`e:${number}`], mine: ["a:FIX-001"] });
  counterEvent(g, "e");
  if (offers(g).length > 0) {
    expect(cardsOffered(g)).toEqual([ME]);
    take(g, ME);
  }
  expect(defense(g)).toBe(8000);
  expect(pw(g, "a")).toBe(2000);
  settle(g);
  expect(pw(g, ME)).toBe(5000);
  expect(life(g, "p1")).toHaveLength(3);
};

describe("OP14-027 Shanks", () => {
  const T = ["x:FIX-001", "seven:OP10-031", "eight:EB01-041"];
  it("attacking, rests one opposing Character of 7000 base power at most", () => {
    const g = set({ mine: ["n:OP14-027"], theirs: T });
    attack(g, "n", FOE);
    expect(cardsOffered(g)).toEqual(["seven", "x"]);
    take(g, "seven");
    expect(T.map((t) => isTired(g, t.split(":")[0]!, "p2"))).toEqual([false, true, false]);
  });
  it("may rest nobody", () => {
    const g = set({ mine: ["n:OP14-027"], theirs: T });
    attack(g, "n", FOE);
    nobody(g);
    expect(isTired(g, "x", "p2")).toBe(false);
  });
  it("counts the base power, not a lowered one", () => {
    const g = set({ lead: "OP09-001", stage: "OP09-021", mine: ["n:OP14-027"], theirs: T });
    activate(g, "stage");
    accept(g);
    take(g, "eight");
    expect(pw(g, "eight", "p2")).toBe(7000);
    attack(g, "n", FOE);
    expect(cardsOffered(g)).toEqual(["seven", "x"]);
  });
  it("does it too when it is rested to pay a cost", () => {
    const g = use(set({ hand: ["e:OP14-038"], mine: ["n:OP14-027"], theirs: ["x:FIX-001", "y:FIX-002"], don: { active: 1 } }), "e");
    accept(g);
    choose(g, "n", ME);
    choose(g, "x");
    choose(g, "y");
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([true, true]);
  });
  it("does nothing when another card attacks, or when it is rested in the opponent's turn", () => {
    const g = set({ mine: ["n:OP14-027"], theirs: T });
    attack(g, ME, FOE);
    expect(cardsOffered(g)).toEqual([]);
    const foe = set({ turn: "p2", mine: ["n:OP14-027"], theirs: T, foeHand: ["ko:OP17-038"] });
    play(foe, "ko");
    accept(foe);
    for (let i = 0; i < 4; i += 1) take(foe, offers(foe).find((o) => o.includes("don"))!);
    choose(foe, "n");
    expect(isTired(foe, "n")).toBe(true);
    expect(offers(foe)).toEqual([]);
    expect(isTired(foe, "x", "p2")).toBe(false);
  });
  it("rested, takes 1000 from every opposing Character in the opponent's turn, not from the Leader", () => {
    const g = set({ turn: "p2", mine: ["n:OP14-027!", "a:FIX-001"], theirs: T });
    expect(T.map((t) => pw(g, t.split(":")[0]!, "p2"))).toEqual([1000, 6000, 7000]);
    expect([pw(g, FOE, "p2"), pw(g, "a")]).toEqual([5000, 2000]);
  });
  it("takes nothing while active, or in its own turn", () => {
    expect(pw(set({ turn: "p2", mine: ["n:OP14-027"], theirs: T }), "x", "p2")).toBe(2000);
    expect(pw(set({ mine: ["n:OP14-027!"], theirs: T }), "x", "p2")).toBe(2000);
  });
});

describe("OP14-038 I Never Bother to Remember the Faces of Trash", () => {
  const T = ["x:FIX-001", "seven:OP10-031", "eight:EB01-041"];
  const ev = (t: Table = {}) => use(set({ hand: ["n:OP14-038"], mine: ["a:FIX-001"], theirs: T, don: { active: 1 }, ...t }));
  it("rests the Leader and a Character to draw one and rest one of 7000 base power at most", () => {
    const g = ev();
    accept(g);
    choose(g, ME, "a");
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(isTired(g, "a")).toBe(true);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(cardsOffered(g)).toEqual(["seven", "x"]);
    take(g, "seven");
    expect(isTired(g, "seven", "p2")).toBe(true);
  });
  it("can be paid with DON!! or the Stage", () => {
    const g = ev({ stage: "EB01-030", don: { active: 2 } });
    accept(g);
    expect(cardsOffered(g).filter((o) => !o.includes("don"))).toEqual(["a", ME, "stage"].sort());
    take(g, offers(g).find((o) => o.includes("don"))!);
    take(g, "stage");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 2]);
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("draws also when nobody is or can be rested", () => {
    const g = ev();
    accept(g);
    choose(g, ME, "a");
    nobody(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(isTired(g, "x", "p2")).toBe(false);
    const alone = ev({ theirs: [] });
    accept(alone);
    choose(alone, ME, "a");
    expect(hand(alone, "p1")).toEqual([top()]);
  });
  it("gives nothing when the price is refused", () => {
    const g = ev();
    nobody(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(isTired(g, "a")).toBe(false);
  });
  it("cannot be paid with one card only", () => {
    const g = set({ hand: ["n:OP14-038"], mine: ["a:FIX-001!"], theirs: T, don: { active: 1 } });
    if (canPlay(g, "n")) play(g, "n");
    finishYes(g);
    expect(hand(g, "p1")).not.toContain(top());
    expect(isTired(g, "x", "p2")).toBe(false);
  });
  it("[Counter] raises the Leader by 3000", () => leaderPlus3000("OP14-038"));
});

describe("OP14-057 Don't Worry!! I'm Here!!", () => {
  const M = ["f:OP07-027", "m:OP15-030", "o:FIX-001"];
  const ev = (t: Table = {}) => use(set({ lead: "OP14-040", hand: ["n:OP14-057", "l:OP16-023"], mine: M, theirs: ["x:OP07-027"], ...t }));
  it("raises the Leader and every Fish-Man or Merfolk Character by 1000 for this turn", () => {
    const g = ev();
    expect([ME, "f", "m", "o"].map((id) => pw(g, id))).toEqual([6000, 7000, 7000, 2000]);
    expect([pw(g, "x", "p2"), pw(g, FOE, "p2")]).toEqual([6000, 5000]);
    untilTurn(g, 12);
    expect([ME, "f", "m"].map((id) => pw(g, id))).toEqual([5000, 6000, 6000]);
  });
  it("does not raise a Leader of another type", () => {
    const g = ev({ lead: "FIX-LEADER-R" });
    expect([pw(g, ME), pw(g, "f")]).toEqual([5000, 7000]);
  });
  it("does not raise a Character played afterwards", () => {
    const g = ev();
    play(g, "l");
    expect(pw(g, "l")).toBe(3000);
  });
  it("[Trigger] draws two", () => {
    const g = hit("OP14-057");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
});

describe("OP14-076 Ever White", () => {
  const ev = (d: number, t: Table = {}) => use(set({ lead: "OP14-060", hand: ["n:OP14-076"], don: { active: d }, ...t }));
  it("rests two DON!! to add one, rested", () => {
    const g = ev(4);
    accept(g);
    mostDon(g);
    expect(dons3(g)).toEqual([1, 4, 5]);
  });
  it("may be refused, before or after paying", () => {
    const g = ev(4);
    nobody(g);
    expect(dons3(g)).toEqual([3, 1, 4]);
    const late = ev(4);
    accept(late);
    nobody(late);
    expect(dons3(late)).toEqual([1, 3, 4]);
  });
  it("cannot be paid with one active DON!!", () => {
    const g = set({ lead: "OP14-060", hand: ["n:OP14-076"], don: { active: 2 } });
    if (canPlay(g, "n")) play(g, "n");
    finishYes(g);
    expect(don(g)).toBe(2);
  });
  it("adds nothing under another Leader, or with all ten on the field", () => {
    const g = ev(4, { lead: "FIX-LEADER-R" });
    finishYes(g);
    expect(don(g)).toBe(4);
    const full = ev(10);
    finishYes(full);
    expect(don(full)).toBe(10);
  });
  it("[Counter] raises the Leader by 3000", () => leaderPlus3000("OP14-076"));
});

describe("OP14-092 Mr.3(Galdino)", () => {
  const T = ["a:FIX-001", "b:FIX-002", "c:EB01-041", "d:OP10-031"];
  it("in the opponent's turn, places three cards of the trash at the bottom in the wanted order, and stays", () => {
    const g = slain("n", { mine: ["n:OP14-092"], trash: T });
    save(g);
    choose(g, "d", "a", "c");
    expect(board(g, "p1")).toEqual(["n"]);
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(bottom(g, 3)).toEqual(["d", "a", "c"]);
  });
  it("may fall instead", () => {
    const g = slain("n", { mine: ["n:OP14-092"], trash: T });
    take(g, offers(g).find((o) => o.startsWith("ko") || o === "skip")!);
    expect(trash(g, "p1")).toContain("n");
    expect(trash(g, "p1")).toHaveLength(5);
  });
  it("falls with two cards in the trash", () => {
    const g = slain("n", { mine: ["n:OP14-092"], trash: T.slice(0, 2) });
    noQuestion(g);
    expect(trash(g, "p1")).toHaveLength(3);
  });
  it("is saved in battle too, once in a turn", () => {
    const g = set({ turn: "p2", mine: ["n:OP14-092!"], theirs: ["big:OP05-044", "big2:OP05-044"], trash: [...T, ...same(4)] });
    strike(g, "big", "n");
    save(g);
    choose(g, "a", "b", "c");
    if (offers(g).length > 0) finish(g);
    expect(board(g, "p1")).toEqual(["n"]);
    settle(g);
    strike(g, "big2", "n");
    noQuestion(g);
    expect(trash(g, "p1")).toContain("n");
  });
  it("is not saved in its own turn, nor from the return to the hand", () => {
    const g = use(set({ mine: ["n:OP14-092"], hand: ["m:EB05-045"], trash: T }), "m");
    choose(g, "n");
    expect(trash(g, "p1")).toContain("n");
    const back = slain("n", { mine: ["n:OP14-092"], trash: T, foeHand: [BOUNCE6] });
    noQuestion(back);
    expect(hand(back, "p1")).toHaveLength(1);
  });
});

describe("OP15-082 Charlotte Lola", () => {
  const T = ["eight:OP05-044", "ten:P-041", "ev:OP14-076", "st:EB01-030"];
  it("played, trashes three cards of the deck", () => {
    const g = use(set({ hand: ["n:OP15-082"] }));
    expect(trash(g, "p1")).toEqual(expect.arrayContaining([top(1), top(2), top(3)]));
    expect(trash(g, "p1")).toHaveLength(3);
  });
  it("K.O.'d, takes back a Character of cost 8 at most, itself too", () => {
    const g = slain("n", { mine: ["n:OP15-082"], trash: T });
    expect(cardsOffered(g)).toEqual(["eight", "n"]);
    take(g, "eight");
    expect(hand(g, "p1")).toEqual(["eight"]);
    const self = slain("n", { mine: ["n:OP15-082"], trash: T });
    take(self, "n");
    expect(self.state.players.p1.hand.map((c) => c.cardNumber)).toEqual(["OP15-082"]);
  });
  it("may take none", () => {
    const g = slain("n", { mine: ["n:OP15-082"], trash: T });
    nobody(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("does nothing when returned to the hand", () => {
    const g = slain("n", { mine: ["n:OP15-082"], trash: T, foeHand: [BOUNCE6] });
    noQuestion(g);
    expect(hand(g, "p1")).toHaveLength(1);
  });
});

describe("OP15-087 Nico Robin", () => {
  it("blocks with ten cards in the trash, not with nine", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP15-087"], trash: same(10) }), "n")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP15-087"], trash: same(9), foeTrash: same(10, "w") }), "n")).toBe(false);
  });
  it("played, draws two and trashes two", () => {
    const g = use(set({ hand: ["n:OP15-087", "a:FIX-002"] }));
    expect(cardsOffered(g)).toEqual(["a", top(1), top(2)]);
    expect(canDecline(g)).toBe(false);
    take(g, "a");
    take(g, top(2));
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(sorted(trash(g, "p1"))).toEqual(["a", top(2)]);
  });
  it("trashes the two it drew when the hand was empty", () => {
    const g = use(set({ hand: ["n:OP15-087"] }));
    choose(g, top(1), top(2));
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(2);
  });
});

describe("OP16-002 Izo", () => {
  const izo = (...h: string[]) => use(set({ hand: ["n:OP16-002", ...h] }));
  it("shows a Character of exactly 8000 power to draw one, and keeps it", () => {
    const g = izo("a:EB01-041", "b:OP17-006", "c:EB02-043", "d:OP10-031");
    accept(g);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(sorted(hand(g, "p1"))).toEqual(sorted(["a", "b", "c", "d", top()]));
    expect(trash(g, "p1")).toEqual([]);
  });
  it("may refuse", () => {
    const g = izo("a:EB01-041");
    nobody(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("draws nothing with 7000 and 9000 only, or with an empty hand", () => {
    const g = izo("c:EB02-043", "d:OP10-031");
    noQuestion(g);
    expect(hand(g, "p1")).toEqual(["c", "d"]);
    expect(hand(izo(), "p1")).toEqual([]);
  });
});

describe("OP16-090 Tony Tony.Chopper", () => {
  const T = ["one:FIX-001", "two:FIX-002", "low:OP07-067"];
  it("draws two, trashes two, then K.O.s one Character of cost 1 at most", () => {
    const g = use(set({ hand: ["n:OP16-090", "a:FIX-002"], theirs: T }));
    expect(cardsOffered(g)).toEqual(["a", top(1), top(2)]);
    take(g, top(1));
    take(g, "a");
    expect(hand(g, "p1")).toEqual([top(2)]);
    expect(cardsOffered(g)).toEqual(["low", "one"]);
    take(g, "one");
    expect(trash(g, "p2")).toEqual(["one"]);
    noQuestion(g);
  });
  it("may K.O. nobody", () => {
    const g = use(set({ hand: ["n:OP16-090"], theirs: T }));
    choose(g, top(1), top(2));
    nobody(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("reaches a cost lowered to 1", () => {
    const g = use(set({ hand: ["n:OP16-090", MINUS1], theirs: ["two:FIX-002", "three:EB02-029"] }), "minus");
    finish(g);
    play(g, "n");
    choose(g, top(1), top(2));
    expect(cardsOffered(g)).toEqual(["two"]);
  });
});

describe("OP17-014 Whitey Bay", () => {
  it("K.O.s one Character of 2000 base power at most", () => {
    const g = use(set({ hand: ["n:OP17-014"], theirs: ["a:FIX-001", "b:EB01-005", "c:ST29-002"] }));
    expect(cardsOffered(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("may K.O. nobody, and counts base power", () => {
    const g = use(set({ hand: ["n:OP17-014"], theirs: ["a:FIX-001"] }));
    nobody(g);
    expect(board(g, "p2")).toEqual(["a"]);
    const low = set({ lead: "OP09-001", stage: "OP09-021", hand: ["n:OP17-014"], theirs: ["b:EB01-005"] });
    activate(low, "stage");
    accept(low);
    choose(low, "b");
    expect(pw(low, "b", "p2")).toBe(2000);
    play(low, "n");
    noQuestion(low);
  });
  const hitMe = (target = ME) => {
    const g = set({ turn: "p2", mine: ["n:OP17-014", "r:FIX-002!"] });
    attack(g, FOE, target);
    return g;
  };
  it("trashes itself to raise the Leader by 1000 for the battle", () => {
    const g = hitMe();
    accept(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    toCounter(g);
    expect(defense(g)).toBe(6000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("raises only the Leader when a Character is attacked", () => {
    const g = hitMe("r");
    expect(offers(g)).toContain("apply");
    accept(g);
    expect([pw(g, ME), pw(g, "r")]).toEqual([6000, 4000]);
  });
  it("may stay", () => {
    const g = hitMe();
    nobody(g);
    expect(board(g, "p1")).toContain("n");
    expect(pw(g, ME)).toBe(5000);
  });
  it("is not asked in its own turn", () => {
    const g = set({ mine: ["n:OP17-014"] });
    attack(g, ME, FOE);
    noQuestion(g);
  });
});

describe("OP17-025 Building Snake", () => {
  const T = ["six:OP05-065!", "seven:EB02-043!", "up:FIX-001"];
  it("K.O.'d, K.O.s a rested Character of cost 6 at most", () => {
    const g = slain("n", { mine: ["n:OP17-025"], theirs: T });
    expect(cardsOffered(g)).toEqual(["six"]);
    take(g, "six");
    expect(trash(g, "p2")).toContain("six");
  });
  it("may K.O. nobody, and does nothing when returned to the hand", () => {
    const g = slain("n", { mine: ["n:OP17-025"], theirs: T });
    nobody(g);
    expect(board(g, "p2")).toHaveLength(3);
    noQuestion(slain("n", { mine: ["n:OP17-025"], theirs: T, foeHand: [BOUNCE6] }));
  });
  const main = (lead: string, d: Dons) => set({ lead, mine: ["n:OP17-025", "s:P-016"], don: d });
  it.each(["OP17-020", "OP09-001"])("gives one rested DON!! to the Shanks Leader %s, once in a turn", (lead) => {
    const g = main(lead, { active: 1, rested: 3 });
    fire(g);
    finishYes(g);
    expect([leaderDon(g), rested(g, "p1"), active(g, "p1"), given(g, "s")]).toEqual([1, 2, 1, 0]);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("gives nothing to another Leader, nor an active DON!!", () => {
    for (const g of [main("FIX-LEADER-R", { rested: 3 }), main("OP17-020", { active: 3 })]) {
      if (canActivate(g, "n")) fire(g);
      finishYes(g);
      expect([leaderDon(g), given(g, "s"), don(g)]).toEqual([0, 0, 3]);
    }
  });
});

describe("OP17-064 King", () => {
  const hitMe = (t: Table = {}, target = ME) => {
    const g = set({ turn: "p2", mine: ["n:OP17-064", "a:FIX-001!"], hand: ["h:FIX-001", "k:FIX-002"], theirs: ["x:FIX-002"], ...t });
    attack(g, FOE, target);
    return g;
  };
  it("blocks", () => {
    const g = hitMe({ hand: [] });
    expect(canBlock(g, "n")).toBe(true);
  });
  it("trashes a card to raise the Leader or a Character by 2000 for the battle, once in a turn", () => {
    const g = hitMe();
    accept(g);
    choose(g, "k");
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(cardsOffered(g)).toEqual(["a", "n", ME].sort());
    take(g, ME);
    expect(pw(g, ME)).toBe(7000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
    attack(g, "x", ME);
    noQuestion(g);
  });
  it("can raise another Character, or nobody", () => {
    const g = hitMe({}, "a");
    accept(g);
    choose(g, "h");
    take(g, "a");
    expect(pw(g, "a")).toBe(4000);
    const none = hitMe();
    accept(none);
    choose(none, "h");
    nobody(none);
    expect([pw(none, ME), trash(none, "p1").length]).toEqual([5000, 1]);
  });
  it("may refuse one attack and answer the next", () => {
    const g = hitMe();
    nobody(g);
    expect(hand(g, "p1")).toHaveLength(2);
    settle(g);
    attack(g, "x", ME);
    expect(offers(g)).toContain("apply");
  });
  it("is not asked without a hand, or in its own turn", () => {
    noQuestion(hitMe({ hand: [] }));
    const g = set({ mine: ["n:OP17-064"], hand: ["h:FIX-001"] });
    attack(g, ME, FOE);
    noQuestion(g);
  });
});

describe("OP17-068 Sasaki", () => {
  const hitIt = (t: Table = {}) => {
    const g = set({ lead: "OP17-058", mine: ["n:OP17-068"], hand: ["h:FIX-001", "k:FIX-002", "j:FIX-001"], don: { active: 3 }, ...t });
    attack(g, "n", FOE);
    return g;
  };
  const pay = (g: Game) => (accept(g), choose(g, "h", "j"), g);
  it("trashes two cards to add two rested DON!!", () => {
    const g = pay(hitIt());
    expect(sorted(trash(g, "p1"))).toEqual(["h", "j"]);
    mostDon(g);
    expect(dons3(g)).toEqual([3, 2, 5]);
  });
  it("may add one, or none", () => {
    const g = pay(hitIt());
    take(g, "don-1");
    expect(dons3(g)).toEqual([3, 1, 4]);
    const none = pay(hitIt());
    nobody(none);
    expect(don(none)).toBe(3);
  });
  it("adds only what the DON!! deck has", () => {
    const g = pay(hitIt({ don: { active: 9 } }));
    mostDon(g);
    expect(dons3(g)).toEqual([9, 1, 10]);
  });
  it("may refuse, and cannot pay with one card", () => {
    const g = hitIt();
    nobody(g);
    expect([hand(g, "p1").length, don(g)]).toEqual([3, 3]);
    const poor = hitIt({ hand: ["h:FIX-001"] });
    finishYes(poor);
    expect([hand(poor, "p1"), don(poor)]).toEqual([["h"], 3]);
  });
  it("adds nothing under another Leader", () => {
    const g = hitIt({ lead: "FIX-LEADER-R" });
    finishYes(g);
    expect(don(g)).toBe(3);
  });
});
/** Plays the [Counter] when that is possible and answers yes to everything; the power of the attacked card then. */
const countered = (g: Game) => {
  if (canCounter(g, "e")) counterEvent(g, "e");
  finishYes(g);
  return defense(g);
};

describe.each([
  ["OP17-085 Dorry", "OP17-085", "OP17-092", "OP18-091"],
  ["OP17-092 Brogy", "OP17-092", "OP17-085", "OP18-089"],
])("%s", (_name, self, friend, friend4) => {
  const ELB = "OP17-079";
  const go = (t: Table = {}) => use(set({ lead: ELB, hand: [`n:${self}`, `a:${friend}`, "o:FIX-001", "e:OP17-097"], trash: [`b:${friend4}`, `s:${self}`, "p:FIX-001"], ...t }));
  it("costs 5 in the hand and 17 on the field", () => {
    expect(canPlay(set({ hand: [`n:${self}`], don: { active: 4 } }), "n")).toBe(false);
    const g = use(set({ hand: [`n:${self}`], don: { active: 5 } }));
    expect(active(g, "p1")).toBe(0);
    expect(costOf(g, "n", "p1")).toBe(17);
    expect(costOf(set({ turn: "p2", mine: [`n:${self}`] }), "n", "p1")).toBe(17);
  });
  it("plays its friend from the hand or the trash, for free", () => {
    const g = go();
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    take(g, "b");
    finish(g);
    expect(cardsOnField(g)).toEqual([self, friend4]);
    expect(active(g, "p1")).toBe(5);
  });
  it("the friend it plays cannot call another one", () => {
    const g = go();
    take(g, "a");
    expect(cardsOffered(g)).toEqual([]);
    expect(cardsOnField(g)).toEqual([self, friend]);
  });
  it("may play nobody, and then no Character can be played in that turn, but Events can", () => {
    const g = go();
    nobody(g);
    expect(cardsOnField(g)).toEqual([self]);
    expect([canPlay(g, "o"), canPlay(g, "a"), canPlay(g, "e")]).toEqual([false, false, true]);
    untilTurn(g, 13);
    expect(canPlay(g, "o")).toBe(true);
  });
  it("forbids Characters also when there is no friend to play", () => {
    const g = go({ hand: [`n:${self}`, "o:FIX-001"], trash: [] });
    if (offers(g).length > 0) finish(g);
    expect(canPlay(g, "o")).toBe(false);
  });
  it("under another Leader plays nobody and forbids nothing", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    noQuestion(g);
    expect(cardsOnField(g)).toEqual([self]);
    expect(canPlay(g, "o")).toBe(true);
  });
});

describe("OP17-116 Fulgora", () => {
  const ev = (t: Table = {}) => use(set({ hand: ["n:OP17-116"], stage: "EB02-009", foeStage: "EB01-030", don: { active: 3 }, ...t }));
  it("rests two DON!! to K.O. the opposing Stage", () => {
    const g = ev();
    accept(g);
    expect(cardsOffered(g)).not.toContain("stage");
    choose(g, "foeStage");
    expect(trash(g, "p2")).toEqual(["foeStage"]);
    expect(g.state.players.p2.stage).toBeNull();
    expect(dons3(g)).toEqual([0, 3, 3]);
  });
  it("may be refused, before or after paying", () => {
    const g = ev();
    nobody(g);
    expect([active(g, "p1"), trash(g, "p2")]).toEqual([2, []]);
    const late = ev();
    accept(late);
    nobody(late);
    expect([active(late, "p1"), trash(late, "p2")]).toEqual([0, []]);
  });
  it("cannot be paid with one active DON!!", () => {
    const g = set({ hand: ["n:OP17-116"], foeStage: "EB01-030", don: { active: 2 } });
    if (canPlay(g, "n")) play(g, "n");
    finishYes(g);
    expect(trash(g, "p2")).toEqual([]);
  });
  const two = ["a:OP12-104", "b:OP07-107!"];
  it("[Counter] raises the Leader or a Character by 4000 with two [Trigger] Characters", () => {
    const g = threatened({ hand: ["e:OP17-116"], mine: two });
    counterEvent(g, "e");
    expect(cardsOffered(g)).toEqual(["a", "b", ME].sort());
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    const c = threatened({ hand: ["e:OP17-116"], mine: two }, "b");
    counterEvent(c, "e");
    take(c, "b");
    expect(defense(c)).toBe(9000);
  });
  it("[Counter] gives nothing with one, whoever else is there", () => {
    expect(countered(threatened({ hand: ["e:OP17-116", "h:OP12-104"], mine: ["a:OP12-104", "c:FIX-001"], theirs: ["x:OP12-104"] }))).toBe(5000);
  });
  it("[Counter] does not count a Character whose effect is negated", () => {
    const g = set({ turn: "p2", hand: ["e:OP17-116"], mine: two, foeHand: ["neg:OP16-117", "t:OP12-104"] });
    play(g, "neg");
    accept(g);
    choose(g, "t", "a");
    attack(g, FOE, ME);
    toCounter(g);
    expect(countered(g)).toBe(5000);
  });
});

describe("OP18-044 Mr.Beans & Miss.Katherina", () => {
  const p = (turn: PlayerId, n: number) => pw(set({ turn, mine: ["n:OP18-044", "a:FIX-001"], don: { leader: 1, on: { n } } }), "n");
  it("has 1000 more with a DON!!, in both turns, once only", () => {
    expect([p("p1", 0), p("p1", 1), p("p1", 2)]).toEqual([4000, 6000, 7000]);
    expect([p("p2", 0), p("p2", 1), p("p2", 2)]).toEqual([4000, 5000, 5000]);
  });
  it("played, draws one and trashes one", () => {
    const g = use(set({ hand: ["n:OP18-044", "a:FIX-002"] }));
    expect(cardsOffered(g)).toEqual(["a", top()]);
    expect(canDecline(g)).toBe(false);
    take(g, "a");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["a"]]);
  });
  it("trashes the card it drew when the hand was empty", () => {
    const g = use(set({ hand: ["n:OP18-044"] }));
    choose(g, top());
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[], [top()]]);
  });
});

describe("OP18-067 Charlotte Smoothie", () => {
  const go = (...h: string[]) => use(set({ hand: ["n:OP18-067", ...h] }));
  it("trashes a Big Mom Pirates card of any kind to draw two", () => {
    const g = go("a:OP11-078", "e:OP17-116", "ex:OP11-105", "o:FIX-001");
    accept(g);
    expect(cardsOffered(g)).toEqual(["a", "e"]);
    take(g, "e");
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(sorted(hand(g, "p1"))).toEqual(sorted(["a", "ex", "o", top(1), top(2)]));
  });
  it("may refuse", () => {
    const g = go("a:OP11-078");
    nobody(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("draws nothing without such a card", () => {
    const g = go("o:FIX-001");
    noQuestion(g);
    expect(hand(g, "p1")).toEqual(["o"]);
  });
});

describe("OP18-074 Can You Please Sail on the Ship I Made?!", () => {
  it("[Counter] raises the Leader or a Character by 4000 with a Stage costing five or more", () => {
    for (const stage of ["OP18-075", "OP06-041"]) {
      const g = threatened({ hand: ["e:OP18-074"], stage, mine: ["a:FIX-001"] });
      counterEvent(g, "e");
      expect(cardsOffered(g)).toEqual(["a", ME]);
      take(g, ME);
      expect(defense(g)).toBe(9000);
      settle(g);
      expect(pw(g, ME)).toBe(5000);
    }
  });
  it("[Counter] gives nothing with a cheaper Stage, none, or an opposing one", () => {
    expect(countered(threatened({ hand: ["e:OP18-074"], stage: "EB01-030" }))).toBe(5000);
    expect(countered(threatened({ hand: ["e:OP18-074"], foeStage: "OP18-075" }))).toBe(5000);
  });
  const T = ["s1:OP18-075", "s2:EB01-030", "s3:EB02-009", "c:FIX-001", "ev:OP14-076"];
  const trig = (d: Dons) => hit("OP18-074", { trash: T, don: d });
  it("[Trigger] returns a DON!! to take back two Stages at most", () => {
    const g = trig({ active: 3 });
    trigger(g);
    accept(g);
    expect(don(g)).toBe(2);
    expect(cardsOffered(g)).toEqual(["s1", "s2", "s3"]);
    take(g, "s1");
    take(g, "s3");
    noQuestion(g);
    expect(sorted(hand(g, "p1"))).toEqual(["s1", "s3"]);
  });
  it("[Trigger] may take back one", () => {
    const g = trig({ active: 3 });
    trigger(g);
    accept(g);
    take(g, "s2");
    nobody(g);
    expect(hand(g, "p1")).toEqual(["s2"]);
  });
  it("[Trigger] takes nothing back without a DON!!", () => {
    const g = trig({});
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(hand(g, "p1")).not.toContain("s1");
    expect(trash(g, "p1")).toContain("s1");
  });
});

describe("OP18-094 Hee Hee Hee!! I Smell Adventure!!", () => {
  const seen = ["a:OP17-088", "same:OP18-094", "no:FIX-001", "v:P-110", "z:FIX-002", "six:OP17-088"];
  it("looks at five and takes one Elbaph card, of any kind", () => {
    const g = use(set({ hand: ["n:OP18-094"], top: seen }));
    expect(cardsOffered(g)).toEqual(["a", "same", "v"]);
    pick(g, "same");
    order(g, 3, 0, 2, 1);
    expect(hand(g, "p1")).toEqual(["same"]);
    expect(bottom(g, 4)).toEqual(["z", "a", "v", "no"]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("may take nothing", () => {
    const g = use(set({ hand: ["n:OP18-094"], top: seen }));
    nobody(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "no", "same", "v", "z"]);
  });
  it("[Trigger] draws one", () => {
    const g = hit("OP18-094");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top()]);
  });
});

describe("P-046 Yamato", () => {
  const go = (...h: string[]) => use(set({ hand: ["n:P-046", ...h] }));
  it("puts the whole hand under the deck, in the wanted order, and draws as many", () => {
    const g = go("a:FIX-001", "b:FIX-002", "c:EB01-041");
    accept(g);
    order(g, 2, 0, 1);
    expect(hand(g, "p1")).toEqual([top(1), top(2), top(3)]);
    expect(bottom(g, 3)).toEqual(["c", "a", "b"]);
    expect(deck(g, "p1")).toHaveLength(20);
  });
  it("may refuse", () => {
    const g = go("a:FIX-001", "b:FIX-002");
    nobody(g);
    expect(hand(g, "p1")).toEqual(["a", "b"]);
  });
  it("draws one for one card and nothing for none", () => {
    const g = go("a:FIX-002");
    accept(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([top()]);
    const none = go();
    finishYes(none);
    expect([hand(none, "p1"), deckSize(none)]).toEqual([[], 20]);
  });
});

describe("P-048 Arlong", () => {
  const hitIt = (t: Table = {}) => {
    const g = set({ mine: ["n:P-048"], life: 4, don: { on: { n: 1 } }, foeHand: ["x:FIX-001", "y:FIX-002"], ...t });
    attack(g, "n", FOE);
    return g;
  };
  it("makes the opponent choose a card of the hand to put under the deck", () => {
    const g = hitIt();
    expect(g.player).toBe("p2");
    expect(offers(g).sort()).toEqual(["x", "y"]);
    take(g, "y");
    expect([hand(g, "p2"), bottom(g, 1, "p2"), trash(g, "p2")]).toEqual([["x"], ["y"], []]);
  });
  it("does nothing with three Life cards, or without a DON!!", () => {
    for (const t of [{ life: 3 }, { don: { active: 3, leader: 1 } }]) {
      const g = hitIt(t);
      noQuestion(g);
      expect(hand(g, "p2")).toHaveLength(2);
    }
  });
  it("does nothing to an empty hand, nor when another card attacks", () => {
    noQuestion(hitIt({ foeHand: [] }));
    const g = set({ mine: ["n:P-048"], life: 5, don: { on: { n: 1 } }, foeHand: ["x:FIX-001"] });
    attack(g, ME, FOE);
    expect(hand(g, "p2")).toEqual(["x"]);
  });
});

describe("P-085 Jewelry Bonney", () => {
  const T = ["four:OP07-027", "five:OP10-031", "one:FIX-001"];
  const go = (t: Table = {}) => use(set({ lead: "OP07-019", hand: ["n:P-085"], mine: ["m:FIX-001"], theirs: T, ...t }));
  it("puts an opposing Character of cost 4 at most on top of its owner's Life, face-up", () => {
    const g = go();
    expect([...new Set(cardsOffered(g))]).toEqual(["four", "one"]);
    take(g, "top:four");
    expect(life(g, "p2")[0]).toBe("four");
    expect(life(g, "p2")).toHaveLength(4);
    expect(g.state.players.p2.life[0]!.faceUp).toBe(true);
    expect(board(g, "p2")).toEqual(["five", "one"]);
  });
  it("or under it, face-up", () => {
    const g = go();
    take(g, "bottom:one");
    expect(life(g, "p2").at(-1)).toBe("one");
    expect(g.state.players.p2.life.at(-1)!.faceUp).toBe(true);
  });
  it("may move nobody", () => {
    const g = go();
    nobody(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("needs a Supernovas Leader and no more Life than the opponent", () => {
    expect(cardsOffered(go({ life: 2 }))).toContain("four");
    noQuestion(go({ life: 4 }));
    noQuestion(go({ lead: "FIX-LEADER-R" }));
  });
});

describe("P-097 Shanks", () => {
  const T = ["b:EB03-019", "c:EB01-017"];
  const blockable = (g: Game, who: string) => {
    attack(g, who, FOE);
    const can = canBlock(g, "b") || canBlock(g, "c");
    settle(g);
    return can;
  };
  it("played, forbids [Blocker] for the turn", () => {
    const g = set({ hand: ["n:P-097"], mine: ["a:FIX-002"], theirs: T });
    play(g, "n");
    expect([blockable(g, ME), blockable(g, "a")]).toEqual([false, false]);
  });
  it("attacking, forbids it too, for the later attacks as well", () => {
    const g = set({ mine: ["n:P-097", "a:FIX-002"], theirs: T });
    expect(blockable(g, "a")).toBe(true);
    expect([blockable(g, "n"), blockable(g, ME)]).toEqual([false, false]);
  });
  it("lasts for that turn only", () => {
    const g = set({ hand: ["n:P-097"], mine: ["a:FIX-002"], theirs: T });
    play(g, "n");
    untilTurn(g, 13);
    expect(blockable(g, "a")).toBe(true);
  });
  it("does not stop its own player's blockers", () => {
    const g = set({ hand: ["n:P-097"], mine: ["b2:EB03-019"] });
    play(g, "n");
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(canBlock(g, "b2")).toBe(true);
  });
});

describe("P-100 Marshall.D.Teach", () => {
  const field = (t: Table = {}) => set({ foe: WB, mine: ["n:P-100", "own:OP17-092", "a:FIX-002"], theirs: ["b:EB03-019", "d:OP17-085"], foeHand: ["h:FIX-001"], ...t });
  it("attacking, negates every opposing Character for the turn", () => {
    const g = field();
    expect(costOf(g, "d")).toBe(17);
    attack(g, "n", FOE);
    expect(costOf(g, "d")).toBe(5);
    expect([costOf(g, "own", "p1"), pw(g, "b", "p2")]).toEqual([17, 7000]);
    if (offers(g).length === 0) expect(canBlock(g, "b")).toBe(false);
    settle(g);
    attack(g, "a", FOE);
    expect(canBlock(g, "b")).toBe(false);
    settle(g);
    untilTurn(g, 12);
    expect(costOf(g, "d")).toBe(17);
  });
  it("negates the opposing Leader too, before it can answer the attack", () => {
    const g = field();
    attack(g, "n", FOE);
    expect(offers(g)).toEqual([]);
    settle(g);
    attack(g, "a", FOE);
    expect(offers(g)).toEqual([]);
    const other = field();
    attack(other, "a", FOE);
    expect(offers(other)).toContain("apply");
  });
  it("negates nothing when it is played, or when another card attacks", () => {
    const g = use(field({ mine: ["a:FIX-002"], hand: ["n:P-100"] }));
    expect(costOf(g, "d")).toBe(17);
    const other = field();
    attack(other, "a", FOE);
    expect(costOf(other, "d")).toBe(17);
  });
  it("lets the Leader act again in the next turn", () => {
    const g = field();
    attack(g, "n", FOE);
    settle(g);
    untilTurn(g, 13);
    attack(g, "a", FOE);
    expect(offers(g)).toContain("apply");
    expect(canBlock(g, "b") || offers(g).length > 0).toBe(true);
  });
});
/** Answers where the chosen cards go: that permutation, with the first `up` of them on top of the deck. */
const place = (g: Game, permutation: string, up: number) => {
  const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:"));
  const swap = (s: string) => s.replace(/order:.*$/, `order:${permutation}|${up}`);
  g.submit({ ...asked, optionId: swap((asked as { optionId: string }).optionId), actionId: swap(asked.actionId) } as typeof asked);
};
/** The same, all of them under the deck, also when the engine asks for the order only. */
const placeUnder = (g: Game, permutation: string) =>
  offers(g).some((o) => o.includes("|")) ? place(g, permutation, 0) : order(g, ...permutation.split(",").map(Number));

describe("P-103 Portgas.D.Ace", () => {
  const seen = () => {
    const g = use(set({ hand: ["n:P-103", "h:FIX-002"] }));
    expect(cardsOffered(g)).toEqual(["h", top(1), top(2)]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    take(g, top(2));
    return g;
  };
  it("draws two and puts two cards of the hand on top of the deck, in either order", () => {
    const tops = ["0,1", "1,0"].map((o) => {
      const g = seen();
      place(g, o, 2);
      expect(hand(g, "p1")).toEqual([top(1)]);
      return deck(g, "p1").slice(0, 3).join(" ");
    });
    expect(sorted(tops)).toEqual(sorted([`h ${top(2)} ${top(3)}`, `${top(2)} h ${top(3)}`]));
  });
  it("or under it, in either order", () => {
    for (const [o, want] of [["0,1", ["h", top(2)]], ["1,0", [top(2), "h"]]] as const) {
      const g = seen();
      placeUnder(g, o);
      expect(bottom(g, 2)).toEqual(want);
    }
  });
  it("then gives one rested DON!! to the Leader", () => {
    const g = seen();
    placeUnder(g, "0,1");
    finishYes(g);
    expect([leaderDon(g), rested(g, "p1"), active(g, "p1")]).toEqual([1, 3, 6]);
  });
  it("may give no DON!!", () => {
    const g = seen();
    placeUnder(g, "0,1");
    nobody(g);
    expect(leaderDon(g)).toBe(0);
  });
});

describe("P-153 Portgas.D.Ace", () => {
  const go = () => use(set({ hand: ["n:P-153"], mine: ["m:FIX-002"], theirs: ["x:FIX-002", "y:EB01-041", "z:FIX-002"] }));
  const powers = (g: Game) => ["x", "y", "z"].map((id) => pw(g, id, "p2"));
  it("takes 3000 from two opposing Characters for this turn", () => {
    const g = go();
    expect(cardsOffered(g)).toEqual(["x", "y", "z"]);
    take(g, "x");
    expect(cardsOffered(g)).toEqual(["y", "z"]);
    take(g, "y");
    noQuestion(g);
    expect(powers(g)).toEqual([1000, 5000, 4000]);
    untilTurn(g, 12);
    expect(powers(g)).toEqual([4000, 8000, 4000]);
  });
  it("may take it from one, or none", () => {
    const g = go();
    take(g, "z");
    nobody(g);
    expect(powers(g)).toEqual([4000, 8000, 1000]);
    const none = go();
    nobody(none);
    expect(powers(none)).toEqual([4000, 8000, 4000]);
  });
});

describe("ST20-005 Charlotte Linlin", () => {
  const go = (t: Table = {}) => use(set({ hand: ["n:ST20-005", "h:FIX-001"], foeHand: ["x:FIX-001", "y:FIX-002", "z:EB01-005"], ...t }));
  const pay = (g: Game) => {
    accept(g);
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(g.player).toBe("p2");
    expect(offers(g).sort()).toEqual(["hand", "life"]);
    return g;
  };
  it("lets the opponent trash two cards of its choice from its hand", () => {
    const g = pay(go());
    take(g, "hand");
    expect(g.player).toBe("p2");
    take(g, "x");
    take(g, "z");
    expect([hand(g, "p2"), sorted(trash(g, "p2")), life(g, "p2").length]).toEqual([["y"], ["x", "z"], 3]);
  });
  it("or its own top Life card", () => {
    const g = pay(go({ foeLife: ["l:FIX-002"] }));
    take(g, "life");
    expect([trash(g, "p2"), life(g, "p2").length, hand(g, "p2").length, life(g, "p1").length]).toEqual([["l"], 2, 3, 3]);
  });
  it("lets it choose the Life with none left, for nothing", () => {
    const g = pay(go({ foeLife: 0 }));
    take(g, "life");
    expect([hand(g, "p2").length, trash(g, "p2")]).toEqual([3, []]);
    expect(g.state.phase).toBe("main");
  });
  it("trashes the only card of a hand of one", () => {
    const g = pay(go({ foeHand: ["x:FIX-001"] }));
    take(g, "hand");
    choose(g, "x");
    expect([hand(g, "p2"), trash(g, "p2")]).toEqual([[], ["x"]]);
  });
  it("may be refused, and cannot be paid with an empty hand", () => {
    const g = go();
    nobody(g);
    expect([hand(g, "p1"), hand(g, "p2").length]).toEqual([["h"], 3]);
    const poor = go({ hand: ["n:ST20-005"] });
    finishYes(poor);
    expect([poor.player, hand(poor, "p2").length, life(poor, "p2").length]).toEqual(["p1", 3, 3]);
  });
});

describe("ST22-005 Kouzuki Oden", () => {
  const H = ["a:FIX-001", "b:FIX-002", "c:EB01-041"];
  const KO = "ko:EB01-059";
  const BACK = "ko:OP14-048";
  it("is kept from a K.O. or a return by trashing two cards", () => {
    for (const ev of [KO, BACK]) {
      const g = slain("n", { mine: ["n:ST22-005"], hand: H, foeHand: [ev] });
      save(g);
      choose(g, "a", "c");
      expect([board(g, "p1"), hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["n"], ["b"], ["a", "c"]]);
    }
  });
  it("may be let go", () => {
    const g = slain("n", { mine: ["n:ST22-005"], hand: H, foeHand: [KO] });
    take(g, offers(g).find((o) => o.startsWith("ko") || o === "skip")!);
    expect([trash(g, "p1"), hand(g, "p1").length]).toEqual([["n"], 3]);
  });
  it("cannot be kept with one card in hand", () => {
    const g = slain("n", { mine: ["n:ST22-005"], hand: ["a:FIX-001"], foeHand: [KO] });
    noQuestion(g);
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["n"], ["a"]]);
  });
  it("is not kept from a battle, nor from its own player's effect", () => {
    const g = set({ turn: "p2", mine: ["n:ST22-005!"], hand: H, theirs: ["x:OP05-044"] });
    strike(g, "x", "n");
    noQuestion(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    const own = set({ mine: ["n:ST22-005", "m:ST22-005!"], hand: H });
    activate(own, "m");
    choose(own, "n");
    noQuestion(own);
    expect(board(own, "p1")).toEqual(["m"]);
  });
  it("rests three DON!! and returns another Character to stand up again, once in a turn", () => {
    const g = set({ mine: ["n:ST22-005", "p:FIX-001", "q:FIX-002"], theirs: ["x:FIX-001"], don: { active: 7 } });
    strike(g, "n", FOE);
    settle(g);
    expect(isTired(g, "n")).toBe(true);
    activate(g, "n");
    accept(g);
    expect(cardsOffered(g)).toEqual(["p", "q"]);
    take(g, "q");
    expect([isTired(g, "n"), hand(g, "p1").length, board(g, "p1")]).toEqual([false, 1, ["n", "p"]]);
    expect(dons3(g)).toEqual([4, 3, 7]);
    expect(canAttack(g, "n", FOE)).toBe(true);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("needs three active DON!! and another own Character", () => {
    expect(canActivate(set({ mine: ["n:ST22-005!", "p:FIX-001"], don: { active: 3 } }), "n")).toBe(true);
    expect(canActivate(set({ mine: ["n:ST22-005!", "p:FIX-001"], don: { active: 2, rested: 5 } }), "n")).toBe(false);
    expect(canActivate(set({ mine: ["n:ST22-005!"], theirs: ["x:FIX-001"] }), "n")).toBe(false);
  });
});

describe("ST23-003 Benn.Beckman", () => {
  const go = (t: Table = {}) => use(set({ lead: "OP17-020", hand: ["n:ST23-003", "h:FIX-001"], theirs: ["four:FIX-002", "five:EB02-029", "two:FIX-001"], ...t }));
  it("trashes a card to K.O. a Character of 4000 base power at most", () => {
    const g = go();
    accept(g);
    choose(g, "h");
    expect(cardsOffered(g)).toEqual(["four", "two"]);
    take(g, "four");
    expect([trash(g, "p1"), trash(g, "p2")]).toEqual([["h"], ["four"]]);
  });
  it("may refuse, or K.O. nobody", () => {
    const g = go();
    nobody(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    const none = go();
    accept(none);
    choose(none, "h");
    nobody(none);
    expect(board(none, "p2")).toHaveLength(3);
  });
  it("does nothing under another Leader, or with no card to trash", () => {
    for (const g of [go({ lead: "FIX-LEADER-R" }), go({ hand: ["n:ST23-003"] })]) {
      finishYes(g);
      expect(board(g, "p2")).toHaveLength(3);
    }
  });
});

describe("ST26-004 General Franky", () => {
  const go = () => use(set({ hand: ["n:ST26-004"], theirs: ["x:FIX-002", "y:EB01-041", "z:FIX-002"] }));
  const pay = () => {
    const g = go();
    accept(g);
    while (offers(g).some((o) => o.startsWith("return-don"))) take(g, offers(g).find((o) => o.startsWith("return-don"))!);
    expect(don(g)).toBe(8);
    return g;
  };
  const powers = (g: Game) => ["x", "y", "z"].map((id) => pw(g, id, "p2"));
  it("returns two DON!! to take 2000 from two Characters for this turn", () => {
    const g = pay();
    take(g, "y");
    expect(cardsOffered(g)).toEqual(["x", "z"]);
    take(g, "x");
    noQuestion(g);
    expect(powers(g)).toEqual([2000, 6000, 4000]);
    untilTurn(g, 12);
    expect(powers(g)).toEqual([4000, 8000, 4000]);
  });
  it("may take it from one, or none", () => {
    const g = pay();
    take(g, "z");
    nobody(g);
    expect(powers(g)).toEqual([4000, 8000, 2000]);
    const none = pay();
    nobody(none);
    expect(powers(none)).toEqual([4000, 8000, 4000]);
  });
  it("may refuse", () => {
    const g = go();
    nobody(g);
    expect(don(g)).toBe(10);
    expect(powers(g)).toEqual([4000, 8000, 4000]);
  });
});

describe("ST29-002 Usopp", () => {
  const T = ["one:FIX-001", "two:FIX-002", "three:EB02-029"];
  const go = (foeLife: number) => use(set({ hand: ["n:ST29-002"], life: 5, theirs: T, foeLife }));
  it("played, rests a Character costing no more than the opposing Life", () => {
    const g = go(2);
    expect(cardsOffered(g)).toEqual(["one", "two"]);
    take(g, "two");
    expect(["one", "two", "three"].map((id) => isTired(g, id, "p2"))).toEqual([false, true, false]);
    expect(cardsOffered(go(3))).toEqual(["one", "three", "two"]);
  });
  it("attacking, does the same", () => {
    const g = set({ mine: ["n:ST29-002"], theirs: T, foeLife: 1 });
    attack(g, "n", FOE);
    expect(cardsOffered(g)).toEqual(["one"]);
    take(g, "one");
    expect(isTired(g, "one", "p2")).toBe(true);
  });
  it("may rest nobody, and finds nobody at zero Life", () => {
    const g = go(3);
    nobody(g);
    expect(isTired(g, "one", "p2")).toBe(false);
    expect(cardsOffered(go(0))).toEqual([]);
  });
});

describe("ST29-014 Roronoa Zoro", () => {
  it("in the turn it is played attacks rested Characters only", () => {
    const g = use(set({ hand: ["n:ST29-014"], theirs: ["r:FIX-001!", "u:FIX-001"] }));
    expect([canAttack(g, "n", "r"), canAttack(g, "n", "u"), canAttack(g, "n", FOE)]).toEqual([true, false, false]);
    untilTurn(g, 13);
    expect(canAttack(g, "n", FOE)).toBe(true);
  });
  const go = (t: Table = {}) => set({ mine: ["n:ST29-014", "m:FIX-001"], hand: ["t:OP12-104", "e:OP14-057", "h:FIX-001"], don: { active: 1, rested: 3 }, ...t });
  it("trashes a card with a [Trigger] to draw one and give one rested DON!!, once in a turn", () => {
    for (const to of [ME, "m", "n"]) {
      const g = go();
      activate(g, "n");
      accept(g);
      expect(cardsOffered(g)).toEqual(["e", "t"]);
      take(g, "e");
      expect(sorted(hand(g, "p1"))).toEqual(sorted(["h", "t", top()]));
      expect(cardsOffered(g)).toEqual(["m", "n", ME].sort());
      take(g, to);
      expect(to === ME ? leaderDon(g) : given(g, to)).toBe(1);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
      expect(canActivate(g, "n")).toBe(false);
    }
  });
  it("may give no DON!!", () => {
    const g = go();
    activate(g, "n");
    accept(g);
    choose(g, "t");
    nobody(g);
    expect(rested(g, "p1")).toBe(3);
  });
  it("can draw also with no rested DON!! to give", () => {
    const none = go({ don: { active: 2 } });
    activate(none, "n");
    accept(none);
    choose(none, "t");
    finishYes(none);
    expect([hand(none, "p1").includes(top()), active(none, "p1")]).toEqual([true, 2]);
  });
  it("needs a card with a [Trigger] in hand", () => {
    expect(canActivate(go({ hand: ["h:FIX-001"] }), "n")).toBe(false);
  });
});

describe("ST29-017 Iai Death Lion Song", () => {
  const T = ["one:FIX-001", "three:EB02-029", "four:OP07-027"];
  const go = (n: number) => {
    const g = threatened({ hand: ["e:ST29-017"], mine: ["a:FIX-001"], theirs: T, life: n });
    counterEvent(g, "e");
    expect(cardsOffered(g)).toEqual(["a", ME]);
    return g;
  };
  it("raises by 4000 for the battle and, with two Life cards, K.O.s a Character of cost 3 at most", () => {
    const g = go(2);
    take(g, ME);
    expect(cardsOffered(g)).toEqual(["one", "three"]);
    take(g, "three");
    expect(trash(g, "p2")).toEqual(["three"]);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("K.O.s nobody with three Life cards", () => {
    const g = go(3);
    take(g, ME);
    noQuestion(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("may raise nobody and still K.O., or K.O. nobody", () => {
    const g = go(1);
    nobody(g);
    take(g, "one");
    expect([trash(g, "p2"), defense(g)]).toEqual([["one"], 5000]);
    const none = go(2);
    take(none, "a");
    nobody(none);
    expect(board(none, "p2")).toHaveLength(3);
  });
  it("[Trigger] draws two and trashes one", () => {
    const g = hit("ST29-017", { hand: ["h:FIX-002"] });
    trigger(g);
    expect(cardsOffered(g)).toEqual(["h", top(1), top(2)]);
    take(g, "h");
    expect(sorted(hand(g, "p1"))).toEqual([top(1), top(2)]);
    expect(sorted(trash(g, "p1"))).toEqual(["h", "t"]);
  });
});

describe("ST30-006 Jinbe", () => {
  const go = (...h: string[]) => use(set({ hand: ["n:ST30-006", ...h] }));
  it("trashes a Character of exactly 6000 power to draw two", () => {
    const g = go("a:OP07-027", "b:ST30-005", "five:EB02-029", "seven:OP10-031", "e:ST30-017");
    accept(g);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(sorted(hand(g, "p1"))).toEqual(sorted(["b", "e", "five", "seven", top(1), top(2)]));
  });
  it("may refuse", () => {
    const g = go("a:OP07-027");
    nobody(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("draws nothing without one", () => {
    const g = go("five:EB02-029", "seven:OP10-031");
    noQuestion(g);
    expect(hand(g, "p1")).toHaveLength(2);
  });
});

describe("ST30-008 Marco", () => {
  const M = "ST30-008";
  const fall = (t: Table = {}) => slain("n", { mine: [`n:${M}`], hand: ["a:OP07-027", "b:ST30-005", "five:EB02-029"], ...t });
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [`n:${M}`] }), "n")).toBe(true);
  });
  it("K.O.'d, trashes a Character of 6000 power to come back rested", () => {
    const g = fall();
    accept(g);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(cardsOnField(g)).toEqual([M]);
    expect(g.state.players.p1.board[0]!.rested).toBe(true);
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(don(g)).toBe(10);
  });
  it("works in a lost battle", () => {
    const g = set({ turn: "p2", mine: [`n:${M}!`], hand: ["a:OP07-027"], theirs: ["x:OP05-044"] });
    strike(g, "x", "n");
    accept(g);
    choose(g, "a");
    expect(cardsOnField(g)).toEqual([M]);
  });
  it("may stay in the trash", () => {
    const g = fall();
    nobody(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 3]);
  });
  it("does not come back without such a card, nor from the hand", () => {
    const g = fall({ hand: ["five:EB02-029", "seven:OP10-031"] });
    noQuestion(g);
    expect(board(g, "p1")).toEqual([]);
    noQuestion(fall({ foeHand: [BOUNCE6] }));
  });
});

describe("ST30-010 Crocodile", () => {
  const go = () => use(set({ hand: ["n:ST30-010"], theirs: ["x:EB01-041!", "y:FIX-001!", "u:FIX-002"] }));
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:ST30-010"] }), "n")).toBe(true);
  });
  it("keeps one rested opposing Character rested through the next Refresh Phase only", () => {
    const g = go();
    expect(cardsOffered(g)).toEqual(["x", "y"]);
    take(g, "x");
    untilTurn(g, 12);
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([true, false]);
    untilTurn(g, 14);
    expect(isTired(g, "x", "p2")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = go();
    nobody(g);
    untilTurn(g, 12);
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([false, false]);
  });
});

describe('ST30-015 The Name of This Era Is "Whitebeard"!!', () => {
  const go = (mine: string[], t: Table = {}) => threatened({ hand: ["e:ST30-015"], mine, ...t });
  it("[Counter] raises the Leader or a Character by 4000 with two Characters of 6000 base power", () => {
    const g = go(["a:OP07-027", "b:ST30-005!"]);
    counterEvent(g, "e");
    expect(cardsOffered(g)).toEqual(["a", "b", ME].sort());
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] gives nothing with one, with other powers, or with opposing ones", () => {
    expect(countered(go(["a:OP07-027", "s:OP10-031", "v:EB02-029"], { theirs: ["x:OP07-027"] }))).toBe(5000);
  });
  it("[Counter] counts base power", () => {
    const g = set({ turn: "p2", foe: "OP17-058", hand: ["e:ST30-015"], mine: ["a:OP07-027", "b:ST30-005"] });
    attack(g, FOE, ME);
    accept(g);
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1) take(g, offers(g).find((o) => o.startsWith("return-don") || o === "a")!);
    expect(pw(g, "a")).toBe(4000);
    toCounter(g);
    expect(countered(g)).toBe(9000);
  });
  const T = ["one:FIX-001", "six:OP07-027", "seven:OP10-031"];
  it("[Trigger] K.O.s a Character of 6000 power at most", () => {
    const g = hit("ST30-015", { theirs: T });
    expect(triggerTargets(g).filter((o) => o !== "done")).toEqual(["one", "six"]);
    triggerOn(g, "six");
    expect(trash(g, "p2")).toEqual(["six"]);
  });
  it("[Trigger] looks at the power of the moment, and may K.O. nobody", () => {
    const g = hit("ST30-015", { theirs: T, mine: ["s:OP14-027!"] });
    trigger(g);
    expect(cardsOffered(g)).toEqual(["one", "seven", "six"]);
    nobody(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("ST30-017 And You Get Yourself in Big Trouble!!", () => {
  const seen = ["a:OP07-027", "five:EB02-029", "ev:ST30-015", "b:ST30-005", "seven:OP10-031", "last:ST30-005"];
  it("looks at five and takes one Character of exactly 6000 power", () => {
    const g = use(set({ hand: ["n:ST30-017"], top: seen }));
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    pick(g, "b");
    order(g, 3, 1, 0, 2);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(bottom(g, 4)).toEqual(["seven", "five", "a", "ev"]);
    expect(deck(g, "p1")[0]).toBe("last");
  });
  it("may take nothing", () => {
    const g = use(set({ hand: ["n:ST30-017"], top: seen }));
    nobody(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "b", "ev", "five", "seven"]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("ST30-017", { top: seen });
    trigger(g);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    pick(g, "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("ST33-002 Sakazuki", () => {
  const hitIt = (n: number, t: Table = {}) => {
    const g = set({ mine: ["n:ST33-002"], hand: ["h:FIX-001", "k:FIX-002"], foeHand: same(n, "f"), ...t });
    attack(g, "n", FOE);
    return g;
  };
  it("attacking, trashes a card to make an opponent with six trash one of its choice", () => {
    const g = hitIt(6);
    accept(g);
    choose(g, "k");
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(g.player).toBe("p2");
    expect(offers(g)).toHaveLength(6);
    take(g, "f3");
    expect(trash(g, "p2")).toEqual(["f3"]);
  });
  it("may refuse", () => {
    const g = hitIt(6);
    nobody(g);
    expect([hand(g, "p1").length, hand(g, "p2").length]).toEqual([2, 6]);
  });
  it("can still trash its own card against a hand of five, for nothing", () => {
    const g = hitIt(5);
    accept(g);
    take(g, "h");
    expect([trash(g, "p1"), hand(g, "p2").length]).toEqual([["h"], 5]);
  });
  it("cannot be paid with an empty hand", () => {
    const g = hitIt(6, { hand: [] });
    noQuestion(g);
    expect(hand(g, "p2")).toHaveLength(6);
  });
  const H = ["four:OP12-052", "three:OP12-035", "five:OP10-031", "o:FIX-001", "e:EB04-050"];
  it("K.O.'d, plays a Navy Character of cost 4 at most from the hand", () => {
    const g = slain("n", { mine: ["n:ST33-002"], hand: H });
    expect(cardsOffered(g)).toEqual(["four", "three"]);
    take(g, "four");
    expect([board(g, "p1"), isTired(g, "four"), active(g, "p1")]).toEqual([["four"], false, 10]);
  });
  it("may play none, and plays none when returned to the hand", () => {
    const g = slain("n", { mine: ["n:ST33-002"], hand: H });
    nobody(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 5]);
    noQuestion(slain("n", { mine: ["n:ST33-002"], hand: H, foeHand: [BOUNCE6] }));
  });
});
