// Referee tests, group G48: 34 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerTargets, untilTurn } from "./C-help.js";
import { pay } from "./b-kit.js";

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
  /** "^" means face-up. */
  life?: number | string[];
  foeLife?: number;
  don?: Dons;
  foeDon?: Dons;
  stage?: string;
  foeStage?: string;
  foeTired?: boolean;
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
  if (t.life !== undefined) b.withLife("p1", typeof t.life === "number" ? lifeOf("p1", t.life) : cards(...t.life.map((x) => x.replace("^", ""))).map((x, i) => ((t.life as string[])[i]!.endsWith("^") ? { ...x, faceUp: true } : x)));
  if (t.foeLife !== undefined) b.withLife("p2", lifeOf("p2", t.foeLife));
  if (t.don) dons(b, "p1", t.don);
  if (t.foeDon) dons(b, "p2", t.foeDon);
  if (t.stage) b.withStage("p1", { ...instance("stage", t.stage.replace("!", "")), rested: t.stage.includes("!") });
  if (t.foeStage) b.withStage("p2", { ...instance("foeStage", t.foeStage.replace("!", "")), rested: t.foeStage.includes("!") });
  if (t.foeTired) b.withRestedLeader("p2");
  if (t.tired) b.withRestedLeader("p1");
  return b.build();
};
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
/** Ends the battle without defending. */
const settle = (g: Game) => {
  for (let i = 0; i < 12 && g.state.phase !== "main" && g.state.phase !== "finished"; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
/** p2's turn: its Leader hits p1, whose top Life card is `card`. */
const hit = (card: string, t: Table = {}) => {
  const g = set({ life: [`t:${card}`, `u:${base}`], ...t, turn: "p2" });
  strike(g, FOE, ME);
  return g;
};
/** Answers "up to N DON!!" with n, when the number is asked. */
const howMany = (g: Game, n: number) => {
  if (n === 0 && canDecline(g)) return decline(g);
  const o = offers(g).find((x) => x.endsWith(`don-${n}`) || x.endsWith(`give-${n}`));
  if (o) take(g, o);
};
const same = (n: number, id = "v", number = base) => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
const sorted = (list: string[]) => [...list].sort();
const base = "FIX-001"; // cost 1, power 2000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
const C8 = "EB02-004"; // cost 8, power 10000
const LADDER = [`c1:${base}`, `c2:${C2}`, `c3:${C3}`, `c4:${C4}`, `c5:${C5}`];
/** Chooses, among these cards, the ones on offer. */
const pick = (g: Game, ...list: string[]) => {
  for (const id of list) if (offers(g).includes(id)) take(g, id);
};
const BLOW = "OP18-115"; // Event cost 4: K.O. a Character of cost 5 or less
/** p2's turn: it K.O.s this Character with an Event. */
const blast = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`blow:${BLOW}`] });
  play(g, "blow");
  pick(g, id);
  return g;
};
const HEIR = "EB05-004"; // K.O.'d, plays a Character with 6000 power or less from the hand
/** This card enters from p1's hand during p2's turn. */
const enterLate = (number: string, t: Table = {}) => {
  const g = blast("heir", { ...t, mine: [`heir:${HEIR}`, ...(t.mine ?? [])], hand: [`k:${number}`, ...(t.hand ?? [])] });
  accept(g);
  pick(g, "k");
  expect(board(g, "p1")).toContain("k");
  return g;
};
const onField = (g: Game, p: PlayerId = "p1") => {
  const s = g.state.players[p];
  return s.activeDon.length + s.restedDon.length + s.leaderAttachedDon.length + s.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0);
};
/** p2 attacks p1's Leader: can this Character block? */
const blocks = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return canBlock(g, id);
};
const given = (g: Game, id: string) => (id === ME ? g.state.players.p1.leaderAttachedDon.length : (g.state.players.p1.board.find((c) => c.instanceId === id)!.attachedDon?.length ?? 0));
const hands = (g: Game, p: PlayerId = "p1") => hand(g, p).length;
/** p1 plays k from its hand. */
const cast = (number: string, t: Table = {}) => {
  const g = set({ ...t, hand: [`k:${number}`, ...(t.hand ?? [])] });
  play(g, "k");
  return g;
};
/** p2 attacks p1's Leader (or this Character); p1 answers with the [Counter] Event k. */
const counter = (number: string, t: Table = {}, at = ME) => {
  const g = set({ ...t, turn: "p2", hand: [`k:${number}`, ...(t.hand ?? [])] });
  attack(g, FOE, at);
  toCounter(g);
  counterEvent(g, "k");
  return g;
};
/** Plays it, where the engine lets one. */
const force = (g: Game, id: string) => {
  if (canPlay(g, id)) play(g, id);
};
const asksOrder = (g: Game) => offers(g).some((x) => x.startsWith("order:"));

describe("EB01-013 Kouzuki Hiyori", () => {
  const H = "EB01-013";
  const mine = [`k:${H}`];
  const five = ["y:EB01-018", "o:OP12-023", "t:OP12-025", `n:${C2}`, "h:OP06-106", `s:${H}`];
  it("trashed, plays a Wano Character of cost 5 or less with another name, then draws 1", () => {
    const g = set({ mine, hand: five });
    activate(g, "k");
    accept(g);
    expect(trash(g, "p1")).toEqual(["k"]);
    expect(targets(g)).toEqual(["o", "y"]);
    expect(hands(g)).toBe(6);
    take(g, "y");
    expect(board(g, "p1")).toEqual(["y"]);
    expect([active(g, "p1"), isRested(g, "p1", "y")]).toEqual([10, false]);
    expect(sorted(hand(g, "p1"))).toEqual(["h", "n", "o", "p1-deck-1", "s", "t"]);
  });
  it("draws even when nothing is played", () => {
    const g = set({ mine, hand: five });
    activate(g, "k");
    accept(g);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(hands(g)).toBe(7);
    const e = set({ mine });
    activate(e, "k");
    accept(e);
    finish(e);
    expect(hand(e, "p1")).toEqual(["p1-deck-1"]);
  });
  it("leaves room on a full field before the other enters", () => {
    const g = set({ mine: [...mine, ...LADDER.slice(0, 4)], hand: ["y:EB01-018"] });
    activate(g, "k");
    accept(g);
    take(g, "y");
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1")]).toEqual([["c1", "c2", "c3", "c4", "y"], ["k"], ["p1-deck-1"]]);
  });
  it("works on the turn she is played and rested, not in the turn of the opponent", () => {
    expect(canActivate(set({ mine: [`k:${H}*`] }), "k")).toBe(true);
    expect(canActivate(set({ mine: [`k:${H}!`] }), "k")).toBe(true);
    expect(canActivate(set({ mine, turn: "p2" }), "k")).toBe(false);
  });
  it("does nothing by being played", () => {
    const g = cast(H, { hand: ["y:EB01-018"] });
    expect([offers(g), hand(g, "p1"), board(g, "p1")]).toEqual([[], ["y"], ["k"]]);
  });
});

