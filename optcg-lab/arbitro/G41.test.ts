// Referee tests, group G41: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canDecline, canPlay, canTrigger, cards, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
/** Attack that ends with nobody defending, [Trigger] included. */
const beat = (g: Game, a: string, b: string) => {
  attack(g, a, b);
  settle(g);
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
/** Takes the first order offered for the bottom of the deck, when it is asked. */
const anyOrder = (g: Game) => {
  const o = offers(g).find((x) => x.startsWith("order:"));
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
const BLOW = "OP18-115"; // Event cost 4: K.O. a Character of cost 5 or less
const PARRY = "EB01-010"; // Counter Event: K.O. a Character with 6000 base power or less
/** Chooses, among these cards, the ones on offer. */
const pick = (g: Game, ...list: string[]) => {
  for (const id of list) if (offers(g).includes(id)) take(g, id);
};
/** p2's turn: it plays an Event of cost 4 that K.O.s this Character. */
const blast = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`blow:${BLOW}`] });
  play(g, "blow");
  if (offers(g).includes(id)) take(g, id);
  return g;
};
/** p1's own turn: p2 answers an attack by K.O.ing this Character. */
const parry = (id: string, t: Table = {}, event = PARRY) => {
  const g = set({ ...t, foeHand: [`parry:${event}`] });
  attack(g, ME, FOE);
  toCounter(g);
  counterEvent(g, "parry");
  if (offers(g).includes(id)) take(g, id);
  return g;
};
const stay = (g: Game, id: string, p: PlayerId = "p1") => board(g, p).includes(id);

/** The order question for the bottom of the deck: answered as offered, and checked to be asked. */
const asksOrder = (g: Game) => offers(g).some((x) => x.startsWith("order:"));
/** Applies the replacement on offer, or lets it happen. */
const isSave = (a: LegalAction) => a.type === "resolve-effect" && a.optionId.startsWith("replace");
const canSave = (g: Game) => g.legalActions(g.player).some(isSave);
const save = (g: Game) => g.play(isSave);
const fall = (g: Game) => g.play((a) => a.type === "resolve-effect" && !isSave(a));
/** Says yes to a "DON!! −N" and pays it. */
const spend = (g: Game, n = 1) => {
  accept(g);
  pay(g, n);
};
const onField = (g: Game, p: PlayerId = "p1") => {
  const s = g.state.players[p];
  return s.activeDon.length + s.restedDon.length + s.leaderAttachedDon.length + s.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0);
};
const given = (g: Game, id: string) => (id === ME ? g.state.players.p1.leaderAttachedDon.length : (g.state.players.p1.board.find((c) => c.instanceId === id)!.attachedDon?.length ?? 0));
/** p2 attacks p1's Leader: can this Character block? */
const blocks = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return canBlock(g, id);
};
/** Nothing may change when the engine still offers an activation that cannot do anything. */
const tryActivate = (g: Game, id: string) => {
  if (!canActivate(g, id)) return;
  activate(g, id);
  accept(g);
  finish(g);
};

const CROC = "OP14-079"; // Leader whose type includes Baroque Works
const LAWS = "ST10-001"; // Leader Trafalgar Law
const NOVA = "OP12-020"; // Supernovas Leader
const LAW4 = "P-088"; // Trafalgar Law, cost 4, power 5000
const GUARD = "ST21-007"; // cost 2 with [Blocker]
const BOUNCE = "OP09-058"; // Event cost 2: returns a Character of cost 6 or less

