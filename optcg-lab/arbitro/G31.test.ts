// Referee tests, group G31: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, defense, deck, decline, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, untilTurn } from "./C-help.js";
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
  /** Number of Life cards, or the cards on top of three ("." last: these and no more). "^" means face-up. */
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
        ...l.filter((s) => s !== ".").map((s) => {
          const [id, number] = s.replace("^", "").split(":") as [string, string];
          return instance(id, number, s.endsWith("^") ? { faceUp: true } : {});
        }),
        ...(l.includes(".") ? [] : lifeOf(p, Math.max(0, 3 - l.length))),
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
const BOUNCE6 = "ko:OP09-058"; // to the hand, cost 6 or less
const hitBy = (g: Game, target: string) => {
  play(g, "ko");
  accept(g);
  choose(g, target);
};
const sorted = (list: string[]) => [...list].sort();
const top = (n = 1, p: PlayerId = "p1") => `${p}-deck-${n}`;

const same = (n: number, id = "v", number = "FIX-001") => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
/** Attack that ends with nobody defending, [Trigger] included. */
const beat = (g: Game, a: string, b: string) => {
  attack(g, a, b);
  settle(g);
};
const base = "FIX-001"; // cost 1, power 2000
const P3 = "EB01-005"; // cost 1, power 3000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
const P10 = "OP05-044"; // cost 8, power 10000
const GUARD = "ST30-016"; // Counter Event, +3000
const KO4 = "OP15-115"; // [Trigger]: K.O., cost 4 or less
/** Puts the cards looked at back, all on one side of the deck, in this order. */
const arrange = (g: Game, side: "top" | "bottom", ...permutation: number[]) => {
  const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:"));
  if (asked.type !== "resolve-effect") return;
  const optionId = `order:${permutation.join(",")}|${side === "top" ? permutation.length : 0}`;
  g.submit({ ...asked, optionId, actionId: asked.actionId.replace(/order:.*$/, optionId) } as never);
};
const faceUp = (g: Game, p: PlayerId = "p1") => g.state.players[p].life.map((c) => c.faceUp === true);
/** DON!! given to a card. */
const given = (g: Game, id: string, p: PlayerId = "p1") =>
  id.endsWith("leader") ? g.state.players[p].leaderAttachedDon.length : (g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon ?? []).length;
const stageOf = (g: Game, p: PlayerId = "p1") => g.state.players[p].stage?.instanceId;
const byNumber = (g: Game, p: PlayerId = "p1") => g.state.players[p].deck.map((c) => c.cardNumber);
/** p2's Leader attacks p1's: can this Character of p1 block? */
const guards = (number: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", mine: [`c:${number}`, ...(t.mine ?? [])] });
  attack(g, FOE, ME);
  return canBlock(g, "c");
};
const five = [`a:${C2}`, `b:${C3}`, `d:${C4}`, `e:${C5}`, `f:${C6}`];

