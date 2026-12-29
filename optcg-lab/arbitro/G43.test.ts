// Referee tests, group G43: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
const isSave = (a: LegalAction) => a.type === "resolve-effect" && /^(replace|mechanic)/.test(a.optionId);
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

const SPARE = "FIX-002"; // cost 2, power 4000
const BOUNCE = "OP09-058"; // Event cost 2: returns a Character of cost 6 or less
const HAUL = "OP07-076"; // Counter Event: +2000, then rests any opposing Character
const OWNKO = "OP05-087"; // attacking with one DON!!, may K.O. one of our Characters
/** p2's turn: it plays this card, whose effect is aimed at one of ours when that is offered. */
const foePlays = (number: string, id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`foe:${number}`, ...(t.foeHand ?? [])] });
  play(g, "foe");
  accept(g);
  pick(g, id);
  return g;
};
/** p2's turn: p1's own cards come and go; ends every question by refusing. */
const upTo = (g: Game, turn: number) => untilTurn(g, turn);

const FOE_COST = "OP10-042"; // Leader: its Dressrosa Characters of cost 2 or more cost one more
const LESS_COST = "OP08-083"; // with one DON!! in our turn, the opposing Characters cost one less
const MORE_POWER = "OP13-004"; // Leader: with one DON!! and a Character of cost 8, everybody has 1000 more
const GUARD = "ST21-007"; // [Blocker]
/** p2's turn: this Character, rested, is attacked by one of 10000 power and falls. */
const fallen = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", mine: (t.mine ?? []).map((x) => (x.startsWith(`${id}:`) ? `${x}!` : x)), theirs: [`hero:${C8}`, ...(t.theirs ?? [])] });
  strike(g, "hero", id);
  return g;
};
/** p1 attacks the opposing Leader with this card: can p2 block? */
const stoppable = (id: string, t: Table) => {
  const g = set({ ...t, theirs: [`guard:${GUARD}`, ...(t.theirs ?? [])] });
  attack(g, id, FOE);
  return canBlock(g, "guard");
};
const numbers = (g: Game, p: PlayerId = "p1") => g.state.players[p].board.map((c) => c.cardNumber);