describe("OP12-069 Crocodile", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", lead: CROC, mine: ["k:OP12-069", `m:${C3}!`], theirs: [`a:${C3}`, `b:${C4}`], don: { active: 2, rested: 1 }, ...t });
    attack(g, FOE, ME);
    return g;
  };
  it("pays one DON!! for 2000 on any of our cards during the battle", () => {
    const g = go();
    spend(g);
    expect([targets(g), onField(g)]).toEqual([["k", "m", ME], 2]);
    take(g, ME);
    expect([defense(g), pw(g, "m")]).toEqual([7000, 5000]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("can also strengthen a Character, attacked or not", () => {
    const g = go();
    spend(g);
    take(g, "m");
    expect([pw(g, "m"), defense(g)]).toEqual([7000, 5000]);
    settle(g);
    expect(pw(g, "m")).toBe(5000);
  });
  it("answers an attack on a Character too", () => {
    const g = set({ turn: "p2", lead: CROC, mine: ["k:OP12-069", `m:${C3}!`] });
    attack(g, FOE, "m");
    spend(g);
    take(g, "m");
    expect(defense(g)).toBe(7000);
  });
  it("works once per turn, and again after a refusal", () => {
    const g = go();
    decline(g);
    settle(g);
    attack(g, "a", ME);
    spend(g);
    take(g, ME);
    settle(g);
    attack(g, "b", ME);
    expect([offers(g), onField(g)]).toEqual([[], 2]);
  });
  it("may choose nobody after paying", () => {
    const g = go();
    spend(g);
    decline(g);
    expect([defense(g), onField(g)]).toEqual([5000, 2]);
  });
  it("gives nothing under a Leader of another type", () => {
    const g = go({ lead: NOVA });
    spend(g);
    expect(targets(g).filter((x) => ["k", "m", ME].includes(x))).toEqual([]);
    finish(g);
    expect(defense(g)).toBe(5000);
  });
  it("can still be paid under that Leader, for nothing", () => {
    const g = go({ lead: NOVA });
    spend(g);
    finish(g);
    expect([onField(g), defense(g)]).toEqual([2, 5000]);
  });
  it("needs a DON!! to return, and an opposing attack", () => {
    expect(offers(go({ don: {} }))).toEqual([]);
    const g = set({ lead: CROC, mine: ["k:OP12-069"] });
    attack(g, "k", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP12-073 Trafalgar Law", () => {
  const go = (mine: number, theirs: number, t: Table = {}) => {
    const g = set({ hand: ["k:OP12-073"], mine: ["r:OP12-108", `l:${LAW4}`, `x:${C3}`], theirs: ["e:OP12-108"], don: { active: mine }, foeDon: { active: theirs }, ...t });
    play(g, "k");
    return g;
  };
  const powers = (g: Game) => ["k", "r", "l", "x", ME].map((i) => pw(g, i));
  it("with as many DON!! as the opponent, adds one active and strengthens the named Characters", () => {
    const g = go(7, 7, { lead: LAWS });
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), powers(g), pw(g, "e", "p2")]).toEqual([1, 7, [9000, 3000, 6000, 5000, 5000], 2000]);
  });
  it("may add none and still strengthens", () => {
    const g = go(7, 9);
    howMany(g, 0);
    expect([onField(g), powers(g)]).toEqual([7, [9000, 3000, 6000, 5000, 5000]]);
  });
  it("keeps the power for the whole opposing turn, not after", () => {
    const g = go(7, 8);
    howMany(g, 1);
    untilTurn(g, 12);
    expect(powers(g)).toEqual([9000, 3000, 6000, 5000, 5000]);
    untilTurn(g, 13);
    expect(powers(g)).toEqual([8000, 2000, 5000, 5000, 5000]);
  });
  it("does nothing at all with one DON!! more than the opponent", () => {
    const g = go(8, 7);
    expect([offers(g), onField(g), powers(g)]).toEqual([[], 8, [8000, 2000, 5000, 5000, 5000]]);
  });
  it("counts the given DON!! too", () => {
    const g = go(6, 6, { don: { active: 7, leader: 1 }, foeDon: { active: 7 } });
    expect([offers(g), onField(g), pw(g, "k")]).toEqual([[], 8, 8000]);
    const h = go(6, 6, { don: { active: 7, leader: 1 }, foeDon: { active: 7, leader: 1 } });
    howMany(h, 1);
    expect([onField(h), pw(h, "k")]).toEqual([9, 9000]);
  });
  it("strengthens even with an empty DON!! deck", () => {
    const g = go(10, 10);
    finish(g);
    expect([onField(g), pw(g, "k"), pw(g, "l")]).toEqual([10, 9000, 6000]);
  });
});

describe("OP12-075 Ms. All Sunday", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP12-075"], theirs: [`a:${C3}`, `b:${C4}`, `c:${base}`], foeDon: { active: 6 }, ...t });
    play(g, "k");
    return g;
  };
  it("K.O.s an opposing Character of cost 3 or less, then the opponent may add a DON!!", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), g.player]).toEqual([["b", "c"], ["a"], "p2"]);
    accept(g);
    howMany(g, 1);
    expect([active(g, "p2"), rested(g, "p2"), g.player, offers(g)]).toEqual([7, 0, "p1", []]);
  });
  it("lets the opponent refuse the DON!!", () => {
    const g = go();
    take(g, "c");
    decline(g);
    finish(g);
    expect([onField(g, "p2"), g.player]).toEqual([6, "p1"]);
  });
  it("still offers the DON!! when nobody is K.O.'d", () => {
    const g = go();
    decline(g);
    expect([board(g, "p2"), g.player]).toEqual([["a", "b", "c"], "p2"]);
    accept(g);
    howMany(g, 1);
    expect([active(g, "p2"), onField(g)]).toEqual([7, 10]);
  });
  it("cannot give a DON!! that the opponent does not have", () => {
    const g = go({ foeDon: { active: 10 } });
    take(g, "a");
    finish(g);
    expect([onField(g, "p2"), g.player]).toEqual([10, "p1"]);
  });
  it("[Trigger]: is played for one DON!!, with its effect", () => {
    const g = hit("OP12-075", { theirs: [`a:${C3}`], don: { active: 3 } });
    trigger(g);
    spend(g);
    expect([board(g, "p1"), onField(g), targets(g)]).toEqual([["t"], 2, ["a"]]);
    take(g, "a");
    expect(board(g, "p2")).toEqual([]);
  });
  it("[Trigger]: is not played without a DON!!", () => {
    const g = hit("OP12-075", { don: {} });
    if (canTrigger(g)) trigger(g);
    settle(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP12-077 The \"Extinguishes All Sound Created by Your Influence\" Technique", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: LAWS, hand: ["e:OP12-077"], mine: [`l:${LAW4}`, `m:${C3}`], theirs: [`w:${GUARD}`], ...t });
    play(g, "e");
    return g;
  };
  it("gives 2000 to a chosen card of that name, which then cannot be blocked", () => {
    const g = go();
    expect(targets(g).filter((x) => x !== ME)).toEqual(["l"]);
    take(g, "l");
    expect([pw(g, "l"), pw(g, ME), offers(g)]).toEqual([7000, 5000, []]);
    attack(g, "l", FOE);
    expect(canBlock(g, "w")).toBe(false);
    settle(g);
    expect(life(g, "p2")).toHaveLength(2);
    attack(g, ME, FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("can choose the Leader", () => {
    const g = go();
    take(g, ME);
    attack(g, ME, FOE);
    expect([pw(g, ME), canBlock(g, "w")]).toEqual([7000, false]);
    settle(g);
    attack(g, "l", FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("ends with the turn", () => {
    const g = go();
    take(g, "l");
    untilTurn(g, 13);
    expect(pw(g, "l")).toBe(5000);
    attack(g, "l", FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("may choose nothing, and asks nothing without that name", () => {
    const g = go();
    decline(g);
    expect([pw(g, "l"), pw(g, ME)]).toEqual([5000, 5000]);
    attack(g, "l", FOE);
    expect(canBlock(g, "w")).toBe(true);
    expect(offers(go({ lead: NOVA, mine: [`m:${C3}`], theirs: [`l:${LAW4}`] }))).toEqual([]);
  });
  it("[Trigger]: draws a card", () => {
    const g = hit("OP12-077");
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["p1-deck-1"], ["t"]]);
  });
});

describe("OP12-084 Emporio.Ivankov", () => {
  it("trashes three cards from our deck under a Revolutionary Army Leader", () => {
    const g = set({ lead: "OP05-002", hand: ["k:OP12-084"] });
    play(g, "k");
    expect([trash(g, "p1"), deck(g, "p1").length, deck(g, "p2").length]).toEqual([["p1-deck-1", "p1-deck-2", "p1-deck-3"], 17, 20]);
  });
  it("trashes nothing under another Leader", () => {
    const g = set({ lead: NOVA, hand: ["k:OP12-084"] });
    play(g, "k");
    expect([trash(g, "p1"), offers(g)]).toEqual([[], []]);
  });
  it("blocks when active, and takes the attack", () => {
    const g = set({ turn: "p2", mine: ["k:OP12-084"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
    block(g, "k");
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
    expect(blocks("k", { mine: ["k:OP12-084!"] })).toBe(false);
  });
});

describe("OP12-091 Poker", () => {
  const four = ["t1:FIX-001", `t2:${C3}`, `t3:${C4}`, `t4:${C5}`];
  const go = (t: Table = {}) => set({ mine: ["k:OP12-091", "s:EB01-025", "z:OP11-087", `x:${C3}`], trash: four, ...t });
  const cost3 = (g: Game, ...list: string[]) => {
    activate(g, "k");
    accept(g);
    pick(g, ...list);
  };
  it("puts three chosen cards under the deck, in the order we name them, and strengthens two of its type", () => {
    const g = go();
    cost3(g, "t4", "t1", "t3");
    expect([deck(g, "p1").slice(-3), deck(g, "p1").length, trash(g, "p1"), targets(g)]).toEqual([["t4", "t1", "t3"], 23, ["t2"], ["k", "s", "z"]]);
    take(g, "k");
    take(g, "z");
    expect([pw(g, "k"), pw(g, "s"), pw(g, "z"), pw(g, "x"), offers(g)]).toEqual([6000, 5000, 8000, 5000, []]);
    untilTurn(g, 12);
    expect([pw(g, "k"), pw(g, "z")]).toEqual([4000, 6000]);
  });
  it("may strengthen one or none", () => {
    const g = go();
    cost3(g, "t1", "t2", "t3");
    anyOrder(g);
    take(g, "s");
    decline(g);
    expect([pw(g, "k"), pw(g, "s"), pw(g, "z")]).toEqual([4000, 7000, 6000]);
    const h = go();
    cost3(h, "t1", "t2", "t3");
    anyOrder(h);
    decline(h);
    expect([pw(h, "k"), pw(h, "s"), trash(h, "p1")]).toEqual([4000, 5000, ["t4"]]);
  });
  it("works once per turn", () => {
    const g = go({ trash: [...four, "t5:FIX-001", "t6:FIX-001", "t7:FIX-001"] });
    cost3(g, "t1", "t2", "t3");
    finish(g);
    expect([trash(g, "p1").length, canActivate(g, "k")]).toEqual([4, false]);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("needs three cards in the trash", () => {
    expect(canActivate(go({ trash: four.slice(0, 2) }), "k")).toBe(false);
    expect(canActivate(go({ trash: four.slice(0, 3) }), "k")).toBe(true);
  });
  it("can be used when rested", () => {
    expect(canActivate(go({ mine: ["k:OP12-091!"] }), "k")).toBe(true);
  });
});

describe("OP12-096 Ursa Shock", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP12-096"], mine: [`m:${C7}`], theirs: [`a:${C4}`, `b:${C5}`, `c:${C6}`, `d:${C7}`], ...t });
    play(g, "e");
    return g;
  };
  it("K.O.s an opposing Character of cost 4 or less", () => {
    const g = go();
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([trash(g, "p2"), offers(g)]).toEqual([["a"], []]);
  });
  it("with a Character of cost 8, reaches cost 6 instead, still for one card", () => {
    const g = go({ mine: [`m:${C8}`] });
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "c");
    expect([board(g, "p2"), offers(g)]).toEqual([["a", "b", "d"], []]);
    const h = go({ mine: [`m:${C8}`] });
    take(h, "a");
    expect([board(h, "p2"), offers(h)]).toEqual([["b", "c", "d"], []]);
  });
  it("does not count an opposing Character of cost 8", () => {
    expect(targets(go({ theirs: [`a:${C4}`, `c:${C6}`, `z:${C8}`] }))).toEqual(["a"]);
  });
  it("may K.O. nobody", () => {
    const g = go({ mine: [`m:${C8}`] });
    decline(g);
    finish(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it("[Trigger]: draws one, then trashes the next card of the deck", () => {
    const g = hit("OP12-096");
    trigger(g);
    expect([hand(g, "p1"), sorted(trash(g, "p1")), deck(g, "p1").length]).toEqual([["p1-deck-1"], ["p1-deck-2", "t"], 18]);
  });
});

describe("OP12-101 Jewelry Bonney", () => {
  const go = (t: Table = {}) => set({ lead: NOVA, mine: ["k:OP12-101*", `n:OP10-101`], ...t });
  it("rests, even just played, to give the Leader 1000 through the opposing turn", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect([isRested(g, "p1", "k"), pw(g, ME), pw(g, "n"), canActivate(g, "k")]).toEqual([true, 6000, 7000, false]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("gives nothing to a Leader of another type", () => {
    const g = go({ lead: CROC });
    tryActivate(g, "k");
    expect(pw(g, ME)).toBe(5000);
  });
  it("can still rest under that Leader, for nothing", () => {
    expect(canActivate(go({ lead: CROC }), "k")).toBe(true);
  });
  it("cannot be used when rested", () => {
    expect(canActivate(go({ mine: ["k:OP12-101!"] }), "k")).toBe(false);
  });
  it("[Trigger]: is played under a Supernovas Leader only", () => {
    const g = hit("OP12-101", { lead: NOVA });
    trigger(g);
    expect([board(g, "p1"), hand(g, "p1"), isRested(g, "p1", "t")]).toEqual([["t"], [], false]);
    const h = hit("OP12-101", { lead: CROC });
    if (canTrigger(h)) trigger(h);
    settle(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP12-105 Trafalgar Lammy", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: LAWS, hand: ["k:OP12-105"], mine: [`l:${LAW4}`, `m:${C3}`], theirs: [`f:${LAW4}`], ...t });
    play(g, "k");
    return g;
  };
  it("gives 2000 to one of our cards of that name for the turn", () => {
    const g = go();
    expect(targets(g)).toEqual(["l", ME]);
    take(g, ME);
    expect([pw(g, ME), pw(g, "l"), offers(g)]).toEqual([7000, 5000, []]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
    const h = go();
    take(h, "l");
    expect([pw(h, ME), pw(h, "l")]).toEqual([5000, 7000]);
  });
  it("may choose none", () => {
    const g = go();
    decline(g);
    expect([pw(g, ME), pw(g, "l")]).toEqual([5000, 5000]);
  });
  it("asks nothing without that name", () => {
    expect(offers(go({ lead: NOVA, mine: [`m:${C3}`] }))).toEqual([]);
  });
  it("does nothing when played in the opposing turn", () => {
    const g = hit("OP09-107", { lead: LAWS, hand: ["k:OP12-105"], mine: [`l:${LAW4}`] });
    trigger(g);
    pick(g, "k");
    expect([board(g, "p1"), offers(g), pw(g, "l"), pw(g, ME)]).toEqual([["l", "k"], [], 5000, 5000]);
  });
});

describe("OP12-106 Trafalgar Law", () => {
  it("blocks when active, and takes the attack", () => {
    const g = set({ turn: "p2", mine: ["k:OP12-106"] });
    attack(g, FOE, ME);
    block(g, "k");
    settle(g);
    expect([isRested(g, "p1", "k"), life(g, "p1").length]).toEqual([true, 3]);
  });
  it("cannot block when rested", () => {
    expect(blocks("k", { mine: ["k:OP12-106!"] })).toBe(false);
  });
});

describe("OP12-107 Donquixote Doflamingo", () => {
  const rush = (n: number) => {
    const g = set({ hand: ["k:OP12-107"], life: n });
    play(g, "k");
    return canAttack(g, "k", FOE);
  };
  it("attacks at once with two Life cards or less", () => {
    expect([rush(0), rush(2), rush(3)]).toEqual([true, true, false]);
  });
  const fall2 = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP12-107!"], theirs: [`a:${C8}`], ...t });
    strike(g, "a", "k");
    return g;
  };
  it("K.O.'d in battle in the opposing turn, adds the top card of the deck to the top of the Life", () => {
    const g = fall2();
    accept(g);
    howMany(g, 1);
    expect([trash(g, "p1"), life(g, "p1"), deck(g, "p1")[0]]).toEqual([["k"], ["p1-deck-1", "p1-life-1", "p1-life-2", "p1-life-3"], "p1-deck-2"]);
  });
  it("does it when an effect K.O.s it too", () => {
    const g = set({ turn: "p2", mine: ["k:OP12-107"], foeHand: ["blow:OP10-019"] });
    play(g, "blow");
    accept(g);
    pick(g, "k");
    accept(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 4]);
  });
  it("may add none", () => {
    const g = fall2();
    decline(g);
    expect([life(g, "p1").length, deck(g, "p1").length]).toEqual([3, 20]);
  });
  it("adds nothing when K.O.'d in our own turn", () => {
    const g = set({ mine: ["k:OP12-107", "h:OP05-087"], don: { on: { h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    pick(g, "k");
    expect([trash(g, "p1"), offers(g), life(g, "p1").length]).toEqual([["k"], [], 3]);
  });
});

describe("OP12-116 We'll Ring the Bell Waiting for You!!", () => {
  const five = ["a:OP06-105", "b:OP15-111", "c:OP08-116", "d:OP12-103", `e5:${C3}`];
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP12-116"], top: [...five, "sixth:OP06-105"], ...t });
    play(g, "e");
    return g;
  };
  it("takes two among the named one and the Characters of the type, and orders the rest", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b", "d"]);
    take(g, "a");
    take(g, "b");
    expect([sorted(hand(g, "p1")), asksOrder(g)]).toEqual([["a", "b"], true]);
    order(g, 2, 0, 1);
    expect([deck(g, "p1").slice(-3), deck(g, "p1")[0], trash(g, "p1"), offers(g)]).toEqual([["e5", "c", "d"], "sixth", ["e"], []]);
  });
  it("can take two of the type, or only one", () => {
    const g = go();
    take(g, "a");
    take(g, "d");
    anyOrder(g);
    expect(sorted(hand(g, "p1"))).toEqual(["a", "d"]);
    const h = go();
    take(h, "b");
    decline(h);
    anyOrder(h);
    expect([hand(h, "p1"), sorted(deck(h, "p1").slice(-4))]).toEqual([["b"], ["a", "c", "d", "e5"]]);
  });
  it("may take nothing", () => {
    const g = go();
    decline(g);
    anyOrder(g);
    expect([hand(g, "p1"), sorted(deck(g, "p1").slice(-5)), deck(g, "p1")[0]]).toEqual([[], ["a", "b", "c", "d", "e5"], "sixth"]);
  });
  it("[Trigger]: draws a card", () => {
    const g = hit("OP12-116");
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["p1-deck-1"], ["t"]]);
  });
});

describe("OP12-117 Slam Gibson", () => {
  const TEN = "P-041"; // cost 10
  const NINE = "OP14-112"; // cost 9
  const go = (t: Table = {}) => {
    const g = set({ lead: NOVA, hand: ["e:OP12-117"], mine: [`m:${C3}`], theirs: [`a:${NINE}`, `b:${TEN}`], ...t });
    play(g, "e");
    return g;
  };
  it("rests five DON!! and puts an opposing Character on top of its owner's Life, face-down", () => {
    const g = go();
    accept(g);
    expect([rested(g, "p1"), targets(g)]).toEqual([6, ["a", "m"]]);
    take(g, "a");
    take(g, "top");
    const pile = g.state.players.p2.life;
    expect([board(g, "p2"), pile.length, pile[0]!.cardNumber, Boolean((pile[0] as { faceUp?: boolean }).faceUp), life(g, "p1").length]).toEqual([["b"], 4, NINE, false, 3]);
  });
  it("can put one of ours at the bottom of our Life", () => {
    const g = go();
    accept(g);
    take(g, "m");
    take(g, "bottom");
    const pile = g.state.players.p1.life;
    expect([board(g, "p1"), pile.length, pile[3]!.cardNumber, life(g, "p2").length]).toEqual([[], 4, C3, 3]);
  });
  it("may move nobody, or not pay", () => {
    const g = go();
    accept(g);
    decline(g);
    pick(g, "top");
    expect([rested(g, "p1"), board(g, "p2").length, board(g, "p1").length]).toEqual([6, 2, 1]);
    const h = go();
    decline(h);
    expect([rested(h, "p1"), board(h, "p2").length, offers(h)]).toEqual([1, 2, []]);
  });
  it("moves nobody under another Leader, or with too few DON!!", () => {
    const g = go({ lead: CROC });
    accept(g);
    finish(g);
    expect([board(g, "p2").length, board(g, "p1").length]).toEqual([2, 1]);
    const h = set({ lead: NOVA, hand: ["e:OP12-117"], theirs: [`a:${NINE}`], don: { active: 5 } });
    if (canPlay(h, "e")) play(h, "e");
    expect([offers(h), board(h, "p2")]).toEqual([[], ["a"]]);
  });
  it("[Counter]: can be used when a Character is attacked, still for the Leader", () => {
    const g = set({ turn: "p2", hand: ["e:OP12-117"], mine: [`m:${C3}!`] });
    attack(g, FOE, "m");
    toCounter(g);
    counterEvent(g, "e");
    expect([defense(g), pw(g, ME)]).toEqual([5000, 8000]);
  });
  it("[Counter]: the Leader gains 3000 for the battle, whatever its type", () => {
    const g = set({ turn: "p2", lead: CROC, hand: ["e:OP12-117"], mine: [`m:${C3}!`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect([defense(g), rested(g, "p1")]).toEqual([8000, 1]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
});

const REV3 = "OP05-012"; // Revolutionary Army, cost 3, power 5000
const REV4 = "OP09-113"; // Revolutionary Army, cost 4, power 6000

describe("OP13-005 Inazuma", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP13-005"], mine: [`m:${C3}`], don: { active: 6 }, ...t });
    play(g, "k");
    return g;
  };
  it("gives one rested DON!! to the Leader", () => {
    const g = go();
    accept(g);
    howMany(g, 1);
    expect([given(g, ME), rested(g, "p1"), active(g, "p1"), pw(g, ME), pw(g, "m"), offers(g)]).toEqual([1, 3, 2, 6000, 5000, []]);
  });
  it("may give none", () => {
    const g = go();
    decline(g);
    expect([given(g, ME), rested(g, "p1"), offers(g)]).toEqual([0, 4, []]);
  });
});

describe("OP13-006 Woop Slap", () => {
  const LUFFY = "P-022"; // Monkey.D.Luffy, power 6000
  const go = (t: Table = {}) => {
    const g = set({ lead: "ST21-001", hand: ["k:OP13-006"], mine: [`l:${LUFFY}`, `m:${C3}`], theirs: [`f:${LUFFY}`], don: { active: 3, rested: 2 }, ...t });
    play(g, "k");
    return g;
  };
  it("gives up to two rested DON!! to one card of that name, Leader or Character", () => {
    const g = go();
    expect(targets(g)).toEqual(["l", ME]);
    take(g, "l");
    howMany(g, 2);
    expect([given(g, "l"), given(g, ME), rested(g, "p1"), active(g, "p1"), pw(g, "l")]).toEqual([2, 0, 1, 2, 8000]);
    const h = go();
    take(h, ME);
    howMany(h, 2);
    expect([given(h, ME), pw(h, ME)]).toEqual([2, 7000]);
  });
  it("may give one or none", () => {
    const g = go();
    take(g, "l");
    howMany(g, 1);
    expect([given(g, "l"), rested(g, "p1"), offers(g)]).toEqual([1, 2, []]);
    const h = go();
    finish(h);
    expect([given(h, "l"), given(h, ME), rested(h, "p1")]).toEqual([0, 0, 3]);
  });
  it("gives only the rested ones there are", () => {
    const g = go({ don: { active: 5 } });
    take(g, "l");
    howMany(g, 1);
    expect([given(g, "l"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 0, 4]);
  });
  it("gives nothing without that name", () => {
    const g = go({ lead: NOVA, mine: [`m:${C3}`] });
    expect([offers(g), rested(g, "p1")]).toEqual([[], 3]);
  });
});

describe("OP13-008 Emporio.Ivankov", () => {
  it("is trashed instead of another one of its type that an opposing effect would K.O.", () => {
    const g = blast("m", { mine: ["k:OP13-008", `m:${REV3}`] });
    save(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["m"], ["k"]]);
  });
  it("may let it happen", () => {
    const g = blast("m", { mine: ["k:OP13-008", `m:${REV3}`] });
    fall(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["k"], ["m"]]);
  });
  it("can be used on itself, and is trashed", () => {
    const g = blast("k", { mine: ["k:OP13-008", `m:${REV3}`] });
    if (canSave(g)) save(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["m"], ["k"]]);
  });
  it("saves no Character of another type", () => {
    const g = blast("m", { mine: ["k:OP13-008", `m:${C3}`] });
    expect([canSave(g), board(g, "p1")]).toEqual([false, ["k"]]);
  });
  it("saves another one that falls together with it", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-008!", `m:${REV3}!`], foeHand: ["e:OP06-040"] });
    play(g, "e");
    pick(g, "m", "k");
    save(g);
    if (canSave(g)) save(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["m"], ["k"]]);
  });
  it("does not work in battle", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-008", `m:${REV3}!`] });
    beat(g, FOE, "m");
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["k"], ["m"]]);
  });
  it("does not work against a return to the hand", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-008", `m:${REV3}`], foeHand: [`e:${BOUNCE}`] });
    play(g, "e");
    pick(g, "m");
    expect([offers(g), board(g, "p1"), hand(g, "p1").length]).toEqual([[], ["k"], 1]);
  });
  it("does not work against our own effect", () => {
    const g = set({ mine: ["h:OP05-087", "k:OP13-008", `m:${REV3}`], don: { on: { h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    pick(g, "m");
    expect([canSave(g), trash(g, "p1")]).toEqual([false, ["m"]]);
  });
});

describe("OP13-009 Curly.Dadan", () => {
  const damage = (t: Table) => {
    const g = set({ don: { active: 5, on: { k: 3 } }, ...t });
    beat(g, "k", FOE);
    return 3 - life(g, "p2").length;
  };
  it("deals two damage next to another one of its type", () => {
    expect(damage({ mine: ["k:OP13-009", "o:OP13-013"] })).toBe(2);
  });
  it("counts another copy of itself", () => {
    expect(damage({ mine: ["k:OP13-009", "o:OP13-009"] })).toBe(2);
  });
  it("deals one alone, next to another type, or with one on the opposing field", () => {
    expect(damage({ mine: ["k:OP13-009"] })).toBe(1);
    expect(damage({ mine: ["k:OP13-009", `o:${C3}`], theirs: ["f:OP13-013"] })).toBe(1);
  });
});

describe("OP13-013 Higuma", () => {
  const ZERO = "OP13-006"; // power 0
  it("K.O.s one opposing Character with 0 power", () => {
    const g = set({ hand: ["k:OP13-013"], theirs: [`a:${ZERO}`, "b:ST22-009", `c:${ZERO}`], mine: [`m:${ZERO}`] });
    play(g, "k");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([board(g, "p2"), board(g, "p1"), offers(g)]).toEqual([["b", "c"], ["m", "k"], []]);
  });
  it("sees the current power, below zero too", () => {
    const g = set({ hand: ["e:OP13-020", "k:OP13-013"], theirs: [`a:${C2}`, `b:${C3}`] });
    play(g, "e");
    take(g, "a");
    play(g, "k");
    pick(g, "a");
    expect(board(g, "p2")).toEqual(["b"]);
  });
  it("may K.O. nobody, and asks nothing without a target", () => {
    const g = set({ hand: ["k:OP13-013"], theirs: [`a:${ZERO}`] });
    play(g, "k");
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
    const h = set({ hand: ["k:OP13-013"], theirs: ["b:ST22-009"] });
    play(h, "k");
    expect(offers(h)).toEqual([]);
  });
});

describe("OP13-017 Monkey.D.Dragon", () => {
  const own = ["k:OP13-017", `m:${REV3}`, `n:${REV4}`];
  it("loses 2000 for the turn instead of a K.O. of one of its type", () => {
    const g = blast("m", { mine: own });
    save(g);
    expect([board(g, "p1"), pw(g, "k"), pw(g, "m")]).toEqual([["k", "m", "n"], 5000, 5000]);
    untilTurn(g, 13);
    expect(pw(g, "k")).toBe(7000);
  });
  it("may let it happen", () => {
    const g = blast("m", { mine: own });
    fall(g);
    expect([board(g, "p1"), pw(g, "k")]).toEqual([["k", "n"], 7000]);
  });
  it("also stops a return to the hand and a trip under the deck", () => {
    for (const event of [BOUNCE, "OP11-061"]) {
      const g = set({ turn: "p2", mine: own, foeHand: [`e:${event}`] });
      play(g, "e");
      pick(g, "m");
      save(g);
      expect([board(g, "p1"), pw(g, "k"), hand(g, "p1")]).toEqual([["k", "m", "n"], 5000, []]);
    }
  });
  it("can save itself, even with 2000 power or less", () => {
    const g = set({ turn: "p2", mine: own, foeHand: ["w:OP13-020", `e:${BOUNCE}`] });
    play(g, "w");
    take(g, "k");
    expect(pw(g, "k")).toBe(2000);
    play(g, "e");
    pick(g, "k");
    save(g);
    expect([board(g, "p1"), pw(g, "k")]).toEqual([["k", "m", "n"], 0]);
  });
  it("works once per turn", () => {
    const g = set({ turn: "p2", mine: own, foeHand: [`e:${BOUNCE}`, `f:${BOUNCE}`] });
    play(g, "e");
    pick(g, "m");
    save(g);
    play(g, "f");
    pick(g, "m");
    expect([canSave(g), board(g, "p1"), pw(g, "k")]).toEqual([false, ["k", "n"], 5000]);
  });
  it("saves two that fall together, for a single loss of power", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-017", `m:${REV3}!`, "n:ST13-005!"], foeHand: ["e:OP06-040"] });
    play(g, "e");
    pick(g, "m", "n");
    save(g);
    expect([board(g, "p1"), pw(g, "k"), offers(g)]).toEqual([["k", "m", "n"], 5000, []]);
  });
  it("saves no other type, and nobody in battle or from our own effect", () => {
    const g = blast("x", { mine: [...own, `x:${C3}`] });
    expect([canSave(g), stay(g, "x")]).toEqual([false, false]);
    const h = set({ turn: "p2", mine: ["k:OP13-017", `m:${REV3}!`] });
    beat(h, FOE, "m");
    expect([stay(h, "m"), pw(h, "k")]).toEqual([false, 7000]);
    const i = set({ mine: ["h:OP05-087", ...own], don: { on: { h: 1 } } });
    attack(i, "h", FOE);
    accept(i);
    pick(i, "m");
    expect([canSave(i), stay(i, "m"), pw(i, "k")]).toEqual([false, false, 7000]);
  });
});

describe("OP13-022 Windmill Village", () => {
  const go = (t: Table = {}) => set({ stage: "OP13-022", mine: [`a:${base}`, "b:EB01-005", "z:OP13-006"], theirs: [`f:${base}`], ...t });
  const stageUp = (g: Game) => !g.state.players.p1.stage!.rested;
  it("rests to give 1000 to a Character with 2000 base power or less", () => {
    const g = go();
    activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual(["a", "z"]);
    take(g, "a");
    expect([pw(g, "a"), pw(g, "z"), stageUp(g), canActivate(g, "stage"), offers(g)]).toEqual([3000, 0, false, false, []]);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(2000);
  });
  it("looks at the base power only", () => {
    const g = go({ mine: [`a:${base}`, "b:EB01-005"], don: { active: 1, on: { a: 2 } } });
    activate(g, "stage");
    accept(g);
    pick(g, "a");
    expect([pw(g, "a"), pw(g, "b")]).toEqual([5000, 3000]);
  });
  it("may choose nobody", () => {
    const g = go();
    activate(g, "stage");
    accept(g);
    decline(g);
    expect([pw(g, "a"), stageUp(g)]).toEqual([2000, false]);
  });
  it("needs to be active", () => {
    expect(canActivate(go({ stage: "OP13-022!" }), "stage")).toBe(false);
  });
});

describe("OP13-023 Uta", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP13-023", `four:${C4}`, `five:${C5}`, "ark:OP06-041", `ev:${BLOW}`], ...t });
    play(g, "k");
    return g;
  };
  it("sets two DON!! active, then closes the hand to Characters of cost 5 or more", () => {
    const g = go();
    howMany(g, 2);
    expect([active(g, "p1"), rested(g, "p1"), offers(g)]).toEqual([8, 2, []]);
    expect(["four", "five", "ark", "ev"].map((x) => canPlay(g, x))).toEqual([true, false, true, true]);
    untilTurn(g, 13);
    expect(canPlay(g, "five")).toBe(true);
  });
  it("reads the base cost: a cost 5 made cheaper stays closed", () => {
    const g = go({ stage: "OP05-097", hand: ["k:OP13-023", "s:OP18-083"] });
    howMany(g, 2);
    expect(canPlay(g, "s")).toBe(false);
    expect(canPlay(set({ stage: "OP05-097", hand: ["s:OP18-083"], don: { active: 4 } }), "s")).toBe(true);
  });
  it("may set one or none, and the ban stays", () => {
    const g = go();
    howMany(g, 1);
    finish(g);
    expect([active(g, "p1"), canPlay(g, "five")]).toEqual([7, false]);
    const h = go();
    howMany(h, 0);
    expect([active(h, "p1"), canPlay(h, "five"), canPlay(h, "four")]).toEqual([6, false, true]);
  });
  it("K.O.'d, plays a Character of cost 5 or less from the hand, rested", () => {
    const g = blast("k", { mine: ["k:OP13-023"], hand: [`five:${C5}`, `six:${C6}`, "ark:OP06-041"] });
    expect([trash(g, "p1"), targets(g)]).toEqual([["k"], ["five"]]);
    take(g, "five");
    expect([board(g, "p1"), isRested(g, "p1", "five"), hand(g, "p1"), active(g, "p1")]).toEqual([["five"], true, ["six", "ark"], 10]);
  });
  it("K.O.'d in battle, may play nobody", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-023!"], hand: [`five:${C5}`] });
    strike(g, FOE, "k");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], ["five"]]);
  });
  it("K.O.'d in the turn of its own ban, never plays a cost 5", () => {
    const go2 = (own: string[], choice: string) => {
      const g = set({ hand: ["k:OP13-023", ...own], foeHand: [`parry:${PARRY}`] });
      play(g, "k");
      howMany(g, 2);
      attack(g, ME, FOE);
      toCounter(g);
      counterEvent(g, "parry");
      pick(g, "k");
      expect(trash(g, "p1")).toEqual(["k"]);
      pick(g, choice);
      return g;
    };
    expect(board(go2([`five:${C5}`], "five"), "p1")).toEqual([]);
    expect(stay(go2([`five:${C5}`, `four:${C4}`], "five"), "five")).toBe(false);
    const g = go2([`five:${C5}`, `four:${C4}`], "four");
    expect([board(g, "p1"), isRested(g, "p1", "four"), hand(g, "p1")]).toEqual([["four"], true, ["five"]]);
  });
  it("without that ban in force, is K.O.'d in our own turn and plays a cost 5", () => {
    const g = parry("k", { mine: ["k:OP13-023"], hand: [`five:${C5}`] });
    expect(targets(g)).toEqual(["five"]);
  });
});

const SONG = "ST11-001"; // FILM Leader, <Special>
const BAZ = "OP04-077"; // cost 2 with [Blocker]

describe("OP13-025 Koby", () => {
  const go = (lead: string, t: Table = {}) => {
    const g = set({ lead, hand: ["k:OP13-025"], ...t });
    play(g, "k");
    return g;
  };
  it("sets one DON!! active under a FILM Leader or a <Strike> one", () => {
    for (const lead of [SONG, "OP05-060"]) {
      const g = go(lead);
      howMany(g, 1);
      expect([active(g, "p1"), rested(g, "p1"), offers(g)]).toEqual([6, 4, []]);
    }
  });
  it("may set none", () => {
    const g = go(SONG);
    howMany(g, 0);
    expect([active(g, "p1"), offers(g)]).toEqual([5, []]);
  });
  it("sets none under a Leader that is neither", () => {
    const g = go(NOVA);
    expect([offers(g), active(g, "p1")]).toEqual([[], 5]);
  });
  it("blocks when active only", () => {
    expect([blocks("k", { mine: ["k:OP13-025"] }), blocks("k", { mine: ["k:OP13-025!"] })]).toEqual([true, false]);
  });
});

describe("OP13-026 Sunny-Kun", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP13-026", `m:${C3}`], don: { active: 2, rested: 1 }, ...t });
  it("rests a DON!! for 2000 through the opposing turn, once per turn", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect([pw(g, "k"), pw(g, "m"), active(g, "p1"), rested(g, "p1"), isRested(g, "p1", "k"), canActivate(g, "k")]).toEqual([4000, 5000, 1, 2, false, false]);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(4000);
    untilTurn(g, 13);
    expect([pw(g, "k"), canActivate(g, "k")]).toEqual([2000, true]);
  });
  it("needs an active DON!!", () => {
    expect(canActivate(go({ don: { rested: 3 } }), "k")).toBe(false);
  });
  it("can be used when rested", () => {
    expect(canActivate(go({ mine: ["k:OP13-026!"] }), "k")).toBe(true);
  });
});

describe("OP13-032 Nico Robin", () => {
  const go = (id: string, t: Table = {}) => {
    const g = set({ hand: ["k:OP13-032", "e:OP13-038"], mine: [`m:${C3}`], theirs: [`w:${BAZ}`, `a:${C8}`, "z:OP14-112"], ...t });
    play(g, "k");
    if (id) take(g, id);
    return g;
  };
  it("chooses an opposing Character of cost 8 or less, or none", () => {
    const g = go("");
    expect(targets(g)).toEqual(["a", "w"]);
    decline(g);
    attack(g, "m", FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("stops [Blocker] in our turn", () => {
    const g = go("w");
    expect(offers(g)).toEqual([]);
    attack(g, "m", FOE);
    expect(canBlock(g, "w")).toBe(false);
  });
  it("stops an attack in the next opposing turn, and only that one Character", () => {
    const g = go("a");
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "w"), canAttack(g, "z")]).toEqual([false, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("ends before our next turn", () => {
    const g = go("w");
    untilTurn(g, 13);
    attack(g, "m", FOE);
    expect(canBlock(g, "w")).toBe(true);
  });
  it("stops our own resting effects on it too", () => {
    const g = go("w", { don: { active: 10 } });
    play(g, "e");
    pick(g, "w");
    expect(isRested(g, "p2", "w")).toBe(false);
  });
  it("stops an activation that rests the Character", () => {
    const run = (id: string) => {
      const g = go(id, { foe: NOVA, theirs: ["b:OP12-101", `a:${C8}`] });
      untilTurn(g, 12);
      return canActivate(g, "b");
    };
    expect([run("a"), run("b")]).toEqual([true, false]);
  });
});

describe("OP13-034 Brook", () => {
  const go = (lead: string) => {
    const g = set({ lead, hand: ["k:OP13-034"] });
    play(g, "k");
    return g;
  };
  it("sets one DON!! active under a Leader of either type", () => {
    for (const lead of [SONG, "OP05-060"]) {
      const g = go(lead);
      howMany(g, 1);
      expect([active(g, "p1"), rested(g, "p1"), offers(g)]).toEqual([8, 2, []]);
    }
  });
  it("may set none", () => {
    const g = go(SONG);
    howMany(g, 0);
    expect(active(g, "p1")).toBe(7);
  });
  it("sets none under another Leader", () => {
    const g = go(CROC);
    expect([offers(g), active(g, "p1")]).toEqual([[], 7]);
  });
});

describe("OP13-035 Bepo", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP13-035!", `m:${C3}!`], don: { active: 1, rested: 3 }, ...t });
    g.pass();
    return g;
  };
  it("becomes active when our turn ends", () => {
    const g = go();
    take(g, "self");
    expect([isRested(g, "p1", "k"), isRested(g, "p1", "m"), active(g, "p1"), offers(g), g.state.turn]).toEqual([false, true, 1, [], 12]);
  });
  it("can set one DON!! active instead", () => {
    const g = go();
    take(g, "don");
    howMany(g, 1);
    expect([isRested(g, "p1", "k"), active(g, "p1"), rested(g, "p1"), g.state.turn]).toEqual([true, 2, 2, 12]);
  });
  it("can set nothing at all", () => {
    const g = go();
    if (!canDecline(g)) take(g, "don");
    howMany(g, 0);
    expect([isRested(g, "p1", "k"), active(g, "p1")]).toEqual([true, 1]);
  });
  it("does nothing when the opposing turn ends", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-035!"], don: { rested: 3 } });
    g.pass();
    expect([offers(g), g.state.turn]).toEqual([[], 13]);
  });
});

describe("OP13-038 Gum-Gum Elephant Gun", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP13-038"], theirs: [`a:${C5}`, `b:${C6}`, `c:${C2}`], ...t });
    play(g, "e");
    return g;
  };
  it("rests an opposing Character of cost 5 or less, and sets two DON!! active only when the turn ends", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c"), offers(g), active(g, "p1")]).toEqual([true, false, [], 8]);
    g.pass();
    howMany(g, 2);
    expect([active(g, "p1"), rested(g, "p1"), g.state.turn]).toEqual([10, 0, 12]);
  });
  it("may rest nobody, and set one or none", () => {
    const g = go();
    decline(g);
    g.pass();
    howMany(g, 1);
    expect([isRested(g, "p2", "a"), active(g, "p1"), rested(g, "p1")]).toEqual([false, 9, 1]);
    const h = go();
    decline(h);
    h.pass();
    howMany(h, 0);
    expect(active(h, "p1")).toBe(8);
  });
  it("sets them active without any Character to rest, and only in that turn", () => {
    const g = go({ theirs: [] });
    g.pass();
    howMany(g, 2);
    expect(active(g, "p1")).toBe(10);
    untilTurn(g, 13);
    attack(g, ME, FOE);
    settle(g);
    g.pass();
    expect([offers(g), g.state.turn]).toEqual([[], 14]);
  });
  it("[Trigger]: only rests a Character of cost 5 or less", () => {
    const g = hit("OP13-038", { theirs: [`a:${C5}`, `b:${C6}`], don: { active: 1, rested: 3 } });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
    g.pass();
    expect([offers(g), g.state.turn]).toEqual([[], 13]);
  });
});

describe("OP13-039 Gum-Gum Snake Shot", () => {
  const go = (attacker: string, t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP13-039"], theirs: [`a:${C4}`, `b:${C5}!`, `c:${C3}`, `d:${C2}!`], mine: [`m:${C2}!`], ...t });
    attack(g, attacker, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("K.O.s a rested opposing Character of cost 4 or less, the attacker included", () => {
    const g = go("a");
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    settle(g);
    expect([trash(g, "p2"), life(g, "p1").length, g.state.phase, g.player]).toEqual([["a"], 3, "main", "p2"]);
  });
  it("lets the battle go on when another one falls, or none", () => {
    const g = go("a");
    take(g, "d");
    settle(g);
    expect([trash(g, "p2"), life(g, "p1").length]).toEqual([["d"], 2]);
    const h = go("a");
    decline(h);
    settle(h);
    expect([trash(h, "p2"), life(h, "p1").length]).toEqual([[], 2]);
  });
  it("cannot be used in our own turn", () => {
    expect(canPlay(set({ hand: ["e:OP13-039"], theirs: [`d:${C2}!`] }), "e")).toBe(false);
  });
  it("[Trigger]: does the same", () => {
    const g = hit("OP13-039", { theirs: [`a:${C4}!`, `b:${C5}!`, `c:${C3}`] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([board(g, "p2"), trash(g, "p1")]).toEqual([["b", "c"], ["t"]]);
  });
});

const BEARD = "OP08-002"; // Leader whose type includes Whitebeard Pirates
const ALLY = "ST22-004"; // Whitebeard Pirates Allies, cost 3, power 5000
const OLD = "ST28-002"; // Former Whitebeard Pirates, cost 2
const SNAKE = "OP07-038"; // Leader Boa Hancock, one colour
const TWO = "OP12-061"; // another Leader, two colours

describe("OP13-041 Izo", () => {
  it("draws two cards", () => {
    const g = set({ hand: ["k:OP13-041", "x:FIX-001"] });
    play(g, "k");
    expect([hand(g, "p1"), deck(g, "p1").length, offers(g)]).toEqual([["x", "p1-deck-1", "p1-deck-2"], 18, []]);
  });
  it("does it only when played", () => {
    const g = set({ mine: ["k:OP13-041"] });
    beat(g, "k", FOE);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP13-044 Curiel", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: BEARD, mine: ["k:OP13-044", `w:${ALLY}`, `o:${OLD}`, `m:${C3}`], don: { active: 2, rested: 2 }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("attacking, gives one rested DON!! to a card whose type includes the name", () => {
    const g = go();
    expect(targets(g)).toEqual(["k", "o", ME, "w"].sort());
    take(g, "w");
    howMany(g, 1);
    expect([given(g, "w"), rested(g, "p1"), active(g, "p1"), pw(g, "w"), offers(g)]).toEqual([1, 1, 2, 6000, []]);
    const h = go();
    take(h, ME);
    howMany(h, 1);
    expect(given(h, ME)).toBe(1);
  });
  it("may give none", () => {
    const g = go();
    decline(g);
    expect([rested(g, "p1"), given(g, "k")]).toEqual([2, 0]);
  });
  it("cannot give it to a Leader of another type", () => {
    expect(targets(go({ lead: NOVA }))).toEqual(["k", "o", "w"]);
  });
  it("gives no active DON!!", () => {
    const g = go({ don: { active: 3 } });
    finish(g);
    expect([active(g, "p1"), given(g, "k"), given(g, ME)]).toEqual([3, 0, 0]);
  });
  it("draws one when K.O.'d, by an effect or in battle", () => {
    const g = blast("k", { mine: ["k:OP13-044"] });
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["p1-deck-1"]]);
    const h = set({ turn: "p2", mine: ["k:OP13-044!"] });
    beat(h, FOE, "k");
    expect([trash(h, "p1"), hand(h, "p1")]).toEqual([["k"], ["p1-deck-1"]]);
  });
  it("draws nothing when returned to the hand", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-044"], foeHand: [`e:${BOUNCE}`] });
    play(g, "e");
    pick(g, "k");
    expect([hand(g, "p1").length, deck(g, "p1").length]).toEqual([1, 20]);
  });
});

describe("OP13-045 Haruta", () => {
  const drawn = (n: number) => {
    const g = set({ mine: ["k:OP13-045"], hand: same(n, "h") });
    attack(g, "k", FOE);
    accept(g);
    return hand(g, "p1").length - n;
  };
  it("attacking, draws one with four cards or less in hand", () => {
    expect([drawn(0), drawn(4), drawn(5)]).toEqual([1, 1, 0]);
  });
  it("draws nothing when another card attacks", () => {
    const g = set({ mine: ["k:OP13-045"] });
    attack(g, ME, FOE);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP13-047 Fossa", () => {
  it("is trashed instead of another one whose type includes the name", () => {
    for (const id of [ALLY, OLD, "OP09-049"]) {
      const g = blast("m", { mine: ["k:OP13-047", `m:${id}`] });
      save(g);
      expect([board(g, "p1"), trash(g, "p1")]).toEqual([["m"], ["k"]]);
    }
  });
  it("may let it happen", () => {
    const g = blast("m", { mine: ["k:OP13-047", `m:${ALLY}`] });
    fall(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["k"], ["m"]]);
  });
  it("can be used on itself, and is trashed", () => {
    const g = blast("k", { mine: ["k:OP13-047"] });
    if (canSave(g)) save(g);
    expect(trash(g, "p1")).toEqual(["k"]);
  });
  it("saves another one that falls together with it", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-047!", `m:${ALLY}!`], foeHand: ["e:OP06-040"] });
    play(g, "e");
    pick(g, "k", "m");
    save(g);
    if (canSave(g)) save(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["m"], ["k"]]);
  });
  it("saves no other type", () => {
    const g = blast("m", { mine: ["k:OP13-047", `m:${C3}`] });
    expect([canSave(g), board(g, "p1")]).toEqual([false, ["k"]]);
  });
  it("does not work in battle, against a return to the hand, or against our own effect", () => {
    const g = set({ turn: "p2", mine: ["k:OP13-047", `m:${ALLY}!`] });
    beat(g, FOE, "m");
    expect(trash(g, "p1")).toEqual(["m"]);
    const h = set({ turn: "p2", mine: ["k:OP13-047", `m:${ALLY}`], foeHand: [`e:${BOUNCE}`] });
    play(h, "e");
    pick(h, "m");
    expect([offers(h), board(h, "p1")]).toEqual([[], ["k"]]);
    const i = set({ mine: ["h:OP05-087", "k:OP13-047", `m:${ALLY}`], don: { on: { h: 1 } } });
    attack(i, "h", FOE);
    accept(i);
    pick(i, "m");
    expect([canSave(i), trash(i, "p1")]).toEqual([false, ["m"]]);
  });
});

describe("OP13-050 Boa Sandersonia", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: SNAKE, hand: ["k:OP13-050", "three:OP13-051", "two:OP12-014", "four:ST17-004", `x:${C3}`], don: { active: 2 }, ...t });
    play(g, "k");
    return g;
  };
  it("plays for free one of that name with cost 3 or less from the hand", () => {
    const g = go();
    expect(targets(g)).toEqual(["three", "two"]);
    take(g, "three");
    expect([board(g, "p1"), isRested(g, "p1", "three"), hand(g, "p1"), active(g, "p1"), offers(g)]).toEqual([["k", "three"], false, ["two", "four", "x"], 0, []]);
  });
  it("may play none", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("accepts the other Leader of that name, and no other Leader", () => {
    expect(targets(go({ lead: "OP14-041" }))).toEqual(["three", "two"]);
    expect(offers(go({ lead: TWO }))).toEqual([]);
  });
});

