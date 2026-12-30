// Referee tests, group G05: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
  play,
  rested,
  strike,
  targets,
  toCounter,
  trash,
  trigger,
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

describe("OP17-103 Charlotte Katakuri", () => {
  const N = "OP17-103";
  const L = "OP11-062";
  it("adds the top card of the deck on top of the Life cards and takes 3000 from a Character for the turn", () => {
    const g = set({ lead: L, hand: [`k:${N}`], theirs: ["x:FIX-002", "y:FIX-001"] });
    play(g, "k");
    if (!targets(g).includes("x")) take(g, targets(g)[0]!);
    expect(life(g, "p1")).toEqual(["p1-deck-1", "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect(faceUp(g)).toEqual([]);
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(true);
    const before = pw(g, "x", "p2");
    take(g, "x");
    expect(pw(g, "x", "p2")).toBe(before - 3000);
    expect(pw(g, "y", "p2")).toBe(2000);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(before);
  });
  it("adds the Life card with no opposing Character in play", () => {
    const g = set({ lead: L, hand: [`k:${N}`] });
    play(g, "k");
    choose(g, targets(g)[0]!);
    expect(life(g, "p1")).toHaveLength(4);
  });
  it("may add no Life card and still take the power", () => {
    const g = set({ lead: L, hand: [`k:${N}`], theirs: ["x:FIX-002", "y:FIX-001"] });
    play(g, "k");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(targets(g)).toEqual(["x", "y"]);
  });
  it("does neither with another Leader", () => {
    const g = set({ hand: [`k:${N}`], theirs: ["x:FIX-002"] });
    play(g, "k");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("is played by its [Trigger], without its effect in the opponent's turn", () => {
    const g = hit(N, { lead: L, theirs: ["x:FIX-002"] });
    if (offers(g).length) finish(g);
    noDefense(g);
    expect(canTrigger(g)).toBe(true);
    trigger(g);
    expect(offers(g)).toEqual([]);
    expect(cardsOnField(g)).toEqual([N]);
    expect(life(g, "p1")).toHaveLength(2);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
});

describe("OP16-048 Buggy", () => {
  const N = "OP16-048";
  const L = "EB01-021";
  const PR = "OP16-042";
  it("draws one and plays a Prisoner from the hand", () => {
    const g = set({ lead: L, hand: [`b:${N}`, `p:${PR}`, "h:OP16-023"] });
    play(g, "b");
    expect(hand(g, "p1")).toContain("p1-deck-1");
    expect(targets(g)).toEqual(["p"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p");
    expect(cardsOnField(g)).toEqual([N, PR]);
    expect(active(g, "p1")).toBe(5);
  });
  it("can play the Prisoner it has just drawn", () => {
    const g = set({ lead: L, hand: [`b:${N}`], top: [`p:${PR}`] });
    play(g, "b");
    choose(g, "p");
    expect(cardsOnField(g)).toEqual([N, PR]);
  });
  it("neither draws nor plays under a Leader of another type", () => {
    const g = set({ hand: [`b:${N}`, `p:${PR}`] });
    play(g, "b");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["p"]);
  });
  it("under attack makes a Prisoner able to block for the whole turn, once per turn", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`, `p:${PR}`, "z:FIX-001"], theirs: ["x:FIX-002"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "p")).toBe(false);
    accept(g);
    expect(targets(g)).toEqual(["p"]);
    take(g, "p");
    expect(canBlock(g, "p")).toBe(true);
    expect(canBlock(g, "z")).toBe(false);
    settle(g);
    attack(g, "x", ME);
    expect(offers(g)).toEqual([]);
    expect(canBlock(g, "p")).toBe(true);
    block(g, "p");
    settle(g);
    untilTurn(g, 14);
    attack(g, "x", ME);
    expect(canBlock(g, "p")).toBe(false);
    expect(offers(g).length).toBeGreaterThan(0);
  });
  it("lets the attacked Prisoner itself block", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`, `p:${PR}`], theirs: ["x:OP06-110"], foeDon: { on: { x: 2 } } });
    attack(g, "x", "p");
    accept(g);
    choose(g, "p");
    expect(canBlock(g, "p")).toBe(true);
  });
  it("may be refused, and does not serve in the own turn", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`, `p:${PR}`] });
    attack(g, FOE, ME);
    decline(g);
    expect(canBlock(g, "p")).toBe(false);
    const own = set({ mine: [`b:${N}`, `p:${PR}`] });
    attack(own, ME, FOE);
    expect(offers(own)).toEqual([]);
  });
});

describe("OP17-086 Nami", () => {
  const N = "OP17-086";
  it("trashes an Elbaph card to draw two", () => {
    const g = set({ hand: [`n:${N}`, "e:OP17-088", "f:P-110", "h:FIX-001"] });
    play(g, "n");
    accept(g);
    expect(targets(g)).toEqual(["e", "f"]);
    take(g, "e");
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(hand(g, "p1").sort()).toEqual(["f", "h", "p1-deck-1", "p1-deck-2"]);
  });
  it("may be refused", () => {
    const g = set({ hand: [`n:${N}`, "e:OP17-088", "f:P-110"] });
    play(g, "n");
    decline(g);
    expect(hand(g, "p1")).toEqual(["e", "f"]);
  });
  it("does nothing without an Elbaph card in hand", () => {
    const g = set({ lead: "OP17-079", hand: [`n:${N}`, "h:FIX-001"] });
    play(g, "n");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
});

describe("OP18-004 Karoo", () => {
  const N = "OP18-004";
  const with_ = (n: number, extra: Table = {}) =>
    set({ mine: [`k:${N}*`], don: { active: 5, on: { k: n } }, ...extra });
  it("can attack at once only with 5000 power", () => {
    expect(canAttack(with_(0), "k")).toBe(false);
    expect(canAttack(with_(1), "k")).toBe(true);
    const g = with_(0);
    g.play({ type: "attach-don", targetInstanceId: "k" });
    expect(canAttack(g, "k")).toBe(true);
  });
  it.each([[1, false], [2, true]])("with %i DON!! banishes: %s", (n, banish) => {
    const g = with_(n, { foeLife: ["t:OP16-108"], foe: "FIX-LEADER-B" });
    g.state.players.p2.leaderPowerModifiers = [];
    attack(g, "k", FOE);
    noDefense(g);
    expect(canTrigger(g)).toBe(!banish);
    expect(trash(g, "p2")).toEqual(banish ? ["t"] : []);
  });
  it.each([[2, true], [3, false]])("with %i DON!! can be blocked: %s", (n, blocked) => {
    const g = with_(n, { theirs: ["w:ST22-009"] });
    attack(g, "k", FOE);
    expect(g.state.phase === "block" && canBlock(g, "w")).toBe(blocked);
  });
  it("with 3 DON!! has all three", () => {
    const g = with_(3, { foeLife: ["t:OP16-108"], theirs: ["w:ST22-009"] });
    expect(canAttack(g, "k")).toBe(true);
    attack(g, "k", FOE);
    settle(g);
    expect(trash(g, "p2")).toEqual(["t"]);
  });
});

describe("OP13-043 Otama", () => {
  const N = "OP13-043";
  it.each([0, 3])("with %i Life cards draws two and must trash one", (n) => {
    const g = set({ hand: [`o:${N}`, "h:FIX-001"], life: n });
    play(g, "o");
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2"]);
    expect(canDecline(g)).toBe(false);
    take(g, "p1-deck-1");
    expect(hand(g, "p1").sort()).toEqual(["h", "p1-deck-2"]);
    expect(trash(g, "p1")).toEqual(["p1-deck-1"]);
  });
  it("does nothing with four Life cards", () => {
    const g = set({ hand: [`o:${N}`, "h:FIX-001"], life: 4, foeLife: 1 });
    play(g, "o");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
});

describe("OP16-108 Shiryu", () => {
  const N = "OP16-108";
  const TR = ["a:OP10-084", "b:OP09-093", "c:OP09-094", "d:FIX-001", "e:OP09-096", `f:${N}`];
  it("trashes a card to put a Blackbeard Pirates card of cost 6 or less face-up on the Life cards", () => {
    const g = set({ hand: [`s:${N}`, "h:FIX-001"], trash: TR });
    play(g, "s");
    accept(g);
    choose(g, "h");
    expect(trash(g, "p1")).toContain("h");
    expect(targets(g)).toEqual(["a", "e", "f"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(life(g, "p1")).toEqual(["a", "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect(faceUp(g)).toEqual(["a"]);
  });
  it("can take the very card trashed to pay", () => {
    const g = set({ hand: [`s:${N}`, "h:OP10-084", "i:FIX-001"] });
    play(g, "s");
    accept(g);
    take(g, "h");
    choose(g, "h");
    expect(life(g, "p1")[0]).toBe("h");
  });
  it("may be refused, and needs a card in hand", () => {
    const g = set({ hand: [`s:${N}`, "h:FIX-001"], trash: TR });
    play(g, "s");
    decline(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(life(g, "p1")).toHaveLength(3);
    const none = set({ hand: [`s:${N}`], trash: TR });
    play(none, "s");
    expect(targets(none)).toEqual([]);
    finish(none);
    expect(life(none, "p1")).toHaveLength(3);
  });
  it("draws two with its [Trigger]", () => {
    const g = hit(N);
    trigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP09-004 Shanks", () => {
  const N = "OP09-004";
  it("takes 1000 from every opposing Character, not from the Leader nor from the own ones", () => {
    const g = set({ mine: [`s:${N}`, "m:FIX-001"], theirs: ["x:FIX-001", "y:FIX-002", "z:ST22-009"] });
    expect(["x", "y", "z"].map((id) => pw(g, id, "p2"))).toEqual([1000, 3000, 0]);
    expect(board(g, "p2")).toContain("z");
    expect(pw(g, FOE, "p2")).toBe(5000);
    expect(pw(g, "m")).toBe(2000);
  });
  it("does it in the opponent's turn too, and on both sides with two of them", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`, `s2:${N}`], theirs: ["x:FIX-002", `r:${N}`] });
    expect(pw(g, "x", "p2")).toBe(2000);
    expect(pw(g, "r", "p2")).toBe(10000);
    expect(pw(g, "s")).toBe(11000);
  });
  it("stops when it leaves the field", () => {
    const g = set({ turn: "p2", mine: [`s:${N}!`], theirs: ["x:FIX-002"], foeDon: { leader: 10 } });
    expect(pw(g, "x", "p2")).toBe(3000);
    strike(g, FOE, "s");
    expect(board(g, "p1")).toEqual([]);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("attacks the turn it is played, and lowers at once", () => {
    const g = set({ hand: [`s:${N}`], theirs: ["x:FIX-002!"] });
    play(g, "s");
    expect(canAttack(g, "s", FOE)).toBe(true);
    expect(canAttack(g, "s", "x")).toBe(true);
    expect(pw(g, "x", "p2")).toBe(3000);
  });
});

describe("OP12-034 Perona", () => {
  const N = "OP12-034";
  const TOP = ["a:EB01-005", "b:OP13-040", "c:FIX-001", "d:OP09-096", "e:OP08-027", "f:EB01-005"];
  it("finds a <Slash> card of any colour or a green Event among five", () => {
    const g = set({ lead: "EB01-021", hand: [`p:${N}`], top: TOP });
    play(g, "p");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    finish(g);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-4).sort()).toEqual(["a", "c", "d", "e"]);
  });
  it("lets the player order the rest, and take nothing", () => {
    const g = set({ lead: "EB01-021", hand: [`p:${N}`], top: TOP });
    play(g, "p");
    decline(g);
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(26);
  });
  it("accepts a Leader with two attributes, one of them <Slash>", () => {
    const g = set({ lead: "ST12-001", hand: [`p:${N}`], top: TOP });
    play(g, "p");
    expect(targets(g)).toEqual(["a", "b"]);
  });
  it("does nothing under a Leader without <Slash>", () => {
    const g = set({ hand: [`p:${N}`], top: TOP });
    play(g, "p");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("a");
  });
});