describe("OP15-063 Gedatsu", () => {
  const go = () => {
    const g = set({ hand: ["k:OP15-063"], don: { active: 5 } });
    play(g, "k");
    return g;
  };
  it("returns a DON!! to draw when it is played", () => {
    const g = go();
    spend(g);
    expect([hand(g, "p1"), onField(g), offers(g)]).toEqual([["p1-deck-1"], 4, []]);
  });
  it("may keep the DON!! and draw nothing", () => {
    const g = go();
    finish(g);
    expect([hand(g, "p1"), onField(g)]).toEqual([[], 5]);
  });
  const foes = { theirs: [`v:${base}`, "w:EB01-005"], foeDon: { active: 5 } };
  it("K.O.'d with six DON!! on the field, K.O.s one of 2000 power or less", () => {
    const g = blast("k", { ...foes, mine: ["k:OP15-063"], don: { active: 4, rested: 1, leader: 1 } });
    expect([g.player, targets(g)]).toEqual(["p1", ["v"]]);
    take(g, "v");
    expect([trash(g, "p2").includes("v"), board(g, "p2"), onField(g)]).toEqual([true, ["w"], 6]);
  });
  it("does it after a lost battle too, and may choose none", () => {
    const g = fallen("k", { ...foes, mine: ["k:OP15-063"], don: { active: 6 } });
    expect(targets(g)).toEqual(["v"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["hero", "v", "w"]);
  });
  it("does nothing with seven DON!!", () => {
    const g = blast("k", { ...foes, mine: ["k:OP15-063"], don: { active: 6, leader: 1 } });
    expect([offers(g), board(g, "p2")]).toEqual([[], ["v", "w"]]);
  });
  it("looks at the power of the moment", () => {
    const g = blast("k", { ...foes, mine: ["k:OP15-063"], don: { active: 6 }, foeDon: { active: 4, on: { v: 1 } } });
    expect(offers(g)).toEqual([]);
  });
});

describe("OP15-064 Kotori", () => {
  const trio = ["k:OP15-064", "s:OP15-066", "h:OP15-072"];
  const go = (t: Table = {}) => set({ mine: trio, theirs: [`a:${C3}`, `b:${C4}`], don: { active: 3 }, ...t });
  const use = (g: Game) => {
    activate(g, "k");
    spend(g, 2);
    accept(g);
  };
  it("pays two DON!! and rests, to rest one of 5000 power or less", () => {
    const g = go();
    use(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p1", "k"), onField(g), isRested(g, "p2", "b")]).toEqual([true, true, 1, false]);
  });
  it("accepts other cards of those names", () => {
    const g = go({ mine: ["k:OP15-064", "s:OP05-105", "h:OP05-111"] });
    use(g);
    expect(targets(g)).toEqual(["a"]);
  });
  it("may rest none", () => {
    const g = go();
    use(g);
    decline(g);
    expect([isRested(g, "p2", "a"), isRested(g, "p1", "k"), onField(g)]).toEqual([false, true, 1]);
  });
  it.each([["s:OP15-066"], ["h:OP15-072"]])("does nothing with only %s, even if the opponent has the other", (one) => {
    const g = go({ mine: ["k:OP15-064", one], theirs: [`a:${C3}`, "x:OP15-066", "y:OP15-072"] });
    if (canActivate(g, "k")) use(g);
    expect([targets(g), isRested(g, "p2", "a")]).toEqual([[], false]);
  });
  it("can be paid without the others, for nothing", () => {
    expect(canActivate(go({ mine: ["k:OP15-064"] }), "k")).toBe(true);
  });
  it("needs two DON!! and to be active", () => {
    expect(canActivate(go({ don: { active: 1 } }), "k")).toBe(false);
    expect(canActivate(go({ mine: ["k:OP15-064!", ...trio.slice(1)] }), "k")).toBe(false);
    expect(canActivate(go({ don: { rested: 2 } }), "k")).toBe(true);
  });
});

describe("OP15-065 Goro", () => {
  const go = (top: string, don: Dons = { active: 5 }) => {
    const g = set({ hand: ["k:OP15-065"], top: [`t:${top}`], don });
    play(g, "k");
    return g;
  };
  it.each([[SPARE], ["OP15-097"], ["OP05-117"]])("adds a rested DON!! when it reveals %s, which stays on top", (top) => {
    const g = go(top);
    howMany(g, 1);
    accept(g);
    expect([active(g, "p1"), rested(g, "p1"), deck(g, "p1")[0], hand(g, "p1")]).toEqual([2, 4, "t", []]);
  });
  it("adds none when the card costs three", () => {
    const g = go(C3);
    expect([offers(g), onField(g), deck(g, "p1")[0]]).toEqual([[], 5, "t"]);
  });
  it("may add none", () => {
    const g = go(base);
    expect(canDecline(g)).toBe(true);
    howMany(g, 0);
    expect(onField(g)).toBe(5);
  });
  it("adds none when the DON!! deck is empty", () => {
    const g = go(base, { active: 10 });
    finish(g);
    expect([onField(g), rested(g, "p1")]).toEqual([10, 3]);
  });
});

describe("OP15-068 Heavenly Warriors", () => {
  const w = { mine: ["w:OP15-068"] };
  it("blocks with six DON!! or less on the field", () => {
    expect(blocks("w", { ...w, don: { active: 6 } })).toBe(true);
    expect(blocks("w", { ...w, don: { rested: 2 } })).toBe(true);
    const g = set({ ...w, turn: "p2", don: { active: 3, rested: 2, leader: 1 } });
    attack(g, FOE, ME);
    block(g, "w");
    expect([isRested(g, "p1", "w"), g.state.activeAttack!.targetInstanceId]).toEqual([true, "w"]);
  });
  it("does not block with seven, given ones included", () => {
    expect(blocks("w", { ...w, don: { active: 7 } })).toBe(false);
    expect(blocks("w", { ...w, don: { active: 5, leader: 1, on: { w: 1 } } })).toBe(false);
  });
  it("does not count the opposing DON!!", () => {
    expect(blocks("w", { ...w, don: { active: 6 }, foeDon: { active: 10 } })).toBe(true);
    expect(blocks("w", { ...w, don: { active: 7 }, foeDon: { active: 2 } })).toBe(false);
  });
});

describe("OP15-070 Fuza", () => {
  const birds = ["f:OP15-070", "s:OP15-067", "y:OP05-106", `x:${C3}`];
  it("cannot be blocked, nor can any Shura", () => {
    expect(["f", "s", "y", "x", ME].map((id) => stoppable(id, { mine: birds }))).toEqual([false, false, false, true, true]);
  });
  it("gives nothing when it is not there", () => {
    expect(stoppable("s", { mine: birds.slice(1) })).toBe(true);
    const g = set({ turn: "p2", mine: birds.slice(1) });
    expect(pw(g, "s")).toBe(2000);
  });
  it("has 6000 with every Shura in the opposing turn only", () => {
    const g = set({ turn: "p2", mine: birds, theirs: ["z:OP15-067"] });
    expect([pw(g, "f"), pw(g, "s"), pw(g, "y"), pw(g, "x"), pw(g, "z", "p2")]).toEqual([6000, 6000, 6000, 5000, 2000]);
    const h = set({ mine: birds });
    expect([pw(h, "f"), pw(h, "s"), pw(h, "y")]).toEqual([4000, 2000, 2000]);
  });
  it("changes the base, so bonuses are added", () => {
    const g = set({ turn: "p2", lead: MORE_POWER, don: { leader: 1 }, mine: [...birds, `big:${C8}`] });
    expect([pw(g, "f"), pw(g, "s")]).toEqual([7000, 7000]);
  });
  it("stops when it leaves", () => {
    const g = blast("f", { mine: birds });
    expect([board(g, "p1"), pw(g, "s"), pw(g, "y")]).toEqual([["s", "y", "x"], 2000, 2000]);
  });
});

describe("OP15-072 Hotori", () => {
  const trio = ["h:OP15-072", "s:OP15-066", "k:OP15-064"];
  const go = (t: Table = {}) => set({ mine: trio, theirs: [`a:${C3}`, `b:${C8}`], don: { active: 3 }, ...t });
  const use = (g: Game) => {
    activate(g, "h");
    spend(g, 2);
    accept(g);
  };
  it("pays two DON!! and rests, to take 3000 from any opposing Character for the turn", () => {
    const g = go();
    use(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([pw(g, "b", "p2"), pw(g, "a", "p2"), isRested(g, "p1", "h"), onField(g)]).toEqual([7000, 5000, true, 1]);
    untilTurn(g, 12);
    expect(pw(g, "b", "p2")).toBe(10000);
  });
  it("may choose none", () => {
    const g = go();
    use(g);
    decline(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([5000, 10000]);
  });
  it.each([["s:OP15-066"], ["k:OP15-064"]])("does nothing with only %s, even if the opponent has the other", (one) => {
    const g = go({ mine: ["h:OP15-072", one], theirs: [`a:${C3}`, "x:OP15-066", "y:OP15-064"] });
    if (canActivate(g, "h")) use(g);
    expect([targets(g), pw(g, "a", "p2")]).toEqual([[], 5000]);
  });
  it("can be paid without the others, for nothing", () => {
    expect(canActivate(go({ mine: ["h:OP15-072"] }), "h")).toBe(true);
  });
  it("needs two DON!! and to be active", () => {
    expect(canActivate(go({ don: { active: 1 } }), "h")).toBe(false);
    expect(canActivate(go({ mine: ["h:OP15-072!", ...trio.slice(1)] }), "h")).toBe(false);
  });
});

describe("OP15-073 Yama", () => {
  const go = (...own: string[]) => {
    const g = set({ hand: ["k:OP15-073", ...own], don: { active: 5 } });
    play(g, "k");
    return g;
  };
  const five = ["w:OP15-068", "v:OP15-063", "two:OP05-106", "sky:OP15-064", `x:${base}`];
  it("plays a warrior or a vassal of cost 1, and only one", () => {
    const g = go(...five);
    expect(targets(g)).toEqual(["v", "w"]);
    take(g, "w");
    expect([board(g, "p1"), offers(g), active(g, "p1"), isRested(g, "p1", "w")]).toEqual([["k", "w"], [], 2, false]);
  });
  it("plays the vassal, whose own effect then works", () => {
    const g = go(...five);
    take(g, "v");
    expect(board(g, "p1")).toEqual(["k", "v"]);
    spend(g);
    expect(hand(g, "p1")).toContain("p1-deck-1");
  });
  it("may play none, and asks nothing without such a card", () => {
    const g = go(...five);
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
    expect(offers(go("two:OP05-106", "sky:OP15-064"))).toEqual([]);
  });
  it("blocks", () => {
    expect(blocks("k", { mine: ["k:OP15-073"] })).toBe(true);
    expect(blocks("k", { mine: ["k:OP15-073!"] })).toBe(false);
  });
});

describe("OP15-079 Absalom", () => {
  const LOLA = "OP06-094";
  const pile = { mine: ["k:OP15-079"], trash: [`l:${LOLA}`, `x:${base}`, "e:OP06-095"] };
  it("K.O.'d, takes back a card of that type, itself included", () => {
    const g = blast("k", pile);
    expect(targets(g)).toEqual(["e", "k", "l"]);
    take(g, "k");
    expect([hand(g, "p1"), trash(g, "p1"), offers(g)]).toEqual([["k"], expect.not.arrayContaining(["k"]), []]);
  });
  it("does it after a battle too, and may take none", () => {
    const g = fallen("k", pile);
    take(g, "l");
    expect(hand(g, "p1")).toEqual(["l"]);
    const h = blast("k", pile);
    decline(h);
    expect(hand(h, "p1")).toEqual([]);
  });
  it("does not work when it returns to the hand", () => {
    const g = foePlays(BOUNCE, "k", pile);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["k"]]);
  });
  it("[Trigger] does the same, but cannot take itself", () => {
    const g = hit("OP15-079", { trash: pile.trash });
    expect(triggerTargets(g)).toEqual(["e", "l"]);
    triggerOn(g, "l");
    expect([hand(g, "p1"), trash(g, "p1").includes("t")]).toEqual([["l"], true]);
  });
  it("[Trigger] with nothing to take leaves it in the trash", () => {
    const g = hit("OP15-079");
    if (canTrigger(g)) {
      trigger(g);
      finish(g);
      expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[], ["t"]]);
    }
  });
});

describe("OP15-080 Oars", () => {
  const BOSS = "OP14-104"; // Gecko Moria, 10000
  it("has 7000 more with a Moria of 10000 power, in both turns", () => {
    expect(pw(set({ mine: ["o:OP15-080", `m:${BOSS}`] }), "o")).toBe(7000);
    expect(pw(set({ turn: "p2", mine: ["o:OP15-080", `m:${BOSS}`] }), "o")).toBe(7000);
  });
  it("accepts a Leader of that name, when it has 10000", () => {
    const lead = (n: number, turn: PlayerId = "p1") => pw(set({ turn, lead: "OP06-080", don: { leader: n }, mine: ["o:OP15-080"] }), "o");
    expect([lead(5), lead(4), lead(5, "p2")]).toEqual([7000, 0, 0]);
  });
  it("looks at the power of the moment", () => {
    expect(pw(set({ mine: ["o:OP15-080", "m:OP06-086"] }), "o")).toBe(0);
    expect(pw(set({ mine: ["o:OP15-080", "m:OP06-086"], don: { on: { m: 1 } } }), "o")).toBe(7000);
  });
  it("gains nothing next to another Oars, but does next to the junior", () => {
    const g = set({ mine: ["o:OP15-080", "q:OP15-080", `m:${BOSS}`] });
    expect([pw(g, "o"), pw(g, "q")]).toEqual([0, 0]);
    expect(pw(set({ mine: ["o:OP15-080", "q:OP14-101", `m:${BOSS}`] }), "o")).toBe(0);
    expect(pw(set({ mine: ["o:OP15-080", "q:ST22-013", `m:${BOSS}`] }), "o")).toBe(7000);
  });
  it("gains nothing from an opposing Moria", () => {
    expect(pw(set({ mine: ["o:OP15-080"], theirs: [`m:${BOSS}`] }), "o")).toBe(0);
  });
  const pile = [`a:${base}`, `b:${C3}`, `c:${C4}`];
  const fall3 = (own: string[]) => {
    const g = blast("o", { mine: ["o:OP15-080"], trash: own });
    accept(g);
    return g;
  };
  it("K.O.'d, puts three cards of the trash under the deck in any order and comes back", () => {
    const g = fall3(pile);
    expect(targets(g)).toEqual(["a", "b", "c", "o"]);
    for (const id of ["a", "b", "c"]) take(g, id);
    if (asksOrder(g)) order(g, 2, 0, 1);
    expect([numbers(g), trash(g, "p1"), [...deck(g, "p1").slice(-3)].sort()]).toEqual([["OP15-080"], [], ["a", "b", "c"]]);
    expect(g.state.players.p1.board[0]!.rested).toBe(false);
  });
  it("puts them there in the order we want", () => {
    const g = fall3(pile);
    for (const id of ["c", "a", "b"]) take(g, id);
    if (asksOrder(g)) order(g, 0, 1, 2);
    const one = deck(g, "p1").slice(-3).join();
    const h = fall3(pile);
    for (const id of ["b", "a", "c"]) take(h, id);
    if (asksOrder(h)) order(h, 0, 1, 2);
    expect(deck(h, "p1").slice(-3).join()).not.toBe(one);
  });
  it("can put itself among them, and then does not come back", () => {
    const g = fall3(pile);
    for (const id of ["a", "b", "o"]) take(g, id);
    anyOrder(g);
    finish(g);
    expect([board(g, "p1"), trash(g, "p1"), deck(g, "p1").slice(-3)]).toEqual([[], ["c"], expect.arrayContaining(["a", "b", "o"])]);
  });
  it("may stay in the trash, and must when there are not three cards", () => {
    const g = blast("o", { mine: ["o:OP15-080"], trash: pile });
    finish(g);
    expect([board(g, "p1"), trash(g, "p1").length]).toEqual([[], 4]);
    const h = blast("o", { mine: ["o:OP15-080"], trash: [`a:${base}`] });
    expect([offers(h), board(h, "p1")]).toEqual([[], []]);
  });
});