describe("OP13-051 Boa Hancock", () => {
  const drawn = (lead: string) => {
    const g = blast("k", { lead, mine: ["k:OP13-051"] });
    settle(g);
    expect(trash(g, "p1")).toEqual(["k"]);
    return hand(g, "p1");
  };
  it("K.O.'d by an effect, draws two under that Leader or one of two colours", () => {
    expect([drawn(SNAKE), drawn(TWO)]).toEqual([["p1-deck-1", "p1-deck-2"], ["p1-deck-1", "p1-deck-2"]]);
  });
  it("draws nothing under another Leader of one colour", () => {
    expect(drawn(NOVA)).toEqual([]);
  });
  it("draws two when K.O.'d in battle, and in our own turn", () => {
    const g = set({ turn: "p2", lead: TWO, mine: ["k:OP13-051!"] });
    beat(g, FOE, "k");
    expect(hand(g, "p1")).toHaveLength(2);
    const h = parry("k", { lead: TWO, mine: ["k:OP13-051"] });
    expect([trash(h, "p1"), hand(h, "p1").length]).toEqual([["k"], 2]);
  });
  it("draws nothing when returned to the hand", () => {
    const g = set({ turn: "p2", lead: TWO, mine: ["k:OP13-051"], foeHand: [`e:${BOUNCE}`] });
    play(g, "e");
    pick(g, "k");
    expect(hand(g, "p1")).toHaveLength(1);
  });
});

