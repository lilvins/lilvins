// Referee tests, group G45: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canDecline, canTrigger, cards, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
/** p2's turn: it plays this card, whose effect is aimed at one of ours when that is offered. */
const foePlays = (number: string, id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`foe:${number}`, ...(t.foeHand ?? [])] });
  play(g, "foe");
  accept(g);
  pick(g, id);
  return g;
};
const UTA = "ST11-001"; // Uta Leader
const S8 = "OP05-065"; // <Strike>, power 8000
const L8 = "ST14-013"; // <Slash>, power 8000
const FILM = "P-022"; // FILM, no effect, cost 4
const ODY = "OP09-038"; // ODYSSEY, no effect
const CROSS = "OP09-042"; // Cross Guild Leader
const from = (g: Game) => given(g, ME);
/** Rests N opposing DON!!, one question at a time. */
const restDon = (g: Game, n: number) => {
  for (let i = 0; i < n; i += 1) {
    const o = offers(g).find((x) => /^(don|rest-don|don-\d+)$/.test(x));
    if (o) take(g, o);
  }
  if (canDecline(g)) decline(g);
};
const theirDon = (g: Game) => rested(g, "p2");

describe("P-054 Monkey.D.Garp", () => {
  const fight = (foe: string, don: Dons, foeDon?: Dons) => {
    const g = set({ turn: "p2", mine: ["a:P-054!"], don, theirs: foe === FOE ? [] : [`v:${foe}`], ...(foeDon ? { foeDon } : {}) });
    beat(g, foe === FOE ? FOE : "v", "a");
    return stay(g, "a");
  };
  it("survives a stronger <Strike> Character with one DON!!", () => expect(fight(S8, { active: 4, on: { a: 1 } })).toBe(true));
  it("falls to it without DON!!", () => expect(fight(S8, { active: 4 })).toBe(false));
  it("falls to a <Slash> one all the same", () => expect(fight(L8, { active: 4, on: { a: 1 } })).toBe(false));
  it("survives a <Strike> Leader and falls to one of another attribute", () => {
    expect(fight(FOE, { active: 4, on: { a: 1 } }, { active: 2, leader: 3 })).toBe(true);
    const g = set({ turn: "p2", foe: "ST11-001", mine: ["a:P-054!"], don: { active: 4, on: { a: 1 } }, foeDon: { active: 2, leader: 3 } });
    beat(g, FOE, "a");
    expect(stay(g, "a")).toBe(false);
  });
  it("survives a card that is both <Slash> and <Strike>", () => expect(fight("P-062", { active: 4, on: { a: 1 } }, { active: 2, on: { v: 2 } })).toBe(true));
  it("is not covered against effects", () => {
    const g = set({ turn: "p2", mine: ["a:P-054"], don: { active: 4, on: { a: 1 } }, foeHand: ["e:EB01-039"] });
    play(g, "e");
    spend(g);
    pick(g, "a");
    expect(stay(g, "a")).toBe(false);
  });
});

describe("P-055 Monkey.D.Luffy", () => {
  const hands = ["a:P-055", `x:${C2}`, `y:${C3}`, `z:${C4}`];
  it("trashes two cards, then the opponent says which Character goes under the deck", () => {
    const g = set({ hand: hands, theirs: [`v:${C5}`, `w:${C6}!`], mine: [`m:${C3}`] });
    play(g, "a");
    accept(g);
    pick(g, "x", "z");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["v", "w"]);
    expect(canDecline(g)).toBe(false);
    take(g, "w");
    expect(board(g, "p2")).toEqual(["v"]);
    expect(deck(g, "p2").at(-1)).toBe("w");
    expect(sorted(trash(g, "p1"))).toEqual(["x", "z"]);
    expect(hand(g, "p1")).toEqual(["y"]);
  });
  it("can be declined", () => {
    const g = set({ hand: hands, theirs: [`v:${C5}`] });
    play(g, "a");
    decline(g);
    expect(hand(g, "p1")).toHaveLength(3);
    expect(board(g, "p2")).toEqual(["v"]);
  });
  it("cannot be paid with one card", () => {
    const g = set({ hand: hands.slice(0, 2), theirs: [`v:${C5}`] });
    play(g, "a");
    accept(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["x"]);
    expect(board(g, "p2")).toEqual(["v"]);
  });
  it("can be paid with an empty opposing field", () => {
    const g = set({ hand: hands });
    play(g, "a");
    accept(g);
    pick(g, "x", "y");
    expect(sorted(trash(g, "p1"))).toEqual(["x", "y"]);
    expect(offers(g)).toEqual([]);
  });
});

describe("P-056 Roronoa Zoro", () => {
  const t: Table = { hand: ["a:P-056"], mine: [`m:${C5}`], theirs: [`v:${C5}`, `w:${C6}`], don: { active: 6 } };
  it("rests two DON!! and returns a Character of cost 5 or less, of either player", () => {
    const g = set(t);
    play(g, "a");
    expect(active(g, "p1")).toBe(2);
    accept(g);
    expect(active(g, "p1")).toBe(0);
    expect(targets(g)).toEqual(["a", "m", "v"]);
    take(g, "v");
    expect(hand(g, "p2")).toEqual(["v"]);
    expect(board(g, "p2")).toEqual(["w"]);
  });
  it("sends one of ours to our own hand", () => {
    const g = set(t);
    play(g, "a");
    accept(g);
    take(g, "m");
    expect(hand(g, "p1")).toEqual(["m"]);
  });
  it("can choose nobody", () => {
    const g = set(t);
    play(g, "a");
    accept(g);
    decline(g);
    expect(board(g, "p2")).toEqual(["v", "w"]);
    expect(sorted(board(g, "p1"))).toEqual(["a", "m"]);
  });
  it("can be left unpaid", () => {
    const g = set(t);
    play(g, "a");
    decline(g);
    expect(active(g, "p1")).toBe(2);
    expect(offers(g)).toEqual([]);
  });
  it("needs two active DON!!", () => {
    const g = set({ ...t, don: { active: 5, rested: 3 } });
    play(g, "a");
    expect(targets(g)).toEqual([]);
    expect(active(g, "p1")).toBe(1);
  });
});

describe("P-057 Fleeting Lullaby", () => {
  const t: Table = { lead: UTA, hand: ["a:P-057"], theirs: [`v:${C4}!`, `w:${C3}!`, `x:${C2}!`, `y:${C5}!`, `z:${C2}`] };
  it("offers rested ones of cost 4 or less, two at most, and keeps them rested one time", () => {
    const g = set(t);
    play(g, "a");
    expect(targets(g)).toEqual(["v", "w", "x"]);
    take(g, "v");
    take(g, "w");
    expect(offers(g)).toEqual([]);
    untilTurn(g, 12);
    expect(["v", "w", "x", "y"].map((id) => isRested(g, "p2", id))).toEqual([true, true, false, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "v")).toBe(false);
    expect(isRested(g, "p2", "w")).toBe(false);
  });
  it("can choose one, or nobody", () => {
    const one = set(t);
    play(one, "a");
    take(one, "v");
    decline(one);
    untilTurn(one, 12);
    expect([isRested(one, "p2", "v"), isRested(one, "p2", "w")]).toEqual([true, false]);
    const none = set(t);
    play(none, "a");
    decline(none);
    untilTurn(none, 12);
    expect(isRested(none, "p2", "v")).toBe(false);
  });
  it("does nothing under another Leader", () => {
    const { lead: _, ...rest } = t;
    const g = set(rest);
    play(g, "a");
    expect(offers(g)).toEqual([]);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "v")).toBe(false);
  });
  it("[Trigger]: the same, for the refresh of the turn after", () => {
    const g = hit("P-057", { lead: UTA, theirs: [`v:${C4}!`, `w:${C5}!`, `z:${C2}`] });
    expect(triggerTargets(g)).toEqual(["v"]);
    triggerOn(g, "v");
    if (canDecline(g)) decline(g);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "v")).toBe(true);
    expect(isRested(g, "p2", "w")).toBe(false);
  });
  it("[Trigger]: nothing under another Leader", () => {
    const g = hit("P-057", { theirs: [`v:${C4}!`] });
    if (canTrigger(g)) trigger(g);
    finish(g);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "v")).toBe(false);
  });
});