describe("OP11-067 Charlotte Katakuri", () => {
  const N = "OP11-067";
  const M = [`k:${N}!`, "a:EB05-054!", "b:OP11-078!", "c:OP08-062!"];
  it("at the end of the own turn stands two Big Mom Pirates of cost 3 or more and adds a rested DON!!", () => {
    const g = set({ mine: M, don: { active: 5 } });
    g.pass();
    expect(targets(g)).toEqual(["a", "b", "k"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    choose(g, "k");
    mostDon(g);
    finish(g);
    expect(["a", "b", "c", "k"].map((id) => isRested(g, "p1", id))).toEqual([false, true, true, false]);
    expect(rested(g, "p1")).toBe(1);
    expect(active(g, "p1")).toBe(5);
  });
  it("does not stand another type, and can stand nobody", () => {
    const g = set({ mine: [`k:${N}!`, "z:OP12-076!"], don: { active: 5 } });
    g.pass();
    expect(targets(g)).toEqual(["k"]);
    decline(g);
    mostDon(g);
    finish(g);
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(don(g)).toBe(6);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`, "a:EB05-054!"], don: { active: 5 } });
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(don(g)).toBe(7);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP13-040 I Know You're Strong", () => {
  const N = "OP13-040";
  const T = ["a:FIX-001!", "b:OP10-050!", "c:P-061!", "d:FIX-002", "e:ST21-008!"];
  it("keeps two rested Characters of cost 7 or less rested through one Refresh Phase", () => {
    const g = set({ hand: [`e1:${N}`], theirs: T });
    play(g, "e1");
    accept(g);
    expect(active(g, "p1")).toBe(7);
    expect(targets(g)).toEqual(["a", "b", "e"]);
    take(g, "a");
    take(g, "b");
    finish(g);
    untilTurn(g, 12);
    expect(["a", "b", "c", "e"].map((id) => isRested(g, "p2", id))).toEqual([true, true, false, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("can choose one or none", () => {
    const g = set({ hand: [`e1:${N}`], theirs: T });
    play(g, "e1");
    accept(g);
    take(g, "a");
    decline(g);
    untilTurn(g, 12);
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
  });
  it("does nothing when the 2 DON!! are refused or missing", () => {
    const g = set({ hand: [`e1:${N}`], theirs: T });
    play(g, "e1");
    decline(g);
    expect(active(g, "p1")).toBe(9);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "a")).toBe(false);
    const poor = set({ hand: [`e1:${N}`], theirs: T, don: { active: 2 } });
    if (canPlay(poor, "e1")) {
      play(poor, "e1");
      expect(targets(poor)).toEqual([]);
    }
  });
  it("as a counter gives the Leader 3000 for the battle", () => {
    const g = set({ turn: "p2", hand: [`e1:${N}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e1");
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(8000);
    expect(active(g, "p1")).toBe(9);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP06-104 Kikunojo", () => {
  const N = "OP06-104";
  it.each([[3, 4], [4, 3], [0, 4]])("K.O.'d in battle with %i opposing Life cards, ends with %i Life cards", (foeLife, after) => {
    const g = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["x:P-061"], foeLife });
    strike(g, "x", "k");
    if (offers(g).length) take(g, targets(g)[0] ?? "apply");
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(life(g, "p1")).toHaveLength(after);
    if (after === 4) expect(life(g, "p1")[0]).toBe("p1-deck-1");
  });
  it("does it K.O.'d by an effect too", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], foeHand: ["e:ST38-017"] });
    play(g, "e");
    choose(g, "k");
    if (g.player === "p1") finishYes(g);
    expect(life(g, "p1")).toHaveLength(4);
  });
  it("lets the player add nothing", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["x:P-061"] });
    strike(g, "x", "k");
    expect(g.player).toBe("p1");
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it.each([[3, true], [4, false]])("[Trigger] with %i opposing Life cards plays it: %s", (foeLife, played) => {
    const g = hit(N, { foeLife });
    if (canTrigger(g)) trigger(g);
    expect(cardsOnField(g)).toEqual(played ? [N] : []);
  });
});