describe("OP13-053 Marshall.D.Teach", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP13-053", `w:${ALLY}`, `o:${OLD}`, `m:${C3}`], ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("attacking, trashes one of the name to draw and to banish the Life it hits", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["k", "o", "w"]);
    take(g, "w");
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["w"], ["p1-deck-1"]]);
    settle(g);
    expect([life(g, "p2").length, hand(g, "p2"), trash(g, "p2").length]).toEqual([2, [], 1]);
  });
  it("may refuse, and then deals plain damage", () => {
    const g = go();
    decline(g);
    settle(g);
    expect([hand(g, "p1"), life(g, "p2").length, hand(g, "p2").length, trash(g, "p2")]).toEqual([[], 2, 1, []]);
  });
  it("keeps the new keyword for that turn only", () => {
    const g = go();
    accept(g);
    take(g, "w");
    settle(g);
    untilTurn(g, 13);
    const before = hand(g, "p2").length;
    attack(g, "k", FOE);
    decline(g);
    settle(g);
    expect([hand(g, "p2").length - before, trash(g, "p2").length]).toEqual([1, 1]);
  });
  it("can trash itself: still draws, and the battle ends", () => {
    const g = go();
    accept(g);
    take(g, "k");
    settle(g);
    expect([trash(g, "p1"), hand(g, "p1"), life(g, "p2").length, g.state.phase, g.player]).toEqual([["k"], ["p1-deck-1"], 3, "main", "p1"]);
  });
});