describe("EB03-013 Carrot", () => {
  const foes = [`r5!:${C5}`, `a:${base}`, `r6!:${C6}`];
  it("just played, K.O.s a rested Character of cost 5 or less, then puts Zou in play for free", () => {
    const g = set({ hand: ["c:EB03-013", "z:OP08-039", "o:OP15-057"], theirs: foes });
    play(g, "c");
    activate(g, "c");
    expect(targets(g)).toEqual(["r5"]);
    take(g, "r5");
    expect(trash(g, "p2")).toEqual(["r5"]);
    expect(targets(g)).toEqual(["z"]);
    take(g, "z");
    expect(stageOf(g)).toBe("z");
    expect(active(g, "p1")).toBe(4);
    expect(canActivate(g, "c")).toBe(false);
  });
  it("can play Zou without a K.O., and K.O. without playing Zou", () => {
    const g = set({ mine: ["c*:EB03-013"], hand: ["z:OP08-039"], theirs: foes });
    activate(g, "c");
    decline(g);
    take(g, "z");
    expect(stageOf(g)).toBe("z");
    expect(board(g, "p2")).toHaveLength(3);
    const h = set({ mine: ["c*:EB03-013"], hand: ["z:OP08-039"], theirs: foes });
    activate(h, "c");
    take(h, "r5");
    decline(h);
    expect(hand(h, "p1")).toEqual(["z"]);
  });
  it("can play Zou when there is nobody to K.O.", () => {
    const g = set({ mine: ["c*:EB03-013"], hand: ["z:OP08-039"] });
    activate(g, "c");
    choose(g, "z");
    expect(stageOf(g)).toBe("z");
  });
  it("does nothing at all on a later turn", () => {
    const g = set({ mine: ["c:EB03-013"], hand: ["z:OP08-039"], theirs: foes });
    if (canActivate(g, "c")) activate(g, "c");
    expect(offers(g)).toEqual([]);
    expect(stageOf(g)).toBeUndefined();
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("EB03-014 Kuina", () => {
  it("rests to give two rested DON!! to a <Slash> Leader", () => {
    const g = set({ lead: "EB03-001", mine: ["c:EB03-014"], don: { active: 2, rested: 3 } });
    activate(g, "c");
    mostDon(g);
    expect(given(g, ME)).toBe(2);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
    expect(isRested(g, "p1", "c")).toBe(true);
    expect(canActivate(g, "c")).toBe(false);
  });
  it("may give only one of two", () => {
    const g = set({ lead: "EB03-001", mine: ["c:EB03-014"], don: { rested: 3 } });
    activate(g, "c");
    const one = offers(g).find((o) => /(^|-)1$|:1$/.test(o));
    expect(one).toBeDefined();
    take(g, one!);
    expect(given(g, ME)).toBe(1);
  });
  it("gives the only rested one", () => {
    const g = set({ lead: "EB03-001", mine: ["c:EB03-014"], don: { active: 2, rested: 1 } });
    activate(g, "c");
    if (offers(g).length > 0) take(g, offers(g)[0]!);
    expect([given(g, ME), active(g, "p1")]).toEqual([1, 2]);
  });
  it("gives nothing to a Leader of another attribute", () => {
    const g = set({ mine: ["c:EB03-014"], don: { rested: 3 } });
    if (canActivate(g, "c")) activate(g, "c");
    expect(given(g, ME)).toBe(0);
    expect(rested(g, "p1")).toBe(3);
  });
  it("cannot when already rested", () => {
    expect(canActivate(set({ lead: "EB03-001", mine: ["c!:EB03-014"], don: { rested: 3 } }), "c")).toBe(false);
  });
});

describe("EB03-015 Camie", () => {
  const foes = [`a:${C2}`, `b:${C3}`];
  it("gives a rested DON!! to a Fish-Man or Merfolk card, then rests one of cost 2 or less", () => {
    const g = set({ mine: ["c:EB03-015", `f:${C4}`, `x:${base}`, "i:OP11-032"], theirs: foes, don: { rested: 2 } });
    activate(g, "c");
    expect(targets(g)).toEqual(["c", "f"]);
    take(g, "f");
    expect(given(g, "f")).toBe(1);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p1", "c"), rested(g, "p1")]).toEqual([true, true, 1]);
  });
  it("can give it to a Merfolk Leader", () => {
    const g = set({ lead: "OP11-022", mine: ["c:EB03-015"], don: { rested: 2 } });
    activate(g, "c");
    take(g, ME);
    expect(given(g, ME)).toBe(1);
  });
  it("may give none and still rest, or rest nobody", () => {
    const g = set({ mine: ["c:EB03-015"], theirs: foes, don: { rested: 2 } });
    activate(g, "c");
    decline(g);
    expect(rested(g, "p1")).toBe(2);
    expect(canDecline(g)).toBe(true);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
  });
  it("rests an opposing Character also with no rested DON!! to give", () => {
    const g = set({ mine: ["c:EB03-015"], theirs: foes, don: { active: 3 } });
    expect(canActivate(g, "c")).toBe(true);
    activate(g, "c");
    if (!offers(g).includes("a")) decline(g);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
  });
  it("cannot when already rested", () => {
    expect(canActivate(set({ mine: ["c!:EB03-015"], theirs: foes, don: { rested: 2 } }), "c")).toBe(false);
  });
});

describe("EB03-017 Jewelry Bonney", () => {
  const foes = [`a:${P10}`, "b:P-041", `d:${C3}`];
  const go = (lead?: string) => {
    const g = set({ lead, hand: ["c:EB03-017"], theirs: foes });
    play(g, "c");
    return g;
  };
  it("sets a DON!! active, then picks one of cost 8 or less that cannot be rested", () => {
    const g = go("OP07-019");
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([6, 4]);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "d")]).toEqual([false, true]);
  });
  it("frees it after the opponent's turn", () => {
    const g = go("OP07-019");
    mostDon(g);
    take(g, "a");
    untilTurn(g, 14);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("may decline either part", () => {
    const g = go("OP07-019");
    decline(g);
    expect(active(g, "p1")).toBe(5);
    decline(g);
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("does neither with another Leader", () => {
    const g = go();
    expect(offers(g)).toEqual([]);
    expect(active(g, "p1")).toBe(5);
  });
});

describe("EB03-019 Wanda", () => {
  it("blocks, unless rested", () => {
    expect(guards("EB03-019")).toBe(true);
    const g = set({ turn: "p2", mine: ["c!:EB03-019"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "c")).toBe(false);
  });
});

describe("EB03-022 Isuka", () => {
  const go = () => {
    const g = set({ hand: ["c:EB03-022"], mine: [`m:${C4}`], theirs: [`a:${C4}`, `b:${C5}`] });
    play(g, "c");
    return g;
  };
  it("sends one Character of cost 4 or less, of either side, to the bottom of the deck", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect(board(g, "p2")).toEqual(["b"]);
    expect(byNumber(g, "p2").at(-1)).toBe(C4);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("can send an own one, to its owner's deck", () => {
    const g = go();
    take(g, "m");
    expect(byNumber(g).at(-1)).toBe(C4);
    expect(board(g, "p1")).toEqual(["c"]);
  });
  it("may send none", () => {
    const g = go();
    decline(g);
    expect([board(g, "p1").length, board(g, "p2").length]).toEqual([2, 2]);
  });
  it("blocks", () => {
    expect(guards("EB03-022")).toBe(true);
  });
});

describe("EB03-023 Kaya", () => {
  const go = () => {
    const g = set({ hand: ["c:EB03-023"], top: five });
    play(g, "c");
    return g;
  };
  it("puts five cards on top in any order", () => {
    const g = go();
    arrange(g, "top", 0, 1, 2, 3, 4); // the last one placed ends on top
    expect(deck(g, "p1").slice(0, 6)).toEqual(["f", "e", "d", "b", "a", top()]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("puts them at the bottom in any order", () => {
    const g = go();
    arrange(g, "bottom", 1, 0, 2, 4, 3);
    expect(deck(g, "p1").slice(-5)).toEqual(["b", "a", "d", "f", "e"]);
    expect(deck(g, "p1")[0]).toBe(top());
  });
});

describe("EB03-028 Yu", () => {
  it("played, must trash a card of the hand", () => {
    const g = set({ hand: ["c:EB03-028", `x:${base}`, `y:${C2}`] });
    play(g, "c");
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
  });
  it("trashed with four cards in hand, draws two", () => {
    const g = set({ mine: ["c:EB03-028"], hand: same(4) });
    activate(g, "c");
    expect(hand(g, "p1")).toHaveLength(6);
    expect(trash(g, "p1")).toEqual(["c"]);
  });
  it("draws nothing with five", () => {
    const g = set({ mine: ["c:EB03-028"], hand: same(5) });
    if (canActivate(g, "c")) activate(g, "c");
    expect(hand(g, "p1")).toHaveLength(5);
  });
  it("does it also rested, on the turn it is played, with an empty hand", () => {
    const g = set({ hand: ["c:EB03-028"] });
    play(g, "c");
    activate(g, "c");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
});

describe("EB03-029 Insolent Fool!! Stand Down!!", () => {
  const own = ["x:OP08-048", "y:OP16-112", `z:${C2}`, "w:OP16-032"];
  const go = (lead = "OP07-038", don: Dons = { active: 6 }) => {
    const g = set({ lead, hand: ["e:EB03-029", ...own], don });
    if (canPlay(g, "e")) play(g, "e");
    return g;
  };
  it("[Main] rests four DON!! and plays one of those types, cost 6 or less", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    expect(board(g, "p1")).toEqual(["y"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 5]);
  });
  it("[Main] may be declined, or play nobody", () => {
    const g = go();
    decline(g);
    expect(active(g, "p1")).toBe(5);
    const h = go();
    accept(h);
    decline(h);
    expect(board(h, "p1")).toEqual([]);
  });
  it("[Main] plays nobody with four DON!! in all, or with another Leader", () => {
    for (const g of [go("OP07-038", { active: 4 }), go("OP08-002")]) {
      accept(g);
      expect(targets(g)).toEqual([]);
      expect(board(g, "p1")).toEqual([]);
    }
  });
  it("[Counter] adds 3000 to a Boa Hancock, Leader or Character", () => {
    const g = set({ lead: "OP07-038", turn: "p2", hand: ["e:EB03-029"], mine: ["b:OP16-112", `k:${C3}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["b", ME]);
    take(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter] raises nobody without a Boa Hancock", () => {
    const g = set({ turn: "p2", hand: ["e:EB03-029"], mine: [`k:${C3}`] });
    attack(g, FOE, ME);
    toCounter(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect(targets(g)).toEqual([]);
    expect(defense(g)).toBe(5000);
  });
});

describe("EB03-033 Charlotte Brulee", () => {
  /** p2 attacks and p1 returns a DON!! with Mr. 9. */
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP08-058", turn: "p2", mine: ["c:EB03-033", "m:EB01-037"], theirs: [`a:${base}`], don: { active: 5 }, ...t });
    attack(g, FOE, ME);
    take(g, "apply");
    return g;
  };
  it("in the opponent's turn, replaces a DON!! returned by an own effect with a rested one", () => {
    const g = go();
    finishYes(g);
    expect([don(g), active(g, "p1"), rested(g, "p1")]).toEqual([5, 4, 1]);
  });
  it("may add none", () => {
    const g = go();
    finish(g);
    expect(don(g)).toBe(4);
  });
  it("does nothing with a Leader of another type", () => {
    const g = go({ lead: "OP08-002" });
    finishYes(g);
    expect(don(g)).toBe(4);
  });
  it("does it once in a turn", () => {
    const g = go({ mine: ["c:EB03-033", "m:EB01-037", "n:EB01-037"], theirs: [`a:${base}`, `b:${base}`] });
    finishYes(g);
    settle(g);
    if (don(g) === 5) {
      attack(g, "b", ME);
      if (offers(g).length > 0) finishYes(g);
    }
    expect(don(g)).toBe(4);
  });
  it("does nothing in the own turn", () => {
    const g = set({ lead: "OP08-058", mine: ["c:EB03-033"], hand: ["o:OP15-061"], don: { active: 5 } });
    play(g, "o");
    finishYes(g);
    expect(don(g)).toBe(4);
  });
  it("does nothing when the opponent's effect returns the DON!!", () => {
    const g = hit(KO4, { lead: "OP08-058", mine: ["c:EB03-033"], theirs: ["p:OP14-065"], don: { active: 5 } });
    trigger(g);
    choose(g, "p");
    finishYes(g);
    expect(trash(g, "p2")).toContain("p");
    expect(don(g)).toBe(4);
  });
});

describe("EB03-038 Thanks for the Treat", () => {
  const germa = ["c:OP11-045"];
  const go = (mine: string[], own = 5, foe = 5, t: Table = {}) => {
    const g = set({ mine, hand: ["e:EB03-038"], don: { active: own }, foeDon: { active: foe }, ...t });
    play(g, "e");
    accept(g);
    return g;
  };
  it("[Main] rests one DON!! and adds two rested, with as many DON!! as the opponent", () => {
    const g = go(germa);
    mostDon(g);
    expect([don(g), active(g, "p1"), rested(g, "p1")]).toEqual([7, 3, 4]);
  });
  it("[Main] can add one or none", () => {
    const g = go(germa);
    take(g, "don-1");
    expect(don(g)).toBe(6);
    const h = go(germa);
    decline(h);
    expect(don(h)).toBe(5);
  });
  it("[Main] adds none with one DON!! more than the opponent", () => {
    const g = go(germa, 6, 5);
    finishYes(g);
    expect(don(g)).toBe(6);
  });
  it("[Main] adds none without Characters, or with one of another type", () => {
    for (const mine of [[], [...germa, `x:${base}`]]) {
      const g = go(mine);
      finishYes(g);
      expect(don(g)).toBe(5);
    }
  });
  it("[Main] looks only at the own Characters, and can be declined", () => {
    const g = go(germa, 5, 5, { theirs: [`x:${base}`] });
    mostDon(g);
    expect(don(g)).toBe(7);
    const h = set({ mine: germa, hand: ["e:EB03-038"], don: { active: 5 } });
    play(h, "e");
    decline(h);
    expect([don(h), rested(h, "p1")]).toEqual([5, 1]);
  });
  it("[Counter] adds 3000 to the Leader for the battle", () => {
    const g = set({ turn: "p2", hand: ["e:EB03-038"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("EB03-039 Ulti", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP08-057", hand: ["c:EB03-039", `x:${base}`], trash: [`a:${C4}`, `b:${C5}`, "e:EB01-037", "t:EB02-030", "s:OP04-096"], ...t });
    play(g, "c");
    return g;
  };
  it("draws one, trashes one, then plays an effectless Character of 6000 power or less from the trash", () => {
    const g = go();
    expect(targets(g)).toEqual([top(), "x"]);
    expect(canDecline(g)).toBe(false);
    take(g, top());
    expect(targets(g)).toEqual(["a", top()]);
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["x"]);
    expect(board(g, "p1")).toEqual(["c", "a"]);
    expect(isRested(g, "p1", "a")).toBe(false);
    expect(active(g, "p1")).toBe(4);
  });
  it("can play the card just trashed, or none", () => {
    const g = go();
    take(g, "x");
    take(g, "x");
    expect(board(g, "p1")).toEqual(["c", "x"]);
    const h = go();
    take(h, "x");
    decline(h);
    expect(board(h, "p1")).toEqual(["c"]);
  });
  it("does nothing with another Leader", () => {
    const g = go({ lead: "OP08-002" });
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["x"]);
  });
});

describe("EB03-043 Stussy", () => {
  const go = (bin: string[]) => {
    const g = set({ hand: ["c:EB03-043"], trash: bin, theirs: [`x:${C4}`, `y:${C5}`] });
    play(g, "c");
    return g;
  };
  const bin = ["a:EB03-040", "b:OP07-089", `d:${C4}`, "e:EB01-051"];
  it("puts two CP cards of any kind under the deck in any order, and K.O.s one of cost 4 or less", () => {
    const g = go(bin);
    take(g, "apply");
    expect(targets(g)).toEqual(["a", "b", "e"]);
    take(g, "a");
    take(g, "e");
    order(g, 1, 0);
    expect(deck(g, "p1").slice(-2)).toEqual(["e", "a"]);
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    expect(trash(g, "p2")).toEqual(["x"]);
  });
  it("may be declined, or K.O. nobody", () => {
    const g = go(bin);
    decline(g);
    expect(trash(g, "p1")).toHaveLength(4);
    const h = go(bin);
    accept(h);
    choose(h, "a", "b");
    order(h, 0, 1);
    decline(h);
    expect([board(h, "p2").length, trash(h, "p1").length]).toEqual([2, 2]);
  });
  it("cannot with only one CP card", () => {
    const g = go(["a:EB03-040", `d:${C4}`]);
    expect(targets(g)).toEqual([]);
    expect([board(g, "p2").length, trash(g, "p1").length]).toEqual([2, 2]);
  });
  it("blocks", () => {
    expect(guards("EB03-043")).toBe(true);
  });
});

describe("EB03-044 Black Maria", () => {
  it("blocks with a multicolored Leader only", () => {
    expect(guards("EB03-044", { lead: "OP08-057" })).toBe(true);
    expect(guards("EB03-044")).toBe(false);
  });
  it("puts five other cards under the deck in any order, and plays no other Stage", () => {
    const g = set({ hand: ["c:EB03-044", "z:OP08-039"], top: ["a:OP08-039", ...five.slice(1)] });
    play(g, "c");
    if (canDecline(g)) decline(g);
    order(g, 4, 0, 1, 2, 3);
    expect(deck(g, "p1").slice(-5)).toEqual(["f", "a", "b", "d", "e"]);
    expect(hand(g, "p1")).toEqual(["z"]);
    if (offers(g).length > 0) expect(targets(g)).toEqual([]);
    expect(stageOf(g)).toBeUndefined();
  });
});

describe("EB03-045 Perona", () => {
  const go = (bin: string[], dn: Dons = { active: 4, rested: 2 }) => {
    const g = set({ hand: ["c:EB03-045"], mine: [`m:${base}`], don: dn, trash: bin });
    play(g, "c");
    return g;
  };
  const two = ["a:OP06-087", "b:EB02-046", "d:OP06-091", `o:${base}`];
  it("gives a rested DON!!, then with ten cards in the trash plays a small Thriller Bark one rested", () => {
    const g = go([...same(6), ...two]);
    expect(targets(g)).toEqual(["c", "m", ME]);
    take(g, "m");
    expect(given(g, "m")).toBe(1);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("plays nobody with nine", () => {
    const g = go([...same(5), ...two]);
    take(g, ME);
    expect(given(g, ME)).toBe(1);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["m", "c"]);
  });
  it("may give none and play none", () => {
    const g = go([...same(6), ...two]);
    decline(g);
    expect(targets(g)).toEqual(["a", "d"]);
    decline(g);
    expect([board(g, "p1").length, trash(g, "p1").length]).toEqual([2, 10]);
  });
  it("blocks", () => {
    expect(guards("EB03-045")).toBe(true);
  });
});

describe("EB03-046 Miss Doublefinger", () => {
  const drawn = (t: Table) => {
    const g = set({ hand: ["c:EB03-046"], ...t });
    play(g, "c");
    return hand(g, "p1").length;
  };
  it("draws one with a Character of cost 8 or more on either side", () => {
    expect(drawn({ theirs: [`x:${P10}`] })).toBe(1);
    expect(drawn({ mine: [`x:${P10}`] })).toBe(1);
  });
  it("draws one with a Character of cost 0", () => {
    const g = set({ hand: ["c:EB03-046"], mine: ["l:EB01-048"], theirs: [`x:${C4}`] });
    activate(g, "l");
    choose(g, "x");
    expect(cost(g.state, "p2", "x")).toBe(0);
    play(g, "c");
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("draws none with costs from 1 to 7", () => {
    expect(drawn({ mine: [`a:${base}`], theirs: [`x:${C7}`] })).toBe(0);
  });
  it("K.O.'d, trashes the top two cards of the deck", () => {
    const g = set({ turn: "p2", mine: ["c!:EB03-046"], theirs: [`x:${C6}`] });
    beat(g, "x", "c");
    expect(sorted(trash(g, "p1"))).toEqual(sorted(["c", top(1), top(2)]));
  });
});

describe("EB03-047 Miss Valentine", () => {
  it("played, trashes the top three cards of the deck", () => {
    const g = set({ hand: ["c:EB03-047"] });
    play(g, "c");
    expect(sorted(trash(g, "p1"))).toEqual([top(1), top(2), top(3)]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("K.O.'d, draws one", () => {
    const g = set({ turn: "p2", mine: ["c!:EB03-047"], theirs: [`x:${C6}`] });
    beat(g, "x", "c");
    expect(hand(g, "p1")).toEqual([top()]);
    expect(trash(g, "p1")).toEqual(["c"]);
  });
  it("draws none when returned to the hand", () => {
    const g = set({ turn: "p2", mine: ["c:EB03-047"], foeHand: [BOUNCE6] });
    hitBy(g, "c");
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(1);
  });
});

describe("EB03-048 Rebecca", () => {
  const go = (own: string[] = []) => {
    const g = set({ hand: ["c:EB03-048", ...own], top: ["a:OP04-096", "b:OP08-039", "d:OP12-082", "e:OP05-094", `f:${C2}`] });
    play(g, "c");
    return g;
  };
  it("finds a Dressrosa Stage and plays one of cost 1 from the hand", () => {
    const g = go(["o:OP15-057", "z:OP08-039"]);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    order(g, 3, 2, 1, 0);
    expect(deck(g, "p1").slice(-4)).toEqual(["f", "e", "d", "b"]);
    expect(targets(g)).toEqual(["a", "o"]);
    take(g, "a");
    expect(stageOf(g)).toBe("a");
    expect(hand(g, "p1")).toEqual(["o", "z"]);
    expect(active(g, "p1")).toBe(8);
  });
  it("can keep the Stage in hand", () => {
    const g = go();
    take(g, "a");
    order(g, 0, 1, 2, 3);
    decline(g);
    expect(stageOf(g)).toBeUndefined();
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("can take none and still play one that was in hand", () => {
    const g = go(["o:OP15-057"]);
    decline(g);
    order(g, 0, 1, 2, 3, 4);
    take(g, "o");
    expect(stageOf(g)).toBe("o");
    expect(deck(g, "p1").slice(-5)).toEqual(["a", "b", "d", "e", "f"]);
  });
  it("blocks", () => {
    expect(guards("EB03-048")).toBe(true);
  });
});

describe("EB03-049 I Knew You People Were Behind This.", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP06-021", hand: ["e:EB03-049", "x:OP06-094", "y:OP16-105"], trash: ["m:ST12-005", "n:OP16-105", "o:OP14-101", `c:${C4}`], don: { active: 9 }, ...t });
    play(g, "e");
    return g;
  };
  it("[Main] plays one of cost 6 or less and one of cost 4 or less, from hand and trash", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["m", "n", "x", "y"]);
    take(g, "n");
    expect(targets(g)).toEqual(["m", "x"]);
    take(g, "x");
    expect(sorted(board(g, "p1"))).toEqual(["n", "x"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 8]);
  });
  it("[Main] can play only the smaller one, or both from the same place", () => {
    const g = go();
    accept(g);
    decline(g);
    expect(targets(g)).toEqual(["m", "x"]);
    take(g, "m");
    expect(board(g, "p1")).toEqual(["m"]);
    const h = go();
    accept(h);
    choose(h, "n", "m");
    expect(sorted(board(h, "p1"))).toEqual(["m", "n"]);
  });
  it("[Main] may be declined", () => {
    const g = go();
    decline(g);
    expect([active(g, "p1"), board(g, "p1").length]).toEqual([8, 0]);
  });
  it("[Main] plays nobody without seven more DON!!, or with another Leader", () => {
    for (const g of [go({ don: { active: 7 } }), go({ lead: "OP14-080" })]) {
      accept(g);
      expect(targets(g)).toEqual([]);
      expect(board(g, "p1")).toEqual([]);
    }
  });
  it("[Counter] adds 3000 to the Leader, whoever it is", () => {
    const g = set({ turn: "p2", hand: ["e:EB03-049"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("EB03-054 Nico Robin", () => {
  const go = (l?: number) => {
    const g = set({ hand: ["c:EB03-054"], life: l });
    play(g, "c");
    return g;
  };
  it("changes the top Life card for the top card of the deck", () => {
    const g = go();
    take(g, "apply");
    if (offers(g).includes("p1-life-1")) take(g, "p1-life-1");
    if (offers(g).length > 0) take(g, offers(g)[0]!);
    expect(trash(g, "p1")).toEqual(["p1-life-1"]);
    expect(life(g, "p1")).toEqual([top(), "p1-life-2", "p1-life-3"]);
    expect(faceUp(g)[0]).toBe(false);
  });
  it("cannot trash the bottom Life card", () => {
    const g = go();
    take(g, "apply");
    expect(offers(g)).not.toContain("p1-life-3");
  });
  it("may add none after the cost", () => {
    const g = go();
    take(g, "apply");
    choose(g, "p1-life-1");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("may be declined, and does nothing without Life cards", () => {
    const g = go();
    decline(g);
    expect(life(g, "p1")).toEqual(["p1-life-1", "p1-life-2", "p1-life-3"]);
    const h = go(0);
    accept(h);
    expect(life(h, "p1")).toEqual([]);
  });
  it("[Trigger] plays itself for a card of the hand", () => {
    const g = hit("EB03-054", { hand: [`h:${base}`, `i:${C2}`] });
    trigger(g);
    accept(g);
    take(g, "h");
    expect(board(g, "p1")).toEqual(["t"]);
    decline(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["i"], ["h"]]);
  });
  it("[Trigger] does not play it with an empty hand, or when the cost is refused", () => {
    const g = hit("EB03-054");
    if (canTrigger(g)) trigger(g);
    accept(g);
    expect(board(g, "p1")).toEqual([]);
    const h = hit("EB03-054", { hand: [`h:${base}`] });
    trigger(h);
    decline(h);
    expect([board(h, "p1"), hand(h, "p1")]).toEqual([[], ["h"]]);
  });
});

describe("EB03-061 Uta", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["c:EB03-061"], theirs: [`a:${C4}`, `b:${C5}`], don: { active: 2, rested: 2 }, ...t });
    activate(g, "c");
    return g;
  };
  it("sets a DON!! active, then rests a Character of cost 4 or less, once in a turn", () => {
    const g = go();
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
    expect(targets(g)).toEqual(["a", "don"]);
    take(g, "a");
    expect(offers(g)).toEqual([]);
    expect([isRested(g, "p2", "a"), rested(g, "p2")]).toEqual([true, 0]);
    expect(canActivate(g, "c")).toBe(false);
  });
  it("can rest an opposing DON!! instead, or nothing", () => {
    const g = go();
    decline(g);
    expect(active(g, "p1")).toBe(2);
    take(g, "don");
    expect([active(g, "p2"), rested(g, "p2"), isRested(g, "p2", "a")]).toEqual([9, 1, false]);
    const h = go();
    decline(h);
    decline(h);
    expect([rested(h, "p2"), isRested(h, "p2", "a")]).toEqual([0, false]);
  });
  it("can rest one also without rested DON!!", () => {
    const g = go({ don: { active: 2 } });
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
  });
  const end = (dn: Dons) => {
    const g = set({ mine: ["c!:EB03-061", "f!:OP06-005", `n!:${C2}`], don: dn });
    g.pass();
    return g;
  };
  it("at the end of the own turn, for one DON!! sets a FILM Character active", () => {
    const g = end({ active: 2 });
    take(g, "apply");
    expect(targets(g)).toEqual(["c", "f"]);
    take(g, "f");
    expect(["c", "f", "n"].map((id) => isRested(g, "p1", id))).toEqual([true, false, true]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 1]);
  });
  it("at the end of the turn may be declined, and needs an active DON!!", () => {
    const g = end({ active: 2 });
    decline(g);
    expect([active(g, "p1"), isRested(g, "p1", "f")]).toEqual([2, true]);
    const h = end({ rested: 2 });
    if (h.state.turn === 11) finishYes(h);
    expect(isRested(h, "p1", "f")).toBe(true);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", mine: ["f!:OP06-005", "c!:EB03-061"] });
    g.pass();
    if (g.state.turn === 12) expect(offers(g)).toEqual([]);
    expect(rested(g, "p1")).toBe(0);
  });
});

describe("EB04-006 Moda", () => {
  const go = (at: number) => {
    const g = set({ hand: ["c:EB04-006"], top: [...same(at - 1, "q"), "a:EB04-010", ...same(3, "r")] });
    play(g, "c");
    return g;
  };
  it("takes the Stage of that name from the top seven cards", () => {
    const g = set({ hand: ["c:EB04-006"], top: [...five, `h:${P3}`, "s:EB04-010"] });
    play(g, "c");
    expect(targets(g)).toEqual(["s"]);
    take(g, "s");
    order(g, 5, 4, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["s"]);
    expect(deck(g, "p1").slice(-6)).toEqual(["h", "f", "e", "d", "b", "a"]);
  });
  it("does not see the eighth card", () => {
    const g = go(8);
    expect(targets(g).filter((o) => !o.startsWith("order:"))).toEqual([]);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("a");
  });
  it("may take none, and does not take other cards of the type", () => {
    const g = set({ hand: ["c:EB04-006"], top: ["b:EB04-006", "a:EB04-010"] });
    play(g, "c");
    expect(targets(g)).toEqual(["a"]);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-7)).toContain("a");
  });
});

describe("EB04-014 Kozuki Sukiyaki", () => {
  it("gives a rested DON!! to a Wano Leader, once in a turn, without resting", () => {
    const g = set({ lead: "OP06-022", mine: ["c:EB04-014"], don: { active: 1, rested: 2 } });
    activate(g, "c");
    if (offers(g).length > 0) take(g, offers(g)[0]!);
    expect([given(g, ME), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 1]);
    expect(isRested(g, "p1", "c")).toBe(false);
    expect(canActivate(g, "c")).toBe(false);
  });
  it("gives nothing to another Leader, or with only active DON!!", () => {
    for (const t of [{ don: { rested: 2 } }, { lead: "OP06-022", don: { active: 2 } }] as Table[]) {
      const g = set({ mine: ["c:EB04-014"], ...t });
      if (canActivate(g, "c")) activate(g, "c");
      expect(given(g, ME)).toBe(0);
    }
  });
  it("blocks", () => {
    expect(guards("EB04-014")).toBe(true);
  });
});

describe("EB04-021 Igaram", () => {
  const own = [`x:${base}`];
  it("played with a Vivi Leader, draws two and trashes one", () => {
    const g = set({ lead: "EB03-001", hand: ["c:EB04-021", ...own] });
    play(g, "c");
    expect(targets(g)).toEqual([top(1), top(2), "x"]);
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top(1), top(2)], ["x"]]);
  });
  it("does neither with another Leader", () => {
    const g = set({ hand: ["c:EB04-021", ...own] });
    play(g, "c");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["x"]);
  });
  it("once in a turn, for a card of the hand, gives a rested DON!! to an own card", () => {
    const g = set({ mine: ["c:EB04-021", `m:${C2}`], hand: [...own, `y:${C2}`], don: { active: 1, rested: 2 } });
    activate(g, "c");
    accept(g);
    take(g, "x");
    expect(targets(g)).toEqual(["c", "m", ME]);
    take(g, "m");
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 1]);
    expect(isRested(g, "p1", "c")).toBe(false);
    expect(canActivate(g, "c")).toBe(false);
  });
  it("cannot give without a card to trash, and may give none", () => {
    expect(canActivate(set({ mine: ["c:EB04-021"], don: { rested: 2 } }), "c")).toBe(false);
    const g = set({ mine: ["c:EB04-021"], hand: [...own, `y:${C2}`], don: { rested: 2 } });
    activate(g, "c");
    accept(g);
    take(g, "x");
    decline(g);
    expect([rested(g, "p1"), trash(g, "p1")]).toEqual([2, ["x"]]);
  });
});

describe("EB04-034 Charlotte Pudding", () => {
  const go = (events: number, t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["c:EB04-034", `m:${C2}`], hand: [`x:${base}`, `e:${GUARD}`], trash: same(events, "v", GUARD), ...t });
    attack(g, FOE, ME);
    return g;
  };
  it("for a card of the hand, raises an own card by 2000 with four Events in the trash", () => {
    const g = go(4);
    accept(g);
    take(g, "x");
    expect(targets(g)).toEqual(["c", "m", ME]);
    take(g, ME);
    toCounter(g);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("counts the Event trashed as cost", () => {
    const g = go(3);
    accept(g);
    take(g, "e");
    take(g, "m");
    expect(pw(g, "m")).toBe(6000);
  });
  it("raises nobody with three Events", () => {
    const g = go(3);
    accept(g);
    take(g, "x");
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(5000);
  });
  it("may be declined, and cannot be used with an empty hand", () => {
    const g = go(4);
    decline(g);
    expect([hand(g, "p1").length, pw(g, ME)]).toEqual([2, 5000]);
    expect(targets(go(4, { hand: [] }))).toEqual([]);
  });
  it("is asked once in a turn", () => {
    const g = go(4, { theirs: [`a:${C3}`] });
    accept(g);
    take(g, "x");
    take(g, ME);
    settle(g);
    attack(g, "a", ME);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["e"]);
  });
  it("blocks", () => {
    expect(guards("EB04-034")).toBe(true);
  });
});

describe("EB04-035 Hitokiri Kamazo", () => {
  const own = ["o:OP15-061", "q:OP15-061"];
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP10-099", mine: ["c:EB04-035"], hand: own, don: { active: 5 }, ...t });
    play(g, "o");
    return g;
  };
  it("in the own turn, replaces a returned DON!! with a rested one, once", () => {
    const g = go();
    take(g, "apply");
    choose(g, "return-don:active");
    finishYes(g);
    expect([don(g), active(g, "p1"), rested(g, "p1")]).toEqual([5, 3, 2]);
    play(g, "q");
    finishYes(g);
    expect(don(g)).toBe(4);
  });
  it("may add none", () => {
    const g = go();
    take(g, "apply");
    choose(g, "return-don:active");
    decline(g);
    expect(don(g)).toBe(4);
  });
  it("does it also when the opponent's effect returns the DON!!", () => {
    const g = set({ lead: "OP10-099", mine: ["c:EB04-035", `m:${C4}`], theirs: ["p!:OP14-065"], don: { active: 5 } });
    strike(g, "m", "p");
    finishYes(g);
    expect(trash(g, "p2")).toContain("p");
    expect([don(g), rested(g, "p1")]).toEqual([5, 1]);
  });
  it("does nothing with another Leader, or when no DON!! is returned", () => {
    const g = go({ lead: "OP07-019" });
    finishYes(g);
    expect(don(g)).toBe(4);
    const h = go();
    decline(h);
    expect(don(h)).toBe(5);
  });
  it("does nothing in the opponent's turn, but blocks", () => {
    const g = set({ lead: "OP10-099", turn: "p2", mine: ["c:EB04-035", "m:EB01-037"], theirs: [`a:${base}`], don: { active: 5 } });
    attack(g, FOE, ME);
    finishYes(g);
    expect(don(g)).toBe(4);
    expect(canBlock(g, "c")).toBe(true);
  });
});

describe("EB04-039 Eustass Captain Kid", () => {
  it("played, adds an active DON!!, or none", () => {
    const g = set({ hand: ["c:EB04-039"], don: { active: 8 } });
    play(g, "c");
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 7]);
    const h = set({ hand: ["c:EB04-039"], don: { active: 8 } });
    play(h, "c");
    decline(h);
    expect(don(h)).toBe(8);
  });
  it("adds none with ten on the field", () => {
    const g = set({ hand: ["c:EB04-039"] });
    play(g, "c");
    finishYes(g);
    expect(don(g)).toBe(10);
  });
  it("trashes itself to play a Kid Pirates one of cost 5 or less for free", () => {
    const g = set({ mine: ["c:EB04-039"], hand: ["a:OP05-074", "b:EB04-039", `z:${C2}`, "d:OP05-064"] });
    activate(g, "c");
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect([board(g, "p1"), trash(g, "p1"), active(g, "p1")]).toEqual([["a"], ["c"], 10]);
  });
  it("may play nobody after the cost", () => {
    const g = set({ mine: ["c:EB04-039"], hand: ["a:OP05-074"] });
    activate(g, "c");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], ["a"]]);
  });
});

describe("EB04-043 Kaku", () => {
  const KO = "ko:EB01-059"; // K.O., any cost
  const go = (target: string, t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:EB04-043", "m:EB03-040", "r:OP13-011", "big:OP07-089"], trash: same(3, "t"), foeHand: [KO, "kp:EB01-059"], foeDon: { active: 10 }, foeLife: 1, ...t });
    hitBy(g, target);
    return g;
  };
  it("saves a black Character of base cost 5 or less for three cards of the trash", () => {
    const g = go("m");
    expect(g.player).toBe("p1");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    finishYes(g);
    expect(board(g, "p1")).toContain("m");
    expect(trash(g, "p1")).toEqual([]);
    expect(sorted(deck(g, "p1").slice(-3))).toEqual(["t0", "t1", "t2"]);
  });
  it("saves itself, and looks at the base cost", () => {
    const g = go("k");
    expect(mayReplace(g)).toBe(true);
    // base cost 4, raised to 6 by the Leader's type and five cards in the trash
    const h = go("l", { lead: "OP07-079", mine: ["k:EB04-043", "l:EB04-048"], trash: same(5, "t") });
    expect(cost(h.state, "p1", "l")).toBe(6);
    expect(mayReplace(h)).toBe(true);
  });
  it("chooses which three cards go under the deck, and their order", () => {
    const g = go("m", { trash: [`t0:${C2}`, `t1:${C3}`, `t2:${C4}`, `t3:${C5}`] });
    replaceIt(g);
    choose(g, "t3", "t0", "t2");
    expect(trash(g, "p1")).toEqual(["t1"]);
    expect(deck(g, "p1").slice(-3)).toEqual(["t3", "t0", "t2"]); // the order in which they are chosen
  });
  it("may be declined", () => {
    const g = go("m");
    refuseReplacement(g);
    expect(trash(g, "p1")).toContain("m");
  });
  it("does not save another colour, a base cost of 6, or with two cards in the trash", () => {
    for (const g of [go("r"), go("big"), go("m", { trash: same(2, "t") })]) {
      expect(mayReplace(g)).toBe(false);
      expect(board(g, "p1")).toHaveLength(3);
    }
  });
  it("saves only once in a turn", () => {
    const g = go("m", { trash: same(6, "t"), foeHand: ["ko:EB01-051", "k2:EB01-051"] });
    replaceIt(g);
    finishYes(g);
    play(g, "k2");
    accept(g);
    choose(g, "m");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toContain("m");
  });
  it("does not help in battle or against a return to the hand", () => {
    const g = set({ turn: "p2", mine: ["k:EB04-043", "m!:EB03-040"], trash: same(3, "t"), theirs: [`x:${C6}`] });
    strike(g, "x", "m");
    expect(trash(g, "p1")).toContain("m");
    const h = go("m", { foeHand: [BOUNCE6] });
    expect(mayReplace(h)).toBe(false);
    expect(board(h, "p1")).not.toContain("m");
  });
  it("played, trashes the top two cards of the deck", () => {
    const g = set({ hand: ["k:EB04-043"] });
    play(g, "k");
    expect(sorted(trash(g, "p1"))).toEqual([top(1), top(2)]);
  });
});

describe("EB04-048 Rob Lucci", () => {
  const seen = (bin: number, lead?: string, turn: PlayerId = "p1") => {
    const g = set({ lead, turn, mine: ["k:EB04-048"], trash: same(bin, "t") });
    return [pw(g, "k"), cost(g.state, "p1", "k")];
  };
  it("gains 1000 power and 2 cost for every five cards in the trash", () => {
    expect([4, 5, 9, 10].map((n) => seen(n, "OP07-079"))).toEqual([[6000, 4], [7000, 6], [7000, 6], [8000, 8]]);
    expect(seen(5, "OP18-079", "p2")).toEqual([7000, 6]);
  });
  it("gains nothing with another Leader", () => {
    expect(seen(10)).toEqual([6000, 4]);
  });
  const go = () => {
    const g = set({ mine: [`m:${base}`], hand: ["k:EB04-048"] });
    play(g, "k");
    return g;
  };
  it("played, trashes an own Character, itself included, to draw one", () => {
    const g = go();
    take(g, "apply");
    expect(targets(g)).toEqual(["k", "m"]);
    take(g, "m");
    expect([trash(g, "p1"), hand(g, "p1"), board(g, "p1")]).toEqual([["m"], [top()], ["k"]]);
  });
  it("may be declined", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1"), board(g, "p1").length]).toEqual([[], 2]);
  });
});

describe("EB04-051 Emet", () => {
  it("attacks only with a Character of 12000 base power on the field, of either side", () => {
    expect(canAttack(set({ mine: ["k:EB04-051"] }), "k")).toBe(false);
    expect(canAttack(set({ mine: ["k:EB04-051"], theirs: ["o:P-041"] }), "k")).toBe(true);
    expect(canAttack(set({ mine: ["k:EB04-051", "o:P-041"] }), "k")).toBe(true);
  });
  it("does not count power that comes from DON!!", () => {
    const g = set({ mine: ["k:EB04-051", `o:${P10}`], don: { on: { o: 2 } } });
    expect(pw(g, "o")).toBe(12000);
    expect(canAttack(g, "k")).toBe(false);
  });
  it("[Trigger] takes 3000 from all opposing Characters for the turn, and plays itself with no Life left", () => {
    const g = hit("EB04-051", { life: ["t:EB04-051", "."], mine: [`m:${C2}`], theirs: [`a:${C2}`, `b:${C3}`] });
    trigger(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), pw(g, "m"), pw(g, FOE, "p2")]).toEqual([1000, 2000, 4000, 5000]);
    expect(board(g, "p1")).toEqual(["m", "t"]);
    untilTurn(g, 13);
    expect(pw(g, "a", "p2")).toBe(4000);
  });
  it("[Trigger] goes to the trash with one Life card left", () => {
    const g = hit("EB04-051", { life: ["t:EB04-051", `u:${base}`, "."], theirs: [`a:${C2}`] });
    trigger(g);
    expect(pw(g, "a", "p2")).toBe(1000);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([[], ["t"]]);
  });
});

describe("EB04-057 Vegapunk", () => {
  const mine = ["k:EB04-057", "s:OP13-101", "r:ST21-013", "y:OP07-108"];
  const after = (target: string, by: string, l = 2) => {
    const g = set({ turn: "p2", life: l, mine, foeHand: [by] });
    hitBy(g, target);
    finish(g);
    return board(g, "p1").includes(target);
  };
  const KO = "ko:EB01-059";
  it("with two Life cards, keeps yellow Scientists, itself included, on the field", () => {
    expect(["s", "k"].map((id) => after(id, KO))).toEqual([true, true]);
    expect(after("s", BOUNCE6)).toBe(true);
    expect(after("s", "ko:OP10-060")).toBe(true);
  });
  it("does not keep other colours or types, nor anybody with three Life cards", () => {
    expect([after("r", KO), after("y", KO), after("s", KO, 3)]).toEqual([false, false, false]);
  });
  it("does not help in battle, or against an own effect", () => {
    const g = set({ turn: "p2", life: 2, mine: ["k:EB04-057", "s!:OP13-101"], theirs: [`x:${C6}`] });
    beat(g, "x", "s");
    expect(trash(g, "p1")).toContain("s");
    const h = set({ life: 2, mine: ["k:EB04-057", "s:OP13-101"], hand: ["l:EB04-048"] });
    play(h, "l");
    take(h, "apply");
    take(h, "s");
    expect(trash(h, "p1")).toEqual(["s"]);
  });
  it("blocks with a DON!! only", () => {
    expect(guards("EB04-057")).toBe(false);
    expect(guards("EB04-057", { don: { on: { c: 1 } } })).toBe(true);
  });
});

describe("EB04-060 Gum-Gum Hawk Gatling", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:EB04-060", "a:OP07-108", `b:${C2}`], theirs: [`x:${C2}`], ...t });
    play(g, "e");
    return g;
  };
  it("[Main] changes a Life card for an Egghead one face-up, then takes 1000 from an opposing one", () => {
    const g = go();
    take(g, "apply");
    expect(targets(g)).toEqual(["p1-life-1", "p1-life-3"]);
    take(g, "p1-life-3");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([life(g, "p1"), faceUp(g)]).toEqual([["a", "p1-life-1", "p1-life-2"], [true, false, false]]);
    take(g, "x");
    expect(pw(g, "x", "p2")).toBe(3000);
    expect(sorted(hand(g, "p1"))).toEqual(["b", "p1-life-3"]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("[Main] may add none, and still weaken one or nobody", () => {
    const g = go();
    take(g, "apply");
    take(g, "p1-life-1");
    decline(g);
    expect(life(g, "p1")).toEqual(["p1-life-2", "p1-life-3"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(pw(g, "x", "p2")).toBe(3000);
  });
  it("[Main] may be declined, and does nothing without Life cards", () => {
    const g = go();
    decline(g);
    expect([life(g, "p1").length, pw(g, "x", "p2")]).toEqual([3, 4000]);
    const h = go({ life: 0 });
    finishYes(h);
    expect([life(h, "p1"), pw(h, "x", "p2")]).toEqual([[], 4000]);
  });
  it("[Trigger] draws two and trashes one", () => {
    const g = hit("EB04-060", { hand: [`h:${base}`] });
    trigger(g);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(sorted(trash(g, "p1"))).toEqual(["h", "t"]);
  });
});

describe("EB05-053 Charlotte Praline", () => {
  const go = (foes: number, own = [`a:${base}`, `b:${C2}`]) => {
    const g = set({ mine: ["c:EB05-053"], hand: own, foeHand: same(foes, "f") });
    attack(g, "c", FOE);
    return g;
  };
  it("attacking, puts a card of the hand on top of Life against nine cards in hand", () => {
    const g = go(9);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(life(g, "p1")).toEqual(["b", "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect([faceUp(g)[0], hand(g, "p1")]).toEqual([false, ["a"]]);
  });
  it("may add none", () => {
    const g = go(9);
    decline(g);
    expect([life(g, "p1").length, hand(g, "p1").length]).toEqual([3, 2]);
  });
  it("does nothing against eight", () => {
    const g = go(8);
    expect(targets(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("does it once in a turn, even attacking again", () => {
    const g = go(9);
    take(g, "a");
    settle(g);
    (g.state.players.p1.board[0] as { rested: boolean }).rested = false;
    attack(g, "c", FOE);
    expect(g.state.players.p2.hand.length).toBeGreaterThanOrEqual(9);
    expect(targets(g)).toEqual([]);
  });
  it("[Trigger] plays itself for a card, with two Life cards left", () => {
    const g = hit("EB05-053", { hand: [`h:${base}`, `i:${C2}`] });
    trigger(g);
    accept(g);
    take(g, "i");
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1")]).toEqual([["t"], ["i"], ["h"]]);
  });
  it("[Trigger] does not play it with three left, or without paying", () => {
    const g = hit("EB05-053", { hand: [`h:${base}`], life: ["t:EB05-053", ...same(3, "u"), "."] });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
    const h = hit("EB05-053", { hand: [`h:${base}`] });
    trigger(h);
    decline(h);
    expect([board(h, "p1"), hand(h, "p1")]).toEqual([[], ["h"]]);
  });
});

describe("EB05-056 Nico Olvia", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP09-062", hand: ["c:EB05-056", `h:${base}`, "i:OP07-099", "j:EB04-060"], ...t });
    play(g, "c");
    return g;
  };
  it("for a card with a [Trigger], draws two", () => {
    const g = go();
    take(g, "apply");
    expect(targets(g)).toEqual(["i", "j"]);
    take(g, "i");
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["i"], ["h", "j", top(1), top(2)]]);
  });
  it("may be declined, and cannot be paid with a card without [Trigger]", () => {
    const g = go();
    decline(g);
    expect(hand(g, "p1")).toEqual(["h", "i", "j"]);
    const h = go({ hand: ["c:EB05-056", `h:${base}`] });
    finishYes(h);
    expect(hand(h, "p1")).toEqual(["h"]);
  });
  it("draws nothing with another Leader", () => {
    const h = go({ lead: "OP08-002" });
    accept(h);
    choose(h, "i");
    expect(hand(h, "p1").filter((id) => id.startsWith("p1-deck"))).toEqual([]);
  });
  it("[Trigger] plays it, and it works from there", () => {
    const g = hit("EB05-056", { lead: "OP09-062", hand: ["i:OP07-099"] });
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    accept(g);
    choose(g, "i");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
});

describe("OP02-013 Portgas.D.Ace", () => {
  const foes = [`a:${C2}`, `b:${C3}`, `d:${base}`];
  const go = (lead?: string) => {
    const g = set({ lead, hand: ["c:OP02-013"], theirs: foes });
    play(g, "c");
    return g;
  };
  it("takes 3000 from two different Characters for the turn, and can attack at once", () => {
    const g = go("OP08-002");
    expect(targets(g)).toEqual(["a", "b", "d"]);
    take(g, "a");
    expect(targets(g)).toEqual(["b", "d"]);
    take(g, "d");
    expect(["a", "b", "d"].map((id) => pw(g, id, "p2"))).toEqual([1000, 5000, -1000]);
    expect(board(g, "p2")).toHaveLength(3);
    expect(canAttack(g, "c", FOE)).toBe(true);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(4000);
  });
  it("can attack at once also without weakening anybody", () => {
    const g = go("OP08-002");
    decline(g);
    expect(pw(g, "a", "p2")).toBe(4000);
    expect(canAttack(g, "c")).toBe(true);
  });
  it("can weaken only one", () => {
    const g = go("OP08-002");
    take(g, "b");
    decline(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([4000, 2000]);
  });
  it("with another Leader weakens them but cannot attack yet", () => {
    const g = go();
    choose(g, "a", "b");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([1000, 2000]);
    expect(canAttack(g, "c")).toBe(false);
  });
});

describe("OP03-097 Six King Pistol", () => {
  const go = (own = [`x:${base}`]) => {
    const g = set({ turn: "p2", mine: [`m:${C2}`], hand: ["e:OP03-097", ...own] });
    attack(g, FOE, ME);
    toCounter(g);
    return g;
  };
  it("[Counter] for a card of the hand, adds 3000 to an own card for the battle", () => {
    const g = go();
    counterEvent(g, "e");
    accept(g);
    choose(g, "x");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(8000);
    expect(sorted(trash(g, "p1"))).toEqual(["e", "x"]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter] can be used without paying, for nothing", () => {
    const g = go();
    counterEvent(g, "e");
    decline(g);
    expect([defense(g), hand(g, "p1"), trash(g, "p1")]).toEqual([5000, ["x"], ["e"]]);
  });
  it("[Counter] gives nothing with no other card in hand", () => {
    const g = go([]);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger] draws one, then K.O.s one of cost 1 or less", () => {
    const g = hit("OP03-097", { theirs: [`a:${base}`, `b:${C2}`] });
    trigger(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("[Trigger] may K.O. nobody", () => {
    const g = hit("OP03-097", { theirs: [`a:${base}`] });
    trigger(g);
    decline(g);
    expect([hand(g, "p1").length, board(g, "p2").length]).toEqual([1, 1]);
  });
});

describe("OP05-007 Sabo", () => {
  const go = (...theirs: string[]) => {
    const g = set({ hand: ["c:OP05-007"], theirs });
    play(g, "c");
    return g;
  };
  it("K.O.s two whose powers add up to exactly 4000", () => {
    const g = go(`a:${base}`, `b:${base}`, `d:${C2}`, `e:${C3}`);
    expect(targets(g)).toEqual(["a", "b", "d"]);
    take(g, "a");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect(trash(g, "p2")).toEqual(["a", "b"]);
  });
  it("K.O.s one of 4000, and then no other", () => {
    const g = go(`a:${base}`, `d:${C2}`);
    take(g, "d");
    expect(targets(g)).toEqual([]);
    if (offers(g).length > 0) decline(g);
    expect(trash(g, "p2")).toEqual(["d"]);
  });
  it("does not go past 4000 with two, and stops at two", () => {
    const g = go(`a:${base}`, `p:${P3}`);
    take(g, "p");
    expect(targets(g)).toEqual([]);
    const h = go("a:OP18-105", "b:OP18-105", "d:OP18-105");
    choose(h, "a", "b");
    expect(offers(h)).toEqual([]);
    expect(board(h, "p2")).toEqual(["d"]);
  });
  it("counts a negative power", () => {
    const g = set({ lead: "EB03-001", hand: ["c:OP05-007"], theirs: ["a:OP18-105", `e:${C3}`, `f:${C4}`] });
    activate(g, ME);
    take(g, "a");
    if (offers(g).length > 0) finish(g);
    expect(pw(g, "a", "p2")).toBe(-1000);
    play(g, "c");
    take(g, "a");
    expect(targets(g)).toEqual(["e"]);
    take(g, "e");
    expect(sorted(trash(g, "p2"))).toEqual(["a", "e"]);
  });
  it("may K.O. none", () => {
    const g = go(`a:${base}`);
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
});

describe("OP05-008 Chaka", () => {
  const go = (dn: Dons = { rested: 3, on: { c: 1 } }) => set({ mine: ["c:OP05-008", `m:${C2}`], don: dn });
  it("with a DON!!, gives two rested ones to one card, once in a turn", () => {
    const g = go();
    activate(g, "c");
    take(g, ME);
    expect([given(g, ME), given(g, "m"), given(g, "c"), rested(g, "p1")]).toEqual([2, 0, 1, 1]);
    expect(offers(g)).toEqual([]);
    expect([canActivate(g, "c"), isRested(g, "p1", "c")]).toEqual([false, false]);
  });
  it("can give one or none, also to itself or another Character", () => {
    const g = go();
    activate(g, "c");
    take(g, "give:m:1");
    expect([given(g, "m"), rested(g, "p1"), offers(g).length]).toEqual([1, 2, 0]);
    const h = go();
    activate(h, "c");
    take(h, "c");
    expect(given(h, "c")).toBe(3);
    const i = go();
    activate(i, "c");
    decline(i);
    expect(rested(i, "p1")).toBe(3);
  });
  it("cannot without a DON!! on it, and takes no active ones", () => {
    expect(canActivate(go({ rested: 3 }), "c")).toBe(false);
    const g = go({ active: 3, on: { c: 1 } });
    if (canActivate(g, "c")) activate(g, "c");
    finishYes(g);
    expect([active(g, "p1"), given(g, ME)]).toEqual([3, 0]);
  });
});

describe("OP05-009 Toh-Toh", () => {
  it("draws one when the own Leader has 0 power", () => {
    const g = set({ hand: ["n:EB03-006", "c:OP05-009"] });
    play(g, "n");
    finishYes(g);
    expect(pw(g, ME)).toBe(0);
    expect(hand(g, "p1")).toEqual(["c", top(1)]);
    play(g, "c");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
  it("draws none with 1000 or more", () => {
    const g = set({ hand: ["n:EB03-006", "c:OP05-009"], don: { active: 8, leader: 1 } });
    play(g, "n");
    finishYes(g);
    expect(pw(g, ME)).toBe(1000);
    play(g, "c");
    expect(hand(g, "p1")).toEqual([top(1)]);
    const h = set({ hand: ["c:OP05-009"] });
    play(h, "c");
    expect(hand(h, "p1")).toEqual([]);
  });
});

describe("OP05-013 Bunny Joe", () => {
  it("blocks, unless rested", () => {
    expect(guards("OP05-013")).toBe(true);
    const g = set({ turn: "p2", mine: ["c!:OP05-013"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "c")).toBe(false);
  });
});
