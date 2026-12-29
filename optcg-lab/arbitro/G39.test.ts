// Referee tests, group G39: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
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
  const o = offers(g).find((x) => x === `don-${n}`);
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
/** Pays with the first or the last card of p1's Life: named by its place or by its card. */
const lifeEnd = (g: Game, where: "top" | "bottom") => {
  accept(g);
  const pile = life(g, "p1");
  const id = where === "top" ? pile[0]! : pile.at(-1)!;
  if (offers(g).includes(id)) return take(g, id);
  const word = offers(g).find((x) => x.includes(where));
  if (word) {
    take(g, word);
    if (life(g, "p1").length === pile.length) pick(g, id);
  } else if (life(g, "p1").length === pile.length) throw new Error(`no ${where}: ${JSON.stringify(offers(g))}`);
};
const DRESS = "OP15-039"; // Dressrosa Leader
const NOBLE = "OP10-031"; // Dressrosa, cost 5, power 7000
const ARENA = "OP04-096"; // Dressrosa Stage
const LAIR = "OP10-021"; // Stage of another type
const NOVA = "OP10-099"; // Supernovas Leader
const up = (g: Game) => !g.state.players.p1.leaderRested;
const stageUp = (g: Game) => !g.state.players.p1.stage!.rested;
/** Pays "rest a Dressrosa Leader or Stage" with this card. */
const lend = (g: Game, id: string) => {
  accept(g);
  pick(g, id);
};
/** Nothing changes when the engine still offers an activation that cannot do anything. */
const tryActivate = (g: Game, id: string) => {
  if (!canActivate(g, id)) return;
  activate(g, id);
  accept(g);
  finish(g);
};
/** Applies the replacement on offer, or lets the K.O. happen. */
const save = (g: Game) => g.play((a) => a.type === "resolve-effect" && a.summary.includes("to save"));
const fall = (g: Game) => g.play((a) => a.type === "resolve-effect" && !a.summary.includes("to save"));
/** p2's turn: this Character can block FOE's attack on ME. */
const blocks = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return canBlock(g, id);
};

describe("OP10-015 Mocha", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP10-015"], mine: [`m:${C3}`], theirs: [`a:${C3}`, `b:${C8}`], ...t });
    play(g, "k");
    return g;
  };
  it("takes 1000 from one opposing Character until the turn ends", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2"), pw(g, FOE, "p2"), offers(g)]).toEqual([4000, 10000, 5000, []]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("may weaken nobody", () => {
    const g = go();
    decline(g);
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([5000, 10000]);
  });
  it("asks nothing when only the Leader is there", () => {
    expect(offers(go({ theirs: [] }))).toEqual([]);
  });
});

describe("OP10-017 Rock", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP10-017", "s:OP10-008", "x:FIX-001"], don: { active: 2 }, ...t });
    play(g, "k");
    return g;
  };
  it("brings the partner from the hand for free", () => {
    const g = go();
    expect(targets(g)).toEqual(["s"]);
    take(g, "s");
    expect([board(g, "p1"), hand(g, "p1"), active(g, "p1"), offers(g)]).toEqual([["k", "s"], ["x"], 0, []]);
  });
  it("may bring nobody", () => {
    const g = go();
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["s", "x"]]);
  });
  it("does nothing when the partner is already on our field", () => {
    const g = go({ mine: ["o:OP10-008"] });
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["s", "x"]]);
  });
  it("does not care about a partner on the opposing field", () => {
    expect(targets(go({ theirs: ["o:OP10-008"] }))).toEqual(["s"]);
  });
  it("can be trashed for the partner on a full field, which then brings another one", () => {
    const g = go({ mine: same(4), hand: ["k:OP10-017", "s:OP10-008", "r:OP10-017"] });
    take(g, "s");
    take(g, offers(g).find((o) => o.includes("k"))!);
    expect([stay(g, "k"), stay(g, "s"), trash(g, "p1"), targets(g)]).toEqual([false, true, ["k"], ["r"]]);
    take(g, "r");
    take(g, offers(g).find((o) => o.includes("v0"))!);
    finish(g);
    expect(sorted(board(g, "p1"))).toEqual(["r", "s", "v1", "v2", "v3"]);
  });
});

describe("OP10-021 Punk Hazard", () => {
  const go = (t: Table = {}) => set({ lead: "OP10-002", stage: LAIR, mine: [`m:${C3}`], theirs: [`a:${C3}`], don: { active: 3, rested: 2 }, ...t });
  it("rests to give one rested DON!! to the Leader or a Character", () => {
    const g = go();
    activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual(["m", ME]);
    take(g, "m");
    howMany(g, 1);
    expect([g.state.players.p1.board[0]!.attachedDon!.length, rested(g, "p1"), active(g, "p1"), pw(g, "m"), stageUp(g), canActivate(g, "stage")]).toEqual([1, 1, 3, 6000, false, false]);
    const h = go();
    activate(h, "stage");
    accept(h);
    take(h, ME);
    howMany(h, 1);
    expect([h.state.players.p1.leaderAttachedDon.length, rested(h, "p1")]).toEqual([1, 1]);
  });
  it("may give none", () => {
    const g = go();
    activate(g, "stage");
    accept(g);
    finish(g);
    expect([rested(g, "p1"), pw(g, "m"), stageUp(g)]).toEqual([2, 5000, false]);
  });
  it("gives nothing under another Leader", () => {
    const g = go({ lead: "OP10-001" });
    tryActivate(g, "stage");
    expect([rested(g, "p1"), pw(g, "m"), pw(g, ME)]).toEqual([2, 5000, 5000]);
  });
  it("never uses active DON!!", () => {
    const g = go({ don: { active: 3 } });
    tryActivate(g, "stage");
    expect([active(g, "p1"), pw(g, "m")]).toEqual([3, 5000]);
  });
  it("needs to be active", () => {
    expect(canActivate(go({ stage: `${LAIR}!` }), "stage")).toBe(false);
  });
});

describe("OP10-023 Issho", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: "OP12-040", hand: ["k:OP10-023"], mine: [`m:${C3}`], theirs: [`a:${C5}`, `b:${C6}`, `c:${base}`, `d:${C4}`], ...t });
    play(g, "k");
    return g;
  };
  const tired = (g: Game) => ["a", "b", "c", "d"].filter((x) => isRested(g, "p2", x));
  it("rests two opposing Characters of cost 5 or less", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c", "d"]);
    take(g, "a");
    take(g, "c");
    expect([tired(g), offers(g), g.state.players.p2.leaderRested]).toEqual([["a", "c"], [], false]);
  });
  it("may rest one or none", () => {
    const g = go();
    take(g, "d");
    decline(g);
    expect(tired(g)).toEqual(["d"]);
    const h = go();
    decline(h);
    expect(tired(h)).toEqual([]);
  });
  it("needs a Navy Leader", () => {
    const g = go({ lead: DRESS });
    expect([offers(g), tired(g)]).toEqual([[], []]);
  });
});