describe("OP13-055 Rakuyo", () => {
  const go = (n: number) => {
    const g = set({ lead: BEARD, mine: ["k:OP13-055", `w:${ALLY}`, `o:${OLD}`, `m:${C3}`], theirs: [`f:${ALLY}`], hand: same(n, "h") });
    attack(g, "k", FOE);
    accept(g);
    return g;
  };
  const powers = (g: Game) => ["k", "w", "o", "m", ME].map((i) => pw(g, i));
  it("attacking with four cards in hand, gives 1000 to all of ours of the name for the turn", () => {
    const g = go(4);
    expect([powers(g), pw(g, "f", "p2")]).toEqual([[5000, 6000, 2000, 5000, 5000], 5000]);
    settle(g);
    expect(powers(g)).toEqual([5000, 6000, 2000, 5000, 5000]);
    untilTurn(g, 12);
    expect(powers(g)).toEqual([4000, 5000, 1000, 5000, 5000]);
  });
  it("gives nothing with five", () => {
    expect(powers(go(5))).toEqual([4000, 5000, 1000, 5000, 5000]);
  });
});

describe("OP13-056 LittleOars Jr.", () => {
  const drawn = (lead: string, who = "k") => {
    const g = set({ lead, mine: ["k:OP13-056"] });
    attack(g, who, FOE);
    accept(g);
    return hand(g, "p1").length;
  };
  it("attacking, draws one under a Leader whose type includes the name", () => {
    expect([drawn(BEARD), drawn("ST30-001"), drawn(NOVA)]).toEqual([1, 1, 0]);
  });
  it("draws nothing when the Leader attacks", () => {
    expect(drawn(BEARD, ME)).toBe(0);
  });
});