describe("OP15-091 Margarita", () => {
  const go = (foeTrash: string[]) => {
    const g = set({ hand: ["k:OP15-091"], trash: ["mine:FIX-001"], foeTrash });
    play(g, "k");
    return g;
  };
  it("puts any card of the opposing trash under the opposing deck", () => {
    const g = go([`a:${base}`, "e:OP15-097", `c:${C8}`]);
    expect(targets(g)).toEqual(["a", "c", "e"]);
    take(g, "e");
    expect([deck(g, "p2").at(-1), trash(g, "p2"), trash(g, "p1"), deck(g, "p1").length, offers(g)]).toEqual(["e", ["a", "c"], ["mine"], 20, []]);
  });
  it("may choose none", () => {
    const g = go([`a:${base}`, `c:${C8}`]);
    decline(g);
    expect([trash(g, "p2"), deck(g, "p2").length]).toEqual([["a", "c"], 20]);
  });
  it("asks nothing when that trash is empty", () => {
    expect(offers(go([]))).toEqual([]);
  });
});

describe("OP15-093 The Risky Brothers", () => {
  const LUFFY = "P-022"; // cost 4, <Strike>
  const go = (n: number, t: Table = {}) => set({ mine: ["r:OP15-093", `l:${LUFFY}*`, `x:${C3}*`], theirs: [`e:${base}!`], trash: same(n), ...t });
  const use = (g: Game) => {
    activate(g, "r");
    accept(g);
  };
  it("trashes itself as the fifteenth card, to let a Luffy attack Characters at once", () => {
    const g = go(14);
    expect(canAttack(g, "l")).toBe(false);
    use(g);
    expect([targets(g), trash(g, "p1").includes("r")]).toEqual([["l"], true]);
    take(g, "l");
    expect([canAttack(g, "l", "e"), canAttack(g, "l", FOE), canAttack(g, "x")]).toEqual([true, false, false]);
  });
  it("can be used with thirteen, for nothing", () => {
    const g = go(13);
    expect(canActivate(g, "r")).toBe(true);
    use(g);
    expect([offers(g), trash(g, "p1").length, canAttack(g, "l")]).toEqual([[], 14, false]);
  });
  it("may choose none, and never the Leader", () => {
    const g = go(14, { lead: "ST14-001" });
    use(g);
    expect(targets(g)).toEqual(["l"]);
    decline(g);
    expect([canAttack(g, "l"), trash(g, "p1").length]).toEqual([false, 15]);
  });
  it("gives the <Slash> attribute for the turn", () => {
    const seen = (n: number) => {
      const g = go(n, { mine: ["r:OP15-093", `l:${LUFFY}!`], hand: ["k:OP06-026"] });
      use(g);
      pick(g, "l");
      play(g, "k");
      return targets(g);
    };
    expect([seen(14).includes("l"), seen(13).includes("l")]).toEqual([true, false]);
  });
  it("can be used when rested", () => {
    expect(canActivate(go(14, { mine: ["r:OP15-093!", `l:${LUFFY}*`] }), "r")).toBe(true);
  });
  it("can be used when just played", () => {
    expect(canActivate(go(14, { mine: ["r:OP15-093*", `l:${LUFFY}`] }), "r")).toBe(true);
  });
});

