// Referee tests, group G17: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
const REVO = "OP07-001";
const NAVY = "OP16-060";
const WB = "OP17-001";
const FOXY = "OP07-059";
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

describe("EB05-019 I Choose to Open This Country to the World!!", () => {
  const E = "e:EB05-019";
  const ready = (t: Table = {}) => set({ turn: "p2", lead: WANO, hand: [E], don: { active: 3 }, ...t });
  it("rests a card and gives 4000 to the Leader for that battle only", () => {
    const g = ready({ mine: ["a:FIX-001"] });
    counter(g, "e");
    yes(g, "a", ME);
    expect(isTired(g, "a")).toBe(true);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("can rest a Character, the Leader, the Stage or a DON!!, not a rested card", () => {
    const g = ready({ mine: ["a:FIX-001", "b:FIX-001!"], stage: "OP05-117" });
    counter(g, "e");
    accept(g);
    const all = offers(g).join(" ");
    for (const id of ["a", ME, "stage"]) expect(tails(g)).toContain(id);
    expect(all).toMatch(/don/i);
    expect(tails(g)).not.toContain("b");
  });
  it("can be paid with one more DON!!", () => {
    const g = ready({ don: { active: 2 }, tired: true });
    counter(g, "e");
    accept(g);
    if (offers(g).some((o) => /don/i.test(o) && o !== "done")) take(g, offers(g).find((o) => /don/i.test(o) && o !== "done")!);
    yes(g, ME);
    expect(active(g, "p1")).toBe(0);
    expect(defense(g)).toBe(9000);
  });
  it("gives nothing when the cost is refused or cannot be paid", () => {
    const g = ready();
    counter(g, "e");
    decline(g);
    finish(g);
    expect(defense(g)).toBe(5000);
    expect(active(g, "p1")).toBe(2);
    const h = ready({ don: { active: 1 }, tired: true });
    counter(h, "e");
    finishYes(h);
    expect(defense(h)).toBe(5000);
  });
  it("chooses only Land of Wano cards, or none", () => {
    const g = ready({ mine: ["w:OP12-023", "a:FIX-001"] });
    counter(g, "e");
    yes(g, "a");
    expect(cardsOffered(g)).toEqual(sorted([ME, "w"]));
    expect(canDecline(g)).toBe(true);
    const h = ready({ lead: "FIX-LEADER-R", mine: ["a:FIX-001"] });
    counter(h, "e");
    finishYes(h);
    expect(defense(h)).toBe(5000);
  });
  it("[Trigger] plays a Land of Wano Character of up to 6000 against 3 Life", () => {
    const g = hit("EB05-019", { foeLife: 3, hand: ["six:OP12-023", "seven:OP12-032", "other:FIX-001"] });
    expect(triggerTargets(g).filter((o) => o !== "done")).toEqual(["six"]);
    triggerOn(g, "six");
    expect(board(g, "p1")).toEqual(["six"]);
    const h = hit("EB05-019", { foeLife: 4, hand: ["six:OP12-023"] });
    if (canTrigger(h)) trigger(h);
    finishYes(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("EB05-024 Little Sadi", () => {
  it("under an Impel Down Leader blocks and costs 3", () => {
    const g = set({ turn: "p2", lead: "OP16-041", mine: ["s:EB05-024"] });
    expect(cost(g.state, "p1", "s")).toBe(3);
    expect(blocksFor(g, "s")).toBe(true);
  });
  it("under another Leader does neither", () => {
    const g = set({ turn: "p2", mine: ["s:EB05-024"] });
    expect(cost(g.state, "p1", "s")).toBe(1);
    expect(blocksFor(g, "s")).toBe(false);
  });
  it("still costs 1 to play, and has no power", () => {
    const g = set({ lead: "OP16-041", hand: ["s:EB05-024"], don: { active: 1 } });
    play(g, "s");
    expect(cost(g.state, "p1", "s")).toBe(3);
    expect(pw(g, "s")).toBe(0);
  });
});

describe("OP03-072 Gum-Gum Jet Gatling", () => {
  const ready = (t: Table = {}) => set({ turn: "p2", hand: ["e:OP03-072", "x:FIX-001"], don: { active: 1 }, ...t });
  it("trashes a card from the hand for 3000 during the battle", () => {
    const g = ready({ mine: ["a:FIX-001!"] });
    counter(g, "e", "a");
    yes(g, "x", "a");
    expect(trash(g, "p1")).toEqual(expect.arrayContaining(["x", "e"]));
    expect(defense(g)).toBe(5000);
    settle(g);
    expect(board(g, "p1")).toEqual([]); // equal power still loses
  });
  it("can go to a card that is not attacked, or to nobody", () => {
    const g = ready({ mine: ["a:FIX-001!"] });
    counter(g, "e", "a");
    yes(g, "x");
    expect(cardsOffered(g)).toEqual(sorted(["a", ME]));
    expect(canDecline(g)).toBe(true);
    pick(g, ME);
    expect(defense(g)).toBe(2000);
  });
  it("can be used without trashing, for nothing", () => {
    const g = ready();
    counter(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["x"]);
    expect(defense(g)).toBe(5000);
  });
  it("gives nothing when no other card can be trashed", () => {
    const g = ready({ hand: ["e:OP03-072"] });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger] adds an active DON!!, if any is left", () => {
    const g = hit("OP03-072", { don: { active: 4, rested: 1 } });
    trigger(g);
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 1]);
    const h = hit("OP03-072");
    if (canTrigger(h)) trigger(h);
    mostDon(h);
    expect(don(h)).toBe(10);
  });
});

describe("OP05-004 Emporio.Ivankov", () => {
  const HAND = ["r5:OP05-012", "r6:OP06-003", "same:OP13-008", "x:FIX-001"];
  it("with 7000 power plays a Revolutionary of up to 5000, never a namesake", () => {
    const g = set({ mine: ["i:OP05-004"], don: { active: 0, on: { i: 2 } }, hand: HAND });
    activate(g, "i");
    expect(cardsOffered(g)).toEqual(["r5"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "r5");
    expect(sorted(board(g, "p1"))).toEqual(["i", "r5"]);
    expect(isTired(g, "r5")).toBe(false);
    expect(canActivate(g, "i")).toBe(false);
  });
  it("does nothing with 6000 power", () => {
    const g = set({ mine: ["i:OP05-004"], don: { active: 0, on: { i: 1 } }, hand: HAND });
    if (canActivate(g, "i")) activate(g, "i");
    finishYes(g);
    expect(board(g, "p1")).toEqual(["i"]);
  });
  it("can play nobody", () => {
    const g = set({ mine: ["i:OP05-004"], don: { active: 0, on: { i: 3 } }, hand: HAND });
    activate(g, "i");
    decline(g);
    expect(hand(g, "p1")).toHaveLength(4);
  });
});

describe("OP07-085 Stussy", () => {
  const ready = (t: Table = {}) => set({ hand: ["s:OP07-085"], ...t });
  it("trashes a Character of ours for any opposing one, whatever the cost", () => {
    const g = ready({ mine: ["a:FIX-001"], theirs: ["big:P-041", "b:FIX-001"] });
    play(g, "s");
    yes(g, "a");
    expect(cardsOffered(g)).toEqual(["b", "big"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "big");
    expect(trash(g, "p2")).toEqual(["big"]);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
  it("can trash itself when it is alone", () => {
    const g = ready({ theirs: ["big:P-041"] });
    play(g, "s");
    yes(g, "s", "big");
    expect(board(g, "p1")).toEqual([]);
    expect(board(g, "p2")).toEqual([]);
  });
  it("K.O.s nobody when nobody is trashed", () => {
    const g = ready({ mine: ["a:FIX-001"], theirs: ["big:P-041"] });
    play(g, "s");
    decline(g);
    finish(g);
    expect(board(g, "p2")).toEqual(["big"]);
    expect(sorted(board(g, "p1"))).toEqual(["a", "s"]);
  });
  it("trashing is not a K.O.", () => {
    const g = ready({ mine: ["m:OP14-085"], theirs: ["big:P-041"] });
    play(g, "s");
    yes(g, "m", "big");
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["m"]);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP08-040 Atmos", () => {
  const TWO = ["s:OP08-040", "w1:OP09-049", "w2:ST22-004"];
  it("shows two cards and sends back a Character of cost 4 or less", () => {
    const g = set({ lead: WB, hand: TWO, mine: ["own:FIX-001"], theirs: ["four:OP07-027", "five:OP12-076"] });
    play(g, "s");
    yes(g, "w1", "w2");
    expect(cardsOffered(g)).not.toContain("five");
    expect(cardsOffered(g)).not.toContain("own");
    yes(g, "four");
    expect(hand(g, "p2")).toEqual(["four"]);
    expect(sorted(hand(g, "p1"))).toEqual(["w1", "w2"]);
  });
  it("needs two such cards in the hand", () => {
    const g = set({ lead: WB, hand: ["s:OP08-040", "w1:OP09-049", "x:FIX-001"], theirs: ["four:OP07-027"] });
    play(g, "s");
    finishYes(g);
    expect(board(g, "p2")).toEqual(["four"]);
  });
  it("needs a Whitebeard Leader", () => {
    const g = set({ hand: TWO, theirs: ["four:OP07-027"] });
    play(g, "s");
    finishYes(g);
    expect(board(g, "p2")).toEqual(["four"]);
  });
  it("can be refused, and can return nobody", () => {
    const g = set({ lead: WB, hand: TWO, theirs: ["four:OP07-027"] });
    play(g, "s");
    decline(g);
    finish(g);
    expect(board(g, "p2")).toEqual(["four"]);
    const h = set({ lead: WB, hand: TWO, theirs: ["four:OP07-027", "b:FIX-001"] });
    play(h, "s");
    yes(h, "w1", "w2");
    expect(canDecline(h)).toBe(true);
  });
  it("looks at the cost on the field, not at the printed one", () => {
    const g = set({ lead: WB, hand: [...TWO, "e:OP05-094"], theirs: ["five:OP12-076", "b:FIX-001"] });
    play(g, "e");
    yes(g, "five");
    finish(g);
    play(g, "s");
    yes(g, "w1", "w2", "five");
    expect(hand(g, "p2")).toEqual(["five"]);
  });
});

describe("OP09-014 Limejuice", () => {
  const ready = (foes: string[], extra: string[] = []) => set({ hand: ["l:OP09-014", ...extra], theirs: foes });
  it("stops one blocker of up to 4000 for the turn, not the others", () => {
    const g = ready(["four:ST35-001", "five:OP05-090", "two:OP05-013"]);
    play(g, "l");
    expect(cardsOffered(g)).toEqual(["four", "two"]);
    pick(g, "four");
    attack(g, ME, FOE);
    expect(canBlock(g, "four")).toBe(false);
    expect(canBlock(g, "two")).toBe(true);
    expect(canBlock(g, "five")).toBe(true);
  });
  it("can stop nobody", () => {
    const g = ready(["four:ST35-001", "two:OP05-013"]);
    play(g, "l");
    decline(g);
    attack(g, ME, FOE);
    expect(canBlock(g, "four")).toBe(true);
  });
  it("still holds when the power goes over 4000", () => {
    const g = ready(["four:ST35-001", "two:OP05-013"]);
    play(g, "l");
    pick(g, "four");
    g.state.players.p2.board[0]!.powerModifiers.push({ amount: 3000, expiresAtTurn: 11 } as never);
    attack(g, ME, FOE);
    expect(canBlock(g, "four")).toBe(false);
  });
  it("ends with the turn", () => {
    const g = ready(["four:ST35-001", "two:OP05-013"]);
    play(g, "l");
    pick(g, "four");
    untilTurn(g, 13);
    attack(g, ME, FOE);
    expect(canBlock(g, "four")).toBe(true);
  });
});

describe("OP14-113 Marguerite", () => {
  const TOP = ["am:OP08-048", "ku:OP14-114", "x1:FIX-001", "ev:OP07-055", "x2:FIX-002", "six:OP08-048"];
  it("takes an Amazon Lily or Kuja card out of five, then trashes a card", () => {
    const g = set({ hand: ["m:OP14-113", "h:FIX-001"], top: TOP });
    play(g, "m");
    const seen = cardsOffered(g);
    for (const id of ["am", "ku", "ev"]) expect(seen).toContain(id);
    for (const id of ["x1", "x2", "six"]) expect(seen).not.toContain(id);
    pick(g, "ku");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    order(g, 3, 2, 1, 0);
    expect(bottom(g, 4)).toEqual(["x2", "ev", "x1", "am"]);
    expect(cardsOffered(g)).toEqual(["h", "ku"]);
    pick(g, "h");
    expect(hand(g, "p1")).toEqual(["ku"]);
    expect(trash(g, "p1")).toEqual(["h"]);
  });
  it("trashes a card even when nothing is taken", () => {
    const g = set({ hand: ["m:OP14-113", "h:FIX-001"], top: TOP });
    play(g, "m");
    decline(g);
    order(g, 0, 1, 2, 3, 4);
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("[Trigger] plays it under a Kuja Leader, not under another", () => {
    const g = hit("OP14-113", { lead: "OP07-038", top: TOP });
    trigger(g);
    expect(cardsOnField(g)).toEqual(["OP14-113"]);
    expect(offers(g).length).toBeGreaterThan(0);
    const h = hit("OP14-113", { top: TOP });
    if (canTrigger(h)) trigger(h);
    finishYes(h);
    expect(cardsOnField(h)).toEqual([]);
  });
});

describe("OP15-055 Go Ahead and Use 'Em, Mr. Luffy!!!", () => {
  const ready = (t: Table = {}) => set({ hand: ["e:OP15-055"], mine: ["d:OP10-054", "x:FIX-001"], don: { active: 3 }, ...t });
  const blocking = (g: Game) => {
    play(g, "e");
    take(g, offers(g)[1]!);
  };
  it("draws two when that is chosen", () => {
    const g = ready();
    play(g, "e");
    expect(offers(g)).toHaveLength(2);
    take(g, offers(g)[0]!);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(offers(g)).toEqual([]);
  });
  it("makes a Dressrosa Character a blocker for the next opposing turn", () => {
    const g = ready();
    blocking(g);
    expect(cardsOffered(g)).toEqual(["d"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "d");
    expect(hand(g, "p1")).toEqual([]);
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(canBlock(g, "d")).toBe(true);
    expect(canBlock(g, "x")).toBe(false);
  });
  it("lasts no longer than that turn", () => {
    const g = ready();
    blocking(g);
    pick(g, "d");
    untilTurn(g, 14);
    attack(g, FOE, ME);
    expect(canBlock(g, "d")).toBe(false);
  });
});

describe("OP15-094 Roronoa Zoro", () => {
  const ready = (t: Table = {}) => set({ turn: "p2", mine: ["z:OP15-094", "s:ST14-005"], foeHand: [KO5], ...t });
  it("goes to the trash in place of a Straw Hat K.O.'d by the opponent", () => {
    const g = ready();
    hitBy(g, "s");
    save(g);
    expect(board(g, "p1")).toEqual(["s"]);
    expect(trash(g, "p1")).toEqual(["z"]);
  });
  it("also when the card would go back to the hand", () => {
    const g = ready({ foeHand: [BOUNCE6] });
    hitBy(g, "s");
    save(g);
    expect(board(g, "p1")).toEqual(["s"]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("also when the card would go under the deck", () => {
    const g = ready({ foeHand: ["ko:OP10-060"] });
    hitBy(g, "s");
    save(g);
    expect(board(g, "p1")).toEqual(["s"]);
    expect(deck(g, "p1")).toHaveLength(20);
  });
  it("may let it go", () => {
    const g = ready();
    hitBy(g, "s");
    refuseReplacement(g);
    expect(board(g, "p1")).toEqual(["z"]);
  });
  it("does not save itself, nor a Character of another crew", () => {
    const g = ready({ mine: ["z:OP15-094", "s:ST14-005", "x:FIX-001"] });
    hitBy(g, "z");
    expect(mayReplace(g)).toBe(false);
    expect(sorted(board(g, "p1"))).toEqual(["s", "x"]);
    const h = ready({ mine: ["z:OP15-094", "x:FIX-001"] });
    hitBy(h, "x");
    expect(mayReplace(h)).toBe(false);
    expect(board(h, "p1")).toEqual(["z"]);
  });
  it("does not help in battle", () => {
    const g = ready({ mine: ["z:OP15-094!", "s:ST14-005!"], theirs: ["big:P-041"] });
    strike(g, "big", "s");
    expect(board(g, "p1")).toEqual(["z"]);
  });
  it("does not answer our own effects", () => {
    const g = set({ mine: ["z:OP15-094", "s:ST14-005"], hand: ["st:OP07-085"], theirs: ["b:FIX-001"] });
    play(g, "st");
    accept(g);
    pick(g, "s");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["s"]);
  });
  it("can be used when two Straw Hats would go at once", () => {
    const g = ready({ mine: ["z:OP15-094", "a:ST21-005!", "b:OP16-091!"], foeHand: ["ko:OP06-040"] });
    hitBy(g, "a");
    choose(g, "b");
    expect(mayReplace(g)).toBe(true);
    save(g);
    if (mayReplace(g)) save(g);
    expect(trash(g, "p1")).toContain("z");
  });
  it("blocks", () => {
    expect(blocksFor(ready(), "z")).toBe(true);
  });
});

describe("OP16-075 Monkey.D.Garp", () => {
  it("under a Navy Leader adds an active and a rested DON!!", () => {
    const g = set({ lead: NAVY, hand: ["m:OP16-075"], don: { active: 6 } });
    play(g, "m");
    for (let i = 0; i < 4; i += 1) mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 6]);
  });
  it("does nothing under another Leader", () => {
    const g = set({ hand: ["m:OP16-075"], don: { active: 6 } });
    play(g, "m");
    finishYes(g);
    expect(don(g)).toBe(6);
  });
  it("adds only the active one when a single DON!! is left", () => {
    const g = set({ lead: NAVY, hand: ["m:OP16-075"], don: { active: 9 } });
    play(g, "m");
    for (let i = 0; i < 4; i += 1) mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 5]);
  });
  it("lets the player add none", () => {
    const g = set({ lead: NAVY, hand: ["m:OP16-075"], don: { active: 6 } });
    play(g, "m");
    expect(offers(g).length).toBeGreaterThan(0);
    finish(g);
    expect(don(g)).toBe(6);
  });
});

describe("OP18-024 Kokoro", () => {
  const ready = () => set({ mine: ["k:OP18-024"], tired: true });
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["k:OP18-024"] }), "k")).toBe(true);
  });
  it("at the end of our turn can be trashed to ready the Leader", () => {
    const g = ready();
    g.pass();
    accept(g);
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(g.state.players.p1.leaderRested).toBe(false);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("may stay", () => {
    const g = ready();
    g.pass();
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
    expect(g.state.players.p1.leaderRested).toBe(true);
  });
  it("asks nothing at the end of the opposing turn", () => {
    const g = set({ turn: "p2", mine: ["k:OP18-024"], tired: true });
    g.pass();
    finishYes(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
});

describe("OP18-087 Stansen", () => {
  it("costs 15 on the field and has 6000 power when alone", () => {
    const g = set({ mine: ["s:OP18-087"], theirs: ["x:FIX-001"] });
    expect(cost(g.state, "p1", "s")).toBe(15);
    expect(pw(g, "s")).toBe(6000);
  });
  it("still costs 3 to play", () => {
    const g = set({ hand: ["s:OP18-087"], don: { active: 3 } });
    play(g, "s");
    expect(board(g, "p1")).toEqual(["s"]);
  });
  it("loses the power next to a cheaper Character, not next to another giant", () => {
    expect(pw(set({ mine: ["s:OP18-087", "x:FIX-001"] }), "s")).toBe(4000);
    expect(pw(set({ mine: ["s:OP18-087", "b:OP17-092"] }), "s")).toBe(6000);
  });
  it("counts a cost of exactly 12, not 11", () => {
    const g = set({ turn: "p2", lead: "OP17-079", mine: ["s:OP18-087", "r:OP17-094"], foeHand: ["a:OP17-097", "b:OP17-097"] });
    expect(cost(g.state, "p1", "r")).toBe(13);
    play(g, "a");
    expect(cost(g.state, "p1", "r")).toBe(12);
    expect(pw(g, "s")).toBe(6000);
    play(g, "b");
    expect(pw(g, "s")).toBe(4000);
  });
});

describe("ST13-017 Flame Dragon King", () => {
  it("gives 4000 for the battle, then lets us reorder our Life", () => {
    const g = set({ turn: "p2", hand: ["e:ST13-017"], life: ["a:FIX-001", "b:FIX-002^", "c:FIX-001"], mine: ["x:FIX-001!"] });
    counter(g, "e");
    expect(cardsOffered(g)).toEqual(sorted([ME, "x"]));
    pick(g, ME);
    order(g, 2, 1, 0);
    expect(sorted(life(g, "p1"))).toEqual(["a", "b", "c"]);
    expect(life(g, "p1")).toEqual(["c", "b", "a"]);
    expect(faceUp(g)).toEqual(["b"]);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("can strengthen nobody and still reorder", () => {
    const g = set({ turn: "p2", hand: ["e:ST13-017"], life: ["a:FIX-001", "b:FIX-002", "c:FIX-001"] });
    counter(g, "e");
    decline(g);
    order(g, 1, 0, 2);
    expect(life(g, "p1")).toEqual(["b", "a", "c"]);
    expect(defense(g)).toBe(5000);
  });
  const T = { life: ["t:ST13-017", "l1:FIX-001", "l2:FIX-002"], hand: ["h:ST13-019"] };
  it("[Trigger] swaps the top or bottom Life card with one of the hand", () => {
    const g = hit("ST13-017", T);
    trigger(g);
    accept(g);
    expect(cardsOffered(g)).toEqual(["l1", "l2"]);
    pick(g, "l2");
    expect(cardsOffered(g)).toEqual(["h", "l2"]);
    pick(g, "h");
    expect(life(g, "p1")).toEqual(["h", "l1"]);
    expect(hand(g, "p1")).toEqual(["l2"]);
  });
  it("[Trigger] may put no card back", () => {
    const g = hit("ST13-017", T);
    trigger(g);
    accept(g);
    pick(g, "l1");
    decline(g);
    expect(life(g, "p1")).toEqual(["l2"]);
    expect(sorted(hand(g, "p1"))).toEqual(["h", "l1"]);
  });
  it("[Trigger] does nothing without any other Life card", () => {
    const g = set({ turn: "p2", hand: ["h:FIX-001"] });
    g.state.players.p1.life = cards("t:ST13-017");
    strike(g, FOE, ME);
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(life(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toContain("h");
  });
});

describe("ST13-019 The Three Brothers' Bond", () => {
  const TOP = ["s:ST13-008", "a:ST22-010", "l6:OP13-118", "x:FIX-001", "l:ST21-014", "six:ST22-010"];
  it("[Main] takes one of the three brothers of cost 5 or less out of five", () => {
    const g = set({ hand: ["e:ST13-019"], top: TOP });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(expect.arrayContaining(["a", "l", "s"]));
    for (const id of ["l6", "x", "six"]) expect(cardsOffered(g)).not.toContain(id);
    pick(g, "a");
    order(g, 1, 0, 2, 3);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(bottom(g, 4)).toEqual(["l6", "s", "x", "l"]);
  });
  it("[Main] can take nothing", () => {
    const g = set({ hand: ["e:ST13-019"], top: TOP });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("[Trigger] does the same", () => {
    const g = hit("ST13-019", { top: TOP });
    trigger(g);
    pick(g, "l");
    finish(g);
    expect(hand(g, "p1")).toEqual(["l"]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
});

describe("ST22-016 Take That Back!!", () => {
  const ready = (card: string) => set({ turn: "p2", hand: ["e:ST22-016"], top: [`c:${card}`], mine: ["a:FIX-001!"] });
  it("gives 4000 when the top card is a Whitebeard one, which stays there", () => {
    const g = ready("ST22-004");
    counter(g, "e", "a");
    expect(cardsOffered(g)).toEqual(sorted(["a", ME]));
    expect(canDecline(g)).toBe(true);
    pick(g, "a");
    expect(defense(g)).toBe(6000);
    expect(deck(g, "p1")[0]).toBe("c");
    settle(g);
    expect(pw(g, "a")).toBe(2000);
  });
  it("accepts a former member", () => {
    const g = ready("OP08-055");
    counter(g, "e", "a");
    pick(g, "a");
    expect(defense(g)).toBe(6000);
  });
  it("gives nothing for any other card", () => {
    const g = ready("FIX-001");
    counter(g, "e", "a");
    finishYes(g);
    expect(defense(g)).toBe(2000);
    expect(deck(g, "p1")[0]).toBe("c");
  });
  it("[Trigger] draws a card", () => {
    const g = hit("ST22-016");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
});

describe("ST24-005 X.Drake", () => {
  const SUPER = "OP12-020";
  const foes = ["five:OP12-076", "six:OP11-093", "one:FIX-001"];
  const ready = (t: Table = {}) => set({ lead: SUPER, hand: ["d:ST24-005"], theirs: foes, don: { active: 5 }, ...t });
  it("rests a Character of cost 5 or less at once, and readies a DON!! at the end of the turn", () => {
    const g = ready();
    play(g, "d");
    expect(cardsOffered(g)).toEqual(["five", "one"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "five");
    finishYes(g);
    expect(isTired(g, "five", "p2")).toBe(true);
    expect(active(g, "p1")).toBe(0);
    g.pass();
    finishYes(g);
    expect(g.state.turnPlayerId).toBe("p2");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
  });
  it("readies the DON!! even when nobody is rested", () => {
    const g = ready({ theirs: [] });
    play(g, "d");
    finish(g);
    g.pass();
    finishYes(g);
    expect(active(g, "p1")).toBe(1);
  });
  it("under another Leader does neither", () => {
    const g = ready({ lead: "FIX-LEADER-R" });
    play(g, "d");
    finishYes(g);
    expect(isTired(g, "five", "p2")).toBe(false);
    expect(isTired(g, "one", "p2")).toBe(false);
    g.pass();
    finishYes(g);
    expect(active(g, "p1")).toBe(0);
  });
  it("adds up with another Character that readies a DON!!, and can be refused", () => {
    const g = ready({ mine: ["h:ST24-003"], theirs: [] });
    play(g, "d");
    g.pass();
    finishYes(g);
    expect(active(g, "p1")).toBe(2);
    const h = ready({ theirs: [] });
    play(h, "d");
    h.pass();
    finish(h);
    expect(active(h, "p1")).toBe(0);
  });
  it("looks at the cost of the moment", () => {
    const g = ready({ hand: ["d:ST24-005", "e:OP05-094"], don: { active: 6 } });
    play(g, "e");
    yes(g, "six");
    finish(g);
    play(g, "d");
    expect(cardsOffered(g)).toEqual(["five", "one", "six"]);
  });
  it("readies nothing in a turn in which Smoker forbade it", () => {
    const g = ready({ mine: ["sm:OP10-030"], don: { active: 5, rested: 1 }, theirs: [] });
    activate(g, "sm");
    finishYes(g);
    expect(active(g, "p1")).toBe(6);
    play(g, "d");
    finishYes(g);
    g.pass();
    finishYes(g);
    expect(active(g, "p1")).toBe(1);
  });
  it("does it only in the turn in which it is played", () => {
    const g = ready({ hand: [], mine: ["d:ST24-005"], don: { rested: 5 } });
    g.pass();
    finishYes(g);
    expect(active(g, "p1")).toBe(0);
  });
});

describe("ST38-003 Ms. All Sunday", () => {
  const HAND = ["b5:OP14-095", "b6:ST38-013", "same:OP12-075", "x:FIX-001"];
  const ready = (t: Table = {}) => set({ turn: "p2", mine: ["m:ST38-003"], hand: HAND, foeHand: [KO5], theirs: ["f:P-041", "s:FIX-001"], ...t });
  it("[On Play] makes the opponent trash a card of their choice", () => {
    const g = set({ hand: ["m:ST38-003"], foeHand: ["a:FIX-001", "b:FIX-002"] });
    play(g, "m");
    expect(g.player).toBe("p2");
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    pick(g, "b");
    expect(trash(g, "p2")).toEqual(["b"]);
    expect(hand(g, "p2")).toEqual(["a"]);
  });
  it("K.O.'d by an effect plays a member of cost 5 or less, then takes 2000 power", () => {
    const g = ready();
    hitBy(g, "m");
    expect(g.player).toBe("p1");
    expect(cardsOffered(g)).toEqual(["b5"]);
    pick(g, "b5");
    expect(cardsOffered(g)).toEqual(["f", "s"]);
    pick(g, "f");
    expect(board(g, "p1")).toEqual(["b5"]);
    expect(pw(g, "f", "p2")).toBe(10000);
    untilTurn(g, 13);
    expect(pw(g, "f", "p2")).toBe(12000);
  });
  it("K.O.'d in battle works too, and the power is lowered even if nobody is played", () => {
    const g = ready({ mine: ["m:ST38-003!"] });
    strike(g, "f", "m");
    decline(g);
    pick(g, "f");
    expect(board(g, "p1")).toEqual([]);
    expect(pw(g, "f", "p2")).toBe(10000);
  });
  it("accepts a former member too", () => {
    const g = ready({ hand: ["fo:OP09-055", "b5:OP14-095"] });
    hitBy(g, "m");
    expect(cardsOffered(g)).toEqual(["b5", "fo"]);
  });
});

describe("ST38-012 Mr.4(Babe)", () => {
  const TRASH = ["b1:OP14-095", "b2:ST38-014", "b3:ST38-002", "x:FIX-001"];
  const ready = (list: string[]) => set({ mine: ["m:ST38-012"], trash: list });
  const payTwo = (g: Game, a: string, b: string) => {
    activate(g, "m");
    yes(g, a, b);
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 1, 0);
  };
  it("returns two members to the deck for 2000 until the end of the opposing turn", () => {
    const g = ready(TRASH);
    payTwo(g, "b1", "b2");
    expect(sorted(trash(g, "p1"))).toEqual(["b3", "x"]);
    expect(sorted(bottom(g, 2))).toEqual(["b1", "b2"]);
    expect(pw(g, "m")).toBe(8000);
    expect(canActivate(g, "m")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "m")).toBe(8000);
    untilTurn(g, 13);
    expect(pw(g, "m")).toBe(6000);
  });
  it("either order at the bottom can be had", () => {
    const seen = [["b1", "b2"], ["b2", "b1"]].map(([a, b]) => {
      const g = ready(TRASH);
      activate(g, "m");
      yes(g, a!, b!);
      if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
      return bottom(g, 2).join();
    });
    const other = ready(TRASH);
    payTwo(other, "b1", "b2");
    expect(new Set([...seen, bottom(other, 2).join()]).size).toBe(2);
  });
  it("cannot be paid with a single member", () => {
    const g = ready(["b1:OP14-095", "x:FIX-001"]);
    if (canActivate(g, "m")) activate(g, "m");
    finishYes(g);
    expect(trash(g, "p1")).toHaveLength(2);
    expect(pw(g, "m")).toBe(6000);
  });
  it("accepts a former member too", () => {
    const g = ready(["b1:OP14-095", "fo:OP09-055"]);
    expect(canActivate(g, "m")).toBe(true);
    payTwo(g, "b1", "fo");
    expect(trash(g, "p1")).toEqual([]);
    expect(pw(g, "m")).toBe(8000);
  });
});

describe("EB03-042 Koala", () => {
  const T: Table = {
    turn: "p2",
    mine: ["k:EB03-042!"],
    hand: ["r6:OP05-007", "r7:OP09-104", "same:OP05-006", "n6:OP10-089", "n7:OP13-032", "x:FIX-001"],
    trash: ["t4:OP09-113", "tn:OP05-010", "t8:OP07-118"],
  };
  it("costs 8 under a Revolutionary Leader only", () => {
    expect(cost(set({ lead: REVO, mine: ["k:EB03-042"] }).state, "p1", "k")).toBe(8);
    expect(cost(set({ mine: ["k:EB03-042"] }).state, "p1", "k")).toBe(4);
    const g = set({ lead: REVO, hand: ["k:EB03-042"], don: { active: 4 } });
    expect(canPlay(g, "k")).toBe(true);
  });
  it("K.O.'d in battle in the opposing turn plays one of cost 6 or less from the hand or trash", () => {
    const g = set(T);
    strike(g, FOE, "k");
    expect(cardsOffered(g)).toEqual(["n6", "r6", "t4", "tn"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "t4");
    expect(board(g, "p1")).toEqual(["t4"]);
    expect(cardsOffered(g)).toEqual([]);
  });
  it("K.O.'d by an effect too, under any Leader, a Robin from the hand", () => {
    const g = set({ ...T, foeHand: [KO5] });
    hitBy(g, "k");
    pick(g, "n6");
    expect(board(g, "p1")).toEqual(["n6"]);
  });
  it("plays nobody when K.O.'d in our own turn", () => {
    const g = set({ ...T, turn: "p1", mine: ["k:EB03-042", "h:OP05-087"], theirs: ["b:FIX-001"], don: { on: { h: 1 } } });
    attack(g, "h", FOE);
    yes(g, "k", "b");
    expect(trash(g, "p1")).toContain("k");
    expect(cardsOffered(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["h"]);
  });
});

describe("OP04-083 Sabo", () => {
  const ready = (t: Table = {}) => {
    const g = set({ hand: ["s:OP04-083", "h1:FIX-001", "h2:FIX-002"], mine: ["a:FIX-002!"], foeHand: [KO5, "k2:OP18-115"], ...t });
    play(g, "s");
    return g;
  };
  it("draws two and trashes two", () => {
    const g = ready();
    expect(cardsOffered(g)).toEqual(sorted(["h1", "h2", top(1), top(2)]));
    choose(g, "h1", top(1));
    expect(sorted(hand(g, "p1"))).toEqual(sorted(["h2", top(2)]));
    expect(sorted(trash(g, "p1"))).toEqual(sorted(["h1", top(1)]));
  });
  it("protects the Characters of that moment, itself included, not those played later", () => {
    const g = ready();
    choose(g, top(1), top(2));
    play(g, "h1");
    untilTurn(g, 12);
    hitBy(g, "a");
    if (g.state.players.p2.hand.some((c) => c.instanceId === "k2")) {
      play(g, "k2");
      choose(g, "s");
    }
    expect(sorted(board(g, "p1"))).toEqual(["a", "h1", "s"]);
    const h = ready();
    choose(h, top(1), top(2));
    play(h, "h1");
    untilTurn(h, 12);
    hitBy(h, "h1");
    expect(sorted(board(h, "p1"))).toEqual(["a", "s"]);
  });
  it("does not stop battles nor returns to the hand", () => {
    const g = ready({ foeHand: [BOUNCE6] });
    choose(g, top(1), top(2));
    untilTurn(g, 12);
    hitBy(g, "s");
    expect(hand(g, "p1")).toContain("s");
    g.state.players.p1.board[0]!.rested = true;
    strike(g, FOE, "a");
    expect(board(g, "p1")).toEqual([]);
  });
  it("ends when our next turn starts", () => {
    const g = ready();
    choose(g, top(1), top(2));
    untilTurn(g, 14);
    hitBy(g, "a");
    expect(board(g, "p1")).toEqual(["s"]);
  });
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["s:OP04-083"] }), "s")).toBe(true);
  });
});

describe("OP05-006 Koala", () => {
  const ready = (lead: string) => set({ lead, hand: ["k:OP05-006"], mine: ["own:FIX-001"], theirs: ["a:P-041", "b:FIX-002"] });
  it("under a Revolutionary Leader takes 3000 power for the turn", () => {
    const g = ready(REVO);
    play(g, "k");
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "a");
    expect(pw(g, "a", "p2")).toBe(9000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(12000);
  });
  it("does nothing under another Leader", () => {
    const g = ready("FIX-LEADER-R");
    play(g, "k");
    expect(offers(g)).toEqual([]);
    expect(pw(g, "a", "p2")).toBe(12000);
  });
});

describe("OP05-019 Fire Fist", () => {
  const foes = ["a:FIX-002", "z:OP11-109", "big:P-041"];
  const ready = (n: number) => set({ hand: ["e:OP05-019"], theirs: foes, mine: ["own:OP11-109"], life: n });
  it("takes 4000 power, then K.O.s at 0 power with 2 Life cards", () => {
    const g = ready(2);
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["a", "big", "z"]);
    pick(g, "a");
    expect(cardsOffered(g)).toEqual(["a", "z"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("can weaken one and K.O. another", () => {
    const g = ready(0);
    play(g, "e");
    pick(g, "big");
    yes(g, "z");
    expect(trash(g, "p2")).toEqual(["z"]);
    expect(pw(g, "big", "p2")).toBe(8000);
    untilTurn(g, 12);
    expect(pw(g, "big", "p2")).toBe(12000);
  });
  it("can weaken nobody and still K.O.", () => {
    const g = ready(2);
    play(g, "e");
    decline(g);
    yes(g, "z");
    expect(trash(g, "p2")).toEqual(["z"]);
  });
  it("K.O.s nobody with 3 Life cards", () => {
    const g = ready(3);
    play(g, "e");
    pick(g, "a");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p2")).toEqual([]);
    expect(pw(g, "a", "p2")).toBe(0);
  });
  it("[Trigger] counts the Life cards that are left", () => {
    const g = hit("OP05-019", { theirs: foes });
    trigger(g);
    yes(g, "a", "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    const h = hit("OP05-019", { theirs: foes, life: ["t:OP05-019", "l1:FIX-001", "l2:FIX-001", "l3:FIX-001"] });
    trigger(h);
    pick(h, "a");
    expect(offers(h)).toEqual([]);
    expect(trash(h, "p2")).toEqual([]);
  });
});

describe("OP06-078 GERMA 66", () => {
  const TOP = ["v:OP06-065", "k:OP10-064", "same:OP06-078", "x:FIX-001", "ev:OP06-077", "six:OP06-065"];
  it("takes a GERMA card, not a namesake, out of five", () => {
    const g = set({ hand: ["e:OP06-078"], top: TOP });
    play(g, "e");
    for (const id of ["v", "k", "ev"]) expect(cardsOffered(g)).toContain(id);
    for (const id of ["same", "x", "six"]) expect(cardsOffered(g)).not.toContain(id);
    pick(g, "k");
    order(g, 3, 0, 1, 2);
    expect(hand(g, "p1")).toEqual(["k"]);
    expect(bottom(g, 4)).toEqual(["ev", "v", "same", "x"]);
  });
  it("can take nothing", () => {
    const g = set({ hand: ["e:OP06-078"], top: TOP });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("[Trigger] draws a card", () => {
    const g = hit("OP06-078");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
});

describe("OP08-044 Kingdew", () => {
  const ready = (list: string[]) => set({ mine: ["k:OP08-044"], hand: list });
  it("shows two Whitebeard cards for 2000 during the turn, once", () => {
    const g = ready(["w1:OP09-049", "w2:ST22-004", "x:FIX-001"]);
    activate(g, "k");
    accept(g);
    expect(tails(g)).not.toContain("x");
    yes(g, "w1", "w2");
    expect(pw(g, "k")).toBe(6000);
    expect(hand(g, "p1")).toHaveLength(3);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(4000);
  });
  it("needs two of them", () => {
    const g = ready(["w1:OP09-049", "x:FIX-001"]);
    if (canActivate(g, "k")) activate(g, "k");
    finishYes(g);
    expect(pw(g, "k")).toBe(4000);
  });
  it("accepts a former member", () => {
    const g = ready(["w1:OP09-049", "fo:OP08-055"]);
    expect(canActivate(g, "k")).toBe(true);
    activate(g, "k");
    yes(g, "w1", "fo");
    expect(pw(g, "k")).toBe(6000);
  });
});

describe("OP08-112 S-Snake", () => {
  const foes = ["six:OP11-093", "seven:EB05-026", "lu:ST21-014", "one:FIX-001"];
  it("keeps a Character of cost 6 or less, but no Luffy, from attacking in the next turn only", () => {
    const g = set({ hand: ["s:OP08-112"], theirs: foes });
    play(g, "s");
    expect(cardsOffered(g)).toEqual(["one", "six"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "six");
    untilTurn(g, 12);
    expect(canAttack(g, "six")).toBe(false);
    expect(canAttack(g, "one")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "six")).toBe(true);
  });
  it("looks at the cost of the moment", () => {
    const g = set({ hand: ["s:OP08-112", "e:OP05-094"], theirs: ["seven:EB05-026", "one:FIX-001"] });
    play(g, "e");
    yes(g, "seven");
    finish(g);
    play(g, "s");
    expect(cardsOffered(g)).toEqual(["one", "seven"]);
  });
  it("[Trigger] does it for the turn under way", () => {
    const g = hit("OP08-112", { theirs: foes });
    trigger(g);
    expect(cardsOffered(g)).toEqual(["one", "six"]);
    pick(g, "six");
    expect(cardsOnField(g)).toEqual([]);
    expect(g.state.phase).toBe("main");
    expect(canAttack(g, "six")).toBe(false);
    expect(canAttack(g, "one")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "six")).toBe(true);
  });
});

describe("OP09-084 Catarina Devon", () => {
  const ready = (t: Table = {}) => set({ lead: "OP09-081", mine: ["d:OP09-084"], ...t });
  const gain = (g: Game, word: RegExp) => {
    activate(g, "d");
    accept(g);
    const a = g.legalActions(g.player).filter((x) => x.type === "resolve-effect");
    expect(a).toHaveLength(3);
    g.submit(a.find((x) => word.test(`${JSON.stringify(x)}`))!);
  };
  it("can take [Double Attack], once per turn", () => {
    const g = ready();
    gain(g, /double/i);
    expect(canActivate(g, "d")).toBe(false);
    strike(g, "d", FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
    expect(hand(g, "p2")).toHaveLength(2);
  });
  it("can take [Banish]", () => {
    const g = ready();
    gain(g, /banish/i);
    strike(g, "d", FOE);
    expect(life(g, "p2")).toHaveLength(2);
    expect(hand(g, "p2")).toHaveLength(0);
    expect(trash(g, "p2")).toHaveLength(1);
  });
  it("can take [Blocker] until the end of the next opposing turn", () => {
    const g = ready();
    gain(g, /blocker/i);
    untilTurn(g, 12);
    expect(blocksFor(g, "d")).toBe(true);
    const h = ready();
    gain(h, /blocker/i);
    untilTurn(h, 14);
    expect(blocksFor(h, "d")).toBe(false);
  });
  it("keeps the [Blocker] when its effect is negated", () => {
    const g = ready({ foe: "OP09-081", foeHand: ["n:OP09-098"], theirs: ["b:FIX-001"] });
    gain(g, /blocker/i);
    untilTurn(g, 12);
    play(g, "n");
    yes(g, "d");
    finish(g);
    expect(board(g, "p1")).toEqual(["d"]);
    expect(blocksFor(g, "d")).toBe(true);
  });
  it("gains nothing under another Leader", () => {
    const g = ready({ lead: "FIX-LEADER-R" });
    if (canActivate(g, "d")) activate(g, "d");
    finishYes(g);
    strike(g, "d", FOE);
    expect(life(g, "p2")).toHaveLength(2);
    expect(hand(g, "p2")).toHaveLength(1);
  });
});

describe("OP11-009 Nico Robin", () => {
  const ready = (n: number) => set({ mine: ["r:OP11-009"], theirs: ["a:P-041", "b:FIX-002"], don: { on: { r: n } } });
  it("with two DON!! takes 2000 power until the end of the next opposing turn", () => {
    const g = ready(2);
    attack(g, "r", FOE);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "a");
    settle(g);
    expect(pw(g, "a", "p2")).toBe(10000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(10000);
    untilTurn(g, 13);
    expect(pw(g, "a", "p2")).toBe(12000);
  });
  it("does nothing with one", () => {
    const g = ready(1);
    attack(g, "r", FOE);
    expect(offers(g)).toEqual([]);
    settle(g);
    expect(pw(g, "a", "p2")).toBe(12000);
  });
});

describe("OP11-037 Ancient Weapon Poseidon", () => {
  const TOP = ["n:OP11-026", "f:OP11-032", "ev:OP11-039", "x:FIX-001", "five:OP11-026"];
  it("takes a Neptunian or Fish-Man Island Character out of four", () => {
    const g = set({ hand: ["e:OP11-037"], top: TOP });
    play(g, "e");
    for (const id of ["n", "f"]) expect(cardsOffered(g)).toContain(id);
    for (const id of ["ev", "x", "five"]) expect(cardsOffered(g)).not.toContain(id);
    pick(g, "n");
    order(g, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["n"]);
    expect(bottom(g, 3)).toEqual(["x", "ev", "f"]);
  });
  it("can take nothing", () => {
    const g = set({ hand: ["e:OP11-037"], top: TOP });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("five");
  });
  it("[Trigger] draws a card", () => {
    const g = hit("OP11-037");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
});

describe("OP14-026 Kouzuki Oden", () => {
  it("has 7000 power when rested in the opposing turn", () => {
    expect(pw(set({ turn: "p2", mine: ["o:OP14-026!"] }), "o")).toBe(7000);
  });
  it("has 5000 when active, or in our own turn", () => {
    expect(pw(set({ turn: "p2", mine: ["o:OP14-026"] }), "o")).toBe(5000);
    expect(pw(set({ mine: ["o:OP14-026!"] }), "o")).toBe(5000);
  });
  it("survives an attack of 6000", () => {
    const g = set({ turn: "p2", mine: ["o:OP14-026!"], theirs: ["a:OP07-027"] });
    strike(g, "a", "o");
    expect(board(g, "p1")).toEqual(["o"]);
  });
});

describe("OP15-057 Dressrosa Kingdom", () => {
  const HAND = ["ev:OP05-019", "st:OP05-117", "x:FIX-001"];
  const ready = (t: Table = {}) => set({ turn: "p2", stage: "OP15-057", hand: HAND, mine: ["a:FIX-001!"], ...t });
  it("draws when played under a Dressrosa Leader only", () => {
    const g = set({ lead: "OP15-039", hand: ["s:OP15-057"] });
    play(g, "s");
    expect(hand(g, "p1")).toEqual([top(1)]);
    const h = set({ hand: ["s:OP15-057"] });
    play(h, "s");
    expect(hand(h, "p1")).toEqual([]);
  });
  const use = (g: Game) => {
    if (canActivate(g, "stage")) activate(g, "stage");
    accept(g);
  };
  it("rests and trashes an Event or Stage for 2000 during the battle", () => {
    const g = ready();
    attack(g, FOE, "a");
    use(g);
    expect(cardsOffered(g)).toEqual(["ev", "st"]);
    pick(g, "st");
    expect(cardsOffered(g)).toEqual(sorted(["a", ME]));
    expect(canDecline(g)).toBe(true);
    pick(g, ME);
    expect(trash(g, "p1")).toEqual(["st"]);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(pw(g, ME)).toBe(7000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("saves the attacked Leader, and works once while it is rested", () => {
    const g = ready({ theirs: ["b:FIX-002"] });
    attack(g, FOE, ME);
    use(g);
    pick(g, "ev");
    pick(g, ME);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    attack(g, "b", ME);
    expect(offers(g)).toEqual([]);
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("may be left alone, and needs an Event or Stage in the hand", () => {
    const g = ready();
    attack(g, FOE, ME);
    if (offers(g).length > 0) decline(g);
    settle(g);
    expect(hand(g, "p1")).toHaveLength(4);
    expect(g.state.players.p1.stage!.rested).toBe(false);
    const h = ready({ hand: ["x:FIX-001"] });
    attack(h, FOE, ME);
    use(h);
    finishYes(h);
    expect(pw(h, ME)).toBe(5000);
    expect(h.state.players.p1.stage!.rested).toBe(false);
  });
});

describe("OP16-070 Donquixote Rosinante", () => {
  const ready = (t: Table = {}) => set({ lead: NAVY, hand: ["r:OP16-070"], don: { active: 5 }, ...t });
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["r:OP16-070"] }), "r")).toBe(true);
  });
  it("rests two DON!! to add a rested one", () => {
    const g = ready();
    play(g, "r");
    accept(g);
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 5]);
  });
  it("may be refused", () => {
    const g = ready();
    play(g, "r");
    decline(g);
    finish(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 2]);
  });
  it("cannot be paid with a single active DON!!", () => {
    const g = ready({ don: { active: 3 } });
    play(g, "r");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
  });
  it("adds nothing under another Leader", () => {
    const g = ready({ lead: "FIX-LEADER-R" });
    play(g, "r");
    finishYes(g);
    expect(don(g)).toBe(5);
  });
  it("lets the player add none after paying", () => {
    const g = ready();
    play(g, "r");
    accept(g);
    expect(offers(g).length).toBeGreaterThan(0);
    decline(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
  });
});

describe("OP16-095 Monkey.D.Luffy", () => {
  const ready = () =>
    set({
      hand: ["l:OP16-095"],
      mine: ["w:OP16-086", "green:OP12-023", "black:ST14-005"],
      theirs: ["b:OP05-013", "c:OP05-013"],
    });
  it("makes one black Land of Wano Character impossible to block", () => {
    const g = ready();
    play(g, "l");
    expect(cardsOffered(g)).toEqual(["l", "w"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "w");
    attack(g, "w", FOE);
    expect(canBlock(g, "b")).toBe(false);
    settle(g);
    attack(g, "black", FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("only for that turn", () => {
    const g = ready();
    play(g, "l");
    pick(g, "w");
    untilTurn(g, 13);
    attack(g, "w", FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("can choose nobody", () => {
    const g = ready();
    play(g, "l");
    decline(g);
    attack(g, "w", FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
});

describe("OP05-003 Inazuma", () => {
  const ready = (t: Table = {}) => {
    const g = set({ hand: ["i:OP05-003"], ...t });
    play(g, "i");
    return g;
  };
  it("attacks at once next to a Character of 7000 power", () => {
    expect(canAttack(ready({ mine: ["a:ST22-013"] }), "i", FOE)).toBe(true);
  });
  it("does not with 6000, with an opposing one, nor counting itself", () => {
    expect(canAttack(ready({ mine: ["a:OP07-027"] }), "i")).toBe(false);
    expect(canAttack(ready({ theirs: ["a:ST22-013"] }), "i")).toBe(false);
    const g = ready();
    for (let n = 0; n < 3; n += 1) g.play({ type: "attach-don", targetInstanceId: "i" });
    expect(pw(g, "i")).toBe(7000);
    expect(canAttack(g, "i")).toBe(false);
  });
  it("gains it when another Character reaches 7000 later in the turn", () => {
    const g = ready({ mine: ["a:OP07-027"] });
    g.play({ type: "attach-don", targetInstanceId: "a" });
    expect(canAttack(g, "i")).toBe(true);
  });
  it("loses it when that Character leaves", () => {
    const g = ready({ mine: ["a:ST22-013"], hand: ["i:OP05-003", "e:OP13-059"], theirs: ["b:FIX-001"] });
    play(g, "e");
    yes(g, "a", "b");
    expect(board(g, "p1")).toEqual(["i"]);
    expect(canAttack(g, "i")).toBe(false);
  });
  it("finishes an attack already declared", () => {
    const g = ready({ mine: ["a:ST22-013"], foeHand: ["n:OP09-097"] });
    g.play({ type: "attach-don", targetInstanceId: "i" });
    attack(g, "i", FOE);
    toCounter(g);
    counterEvent(g, "n");
    pick(g, "a");
    expect(pw(g, "a")).toBe(3000);
    settle(g);
    expect(life(g, "p2")).toHaveLength(2);
  });
});

describe("OP05-117 Upper Yard", () => {
  const TOP = ["s:OP05-108", "ev:OP05-114", "x:FIX-001", "same:OP05-117", "y:FIX-002", "six:OP05-108"];
  it("takes a Sky Island card of any kind out of five", () => {
    const g = set({ hand: ["u:OP05-117"], top: TOP });
    play(g, "u");
    for (const id of ["s", "ev", "same"]) expect(cardsOffered(g)).toContain(id);
    for (const id of ["x", "y", "six"]) expect(cardsOffered(g)).not.toContain(id);
    pick(g, "ev");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(bottom(g, 4)).toEqual(["y", "same", "x", "s"]);
    expect(g.state.players.p1.stage!.cardNumber).toBe("OP05-117");
  });
  it("can take nothing", () => {
    const g = set({ hand: ["u:OP05-117"], top: TOP });
    play(g, "u");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
});

describe("OP05-118 Kaido", () => {
  const drawn = (foeLife: number, mine = 3) => {
    const g = set({ hand: ["k:OP05-118"], foeLife, life: mine });
    play(g, "k");
    finishYes(g);
    return hand(g, "p1").length;
  };
  it("draws four against 3 Life cards or less", () => {
    expect(drawn(3)).toBe(4);
    expect(drawn(0, 5)).toBe(4);
  });
  it("draws nothing against 4", () => {
    expect(drawn(4)).toBe(0);
  });
});

describe("OP07-060 Itomimizu", () => {
  const ready = (t: Table = {}) => set({ lead: FOXY, mine: ["i:OP07-060"], don: { active: 3 }, ...t });
  const run = (g: Game) => {
    if (canActivate(g, "i")) activate(g, "i");
    accept(g);
    mostDon(g);
    return [active(g, "p1"), rested(g, "p1")];
  };
  it("adds a rested DON!!, once per turn and without resting", () => {
    const g = ready();
    expect(run(g)).toEqual([3, 1]);
    expect(isTired(g, "i")).toBe(false);
    expect(canActivate(g, "i")).toBe(false);
  });
  it("does nothing under another Leader or next to a namesake", () => {
    expect(run(ready({ lead: "FIX-LEADER-R" }))).toEqual([3, 0]);
    expect(run(ready({ mine: ["i:OP07-060", "j:OP07-060"] }))).toEqual([3, 0]);
  });
  it("ignores an opposing namesake", () => {
    expect(run(ready({ theirs: ["j:OP07-060"] }))).toEqual([3, 1]);
  });
  it("lets the player add none", () => {
    const g = ready();
    activate(g, "i");
    accept(g);
    expect(offers(g).length).toBeGreaterThan(0);
    decline(g);
    expect(don(g)).toBe(3);
  });
});

describe("OP07-071 Foxy", () => {
  const T: Table = { lead: FOXY, mine: ["f:OP07-071", "own:FIX-002"], theirs: ["a:FIX-002", "b:P-041"] };
  it("in the opposing turn takes 1000 power from all opposing Characters", () => {
    const g = set({ ...T, turn: "p2" });
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), pw(g, FOE, "p2")]).toEqual([3000, 11000, 5000]);
    expect(pw(g, "own")).toBe(4000);
  });
  it("not in our turn, nor under another Leader", () => {
    expect(pw(set(T), "a", "p2")).toBe(4000);
    expect(pw(set({ ...T, turn: "p2", lead: "FIX-LEADER-R" }), "a", "p2")).toBe(4000);
  });
  it("adds a rested DON!! once per turn, under any Leader", () => {
    const g = set({ ...T, lead: "FIX-LEADER-R", don: { active: 3 } });
    activate(g, "f");
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
    expect(canActivate(g, "f")).toBe(false);
  });
  it("lets the player add none", () => {
    const g = set({ ...T, don: { active: 3 } });
    activate(g, "f");
    accept(g);
    expect(offers(g).length).toBeGreaterThan(0);
    decline(g);
    expect(don(g)).toBe(3);
  });
});

describe("OP07-117 Egghead", () => {
  const MINE = ["e5:ST29-010!", "e6:ST29-006!", "x:FIX-001!", "e3:ST21-006!"];
  const ready = (t: Table = {}) => set({ stage: "OP07-117", mine: MINE, life: 3, ...t });
  it("at the end of our turn readies an Egghead Character of cost 5 or less", () => {
    const g = ready();
    g.pass();
    accept(g);
    expect(cardsOffered(g)).toEqual(["e3", "e5"]);
    expect(canDecline(g)).toBe(true);
    pick(g, "e5");
    finish(g);
    expect(g.state.turnPlayerId).toBe("p2");
    expect(isTired(g, "e5")).toBe(false);
    expect(isTired(g, "e3")).toBe(true);
  });
  it("does nothing with 4 Life cards", () => {
    const g = ready({ life: 4 });
    g.pass();
    finishYes(g);
    expect(isTired(g, "e5")).toBe(true);
    expect(isTired(g, "e3")).toBe(true);
  });
  it("does nothing at the end of the opposing turn", () => {
    const g = ready({ turn: "p2" });
    g.pass();
    expect(offers(g)).toEqual([]);
  });
  it("[Trigger] plays it", () => {
    const g = hit("OP07-117");
    trigger(g);
    expect(g.state.players.p1.stage!.cardNumber).toBe("OP07-117");
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP08-052 Portgas.D.Ace", () => {
  const ready = (card: string) => {
    const g = set({ hand: ["a:OP08-052"], top: [`c:${card}`] });
    play(g, "a");
    return g;
  };
  const place = (g: Game, where: string) => {
    const all = g.legalActions(g.player).filter((x) => x.type === "resolve-effect");
    g.submit(all.find((x) => x.summary.includes(`at the ${where}`))!);
  };
  it("plays the top card when it is a Whitebeard Character of cost 4 or less", () => {
    const g = ready("OP09-049");
    yes(g, "c");
    expect(sorted(board(g, "p1"))).toEqual(["a", "c"]);
    expect(isTired(g, "c")).toBe(false);
    expect(deck(g, "p1")).toHaveLength(20);
    expect(offers(g)).toEqual([]);
  });
  it("may leave it, and puts it at the top or the bottom", () => {
    const g = ready("OP09-049");
    decline(g);
    place(g, "bottom");
    expect(bottom(g, 1)).toEqual(["c"]);
    const h = ready("OP09-049");
    decline(h);
    place(h, "top");
    expect(deck(h, "p1")[0]).toBe("c");
  });
  it("accepts a former member", () => {
    const g = ready("PRB02-008");
    yes(g, "c");
    expect(board(g, "p1")).toContain("c");
  });
  it("does not play one of cost 5, another crew or an Event", () => {
    for (const card of ["OP13-048", "OP07-027", "ST22-016"]) {
      const g = ready(card);
      expect(cardsOffered(g)).not.toContain("c");
      if (canDecline(g)) decline(g);
      place(g, "bottom");
      expect(board(g, "p1")).toEqual(["a"]);
      expect(bottom(g, 1)).toEqual(["c"]);
    }
  });
});