describe("OP15-119 Monkey.D.Luffy", () => {
  const N = "OP15-119";
  it.each([[5, false], [6, true]])("with %i DON!! on the field can attack at once: %s", (active, rush) => {
    expect(canAttack(set({ mine: [`l:${N}*`], don: { active } }), "l")).toBe(rush);
  });
  it("counts rested and given DON!! too, not the opponent's", () => {
    const g = set({ mine: [`l:${N}*`], don: { active: 1, rested: 3, leader: 1, on: { l: 1 } } });
    expect(canAttack(g, "l")).toBe(true);
    expect(canAttack(set({ mine: [`l:${N}*`], don: { active: 2, rested: 3 } }), "l")).toBe(false);
  });
  /** p1 attacks, p2 blocks with a Vista and counters with Events. */
  const reveal = (g: Game) => {
    for (let i = 0; i < 4 && g.player === "p1" && offers(g).length > 0; i += 1)
      take(g, targets(g)[0] ?? "apply");
  };
  it("gains 1000 per cost of the top Life card for a [Blocker] and again for a counter Event, for the turn", () => {
    const g = set({ mine: [`l:${N}`], theirs: ["w:ST22-009"], foeHand: ["e:OP13-040"], life: ["t:OP10-050"] });
    attack(g, ME, FOE);
    block(g, "w");
    expect(offers(g).length).toBeGreaterThan(0);
    expect(canDecline(g)).toBe(true);
    reveal(g);
    expect(pw(g, "l")).toBe(14000);
    toCounter(g);
    counterEvent(g, "e");
    reveal(g);
    expect(pw(g, "l")).toBe(21000);
    expect(life(g, "p1")[0]).toBe("t");
    expect(faceUp(g)).toEqual([]);
    settle(g);
    expect(pw(g, "l")).toBe(21000);
    untilTurn(g, 12);
    expect(pw(g, "l", "p1")).toBe(7000);
  });
  it("works in the opponent's turn for a [Main] Event, with a face-up Life card, and may be refused", () => {
    const g = set({ turn: "p2", mine: [`l:${N}`], foeHand: ["e:OP09-096", "f:OP09-096"], life: ["t:FIX-002^"] });
    play(g, "e");
    for (let i = 0; i < 4 && g.player === "p2" && offers(g).length > 0; i += 1) finish(g);
    if (g.player === "p1") reveal(g);
    finish(g);
    expect(pw(g, "l")).toBe(9000);
    expect(faceUp(g)).toEqual(["t"]);
    play(g, "f");
    finish(g);
    expect(pw(g, "l")).toBe(9000);
  });
  it("does nothing with no Life card", () => {
    const g = set({ turn: "p2", mine: [`l:${N}`], foeHand: ["e:OP09-096"], life: 0 });
    play(g, "e");
    finish(g);
    expect(pw(g, "l")).toBe(7000);
  });
  it("does not answer the [Trigger] of an Event, nor the own Events", () => {
    const g = set({ mine: [`l:${N}`], foeLife: ["t:OP09-096"], hand: ["e:OP09-096"], life: ["u:FIX-002"] });
    play(g, "e");
    finish(g);
    expect(pw(g, "l")).toBe(7000);
    strike(g, ME, FOE);
    trigger(g);
    while (g.player === "p2" && offers(g).length > 0) finish(g);
    expect(offers(g)).toEqual([]);
    expect(pw(g, "l")).toBe(7000);
  });
});

describe("OP15-119 Monkey.D.Luffy and Events used by effects", () => {
  const until = (g: Game) => {
    for (let i = 0; i < 12 && offers(g).length > 0 && g.player === "p2"; i += 1) finishYes(g);
  };
  const T: Table = { turn: "p2", mine: ["l:OP15-119"], life: ["t:FIX-002"], theirs: [] };
  it("answers an Event activated from the hand by an effect", () => {
    const g = set({ ...T, foe: "OP13-004", foeHand: ["s:OP15-046", "e:OP06-057"] });
    play(g, "s");
    until(g);
    if (g.player === "p1") finishYes(g);
    until(g);
    expect(trash(g, "p2")).toEqual(["e"]);
    expect(pw(g, "l")).toBe(9000);
  });
  it("does not answer a [Main] effect used from the trash", () => {
    const g = set({ ...T, foe: "OP12-041", foeHand: ["s:EB03-031"], foeTrash: ["e:OP12-078"], don: { active: 10 } });
    play(g, "s");
    until(g);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p2")).toHaveLength(1);
    expect(pw(g, "l")).toBe(4000);
  });
});

describe("OP12-119 Bartholomew Kuma", () => {
  const N = "OP12-119";
  it("trashes a card to add a Life card and cost 2 more until the opponent's next turn ends", () => {
    const g = set({ hand: [`k:${N}`, "h:FIX-001"] });
    play(g, "k");
    accept(g);
    choose(g, "h");
    if (offers(g).length) take(g, targets(g)[0] ?? "apply");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(life(g, "p1")).toHaveLength(4);
    expect(life(g, "p1")[0]).toBe("p1-deck-1");
    expect(cost(g.state, "p1", "k")).toBe(8);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "k")).toBe(8);
    untilTurn(g, 13);
    expect(cost(g.state, "p1", "k")).toBe(6);
  });
  it("lets the player add no Life card when played or when K.O.'d", () => {
    const g = set({ hand: [`k:${N}`, "h:FIX-001"] });
    play(g, "k");
    accept(g);
    take(g, "h");
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(cost(g.state, "p1", "k")).toBe(8);
    const o = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["x:P-061"] });
    strike(o, "x", "k");
    expect(o.player).toBe("p1");
    decline(o);
  });
  it("may be refused, and needs a card in hand", () => {
    for (const extra of [["h:FIX-001"], []]) {
      const g = set({ hand: [`k:${N}`, ...extra] });
      play(g, "k");
      expect(extra.length === 0 ? targets(g) : []).toEqual([]);
      finish(g);
      expect(life(g, "p1")).toHaveLength(3);
      expect(cost(g.state, "p1", "k")).toBe(6);
      expect(hand(g, "p1")).toHaveLength(extra.length);
    }
  });
  it("adds a Life card when K.O.'d in the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["x:P-061"] });
    strike(g, "x", "k");
    if (offers(g).length) take(g, targets(g)[0] ?? "apply");
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(life(g, "p1")).toHaveLength(4);
  });
  it("adds none when K.O.'d in the own turn", () => {
    const g = set({ mine: [`k:${N}`], foeHand: ["e:OP10-040"] });
    attack(g, "k", FOE);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, "k");
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("P-088 Trafalgar Law", () => {
  const N = "P-088";
  it.each([[3, 3, true], [4, 3, false], [1, 5, true], [1, 6, false]])(
    "hit with %i Life cards against %i, its [Trigger] plays it: %s",
    (own, foeLife, played) => {
      const g = set({ turn: "p2", lead: "OP10-099", life: [`t:${N}`, ...["a", "b", "c"].slice(0, own - 1).map((x) => `${x}:FIX-001`)], foeLife });
      g.state.players.p1.life.length = own;
      strike(g, FOE, ME);
      if (canTrigger(g)) trigger(g);
      expect(cardsOnField(g)).toEqual(played ? [N] : []);
    },
  );
  it("is not played under another Leader", () => {
    const g = hit(N, { foeLife: 1 });
    if (canTrigger(g)) trigger(g);
    expect(cardsOnField(g)).toEqual([]);
  });
});

describe("OP17-062 Kaido", () => {
  const N = "OP17-062";
  it("answers a returned DON!! with one new active DON!! and one stood up, once per turn", () => {
    const g = set({ mine: [`k:${N}`], hand: ["e:OP05-077", "f:OP05-077"] });
    play(g, "e");
    pay(g, 1);
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
    play(g, "f");
    pay(g, 1);
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([6, 3]);
  });
  it("answers two DON!! returned together only once", () => {
    const g = set({ mine: [`k:${N}`], hand: ["e:OP09-077"] });
    play(g, "e");
    pay(g, 2, "rested");
    finishYes(g);
    expect(don(g)).toBe(9);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 0]);
  });
  it("stands up a DON!! after two active ones were returned", () => {
    const g = set({ mine: [`k:${N}`], hand: ["e:OP09-077"] });
    play(g, "e");
    pay(g, 2, "active");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([8, 1]);
  });
  it("does nothing in the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], hand: ["e:OP07-075"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    pay(g, 1);
    finishYes(g);
    expect(don(g)).toBe(9);
    expect(rested(g, "p1")).toBe(1);
  });
  it("does nothing when the opponent returns a DON!!", () => {
    const g = set({ mine: [`k:${N}`], theirs: ["m:OP05-075"], foeHand: ["z:OP05-075"], don: { active: 5, rested: 2 } });
    attack(g, ME, FOE);
    expect(g.player).toBe("p2");
    pay(g, 1);
    finish(g);
    expect(don(g, "p2")).toBe(9);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 2]);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
});