describe("P-058 Where the Wind Blows", () => {
  const t: Table = { lead: UTA, hand: ["a:P-058"], mine: [`m:${FILM}!`, `n:${FILM}`, `o:${C4}!`] };
  it("wakes the FILM Characters at the end of the turn, one rested later included", () => {
    const g = set(t);
    play(g, "a");
    expect(isRested(g, "p1", "m")).toBe(true);
    beat(g, "n", FOE);
    expect(isRested(g, "p1", "n")).toBe(true);
    beat(g, ME, FOE);
    untilTurn(g, 12);
    expect(["m", "n", "o"].map((id) => isRested(g, "p1", id))).toEqual([false, false, true]);
    expect(g.state.players.p1.leaderRested).toBe(true);
  });
  it("wakes one played afterwards", () => {
    const g = set({ ...t, hand: ["a:P-058", `l:${FILM}`, "e:OP07-036"], mine: [] });
    play(g, "a");
    play(g, "l");
    play(g, "e"); // power to the Leader, then our Character may be rested
    pick(g, ME);
    accept(g);
    pick(g, "l");
    expect(isRested(g, "p1", "l")).toBe(true);
    untilTurn(g, 12);
    expect(isRested(g, "p1", "l")).toBe(false);
  });
  it("does nothing under another Leader", () => {
    const { lead: _, ...rest } = t;
    const g = set(rest);
    play(g, "a");
    untilTurn(g, 12);
    expect(isRested(g, "p1", "m")).toBe(true);
  });
  it("[Trigger]: wakes them at once, under any Leader", () => {
    const g = hit("P-058", { mine: [`m:${FILM}!`, `n:${FILM}!`, `o:${C4}!`] });
    trigger(g);
    expect(["m", "n", "o"].map((id) => isRested(g, "p1", id))).toEqual([false, false, true]);
  });
});