for (const [number, fuel, wrong] of [["OP10-026", "OP10-027", "OP10-026"], ["OP10-027", "OP10-026", "OP10-027"]] as const) {
  describe(`${number} Kin'emon`, () => {
    const go = (t: Table = {}) => set({ mine: [`k:${number}*`], hand: ["six:OP12-025", "four:OP14-024", `x:${C6}`], trash: [`w:${wrong}`, `f:${fuel}`, "big:OP12-025"], don: {}, ...t });
    const act = (g: Game) => {
      activate(g, "k");
      accept(g);
      pick(g, "f");
    };
    it("goes under the deck with its other self and brings the one of cost 6", () => {
      const g = go();
      act(g);
      anyOrder(g);
      expect([sorted(deck(g, "p1").slice(-2)), deck(g, "p1").length, trash(g, "p1"), targets(g)]).toEqual([["f", "k"], 22, ["w", "big"], ["six"]]);
      take(g, "six");
      expect([board(g, "p1"), hand(g, "p1"), isRested(g, "p1", "six"), offers(g)]).toEqual([["six"], ["four", "x"], false, []]);
    });
    it("lets us choose the order under the deck", () => {
      const ends = [[0, 1], [1, 0]].map((o) => {
        const g = go();
        act(g);
        expect(asksOrder(g)).toBe(true);
        order(g, ...o);
        return deck(g, "p1").slice(-2).join();
      });
      expect(ends.sort()).toEqual(["f,k", "k,f"]);
    });
    it("may bring nobody after paying", () => {
      const g = go();
      act(g);
      anyOrder(g);
      decline(g);
      expect([board(g, "p1"), hand(g, "p1").length, deck(g, "p1").length]).toEqual([[], 3, 22]);
    });
    it("needs the copy with the right power in our trash", () => {
      expect(canActivate(go({ trash: [`w:${wrong}`, "big:OP12-025"], foeTrash: [`f:${fuel}`] }), "k")).toBe(false);
      expect(canActivate(go({ trash: [] }), "k")).toBe(false);
    });
    it("can be paid with nobody to bring", () => {
      const g = go({ hand: [`x:${C6}`] });
      expect(canActivate(g, "k")).toBe(true);
      act(g);
      finish(g);
      expect([board(g, "p1"), hand(g, "p1"), deck(g, "p1").length]).toEqual([[], ["x"], 22]);
    });
    it("can be paid from a rested Character", () => {
      expect(canActivate(go({ mine: [`k:${number}!`] }), "k")).toBe(true);
    });
  });
}

describe("OP10-028 Kouzuki Momonosuke", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP10-028*"], top: ["a:OP12-023", "b:OP07-116", "c:OP01-055", "d:OP08-022", "e:EB02-029", "f:OP12-025"], don: { active: 3 }, ...t });
  const act = (g: Game) => {
    activate(g, "k");
    accept(g);
  };
  it("takes up to two of the type among five cards, an Event included", () => {
    const g = go();
    act(g);
    expect([active(g, "p1"), rested(g, "p1"), trash(g, "p1"), targets(g)]).toEqual([1, 2, ["k"], ["a", "b", "d"]]);
    take(g, "a");
    take(g, "b");
    expect(asksOrder(g)).toBe(true);
    anyOrder(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(deck(g, "p1").slice(-3)), offers(g)]).toEqual([["a", "b"], "f", ["c", "d", "e"], []]);
  });
  it("lets us choose the order of the rest", () => {
    const g = go({ top: ["a:OP12-023", "b:OP07-116", "c:OP01-055", "d:OP08-022", "e:EB02-029"] });
    act(g);
    take(g, "a");
    take(g, "d");
    order(g, 2, 0, 1);
    const first = deck(g, "p1").slice(-3);
    expect([sorted(first), first.join() === "b,c,e"]).toEqual([["b", "c", "e"], false]);
  });
  it("may take one or none", () => {
    const g = go();
    act(g);
    take(g, "d");
    decline(g);
    anyOrder(g);
    expect([hand(g, "p1"), deck(g, "p1").length]).toEqual([["d"], 25]);
    const h = go();
    act(h);
    decline(h);
    anyOrder(h);
    expect([hand(h, "p1"), sorted(deck(h, "p1").slice(-5))]).toEqual([[], ["a", "b", "c", "d", "e"]]);
  });
  it("needs two active DON!!", () => {
    expect([canActivate(go({ don: { active: 1, rested: 5 } }), "k"), canActivate(go({ don: { active: 2 } }), "k")]).toEqual([false, true]);
  });
});

describe("OP10-034 Franky", () => {
  const go = (t: Table = {}) => set({ turn: "p2", mine: ["k:OP10-034!"], theirs: [`a:${C4}`], life: ["t:ST21-005", "u:FIX-001"], ...t });
  it("survives a battle for the top Life card", () => {
    const g = go();
    strike(g, FOE, "k");
    save(g);
    expect([stay(g, "k"), hand(g, "p1"), life(g, "p1"), isRested(g, "p1", "k")]).toEqual([true, ["t"], ["u"], true]);
  });
  it("only once per turn", () => {
    const g = go();
    strike(g, FOE, "k");
    save(g);
    strike(g, "a", "k");
    expect([offers(g), stay(g, "k"), life(g, "p1")]).toEqual([[], false, ["u"]]);
  });
  it("may be K.O.'d instead", () => {
    const g = go();
    strike(g, FOE, "k");
    decline(g);
    expect([stay(g, "k"), hand(g, "p1"), life(g, "p1").length, trash(g, "p1")]).toEqual([false, [], 2, ["k"]]);
  });
  it("needs a Life card", () => {
    const g = go({ life: 0 });
    strike(g, FOE, "k");
    expect([offers(g), stay(g, "k")]).toEqual([[], false]);
  });
  it("has no answer to an effect", () => {
    const g = blast("k", { mine: ["k:OP10-034"] });
    expect([offers(g), stay(g, "k"), life(g, "p1").length]).toEqual([[], false, 3]);
  });
});

describe("OP10-035 Brook", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP10-035!", `m:${base}`], theirs: [`a:${C5}`, `b:${C6}`, `c:${C7}`], ...t });
    strike(g, "c", "k");
    return g;
  };
  it("rests the opposing Leader or a Character of cost 5 or less when K.O.'d", () => {
    const g = go();
    expect([stay(g, "k"), g.player, targets(g)]).toEqual([false, "p1", ["a", FOE]]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), g.state.players.p2.leaderRested]).toEqual([true, false, false]);
    const h = go();
    take(h, FOE);
    expect([isRested(h, "p2", "a"), h.state.players.p2.leaderRested, canAttack(h, FOE)]).toEqual([false, true, false]);
  });
  it("may rest nothing", () => {
    const g = go();
    decline(g);
    expect([isRested(g, "p2", "a"), g.state.players.p2.leaderRested]).toEqual([false, false]);
  });
  it("works when K.O.'d by an effect, in our own turn too", () => {
    const g = parry("k", { mine: ["k:OP10-035"], theirs: [`a:${C5}`] });
    expect(targets(g)).toContain("a");
    take(g, "a");
    expect([isRested(g, "p2", "a"), stay(g, "k")]).toEqual([true, false]);
  });
  it("does nothing when it is only returned to the hand", () => {
    const g = set({ turn: "p2", mine: ["k:OP10-035"], theirs: [`a:${C5}`], foeHand: ["s:OP09-058"] });
    play(g, "s");
    take(g, "k");
    expect([hand(g, "p1"), offers(g), isRested(g, "p2", "a")]).toEqual([["k"], [], false]);
  });
});