describe("OP15-097 I Find It Embarrassing as a Human Being", () => {
  const E = "OP15-097";
  const BIG = "OP15-049"; // Dressrosa, base cost 5
  const go = (n: number, t: Table = {}) => {
    const g = set({ hand: [`e:${E}`], trash: same(n), theirs: [`a:${C5}`, `b:${C6}`], ...t });
    play(g, "e");
    return g;
  };
  it("stops one of base cost 5 or less until the end of the next opposing turn, itself being the tenth card", () => {
    const g = go(9);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b")]).toEqual([false, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("does nothing when it is only the ninth", () => {
    const g = go(8);
    expect(offers(g)).toEqual([]);
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("looks at the base cost, not at the cost of the moment", () => {
    expect(targets(go(9, { foe: FOE_COST, theirs: [`d:${BIG}`, `b:${C6}`] }))).toEqual(["d"]);
    expect(offers(go(9, { mine: [`less:${LESS_COST}`], don: { active: 3, on: { less: 1 } }, theirs: [`b:${C6}`] }))).toEqual([]);
  });
  it("may choose none", () => {
    const g = go(9);
    decline(g);
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("[Trigger] does the same with ten cards, without counting itself", () => {
    const g = hit(E, { trash: same(10), theirs: [`a:${C5}`, `b:${C6}`] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    settle(g);
    expect([canAttack(g, "a"), canAttack(g, "b")]).toEqual([false, true]);
    const h = hit(E, { trash: same(9), theirs: [`a:${C5}`] });
    if (canTrigger(h)) trigger(h);
    expect(offers(h)).toEqual([]);
    settle(h);
    expect(canAttack(h, "a")).toBe(true);
  });
});

describe("OP15-099 Urouge", () => {
  const NOVA = "OP10-111"; // Supernovas
  const go = (...own: string[]) => {
    const g = set({ hand: ["u:OP15-099", ...own] });
    play(g, "u");
    return g;
  };
  it("may trash a Supernovas card to attack at once", () => {
    const g = go(`s:${NOVA}`, "v:OP15-099", `x:${base}`);
    accept(g);
    expect(targets(g)).toEqual(["s", "v"]);
    take(g, "s");
    expect([trash(g, "p1"), hand(g, "p1"), canAttack(g, "u", FOE)]).toEqual([["s"], ["v", "x"], true]);
  });
  it("may keep it, and then waits", () => {
    const g = go(`s:${NOVA}`, `x:${base}`);
    finish(g);
    expect([trash(g, "p1"), canAttack(g, "u")]).toEqual([[], false]);
  });
  it("needs a card of that type", () => {
    const g = go(`x:${base}`);
    expect([offers(g), canAttack(g, "u")]).toEqual([[], false]);
  });
  const field = (life: string[], t: Table = {}) => set({ mine: ["u:OP15-099", `m:${C3}`], life, don: { active: 2, rested: 2 }, ...t });
  it("turns the top Life card face-down to give a rested DON!!", () => {
    const g = field([`a:${C3}^`, `b:${C4}^`]);
    activate(g, "u");
    accept(g);
    pick(g, "a");
    expect(targets(g).filter((x) => [ME, "m", "u"].includes(x))).toEqual(["m", ME, "u"]);
    take(g, "m");
    howMany(g, 1);
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1"), g.state.players.p1.life.map((c) => c.faceUp === true)]).toEqual([1, 1, 2, [false, true]]);
    expect(canActivate(g, "u")).toBe(false);
  });
  it("needs a face-up card on top", () => {
    expect(canActivate(field([`a:${C3}`, `b:${C4}`]), "u")).toBe(false);
    expect(canActivate(field([`a:${C3}`, `b:${C4}^`]), "u")).toBe(false);
    expect(canActivate(field([]), "u")).toBe(false);
  });
  it("can do it again in the turn when another face-up card comes on top", () => {
    const g = field([`a:${C3}^`, `b:${C4}^`], { hand: ["e:OP15-115"], don: { active: 4, rested: 2 } });
    activate(g, "u");
    accept(g);
    pick(g, "a");
    finish(g);
    expect([given(g, "m"), given(g, ME), given(g, "u")]).toEqual([0, 0, 0]);
    play(g, "e");
    pick(g, "a");
    expect([life(g, "p1"), canActivate(g, "u")]).toEqual([["b"], true]);
  });
});

describe("OP15-100 Kamakiri", () => {
  const go = (own: string[], t: Table = {}) => {
    const g = set({ hand: ["k:OP15-100"], life: own, theirs: [`a:${C6}`, `b:${C7}`], ...t });
    play(g, "k");
    return g;
  };
  const three = [`x:${base}`, `y:${C3}`, `z:${C4}`];
  it("trashes itself and takes the top Life card, to K.O. one of cost 6 or less", () => {
    const g = go(three);
    accept(g);
    expect(targets(g)).not.toContain("z");
    pick(g, "x");
    expect(targets(g)).toEqual(["a"]);
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1"), life(g, "p1")]).toEqual([[], ["k"], ["x"], ["y", "z"]]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["b"], ["a"]]);
  });
  it("may stay", () => {
    const g = go(three);
    finish(g);
    expect([board(g, "p1"), life(g, "p1").length, board(g, "p2")]).toEqual([["k"], 3, ["a", "b"]]);
  });
  it("may K.O. none after paying", () => {
    const g = go(three);
    accept(g);
    pick(g, "x");
    decline(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([[], ["a", "b"]]);
  });
  it("cannot pay without Life", () => {
    const g = go([]);
    expect(offers(g)).toEqual([]);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["k"], ["a", "b"]]);
  });
  it("looks at the cost of the moment", () => {
    const g = go(three, { mine: [`less:${LESS_COST}`], don: { active: 6, on: { less: 1 } } });
    accept(g);
    pick(g, "x");
    expect(targets(g)).toEqual(["a", "b"]);
  });
});

describe("OP15-106 Octoballoon", () => {
  const own = ["one:OP05-104", "two:OP08-101", "three:OP06-105", `red:${base}`, "yard:OP05-117", "event:OP07-116"];
  const go = (t: Table = {}) => {
    const g = hit("OP15-106", { hand: own, top: ["d:OP07-103"], ...t });
    trigger(g);
    return g;
  };
  it("[Trigger] draws, then plays a yellow Character or Stage of cost 2 or less, the drawn one too", () => {
    const g = go();
    expect(targets(g)).toEqual(["d", "one", "two", "yard"]);
    take(g, "d");
    settle(g);
    expect([board(g, "p1"), hand(g, "p1").length, trash(g, "p1"), life(g, "p1")]).toEqual([["d"], 6, ["t"], ["u"]]);
  });
  it("[Trigger] can play a Stage", () => {
    const g = go();
    take(g, "yard");
    expect(g.state.players.p1.stage?.instanceId).toBe("yard");
  });
  it("[Trigger] draws even if nothing is played", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1").includes("d"), board(g, "p1")]).toEqual([true, []]);
    const h = go({ hand: [`red:${base}`], top: [`d:${C3}`] });
    expect([offers(h), hand(h, "p1")]).toEqual([[], ["red", "d"]]);
  });
  it("has no effect on the field or when it is played", () => {
    const g = set({ hand: ["k:OP15-106", "one:OP05-104"] });
    play(g, "k");
    expect([offers(g), hand(g, "p1"), pw(g, "k")]).toEqual([[], ["one"], 0]);
  });
});

describe("OP15-110 Braham", () => {
  const b = { lead: "OP08-098", mine: ["b:OP15-110"], top: [`n:${C3}`] };
  it("K.O.'d under a Shandian Leader, adds the top card of the deck to the Life", () => {
    const g = blast("b", b);
    pick(g, "apply", "n");
    finish(g);
    expect([life(g, "p1")[0], life(g, "p1").length, deck(g, "p1").length, hand(g, "p1")]).toEqual(["n", 4, 20, []]);
  });
  it("does it after a lost battle", () => {
    const g = fallen("b", b);
    pick(g, "apply", "n");
    finish(g);
    expect(life(g, "p1")[0]).toBe("n");
  });
  it("may add none", () => {
    const g = blast("b", b);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1").length).toBe(3);
  });
  it("does nothing under another Leader, or when it is returned", () => {
    const g = blast("b", { ...b, lead: "OP15-002" });
    expect([offers(g), life(g, "p1").length]).toEqual([[], 3]);
    const h = foePlays(BOUNCE, "b", b);
    expect([offers(h), life(h, "p1").length]).toEqual([[], 3]);
  });
});

describe("OP15-111 Mont Blanc Noland", () => {
  const go = (n: number, own = ["k:OP08-099*", "q:OP15-101*", `x:${C3}*`]) => {
    const g = set({ mine: ["n:OP15-111", ...own], don: { active: 2, on: { n } } });
    attack(g, "n", FOE);
    return g;
  };
  it("attacking with one DON!!, lets a Kalgara attack at once", () => {
    const g = go(1);
    expect(targets(g)).toEqual(["k", "q"]);
    take(g, "k");
    settle(g);
    expect([canAttack(g, "k", FOE), canAttack(g, "q"), canAttack(g, "x")]).toEqual([true, false, false]);
  });
  it("may choose none", () => {
    const g = go(1);
    decline(g);
    settle(g);
    expect(canAttack(g, "k")).toBe(false);
  });
  it("does nothing without a DON!! or without a Kalgara", () => {
    expect(offers(go(0))).toEqual([]);
    expect(offers(go(1, [`x:${C3}*`]))).toEqual([]);
  });
});

describe("OP15-112 Raki", () => {
  const go = (...own: string[]) => {
    const g = set({ hand: ["k:OP15-112", ...own], don: { active: 4 } });
    play(g, "k");
    return g;
  };
  const own = ["three:OP06-105", "four:OP08-110", `x:${C3}`, "sky:OP05-110", "event:OP06-116"];
  it("plays a Shandian of cost 3 or less, for free", () => {
    const g = go(...own);
    expect(targets(g)).toEqual(["three"]);
    take(g, "three");
    expect([board(g, "p1"), active(g, "p1"), rested(g, "p1")]).toEqual([["k", "three"], 0, 4]);
  });
  it("may play none, and asks nothing without one", () => {
    const g = go(...own);
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
    expect(offers(go(...own.slice(1)))).toEqual([]);
  });
  it("blocks", () => {
    expect([blocks("k", { mine: ["k:OP15-112"] }), blocks("k", { mine: ["k:OP15-112!"] })]).toEqual([true, false]);
  });
});

describe("OP15-115 Impact Dial", () => {
  const E = "OP15-115";
  const three = [`x:${base}`, `y:${C3}`, `z:${C4}`];
  const go = (t: Table = {}) => {
    const g = set({ hand: [`e:${E}`], life: three, theirs: [`a:${C4}`, `b:${C5}`], ...t });
    play(g, "e");
    return g;
  };
  it("K.O.s one of cost 4 or less, then takes our top Life card", () => {
    const g = go();
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(targets(g).filter((x) => x !== "x")).toEqual([]);
    pick(g, "x");
    expect([board(g, "p2"), hand(g, "p1"), life(g, "p1"), offers(g)]).toEqual([["b"], ["x"], ["y", "z"], []]);
  });
  it("takes the Life card also when it K.O.s none", () => {
    const g = go();
    decline(g);
    pick(g, "x");
    expect([offers(g), board(g, "p2"), hand(g, "p1"), life(g, "p1")]).toEqual([[], ["a", "b"], ["x"], ["y", "z"]]);
    const h = go({ theirs: [`b:${C5}`] });
    pick(h, "x");
    expect([offers(h), hand(h, "p1"), life(h, "p1")]).toEqual([[], ["x"], ["y", "z"]]);
  });
  it("works without Life", () => {
    const g = go({ life: [] });
    take(g, "a");
    expect([board(g, "p2"), hand(g, "p1"), offers(g)]).toEqual([["b"], [], []]);
  });
  it("looks at the cost of the moment", () => {
    expect(targets(go({ foe: FOE_COST, theirs: ["d:OP10-081", `a:${C4}`] }))).toEqual(["a"]);
    expect(targets(go({ mine: [`less:${LESS_COST}`], don: { active: 3, on: { less: 1 } } }))).toEqual(["a", "b"]);
  });
  it("[Trigger] only K.O.s", () => {
    const g = hit(E, { theirs: [`a:${C4}`, `b:${C5}`] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    settle(g);
    expect([board(g, "p2"), hand(g, "p1"), life(g, "p1")]).toEqual([["b"], [], ["u"]]);
  });
});

describe("OP16-006 Shanks", () => {
  const go = (n: number, t: Table = {}) => {
    const g = set({ hand: ["k:OP16-006"], don: { active: n }, theirs: [`a:${SPARE}`, `b:${C3}`], ...t });
    play(g, "k");
    return g;
  };
  it("rests two DON!! to K.O. one of 4000 power or less", () => {
    const g = go(7);
    accept(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([board(g, "p2"), active(g, "p1"), rested(g, "p1")]).toEqual([["b"], 1, 6]);
  });
  it("may not pay", () => {
    const g = go(7);
    finish(g);
    expect([board(g, "p2"), rested(g, "p1")]).toEqual([["a", "b"], 4]);
  });
  it("needs two active DON!!", () => {
    const g = go(5);
    expect([offers(g), active(g, "p1"), board(g, "p2")]).toEqual([[], 1, ["a", "b"]]);
    const h = go(6);
    accept(h);
    expect(targets(h)).toEqual(["a"]);
  });
  it("looks at the power of the moment", () => {
    const g = go(6, { foe: MORE_POWER, foeDon: { leader: 1 }, theirs: [`a:${SPARE}`, `c:${base}`, `big:${C8}`] });
    accept(g);
    expect(targets(g)).toEqual(["c"]);
  });
});

const WB8 = "OP16-004"; // Whitebeard Pirates, 8000 power

describe("OP16-007 Jozu", () => {
  const go = (...own: string[]) => {
    const g = set({ hand: ["k:OP16-007", ...own], theirs: [`a:${C3}`, `b:${C8}`] });
    play(g, "k");
    return g;
  };
  it("shows a Character of 8000 power to take 1000 from any opposing one for the turn", () => {
    const g = go(`r:${WB8}`, `x:${base}`);
    accept(g);
    pick(g, "r");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), hand(g, "p1")]).toEqual([4000, 10000, ["r", "x"]]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("shows any type of Character, a copy of itself too", () => {
    for (const card of [C6, "OP16-007"]) {
      const g = go(`r:${card}`);
      accept(g);
      pick(g, "r");
      expect(targets(g)).toEqual(["a", "b"]);
    }
  });
  it.each([[C5], [C7], [C8], ["OP15-097"]])("cannot show %s", (card) => {
    const g = go(`r:${card}`);
    expect(offers(g)).toEqual([]);
  });
  it("may show nothing, or choose nobody", () => {
    const g = go(`r:${WB8}`);
    finish(g);
    expect(pw(g, "a", "p2")).toBe(5000);
    const h = go(`r:${WB8}`);
    accept(h);
    pick(h, "r");
    decline(h);
    expect([pw(h, "a", "p2"), pw(h, "b", "p2")]).toEqual([5000, 10000]);
  });
  it("blocks", () => {
    expect([blocks("k", { mine: ["k:OP16-007"] }), blocks("k", { mine: ["k:OP16-007!"] })]).toEqual([true, false]);
  });
});

describe("OP16-008 Squard", () => {
  const go = (mine: string[], t: Table = {}) => {
    const g = set({ hand: ["k:OP16-008"], mine, theirs: [`a:${C6}`, `b:${C7}`], ...t });
    play(g, "k");
    return g;
  };
  it("trashes one of ours with 10000 base power to K.O. one of 8000 power or less", () => {
    const g = go([`n:${C8}`, `m:${C7}`]);
    accept(g);
    pick(g, "n");
    expect([trash(g, "p1"), targets(g)]).toEqual([["n"], ["a"]]);
    take(g, "a");
    expect([board(g, "p2"), board(g, "p1")]).toEqual([["b"], ["m", "k"]]);
  });
  it("wants exactly 10000, base", () => {
    expect(offers(go([`m:${C7}`, "p:P-041"]))).toEqual([]);
    expect(offers(go([`m:${C7}`], { don: { active: 6, on: { m: 1 } } }))).toEqual([]);
    const g = go([`n:${C8}`], { don: { active: 6, on: { n: 1 } } });
    accept(g);
    pick(g, "n");
    expect(targets(g)).toEqual(["a"]);
  });
  it("does not K.O. the one it trashes", () => {
    const g = go(["o:OP09-047"]);
    accept(g);
    pick(g, "o");
    decline(g);
    expect([trash(g, "p1"), hand(g, "p1"), offers(g)]).toEqual([["o"], [], []]);
  });
  it("may not pay", () => {
    const g = go([`n:${C8}`]);
    finish(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["n", "k"], ["a", "b"]]);
  });
  it("looks at the power of the moment for the K.O.", () => {
    const g = go([`n:${C8}`], { foe: MORE_POWER, foeDon: { leader: 1 }, theirs: [`a:${C6}`, `c:${C5}`, `big:${C8}`] });
    accept(g);
    pick(g, "n");
    expect(targets(g)).toEqual(["c"]);
  });
});

describe("OP16-013 McGuy", () => {
  it("K.O.'d in battle, K.O.s one of 8000 base power or less", () => {
    const g = fallen("m", { mine: ["m:OP16-013"], theirs: [`a:${C6}`, `b:${C7}`, `c:${base}`] });
    expect([g.player, targets(g)]).toEqual(["p1", ["a", "c"]]);
    take(g, "a");
    expect(board(g, "p2")).toEqual(["hero", "b", "c"]);
  });
  it("does it when an effect K.O.s it, and may choose none", () => {
    const t = { mine: ["m:OP16-013"], theirs: [`a:${C6}`, `b:${C7}`] };
    const g = set({ ...t, turn: "p2", foeHand: ["e:EB01-039"] });
    play(g, "e");
    spend(g);
    pick(g, "m");
    expect([trash(g, "p1"), targets(g)]).toEqual([["m"], ["a"]]);
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("looks at the base power, not at that of the moment", () => {
    const g = fallen("m", { mine: ["m:OP16-013"], foe: MORE_POWER, foeDon: { leader: 1 }, theirs: [`a:${C6}`, `b:${C7}`] });
    expect([pw(g, "a", "p2"), targets(g)]).toEqual([9000, ["a"]]);
  });
  it("does nothing when it is trashed without a K.O.", () => {
    const g = set({ hand: ["n:FIX-002"], mine: ["m:OP16-013", ...same(4)], theirs: [`a:${C6}`] });
    play(g, "n");
    pick(g, "m");
    expect([trash(g, "p1"), offers(g)]).toEqual([["m"], []]);
  });
});

describe("OP16-019 Let's Show 'Em What We're Made Of!!", () => {
  const E = "OP16-019";
  const own = [`a:${WB8}`, "ally:OP16-016", "oden:ST22-005", "seven:OP13-049", `x:${C6}`, "ten:ST22-003", `event:${E}`];
  const go = (list = own) => {
    const g = set({ hand: [`e:${E}`, ...list] });
    play(g, "e");
    return g;
  };
  it("plays two of 8000 power whose type includes that name", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "ally", "oden"]);
    take(g, "a");
    expect(targets(g)).toEqual(["ally", "oden"]);
    take(g, "ally");
    expect([sorted(board(g, "p1")), offers(g), active(g, "p1"), isRested(g, "p1", "a")]).toEqual([["a", "ally"], [], 1, false]);
  });
  it("may play one or none", () => {
    const g = go();
    take(g, "oden");
    decline(g);
    expect(board(g, "p1")).toEqual(["oden"]);
    const h = go();
    decline(h);
    expect([board(h, "p1"), hand(h, "p1").length]).toEqual([[], 7]);
  });
  it("wants exactly 8000", () => {
    expect(offers(go(["seven:OP13-049", `x:${C6}`, "ten:ST22-003", "nine:OP16-019"]))).toEqual([]);
  });
  it("[Trigger] gives our Leader 1000 for the turn", () => {
    const g = hit(E, { hand: [`a:${WB8}`], mine: [`c:${C3}`] });
    trigger(g);
    expect([pw(g, ME), pw(g, "c"), board(g, "p1")]).toEqual([6000, 5000, ["c"]]);
    settle(g);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP16-024 Inazuma", () => {
  const t = { mine: ["i:OP16-024", `m:${C3}`], theirs: [`a:${C8}`, `b:${C3}`] };
  it("K.O.'d by an opposing effect, rests any opposing Character", () => {
    const g = blast("i", t);
    expect([g.player, targets(g)]).toEqual(["p1", ["a", "b"]]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), offers(g)]).toEqual([true, false, []]);
  });
  it("does it in our own turn too, and may rest none", () => {
    const g = parry("i", t);
    expect(targets(g)).toEqual(["a", "b"]);
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("does nothing after a lost battle, a return to the hand or a K.O. of ours", () => {
    const g = fallen("i", t);
    expect([trash(g, "p1"), offers(g)]).toEqual([["i"], []]);
    const h = foePlays(BOUNCE, "i", t);
    expect([hand(h, "p1"), offers(h)]).toEqual([["i"], []]);
    const k = set({ ...t, mine: ["i:OP16-024", `h:${OWNKO}`], don: { on: { h: 1 } } });
    attack(k, "h", FOE);
    accept(k);
    pick(k, "i");
    finish(k);
    expect([trash(k, "p1"), isRested(k, "p2", "a"), isRested(k, "p2", "b")]).toEqual([["i"], false, false]);
  });
  it("blocks", () => {
    expect([blocks("i", t), blocks("i", { mine: ["i:OP16-024!"] })]).toEqual([true, false]);
  });
});

describe.each([["OP16-025", "Bunkov", "OP16-029"], ["OP16-029", "Antlerkov", "OP16-025"]])("%s %s", (me, _name, friend) => {
  const own = [`one:${base}`, "two:OP15-106", `three:${C3}`, "event:OP15-097"];
  const go = (t: Table = {}) => {
    const g = set({ mine: [`k:${me}`, `f:${friend}`], hand: own, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("attacking next to its friend, plays a Character of cost 2 or less", () => {
    const g = go();
    expect(targets(g)).toEqual(["one", "two"]);
    take(g, "two");
    expect([board(g, "p1"), offers(g), active(g, "p1"), isRested(g, "p1", "two")]).toEqual([["k", "f", "two"], [], 10, false]);
  });
  it("may play none", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["k", "f"]);
  });
  it("does nothing alone, even with the friend in the hand or on the other side", () => {
    expect(offers(go({ mine: [`k:${me}`], hand: [...own, `f:${friend}`] }))).toEqual([]);
    expect(offers(go({ mine: [`k:${me}`, `q:${me}`], theirs: [`f:${friend}`] }))).toEqual([]);
  });
  it("asks nothing without a cheap Character in the hand", () => {
    expect(offers(go({ hand: [`three:${C3}`] }))).toEqual([]);
  });
});

describe("OP16-031 Buggy", () => {
  const t = { mine: ["k:OP16-031"], hand: ["p:OP16-042", "q:OP16-046", `x:${base}`] };
  it("K.O.'d, plays a prisoner from the hand", () => {
    const g = blast("k", t);
    expect(targets(g)).toEqual(["p"]);
    take(g, "p");
    expect([board(g, "p1"), hand(g, "p1"), isRested(g, "p1", "p"), offers(g)]).toEqual([["p"], ["q", "x"], false, []]);
  });
  it("does it after a battle too, and may play none", () => {
    const g = fallen("k", t);
    expect(targets(g)).toEqual(["p"]);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 3]);
  });
  it("asks nothing without one in the hand", () => {
    expect(offers(blast("k", { ...t, hand: ["q:OP16-046"], trash: ["p:OP16-042"] }))).toEqual([]);
  });
});

describe("OP16-033 Morley", () => {
  const isLeaderRested = (g: Game) => g.state.players.p1.leaderRested;
  it("cannot be blocked", () => {
    expect([stoppable("m", { mine: ["m:OP16-033", `x:${C3}`] }), stoppable("x", { mine: ["m:OP16-033", `x:${C3}`] })]).toEqual([false, true]);
  });
  const none = { don: {} };
  it("is saved from an effect by resting two of our cards, itself included", () => {
    const g = blast("m", { ...none, mine: ["m:OP16-033", `x:${C3}`] });
    expect(canSave(g)).toBe(true);
    save(g);
    expect(targets(g)).toEqual(["m", ME, "x"].sort());
    pick(g, "m", "x");
    expect([board(g, "p1"), isRested(g, "p1", "m"), isRested(g, "p1", "x"), isLeaderRested(g)]).toEqual([["m", "x"], true, true, false]);
  });
  it("is saved in a lost battle with the Leader and a Stage", () => {
    const g = fallen("m", { ...none, mine: ["m:OP16-033"], stage: "OP15-057" });
    save(g);
    pick(g, "stage", ME);
    expect([board(g, "p1"), isLeaderRested(g), g.state.players.p1.stage?.rested]).toEqual([["m"], true, true]);
  });
  it("can rest DON!! cards", () => {
    const g = blast("m", { mine: ["m:OP16-033!"], tired: true, don: { active: 2 } });
    expect(canSave(g)).toBe(true);
    save(g);
    for (let i = 0; i < 2 && offers(g).length > 0; i += 1) take(g, offers(g)[0]!);
    expect([board(g, "p1"), active(g, "p1"), rested(g, "p1")]).toEqual([["m"], 0, 2]);
  });
  it("needs two active cards", () => {
    const g = blast("m", { ...none, mine: ["m:OP16-033", `x:${C3}!`], tired: true });
    expect([offers(g), trash(g, "p1")]).toEqual([[], ["m"]]);
  });
  it("may fall, and is not saved from a return to the hand", () => {
    const g = blast("m", { ...none, mine: ["m:OP16-033", `x:${C3}`] });
    fall(g);
    expect([trash(g, "p1"), isRested(g, "p1", "x")]).toEqual([["m"], false]);
    const h = foePlays(BOUNCE, "m", { ...none, mine: ["m:OP16-033", `x:${C3}`] });
    expect([offers(h), hand(h, "p1")]).toEqual([[], ["m"]]);
  });
});

describe("OP16-036 Mr.2.Bon.Kurei(Bentham)", () => {
  const ME2 = "OP16-036";
  it("played, rests one of cost 4 or less", () => {
    const g = set({ hand: [`k:${ME2}`], theirs: [`a:${C4}`, `b:${C5}`] });
    play(g, "k");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
  });
  it("looks at the cost of the moment, and may rest none", () => {
    const g = set({ hand: [`k:${ME2}`], foe: FOE_COST, theirs: ["d:OP10-081", `a:${C4}`] });
    play(g, "k");
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  const LEAD6 = "ST10-002"; // Leader with 6000 power
  it("attacking, takes the power of the opposing Leader for the whole turn", () => {
    const g = set({ foe: LEAD6, mine: [`k:${ME2}`] });
    expect(pw(g, "k")).toBe(1000);
    attack(g, "k", FOE);
    expect(pw(g, "k")).toBe(6000);
    settle(g);
    expect([g.state.phase, pw(g, "k")]).toEqual(["main", 6000]);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(1000);
  });
  it("copies the power the Leader has at that moment", () => {
    const g = set({ foe: MORE_POWER, foeDon: { leader: 1 }, theirs: [`big:${C8}`], mine: [`k:${ME2}`] });
    expect(pw(g, FOE, "p2")).toBe(6000);
    attack(g, "k", FOE);
    expect(pw(g, "k")).toBe(6000);
  });
  it("changes the base, so its DON!! are added", () => {
    const g = set({ mine: [`k:${ME2}`, `x:${C3}!`], theirs: [`v:${C3}!`], don: { on: { k: 2 } } });
    attack(g, "k", "v");
    expect([pw(g, "k"), pw(g, "x")]).toEqual([7000, 5000]);
  });
  it("does not follow the Leader afterwards", () => {
    const g = set({ mine: [`k:${ME2}`], foeHand: ["e:OP06-059"], foeDon: { active: 5 } });
    attack(g, "k", FOE);
    toCounter(g);
    counterEvent(g, "e");
    pick(g, FOE);
    expect([pw(g, FOE, "p2"), pw(g, "k")]).toEqual([6000, 5000]);
  });
});

describe("OP16-040 Gum-Gum Hammer Rifle", () => {
  const E = "OP16-040";
  const pair = ["l:P-022", "g:OP16-037"];
  const go = (t: Table = {}) => {
    const g = set({ hand: [`e:${E}`], mine: pair, theirs: [`a:${C6}!`, `b:${C7}!`, `c:${C3}`, `d:${C3}!`], ...t });
    play(g, "e");
    return g;
  };
  it("with both names, keeps a rested one of cost 6 or less rested for one Refresh Phase", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect(offers(g)).toEqual([]);
    untilTurn(g, 12);
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), isRested(g, "p2", "d")]).toEqual([true, false, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("counts a Leader of that name, and may choose none", () => {
    const g = go({ lead: "ST14-001", mine: [pair[1]!] });
    expect(targets(g)).toEqual(["a", "d"]);
    decline(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("does nothing when one of the two is missing or on the other side", () => {
    expect(offers(go({ mine: [pair[0]!] }))).toEqual([]);
    expect(offers(go({ mine: [pair[1]!] }))).toEqual([]);
    expect(offers(go({ mine: [pair[0]!], theirs: [`a:${C6}!`, "g:OP16-037"] }))).toEqual([]);
  });
  it("[Counter] gives our Leader 3000 for the battle, without conditions", () => {
    const g = set({ turn: "p2", hand: [`e:${E}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter] helps the Leader only", () => {
    const g = set({ turn: "p2", hand: [`e:${E}`], mine: [`x:${C3}!`] });
    attack(g, FOE, "x");
    toCounter(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finish(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP16-043 Usopp", () => {
  const LEAD = "OP15-002"; // Dressrosa Leader
  const t = { lead: LEAD, mine: ["k:OP16-043"], theirs: [`a:${C5}`, `b:${C6}`] };
  const tired = (g: Game) => g.state.players.p1.leaderRested;
  it("K.O.'d, rests a Dressrosa Leader to return one of cost 5 or less", () => {
    const g = blast("k", t);
    expect(g.player).toBe("p1");
    accept(g);
    pick(g, ME);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([board(g, "p2"), hand(g, "p2"), tired(g)]).toEqual([["b"], ["a"], true]);
  });
  it("can rest a Dressrosa Stage instead", () => {
    const g = fallen("k", { ...t, lead: "FIX-LEADER-R", stage: "OP04-096" });
    accept(g);
    pick(g, "stage");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([hand(g, "p2"), g.state.players.p1.stage?.rested, tired(g)]).toEqual([["a"], true, false]);
  });
  it("lets us choose between the Leader and the Stage", () => {
    const g = blast("k", { ...t, stage: "OP04-096" });
    accept(g);
    expect(targets(g)).toEqual([ME, "stage"].sort());
    take(g, "stage");
    expect([tired(g), g.state.players.p1.stage?.rested]).toEqual([false, true]);
  });
  it("needs an active one of that type", () => {
    for (const x of [{ lead: "FIX-LEADER-R" }, { tired: true }, { tired: true, stage: "OP04-096!" }, { lead: "FIX-LEADER-R", stage: "OP05-117" }]) {
      const g = blast("k", { ...t, ...x });
      expect([offers(g), hand(g, "p2").includes("a")]).toEqual([[], false]);
    }
  });
  it("may not pay", () => {
    const g = blast("k", t);
    finish(g);
    expect([tired(g), board(g, "p2")]).toEqual([false, ["a", "b"]]);
  });
  it("blocks", () => {
    expect([blocks("k", t), blocks("k", { mine: ["k:OP16-043!"] })]).toEqual([true, false]);
  });
});

describe("OP16-047 Donquixote Doflamingo", () => {
  const cardsOf = (n: number) => [`a:${base}`, `b:${C3}`, `c:${C4}`, `d:${C5}`, `e:${C6}`, `f:${C7}`, `g:${C8}`, `h:${C2}`, `i:${SPARE}`].slice(0, n);
  const go = (n: number, t: Table = {}) => set({ mine: ["k:OP16-047"], foeHand: cardsOf(n), hand: ["own:FIX-001"], ...t });
  const use = (g: Game) => {
    activate(g, "k");
    accept(g);
  };
  const send = (first: string, second: string) => {
    const g = go(8);
    use(g);
    take(g, first);
    take(g, second);
    if (asksOrder(g)) order(g, 0, 1);
    return deck(g, "p2").slice(-2);
  };
  it("rests, and an opponent with eight cards chooses two to put under the deck", () => {
    const g = go(8);
    use(g);
    expect([g.player, targets(g).length, canDecline(g)]).toEqual(["p2", 8, false]);
    take(g, "c");
    take(g, "f");
    anyOrder(g);
    expect([hand(g, "p2").length, sorted(deck(g, "p2").slice(-2)), isRested(g, "p1", "k"), hand(g, "p1"), g.player]).toEqual([6, ["c", "f"], true, ["own"], "p1"]);
  });
  it("lets the opponent decide the order", () => {
    expect(send("c", "f").join()).not.toBe(send("f", "c").join());
  });
  it("does nothing with seven, but can be used", () => {
    const g = go(7);
    expect(canActivate(g, "k")).toBe(true);
    use(g);
    expect([offers(g), hand(g, "p2").length, isRested(g, "p1", "k")]).toEqual([[], 7, true]);
  });
  it("must be active, and may have just been played", () => {
    expect(canActivate(go(8, { mine: ["k:OP16-047!"] }), "k")).toBe(false);
    expect(canActivate(go(8, { mine: ["k:OP16-047*"] }), "k")).toBe(true);
  });
});

describe("OP16-049 Portgas.D.Ace", () => {
  it("rests to draw a card", () => {
    const g = set({ mine: ["k:OP16-049"] });
    activate(g, "k");
    accept(g);
    expect([hand(g, "p1"), isRested(g, "p1", "k"), canActivate(g, "k")]).toEqual([["p1-deck-1"], true, false]);
  });
  it("must be active, may have just been played, and only in our turn", () => {
    expect(canActivate(set({ mine: ["k:OP16-049!"] }), "k")).toBe(false);
    expect(canActivate(set({ mine: ["k:OP16-049*"] }), "k")).toBe(true);
    expect(canActivate(set({ turn: "p2", mine: ["k:OP16-049"] }), "k")).toBe(false);
  });
  it("does it again in the next turn", () => {
    const g = set({ mine: ["k:OP16-049"] });
    activate(g, "k");
    accept(g);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
});

describe("OP16-050 Miss Olive", () => {
  const go = (mine: string[]) => {
    const g = set({ hand: ["k:OP16-050", `h:${C4}`], mine });
    play(g, "k");
    return g;
  };
  it("returns one of ours of cost 2 or more to draw two and trash one", () => {
    const g = go([`one:${base}`, `two:${SPARE}`]);
    accept(g);
    expect(targets(g)).toEqual(["k", "two"]);
    take(g, "two");
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2", "two"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([sorted(hand(g, "p1")), trash(g, "p1"), board(g, "p1")]).toEqual([["p1-deck-1", "p1-deck-2", "two"], ["h"], ["one", "k"]]);
  });
  it("can return itself", () => {
    const g = go([`one:${base}`]);
    accept(g);
    pick(g, "k");
    take(g, "p1-deck-1");
    expect([sorted(hand(g, "p1")), board(g, "p1"), trash(g, "p1")]).toEqual([["h", "k", "p1-deck-2"], ["one"], ["p1-deck-1"]]);
  });
  it("may not pay", () => {
    const g = go([`two:${SPARE}`]);
    finish(g);
    expect([hand(g, "p1"), trash(g, "p1"), board(g, "p1")]).toEqual([["h"], [], ["two", "k"]]);
  });
  it("blocks", () => {
    expect([blocks("k", { mine: ["k:OP16-050"] }), blocks("k", { mine: ["k:OP16-050!"] })]).toEqual([true, false]);
  });
});

describe("OP16-053 Roronoa Zoro", () => {
  const go = (n: number, a = "k") => {
    const g = set({ mine: ["k:OP16-053", `x:${C3}`], hand: same(n, "h") });
    attack(g, a, FOE);
    return g;
  };
  it("attacking with six cards or less in the hand, draws one", () => {
    expect([hand(go(6), "p1").length, hand(go(0), "p1").length]).toEqual([7, 1]);
  });
  it("draws nothing with seven", () => {
    expect(hand(go(7), "p1").length).toBe(7);
  });
  it("draws nothing when another card attacks or when it is played", () => {
    expect(hand(go(2, "x"), "p1").length).toBe(2);
    const g = set({ hand: ["k:OP16-053"] });
    play(g, "k");
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP16-057 Captain Buggy's Our Savior!!", () => {
  const E = "OP16-057";
  const JAIL = "OP16-042";
  const go = (mine: string[], target = ME, t: Table = {}) => {
    const g = set({ turn: "p2", hand: [`e:${E}`], mine, ...t });
    attack(g, FOE, target);
    toCounter(g);
    return g;
  };
  it("with two prisoners, gives 4000 to the Leader or a Character for the battle", () => {
    const g = go([`p:${JAIL}`, `q:${JAIL}!`, `x:${C3}`]);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["p", ME, "q", "x"].sort());
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("can help the attacked Character, or nobody", () => {
    const g = go([`p:${JAIL}`, `q:${JAIL}!`], "q");
    counterEvent(g, "e");
    take(g, "q");
    expect(defense(g)).toBe(10000);
    const h = go([`p:${JAIL}`, `q:${JAIL}`]);
    counterEvent(h, "e");
    decline(h);
    expect(defense(h)).toBe(5000);
  });
  it("gives nothing with one, whatever the opponent or the hand has", () => {
    const g = go([`p:${JAIL}`, "o:OP16-046"], ME, { theirs: [`f:${JAIL}`], hand: [`e:${E}`, `z:${JAIL}`] });
    if (canCounter(g, "e")) {
      counterEvent(g, "e");
      pick(g, ME);
    }
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger] draws two and trashes one", () => {
    const g = hit(E, { hand: [`h:${C3}`] });
    trigger(g);
    expect([targets(g), canDecline(g)]).toEqual([["h", "p1-deck-1", "p1-deck-2"], false]);
    take(g, "h");
    settle(g);
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["p1-deck-1", "p1-deck-2"], ["h", "t"]]);
  });
});

describe("OP16-059 We'll Change This Mission from Sneaky to Flashy!", () => {
  const E = "OP16-059";
  const five = ["p:OP16-042", "q:OP16-046", "w:EB01-032", `x:${base}`, "ev:OP16-057"];
  const go = (t: Table = {}) => {
    const g = set({ hand: [`e:${E}`], top: [...five, "sixth:OP16-042"], don: { active: 9 }, ...t });
    play(g, "e");
    return g;
  };
  it("rests seven DON!! to play two prison Characters of 6000 power or less among five cards", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["p", "q"]);
    take(g, "p");
    take(g, "q");
    expect(asksOrder(g)).toBe(true);
    order(g, 2, 0, 1);
    expect([sorted(board(g, "p1")), active(g, "p1"), rested(g, "p1"), deck(g, "p1")[0], sorted(deck(g, "p1").slice(-3)), hand(g, "p1")]).toEqual([["p", "q"], 1, 8, "sixth", ["ev", "w", "x"], []]);
    expect([isRested(g, "p1", "p"), isRested(g, "p1", "q")]).toEqual([false, false]);
  });
  it("puts the rest under the deck in the order we want", () => {
    const ends = [[0, 1, 2], [2, 1, 0]].map((o) => {
      const g = go();
      accept(g);
      take(g, "p");
      take(g, "q");
      order(g, ...o);
      return deck(g, "p1").slice(-3).join();
    });
    expect(ends[0]).not.toBe(ends[1]);
  });
  it("may play one or none", () => {
    const g = go();
    accept(g);
    take(g, "q");
    finish(g);
    expect([board(g, "p1"), deck(g, "p1").length, deck(g, "p1")[0]]).toEqual([["q"], 25, "sixth"]);
    const h = go();
    accept(h);
    finish(h);
    expect([board(h, "p1"), deck(h, "p1")[0], hand(h, "p1")]).toEqual([[], "sixth", []]);
  });
  it("may not pay, and then looks at nothing", () => {
    const g = go();
    finish(g);
    expect([active(g, "p1"), deck(g, "p1")[0], board(g, "p1")]).toEqual([8, "p", []]);
  });
  it("needs seven active DON!! after its own cost", () => {
    const g = set({ hand: [`e:${E}`], top: five, don: { active: 7, rested: 3 } });
    if (canPlay(g, "e")) {
      play(g, "e");
      expect(offers(g)).toEqual([]);
    }
    expect([deck(g, "p1")[0], board(g, "p1")]).toEqual(["p", []]);
    const h = go({ don: { active: 8 } });
    accept(h);
    expect(targets(h)).toEqual(["p", "q"]);
  });
  it("[Counter] gives our Leader 3000 for the battle", () => {
    const g = set({ turn: "p2", hand: [`e:${E}`], don: { active: 1 } });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect([defense(g), offers(g)]).toEqual([8000, []]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP16-069 Donquixote Doflamingo", () => {
  it("played, adds an active DON!!", () => {
    const g = set({ hand: ["k:OP16-069"], don: { active: 7 } });
    play(g, "k");
    howMany(g, 1);
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 7]);
  });
  it("does it at every attack too", () => {
    const g = set({ mine: ["k:OP16-069", `x:${C3}`], don: { active: 1, rested: 2 } });
    attack(g, "k", FOE);
    howMany(g, 1);
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 2]);
    settle(g);
    attack(g, "x", FOE);
    expect([offers(g), onField(g)]).toEqual([[], 4]);
  });
  it("may add none", () => {
    const g = set({ hand: ["k:OP16-069"], don: { active: 7 } });
    play(g, "k");
    expect(canDecline(g)).toBe(true);
    howMany(g, 0);
    expect(onField(g)).toBe(7);
  });
  it("adds none when the DON!! deck is empty", () => {
    const g = set({ hand: ["k:OP16-069"] });
    play(g, "k");
    finish(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 7]);
  });
});

describe("OP16-071 Benevolent King of the Waves", () => {
  const go = (...own: string[]) => {
    const g = set({ hand: ["k:OP16-071", ...own], don: { active: 4 } });
    play(g, "k");
    return g;
  };
  it("played, may trash any card of the hand to add a rested DON!!", () => {
    const g = go(`a:${base}`, "b:OP16-059");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    howMany(g, 1);
    accept(g);
    expect([trash(g, "p1"), hand(g, "p1"), active(g, "p1"), rested(g, "p1")]).toEqual([["b"], ["a"], 1, 4]);
  });
  it("may trash nothing, and cannot pay with an empty hand", () => {
    const g = go(`a:${base}`);
    finish(g);
    expect([hand(g, "p1"), onField(g)]).toEqual([["a"], 4]);
    const h = go();
    expect([offers(h), onField(h)]).toEqual([[], 4]);
  });
  const t = { mine: ["k:OP16-071"], hand: [`a:${base}`], don: { active: 4 } };
  it("K.O.'d, adds a rested DON!! for free", () => {
    for (const g of [blast("k", t), fallen("k", t)]) {
      howMany(g, 1);
      accept(g);
      expect([active(g, "p1"), rested(g, "p1"), hand(g, "p1"), trash(g, "p1")]).toEqual([4, 1, ["a"], ["k"]]);
    }
  });
  it("may add none when K.O.'d", () => {
    const g = blast("k", t);
    expect(canDecline(g)).toBe(true);
    howMany(g, 0);
    expect(onField(g)).toBe(4);
  });
  it("adds none when it is returned to the hand", () => {
    const g = foePlays(BOUNCE, "k", t);
    expect([offers(g), onField(g)]).toEqual([[], 4]);
  });
});