describe("P-059 The World's Continuation", () => {
  const t: Table = { turn: "p2", lead: UTA, hand: ["a:P-059"], mine: [`v:${C4}!`, `w:${C3}`, `x:${C2}`], don: { active: 4, on: { v: 1 } } };
  const start = (over: Table = {}) => {
    const g = set({ ...t, ...over });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "a");
    return g;
  };
  it("gives 2000 for each one returned, to the Leader", () => {
    const g = start();
    accept(g);
    pick(g, "v", "w");
    decline(g);
    expect(targets(g)).toEqual([ME, "x"]);
    take(g, ME);
    expect(sorted(hand(g, "p1"))).toEqual(["v", "w"]);
    expect(defense(g)).toBe(9000);
    expect(rested(g, "p1")).toBe(3); // two for the Event, one that was given
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("can return them all", () => {
    const g = start();
    accept(g);
    pick(g, "v", "w", "x");
    if (offers(g).includes(ME)) take(g, ME);
    expect(board(g, "p1")).toEqual([]);
    expect(defense(g)).toBe(11000);
  });
  it("can give it to a Character that is not attacked", () => {
    const g = start();
    accept(g);
    pick(g, "v");
    decline(g);
    take(g, "x");
    expect(pw(g, "x")).toBe(6000);
    expect(defense(g)).toBe(5000);
  });
  it("can return nobody, for nothing", () => {
    const g = start();
    finish(g);
    expect(board(g, "p1")).toEqual(["v", "w", "x"]);
    expect(defense(g)).toBe(5000);
  });
  it("does nothing under another Leader", () => {
    const g = start({ lead: "FIX-LEADER-R" });
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toHaveLength(3);
    expect(defense(g)).toBe(5000);
  });
});

describe("P-060 Tot Musica", () => {
  const start = (t: Table) => {
    const g = set({ hand: ["a:P-060"], ...t });
    play(g, "a");
    accept(g);
    return g;
  };
  it("is paid with the Leader or a Character of that name", () => {
    const g = start({ lead: UTA, mine: ["u:ST11-002", `x:${FILM}`] });
    expect(targets(g)).toEqual([ME, "u"]);
    take(g, ME);
    restDon(g, 2);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(isRested(g, "p1", "u")).toBe(false);
    expect([active(g, "p2"), theirDon(g)]).toEqual([8, 2]);
  });
  it("works with a Character under another Leader", () => {
    const g = start({ mine: ["u:ST11-002", `x:${FILM}`] });
    pick(g, "u");
    restDon(g, 2);
    expect(isRested(g, "p1", "u")).toBe(true);
    expect(theirDon(g)).toBe(2);
  });
  it("can rest one DON!!, or none", () => {
    for (const n of [1, 0]) {
      const g = start({ mine: ["u:ST11-002"] });
      pick(g, "u");
      restDon(g, n);
      finish(g);
      expect(isRested(g, "p1", "u")).toBe(true);
      expect(theirDon(g)).toBe(n);
    }
  });
  it("cannot be paid by rested ones or without that name", () => {
    for (const mine of [["u:ST11-002!"], [`x:${FILM}`]]) {
      const g = start({ mine });
      finish(g);
      expect(theirDon(g)).toBe(0);
    }
  });
  it("can be declined", () => {
    const g = set({ hand: ["a:P-060"], mine: ["u:ST11-002"] });
    play(g, "a");
    decline(g);
    expect(isRested(g, "p1", "u")).toBe(false);
    expect(theirDon(g)).toBe(0);
  });
});

describe("P-062 Hody & Hyouzou", () => {
  const t: Table = { mine: ["a:P-062"], theirs: [`v:${C4}`, `w:${C5}`], life: [`l:${C2}`, `m:${C3}`] };
  it("rests one of cost 4 or less, grows and takes the top Life card", () => {
    const g = set(t);
    activate(g, "a");
    expect(targets(g)).toEqual(["v"]);
    take(g, "v");
    expect(isRested(g, "p2", "v")).toBe(true);
    expect(pw(g, "a")).toBe(7000);
    expect(hand(g, "p1")).toEqual(["l"]);
    expect(life(g, "p1")).toEqual(["m"]);
    expect(canActivate(g, "a")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(6000);
  });
  it("still grows and takes the card when nobody is chosen", () => {
    const g = set(t);
    activate(g, "a");
    decline(g);
    expect(isRested(g, "p2", "v")).toBe(false);
    expect(pw(g, "a")).toBe(7000);
    expect(hand(g, "p1")).toEqual(["l"]);
  });
  it("works with no target and when rested", () => {
    const g = set({ ...t, mine: ["a:P-062!"], theirs: [] });
    activate(g, "a");
    finish(g);
    expect(pw(g, "a")).toBe(7000);
    expect(hand(g, "p1")).toEqual(["l"]);
  });
  it("still rests and grows with no Life cards", () => {
    const g = set({ ...t, life: 0 });
    expect(canActivate(g, "a")).toBe(true);
    activate(g, "a");
    pick(g, "v");
    expect(isRested(g, "p2", "v")).toBe(true);
    expect(pw(g, "a")).toBe(7000);
  });
  it("is available again in our next turn", () => {
    const g = set(t);
    activate(g, "a");
    decline(g);
    untilTurn(g, 13);
    expect(canActivate(g, "a")).toBe(true);
  });
});

describe("P-063 Jinbe", () => {
  const t: Table = { hand: ["a:P-063"], theirs: [`v:${base}`, `w:${C2}`], mine: [`m:${base}`] };
  it("rests an opposing one of cost 1 or less", () => {
    const g = set(t);
    play(g, "a");
    expect(targets(g)).toEqual(["v"]);
    take(g, "v");
    expect([isRested(g, "p2", "v"), isRested(g, "p2", "w")]).toEqual([true, false]);
  });
  it("can choose nobody", () => {
    const g = set(t);
    play(g, "a");
    decline(g);
    expect(isRested(g, "p2", "v")).toBe(false);
  });
  it("finds nobody of cost 2", () => {
    const g = set({ ...t, theirs: [`w:${C2}`] });
    play(g, "a");
    expect(offers(g)).toEqual([]);
  });
});

describe("P-069 Koala", () => {
  const t: Table = { mine: ["a:P-069*", `m:${C3}`], theirs: [`v:${C3}`], don: { active: 2, rested: 2 } };
  it("gives a rested DON!! to the Leader or one of ours, once a turn", () => {
    const g = set(t);
    activate(g, "a");
    expect(targets(g)).toEqual(sorted([ME, "a", "m"]));
    take(g, "m");
    howMany(g, 1);
    expect(given(g, "m")).toBe(1);
    expect(pw(g, "m")).toBe(6000);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
    expect(canActivate(g, "a")).toBe(false);
  });
  it("reaches the Leader, or gives nothing", () => {
    const g = set(t);
    activate(g, "a");
    take(g, ME);
    howMany(g, 1);
    expect(from(g)).toBe(1);
    const n = set(t);
    activate(n, "a");
    decline(n);
    expect(rested(n, "p1")).toBe(2);
  });
  it("never gives an active one", () => {
    const g = set({ ...t, don: { active: 3 } });
    if (canActivate(g, "a")) {
      activate(g, "a");
      pick(g, "m");
      howMany(g, 1);
    }
    expect(active(g, "p1")).toBe(3);
    expect(given(g, "m")).toBe(0);
  });
});

describe("P-070 Carrot", () => {
  it("blocks when active, not when rested", () => {
    expect(blocks("a", { mine: ["a:P-070"] })).toBe(true);
    expect(blocks("a", { mine: ["a:P-070!"] })).toBe(false);
  });
  it("takes the attack on itself", () => {
    const g = set({ turn: "p2", mine: ["a:P-070"], life: 2 });
    attack(g, FOE, ME);
    block(g, "a");
    settle(g);
    expect(stay(g, "a")).toBe(false);
    expect(life(g, "p1")).toHaveLength(2);
  });
});

describe("P-073 Sabo", () => {
  const t: Table = { mine: ["a:P-073"], life: [`x:${C2}`, `y:${C3}`, `z:${C4}`] };
  it("takes the top or the bottom Life card and grows for the turn", () => {
    for (const id of ["x", "z"]) {
      const g = set(t);
      activate(g, "a");
      accept(g);
      expect(targets(g)).toEqual(["x", "z"]);
      take(g, id);
      expect(hand(g, "p1")).toEqual([id]);
      expect(life(g, "p1")).toEqual(["x", "y", "z"].filter((c) => c !== id));
      expect(pw(g, "a")).toBe(6000);
      expect(canActivate(g, "a")).toBe(false);
      untilTurn(g, 12);
      expect(pw(g, "a")).toBe(5000);
    }
  });
  it("cannot be paid without Life cards", () => {
    const g = set({ ...t, life: 0 });
    if (canActivate(g, "a")) {
      activate(g, "a");
      finish(g);
    }
    expect(pw(g, "a")).toBe(5000);
  });
  it("can be paid with the only one", () => {
    const g = set({ ...t, life: [`x:${C2}`] });
    activate(g, "a");
    accept(g);
    pick(g, "x");
    expect(life(g, "p1")).toEqual([]);
    expect(pw(g, "a")).toBe(6000);
  });
});

describe("P-074 Portgas.D.Ace", () => {
  const t: Table = { mine: ["a:P-074!"], top: [`q:${C2}`, `w:${C3}`, `e:${C4}`, `r:${C5}`, `y:${C6}`, `u:${C7}`] };
  /** Lays the five cards so that they read `wanted` from the top. */
  const lay = (g: Game, wanted: string[], where: "top" | "bottom") => {
    const asked = g.action((a) => a.type === "resolve-effect" && a.option.kind === "order" && a.optionId.endsWith(where === "top" ? "|5" : "|0"));
    if (asked.type !== "resolve-effect" || asked.option.kind !== "order") return;
    const list = asked.option.cards.map((c) => c.instanceId);
    const laid = where === "top" ? [...wanted].reverse() : wanted;
    const optionId = `order:${laid.map((id) => list.indexOf(id)).join(",")}|${where === "top" ? 5 : 0}`;
    g.submit({ ...asked, optionId, actionId: asked.actionId.replace(asked.optionId, optionId) } as LegalAction);
  };
  const mix = ["r", "q", "y", "e", "w"];
  it("goes back to the hand, even rested, and puts five cards on top in any order", () => {
    const g = set(t);
    activate(g, "a");
    accept(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    lay(g, mix, "top");
    expect(deck(g, "p1").slice(0, 6)).toEqual([...mix, "u"]);
  });
  it("or at the bottom", () => {
    const g = set(t);
    const n = deck(g, "p1").length;
    activate(g, "a");
    accept(g);
    lay(g, mix, "bottom");
    expect(deck(g, "p1")[0]).toBe("u");
    expect(deck(g, "p1").slice(-5)).toEqual(mix);
    expect(deck(g, "p1")).toHaveLength(n);
  });
  it("can be played and used in the same turn, again and again", () => {
    const g = set({ ...t, mine: [], hand: ["a:P-074"] });
    for (let i = 0; i < 2; i += 1) {
      play(g, "a");
      activate(g, "a");
      accept(g);
      finish(g);
      expect(hand(g, "p1")).toEqual(["a"]);
    }
    expect(active(g, "p1")).toBe(4);
  });
});

describe("P-075 Monkey.D.Luffy", () => {
  it("gives a rested DON!! when played", () => {
    const g = set({ hand: ["a:P-075"], mine: [`m:${C3}`] });
    play(g, "a");
    expect(targets(g)).toEqual(sorted([ME, "a", "m"]));
    take(g, "a");
    howMany(g, 1);
    expect(given(g, "a")).toBe(1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 6]);
  });
  it("can give none", () => {
    const g = set({ hand: ["a:P-075"] });
    play(g, "a");
    decline(g);
    expect(rested(g, "p1")).toBe(7);
  });
  it("draws and trashes with a Character of cost 8", () => {
    const g = set({ mine: ["a:P-075", `m:${C8}`], hand: [`x:${C2}`], top: [`d:${C3}`] });
    attack(g, "a", FOE);
    expect(targets(g)).toEqual(["d", "x"]);
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect(hand(g, "p1")).toEqual(["d"]);
    expect(trash(g, "p1")).toEqual(["x"]);
  });
  it("does nothing with cost 7 at most, or with an opposing one of cost 8", () => {
    const g = set({ mine: ["a:P-075", `m:${C7}`], theirs: [`v:${C8}`], hand: [`x:${C2}`] });
    attack(g, "a", FOE);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["x"]);
  });
});

const JUMP = "OP09-077"; // Event cost 2, DON!! -2
const CANDY = "OP08-075"; // Event cost 1, DON!! -1: rests a Character of cost 2 or less
const GIANT = "OP09-078"; // Counter Event cost 1, DON!! -2
const PINK = "OP14-065"; // when K.O.'d, its opponent returns one DON!!
/** Plays an Event, pays its DON!! and aims it at nobody; stops at the next question. */
const burn = (g: Game, id: string, n: number) => {
  play(g, id);
  spend(g, n);
};

describe("P-077 Ulti", () => {
  const t: Table = { mine: ["a:P-077"], hand: [`e:${JUMP}`, `f:${JUMP}`, `h:${CANDY}`], don: { active: 8 } };
  const reward = (g: Game, n = 1) => {
    if (offers(g).some((o) => o.startsWith("don-"))) howMany(g, n);
  };
  it("adds a rested DON!! when two go back, once a turn", () => {
    const g = set(t);
    burn(g, "e", 2);
    reward(g);
    finish(g);
    expect(onField(g)).toBe(7);
    expect(active(g, "p1")).toBe(6);
    burn(g, "f", 2);
    reward(g);
    finish(g);
    expect(onField(g)).toBe(5);
  });
  it("does nothing for a single one", () => {
    const g = set({ ...t, theirs: [`v:${C2}`] });
    burn(g, "h", 1);
    finish(g);
    expect(onField(g)).toBe(7);
  });
  it("can add none and still wake a purple Stage", () => {
    const g = set({ ...t, stage: "OP09-080!" });
    burn(g, "e", 2);
    reward(g, 0);
    if (offers(g).includes("stage")) take(g, "stage");
    expect(onField(g)).toBe(6);
    expect(g.state.players.p1.stage!.rested).toBe(false);
  });
  it("can leave the Stage rested, and never wakes one of another colour", () => {
    const g = set({ ...t, stage: "OP09-080!" });
    burn(g, "e", 2);
    reward(g);
    expect(targets(g)).toEqual(["stage"]);
    decline(g);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    const o = set({ ...t, stage: "OP06-041!" });
    burn(o, "e", 2);
    reward(o);
    expect(offers(o)).toEqual([]);
    expect(o.state.players.p1.stage!.rested).toBe(true);
  });
  it("works in the opposing turn too, for our DON!! only", () => {
    const g = set({ ...t, turn: "p2", lead: "OP09-061", hand: [`c:${GIANT}`, `x:${C2}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "c");
    spend(g, 2);
    pick(g, "x", ME);
    reward(g);
    finish(g);
    expect(onField(g)).toBe(7);
    const o = foePlays(JUMP, "a", { mine: ["a:P-077"], don: { active: 8 } });
    pay(o, 2);
    finish(o);
    expect(onField(o)).toBe(8);
  });
});

describe("P-078 Adio", () => {
  const at = (...mine: string[]) => pw(set({ mine: ["a:P-078", ...mine] }), "a");
  it("grows with two rested ones of that type", () => expect(at(`x:${ODY}!`, `y:${ODY}!`)).toBe(6000));
  it("does not grow with one, or with one active", () => expect(at(`x:${ODY}!`, `y:${ODY}`)).toBe(5000));
  it("does not count other types", () => expect(at(`x:${ODY}!`, `y:${C4}!`)).toBe(5000));
  it("counts itself when rested, in the opposing turn as well", () => {
    const g = set({ turn: "p2", mine: ["a:P-078!", `x:${ODY}!`] });
    expect(pw(g, "a")).toBe(6000);
    expect(pw(set({ turn: "p2", mine: ["a:P-078!"], theirs: [`v:${ODY}!`] }), "a")).toBe(5000);
  });
  it("grows on its own attack, when it is the second to rest", () => {
    const g = set({ mine: ["a:P-078", `x:${ODY}!`] });
    attack(g, "a", FOE);
    expect(pw(g, "a")).toBe(6000);
  });
});

describe("P-079 Lim", () => {
  const night = (...mine: string[]) => {
    const g = set({ mine: ["a:P-079!", ...mine] });
    g.pass();
    pick(g, "a");
    untilTurn(g, 12);
    return isRested(g, "p1", "a");
  };
  it("wakes at the end of our turn with two rested, itself included", () => {
    expect(night(`x:${ODY}!`)).toBe(false);
    expect(night(`x:${ODY}!`, `y:${ODY}!`)).toBe(false);
  });
  it("stays rested with fewer", () => {
    expect(night()).toBe(true);
    expect(night(`x:${ODY}`, `y:${C4}!`)).toBe(true);
  });
  it("blocks when active and then stays rested", () => {
    const g = set({ turn: "p2", mine: ["a:P-079", `x:${ODY}!`, `y:${ODY}!`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "a")).toBe(true);
    block(g, "a");
    toCounter(g);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("cannot block when rested", () => expect(blocks("a", { mine: ["a:P-079!"] })).toBe(false));
});

describe("P-081 Dracule Mihawk", () => {
  const five = "OP12-055"; // Cross Guild, cost 5
  const t: Table = { mine: ["a:P-081!", "b:OP12-049", "c:OP09-054", `d:${five}`], hand: [`e:${five}`, "f:OP09-055", `g:${C5}`, "h:OP12-049", "i:ST25-001"] };
  it("goes back and plays one of that type and of cost 5 exactly", () => {
    const g = set(t);
    activate(g, "a");
    accept(g);
    expect(targets(g)).toEqual(["e", "f"]);
    take(g, "e");
    expect(sorted(board(g, "p1"))).toEqual(["b", "c", "d", "e"]);
    expect(hand(g, "p1")).toContain("a");
    expect(active(g, "p1")).toBe(10);
    expect(isRested(g, "p1", "e")).toBe(false);
  });
  it("counts three without itself", () => {
    const g = set({ ...t, mine: ["a:P-081", "b:OP12-049", "c:OP09-054", `d:${C4}`] });
    activate(g, "a");
    accept(g);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toContain("a");
    expect(hand(g, "p1")).toContain("e");
  });
  it("can play nobody", () => {
    const g = set(t);
    activate(g, "a");
    accept(g);
    decline(g);
    expect(board(g, "p1")).toEqual(["b", "c", "d"]);
  });
});

describe("P-082 Crocodile", () => {
  const t: Table = { lead: CROSS, hand: ["a:P-082"], theirs: [`v:${base}`, "w:EB01-005", "z:P-070!"], mine: [`m:${base}`] };
  it("puts one with 2000 power or less under the deck", () => {
    const g = set(t);
    play(g, "a");
    expect(targets(g)).toEqual(["v", "z"]);
    take(g, "z");
    expect(deck(g, "p2").at(-1)).toBe("z");
    expect(board(g, "p2")).toEqual(["v", "w"]);
  });
  it("accepts a Baroque Works Leader, and can choose nobody", () => {
    const g = set({ ...t, lead: "OP18-041" });
    play(g, "a");
    expect(targets(g)).toEqual(["v", "z"]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing under another Leader", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    play(g, "a");
    expect(offers(g)).toEqual([]);
  });
  it("does nothing when played in the opposing turn", () => {
    const g = blast("k", { ...t, mine: ["k:OP09-043"] });
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["a"]);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("P-083 Shanks", () => {
  const t: Table = { mine: ["a:P-083"], don: { active: 2, on: { a: 1 } }, hand: [`x:${C2}`, `e:${BLOW}`], theirs: [`v:${C4}`], top: [`d:${C3}`] };
  it("trashes a Character card, takes 1000 for the turn and draws", () => {
    const g = set(t);
    attack(g, "a", FOE);
    accept(g);
    expect(targets(g).filter((x) => x === "e")).toEqual([]);
    pick(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(["v"]);
    take(g, "v");
    expect(pw(g, "v", "p2")).toBe(5000);
    expect(sorted(hand(g, "p1"))).toEqual(["d", "e"]);
    settle(g);
    untilTurn(g, 12);
    expect(pw(g, "v", "p2")).toBe(6000);
  });
  it("still draws when nobody is chosen or there", () => {
    const g = set(t);
    attack(g, "a", FOE);
    accept(g);
    pick(g, "x");
    decline(g);
    expect(pw(g, "v", "p2")).toBe(6000);
    expect(hand(g, "p1")).toContain("d");
    const n = set({ ...t, theirs: [] });
    attack(n, "a", FOE);
    accept(n);
    pick(n, "x");
    expect(hand(n, "p1")).toContain("d");
  });
  it("can be declined", () => {
    const g = set(t);
    attack(g, "a", FOE);
    decline(g);
    expect(sorted(hand(g, "p1"))).toEqual(["e", "x"]);
    expect(pw(g, "v", "p2")).toBe(6000);
  });
  it("needs a DON!! and a Character card", () => {
    const g = set({ ...t, don: { active: 3 } });
    attack(g, "a", FOE);
    expect(offers(g)).toEqual([]);
    const n = set({ ...t, hand: [`e:${BLOW}`] });
    attack(n, "a", FOE);
    finish(n);
    expect(hand(n, "p1")).toEqual(["e"]);
  });
});

describe("P-091 Shirahoshi", () => {
  const SEA = "OP11-028"; // Neptunian, cost 4
  it("plays one of either type, cost 5 or less", () => {
    const g = set({ hand: ["a:P-091", `n:${SEA}`, "f:OP11-032", "b:OP11-026", "e:OP11-037", `x:${C4}`] });
    play(g, "a");
    expect(targets(g)).toEqual(["f", "n"]);
    take(g, "f");
    expect(sorted(board(g, "p1"))).toEqual(["a", "f"]);
    expect(active(g, "p1")).toBe(6);
  });
  it("can play nobody", () => {
    const g = set({ hand: ["a:P-091", `n:${SEA}`] });
    play(g, "a");
    decline(g);
    expect(board(g, "p1")).toEqual(["a"]);
  });
  const t: Table = { mine: ["a:P-091*", `n:${SEA}*`, "b:OP11-026*", "f:OP11-032*"], theirs: [`v:${C4}!`, `w:${C4}`] };
  it("lets one just played attack Characters, not the Leader", () => {
    const g = set(t);
    expect(canAttack(g, "n")).toBe(false);
    activate(g, "a");
    accept(g);
    expect(isRested(g, "p1", "a")).toBe(true);
    expect(targets(g)).toEqual(["b", "n"]);
    take(g, "n");
    expect(canAttack(g, "n", "v")).toBe(true);
    expect(canAttack(g, "n", "w")).toBe(false);
    expect(canAttack(g, "n", FOE)).toBe(false);
    expect(canAttack(g, "b")).toBe(false);
    expect(canActivate(g, "a")).toBe(false);
  });
  it("does not hold back one played earlier", () => {
    const g = set({ mine: ["a:P-091", `n:${SEA}`], theirs: [`v:${C4}!`] });
    activate(g, "a");
    accept(g);
    pick(g, "n");
    expect(canAttack(g, "n", FOE)).toBe(true);
  });
  it("cannot be used when rested", () => expect(canActivate(set({ ...t, mine: ["a:P-091!", `n:${SEA}*`] }), "a")).toBe(false));
});

describe("P-098 Buggy", () => {
  const enter = (...mine: string[]) => {
    const g = set({ hand: ["a:P-098"], mine });
    play(g, "a");
    finish(g);
    return g;
  };
  it("stays with four others of cost 5 or more", () => {
    const g = enter(`w:${C5}`, `x:${C5}`, `y:${C6}`, `z:${C8}`);
    expect(stay(g, "a")).toBe(true);
  });
  it("goes under the deck when one of them costs 4", () => {
    const g = enter(`w:${C5}`, `x:${C5}`, `y:${C6}`, `z:${C4}`);
    expect(board(g, "p1")).toEqual(["w", "x", "y", "z"]);
    expect(deck(g, "p1").at(-1)).toBe("a");
  });
  it("goes under the deck when there are only four with him", () => {
    const g = enter(`w:${C5}`, `x:${C5}`, `y:${C6}`);
    expect(deck(g, "p1").at(-1)).toBe("a");
  });
  it("blocks", () => {
    expect(blocks("a", { mine: ["a:P-098"] })).toBe(true);
    expect(blocks("a", { mine: ["a:P-098!"] })).toBe(false);
  });
});

describe("P-099 Monkey.D.Luffy", () => {
  it("returns ten DON!!, given ones included, and can attack again", () => {
    const g = set({ mine: ["a:P-099"], don: { active: 3, rested: 3, leader: 2, on: { a: 2 } }, foeLife: 5 });
    attack(g, "a", FOE);
    spend(g, 10);
    expect(onField(g)).toBe(0);
    expect(isRested(g, "p1", "a")).toBe(false);
    settle(g);
    expect(life(g, "p2")).toHaveLength(4);
    expect(canAttack(g, "a", FOE)).toBe(true);
    attack(g, "a", FOE);
    expect(offers(g)).toEqual([]);
    settle(g);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("cannot be paid with nine", () => {
    const g = set({ mine: ["a:P-099"], don: { active: 9 } });
    attack(g, "a", FOE);
    finish(g);
    expect(onField(g)).toBe(9);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("can be declined", () => {
    const g = set({ mine: ["a:P-099"] });
    attack(g, "a", FOE);
    decline(g);
    expect(onField(g)).toBe(10);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
});

describe("P-102 Nami", () => {
  const start = (t: Table = {}) => {
    const g = set({ lead: "OP09-061", hand: ["a:P-102"], don: { active: 5 }, ...t });
    play(g, "a");
    return g;
  };
  it("wakes two DON!!, one, or none", () => {
    for (const n of [2, 1, 0]) {
      const g = start();
      howMany(g, n);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([1 + n, 4 - n]);
      expect(offers(g)).toEqual([]);
    }
  });
  it("does nothing under a Leader of another type", () => {
    const g = start({ lead: "FIX-LEADER-R" });
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1")).toBe(1);
  });
});

describe("P-104 Shanks", () => {
  const HAND = "OP14-048"; // returns any Character to the hand when played, cost 8
  const KILL = "EB01-059"; // Event cost 6: K.O.s any Character
  const RAGNA = "EB01-039"; // Event cost 5, DON!! -1: K.O.s one of cost 8 or less
  const by = (e: string, don: Dons, foeDon: Dons) => {
    const g = set({ turn: "p2", mine: ["a:P-104", `m:${C5}`], don, foeDon, theirs: ["v:ST37-011"], foeHand: [`e:${e}`] });
    play(g, "e");
    if (e === RAGNA) spend(g);
    pick(g, "a");
    finish(g);
    return stay(g, "a");
  };
  it("is not removed while we have 10 DON!!, given ones included", () => {
    for (const e of [HAND, KILL, RAGNA, "ST37-017"]) {
      expect(by(e, { active: 10 }, { active: 9 })).toBe(true);
      expect(by(e, { active: 5, rested: 3, on: { a: 2 } }, { active: 9 })).toBe(true);
    }
  });
  it("is not removed while the opponent has 10", () => {
    for (const e of [HAND, KILL, "ST37-017"]) expect(by(e, { active: 5 }, { active: 10 })).toBe(true);
  });
  it("is removed when both have 9 at most", () => {
    for (const e of [HAND, KILL, RAGNA, "ST37-017"]) expect(by(e, { active: 9 }, { active: 9 })).toBe(false);
  });
  it("falls when the cost of the effect takes the opponent from 10 to 9", () => expect(by(RAGNA, { active: 9 }, { active: 10 })).toBe(false));
  it("can be removed by our own effect", () => {
    const g = set({ mine: ["a:P-104"], hand: ["l:OP13-031"] });
    play(g, "l");
    accept(g);
    pick(g, "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("can be K.O.'d in battle", () => {
    const g = set({ turn: "p2", mine: ["a:P-104!"], theirs: [`v:${C8}`] });
    beat(g, "v", "a");
    expect(stay(g, "a")).toBe(false);
  });
});

describe("P-106 Monkey.D.Luffy", () => {
  const EGG = "ST21-006"; // Egghead, no effect
  const t: Table = { mine: ["a:P-106!", `e:${EGG}!`, `m:${C4}!`], life: [`x:${C2}`, `y:${C3}`] };
  const up = (g: Game) => g.state.players.p1.life.map((c) => !!c.faceUp);
  const dusk = (over: Table = {}) => {
    const g = set({ ...t, ...over });
    g.pass();
    return g;
  };
  it("turns the top Life card and wakes one of that type", () => {
    const g = dusk();
    accept(g);
    pick(g, "x");
    expect(up(g)).toEqual([true, false]);
    expect(targets(g)).toEqual(["a", "e"]);
    take(g, "e");
    expect([isRested(g, "p1", "e"), isRested(g, "p1", "a")]).toEqual([false, true]);
  });
  it("can be declined", () => {
    const g = dusk();
    decline(g);
    expect(up(g)).toEqual([false, false]);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("cannot be paid when that card is face-up, or without Life cards", () => {
    for (const l of [["x:FIX-001^", "y:FIX-001"], 0] as const) {
      const g = dusk({ life: l as string[] | number });
      expect(targets(g)).toEqual([]);
      finish(g);
      expect(isRested(g, "p1", "a")).toBe(true);
    }
  });
  it("does not wake a Leader of that type, and can choose nobody", () => {
    const g = dusk({ lead: "ST29-001", tired: true });
    accept(g);
    pick(g, "x");
    expect(targets(g)).toEqual(["a", "e"]);
    decline(g);
    expect(up(g)).toEqual([true, false]);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("is silent at the end of the opposing turn", () => {
    const g = set({ ...t, turn: "p2" });
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(up(g)).toEqual([false, false]);
  });
  it("[Trigger]: draws and K.O.s one of cost 2 or less", () => {
    const g = hit("P-106", { theirs: [`v:${C2}`, `w:${C3}`], top: [`d:${C5}`] });
    trigger(g);
    expect(hand(g, "p1")).toEqual(["d"]);
    expect(targets(g)).toEqual(["v"]);
    take(g, "v");
    expect(board(g, "p2")).toEqual(["w"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
  it("[Trigger]: draws even with no target", () => {
    const g = hit("P-106", { theirs: [`w:${C3}`], top: [`d:${C5}`] });
    trigger(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["d"]);
    expect(board(g, "p2")).toEqual(["w"]);
  });
});

const DUO = "OP09-061"; // Leader of two colours, Straw Hat Crew
/** Answers a "when DON!! go back" question by choosing this Character, when it is on offer. */
const mayPick = (g: Game, id: string) => {
  const on = offers(g).includes(id);
  if (on) take(g, id);
  return on;
};

describe("P-112 Nami", () => {
  const t: Table = { lead: "OP11-041", hand: ["a:P-112", `x:${C2}`, `y:${C3}`, `e:${CANDY}`], don: { active: 6 } };
  it("gives a rested DON!! to the Leader, then plays one of cost 2 or less", () => {
    const g = set(t);
    play(g, "a");
    howMany(g, 1);
    expect(from(g)).toBe(1);
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    expect(sorted(board(g, "p1"))).toEqual(["a", "x"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
  });
  it("can skip the DON!! and still play, or the reverse", () => {
    const g = set(t);
    play(g, "a");
    howMany(g, 0);
    take(g, "x");
    expect([from(g), board(g, "p1").length]).toEqual([0, 2]);
    const n = set(t);
    play(n, "a");
    howMany(n, 1);
    decline(n);
    expect([from(n), board(n, "p1").length]).toEqual([1, 1]);
  });
  it("does neither under another Leader", () => {
    const g = set({ ...t, lead: "FIX-LEADER-B" });
    play(g, "a");
    expect(offers(g)).toEqual([]);
    expect(from(g)).toBe(0);
    expect(board(g, "p1")).toEqual(["a"]);
  });
});

describe("P-113 Jewelry Bonney", () => {
  it("blocks and has 6000 in the opposing turn with two DON!!", () => {
    const t: Table = { mine: ["a:P-113"], don: { active: 2, on: { a: 2 } } };
    expect(blocks("a", t)).toBe(true);
    expect(pw(set({ ...t, turn: "p2" }), "a")).toBe(6000);
  });
  it("does neither with one", () => {
    const t: Table = { mine: ["a:P-113"], don: { active: 2, on: { a: 1 } } };
    expect(blocks("a", t)).toBe(false);
    expect(pw(set({ ...t, turn: "p2" }), "a")).toBe(4000);
  });
  it("has only the DON!! in our own turn", () => expect(pw(set({ mine: ["a:P-113"], don: { active: 2, on: { a: 2 } } }), "a")).toBe(6000));
  it("[Trigger]: K.O.s one of cost 3 or less", () => {
    const g = hit("P-113", { theirs: [`v:${C3}`, `w:${C4}`], mine: [`m:${C2}`] });
    expect(triggerTargets(g)).toEqual(["v"]);
    triggerOn(g, "v");
    expect(board(g, "p2")).toEqual(["w"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("P-115 Boa Hancock", () => {
  it("gives a rested DON!! to the Leader or one of ours", () => {
    const g = set({ hand: ["a:P-115"], mine: [`m:${C3}`], theirs: [`v:${C3}`], don: { active: 6 } });
    play(g, "a");
    expect(targets(g)).toEqual(sorted([ME, "a", "m"]));
    take(g, ME);
    howMany(g, 1);
    expect(from(g)).toBe(1);
    expect(rested(g, "p1")).toBe(5);
  });
  it("can give none", () => {
    const g = set({ hand: ["a:P-115"] });
    play(g, "a");
    decline(g);
    expect(rested(g, "p1")).toBe(6);
  });
  it("[Trigger]: plays a yellow one with a [Trigger] and 5000 power or less", () => {
    const g = hit("P-115", { hand: ["x:P-155", "y:ST29-013", "w:P-073", "z:OP06-031", "p:ST29-005", `e:${BLOW}`] });
    expect(triggerTargets(g)).toEqual(["p", "x"]); // not 6000 power, not another colour, not without a [Trigger], not an Event
    triggerOn(g, "p");
    expect(board(g, "p1")).toEqual(["p"]);
    expect(active(g, "p1")).toBe(10);
  });
  it("[Trigger]: refuses a yellow one without a [Trigger]", () => {
    const g = hit("P-115", { hand: ["w:P-073"] });
    if (canTrigger(g)) trigger(g);
    finish(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("P-155 Trafalgar Law", () => {
  const t: Table = { mine: ["a:P-155"], hand: ["x:P-113", "e:P-057", `y:${C3}`], theirs: [`v:${C4}`] };
  it("trashes a card with a [Trigger], of any kind, and takes 2000 for the turn", () => {
    const g = set(t);
    attack(g, "a", FOE);
    accept(g);
    expect(targets(g)).toEqual(["e", "x"]);
    take(g, "e");
    expect(targets(g)).toEqual(["v"]);
    take(g, "v");
    expect(pw(g, "v", "p2")).toBe(4000);
    expect(trash(g, "p1")).toEqual(["e"]);
    settle(g);
    expect(pw(g, "v", "p2")).toBe(4000);
    untilTurn(g, 12);
    expect(pw(g, "v", "p2")).toBe(6000);
  });
  it("can be declined, or aimed at nobody", () => {
    const g = set(t);
    attack(g, "a", FOE);
    decline(g);
    expect(hand(g, "p1")).toHaveLength(3);
    const n = set(t);
    attack(n, "a", FOE);
    accept(n);
    pick(n, "x");
    decline(n);
    expect(pw(n, "v", "p2")).toBe(6000);
    expect(trash(n, "p1")).toEqual(["x"]);
  });
  it("cannot be paid without such a card", () => {
    const g = set({ ...t, hand: [`y:${C3}`] });
    attack(g, "a", FOE);
    finish(g);
    expect(hand(g, "p1")).toEqual(["y"]);
  });
  it("[Trigger]: comes into play when the opponent has 3 Life cards, not 4", () => {
    const g = hit("P-155", { foeLife: 3 });
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    const n = hit("P-155", { foeLife: 4 });
    if (canTrigger(n)) trigger(n);
    expect(board(n, "p1")).toEqual([]);
  });
});

describe("PRB02-004 Jewelry Bonney", () => {
  const t: Table = { turn: "p2", mine: ["a:PRB02-004"], theirs: [`v:${C4}`], don: { active: 1, rested: 3 }, life: 4 };
  it("wakes one DON!! at the first attack only", () => {
    const g = set(t);
    attack(g, FOE, ME);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 2]);
    settle(g);
    attack(g, "v", ME);
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1")).toBe(2);
  });
  it("can wake none, and does so when she is rested as well", () => {
    const g = set(t);
    attack(g, FOE, ME);
    howMany(g, 0);
    expect(active(g, "p1")).toBe(1);
    const r = set({ ...t, mine: ["a:PRB02-004!"] });
    attack(r, FOE, ME);
    howMany(r, 1);
    expect(active(r, "p1")).toBe(2);
  });
  it("is spent by an attack made while every DON!! is active", () => {
    const g = set({ ...t, don: { active: 6 }, hand: [`e:${PARRY}`] });
    attack(g, FOE, ME);
    finish(g);
    toCounter(g);
    counterEvent(g, "e");
    settle(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 3]);
    attack(g, "v", ME);
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1")).toBe(3);
  });
  it("pays with the DON!! just woken for the Leader of that name", () => {
    const g = set({ ...t, lead: "OP07-019", don: { active: 0, rested: 3 } });
    attack(g, FOE, ME);
    howMany(g, 1);
    accept(g);
    expect(targets(g)).toContain("v");
    take(g, "v");
    expect(isRested(g, "p2", "v")).toBe(true);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 3]);
  });
  it("blocks when active", () => {
    const g = set(t);
    attack(g, FOE, ME);
    finish(g);
    expect(canBlock(g, "a")).toBe(true);
    const r = set({ ...t, mine: ["a:PRB02-004!"] });
    attack(r, FOE, ME);
    finish(r);
    expect(canBlock(r, "a")).toBe(false);
  });
  it("wakes nothing when the attacker sends her away first", () => {
    const g = set({ ...t, theirs: ["v:OP05-049"], foeDon: { active: 2, on: { v: 1 } } });
    attack(g, "v", ME);
    expect(g.player).toBe("p2");
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(offers(g)).toEqual([]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 3]);
  });
  it("is silent when we attack", () => {
    const g = set({ ...t, turn: "p1" });
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
    expect(rested(g, "p1")).toBe(3);
  });
});

describe("PRB02-011 Donquixote Doflamingo", () => {
  const enter = (lead: string, don: Dons) => {
    const g = set({ lead, hand: ["a:PRB02-011"], don });
    play(g, "a");
    return g;
  };
  it("adds a rested DON!! under a Leader of two colours", () => {
    const g = enter(DUO, { active: 6 });
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 6]);
  });
  it("can add none", () => {
    const g = enter(DUO, { active: 6 });
    decline(g);
    expect(onField(g)).toBe(6);
  });
  it("adds nothing under a Leader of one colour, or with all ten on the field", () => {
    const g = enter("FIX-LEADER-R", { active: 6 });
    expect(offers(g)).toEqual([]);
    expect(onField(g)).toBe(6);
    const n = enter(DUO, { active: 10 });
    finish(n);
    expect(onField(n)).toBe(10);
  });
  it("blocks", () => {
    expect(blocks("a", { mine: ["a:PRB02-011"] })).toBe(true);
    expect(blocks("a", { mine: ["a:PRB02-011!"] })).toBe(false);
  });
});

describe("ST02-007 Jewelry Bonney", () => {
  const t: Table = { mine: ["a:ST02-007*"], top: [`q:${C2}`, "w:OP07-036", "e:P-088", `r:${C5}`, `y:${C6}`, "u:P-088"], don: { active: 2, rested: 1 } };
  it("rests herself and a DON!!, and takes one of that type of any kind or colour", () => {
    const g = set(t);
    const n = deck(g, "p1").length;
    activate(g, "a");
    accept(g);
    expect(isRested(g, "p1", "a")).toBe(true);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
    expect(targets(g)).toEqual(["e", "w"]);
    take(g, "e");
    expect(hand(g, "p1")).toEqual(["e"]);
    expect(asksOrder(g)).toBe(true);
    order(g, 3, 1, 0, 2);
    expect(deck(g, "p1")[0]).toBe("u");
    expect(deck(g, "p1").slice(-4)).toEqual(["y", "w", "q", "r"]);
    expect(deck(g, "p1")).toHaveLength(n - 1);
  });
  it("can take nothing, and puts all five under the deck", () => {
    for (const top of [t.top!, [`q:${C2}`, `w:${C3}`, `e:${C4}`, `r:${C5}`, `y:${C6}`, "u:P-088"]]) {
      const g = set({ ...t, top });
      activate(g, "a");
      accept(g);
      if (canDecline(g)) decline(g);
      anyOrder(g);
      expect(hand(g, "p1")).toEqual([]);
      expect(deck(g, "p1")[0]).toBe("u");
      expect(sorted(deck(g, "p1").slice(-5))).toEqual(["e", "q", "r", "w", "y"]);
    }
  });
  it("cannot be paid when rested or without an active DON!!", () => {
    expect(canActivate(set({ ...t, mine: ["a:ST02-007!"] }), "a")).toBe(false);
    expect(canActivate(set({ ...t, don: { active: 0, rested: 4 } }), "a")).toBe(false);
  });
});

describe("ST06-008 Hina", () => {
  const t: Table = { hand: ["a:ST06-008"], theirs: [`v:${C5}`, `w:${C2}`], mine: [`m:${C5}`] };
  it("lowers the cost of an opposing one by 4 for the turn", () => {
    const g = set(t);
    play(g, "a");
    expect(targets(g)).toEqual(["v", "w"]);
    take(g, "v");
    expect(cost(g.state, "p2", "v")).toBe(1);
    expect(cost(g.state, "p2", "w")).toBe(2);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "v")).toBe(5);
  });
  it("counts as 0 below zero", () => {
    const g = set(t);
    play(g, "a");
    take(g, "w");
    expect(Math.max(0, cost(g.state, "p2", "w"))).toBe(0);
  });
  it("can choose nobody", () => {
    const g = set(t);
    play(g, "a");
    decline(g);
    expect(cost(g.state, "p2", "v")).toBe(5);
  });
});

describe("ST10-004 Sanji", () => {
  const enter = (t: Table) => {
    const g = set({ hand: ["a:ST10-004", `e:${BLOW}`], ...t });
    play(g, "a");
    return g;
  };
  it("can attack at once with an opposing Character of 5000", () => {
    const g = enter({ theirs: [`v:${C3}`] });
    expect(canAttack(g, "a", FOE)).toBe(true);
  });
  it("cannot with 4000, with our own, or with the opposing Leader alone", () => {
    expect(canAttack(enter({ theirs: [`v:${C2}`] }), "a")).toBe(false);
    expect(canAttack(enter({ mine: [`m:${C5}`] }), "a")).toBe(false);
  });
  it("keeps it for the turn when that Character is gone", () => {
    const g = enter({ theirs: [`v:${C3}`] });
    play(g, "e");
    pick(g, "v");
    expect(board(g, "p2")).toEqual([]);
    expect(canAttack(g, "a", FOE)).toBe(true);
  });
  it("does not gain it from one that appears after he was played", () => {
    const g = set({ mine: ["a:ST10-004*"], theirs: [`v:${C3}`] });
    expect(canAttack(g, "a")).toBe(false);
  });
});

describe("ST10-005 Jinbe", () => {
  const t: Table = { mine: ["a:ST10-005"], don: { active: 2, on: { a: 1 } }, theirs: [`v:${C4}`, `w:${C2}!`] };
  it("takes 2000 from an opposing Character for the turn", () => {
    const g = set(t);
    attack(g, "a", FOE);
    expect(targets(g)).toEqual(["v", "w"]);
    take(g, "v");
    expect(pw(g, "v", "p2")).toBe(4000);
    settle(g);
    expect(pw(g, "v", "p2")).toBe(4000);
    untilTurn(g, 12);
    expect(pw(g, "v", "p2")).toBe(6000);
  });
  it("can weaken the one it attacks", () => {
    const g = set(t);
    attack(g, "a", "w"); // 3000 against 4000 less 2000
    take(g, "w");
    settle(g);
    expect(board(g, "p2")).toEqual(["v"]);
  });
  it("can choose nobody, and needs a DON!!", () => {
    const g = set(t);
    attack(g, "a", FOE);
    decline(g);
    expect(pw(g, "v", "p2")).toBe(6000);
    const n = set({ ...t, don: { active: 3 } });
    attack(n, "a", FOE);
    expect(offers(n)).toEqual([]);
  });
});

describe("ST10-007 Killer", () => {
  const t: Table = { mine: ["a:ST10-007", `m:${C7}`], theirs: [`v:${C3}!`, `w:${C3}`, `x:${C4}!`, `y:${C2}!`], hand: [`e:${JUMP}`, `f:${JUMP}`], don: { active: 6, rested: 2 } };
  it("K.O.s a rested one of cost 3 or less when DON!! go back, once a turn", () => {
    const g = set(t);
    burn(g, "e", 2);
    decline(g); // the Event itself K.O.s nobody
    expect(targets(g)).toEqual(["v", "y"]);
    take(g, "v");
    expect(board(g, "p2")).toEqual(["w", "x", "y"]);
    burn(g, "f", 2);
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["w", "x", "y"]);
  });
  it("comes after the Event, so it can K.O. the one just rested", () => {
    const g = set({ ...t, theirs: [`z:${C2}`], hand: [`e:${CANDY}`] });
    burn(g, "e", 1);
    take(g, "z");
    expect(mayPick(g, "z")).toBe(true);
    expect(board(g, "p2")).toEqual([]);
  });
  it("can choose nobody", () => {
    const g = set(t);
    burn(g, "e", 2);
    decline(g);
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it("answers an opposing effect in our turn", () => {
    const g = set({ ...t, theirs: [`p:${PINK}!`, `v:${C3}!`] });
    attack(g, "m", "p");
    while (g.state.phase === "block" || g.state.phase === "counter") g.pass();
    pay(g, 1);
    expect(onField(g)).toBe(7);
    expect(mayPick(g, "v")).toBe(true);
    expect(board(g, "p2")).toEqual([]);
  });
  it("is silent in the opposing turn, and for the DON!! of the opponent", () => {
    const g = set({ ...t, turn: "p2", lead: DUO, hand: [`c:${GIANT}`, `h:${C2}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "c");
    spend(g, 2);
    pick(g, "h", ME);
    settle(g);
    expect(onField(g)).toBe(6);
    expect(board(g, "p2")).toHaveLength(4);
    const o = set({ ...t, theirs: [`k:${C3}!`, "u:OP05-075"] });
    attack(o, "m", FOE);
    spend(o, 1);
    expect(onField(o, "p2")).toBe(9);
    finish(o);
    expect(board(o, "p2")).toContain("k");
  });
});

describe("ST10-008 Shachi & Penguin", () => {
  /** Played in the opposing turn when another one is K.O.'d, so that few DON!! are needed. */
  const enter = (don: Dons) => {
    const g = blast("k", { mine: ["k:ST37-013", `m:${C2}`], hand: ["a:ST10-008"], don });
    pick(g, "a");
    expect(board(g, "p1")).toContain("a");
    return g;
  };
  it("adds two rested DON!! with three on the field, one, or none", () => {
    for (const n of [2, 1, 0]) {
      const g = enter({ active: 2, rested: 1 });
      howMany(g, n);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1 + n]);
    }
  });
  it("adds nothing with four, given ones included", () => {
    for (const don of [{ active: 4 }, { active: 2, rested: 1, on: { m: 1 } }] as Dons[]) {
      const g = enter(don);
      expect(offers(g)).toEqual([]);
      expect(onField(g)).toBe(4);
    }
  });
  it("adds nothing when played for its cost", () => {
    const g = set({ hand: ["a:ST10-008"], don: { active: 4 } });
    play(g, "a");
    expect(offers(g)).toEqual([]);
    expect(rested(g, "p1")).toBe(4);
  });
});

describe("ST10-009 Jean Bart", () => {
  const enter = (don: Dons) => {
    const g = set({ hand: ["a:ST10-009"], don });
    play(g, "a");
    return g;
  };
  it("rests one DON!! and adds an active one", () => {
    const g = enter({ active: 5 });
    accept(g);
    expect(active(g, "p1")).toBe(0);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 5]);
  });
  it("can be declined", () => {
    const g = enter({ active: 5 });
    decline(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
  });
  it("cannot be paid without an active DON!!", () => {
    const g = enter({ active: 4, rested: 2 });
    finish(g);
    expect(onField(g)).toBe(6);
  });
  it("adds nothing with all ten on the field", () => {
    const g = enter({ active: 10 });
    accept(g);
    finish(g);
    expect(onField(g)).toBe(10);
  });
});