describe("OP09-096 My Era...Begins!!", () => {
  const N = "OP09-096";
  const TOP = ["a:OP10-084", `b:${N}`, "c:OP09-094", "d:OP09-095"];
  it("takes one Blackbeard Pirates card but not itself among three, and trashes the rest", () => {
    const g = set({ hand: [`e:${N}`], top: TOP });
    play(g, "e");
    expect(targets(g)).toEqual(["a"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1").sort()).toEqual(["b", "c", "e"]);
    expect(deck(g, "p1")[0]).toBe("d");
  });
  it("trashes all three when nothing is taken", () => {
    const g = set({ hand: [`e:${N}`], top: TOP });
    play(g, "e");
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(4);
  });
  it("does the same as a [Trigger]", () => {
    const g = hit(N, { top: TOP });
    trigger(g);
    choose(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1").sort()).toEqual(["b", "c", "t"]);
  });
});

describe("EB05-047 Ripley", () => {
  const N = "EB05-047";
  const TR = ["a:FIX-001", "b:FIX-002", "c:EB02-029", "d:OP09-096", "e:OP17-081"];
  it("costs 4 to play and 16 on the field, in both turns", () => {
    const g = set({ hand: [`r:${N}`] });
    play(g, "r");
    expect(active(g, "p1")).toBe(6);
    finish(g);
    expect(cost(g.state, "p1", "r")).toBe(16);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "r")).toBe(16);
  });
  it("trashes a card to play a Character of cost 2 or less from the trash", () => {
    const g = set({ hand: [`r:${N}`, "h:FIX-001"], trash: TR });
    play(g, "r");
    accept(g);
    choose(g, "h");
    expect(targets(g)).toEqual(["a", "b", "e", "h"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect(board(g, "p1")).toHaveLength(2);
    expect(cardsOnField(g)).toEqual([N, "FIX-002"]);
    expect(active(g, "p1")).toBe(6);
  });
  it("may be refused, and needs a card in hand", () => {
    const g = set({ hand: [`r:${N}`, "h:FIX-001"], trash: TR });
    play(g, "r");
    decline(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(cardsOnField(g)).toEqual([N]);
    const none = set({ hand: [`r:${N}`], trash: TR });
    play(none, "r");
    expect(targets(none)).toEqual([]);
  });
});

describe.each([
  ["OP09-095 Laffitte", ["a:OP10-084", "b:OP09-094", "c:FIX-001", "d:OP09-096", "e:FIX-002", "f:OP10-084"], ["a", "d"]],
  ["OP10-065 Sugar", ["a:OP10-068", "b:OP10-084", "c:FIX-001", "d:OP12-076", "e:OP10-018", "f:OP10-068"], ["a", "d", "e"]],
])("%s", (title, top, found) => {
  const N = title.slice(0, 8);
  it("rests a DON!! and itself to find a card of its type among five", () => {
    const g = set({ mine: [`l:${N}*`], top, don: { active: 1 } });
    activate(g, "l");
    accept(g);
    expect(isRested(g, "p1", "l")).toBe(true);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 1]);
    expect(targets(g)).toEqual(found);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1").slice(-4).sort()).toEqual(["b", "c", "d", "e"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("cannot be used rested, or without an active DON!!", () => {
    expect(canActivate(set({ mine: [`l:${N}!`], top }), "l")).toBe(false);
    expect(canActivate(set({ mine: [`l:${N}`], top, don: { rested: 3 } }), "l")).toBe(false);
  });
  it("puts all five at the bottom when nothing is taken", () => {
    const g = set({ mine: [`l:${N}`], top });
    activate(g, "l");
    accept(g);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(deck(g, "p1")).toHaveLength(26);
  });
});

describe("ST34-003 Charlotte Brulee", () => {
  const N = "ST34-003";
  const TOP = ["a:OP11-068", "b:OP11-105", `c:${N}`, "d:OP11-068"];
  const look = () => {
    const g = set({ hand: [`b0:${N}`], top: TOP });
    play(g, "b0");
    return g;
  };
  it("finds a Big Mom Pirates card among three, a former member not included", () => {
    const g = look();
    expect(tails(g)).toEqual(["a", "c", "skip"]);
    pick(g, "c");
    if (offers(g).length) finish(g);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(deck(g, "p1").slice(-2).sort()).toEqual(["a", "b"]);
  });
  it("lets the player order the cards that go to the bottom", () => {
    const g = look();
    pick(g, "c");
    expect(offers(g).length).toBeGreaterThan(0);
  });
  it("may take nothing", () => {
    const g = look();
    pick(g, "skip");
    if (offers(g).length) finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(deck(g, "p1")).toHaveLength(24);
  });
});

describe("EB03-055 Nico Robin", () => {
  const N = "EB03-055";
  const L = "OP05-060";
  it("trashes the top Life card to add up to two", () => {
    const g = set({ lead: L, hand: [`r:${N}`] });
    play(g, "r");
    expect(canDecline(g)).toBe(true);
    accept(g);
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["p1-life-1"]);
    expect(life(g, "p1").slice(0, 2).sort()).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(life(g, "p1").slice(2)).toEqual(["p1-life-2", "p1-life-3"]);
  });
  it("lets the player add only one", () => {
    const g = set({ lead: L, hand: [`r:${N}`] });
    play(g, "r");
    accept(g);
    expect(offers(g).length).toBeGreaterThan(1);
    take(g, offers(g).find((o) => /1$/.test(o)) ?? offers(g)[0]!);
    if (offers(g).length) decline(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("may be refused", () => {
    const g = set({ lead: L, hand: [`r:${N}`] });
    play(g, "r");
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("cannot be paid with no Life card", () => {
    const none = set({ lead: L, hand: [`r:${N}`], life: 0 });
    play(none, "r");
    finishYes(none);
    expect(life(none, "p1")).toEqual([]);
  });
  it("adds none under a Leader of another type", () => {
    const g = set({ hand: [`r:${N}`] });
    play(g, "r");
    finishYes(g);
    expect(life(g, "p1").length).toBeLessThanOrEqual(3);
    expect(deck(g, "p1")).toHaveLength(20);
  });
  const ko = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`r:${N}!`], theirs: ["x:P-061"], ...t });
    strike(g, "x", "r");
    return g;
  };
  it("K.O.'d in the opponent's turn may deal 1 damage, whose [Trigger] can be used", () => {
    const g = ko({ foeLife: ["t:OP16-108"] });
    expect(g.player).toBe("p1");
    expect(canDecline(g)).toBe(true);
    take(g, targets(g)[0] ?? "apply");
    expect(life(g, "p2")).toHaveLength(2);
    expect(g.player).toBe("p2");
    expect(canTrigger(g)).toBe(true);
    trigger(g);
    expect(hand(g, "p2")).toHaveLength(2);
  });
  it("deals none when refused", () => {
    const g = ko();
    decline(g);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("wins against no Life card", () => {
    const g = ko({ foeLife: 0 });
    take(g, targets(g)[0] ?? "apply");
    expect(g.state.phase).toBe("finished");
    expect(g.state.winner).toBe("p1");
  });
  it("deals none when K.O.'d in the own turn", () => {
    const g = set({ mine: [`r:${N}`], foeHand: ["e:OP10-040"] });
    attack(g, "r", FOE);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, "r");
    expect(trash(g, "p1")).toEqual(["r"]);
    expect(offers(g)).toEqual([]);
    expect(life(g, "p2")).toHaveLength(3);
  });
});

describe("OP09-086 Jesus Burgess", () => {
  const N = "OP09-086";
  const L = "OP16-080";
  const pile = (n: number) => Array.from({ length: n }, (_, i) => `q${i}:FIX-001`);
  it.each([[0, 5000], [3, 5000], [4, 6000], [7, 6000], [8, 7000], [13, 8000]])("with %i cards in the trash has %i power", (n, p) => {
    expect(pw(set({ lead: L, mine: [`b:${N}`], trash: pile(n) }), "b")).toBe(p);
    expect(pw(set({ lead: L, turn: "p2", mine: [`b:${N}`], trash: pile(n) }), "b")).toBe(p);
  });
  it("gains none under another Leader, nor from the opponent's trash", () => {
    expect(pw(set({ mine: [`b:${N}`], trash: pile(8) }), "b")).toBe(5000);
    expect(pw(set({ lead: L, mine: [`b:${N}`], foeTrash: pile(8) }), "b")).toBe(5000);
  });
  it("counts at once a card trashed as a counter", () => {
    const g = set({ lead: L, turn: "p2", mine: [`b:${N}!`], trash: pile(7), hand: ["h:FIX-001"] });
    attack(g, FOE, "b"); toCounter(g);
    expect(defense(g)).toBe(6000);
    g.play({ type: "counter", cardInstanceId: "h" });
    expect(defense(g)).toBe(8000);
  });
  it("is not K.O.'d by an opposing effect, whatever the Leader, but by a battle", () => {
    const g = set({ turn: "p2", mine: [`b:${N}!`], foeHand: ["e:ST38-017"], theirs: ["x:P-061"] });
    play(g, "e");
    finishYes(g);
    expect(board(g, "p1")).toEqual(["b"]);
    strike(g, "x", "b");
    expect(trash(g, "p1")).toEqual(["b"]);
  });
  it("can be returned to the hand", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`], foeHand: ["e:OP09-058"] });
    play(g, "e");
    choose(g, "b");
    expect(board(g, "p1")).toEqual([]);
    expect(g.state.players.p1.hand).toHaveLength(1);
  });
});

describe("OP15-114 Wyper", () => {
  const N = "OP15-114";
  const L = "OP05-098";
  const T = ["a:FIX-001", "b:EB01-005", "c:OP13-014", "d:FIX-002"];
  it("turns the top Life card up to take 2000 from all and K.O. those at 0", () => {
    const g = set({ hand: [`w:${N}`], theirs: T, mine: ["m:FIX-001"] });
    play(g, "w");
    accept(g);
    finish(g);
    expect(faceUp(g)).toEqual(["p1-life-1"]);
    expect(board(g, "p2")).toEqual(["b", "d"]);
    expect(trash(g, "p2").sort()).toEqual(["a", "c"]);
    expect([pw(g, "b", "p2"), pw(g, "d", "p2"), pw(g, "m"), pw(g, FOE, "p2")]).toEqual([1000, 2000, 2000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "d", "p2")).toBe(4000);
  });
  it("may be refused", () => {
    const g = set({ hand: [`w:${N}`], theirs: T });
    play(g, "w");
    decline(g);
    expect(faceUp(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it.each([[["t:FIX-001^"]], [0]])("cannot be paid with a face-up or missing top Life card", (l) => {
    const g = set({ hand: [`w:${N}`], theirs: T, life: l });
    play(g, "w");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(4);
    expect(pw(g, "d", "p2")).toBe(4000);
  });
  it("gives a rested DON!! to a Sky Island Leader or Character, once per turn", () => {
    const g = set({ lead: L, mine: [`w:${N}`, "s:OP05-108", "z:FIX-001"], don: { active: 2, rested: 2 } });
    activate(g, "w");
    expect(targets(g)).toEqual([ME, "s", "w"].sort());
    take(g, "s");
    mostDon(g);
    expect(given(g, "s")).toBe(1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
    expect(canActivate(g, "w")).toBe(false);
  });
  it("does not give to a Leader of another type, nor an active DON!!", () => {
    const g = set({ mine: [`w:${N}`, "s:OP05-108"], don: { active: 2, rested: 1 } });
    activate(g, "w");
    expect(targets(g)).toEqual(["s", "w"]);
    const none = set({ mine: [`w:${N}`], don: { active: 2 } });
    if (canActivate(none, "w")) {
      activate(none, "w");
      finishYes(none);
    }
    expect(active(none, "p1")).toBe(2);
  });
});

describe("ST23-001 Uta", () => {
  const N = "ST23-001";
  const paid = (t: Table) => {
    const g = set({ hand: [`u:${N}`], ...t });
    const before = active(g, "p1");
    play(g, "u");
    return before - active(g, "p1");
  };
  it("costs 4 less with an own Character of 10000 power", () => {
    expect(paid({ mine: ["m:P-061"] })).toBe(2);
    expect(paid({ mine: ["m:P-061", "n:P-061"] })).toBe(2);
    expect(canPlay(set({ hand: [`u:${N}`], mine: ["m:P-061"], don: { active: 1 } }), "u")).toBe(false);
  });
  it("counts power raised by DON!!", () => {
    expect(paid({ mine: ["m:OP10-050"], don: { active: 8, on: { m: 1 } } })).toBe(2);
  });
  it("costs 6 with 9000 power, with the opponent's Character or with the Leader", () => {
    expect(paid({ mine: ["m:OP10-050"] })).toBe(6);
    expect(paid({ theirs: ["m:P-061"] })).toBe(6);
    expect(paid({ don: { active: 7, leader: 3 } })).toBe(6);
    const g = set({ don: { active: 5, leader: 5 }, hand: [`u:${N}`] });
    expect(pw(g, ME)).toBe(10000);
    expect(canPlay(g, "u")).toBe(false);
  });
  it("costs 6 on the field, and blocks", () => {
    const g = set({ turn: "p2", mine: ["m:P-061", `u:${N}`] });
    expect(cost(g.state, "p1", "u")).toBe(6);
    attack(g, FOE, ME);
    expect(canBlock(g, "u")).toBe(true);
    block(g, "u");
    expect(isRested(g, "p1", "u")).toBe(true);
  });
});

describe("ST37-007 Monkey.D.Luffy", () => {
  const N = "ST37-007";
  it("can attack the turn it is played", () => {
    const g = set({ hand: [`l:${N}`] });
    play(g, "l");
    expect(canAttack(g, "l", FOE)).toBe(true);
  });
  it("trashes a card to negate a Character of 10000 power or less, for the turn and once in it", () => {
    const g = set({ mine: [`l:${N}`], hand: ["h:FIX-001", "i:FIX-001"], theirs: ["w:ST22-009", "t:P-061", "s:OP17-062", "z:FIX-002"] });
    activate(g, "l");
    accept(g);
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(targets(g)).toEqual(["t", "w", "z"]);
    expect(canDecline(g)).toBe(true);
    take(g, "w");
    expect(canActivate(g, "l")).toBe(false);
    attack(g, ME, FOE);
    expect(canBlock(g, "w")).toBe(false);
    expect(canBlock(g, "s")).toBe(true);
    settle(g);
    untilTurn(g, 13);
    attack(g, ME, FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("stops a permanent effect", () => {
    const g = set({ mine: [`l:${N}`], hand: ["h:FIX-001"], theirs: ["r:EB05-047"] });
    expect(cost(g.state, "p2", "r")).toBe(16);
    activate(g, "l");
    accept(g);
    choose(g, "h");
    choose(g, "r");
    expect(cost(g.state, "p2", "r")).toBe(4);
  });
  it("cannot be used with an empty hand", () => {
    expect(canActivate(set({ mine: [`l:${N}`], theirs: ["z:FIX-002"] }), "l")).toBe(false);
  });
});

describe("OP13-042 Edward.Newgate", () => {
  const N = "OP13-042";
  it("draws two, trashes one, then gives two rested DON!! to the Leader and two to one Character", () => {
    const g = set({ hand: [`n:${N}`, "h:FIX-001"], mine: ["m:FIX-001", "o:FIX-001"] });
    play(g, "n");
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    for (let i = 0; i < 8 && offers(g).length > 0; i += 1) {
      if (offers(g).some((o) => /don-\d/.test(o))) mostDon(g);
      else if (offers(g).includes("give-2")) take(g, "give-2");
      else if (offers(g).includes("m")) {
        expect(targets(g).filter((o) => ["m", "n", "o"].includes(o))).toEqual(["m", "n", "o"]);
        take(g, "m");
      } else take(g, targets(g)[0] ?? "apply");
    }
    expect([given(g, ME), given(g, "m"), given(g, "n"), given(g, "o")]).toEqual([2, 2, 0, 0]);
    expect(rested(g, "p1")).toBe(6);
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
  });
  it("may give nothing", () => {
    const g = set({ hand: [`n:${N}`] });
    play(g, "n");
    take(g, "p1-deck-1");
    finish(g);
    expect([given(g, ME), given(g, "n"), rested(g, "p1")]).toEqual([0, 0, 10]);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`n:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "n")).toBe(true);
  });
});