describe("OP10-038 Roronoa Zoro", () => {
  const go = (mine: string[], t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP10-038", ...mine], ...t });
    return pw(g, "k");
  };
  it("gains 2000 in the opposing turn with two rested Characters", () => {
    expect([go([`m:${base}!`, `n:${C2}!`]), go([`m:${base}!`, `n:${C2}!`, `o:${C2}!`])]).toEqual([8000, 8000]);
  });
  it("counts itself when rested", () => {
    expect(pw(set({ turn: "p2", mine: ["k:OP10-038!", `m:${base}!`] }), "k")).toBe(8000);
  });
  it("gains nothing with one, nor from opposing Characters or a rested Leader", () => {
    expect(go([`m:${base}!`, `n:${C2}`], { theirs: [`a:${C2}!`, `b:${C2}!`], tired: true })).toBe(6000);
  });
  it("gains nothing in our turn", () => {
    expect(go([`m:${base}!`, `n:${C2}!`], { turn: "p1" })).toBe(6000);
  });
});

describe("OP10-039 Gum-Gum Dragon Fire Pistol Twister Star", () => {
  const go = (t: Table = {}) => set({ lead: "OP09-022", hand: ["e:OP10-039"], top: ["a:OP09-038", "b:OP09-041", "c:OP10-038", "d:EB02-029", "f:OP09-037", "g:OP09-038"], don: { active: 3 }, ...t });
  it("takes up to two Characters of the type among five cards", () => {
    const g = go();
    play(g, "e");
    expect(targets(g)).toEqual(["a", "c", "f"]);
    take(g, "a");
    take(g, "f");
    expect(asksOrder(g)).toBe(true);
    anyOrder(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(deck(g, "p1").slice(-3)), trash(g, "p1"), offers(g)]).toEqual([["a", "f"], "g", ["b", "c", "d"], ["e"], []]);
  });
  it("may take none", () => {
    const g = go();
    play(g, "e");
    decline(g);
    anyOrder(g);
    expect([hand(g, "p1"), sorted(deck(g, "p1").slice(-5))]).toEqual([[], ["a", "b", "c", "d", "f"]]);
  });
  it("looks at nothing under another Leader", () => {
    const g = go({ lead: NOVA });
    if (canPlay(g, "e")) play(g, "e");
    expect([offers(g), deck(g, "p1").slice(0, 2)]).toEqual([[], ["a", "b"]]);
  });
  it("rests a Character of cost 5 or less as a [Trigger], under any Leader", () => {
    const t = { theirs: [`a:${C5}`, `b:${C6}`] };
    const g = hit("OP10-039", t);
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), trash(g, "p1")]).toEqual([true, false, ["t"]]);
  });
});

describe("OP10-041 Radio Knife", () => {
  const go = (theirs: string[]) => {
    const g = set({ hand: ["e:OP10-041"], mine: [`m:${base}!`], theirs });
    play(g, "e");
    return g;
  };
  it("rests a Character and K.O.s that same one", () => {
    const g = go([`a:${C6}`, `b:${C5}`, `c:${C7}`]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect([board(g, "p2"), trash(g, "p2"), offers(g)]).toEqual([["a", "c"], ["b"], []]);
  });
  it("can rest cost 6 but not K.O. it", () => {
    const g = go([`a:${C6}`, `b:${C5}!`, `c:${C5}`]);
    take(g, "a");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "c"), board(g, "p2")]).toEqual([true, false, ["a", "c"]]);
  });
  it("can rest nobody and still K.O. one already rested, or nobody", () => {
    const g = go([`a:${C4}`, `b:${C5}!`]);
    decline(g);
    expect(targets(g)).toEqual(["b"]);
    decline(g);
    expect([board(g, "p2"), isRested(g, "p2", "a")]).toEqual([["a", "b"], false]);
  });
  it("only rests, up to cost 4, as a [Trigger]", () => {
    const g = hit("OP10-041", { theirs: [`a:${C4}`, `b:${C5}`] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([isRested(g, "p2", "a"), board(g, "p2"), offers(g)]).toEqual([true, ["a", "b"], []]);
  });
});

for (const [number, name] of [["OP10-044", "Cub"], ["OP10-048", "Sai"]] as const) {
  describe(`${number} ${name}`, () => {
    const go = (t: Table = {}) => {
      const g = set({ lead: DRESS, hand: [`k:${number}`], mine: [`m:${base}`], theirs: [`a:${base}`, `b:${C2}`], ...t });
      play(g, "k");
      return g;
    };
    it("rests the Leader to return an opposing Character of cost 1", () => {
      const g = go();
      lend(g, ME);
      expect([up(g), targets(g)]).toEqual([false, ["a"]]);
      take(g, "a");
      expect([hand(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b"]]);
    });
    it("can rest the Stage instead, whatever the Leader is", () => {
      const g = go({ stage: ARENA });
      lend(g, "stage");
      take(g, "a");
      expect([up(g), stageUp(g), hand(g, "p2")]).toEqual([true, false, ["a"]]);
      const h = go({ stage: ARENA, lead: "FIX-LEADER-R" });
      lend(h, "stage");
      take(h, "a");
      expect([up(h), stageUp(h), hand(h, "p2")]).toEqual([true, false, ["a"]]);
    });
    it("may be refused, and may return nobody after paying", () => {
      const g = go();
      decline(g);
      expect([up(g), offers(g), board(g, "p2")]).toEqual([true, [], ["a", "b"]]);
      const h = go();
      lend(h, ME);
      decline(h);
      expect([up(h), board(h, "p2")]).toEqual([false, ["a", "b"]]);
    });
    it("cannot be paid with rested cards or cards of another type", () => {
      for (const t of [{ tired: true }, { tired: true, stage: `${ARENA}!` }, { lead: "FIX-LEADER-R", stage: LAIR }]) {
        const g = go(t);
        expect([offers(g), board(g, "p2")]).toEqual([[], ["a", "b"]]);
      }
    });
  });
}

describe("OP10-047 Koala", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP10-047", "a:OP05-012", "b:OP13-008", `m:${C3}`, "c:OP09-113"], theirs: ["o:OP05-012"], ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("returns a Revolutionary Army Character of cost 3 or more to gain 3000 for the turn", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([hand(g, "p1"), stay(g, "a"), pw(g, "k"), pw(g, "c")]).toEqual([["a"], false, 6000, 6000]);
    settle(g);
    expect(pw(g, "k")).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(3000);
  });
  it("may be refused", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1"), pw(g, "k"), board(g, "p1").length, offers(g)]).toEqual([[], 3000, 5, []]);
  });
  it("cannot be paid with cheap Characters, other types, or itself", () => {
    const g = go({ mine: ["k:OP10-047", "b:OP13-008", `m:${C3}`] });
    expect([offers(g), pw(g, "k"), board(g, "p1").length]).toEqual([[], 3000, 3]);
  });
});

describe("OP10-051 Hack", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP10-051"], top: ["a:OP05-012", "b:OP05-095", "c:EB02-029", "d:OP05-012"], don: { active: 1, on: { k: 1 } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("takes one Character of the type among three cards", () => {
    const g = go();
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(asksOrder(g)).toBe(true);
    order(g, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(deck(g, "p1").slice(-2)), offers(g)]).toEqual([["a"], "d", ["b", "c"], []]);
  });
  it("may take none, or find none", () => {
    const g = go();
    decline(g);
    anyOrder(g);
    expect([hand(g, "p1"), sorted(deck(g, "p1").slice(-3))]).toEqual([[], ["a", "b", "c"]]);
    const h = go({ top: ["b:OP05-095", "c:EB02-029", "e:ST21-005", "d:OP05-012"] });
    finish(h);
    expect([hand(h, "p1"), deck(h, "p1")[0], sorted(deck(h, "p1").slice(-3))]).toEqual([[], "d", ["b", "c", "e"]]);
  });
  it("needs its own DON!!", () => {
    const g = go({ don: { active: 3, leader: 2 } });
    expect([offers(g), deck(g, "p1")[0]]).toEqual([[], "a"]);
  });
});