describe("EB01-016 Bingoh", () => {
  const B = "EB01-016";
  const mine = [`k:${B}`, `m:${base}!`];
  it("rests to K.O. a rested Character of cost 1 or less of the opponent", () => {
    const g = set({ mine, theirs: [`a:${base}!`, `b:${base}`, `c:${C2}!`, "z:EB01-005!"] });
    activate(g, "k");
    accept(g);
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(targets(g)).toEqual(["a", "z"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["b", "c", "z"], ["a"]]);
  });
  it("may K.O. none", () => {
    const g = set({ mine, theirs: [`a:${base}!`, "z:EB01-005!"] });
    activate(g, "k");
    accept(g);
    decline(g);
    expect([board(g, "p2"), isRested(g, "p1", "k")]).toEqual([["a", "z"], true]);
  });
  it("cannot be used rested, and can on the turn it is played", () => {
    const theirs = [`a:${base}!`];
    expect(canActivate(set({ mine: [`k:${B}!`], theirs }), "k")).toBe(false);
    expect(canActivate(set({ mine: [`k:${B}*`], theirs }), "k")).toBe(true);
  });
});

describe("EB01-023 Edward Weevil", () => {
  it("played, draws 1", () => {
    const g = cast("EB01-023");
    expect([hand(g, "p1"), board(g, "p1"), active(g, "p1")]).toEqual([["p1-deck-1"], ["k"], 6]);
  });
  it("draws nothing by attacking", () => {
    const g = set({ mine: ["k:EB01-023"] });
    attack(g, "k", FOE);
    expect(hand(g, "p1")).toEqual([]);
  });
});

/** The four top cards are looked at: which may be taken, and what becomes of the rest. */
const search = (number: string, good: string[], bad: string[], again?: "trigger") => {
  const top = [good[0]!, bad[0]!, good[1]!, bad[1]!, `five:${good[0]!.split(":")[1]}`, `six:${base}`];
  const start = (t: Table) => {
    if (!again) return cast(number, t);
    const g = hit(number, t);
    trigger(g);
    return g;
  };
  const id = (s: string) => s.split(":")[0]!;
  it(`${again ? "[Trigger]" : "played"}: one of four, the rest under the deck in the order one likes`, () => {
    const g = start({ top });
    const n = deck(g, "p1").length;
    expect(targets(g)).toEqual(sorted(good.slice(0, 2).map(id)));
    take(g, id(good[1]!));
    expect(hand(g, "p1")).toEqual([id(good[1]!)]);
    expect(asksOrder(g)).toBe(true);
    order(g, 2, 0, 1);
    expect(deck(g, "p1").slice(-3)).toEqual([bad[1]!, good[0]!, bad[0]!].map(id));
    expect(deck(g, "p1").slice(0, 2)).toEqual(["five", "six"]);
    expect(deck(g, "p1")).toHaveLength(n - 1);
  });
  if (again) return;
  it("may take none, and all four go under the deck", () => {
    const g = start({ top });
    decline(g);
    expect(asksOrder(g)).toBe(true);
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-4)).toEqual([bad[1]!, good[1]!, bad[0]!, good[0]!].map(id));
    expect(deck(g, "p1")[0]).toBe("five");
  });
  it("offers each card that fits and none that does not", () => {
    for (const x of good.slice(2)) expect(targets(start({ top: [x, bad[0]!, good[0]!, bad[1]!] }))).toEqual(sorted([id(x), id(good[0]!)]));
    for (const x of bad.slice(2)) expect(targets(start({ top: [x, good[0]!, bad[0]!, good[1]!] }))).toEqual(sorted(good.slice(0, 2).map(id)));
  });
  it("takes nothing when none fits", () => {
    const g = start({ top: [bad[0]!, bad[1]!, `x1:${bad[0]!.split(":")[1]}`, `x2:${bad[1]!.split(":")[1]}`, "five:EB01-041"] });
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("five");
    expect(sorted(deck(g, "p1").slice(-4))).toEqual(sorted([id(bad[0]!), id(bad[1]!), "x1", "x2"]));
  });
};

describe("EB02-031 Hope", () => {
  const good = [`a:${C4}`, `b:${C7}`, "ev:EB01-051"];
  const bad = [`x:${C3}`, `y:${base}`, "w:EB01-050", "z:OP05-057"];
  search("EB02-031", good, bad);
  search("EB02-031", good, bad, "trigger");
  it("costs 2 and goes to the trash, from the hand and from Life", () => {
    const g = cast("EB02-031", { top: [`a:${C4}`] });
    finish(g);
    expect([active(g, "p1"), trash(g, "p1")]).toEqual([8, ["k"]]);
    const h = hit("EB02-031", { top: [`a:${C4}`] });
    trigger(h);
    finish(h);
    expect([trash(h, "p1"), life(h, "p1")]).toEqual([["t"], ["u"]]);
  });
});