describe("OP13-069 Tom", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP13-069"], trash: ["s:OP08-039", "one:OP04-096", "five:OP18-075", `c:${C3}`], don: { active: 4 }, ...t });
    play(g, "k");
    return g;
  };
  it("returns a DON!! to take a Stage of cost 3 or less from the trash", () => {
    const g = go();
    spend(g);
    expect([onField(g), targets(g)]).toEqual([3, ["one", "s"]]);
    take(g, "s");
    expect([hand(g, "p1"), trash(g, "p1"), offers(g)]).toEqual([["s"], ["one", "five", "c"], []]);
  });
  it("may not pay, or pay and take none", () => {
    const g = go();
    decline(g);
    expect([onField(g), hand(g, "p1"), offers(g)]).toEqual([4, [], []]);
    const h = go();
    spend(h);
    decline(h);
    expect([onField(h), hand(h, "p1")]).toEqual([3, []]);
  });
  it("can return a given DON!!", () => {
    const g = go({ don: { active: 2, leader: 1 } });
    accept(g);
    take(g, "return-don:p1-leader");
    expect([given(g, ME), onField(g), rested(g, "p1")]).toEqual([0, 2, 2]);
  });
});

describe("OP13-074 Hera", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP13-074", "a:OP08-107", "b:OP11-106", "c:OP13-070", `x:${base}`], don: { active: 4 }, ...t });
    play(g, "k");
    return g;
  };
  it("plays for free one of its type with 3000 power or less from the hand", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a"), hand(g, "p1"), active(g, "p1"), offers(g)]).toEqual([["k", "a"], false, ["b", "c", "x"], 0, []]);
  });
  it("sets off the [On Play] of the new one", () => {
    const g = go({ theirs: [`t:${C5}`] });
    take(g, "b");
    accept(g);
    pick(g, "top", "p1-life-1");
    pick(g, "t");
    expect([board(g, "p1"), life(g, "p1").length, board(g, "p2")]).toEqual([["k", "b"], 2, []]);
  });
  it("may play none, and asks nothing without one", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
    expect(offers(go({ hand: ["k:OP13-074", "c:OP13-070", `x:${base}`] }))).toEqual([]);
  });
});