describe("OP10-053 Bian", () => {
  it("can block next to another Tontatta", () => {
    expect(blocks("k", { mine: ["k:OP10-053", "t:OP10-044"] })).toBe(true);
    const g = set({ turn: "p2", mine: ["k:OP10-053", "t:OP10-044!"] });
    attack(g, FOE, ME);
    block(g, "k");
    settle(g);
    expect([stay(g, "k"), life(g, "p1").length]).toEqual([false, 3]);
  });
  it("cannot block alone, or with another copy, another type or an opposing Tontatta", () => {
    expect(blocks("k", { mine: ["k:OP10-053"] })).toBe(false);
    expect(blocks("k", { mine: ["k:OP10-053", "l:OP10-053"] })).toBe(false);
    expect(blocks("k", { mine: ["k:OP10-053", "d:OP10-054"], theirs: ["t:OP10-044"] })).toBe(false);
  });
  it("lets both copies block with a third Tontatta, which gains nothing", () => {
    const g = set({ turn: "p2", mine: ["k:OP10-053", "l:OP10-053", "t:OP10-044"] });
    attack(g, FOE, ME);
    expect(["k", "l", "t"].map((x) => canBlock(g, x))).toEqual([true, true, false]);
  });
});

describe("OP10-056 Mansherry", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: DRESS, hand: ["k:OP10-056"], mine: [`n:${NOBLE}`, "h:OP10-051", "l:OP10-054", `m:${C5}`], theirs: [`a:${C4}`, `b:${C5}`, `c:${base}`], ...t });
    play(g, "k");
    return g;
  };
  it("rests the Leader and returns one of ours to return one of theirs", () => {
    const g = go();
    lend(g, ME);
    expect(targets(g)).toEqual(["h", "n"]);
    take(g, "h");
    expect([up(g), hand(g, "p1"), targets(g)]).toEqual([false, ["h"], ["a", "c"]]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), offers(g)]).toEqual([["a"], ["b", "c"], []]);
  });
  it("can rest the Stage, and return nobody of theirs", () => {
    const g = go({ stage: ARENA });
    lend(g, "stage");
    take(g, "n");
    decline(g);
    expect([up(g), stageUp(g), hand(g, "p1"), board(g, "p2").length]).toEqual([true, false, ["n"], 3]);
  });
  it("may be refused", () => {
    const g = go();
    decline(g);
    expect([up(g), hand(g, "p1"), board(g, "p1").length, offers(g)]).toEqual([true, [], 5, []]);
  });
  it("needs both halves of the cost", () => {
    for (const t of [{ mine: ["l:OP10-054", `m:${C5}`] }, { tired: true }, { lead: "FIX-LEADER-R" }]) {
      const g = go(t);
      expect([offers(g), hand(g, "p1"), hand(g, "p2")]).toEqual([[], [], []]);
    }
  });
  it("looks at the current cost of what it returns", () => {
    const g = go({ lead: "OP10-042", mine: ["l:OP10-054"] });
    lend(g, ME);
    pick(g, "l");
    expect([hand(g, "p1"), up(g), targets(g)]).toEqual([["l"], false, ["a", "c"]]);
  });
});

describe("OP10-061 Special Long-Range Attack!! Bagworm", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP10-061"], mine: [`m:${base}`], theirs: [`a:${C2}`, `b:${C3}`], top: ["d1:ST22-004"], ...t });
    play(g, "e");
    return g;
  };
  it("draws one, then returns an opposing Character of cost 2 or less", () => {
    const g = go();
    expect([hand(g, "p1"), targets(g)]).toEqual([["d1"], ["a"]]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2"), offers(g)]).toEqual([["a"], ["b"], []]);
  });
  it("draws even when nobody is returned", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1"), board(g, "p2")]).toEqual([["d1"], ["a", "b"]]);
    expect(hand(go({ theirs: [] }), "p1")).toEqual(["d1"]);
  });
  it("returns a Character of either player as a [Trigger], without drawing", () => {
    const t = { mine: [`m:${base}`, `n:${C3}`], theirs: [`a:${C2}`, `b:${C3}`] };
    const g = hit("OP10-061", t);
    expect(triggerTargets(g)).toEqual(["a", "m"]);
    triggerOn(g, "m");
    expect([hand(g, "p1"), stay(g, "m"), board(g, "p2")]).toEqual([["m"], false, ["a", "b"]]);
    const h = hit("OP10-061", t);
    triggerTargets(h);
    triggerOn(h, "a");
    expect([hand(h, "p1"), hand(h, "p2")]).toEqual([[], ["a"]]);
  });
});

describe("OP10-064 Clone Soldier", () => {
  it("can block, unless rested", () => {
    expect([blocks("k", { mine: ["k:OP10-064"] }), blocks("k", { mine: ["k:OP10-064!"] })]).toEqual([true, false]);
    const g = set({ turn: "p2", mine: ["k:OP10-064"] });
    attack(g, FOE, ME);
    block(g, "k");
    settle(g);
    expect([life(g, "p1").length, trash(g, "p1")]).toEqual([3, ["k"]]);
  });
});