describe("OP16-015 Monkey.D.Luffy", () => {
  const N = "OP16-015";
  it.each([
    ["OP16-001", 6, 2],
    ["ST22-001", 6, 2],
    ["OP16-001", 5, 4],
    ["FIX-LEADER-R", 6, 4],
  ])("under %s with %i DON!! costs %i", (lead, n, price) => {
    const g = set({ lead, hand: [`l:${N}`], don: { active: 4, rested: n - 4 } });
    play(g, "l");
    expect(active(g, "p1")).toBe(4 - price);
    expect(cost(g.state, "p1", "l")).toBe(4);
  });
  it("trashes a Character with 8000 power so that it and the Leader have 7000 base power for the turn", () => {
    const g = set({ turn: "p2", mine: [`l:${N}`, "m:FIX-002"], hand: ["a:ST14-013", "b:OP10-084", "c:OP10-050", "d:FIX-001"] });
    attack(g, FOE, ME);
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "a");
    expect(trash(g, "p1")).toEqual(["a"]);
    expect([pw(g, ME), pw(g, "l"), pw(g, "m")]).toEqual([7000, 7000, 4000]);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect([pw(g, ME), pw(g, "l")]).toEqual([5000, 6000]);
  });
  it("can be used again at the next attack", () => {
    const g = set({ turn: "p2", mine: [`l:${N}`], theirs: ["x:FIX-002"], hand: ["a:ST14-013", "b:ST14-013"] });
    attack(g, FOE, ME);
    decline(g);
    settle(g);
    attack(g, "x", ME);
    expect(offers(g).length).toBeGreaterThan(0);
    accept(g);
    choose(g, "b");
    expect(pw(g, ME)).toBe(7000);
  });
  it("has nothing to trash with 7000 or 9000 power only", () => {
    const g = set({ turn: "p2", mine: [`l:${N}`], hand: ["b:OP10-084", "c:OP10-050"] });
    attack(g, FOE, ME);
    finishYes(g);
    expect(hand(g, "p1")).toEqual(["b", "c"]);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP15-023 Arlong", () => {
  const N = "OP15-023";
  const use = (t: Table, target = "x") => {
    const g = set({ mine: [`a:${N}`, "m:FIX-001"], theirs: ["x:FIX-001", "y:FIX-002"], ...t });
    activate(g, "a");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, target);
    return g;
  };
  it("gives the opponent's rested DON!! to its Character, then one more on either side, once per turn", () => {
    const g = use({ foeDon: { active: 3, rested: 1 }, don: { active: 2, rested: 1 } });
    expect([given(g, "x", "p2"), rested(g, "p2"), active(g, "p2")]).toEqual([1, 0, 3]);
    expect(targets(g)).toEqual(["a", "m", ME, FOE, "x", "y"].sort());
    expect(canDecline(g)).toBe(true);
    take(g, FOE);
    expect([given(g, FOE, "p2"), active(g, "p2"), don(g, "p2"), don(g)]).toEqual([1, 2, 4, 3]);
    expect(canActivate(g, "a")).toBe(false);
  });
  it("can give an own DON!! to an own card", () => {
    const g = use({ foeDon: { rested: 1 }, don: { active: 1 } });
    expect(targets(g)).toEqual(["a", "m", ME].sort());
    take(g, "m");
    expect([given(g, "m"), active(g, "p1"), don(g, "p2")]).toEqual([1, 0, 1]);
  });
  it("asks which DON!! is given when active and rested ones are there", () => {
    const g = use({ foeDon: { active: 2, rested: 3 }, don: { active: 2 } });
    take(g, FOE);
    expect(offers(g).length).toBeGreaterThan(1);
  });
  it("cannot be used without an opposing Character or an opposing rested DON!!", () => {
    expect(canActivate(set({ mine: [`a:${N}`], foeDon: { active: 3, rested: 2 } }), "a")).toBe(false);
    expect(canActivate(set({ mine: [`a:${N}`], theirs: ["x:FIX-001"], foeDon: { active: 3 } }), "a")).toBe(false);
  });
  /** K.O.'d by x after p2's Leader has attacked. */
  const ko = (foeDon: Dons = { active: 5 }, stage = false) => {
    const b = bare("p2")
      .withBoard("p1", chars(12, [`a:${N}!`]))
      .withBoard("p2", chars(12, ["x:P-061", "y:FIX-002!", "z:FIX-002"]))
      .withRestedLeader("p2");
    if (stage) b.withStage("p2", { ...instance("s", "OP09-099"), rested: true });
    const g = dons(b, "p2", foeDon).build();
    strike(g, "x", "a");
    expect(g.player).toBe("p1");
    return g;
  };
  it("K.O.'d, keeps up to two rested cards rested through one Refresh Phase, the Leader included", () => {
    const g = ko();
    expect(targets(g)).toEqual([FOE, "x", "y"].sort());
    expect(canDecline(g)).toBe(true);
    take(g, FOE);
    take(g, "y");
    finish(g);
    untilTurn(g, 14);
    expect([g.state.players.p2.leaderRested, isRested(g, "p2", "y"), isRested(g, "p2", "x")]).toEqual([true, true, false]);
    untilTurn(g, 16);
    expect([g.state.players.p2.leaderRested, isRested(g, "p2", "y")]).toEqual([false, false]);
  });
  it("K.O.'d, can choose rested DON!! cards", () => {
    const g = ko({ active: 3, rested: 2 });
    expect(offers(g).some((o) => /don(?!e)/.test(o))).toBe(true);
  });
  it("K.O.'d, can choose a rested Stage", () => {
    expect(targets(ko({ active: 3 }, true))).toContain("s");
  });
});