describe("EB04-002 Jewelry Bonney", () => {
  search("EB04-002", ["a:ST21-006", "b:OP09-063", "ev:EB01-050", "eg:EB04-008", "both:ST29-010", "stage:OP07-117"], [`x:${C4}`, `y:${C5}`, "same:EB04-002", "other:ST21-004", "other2:OP14-007"]);
  it("does it by being played only", () => {
    const g = set({ mine: ["k:EB04-002"] });
    attack(g, "k", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("EB04-007 Roronoa Zoro", () => {
  const Z = "EB04-007";
  const cheap = [`f:${C8}!`, `r:${base}!`];
  it("played, the Leader has 2000 more until the end of the opponent's next turn", () => {
    const g = cast(Z);
    expect([pw(g, ME), pw(g, "k")]).toEqual([7000, 9000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("against a Character with 8000, attacks Characters on the turn it is played, not the Leader", () => {
    for (const big of [C6, C8]) {
      const g = set({ mine: [`k:${Z}*`], theirs: [`f:${big}`, `r:${base}!`] });
      expect(canAttack(g, "k")).toBe(false);
      activate(g, "k");
      expect(canAttack(g, "k", "r")).toBe(true);
      expect(canAttack(g, "k", "f")).toBe(false);
      expect(canAttack(g, "k", FOE)).toBe(false);
    }
  });
  it("gains nothing against 7000, nor for one's own 8000", () => {
    const g = set({ mine: [`k:${Z}*`, `m:${C8}`], theirs: [`f:${C5}!`, `r:${base}!`] });
    if (canActivate(g, "k")) activate(g, "k");
    expect(canAttack(g, "k")).toBe(false);
  });
  it("does not count DON!! given to the opponent's Character, nor its Leader", () => {
    const g = set({ mine: [`k:${Z}*`], theirs: [`f:${C5}!`], foeDon: { active: 3, on: { f: 2 }, leader: 4 } });
    if (canActivate(g, "k")) activate(g, "k");
    expect(canAttack(g, "k")).toBe(false);
  });
  it("works once in a turn", () => {
    const g = set({ mine: [`k:${Z}*`], theirs: cheap });
    activate(g, "k");
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 13);
    expect(canAttack(g, "k", FOE)).toBe(true);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("keeps the keyword when the big Character is gone", () => {
    const g = set({ mine: [`k:${Z}*`], theirs: [`f:${C6}`, `r:${base}!`], hand: ["ev:OP09-058"] });
    activate(g, "k");
    play(g, "ev");
    pick(g, "f");
    expect(board(g, "p2")).toEqual(["r"]);
    expect(canAttack(g, "k", "r")).toBe(true);
  });
});

const RAY = "OP12-001"; // Leader
const RAYC = "OP09-005"; // Character, cost 5

describe("EB04-009 It's My Student's Farewell. I Want It to Be Proper.", () => {
  const E = "EB04-009";
  const theirs = [`a:${C4}`, `b:${C2}!`];
  it("[Main] gives an active DON!! to that Leader and takes 2000 from a Character for the turn", () => {
    const g = cast(E, { lead: RAY, theirs, mine: [`m:${C3}`], don: { active: 2, rested: 3 } });
    accept(g);
    pick(g, ME);
    howMany(g, 1);
    expect([given(g, ME), active(g, "p1"), rested(g, "p1")]).toEqual([1, 1, 3]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([4000, 4000]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(6000);
  });
  it("[Main] can pay with a Character of that name under any Leader", () => {
    const g = cast(E, { theirs, mine: [`r:${RAYC}`, `m:${C3}`] });
    accept(g);
    expect(targets(g).filter((x) => [ME, "m"].includes(x))).toEqual([]);
    pick(g, "r");
    howMany(g, 1);
    take(g, "b");
    expect([given(g, "r"), active(g, "p1"), pw(g, "b", "p2")]).toEqual([1, 9, 2000]);
  });
  it("[Main] may choose no Character after paying", () => {
    const g = cast(E, { lead: RAY, theirs });
    accept(g);
    pick(g, ME);
    howMany(g, 1);
    decline(g);
    expect([given(g, ME), pw(g, "a", "p2"), pw(g, "b", "p2"), trash(g, "p1")]).toEqual([1, 6000, 4000, ["k"]]);
  });
  it("[Main] does nothing without an active DON!! or without that card", () => {
    for (const t of [{ lead: RAY, don: { rested: 5 } }, { mine: [`m:${C3}`] }] as Table[]) {
      const g = set({ ...t, theirs, hand: [`k:${E}`] });
      force(g, "k");
      finish(g);
      expect([given(g, ME), pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([0, 6000, 4000]);
    }
    expect(canPlay(set({ lead: RAY, theirs, hand: [`k:${E}`], don: { active: 1 } }), "k")).toBe(true);
  });
  it("[Counter] gives 2000 to a Character or to that Leader, in this battle", () => {
    const t = { lead: RAY, mine: [`m:${C3}!`, `n:${C2}`], theirs, don: {} };
    const g = counter(E, t);
    expect(targets(g)).toEqual(["m", "n", ME]);
    take(g, ME);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
    const c = counter(E, t, "m");
    take(c, "m");
    expect(defense(c)).toBe(7000);
    settle(c);
    expect([board(c, "p1"), pw(c, "m")]).toEqual([["m", "n"], 5000]);
  });
  it("[Counter] cannot help another Leader", () => {
    const g = counter(E, { mine: [`m:${C3}!`, `r:${RAYC}`] });
    expect(targets(g)).toEqual(["m", "r"]);
    decline(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("EB05-016 Nico Robin", () => {
  const R = "EB05-016";
  it("played in one's turn, plays a <Wisdom> Character of cost 5 or less", () => {
    const g = cast(R, { hand: ["a:OP10-031", "b:EB01-041", `c:${C2}`, "d:OP12-055", "e:ST21-013", `f:${R}`, "ev:EB01-051"] });
    expect(targets(g)).toEqual(["a", "d", "e"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["k", "a"]);
    expect([active(g, "p1"), isRested(g, "p1", "a")]).toEqual([4, false]);
  });
  it("may play none", () => {
    const g = cast(R, { hand: ["a:OP10-031", "e:ST21-013"] });
    decline(g);
    expect([board(g, "p1"), hands(g)]).toEqual([["k"], 2]);
  });
  it("does nothing entering in the opponent's turn", () => {
    const g = enterLate(R, { hand: ["a:OP10-031", "e:ST21-013"] });
    expect(targets(g).filter((x) => ["a", "e"].includes(x))).toEqual([]);
    finish(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("[Trigger] rests a Character of cost 6 or less of the opponent, or none", () => {
    const t = { mine: [`m:${base}`], theirs: [`a:${C6}`, `b:${C7}`, `c:${base}`] };
    expect(triggerTargets(hit(R, t))).toEqual(["a", "c"]);
    const g = hit(R, t);
    trigger(g);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c"), board(g, "p1"), trash(g, "p1")]).toEqual([true, false, ["m"], ["t"]]);
  });
});

describe("EB05-028 Boa Hancock", () => {
  const H = "EB05-028";
  const nine = ["h1:FIX-001", ...same(8, "h", C2).map((s, i) => `w${i}:${[C2, C3, C4, C5, C6, C7, C8, "FIX-002"][i]}`)];
  it("against 9 cards, the opponent chooses 4 of its own to trash", () => {
    const g = cast(H, { foeHand: nine, hand: [`m:${base}`] });
    expect(g.player).toBe("p2");
    expect(targets(g)).toHaveLength(9);
    expect(canDecline(g)).toBe(false);
    choose(g, "w0", "w2", "h1", "w7");
    expect(sorted(trash(g, "p2"))).toEqual(["h1", "w0", "w2", "w7"]);
    expect([hands(g, "p2"), hands(g), offers(g)]).toEqual([5, 1, []]);
  });
  it("against 10 also trashes 4", () => {
    const g = cast(H, { foeHand: [...nine, "x:ST12-009"] });
    choose(g, "w0", "w2", "h1", "w7");
    expect([hands(g, "p2"), trash(g, "p2").length, offers(g)]).toEqual([6, 4, []]);
  });
  it("against 8 does nothing, whatever one's own hand is", () => {
    const g = cast(H, { foeHand: nine.slice(1), hand: same(9, "q") });
    expect([offers(g), hands(g, "p2"), hands(g)]).toEqual([[], 8, 9]);
  });
});

describe("EB05-030 Take Care, Everybody.", () => {
  const E = "EB05-030";
  it("[Main] under that Leader, returns a Character of cost 5 or less of either player", () => {
    const t = { lead: "P-117", mine: [`m:${C4}`], theirs: [`a:${C5}`, `b:${C6}`] };
    const g = cast(E, t);
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect([board(g, "p2"), hands(g, "p2"), active(g, "p1")]).toEqual([["b"], 1, 8]);
    const own = cast(E, t);
    take(own, "m");
    expect([board(own, "p1"), hands(own), board(own, "p2")]).toEqual([[], 1, ["a", "b"]]);
    const none = cast(E, t);
    decline(none);
    expect(board(none, "p2")).toEqual(["a", "b"]);
  });
  it("[Main] returns nothing under another Leader, even with a Character of that name", () => {
    const g = set({ mine: ["n:OP10-013"], theirs: [`a:${C5}`], hand: [`k:${E}`] });
    if (canPlay(g, "k")) play(g, "k");
    expect([offers(g), board(g, "p2")]).toEqual([[], ["a"]]);
  });
  it("[Counter] draws 1 and gives 1000 to the Leader or a Character for the whole turn", () => {
    const t = { mine: [`m:${C3}!`], theirs: [`a:${C3}`] };
    const g = counter(E, t);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(6000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] draws even when nobody is chosen, and is paid 2", () => {
    const g = counter(E, { mine: [`m:${C3}!`] });
    decline(g);
    expect([hands(g), defense(g), active(g, "p1")]).toEqual([1, 5000, 8]);
    const poor = set({ turn: "p2", hand: [`k:${E}`], don: { active: 1 } });
    attack(poor, FOE, ME);
    toCounter(poor);
    expect(canCounter(poor, "k")).toBe(false);
  });
});

describe("EB05-033 Nico Robin", () => {
  const R = "EB05-033";
  const lead = "ST29-001";
  const few: Table = { lead, don: { active: 4 }, hand: [`h:${C2}`] };
  /** Trashes the two cards that are due. */
  const drop = (g: Game) => choose(g, "h", "p1-deck-2");
  it("six DON!! behind, draws 3, trashes 2, and adds up to 4 rested", () => {
    const g = cast(R, few);
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2", "p1-deck-3"]);
    expect(canDecline(g)).toBe(false);
    drop(g);
    expect(sorted(trash(g, "p1"))).toEqual(["h", "p1-deck-2"]);
    howMany(g, 4);
    expect([active(g, "p1"), rested(g, "p1"), onField(g), hands(g)]).toEqual([3, 5, 8, 2]);
  });
  it("may add fewer, or none", () => {
    for (const n of [0, 1, 3]) {
      const g = cast(R, few);
      drop(g);
      howMany(g, n);
      expect(onField(g)).toBe(4 + n);
    }
  });
  it("five behind, or level, does nothing at all", () => {
    for (const t of [{ ...few, don: { active: 5 } }, { ...few, foeDon: { active: 9 } }]) {
      const g = cast(R, t);
      expect([offers(g), hand(g, "p1")]).toEqual([[], ["h"]]);
      expect(onField(g)).toBe(t.don!.active);
    }
  });
  it("under a Leader of another type does nothing at all", () => {
    const g = cast(R, { ...few, lead: "FIX-LEADER-R" });
    expect([offers(g), hand(g, "p1"), onField(g)]).toEqual([[], ["h"], 4]);
  });
  it("counts rested and given DON!! of both players", () => {
    const g = cast(R, { ...few, mine: [`m:${C2}`], don: { active: 2, rested: 1, leader: 1, on: { m: 1 } } });
    expect([offers(g), onField(g)]).toEqual([[], 5]);
    const h = cast(R, { ...few, theirs: [`f:${C2}`], foeDon: { active: 5, rested: 2, leader: 1, on: { f: 2 } } });
    expect(offers(h)).not.toEqual([]);
  });
});

describe("EB05-050 Atlas", () => {
  const good = ["a:OP10-031", "b:ST21-013", "two:OP12-055", "same:EB05-050"];
  const bad = [`x:${C2}`, "y:ST21-006", "ev:OP09-057", "s:OP07-117"];
  search("EB05-050", good, bad);
  search("EB05-050", good, bad, "trigger");
  it("[Trigger] does not play it", () => {
    const g = hit("EB05-050", { top: [`x:${C2}`] });
    trigger(g);
    finish(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([[], ["t"]]);
  });
});

describe("EB05-051 Ahiru", () => {
  const A = "EB05-051";
  const theirs = [`c1:${base}`, `c2:${C2}`, `c5:${C5}`, `c6:${C6}`, `c7:${C7}`];
  it("rests a Character up to the total of both Lives", () => {
    const g = cast(A, { mine: [`m:${base}`], theirs });
    expect(targets(g)).toEqual(["c1", "c2", "c5", "c6"]);
    take(g, "c6");
    expect(isRested(g, "p2", "c6")).toBe(true);
    expect(isRested(g, "p2", "c5")).toBe(false);
  });
  it("counts the two Lives, however they are split", () => {
    const by = (life: number, foeLife: number) => targets(cast(A, { theirs, life, foeLife }));
    expect(by(1, 1)).toEqual(["c1", "c2"]);
    expect(by(0, 2)).toEqual(["c1", "c2"]);
    expect(by(2, 0)).toEqual(["c1", "c2"]);
    expect(by(4, 3)).toHaveLength(5);
    expect(by(3, 2)).toEqual(["c1", "c2", "c5"]);
    expect(by(1, 3)).toEqual(["c1", "c2"]);
  });
  it("may rest none", () => {
    const g = cast(A, { theirs });
    decline(g);
    expect(theirs.some((s) => isRested(g, "p2", s.split(":")[0]!))).toBe(false);
  });
  it("[Trigger] enters, and counts the Lives without itself", () => {
    const g = hit(A, { theirs: LADDER });
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect(targets(g)).toEqual(["c1", "c2", "c3", "c4"]);
    take(g, "c4");
    expect([isRested(g, "p2", "c4"), life(g, "p1"), hand(g, "p1")]).toEqual([true, ["u"], []]);
  });
  it("[Trigger] may be left alone: it goes to the hand", () => {
    const g = hit(A, { theirs });
    expect(canTrigger(g)).toBe(true);
    settle(g);
    expect([hand(g, "p1"), board(g, "p1")]).toEqual([["t"], []]);
  });
});

describe("OP05-010 Nico Robin", () => {
  const R = "OP05-010";
  const theirs = ["a:OP13-094", `b:${base}`, "c:ST23-005", `d:${C2}`];
  it("K.O.s a Character of the opponent with 1000 power or less", () => {
    const g = cast(R, { mine: ["m:P-069"], theirs });
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), board(g, "p1")]).toEqual([["b", "c", "d"], ["a"], ["m", "k"]]);
  });
  it("looks at the power of the moment", () => {
    const g = set({ theirs: [`a:${C3}`, `b:${C4}`], hand: ["e:OP06-019", `k:${R}`, "l:P-017"] });
    play(g, "l");
    take(g, "a");
    expect(pw(g, "a", "p2")).toBe(3000);
    play(g, "k");
    expect([offers(g), board(g, "p2")]).toEqual([[], ["a", "b"]]);
    const low = set({ theirs: [`a:${base}`, `b:${C4}`], hand: ["l:P-017", `k:${R}`] });
    play(low, "l");
    take(low, "a");
    play(low, "k");
    expect(targets(low)).toEqual(["a"]);
  });
  it("may K.O. none", () => {
    const g = cast(R, { theirs });
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
});

describe("OP05-057 Hound Blaze", () => {
  const H = "OP05-057";
  const t: Table = { mine: [`m:${C2}`, `n:${C3}`], theirs: [`a:${C2}`, `b:${base}`, `c:${C3}`] };
  it("[Main] gives 3000 for the turn, then puts a Character of cost 2 or less under its owner's deck", () => {
    const g = cast(H, t);
    expect(targets(g)).toEqual(["m", "n", ME]);
    take(g, ME);
    expect(pw(g, ME)).toBe(8000);
    expect(targets(g)).toEqual(["a", "b", "m"]);
    take(g, "a");
    expect([board(g, "p2"), deck(g, "p2").at(-1), hand(g, "p2")]).toEqual([["b", "c"], "a", []]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Main] can put one's own under one's own deck", () => {
    const g = cast(H, t);
    take(g, "n");
    expect(pw(g, "n")).toBe(8000);
    take(g, "m");
    expect([board(g, "p1"), deck(g, "p1").at(-1)]).toEqual([["n"], "m"]);
  });
  it("[Main] each half may choose none, without stopping the other", () => {
    const g = cast(H, t);
    decline(g);
    take(g, "b");
    expect([pw(g, ME), board(g, "p2")]).toEqual([5000, ["a", "c"]]);
    const h = cast(H, t);
    take(h, "m");
    decline(h);
    expect([pw(h, "m"), board(h, "p1").length, board(h, "p2").length]).toEqual([7000, 2, 3]);
  });
  it("[Trigger] returns a Character of cost 3 or less of either player, or none", () => {
    const table = { mine: [`m:${C2}`, `o:${C4}`], theirs: [`a:${C3}`, `b:${C4}`] };
    expect(triggerTargets(hit(H, table))).toEqual(["a", "m"]);
    const g = hit(H, table);
    trigger(g);
    take(g, "a");
    expect([board(g, "p2"), hand(g, "p2"), trash(g, "p1")]).toEqual([["b"], ["a"], ["t"]]);
    const n = hit(H, table);
    trigger(n);
    decline(n);
    expect([board(n, "p2"), board(n, "p1")]).toEqual([["a", "b"], ["m", "o"]]);
  });
});

describe("OP05-061 Uso-Hachi", () => {
  const go = (don: Dons, theirs = [`a:${C4}`, `b:${C5}`, `c:${base}`]) => {
    const g = set({ mine: ["k:OP05-061", `m:${base}`], theirs, don });
    attack(g, "k", FOE);
    return g;
  };
  it("with a DON!! and 8 on the field, rests a Character of cost 4 or less", () => {
    const g = go({ active: 5, rested: 1, leader: 1, on: { k: 1 } });
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([true, false]);
  });
  it("may rest none", () => {
    const g = go({ active: 9, on: { k: 1 } });
    decline(g);
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([false, false]);
  });
  it("does nothing with 7 on the field, or without a DON!! of its own", () => {
    expect(offers(go({ active: 6, on: { k: 1 } }))).toEqual([]);
    expect(offers(go({ active: 8, on: { m: 2 } }))).toEqual([]);
  });
  it("does nothing by being played", () => {
    expect(offers(cast("OP05-061", { theirs: [`a:${base}`] }))).toEqual([]);
  });
});

describe("OP05-067 Zoro-Juurou", () => {
  const go = (life: number, active = 5) => {
    const g = set({ mine: ["k:OP05-067"], life, don: { active } });
    attack(g, "k", FOE);
    return g;
  };
  it("attacking with 3 Life cards or less, adds an active DON!!", () => {
    for (const n of [3, 1]) {
      const g = go(n);
      howMany(g, 1);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([6, 0]);
    }
  });
  it("adds nothing with 4", () => {
    const g = go(4);
    expect([offers(g), onField(g)]).toEqual([[], 5]);
  });
  it("may add none, and adds none with ten on the field", () => {
    const g = go(3);
    expect(canDecline(g)).toBe(true);
    howMany(g, 0);
    expect(onField(g)).toBe(5);
    const full = go(3, 10);
    finish(full);
    expect(onField(full)).toBe(10);
  });
  it("does it when it attacks a Character too, not when another attacks", () => {
    const g = set({ mine: ["k:OP05-067", `m:${C2}`], theirs: [`a:${base}!`], don: { active: 5 } });
    attack(g, "m", FOE);
    expect([offers(g), onField(g)]).toEqual([[], 5]);
    settle(g);
    attack(g, "k", "a");
    howMany(g, 1);
    expect(active(g, "p1")).toBe(6);
  });
});

describe("OP05-119 Monkey.D.Luffy", () => {
  const L = "OP05-119";
  const mine = [`a:${base}`, `b:${C2}`, `c:${C3}!`];
  it("for ten DON!!, puts the other Characters under the deck as one likes and takes another turn", () => {
    const g = cast(L, { mine, theirs: [`f:${base}`] });
    accept(g);
    pay(g, 10);
    expect(asksOrder(g)).toBe(true);
    order(g, 2, 0, 1);
    expect([board(g, "p1"), deck(g, "p1").slice(-3), board(g, "p2")]).toEqual([["k"], ["c", "a", "b"], ["f"]]);
    expect([onField(g), g.state.players.p1.donDeck.length]).toEqual([0, 10]);
    untilTurn(g, 12);
    expect(g.state.turnPlayerId).toBe("p1");
    expect([hands(g), active(g, "p1"), canAttack(g, "k", FOE)]).toEqual([1, 2, true]);
    untilTurn(g, 13);
    expect(g.state.turnPlayerId).toBe("p2");
    untilTurn(g, 14);
    expect(g.state.turnPlayerId).toBe("p1");
  });
  it("may be declined: nothing moves, and the opponent plays next", () => {
    const g = cast(L, { mine });
    decline(g);
    expect([board(g, "p1"), onField(g)]).toEqual([["a", "b", "c", "k"], 10]);
    untilTurn(g, 12);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("takes the turn even with no other Character", () => {
    const g = cast(L);
    accept(g);
    pay(g, 10);
    untilTurn(g, 12);
    expect(g.state.turnPlayerId).toBe("p1");
  });
  it("rests a DON!! to add an active one, once in a turn", () => {
    const t: Table = { mine: [`k:${L}`], don: { active: 2, rested: 1 } };
    const g = set(t);
    activate(g, "k");
    accept(g);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), canActivate(g, "k")]).toEqual([2, 2, false]);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
    const none = set(t);
    activate(none, "k");
    accept(none);
    howMany(none, 0);
    expect([active(none, "p1"), rested(none, "p1")]).toEqual([1, 2]);
  });
  it("cannot rest a DON!! that is not active, and can on the turn it is played", () => {
    expect(canActivate(set({ mine: [`k:${L}`], don: { rested: 3 } }), "k")).toBe(false);
    expect(canActivate(set({ mine: [`k:${L}*`], don: { active: 1 } }), "k")).toBe(true);
  });
});

describe("OP06-011 Tot Musica", () => {
  const T = "OP06-011";
  it("rests one of the Uta cards for 5000 more in the turn", () => {
    const g = set({ lead: "P-011", mine: [`k:${T}`, "u:EB03-003", `m:${C2}`] });
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual([ME, "u"].sort());
    take(g, "u");
    expect([isRested(g, "p1", "u"), pw(g, "k"), g.state.players.p1.leaderRested]).toEqual([true, 11000, false]);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(6000);
  });
  it("can rest the Leader", () => {
    const g = set({ lead: "P-011", mine: [`k:${T}`, "u:EB03-003!"] });
    activate(g, "k");
    accept(g);
    choose(g, ME);
    expect([g.state.players.p1.leaderRested, pw(g, "k")]).toEqual([true, 11000]);
  });
  it("cannot be paid without an active Uta of one's own", () => {
    expect(canActivate(set({ mine: [`k:${T}`, "u:EB03-003!", `m:${C2}`], theirs: ["f:EB03-003"] }), "k")).toBe(false);
    expect(canActivate(set({ lead: "P-011", tired: true, mine: [`k:${T}`] }), "k")).toBe(false);
  });
  it("works rested or just played", () => {
    for (const mark of ["!", "*"]) expect(canActivate(set({ mine: [`k:${T}${mark}`, "u:EB03-003"] }), "k")).toBe(true);
  });
});

describe("OP06-083 Oars", () => {
  const O = "OP06-083";
  const mine = [`k:${O}`, "l:OP06-094", `m:${C2}`, "p:ST12-005!"];
  it("cannot attack", () => {
    const g = set({ mine, theirs: [`a:${base}!`] });
    expect(canAttack(g, "k")).toBe(false);
    expect(canAttack(g, "l", FOE)).toBe(true);
  });
  it("K.O.s one of the Pirates and attacks for this turn only", () => {
    const g = set({ mine });
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["k", "l", "p"]);
    take(g, "l");
    expect([trash(g, "p1"), canAttack(g, "k", FOE), pw(g, "k")]).toEqual([["l"], true, 7000]);
    untilTurn(g, 13);
    expect(canAttack(g, "k")).toBe(false);
  });
  it("cannot be used again while its own effect is negated, and can next turn", () => {
    const g = set({ mine });
    activate(g, "k");
    accept(g);
    take(g, "l");
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("FAQ: keeps the power it was given", () => {
    const g = set({ mine, don: { active: 3, on: { k: 1 } } });
    activate(g, "k");
    accept(g);
    take(g, "l");
    expect(pw(g, "k")).toBe(8000);
  });
  it("FAQ: keeps [Banish] given before: the Life card goes to the trash without [Trigger]", () => {
    const g = set({ mine: [`k:${O}`, "l:OP06-094"], hand: ["n:OP06-101"] });
    play(g, "n");
    take(g, "k");
    activate(g, "k");
    accept(g);
    choose(g, "l");
    attack(g, "k", FOE);
    settle(g);
    expect([life(g, "p2").length, trash(g, "p2").length, hands(g, "p2")]).toEqual([2, 1, 0]);
  });
  it("FAQ: cannot attack on the turn it is played", () => {
    const g = set({ mine: [`k:${O}*`, "l:OP06-094"] });
    activate(g, "k");
    accept(g);
    choose(g, "l");
    expect(canAttack(g, "k")).toBe(false);
  });
  it("K.O.s with effect: the [On K.O.] of the one that pays works", () => {
    const g = set({ mine: [`k:${O}`, "l:EB05-043"], theirs: [`a:${C6}`] });
    activate(g, "k");
    accept(g);
    choose(g, "l");
    expect(offers(g)).not.toEqual([]);
  });
});

describe("OP08-010 Hiking Bear", () => {
  const H = "OP08-010";
  const mine = [`k:${H}`, "a:ST12-009", "f:OP08-078", "b:OP08-010", "d:OP08-009"];
  const don: Dons = { active: 3, on: { k: 1 } };
  it("with a DON!!, gives 1000 to another Animal for the turn", () => {
    const g = set({ mine, theirs: ["e:ST12-009"], don });
    activate(g, "k");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a"), pw(g, "k"), canActivate(g, "k")]).toEqual([4000, 4000, false]);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(3000);
  });
  it("does not offer an Animal Leader, and may choose none", () => {
    const g = set({ lead: "OP08-001", mine, don });
    activate(g, "k");
    expect(targets(g)).toEqual(["a", "b"]);
    decline(g);
    expect([pw(g, "a"), pw(g, "b")]).toEqual([3000, 3000]);
  });
  it("needs the DON!!", () => {
    expect(canActivate(set({ mine, don: { active: 3, on: { a: 1 } } }), "k")).toBe(false);
  });
});

/** The chosen Character of the opponent stays rested in its next Refresh Phase only. */
const freeze = (start: (theirs: string[]) => Game, most: string, over: string) => {
  const theirs = [`a:${most}!`, `b:${over}!`, `c:${base}`, `d:${base}!`];
  it("keeps a rested Character rested in the opponent's next Refresh Phase, and only in that", () => {
    const g = start(theirs);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    settle(g);
    untilTurn(g, 12);
    expect(["a", "b", "d"].map((x) => isRested(g, "p2", x))).toEqual([true, false, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("may choose none", () => {
    const g = start(theirs);
    decline(g);
    settle(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
};
const charge = (number: string, theirs: string[]) => {
  const g = set({ mine: [`k:${number}`], theirs });
  attack(g, "k", FOE);
  return g;
};

describe("OP08-023 Carrot", () => {
  describe("played", () => freeze((theirs) => cast("OP08-023", { mine: [`m:${base}!`], theirs }), C7, C8));
  describe("attacking", () => freeze((theirs) => charge("OP08-023", theirs), C7, C8));
});

describe("OP08-025 Shishilian", () => {
  freeze((theirs) => cast("OP08-025", { mine: [`m:${base}!`], theirs }), C3, C4);
  it("does nothing by attacking", () => {
    expect(offers(charge("OP08-025", [`a:${base}!`]))).toEqual([]);
  });
});

describe("OP08-051 Buckin", () => {
  const mine = ["w:EB01-023", "x:OP08-042", `m:${C2}`];
  it("played in one's turn, gives 2000 to a card of that name for the turn", () => {
    const g = cast("OP08-051", { mine, theirs: ["f:EB01-023"] });
    expect(targets(g)).toEqual(["w", "x"]);
    take(g, "w");
    expect([pw(g, "w"), pw(g, "x")]).toEqual([8000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "w")).toBe(6000);
  });
  it("may choose none", () => {
    const g = cast("OP08-051", { mine });
    decline(g);
    expect([pw(g, "w"), pw(g, "x")]).toEqual([6000, 5000]);
  });
  it("does nothing entering in the opponent's turn", () => {
    const g = enterLate("OP08-051", { mine });
    expect(targets(g).filter((x) => ["w", "x"].includes(x))).toEqual([]);
    finish(g);
    expect([pw(g, "w"), pw(g, "x")]).toEqual([6000, 5000]);
  });
});

describe("OP09-041 Soul Franky Swing Arm Boxing Solid", () => {
  const E = "OP09-041";
  const LIM = "OP09-022";
  const mine = [`a:${C2}!`, `b:${C3}!`, `c:${C4}!`, `d:${base}`];
  it("[Counter] gives 2000 in the battle, then sets up to 2 Characters active", () => {
    const g = counter(E, { lead: LIM, mine });
    expect(targets(g)).toEqual(["a", "b", "c", "d", ME]);
    take(g, ME);
    expect(defense(g)).toBe(7000);
    pick(g, "a", "c");
    finish(g);
    expect(["a", "b", "c"].map((x) => isRested(g, "p1", x))).toEqual([false, true, false]);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("[Counter] may set one or none, and works with nobody given power", () => {
    const g = counter(E, { lead: LIM, mine });
    decline(g);
    pick(g, "b");
    if (offers(g).length > 0) decline(g);
    expect(["a", "b", "c"].map((x) => isRested(g, "p1", x))).toEqual([true, false, true]);
    expect(defense(g)).toBe(5000);
    const n = counter(E, { lead: LIM, mine });
    take(n, ME);
    decline(n);
    expect(["a", "b", "c"].map((x) => isRested(n, "p1", x))).toEqual([true, true, true]);
  });
  it("[Counter] sets nothing with one rested Character, or under another Leader", () => {
    for (const t of [{ lead: LIM, mine: [`a:${C2}!`, `d:${base}`] }, { mine }] as Table[]) {
      const g = counter(E, t);
      take(g, ME);
      expect([offers(g), defense(g), isRested(g, "p1", "a")]).toEqual([[], 7000, true]);
    }
  });
  it("[Counter] works with exactly two, and the ones set active cannot block any more", () => {
    const g = counter(E, { lead: LIM, mine: ["a:ST21-007!", `b:${C3}!`] });
    take(g, ME);
    pick(g, "a", "b");
    finish(g);
    expect([isRested(g, "p1", "a"), isRested(g, "p1", "b"), canBlock(g, "a")]).toEqual([false, false, false]);
  });
  it("[Counter] counts the Character that has just blocked", () => {
    const g = set({ turn: "p2", lead: LIM, mine: ["w:ST21-007", `b:${C3}!`], hand: [`k:${E}`] });
    attack(g, FOE, ME);
    block(g, "w");
    toCounter(g);
    counterEvent(g, "k");
    take(g, "w");
    expect(defense(g)).toBe(4000);
    pick(g, "w", "b");
    finish(g);
    expect([isRested(g, "p1", "w"), isRested(g, "p1", "b")]).toEqual([false, false]);
  });
  it("[Trigger] rests a Character of cost 4 or less of the opponent, or none", () => {
    const t = { mine: [`m:${base}`], theirs: [`a:${C4}`, `b:${C5}`, `c:${base}`] };
    expect(triggerTargets(hit(E, t))).toEqual(["a", "c"]);
    const g = hit(E, t);
    trigger(g);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c")]).toEqual([true, false]);
    const n = hit(E, t);
    trigger(n);
    decline(n);
    expect(isRested(n, "p2", "a")).toBe(false);
  });
});

describe("OP09-048 Dracule Mihawk", () => {
  const M = "OP09-048";
  it("played, draws 2 and must trash 1", () => {
    const g = cast(M, { hand: [`h:${C2}`] });
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["p1-deck-1", "p1-deck-2"], ["h"]]);
  });
  it("blocks when active, taking the attack on itself", () => {
    expect(blocks("k", { mine: [`k:${M}!`] })).toBe(false);
    const g = set({ turn: "p2", mine: [`k:${M}`] });
    attack(g, FOE, ME);
    block(g, "k");
    expect(isRested(g, "p1", "k")).toBe(true);
    settle(g);
    expect([life(g, "p1").length, board(g, "p1"), offers(g)]).toEqual([3, ["k"], []]);
  });
});

describe("OP09-057 Cross Guild", () => {
  const good = ["a:OP09-055", "b:OP09-054", "same:OP09-057", "stage:OP09-060", "four:OP12-049"];
  const bad = [`x:${C2}`, `y:${C5}`, "z:ST29-006"];
  search("OP09-057", good, bad);
  search("OP09-057", good, bad, "trigger");
});

describe("OP09-069 Trafalgar Law", () => {
  search("OP09-069", [`a:${C2}`, "b:P-088", "ev:EB01-050", "sun:EB02-009", "h:OP13-035"], ["x:P-015", "y:OP09-069", `z:${C3}`, "ev1:OP18-039", "m:EB01-011"]);
});

describe("OP09-115 Ice Block Partisan", () => {
  const E = "OP09-115";
  const theirs = ["a:OP07-104", "b:OP07-103", "c:ST28-003", `d:${C3}`, `e:${base}`];
  it("[Main] K.O.s a Character of cost 3 or less with a [Trigger]", () => {
    const g = cast(E, { mine: ["m:OP07-103"], theirs });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["b", "c", "d", "e"], ["a"]]);
  });
  it("[Main] may K.O. none", () => {
    const g = cast(E, { theirs });
    decline(g);
    expect(board(g, "p2")).toHaveLength(5);
  });
  it("FAQ: a Character whose effect is negated has no [Trigger]", () => {
    const g = set({ theirs, hand: ["n:OP14-096", `k:${E}`] });
    play(g, "n");
    accept(g);
    take(g, "a");
    play(g, "k");
    expect(targets(g)).toEqual(["b"]);
  });
  it("[Trigger] draws 1", () => {
    const g = hit(E);
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["p1-deck-1"], ["t"]]);
  });
});

describe("OP10-052 Bartolomeo", () => {
  const B = "OP10-052";
  const t: Table = { mine: [`m:${base}`, `n:${C2}`], theirs: [`a:${base}`, `b:${C2}`] };
  it("played, puts a Character of cost 1 or less of either player under the owner's deck", () => {
    const g = cast(B, t);
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect([board(g, "p2"), deck(g, "p2").at(-1)]).toEqual([["b"], "a"]);
    const own = cast(B, t);
    take(own, "m");
    expect([board(own, "p1"), deck(own, "p1").at(-1)]).toEqual([["n", "k"], "m"]);
  });
  it("may choose none", () => {
    const g = cast(B, t);
    decline(g);
    expect([board(g, "p2").length, board(g, "p1").length]).toEqual([2, 3]);
  });
  it("blocks when active", () => {
    expect(blocks("k", { mine: [`k:${B}`] })).toBe(true);
    expect(blocks("k", { mine: [`k:${B}!`] })).toBe(false);
  });
});

describe("OP11-029 Charlotte Praline", () => {
  const P = "OP11-029";
  const t: Table = { mine: [`m:${base}`], theirs: [`a:${base}`, `b:${C2}`, "c:EB01-005"] };
  it("played, rests a Character of cost 1 or less of the opponent", () => {
    const g = cast(P, t);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(["a", "b", "c"].map((x) => isRested(g, "p2", x))).toEqual([true, false, false]);
  });
  it("may rest none", () => {
    const g = cast(P, t);
    decline(g);
    expect(["a", "c"].map((x) => isRested(g, "p2", x))).toEqual([false, false]);
  });
  it("blocks when active", () => {
    expect(blocks("k", { mine: [`k:${P}`] })).toBe(true);
    expect(blocks("k", { mine: [`k:${P}!`] })).toBe(false);
  });
});

describe("OP11-115 You're Just Not My Type!", () => {
  const E = "OP11-115";
  it("[Counter] under that Leader, gives 4000 to the Leader or a Character in the battle", () => {
    const t: Table = { lead: "OP11-022", mine: [`m:${base}!`] };
    const g = counter(E, t);
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
    const c = counter(E, t, "m");
    take(c, "m");
    expect(defense(c)).toBe(6000);
    settle(c);
    expect([board(c, "p1"), pw(c, "m")]).toEqual([["m"], 2000]);
    const n = counter(E, t);
    decline(n);
    expect(defense(n)).toBe(5000);
  });
  it("[Counter] gives nothing under another Leader", () => {
    const g = set({ turn: "p2", mine: ["s:EB01-057"], hand: [`k:${E}`] });
    attack(g, FOE, ME);
    toCounter(g);
    if (canCounter(g, "k")) counterEvent(g, "k");
    expect([offers(g), defense(g)]).toEqual([[], 5000]);
  });
  it("[Trigger] K.O.s a Character of cost 2 or less of the opponent, or none", () => {
    const t: Table = { mine: [`m:${base}`], theirs: [`a:${C2}`, `b:${C3}`, `c:${base}`] };
    expect(triggerTargets(hit(E, t))).toEqual(["a", "c"]);
    const g = hit(E, t);
    trigger(g);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["b", "c"], ["a"]]);
    const n = hit(E, t);
    trigger(n);
    decline(n);
    expect(board(n, "p2")).toHaveLength(3);
  });
});

describe("OP12-016 To Never Doubt--That Is Power!", () => {
  const E = "OP12-016";
  const theirs = ["w:ST21-007", `a:${base}!`];
  /** Pays with this card and leaves the main phase open. */
  const give = (to: string, t: Table = {}) => {
    const g = cast(E, { theirs, ...t });
    accept(g);
    pick(g, to);
    howMany(g, 2);
    return g;
  };
  const mayBlock = (g: Game, by: string, at = FOE) => {
    attack(g, by, at);
    return canBlock(g, "w");
  };
  it("[Main] gives 2 active DON!! to that Leader, whose attacks cannot be blocked this turn", () => {
    const g = give(ME, { lead: RAY, mine: [`m:${C3}`], don: { active: 3, rested: 1 } });
    expect([given(g, ME), active(g, "p1"), rested(g, "p1"), pw(g, ME)]).toEqual([2, 1, 1, 7000]);
    expect(mayBlock(g, ME)).toBe(false);
    settle(g);
    expect(mayBlock(g, "m")).toBe(true);
  });
  it("[Main] FAQ: can give them to a Character of that name; the Leader's attacks are then blocked", () => {
    const t = { lead: RAY, mine: [`r:${RAYC}`, `m:${C3}`] };
    const g = give("r", t);
    expect([given(g, "r"), given(g, ME), active(g, "p1")]).toEqual([2, 0, 8]);
    expect(mayBlock(g, ME)).toBe(true);
    settle(g);
    expect(mayBlock(g, "r")).toBe(false);
    expect(mayBlock(give("r", t), "r", "a")).toBe(false);
  });
  it("[Main] asks which of the two of that name takes the DON!!", () => {
    const g = cast(E, { lead: RAY, mine: [`r:${RAYC}`, `m:${C3}`], theirs });
    accept(g);
    expect(targets(g)).toEqual([ME, "r"].sort());
  });
  it("[Main] lasts this turn only", () => {
    const g = give(ME, { lead: RAY });
    untilTurn(g, 13);
    expect(mayBlock(g, ME)).toBe(true);
  });
  it("[Main] does nothing with 1 active DON!!, none, or without that card", () => {
    for (const t of [{ lead: RAY, don: { active: 1, rested: 4 } }, { lead: RAY, don: { rested: 4 } }, { mine: [`m:${C3}`] }] as Table[]) {
      const g = set({ ...t, theirs, hand: [`k:${E}`] });
      force(g, "k");
      finish(g);
      expect([given(g, ME), mayBlock(g, ME)]).toEqual([0, true]);
    }
  });
  it("[Counter] gives 2000 to a Character or to that Leader, in this battle", () => {
    const g = counter(E, { lead: RAY, mine: [`m:${C3}!`], don: {} });
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
    const other = counter(E, { mine: [`m:${C3}!`, `r:${RAYC}`] });
    expect(targets(other)).toEqual(["m", "r"]);
    decline(other);
    expect(defense(other)).toBe(5000);
  });
});

describe("OP12-018 Color of the Supreme King Haki", () => {
  const E = "OP12-018";
  const t: Table = { lead: RAY, mine: [`m:${C3}!`], theirs: [`a:${C2}`, `b:${C3}!`], don: { active: 2, rested: 1 } };
  const powers = (g: Game) => [pw(g, FOE, "p2"), pw(g, "a", "p2"), pw(g, "b", "p2")];
  it("gives 2000 in the battle; for a rested DON!!, the opponent's Leader and Characters lose 1000 this turn", () => {
    const g = counter(E, t);
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    accept(g);
    expect([active(g, "p1"), rested(g, "p1"), defense(g)]).toEqual([1, 2, 7000]);
    expect(powers(g)).toEqual([4000, 3000, 4000]);
    expect(pw(g, "m")).toBe(5000);
    settle(g);
    expect([powers(g), pw(g, ME), life(g, "p1").length]).toEqual([[4000, 3000, 4000], 5000, 3]);
    untilTurn(g, 13);
    expect(powers(g)).toEqual([5000, 4000, 5000]);
  });
  it("the second part may be declined, and costs nothing then", () => {
    const g = counter(E, t);
    take(g, "m");
    decline(g);
    expect([active(g, "p1"), rested(g, "p1"), pw(g, "m"), powers(g)]).toEqual([2, 1, 7000, [5000, 4000, 5000]]);
  });
  it("the second part works with nobody given power", () => {
    const g = counter(E, t);
    decline(g);
    accept(g);
    expect([active(g, "p1"), powers(g), defense(g)]).toEqual([1, [4000, 3000, 4000], 5000]);
  });
  it("FAQ: can be used without an active DON!!, for the first part only", () => {
    const g = counter(E, { ...t, don: { rested: 3 } });
    take(g, ME);
    finish(g);
    expect([defense(g), rested(g, "p1"), powers(g)]).toEqual([7000, 3, [5000, 4000, 5000]]);
  });
  it("does not help another Leader", () => {
    const g = counter(E, { mine: [`m:${C3}!`] });
    expect(targets(g)).toEqual(["m"]);
  });
});