describe("OP10-069 Fighting Fish", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP10-069", `m:${base}`], theirs: [`a:${base}`, `b:${C2}`], don: { active: 2, rested: 1, on: { k: 1 } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  const left = (g: Game) => g.state.players.p1.donDeck.length;
  it("returns a DON!! to K.O. an opposing Character of cost 1", () => {
    const g = go();
    accept(g);
    pay(g, 1, "rested");
    expect([left(g), rested(g, "p1"), targets(g)]).toEqual([7, 0, ["a"]]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), stay(g, "m")]).toEqual([["b"], ["a"], true]);
  });
  it("may be refused, and may K.O. nobody after paying", () => {
    const g = go();
    decline(g);
    expect([left(g), board(g, "p2")]).toEqual([6, ["a", "b"]]);
    const h = go();
    accept(h);
    pay(h, 1, "active");
    decline(h);
    expect([left(h), active(h, "p1"), board(h, "p2")]).toEqual([7, 1, ["a", "b"]]);
  });
  it("needs a DON!! given to it", () => {
    const g = go({ don: { active: 5, leader: 1 } });
    expect([offers(g), left(g)]).toEqual([[], 4]);
  });
  it("K.O.s nobody when it pays with its own only DON!!", () => {
    const g = go();
    accept(g);
    pay(g, 1, "k");
    expect([left(g), pw(g, "k"), targets(g)]).toEqual([7, 6000, []]);
    finish(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("still K.O.s when it keeps one of two", () => {
    const g = go({ don: { on: { k: 2 } } });
    accept(g);
    pay(g, 1, "k");
    expect([left(g), targets(g)]).toEqual([9, ["a"]]);
  });
});

describe("OP10-070 Trebol", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP10-070"], mine: ["s:OP10-053", "z:OP10-056", `m:${base}`], foeHand: [`blow:${BLOW}`, `parry:${PARRY}`], ...t });
    play(g, "k");
    return g;
  };
  /** An opposing effect tries to K.O. this Character. */
  const shoot = (g: Game, id: string) => {
    if (offers(g).includes(id)) take(g, id);
    finish(g);
    return stay(g, id);
  };
  it("saves our Characters of 1000 base power or less from opposing effects in the next turn", () => {
    for (const [id, alive] of [["s", true], ["z", true], ["m", false], ["k", false]] as const) {
      const g = go();
      untilTurn(g, 12);
      play(g, "blow");
      expect([id, shoot(g, id)]).toEqual([id, alive]);
    }
  });
  it("works at once and ends with the opposing turn", () => {
    const tryNow = (g: Game) => {
      attack(g, ME, FOE);
      toCounter(g);
      counterEvent(g, "parry");
      return shoot(g, "s");
    };
    expect(tryNow(go())).toBe(true);
    const g = go();
    untilTurn(g, 13);
    expect(tryNow(g)).toBe(false);
  });
  it("does not save them in battle", () => {
    const g = go({ mine: ["s:OP10-053!"] });
    untilTurn(g, 12);
    expect(isRested(g, "p1", "s")).toBe(true);
    beat(g, FOE, "s");
    expect(stay(g, "s")).toBe(false);
  });
  it("does not save a Character played afterwards", () => {
    const g = go({ mine: [], hand: ["k:OP10-070", "s:OP10-053"] });
    play(g, "s");
    untilTurn(g, 12);
    play(g, "blow");
    expect(shoot(g, "s")).toBe(false);
  });
  it("does not save opposing Characters", () => {
    const g = go({ hand: ["k:OP10-070", `mine:${BLOW}`], theirs: ["o:OP10-053"] });
    play(g, "mine");
    take(g, "o");
    expect(board(g, "p2")).toEqual([]);
  });
  it("keeps saving a Character whose base power rises later in the turn", () => {
    for (const saved of [true, false]) {
      const g = set({ hand: ["k:OP10-070"], mine: ["q:EB01-061"], theirs: [`a:${C3}`], foeHand: [`parry:${PARRY}`] });
      if (saved) play(g, "k");
      attack(g, "q", FOE);
      take(g, "a");
      expect(pw(g, "q")).toBe(5000);
      toCounter(g);
      counterEvent(g, "parry");
      expect(shoot(g, "q")).toBe(saved);
    }
  });
  it("can block", () => {
    expect([blocks("k", { mine: ["k:OP10-070"] }), blocks("m", { mine: ["k:OP10-070", `m:${base}`] })]).toEqual([true, false]);
  });
});

describe("OP10-074 Pica", () => {
  it("rests two active DON!! to survive an opposing effect", () => {
    const g = blast("k", { mine: ["k:OP10-074"], don: { active: 3 } });
    save(g);
    expect([stay(g, "k"), active(g, "p1"), rested(g, "p1"), offers(g)]).toEqual([true, 1, 2, []]);
  });
  it("may be K.O.'d instead", () => {
    const g = blast("k", { mine: ["k:OP10-074"] });
    fall(g);
    expect([stay(g, "k"), active(g, "p1"), trash(g, "p1")]).toEqual([false, 10, ["k"]]);
  });
  it("needs two active DON!!", () => {
    const g = blast("k", { mine: ["k:OP10-074"], don: { active: 1, rested: 6, on: { k: 1 } } });
    expect([offers(g), stay(g, "k"), active(g, "p1")]).toEqual([[], false, 1]);
  });
  it("works once per turn", () => {
    const g = set({ turn: "p2", mine: ["k:OP10-074"], foeHand: [`one:${BLOW}`, `two:${BLOW}`] });
    play(g, "one");
    take(g, "k");
    save(g);
    play(g, "two");
    take(g, "k");
    expect([offers(g), stay(g, "k"), active(g, "p1")]).toEqual([[], false, 8]);
  });
  it("does not work in battle or against our own effect", () => {
    const g = set({ turn: "p2", mine: ["k:OP10-074!"] });
    strike(g, FOE, "k");
    expect([offers(g), stay(g, "k"), active(g, "p1")]).toEqual([[], false, 10]);
    const h = set({ mine: ["k:OP10-074", "h:OP05-087"], theirs: [`a:${C3}`], don: { active: 5, on: { h: 1 } } });
    attack(h, "h", FOE);
    accept(h);
    pick(h, "k");
    expect([stay(h, "k"), active(h, "p1")]).toEqual([false, 5]);
  });
});

describe("OP10-077 Bellamy", () => {
  const go = (don: Dons, t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["k:OP10-077", `m:${base}`], don, ...t });
    attack(g, FOE, ME);
    block(g, "k");
    return g;
  };
  it("rests two DON!! when it blocks to add an active one", () => {
    const g = go({ active: 3 });
    accept(g);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), g.state.players.p1.donDeck.length, g.state.phase]).toEqual([2, 2, 6, "counter"]);
  });
  it("may be refused", () => {
    const g = go({ active: 3 });
    decline(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 0]);
  });
  it("needs two active DON!!", () => {
    const g = go({ active: 1, rested: 4 });
    expect([offers(g), active(g, "p1"), rested(g, "p1")]).toEqual([[], 1, 4]);
  });
  it("is silent when it does not block", () => {
    const g = set({ turn: "p2", mine: ["k:OP10-077!"], don: { active: 3 } });
    strike(g, FOE, "k");
    expect([offers(g), active(g, "p1"), blocks("k", { mine: ["k:OP10-077!"] })]).toEqual([[], 3, false]);
  });
});

describe("OP10-080 Little Black Bears", () => {
  const go = (cardsLeft: number, don: Dons) => {
    const g = set({ turn: "p2", hand: ["e:OP10-080", ...same(cardsLeft, "h")], mine: [`m:${base}!`], don });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 4000 for the battle, then draws with seven DON!! and five cards", () => {
    const g = go(5, { active: 4, rested: 2, leader: 1 });
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect([defense(g), hand(g, "p1").length, active(g, "p1")]).toEqual([9000, 6, 1]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("draws nothing with six cards or six DON!!", () => {
    const g = go(6, { active: 7 });
    take(g, ME);
    expect(hand(g, "p1").length).toBe(6);
    const h = go(5, { active: 6 });
    take(h, ME);
    expect([defense(h), hand(h, "p1").length]).toEqual([9000, 5]);
  });
  it("draws even when nobody is boosted", () => {
    const g = go(0, { active: 7 });
    decline(g);
    expect([defense(g), hand(g, "p1")]).toEqual([5000, ["p1-deck-1"]]);
  });
  it("adds an active DON!! as a [Trigger]", () => {
    const g = hit("OP10-080", { don: { active: 5 } });
    trigger(g);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), hand(g, "p1")]).toEqual([6, 0, []]);
  });
});

describe("OP10-081 Usopp", () => {
  const go = (t: Table = {}) => {
    const g = set({ lead: DRESS, hand: ["k:OP10-081"], mine: [`m:${base}`], theirs: [`a:${C2}`, `b:${C3}`], ...t });
    play(g, "k");
    return g;
  };
  it("rests the Leader to K.O. a Character of cost 2 or less, then trashes two from the deck", () => {
    const g = go();
    lend(g, ME);
    expect([up(g), targets(g)]).toEqual([false, ["a"]]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), trash(g, "p1"), deck(g, "p1").length]).toEqual([["b"], ["a"], ["p1-deck-1", "p1-deck-2"], 18]);
  });
  it("trashes two even when nobody is K.O.'d", () => {
    const g = go({ stage: ARENA });
    lend(g, "stage");
    decline(g);
    expect([up(g), stageUp(g), board(g, "p2").length, trash(g, "p1").length]).toEqual([true, false, 2, 2]);
    const h = go({ theirs: [] });
    lend(h, ME);
    finish(h);
    expect([up(h), trash(h, "p1").length]).toEqual([false, 2]);
  });
  it("does nothing when refused or not payable", () => {
    const g = go();
    decline(g);
    expect([offers(g), up(g), trash(g, "p1")]).toEqual([[], true, []]);
    for (const t of [{ tired: true }, { lead: "FIX-LEADER-R", stage: LAIR }]) {
      const h = go(t);
      expect([offers(h), trash(h, "p1"), board(h, "p2").length]).toEqual([[], [], 2]);
    }
  });
});