describe("OP17-110 Charlotte Perospero", () => {
  const N = "OP17-110";
  const H = [`p:${N}`, "a:OP11-068", "b:OP08-065", "c:OP11-105", "d:OP16-046", "e:EB05-054"];
  it("plays a Big Mom Pirates Character of cost 6 or less and can attack at once", () => {
    const g = set({ hand: H });
    play(g, "p");
    expect(targets(g)).toEqual(["a", "e"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(cardsOnField(g)).toEqual([N, "OP11-068"]);
    expect(active(g, "p1")).toBe(3);
    expect(canAttack(g, "p", FOE)).toBe(true);
    expect(canAttack(g, "a")).toBe(false);
  });
  it("can attack at once even when nothing is played", () => {
    const g = set({ hand: H });
    play(g, "p");
    decline(g);
    expect(canAttack(g, "p", FOE)).toBe(true);
    const alone = set({ hand: [`p:${N}`] });
    play(alone, "p");
    finish(alone);
    expect(canAttack(alone, "p", FOE)).toBe(true);
  });
  it("is played by its [Trigger] without the effect", () => {
    const g = hit(N, { hand: ["a:OP11-068"] });
    trigger(g);
    expect(offers(g)).toEqual([]);
    expect(cardsOnField(g)).toEqual([N]);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
});

describe("OP08-074 Black Maria", () => {
  const N = "OP08-074";
  const use = (t: Table = {}) => {
    const g = set({ mine: [`b:${N}*`], don: { active: 3 }, foeDon: { active: 5 }, ...t });
    activate(g, "b");
    mostDon(g);
    return g;
  };
  const end = (g: Game) => {
    g.pass();
    finishYes(g);
  };
  it("adds five rested DON!!, and at the end of the turn goes down to the opponent's number", () => {
    const g = use();
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 5]);
    expect(canActivate(g, "b")).toBe(false);
    end(g);
    expect(don(g)).toBe(5);
  });
  it("returns nothing with as many DON!! as the opponent or fewer", () => {
    for (const n of [8, 10]) {
      const g = use({ foeDon: { active: n } });
      end(g);
      expect(don(g)).toBe(8);
    }
  });
  it("can add fewer, and no more than the DON!! deck has", () => {
    const g = set({ mine: [`b:${N}`], don: { active: 3 }, foeDon: { active: 5 } });
    activate(g, "b");
    take(g, "don-2");
    expect(rested(g, "p1")).toBe(2);
    expect(don(use({ don: { active: 7 } }))).toBe(10);
  });
  it("cannot add with another Black Maria on the own field, but can with an opposing one", () => {
    const g = set({ mine: [`b:${N}`, "c:OP11-089"], don: { active: 3 }, foeDon: { active: 5 } });
    if (canActivate(g, "b")) {
      activate(g, "b");
      finishYes(g);
    }
    expect(don(g)).toBe(3);
    expect(don(use({ theirs: [`z:${N}`] }))).toBe(8);
  });
  it("still returns when it has left the field", () => {
    const g = use({ don: { active: 7 }, foeDon: { active: 6 }, hand: ["e:OP06-058"] });
    play(g, "e");
    choose(g, "b");
    finish(g);
    expect(board(g, "p1")).toEqual([]);
    expect(don(g)).toBe(10);
    end(g);
    expect(don(g)).toBe(6);
  });
  it("lets Kaido answer the returned DON!!", () => {
    const g = use({ mine: [`b:${N}`, "k:OP17-062"] });
    end(g);
    expect(don(g)).toBe(6);
  });
});

describe("OP14-084 Ms. All Sunday", () => {
  const N = "OP14-084";
  const L = "OP18-041";
  const TR = ["a:ST38-014", "b:OP14-085", "c:ST38-002", "d:FIX-001", "e:ST30-013", "f:OP14-083"];
  it("plays from the trash one of cost 4 or less and one of cost 1, former members included", () => {
    const g = set({ lead: L, hand: [`s:${N}`], trash: TR });
    play(g, "s");
    expect(targets(g)).toEqual(["a", "b", "e", "f"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(targets(g)).toEqual(["b", "f"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect(offers(g)).toEqual([]);
    expect(cardsOnField(g)).toEqual([N, "ST38-014", "OP14-085"]);
    expect(active(g, "p1")).toBe(3);
  });
  it("can play only the second, or two of cost 1", () => {
    const g = set({ lead: L, hand: [`s:${N}`], trash: TR });
    play(g, "s");
    decline(g);
    expect(targets(g)).toEqual(["b", "f"]);
    take(g, "f");
    expect(cardsOnField(g)).toEqual([N, "OP14-083"]);
    const two = set({ lead: L, hand: [`s:${N}`], trash: TR });
    play(two, "s");
    take(two, "b");
    choose(two, "f");
    expect(cardsOnField(two)).toEqual([N, "OP14-085", "OP14-083"]);
  });
  it("does nothing under another Leader", () => {
    const g = set({ hand: [`s:${N}`], trash: TR });
    play(g, "s");
    expect(offers(g)).toEqual([]);
    expect(cardsOnField(g)).toEqual([N]);
  });
});

describe("OP18-054 Mr.8 & Ms. Monday", () => {
  const N = "OP18-054";
  const saves = (g: Game) => offers(g).filter((o) => o.startsWith("replace"));
  const aimed = (id: string, t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`a:${N}`, "b:ST38-014", "z:ST30-013", "n:FIX-001"], hand: ["h:FIX-001", "i:FIX-001"], foeHand: ["e:ST38-017", "f:ST38-017"], ...t });
    play(g, "e");
    choose(g, id);
    return g;
  };
  it("has 1000 more with a DON!!, in both turns", () => {
    const d: Table = { mine: [`a:${N}`], don: { on: { a: 1 } } };
    expect(pw(set(d), "a")).toBe(5000);
    expect(pw(set({ ...d, turn: "p2" }), "a")).toBe(4000);
    expect(pw(set({ mine: [`a:${N}`] }), "a")).toBe(3000);
  });
  it.each(["a", "b", "z"])("trashes a card to save %s from an opposing effect, once per turn", (id) => {
    const g = aimed(id);
    expect(g.player).toBe("p1");
    expect(saves(g)).toHaveLength(1);
    take(g, saves(g)[0]!);
    choose(g, "h");
    expect(board(g, "p1")).toContain(id);
    expect(trash(g, "p1")).toEqual(["h"]);
    if (g.player === "p1") finish(g);
    play(g, "f");
    choose(g, id);
    expect(saves(g)).toEqual([]);
    expect(board(g, "p1")).not.toContain(id);
  });
  it("saves from a return to the hand too, and may be refused", () => {
    const t: Table = { foeHand: ["e:OP09-058"] };
    const g = aimed("b", t);
    take(g, saves(g)[0]!);
    choose(g, "h");
    expect(board(g, "p1")).toContain("b");
    const no = aimed("b", t);
    take(no, offers(no).find((o) => !o.startsWith("replace"))!);
    expect(board(no, "p1")).not.toContain("b");
    expect(trash(no, "p1")).toEqual([]);
  });
  it("does not save another type, nor with an empty hand, nor from a battle", () => {
    expect(board(aimed("n"), "p1")).not.toContain("n");
    expect(board(aimed("b", { hand: [] }), "p1")).not.toContain("b");
    const g = set({ turn: "p2", mine: [`a:${N}`, "b:ST38-014!"], hand: ["h:FIX-001"], theirs: ["x:P-061"] });
    strike(g, "x", "b");
    expect(trash(g, "p1")).toEqual(["b"]);
  });
  it("does not save in the own turn", () => {
    const g = set({ mine: [`a:${N}`, "b:ST38-014"], hand: ["h:FIX-001"], foeHand: ["e:OP10-040"] });
    attack(g, "b", FOE);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, "b");
    expect(trash(g, "p1")).toEqual(["b"]);
  });
});

describe("ST01-011 Brook", () => {
  const N = "ST01-011";
  it("gives up to two rested DON!! to the Leader or one Character, itself included", () => {
    for (const [id, n] of [[ME, 2], ["m", 2], ["b", 2]] as const) {
      const g = set({ hand: [`b:${N}`], mine: ["m:FIX-001"], theirs: ["x:FIX-001"], don: { active: 3, rested: 2 } });
      play(g, "b");
      expect(targets(g).filter((o) => !o.startsWith("give:"))).toEqual(["b", "m", ME].sort());
      expect(canDecline(g)).toBe(true);
      take(g, id);
      mostDon(g);
      expect(offers(g)).toEqual([]);
      expect(given(g, id)).toBe(n);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
    }
  });
  it("can give only one, or none", () => {
    const g = set({ hand: [`b:${N}`] });
    play(g, "b");
    take(g, `give:${ME}:1`);
    expect([given(g, ME), rested(g, "p1")]).toEqual([1, 1]);
    const none = set({ hand: [`b:${N}`] });
    play(none, "b");
    decline(none);
    expect(rested(none, "p1")).toBe(2);
  });
});

describe("OP07-099 Usopp", () => {
  const N = "OP07-099";
  const T: Table = { mine: ["a:OP13-101", "b:FIX-001"], theirs: ["x:OP13-101"] };
  it("its [Trigger] gives an Egghead card 2000 until the own next turn ends", () => {
    const g = hit(N, { lead: "OP13-100", ...T });
    trigger(g);
    expect(targets(g)).toEqual(["a", ME].sort());
    expect(canDecline(g)).toBe(true);
    take(g, ME);
    expect(pw(g, ME)).toBe(7000);
    expect(trash(g, "p1")).toEqual(["t"]);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 14);
    expect(pw(g, ME)).toBe(5000);
  });
  it("does not choose a Leader of another type", () => {
    const g = hit(N, T);
    trigger(g);
    choose(g, "a");
    expect([pw(g, "a"), pw(g, "b"), pw(g, ME), pw(g, "x", "p2")]).toEqual([8000, 2000, 5000, 6000]);
  });
});

describe("OP16-104 Catarina Devon", () => {
  const N = "OP16-104";
  it("attacking, takes as base power the present power of an opposing Character, for the turn", () => {
    const g = set({ mine: [`c:${N}`, "s:OP09-004"], theirs: ["x:P-061", "y:FIX-001!"], don: { active: 3, on: { c: 1 } } });
    expect(pw(g, "c")).toBe(4000);
    attack(g, "c", "y");
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(pw(g, "c")).toBe(10000);
    settle(g);
    expect(pw(g, "c")).toBe(10000);
    untilTurn(g, 12);
    expect(pw(g, "c")).toBe(3000);
  });
  it("can become weaker, or stay as it is", () => {
    const g = set({ mine: [`c:${N}`], theirs: ["y:FIX-001", "z:FIX-002"] });
    attack(g, "c", FOE);
    take(g, "y");
    expect(pw(g, "c")).toBe(2000);
    const no = set({ mine: [`c:${N}`], theirs: ["y:FIX-001", "z:FIX-002"] });
    attack(no, "c", FOE);
    decline(no);
    expect(pw(no, "c")).toBe(3000);
  });
  it("its [Trigger] draws one and plays a Blackbeard Pirates Character of cost 1 from the trash", () => {
    const g = hit(N, { trash: ["a:OP09-095", "b:OP09-091", "c:OP09-096", "d:FIX-001"] });
    trigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(targets(g)).toEqual(["a"]);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(cardsOnField(g)).toEqual(["OP09-095"]);
  });
});

describe("EB04-031 King", () => {
  const N = "EB04-031";
  const L = "OP17-058";
  const saves = (g: Game) => offers(g).find((o) => /^(replace|mechanic)/.test(o));
  it("returns a DON!! instead of being K.O.'d in battle, every time", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["x:P-061", "y:P-061"], don: { active: 2 } });
    for (const [id, left] of [["x", 1], ["y", 0]] as const) {
      strike(g, id, "k");
      expect(g.player).toBe("p1");
      take(g, saves(g)!);
      pay(g, 1);
      expect(board(g, "p1")).toEqual(["k"]);
      expect(don(g)).toBe(left);
    }
  });
  it("does it against an effect too, and may be refused", () => {
    const go = () => {
      const g = set({ turn: "p2", mine: [`k:${N}!`], foeHand: ["e:OP10-040"] });
      play(g, "e");
      choose(g, "k");
      return g;
    };
    const g = go();
    take(g, saves(g)!);
    pay(g, 1);
    expect(board(g, "p1")).toEqual(["k"]);
    expect(don(g)).toBe(9);
    const no = go();
    take(no, offers(no).find((o) => !/^(replace|mechanic)/.test(o))!);
    expect(trash(no, "p1")).toEqual(["k"]);
    expect(don(no)).toBe(10);
  });
  it("is K.O.'d without DON!!, and is not saved from a return to the hand", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["x:P-061"], don: {} });
    strike(g, "x", "k");
    expect(trash(g, "p1")).toEqual(["k"]);
    const back = set({ turn: "p2", mine: [`k:${N}`], foeHand: ["e:OP09-058"] });
    play(back, "e");
    choose(back, "k");
    expect(board(back, "p1")).toEqual([]);
    expect(don(back)).toBe(10);
  });
  it("adds an active and a rested DON!!, once per turn", () => {
    const g = set({ lead: L, mine: [`k:${N}*`], don: { active: 3 } });
    activate(g, "k");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 1]);
    expect(canActivate(g, "k")).toBe(false);
    const last = set({ lead: L, mine: [`k:${N}`], don: { active: 9 } });
    activate(last, "k");
    finishYes(last);
    expect([active(last, "p1"), rested(last, "p1")]).toEqual([10, 0]);
  });
  it("adds none under another Leader or beside another King", () => {
    for (const t of [{ mine: [`k:${N}`] }, { lead: L, mine: [`k:${N}`, "o:OP17-064"] }]) {
      const g = set({ ...t, don: { active: 3 } });
      if (canActivate(g, "k")) {
        activate(g, "k");
        finishYes(g);
      }
      expect(don(g)).toBe(3);
    }
  });
});