describe("OP13-077 Go All the Way to the Top!!", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP13-077"], mine: [`m:${C3}`], theirs: [`a:${C2}`, "b:EB01-005", `c:${C3}`, `d:${base}`], don: { active: 6, on: { m: 1 } }, ...t });
    play(g, "e");
    return g;
  };
  it("rests three DON!! to K.O. one of 4000 base power or less and one of 3000 or less", () => {
    const g = go();
    accept(g);
    expect([rested(g, "p1"), active(g, "p1"), targets(g)]).toEqual([4, 2, ["a", "b", "d"]]);
    take(g, "a");
    expect(targets(g)).toEqual(["b", "d"]);
    take(g, "b");
    expect([board(g, "p2"), offers(g)]).toEqual([["c", "d"], []]);
  });
  it("may K.O. only one, by either half, or none", () => {
    const g = go();
    accept(g);
    take(g, "a");
    decline(g);
    expect([board(g, "p2"), offers(g)]).toEqual([["b", "c", "d"], []]);
    const h = go();
    accept(h);
    decline(h);
    expect(targets(h)).toEqual(["b", "d"]);
    take(h, "d");
    expect(board(h, "p2")).toEqual(["a", "b", "c"]);
  });
  it("may not pay", () => {
    const g = go();
    decline(g);
    expect([offers(g), rested(g, "p1"), board(g, "p2").length]).toEqual([[], 1, 4]);
  });
  it("counts a DON!! given to the Leader, and does nothing without a given one of ours", () => {
    const g = go({ don: { active: 6, leader: 1 } });
    accept(g);
    expect(targets(g)).toEqual(["a", "b", "d"]);
    const h = go({ don: { active: 6 }, foeDon: { active: 1, leader: 1, on: { a: 1 } } });
    accept(h);
    finish(h);
    expect(board(h, "p2")).toHaveLength(4);
  });
  it("looks at the base power, not at the lowered one", () => {
    const g = set({ hand: ["w:OP13-020", "e:OP13-077"], mine: [`m:${C3}`], theirs: [`a:${C2}`, `c:${C4}`], don: { active: 7, on: { m: 1 } } });
    play(g, "w");
    take(g, "c");
    expect(pw(g, "c", "p2")).toBe(1000);
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["a"]);
  });
  it("[Counter]: the Leader gains 3000 for the battle, without any given DON!!", () => {
    const g = set({ turn: "p2", hand: ["e:OP13-077"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect([defense(g), rested(g, "p1")]).toEqual([8000, 1]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
});