describe("OP10-085 Jesus Burgess", () => {
  const go = (n: number, on: number, t: Table = {}) => canAttack(set({ mine: ["k:OP10-085*"], trash: same(n), don: { active: 1, leader: 1, on: { k: on } }, ...t }), "k", FOE);
  it("attacks at once with a DON!! and eight cards in the trash", () => {
    expect([go(8, 1), go(9, 2)]).toEqual([true, true]);
  });
  it("needs all eight in our own trash", () => {
    expect([go(7, 1), go(7, 1, { foeTrash: same(8, "o") })]).toEqual([false, false]);
  });
  it("needs its DON!!", () => {
    expect(go(8, 0)).toBe(false);
  });
  it("gives [Rush] to itself only", () => {
    const g = set({ mine: ["k:OP10-085*", `m:${C3}*`], trash: same(8), don: { on: { k: 1, m: 1 } } });
    expect([canAttack(g, "k"), canAttack(g, "m")]).toEqual([true, false]);
  });
});

describe("OP10-087 Tony Tony.Chopper", () => {
  const go = (n: number, t: Table = {}) => set({ lead: DRESS, mine: ["k:OP10-087*"], foeHand: same(n, "h", C2).map((x, i) => (i === 1 ? "h1:EB02-029" : x)), ...t });
  it("makes an opponent with five cards trash one of its choice, then trashes two from our deck", () => {
    const g = go(5);
    activate(g, "k");
    lend(g, ME);
    expect([up(g), isRested(g, "p1", "k"), g.player, targets(g), canDecline(g)]).toEqual([false, true, "p2", ["h0", "h1", "h2", "h3", "h4"], false]);
    take(g, "h1");
    expect([hand(g, "p2").length, trash(g, "p2"), trash(g, "p1"), offers(g), g.player]).toEqual([4, ["h1"], ["p1-deck-1", "p1-deck-2"], [], "p1"]);
  });
  it("can rest the Stage instead of the Leader", () => {
    const g = go(6, { stage: ARENA });
    activate(g, "k");
    lend(g, "stage");
    take(g, "h0");
    expect([up(g), stageUp(g), hand(g, "p2").length, trash(g, "p1").length]).toEqual([true, false, 5, 2]);
  });
  it("does nothing at all against four cards", () => {
    const g = go(4);
    if (canActivate(g, "k")) {
      activate(g, "k");
      lend(g, ME);
    }
    expect([hand(g, "p2").length, trash(g, "p1"), deck(g, "p1").length]).toEqual([4, [], 20]);
  });
  it("needs both itself and a Dressrosa card active", () => {
    expect(canActivate(go(5, { mine: ["k:OP10-087!"] }), "k")).toBe(false);
    expect(canActivate(go(5, { tired: true }), "k")).toBe(false);
    expect(canActivate(go(5, { lead: "FIX-LEADER-R", stage: LAIR }), "k")).toBe(false);
    expect(canActivate(go(5, { tired: true, stage: ARENA }), "k")).toBe(true);
  });
});

describe("OP10-091 Brook", () => {
  const go = (t: Table = {}) => set({ lead: DRESS, mine: ["k:OP10-091*", `m:${base}`], theirs: [`a:${base}`, `b:${C2}`], ...t });
  it("rests with the Leader to K.O. a Character of cost 1, then trashes two from the deck", () => {
    const g = go();
    activate(g, "k");
    lend(g, ME);
    expect([up(g), isRested(g, "p1", "k"), targets(g)]).toEqual([false, true, ["a"]]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), trash(g, "p1"), stay(g, "m")]).toEqual([["b"], ["a"], ["p1-deck-1", "p1-deck-2"], true]);
  });
  it("trashes two without any K.O.", () => {
    const g = go({ stage: ARENA });
    activate(g, "k");
    lend(g, "stage");
    decline(g);
    expect([up(g), stageUp(g), board(g, "p2").length, trash(g, "p1").length]).toEqual([true, false, 2, 2]);
    const h = go({ theirs: [`b:${C2}`] });
    activate(h, "k");
    lend(h, ME);
    finish(h);
    expect([board(h, "p2"), trash(h, "p1").length]).toEqual([["b"], 2]);
  });
  it("needs both itself and a Dressrosa card active", () => {
    expect(canActivate(go({ mine: ["k:OP10-091!"] }), "k")).toBe(false);
    expect(canActivate(go({ tired: true, stage: `${ARENA}!` }), "k")).toBe(false);
    expect(canActivate(go({ lead: "FIX-LEADER-R", stage: LAIR }), "k")).toBe(false);
  });
});

describe("OP10-092 Perona", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP10-092*", "p:ST12-005", `m:${C3}`, `n:${C2}`], theirs: [`a:${C3}`], trash: ["x:OP06-094", "y:OP06-097", "z:EB02-029", "w:OP06-085"], ...t });
  const act = (g: Game) => {
    activate(g, "k");
    accept(g);
    pick(g, "x", "y");
  };
  it("puts two cards of the type under the deck to give another Character 2000 for the turn", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["w", "x", "y"]);
    take(g, "x");
    take(g, "y");
    anyOrder(g);
    expect([sorted(deck(g, "p1").slice(-2)), trash(g, "p1"), targets(g)]).toEqual([["x", "y"], ["z", "w"], ["m", "n"]]);
    take(g, "m");
    expect([pw(g, "m"), pw(g, "n"), isRested(g, "p1", "k")]).toEqual([7000, 4000, false]);
    untilTurn(g, 12);
    expect(pw(g, "m")).toBe(5000);
  });
  it("lets us choose the order under the deck", () => {
    const ends = [["x", "y"], ["y", "x"]].map((two) => {
      const g = go();
      activate(g, "k");
      accept(g);
      pick(g, ...two);
      anyOrder(g);
      return deck(g, "p1").slice(-2).join();
    });
    const g = go();
    act(g);
    if (asksOrder(g)) order(g, 1, 0);
    ends.push(deck(g, "p1").slice(-2).join());
    expect(new Set(ends).size).toBe(2);
  });
  it("may boost nobody after paying", () => {
    const g = go();
    act(g);
    anyOrder(g);
    decline(g);
    expect([pw(g, "m"), pw(g, "n"), deck(g, "p1").length]).toEqual([5000, 4000, 22]);
  });
  it("works once per turn", () => {
    const g = go({ trash: ["x:OP06-094", "y:OP06-097", "v:OP06-089", "w:OP06-085"] });
    act(g);
    anyOrder(g);
    take(g, "m");
    expect([canActivate(g, "k"), trash(g, "p1").length]).toEqual([false, 2]);
  });
  it("needs two cards of the type in our trash", () => {
    expect(canActivate(go({ trash: ["x:OP06-094", "z:EB02-029"], foeTrash: ["y:OP06-097"] }), "k")).toBe(false);
  });
});