describe("EB04-032 Queen", () => {
  const N = "EB04-032";
  const L = "OP17-058";
  it("trashes an Animal Kingdom Pirates card to draw two", () => {
    const g = set({ hand: [`q:${N}`, "a:OP08-078", "b:FIX-001", "c:EB04-040"] });
    play(g, "q");
    accept(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(hand(g, "p1").sort()).toEqual(["b", "c", "p1-deck-1", "p1-deck-2"]);
  });
  it("may be refused, and needs such a card", () => {
    const g = set({ hand: [`q:${N}`, "a:OP08-078"] });
    play(g, "q");
    decline(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    const none = set({ hand: [`q:${N}`, "b:FIX-001"] });
    play(none, "q");
    finishYes(none);
    expect(hand(none, "p1")).toEqual(["b"]);
  });
  it("rests two DON!! to add a rested one, once per turn", () => {
    const g = set({ lead: L, mine: [`q:${N}*`], don: { active: 5 } });
    activate(g, "q");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 3]);
    expect(canActivate(g, "q")).toBe(false);
    expect(isRested(g, "p1", "q")).toBe(false);
  });
  it("adds none under another Leader, and needs two active DON!!", () => {
    const g = set({ mine: [`q:${N}`], don: { active: 5 } });
    if (canActivate(g, "q")) {
      activate(g, "q");
      finishYes(g);
    }
    expect(don(g)).toBe(5);
    expect(canActivate(set({ lead: L, mine: [`q:${N}`], don: { active: 1, rested: 4 } }), "q")).toBe(false);
  });
});