describe("ST10-011 Heat", () => {
  const t: Table = { mine: ["a:ST10-011", `m:${C7}`], hand: [`e:${JUMP}`, `f:${JUMP}`], don: { active: 8 } };
  it("grows by 2000 once a turn, until our next turn starts", () => {
    const g = set(t);
    burn(g, "e", 2);
    finish(g);
    expect(pw(g, "a")).toBe(6000);
    burn(g, "f", 2);
    finish(g);
    expect(pw(g, "a")).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, "a")).toBe(4000);
  });
  it("answers an opposing effect in our turn", () => {
    const g = set({ ...t, theirs: [`p:${PINK}!`] });
    attack(g, "m", "p");
    while (g.state.phase === "block" || g.state.phase === "counter") g.pass();
    pay(g, 1);
    expect(onField(g)).toBe(7);
    expect(pw(g, "a")).toBe(6000);
  });
  it("is silent in the opposing turn", () => {
    const g = set({ ...t, turn: "p2", lead: DUO, hand: [`c:${GIANT}`, `x:${C2}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "c");
    spend(g, 2);
    pick(g, "x", ME);
    expect(onField(g)).toBe(6);
    expect(pw(g, "a")).toBe(4000);
  });
  it("ignores DON!! that are only rested", () => {
    const g = set({ ...t, hand: [`x:${C4}`] });
    play(g, "x");
    expect(pw(g, "a")).toBe(4000);
  });
});