describe("OP10-093 Saint Homing", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP10-093*", "b:OP10-089", "r:ST21-006", "h:OP10-093"], theirs: ["o:OP10-089"], ...t });
  it("is trashed to give a black Character 3 cost until the next opposing turn ends", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect([trash(g, "p1"), targets(g)]).toEqual([["k"], ["b", "h"]]);
    take(g, "b");
    expect([cost(g.state, "p1", "b"), cost(g.state, "p1", "h"), cost(g.state, "p2", "o")]).toEqual([9, 1, 6]);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "b")).toBe(9);
    untilTurn(g, 13);
    expect(cost(g.state, "p1", "b")).toBe(6);
  });
  it("may raise nobody after paying", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    decline(g);
    expect([stay(g, "k"), cost(g.state, "p1", "b")]).toEqual([false, 6]);
  });
  it("cannot be activated in the opposing turn", () => {
    expect(canActivate(go({ turn: "p2" }), "k")).toBe(false);
  });
});

describe("OP10-096 There's No Longer Any Need for the Seven Warlords of the Sea!!!", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP10-096"], mine: ["m:EB01-023"], theirs: ["a:OP07-044", "b:OP14-119", `c:${C3}`, "d:EB01-023"], ...t });
    play(g, "e");
    return g;
  };
  it("K.O.s an opposing Warlord of cost 8 or less", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), offers(g)]).toEqual([["b", "c", "d"], ["a"], []]);
  });
  it("may K.O. nobody", () => {
    const g = go();
    decline(g);
    expect(board(g, "p2").length).toBe(4);
  });
  it("finds nobody among other types", () => {
    const g = go({ theirs: [`c:${C3}`] });
    expect([offers(g), board(g, "p2")]).toEqual([[], ["c"]]);
  });
  it("stops at cost 4 as a [Trigger]", () => {
    const g = hit("OP10-096", { theirs: ["d:EB01-023", "f:EB04-027", `c:${C3}`] });
    expect(triggerTargets(g)).toEqual(["d"]);
    triggerOn(g, "d");
    expect([board(g, "p2"), trash(g, "p1")]).toEqual([["f", "c"], ["t"]]);
  });
});

describe("OP10-097 Gum-Gum Rhino Schneider", () => {
  const go = (n: number, t: Table = {}) => {
    const g = set({ lead: DRESS, hand: ["e:OP10-097"], mine: ["d:OP10-054", `m:${C3}`], trash: same(n), theirs: ["o:OP10-054"], ...t });
    play(g, "e");
    return g;
  };
  it("gives a Dressrosa Character 2000 for the turn", () => {
    const g = go(0);
    expect(targets(g)).toEqual(["d"]);
    take(g, "d");
    expect([pw(g, "d"), pw(g, "m"), offers(g)]).toEqual([7000, 5000, []]);
    untilTurn(g, 12);
    expect(pw(g, "d")).toBe(5000);
  });
  it("adds [Banish] with ten cards in the trash, itself included", () => {
    for (const [n, gone, kept] of [[9, 1, 0], [8, 0, 1]] as const) {
      const g = go(n);
      take(g, "d");
      beat(g, "d", FOE);
      expect([n, life(g, "p2").length, trash(g, "p2").length, hand(g, "p2").length]).toEqual([n, 2, gone, kept]);
    }
  });
  it("gives [Banish] to nobody else, and for this turn only", () => {
    const g = go(12);
    take(g, "d");
    beat(g, "m", FOE);
    expect([trash(g, "p2").length, hand(g, "p2").length]).toEqual([0, 1]);
    untilTurn(g, 13);
    const before = trash(g, "p2").length;
    beat(g, "d", FOE);
    expect([life(g, "p2").length, trash(g, "p2").length]).toEqual([1, before]);
  });
  it("may boost nobody", () => {
    const g = go(12);
    decline(g);
    expect([pw(g, "d"), offers(g)]).toEqual([5000, []]);
    beat(g, "d", FOE);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("draws two and trashes one as a [Trigger]", () => {
    const g = hit("OP10-097", { hand: [`x:${C2}`], top: [`d1:${C3}`, `d2:${C4}`] });
    trigger(g);
    expect([targets(g), canDecline(g)]).toEqual([["d1", "d2", "x"], false]);
    take(g, "d1");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["x", "d2"], ["d1", "t"]]);
  });
});

describe("OP10-102 Emporio.Ivankov", () => {
  const go = (t: Table = {}) => set({ lead: "ST13-001", mine: ["k:OP10-102*", "a:OP05-012", "b:OP09-113", "c:OP13-088", `m:${C3}`], theirs: ["o:OP05-012"], life: ["t:ST21-005", "u:FIX-001"], ...t });
  it("gives three Characters of the type 1000 for the turn, then takes the top Life card", () => {
    const g = go();
    activate(g, "k");
    expect(targets(g)).toEqual(["a", "b", "c", "k"]);
    pick(g, "a", "b", "k");
    expect([["k", "a", "b", "c", "m"].map((x) => pw(g, x)), pw(g, ME), hand(g, "p1"), life(g, "p1"), offers(g)]).toEqual([[7000, 6000, 7000, 6000, 5000], 5000, ["t"], ["u"], []]);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 12);
    expect(["k", "a", "b"].map((x) => pw(g, x))).toEqual([6000, 5000, 6000]);
  });
  it("takes the Life card even when it boosts one or nobody", () => {
    const g = go();
    activate(g, "k");
    take(g, "c");
    decline(g);
    expect([pw(g, "c"), pw(g, "a"), hand(g, "p1")]).toEqual([7000, 5000, ["t"]]);
    const h = go();
    activate(h, "k");
    decline(h);
    expect([pw(h, "k"), hand(h, "p1"), life(h, "p1")]).toEqual([6000, ["t"], ["u"]]);
  });
  it("still boosts without Life cards", () => {
    const g = go({ life: 0 });
    activate(g, "k");
    pick(g, "a", "b", "c");
    expect([["a", "b", "c"].map((x) => pw(g, x)), hand(g, "p1")]).toEqual([[6000, 7000, 7000], []]);
  });
  it("can be used again in our next turn", () => {
    const g = go({ life: 5 });
    activate(g, "k");
    decline(g);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
});

describe("OP10-104 Caribou", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", lead: NOVA, mine: ["k:OP10-104!"], don: { active: 2, on: { k: 1 } }, ...t });
    strike(g, FOE, "k");
    return stay(g, "k");
  };
  it("survives battles with a DON!!, a Supernovas Leader and three opposing Life cards", () => {
    expect([go(), go({ foeLife: 5 })]).toEqual([true, true]);
  });
  it("needs its DON!!", () => {
    expect(go({ don: { active: 2, leader: 1 } })).toBe(false);
  });
  it("needs the three Life cards on the opposing side", () => {
    expect(go({ foeLife: 2, life: 5 })).toBe(false);
  });
  it("needs the type of the Leader", () => {
    expect(go({ lead: DRESS })).toBe(false);
  });
  it("is still K.O.'d by effects", () => {
    expect(stay(blast("k", { lead: NOVA, mine: ["k:OP10-104"], don: { on: { k: 1 } } }), "k")).toBe(false);
  });
});