describe("OP13-108 Jewelry Bonney", () => {
  const N = "OP13-108";
  const L = "ST29-001";
  it("under an Egghead Leader can attack at once, and the opponent takes a Life card in hand", () => {
    const g = set({ lead: L, hand: [`b:${N}`], foeLife: ["t:OP16-108"] });
    play(g, "b");
    finish(g);
    expect(canAttack(g, "b", FOE)).toBe(true);
    expect(life(g, "p2")).toHaveLength(2);
    expect(hand(g, "p2")).toEqual(["t"]);
    expect(canTrigger(g)).toBe(false);
  });
  it("can attack at once against no Life card too, without winning", () => {
    const g = set({ lead: L, hand: [`b:${N}`], foeLife: 0 });
    play(g, "b");
    finish(g);
    expect(g.state.phase).toBe("main");
    expect(canAttack(g, "b", FOE)).toBe(true);
  });
  it("does neither under another Leader", () => {
    const g = set({ hand: [`b:${N}`] });
    play(g, "b");
    finish(g);
    expect(canAttack(g, "b")).toBe(false);
    expect(life(g, "p2")).toHaveLength(3);
  });
  const T = ["x:OP10-050", "y:P-061", "z:FIX-001"];
  it("its [Trigger] with one Life card left rests a Character of cost 7 or less", () => {
    const g = hit(N, { theirs: T });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(T.map((s) => isRested(g, "p2", s[0]!))).toEqual([false, false, false]);
    const low = set({ turn: "p2", theirs: T, life: 2 });
    low.state.players.p1.life[0] = instance("t", N);
    strike(low, FOE, ME);
    trigger(low);
    expect(targets(low)).toEqual(["x", "z"]);
    expect(canDecline(low)).toBe(true);
    take(low, "x");
    expect(isRested(low, "p2", "x")).toBe(true);
  });
});

describe("OP16-065 Sakazuki", () => {
  const N = "OP16-065";
  it("returns a DON!! to take 6000 from a Character until the opponent's next turn ends", () => {
    const g = set({ hand: [`s:${N}`], theirs: ["x:P-061", "y:FIX-001"] });
    play(g, "s");
    expect(canDecline(g)).toBe(true);
    pay(g, 1, "rested");
    expect(don(g)).toBe(9);
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(pw(g, "x", "p2")).toBe(4000);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(4000);
    untilTurn(g, 13);
    expect(pw(g, "x", "p2")).toBe(10000);
  });
  it("may be refused", () => {
    const g = set({ hand: [`s:${N}`], theirs: ["x:P-061"] });
    play(g, "s");
    decline(g);
    expect([don(g), pw(g, "x", "p2")]).toEqual([10, 10000]);
  });
  it("under a Navy Leader rests one DON!! to add two active ones, once per turn", () => {
    const g = set({ lead: "OP12-040", mine: [`s:${N}*`], don: { active: 3 } });
    activate(g, "s");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 1]);
    expect(canActivate(g, "s")).toBe(false);
  });
  it("adds none under another Leader, and needs an active DON!!", () => {
    const g = set({ mine: [`s:${N}`], don: { active: 3 } });
    if (canActivate(g, "s")) {
      activate(g, "s");
      finishYes(g);
    }
    expect(don(g)).toBe(3);
    expect(canActivate(set({ lead: "OP12-040", mine: [`s:${N}`], don: { rested: 3 } }), "s")).toBe(false);
  });
});

describe("OP18-048 Mr.1 & Miss Doublefinger", () => {
  const N = "OP18-048";
  const H = [`m:${N}`, "a:ST38-002", "b:OP09-055", "c:FIX-001", `d:${N}`, "e:ST38-017"];
  it("plays a Baroque Works Character of cost 5 or less, former members included, and can attack at once", () => {
    const g = set({ hand: H });
    play(g, "m");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(true);
    take(g, "b");
    expect(cardsOnField(g)).toEqual([N, "OP09-055"]);
    expect(active(g, "p1")).toBe(4);
    expect(canAttack(g, "m", FOE)).toBe(true);
    expect(canAttack(g, "b")).toBe(false);
  });
  it("may play nobody", () => {
    const g = set({ hand: H });
    play(g, "m");
    decline(g);
    expect(cardsOnField(g)).toEqual([N]);
    expect(canAttack(g, "m", FOE)).toBe(true);
  });
});