describe("OP10-107 Jewelry Bonney", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP10-107", "s:OP10-101", "f:OP07-028", "q:OP14-008", `x:${C5}`], life: ["a:ST21-005", "b:FIX-001", "c:EB02-029"], ...t });
    play(g, "k");
    return g;
  };
  it("swaps the top Life card for a face-up Supernovas Character of cost 5", () => {
    const g = go();
    lifeEnd(g, "top");
    expect([hand(g, "p1").includes("a"), targets(g)]).toEqual([true, ["s"]]);
    take(g, "s");
    expect([life(g, "p1"), g.state.players.p1.life.map((c) => !!c.faceUp), sorted(hand(g, "p1")), offers(g)]).toEqual([["s", "b", "c"], [true, false, false], ["a", "f", "q", "x"], []]);
  });
  it("can take the bottom one and add none", () => {
    const g = go();
    lifeEnd(g, "bottom");
    decline(g);
    expect([life(g, "p1"), hand(g, "p1").includes("c"), hand(g, "p1").includes("s")]).toEqual([["a", "b"], true, true]);
  });
  it("can put back the very card it took", () => {
    const g = go({ hand: ["k:OP10-107"], life: ["a:OP10-101", "b:FIX-001"] });
    lifeEnd(g, "top");
    take(g, "a");
    expect([life(g, "p1"), g.state.players.p1.life[0]!.faceUp]).toEqual([["a", "b"], true]);
  });
  it("does not ask to pay without Life cards", () => {
    expect(offers(go({ life: 0 }))).toEqual([]);
  });
  it("adds nothing when refused or without Life cards", () => {
    const g = go();
    decline(g);
    expect([offers(g), life(g, "p1"), hand(g, "p1").length]).toEqual([[], ["a", "b", "c"], 4]);
    const h = go({ life: 0 });
    accept(h);
    pick(h, "top", "s");
    expect([offers(h), life(h, "p1"), hand(h, "p1").length]).toEqual([[], [], 4]);
  });
  it("can block", () => {
    expect([blocks("k", { mine: ["k:OP10-107"] }), blocks("k", { mine: ["k:OP10-107!"] })]).toEqual([true, false]);
  });
});

describe("OP10-113 Roronoa Zoro", () => {
  const rush = (mine: number, theirs: number) => canAttack(set({ mine: ["k:OP10-113*"], life: mine, foeLife: theirs }), "k", FOE);
  it("attacks at once only with fewer Life cards than the opponent", () => {
    expect([rush(2, 3), rush(0, 1), rush(3, 3), rush(4, 3)]).toEqual([true, true, false, false]);
  });
  it("plays itself as a [Trigger] for a card from the hand", () => {
    const g = hit("OP10-113", { lead: NOVA, hand: [`x:${C2}`, `y:${C3}`] });
    trigger(g);
    accept(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([board(g, "p1"), hand(g, "p1"), trash(g, "p1"), active(g, "p1")]).toEqual([["t"], ["y"], ["x"], 10]);
  });
  it("goes to the hand when the [Trigger] is not used", () => {
    const g = hit("OP10-113", { lead: NOVA, hand: [`x:${C2}`] });
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect([hand(g, "p1"), board(g, "p1"), trash(g, "p1")]).toEqual([["x", "t"], [], []]);
  });
  it("is not played under another Leader or without a card to trash", () => {
    for (const t of [{ lead: DRESS, hand: [`x:${C2}`] }, { lead: NOVA }]) {
      const g = hit("OP10-113", t);
      if (canTrigger(g)) {
        trigger(g);
        accept(g);
        pick(g, "x");
      }
      expect(board(g, "p1")).toEqual([]);
    }
  });
});

describe("OP11-002 Ain", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP11-002"], mine: ["m:OP10-056"], theirs: ["a:OP10-053", "b:OP10-056", `c:${base}`], ...t });
    play(g, "k");
    return g;
  };
  it("takes 1000 from a Character, then K.O.s one with no power left", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), offers(g)]).toEqual([["b", "c"], ["a"], []]);
  });
  it("can weaken one and K.O. another, also below 0", () => {
    const g = go();
    take(g, "c");
    expect([pw(g, "c", "p2"), targets(g)]).toEqual([1000, ["b"]]);
    take(g, "b");
    expect(board(g, "p2")).toEqual(["a", "c"]);
    const h = go();
    take(h, "b");
    expect(targets(h)).toEqual(["b"]);
  });
  it("can K.O. without weakening, or do nothing", () => {
    const g = go();
    decline(g);
    expect(targets(g)).toEqual(["b"]);
    decline(g);
    expect([board(g, "p2"), pw(g, "a", "p2")]).toEqual([["a", "b", "c"], 1000]);
  });
  it("weakens for this turn only", () => {
    const g = go({ theirs: [`c:${base}`] });
    take(g, "c");
    expect([offers(g), pw(g, "c", "p2")]).toEqual([[], 1000]);
    untilTurn(g, 12);
    expect(pw(g, "c", "p2")).toBe(2000);
  });
});

describe("OP11-005 Smoker", () => {
  const STRIKE = "OP05-102"; // <Strike>: K.O. up to the cost of p1's Life cards
  const SPECIAL = "OP11-106"; // <Special>: takes a Life card to K.O. cost 5 or less
  const shot = (by: string, on: number) => {
    const g = set({ turn: "p2", mine: ["k:OP11-005"], life: 4, foeHand: [`s:${by}`], foeLife: 3, don: { active: 1, on: { k: on } } });
    play(g, "s");
    if (by === SPECIAL) {
      accept(g);
      for (let i = 0; i < 2 && !offers(g).includes("k") && offers(g).length > 0; i += 1) take(g, offers(g)[0]!);
    }
    pick(g, "k");
    return stay(g, "k");
  };
  it("with a DON!! survives the effects of Characters that are not <Special>", () => {
    expect([shot(STRIKE, 1), shot(STRIKE, 0)]).toEqual([true, false]);
  });
  it("falls to <Special> Characters and to Events", () => {
    expect(shot(SPECIAL, 1)).toBe(false);
    expect(stay(blast("k", { mine: ["k:OP11-005"], don: { on: { k: 1 } } }), "k")).toBe(false);
  });
  it("falls in battle", () => {
    const g = set({ turn: "p2", mine: ["k:OP11-005!"], theirs: [`a:${C5}`], don: { on: { k: 1 } } });
    beat(g, "a", "k");
    expect(stay(g, "k")).toBe(false);
  });
  it("can block", () => {
    expect([blocks("k", { mine: ["k:OP11-005"] }), blocks("k", { mine: ["k:OP11-005!"] })]).toEqual([true, false]);
  });
});

describe("OP11-006 Zephyr", () => {
  const go = (t: Table = {}) => {
    const g = set({ foe: NOVA, mine: ["k:OP11-006"], theirs: ["a:ST21-006", `b:${C3}`, "c:OP14-105", `d:${C8}`], don: { active: 2, on: { k: 1 } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("takes 5000 from an opposing <Special> Character for the turn, without a K.O.", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "c", "d"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), board(g, "p2").length, offers(g)]).toEqual([0, 4, []]);
    settle(g);
    expect(pw(g, "a", "p2")).toBe(0);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(5000);
  });
  it("may weaken nobody", () => {
    const g = go();
    decline(g);
    expect([pw(g, "a", "p2"), pw(g, "d", "p2")]).toEqual([5000, 10000]);
  });
  it("needs a DON!! given to it", () => {
    expect(offers(go({ don: { active: 2, leader: 1 } }))).toEqual([]);
  });
  it("finds nobody with another attribute, the Leader never counting", () => {
    expect(offers(go({ theirs: [`b:${C3}`] }))).toEqual([]);
  });
});
