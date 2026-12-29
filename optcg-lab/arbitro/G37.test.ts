// Referee tests, group G37: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { validateDeck } from "@one-piece-sim/decks";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, noDefense, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
  if (t.stage) b.withStage("p1", instance("stage", t.stage));
  if (t.foeStage) b.withStage("p2", { ...instance("foeStage", t.foeStage.replace("!", "")), rested: t.foeStage.includes("!") });
  if (t.foeTired) b.withRestedLeader("p2");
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
  const o = offers(g).find((x) => x === `don-${n}`);
  if (o) take(g, o);
};
/** Takes the first order offered for the bottom of the deck, when it is asked. */
const anyOrder = (g: Game) => {
  const o = offers(g).find((x) => x.startsWith("order:"));
  if (o) take(g, o);
};
const field = (g: Game, p: PlayerId = "p1") => 10 - g.state.players[p].donDeck.length;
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
const BEASTS = "OP08-057"; // Animal Kingdom Pirates Leader
const SWEETS = "OP08-058"; // Big Mom Pirates Leader
const TALL = "OP18-087"; // cost 3, +12 cost while on the field
const BLOW = "OP18-115"; // Event cost 4: K.O. a Character of cost 5 or less
const PARRY = "EB01-010"; // Counter Event: K.O. a Character with 6000 base power or less
/** Chooses, among these cards, the ones on offer. */
const pick = (g: Game, ...list: string[]) => {
  for (const id of list) if (offers(g).includes(id)) take(g, id);
};
/** None of "up to N DON!!". */
const noDon = (g: Game) => (offers(g).includes("don-0") ? take(g, "don-0") : decline(g));
/** Puts one revealed card back at the top or at the bottom of the deck. */
const back = (g: Game, where: "top" | "bottom") =>
  g.play((a) => a.type === "resolve-effect" && a.summary.includes(`at the ${where} of`));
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

describe("OP08-037 Garchu", () => {
  const go = (t: Table = {}) => set({ hand: ["e:OP08-037"], mine: ["m:OP08-027", "n:OP08-035", `o:${C2}`], theirs: [`a:${C8}`, `b:${base}`], ...t });
  it("rests one Minks Character to rest any opposing Character", () => {
    const g = go();
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["m", "n"]);
    take(g, "n");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([isRested(g, "p1", "n"), isRested(g, "p1", "m"), isRested(g, "p2", "a"), isRested(g, "p2", "b"), offers(g)]).toEqual([true, false, true, false, []]);
  });
  it("cannot be paid with a rested Minks Character or with another type", () => {
    const g = go({ mine: ["m:OP08-027!", `o:${C2}`] });
    if (canPlay(g, "e")) play(g, "e");
    finish(g);
    expect([isRested(g, "p1", "o"), isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([false, false, false]);
  });
  it("may be refused, and may rest nobody after paying", () => {
    const g = go();
    play(g, "e");
    decline(g);
    expect([isRested(g, "p1", "m"), isRested(g, "p1", "n"), offers(g)]).toEqual([false, false, []]);
    const h = go();
    play(h, "e");
    accept(h);
    take(h, "m");
    decline(h);
    expect([isRested(h, "p1", "m"), isRested(h, "p2", "a")]).toEqual([true, false]);
  });
  it("draws one card as a [Trigger]", () => {
    const g = hit("OP08-037");
    trigger(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["p1-deck-1"], ["t"]]);
  });
});

describe("OP08-041 Aphelandra", () => {
  const KUJA = "OP14-041";
  const go = (t: Table = {}) => {
    const g = set({ lead: KUJA, mine: ["k:OP08-041", `o:${base}`], theirs: [`a:${base}`, `b:${C2}`], ...t });
    activate(g, "k");
    accept(g);
    return g;
  };
  it("goes back to the hand to send a cost 1 Character under its owner's deck", () => {
    const g = go();
    expect([hand(g, "p1"), targets(g)]).toEqual([["k"], ["a"]]);
    take(g, "a");
    expect([deck(g, "p2").at(-1), board(g, "p2"), board(g, "p1")]).toEqual(["a", ["b"], ["o"]]);
  });
  it("may send nobody, and may be used rested or just played", () => {
    const g = go({ mine: ["k:OP08-041!*"] });
    decline(g);
    expect([hand(g, "p1"), board(g, "p2")]).toEqual([["k"], ["a", "b"]]);
  });
  it("returns for nothing under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R" });
    expect([hand(g, "p1"), offers(g), board(g, "p2")]).toEqual([["k"], [], ["a", "b"]]);
  });
  it("counts the cost on the field", () => {
    const g = go({ mine: ["k:OP08-041", "s:OP08-083"], theirs: [`b:${C2}`, `c:${C3}`], don: { active: 1, on: { s: 1 } } });
    expect(targets(g)).toEqual(["b"]);
  });
  it("is not for the opponent's turn", () => {
    expect(canActivate(set({ lead: KUJA, turn: "p2", mine: ["k:OP08-041"] }), "k")).toBe(false);
  });
});

describe("OP08-042 Edward Weevil", () => {
  const go = (on: number, t: Table = {}) => {
    const g = set({ mine: ["k:OP08-042", `m:${C3}`], theirs: [`a:${C3}`, `b:${C4}`, `c:${TALL}`], don: { on: { k: on } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("returns a Character of cost 3 or less, of either side", () => {
    const g = go(1);
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect([hand(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b", "c"]]);
    const h = go(2);
    take(h, "m");
    expect([hand(h, "p1"), board(h, "p1")]).toEqual([["m"], ["k"]]);
  });
  it("may return none", () => {
    const g = go(1);
    decline(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["k", "m"], ["a", "b", "c"]]);
  });
  it("does nothing without a DON!! given to it, or when another card attacks", () => {
    expect(offers(go(0))).toEqual([]);
    const g = set({ mine: ["k:OP08-042"], theirs: [`a:${C3}`], don: { on: { k: 1 } } });
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP08-045 Thatch", () => {
  const T = "t:OP08-045";
  /** Applies the replacement, when it is asked. */
  const swap = (g: Game) => pick(g, ...offers(g).filter((o) => o === "replace:t" || o === "mechanic:t:t"));
  it("K.O.'d by an effect of the opponent, is trashed and draws one card", () => {
    const g = blast("t", { mine: [T] });
    swap(g);
    expect([trash(g, "p1"), hand(g, "p1"), board(g, "p1"), offers(g)]).toEqual([["t"], ["p1-deck-1"], [], []]);
  });
  it("does the same when it is to go under the deck or to the hand", () => {
    const g = set({ theirs: [T], hand: ["e:OP08-055", "x:ST22-004", "y:ST22-008"] });
    play(g, "e");
    accept(g);
    pick(g, "x", "y");
    take(g, "t");
    swap(g);
    expect([trash(g, "p2"), hand(g, "p2"), deck(g, "p2").includes("t")]).toEqual([["t"], ["p2-deck-1"], false]);
    const h = set({ theirs: [T], mine: ["w:OP08-042", "s:OP08-083"], don: { on: { w: 1, s: 1 } } });
    attack(h, "w", FOE);
    take(h, "t");
    swap(h);
    expect([trash(h, "p2"), hand(h, "p2")]).toEqual([["t"], ["p2-deck-1"]]);
  });
  it("does the same K.O.'d in battle", () => {
    const g = set({ theirs: [`${T}!`], mine: [`m:${C5}`] });
    strike(g, "m", "t");
    swap(g);
    expect([trash(g, "p2"), hand(g, "p2")]).toEqual([["t"], ["p2-deck-1"]]);
  });
  it("goes back to the hand by an effect of its own player", () => {
    const g = set({ turn: "p2", mine: [T], hand: ["e:OP07-056"] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    pick(g, "t", ME);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["t"], ["e"]]);
  });
  it("draws nothing when it makes room for a sixth Character", () => {
    const g = set({ mine: [T, ...same(4)], hand: [`n:${C2}`] });
    play(g, "n");
    pick(g, "t");
    if (stay(g, "t")) g.play((a) => JSON.stringify(a).includes('"t"'));
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["t"], []]);
  });
  it("is not a K.O. for the cards that watch for one", () => {
    const watch = (victim: string) => {
      const g = blast("t", { mine: [victim, "w:EB01-047"], hand: [`h:${C2}`] });
      swap(g);
      return g;
    };
    const g = watch(T);
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["h", "p1-deck-1"]]);
    expect(offers(watch(`t:${C4}`)).length).toBeGreaterThan(0);
  });
});

describe("OP08-049 Speed Jil", () => {
  const go = (top: string) => {
    const g = set({ hand: ["k:OP08-049"], top: [`x:${top}`] });
    play(g, "k");
    return g;
  };
  it("can attack at once when the revealed card is of the crew, wherever it is put", () => {
    for (const where of ["top", "bottom"] as const) {
      const g = go("OP09-049");
      back(g, where);
      expect([deck(g, "p1").at(where === "top" ? 0 : -1), deck(g, "p1").length, canAttack(g, "k", FOE)]).toEqual(["x", 21, true]);
    }
  });
  it("counts allies and former members, and Events", () => {
    for (const card of ["ST22-014", "PRB02-008", "ST22-016"]) {
      const g = go(card);
      back(g, "bottom");
      expect(canAttack(g, "k")).toBe(true);
    }
  });
  it("cannot attack after another card, which it still places", () => {
    const g = go(C3);
    back(g, "bottom");
    expect([deck(g, "p1").at(-1), canAttack(g, "k")]).toEqual(["x", false]);
  });
});

describe("OP08-054 You Can't Take Our King This Early in the Game.", () => {
  const go = (top: string, t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP08-054"], mine: [`m:${base}`], top: [`x:${top}`], ...t });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 3000 for the battle and plays a revealed crew Character of cost 3 for free", () => {
    const g = go("ST22-004");
    expect(targets(g)).toEqual(["m", ME].sort());
    take(g, ME);
    expect(defense(g)).toBe(8000);
    take(g, "x");
    expect([board(g, "p1"), active(g, "p1"), offers(g), deck(g, "p1").length]).toEqual([["m", "x"], 7, [], 20]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("puts the card back on either end when it is not played", () => {
    for (const where of ["top", "bottom"] as const) {
      const g = go("ST22-004");
      take(g, "m");
      expect(pw(g, "m") + (g.state.activeAttack?.targetInstanceId === "m" ? g.state.activeAttack.counterPower : 0)).toBe(5000);
      decline(g);
      back(g, where);
      expect([deck(g, "p1").at(where === "top" ? 0 : -1), board(g, "p1")]).toEqual(["x", ["m"]]);
    }
  });
  it("cannot play cost 4, an Event, or a Character of another crew", () => {
    for (const card of ["OP09-049", "ST22-016", C3]) {
      const g = go(card);
      take(g, ME);
      expect(targets(g).filter((o) => o === "x")).toEqual([]);
      if (canDecline(g)) decline(g);
      back(g, "top");
      expect([board(g, "p1"), deck(g, "p1")[0]]).toEqual([["m"], "x"]);
    }
  });
  it("reveals even when nobody gains power", () => {
    const g = go("ST22-004");
    decline(g);
    expect(defense(g)).toBe(5000);
    take(g, "x");
    expect(stay(g, "x")).toBe(true);
  });
  it("is not for its player's own turn", () => {
    const g = set({ hand: ["e:OP08-054"] });
    expect([canPlay(g, "e"), canCounter(g, "e")]).toEqual([false, false]);
  });
});

describe("OP08-055 Phoenix Brand", () => {
  const go = (t: Table = {}) => set({ hand: ["e:OP08-055", "x:ST22-004", "y:PRB02-008", "z:ST22-016", `n:${C2}`], mine: [`m:${C5}`], theirs: [`a:${C6}`, `b:${C7}`, `c:${TALL}`], ...t });
  it("shows two crew cards, which stay in hand, to put a Character of cost 6 or less under its owner's deck", () => {
    const g = go();
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["x", "y", "z"]);
    pick(g, "y", "z");
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect([deck(g, "p2").at(-1), hand(g, "p1"), trash(g, "p1")]).toEqual(["a", ["x", "y", "z", "n"], ["e"]]);
  });
  it("can choose its player's own Character, or nobody", () => {
    const shown = () => {
      const g = go();
      play(g, "e");
      accept(g);
      pick(g, "x", "y");
      return g;
    };
    const g = shown();
    take(g, "m");
    expect([deck(g, "p1").at(-1), board(g, "p1")]).toEqual(["m", []]);
    const h = shown();
    decline(h);
    expect([board(h, "p1"), board(h, "p2")]).toEqual([["m"], ["a", "b", "c"]]);
  });
  it("cannot count itself as the second card shown", () => {
    const g = go({ hand: ["e:OP08-055", "x:ST22-004", `n:${C2}`] });
    if (canPlay(g, "e")) play(g, "e");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p2")).toEqual(["a", "b", "c"]);
  });
  it("may be refused", () => {
    const g = go();
    play(g, "e");
    decline(g);
    expect([offers(g), board(g, "p2").length]).toEqual([[], 3]);
  });
});

describe("OP08-059 Alber", () => {
  const list = ["a:OP08-060", "b:EB04-031", "c:OP17-064", "d:OP08-089"];
  const go = (t: Table = {}) => {
    const g = set({ lead: BEASTS, mine: ["k:OP08-059"], hand: list, ...t });
    activate(g, "k");
    accept(g);
    return g;
  };
  it("trashes itself to play for free a [King] of cost 7 or less, with ten DON!!", () => {
    const g = go();
    expect([trash(g, "p1"), targets(g)]).toEqual([["k"], ["a", "b"]]);
    take(g, "b");
    expect([board(g, "p1"), active(g, "p1"), isRested(g, "p1", "b")]).toEqual([["b"], 10, false]);
  });
  it("counts rested and given DON!!", () => {
    expect(targets(go({ don: { active: 2, rested: 5, leader: 1, on: { k: 2 } } }))).toEqual(["a", "b"]);
  });
  it("plays nobody with nine DON!!, or under another Leader", () => {
    for (const t of [{ don: { active: 9 } }, { lead: "FIX-LEADER-R" }]) {
      const g = go(t);
      expect([targets(g), trash(g, "p1"), hand(g, "p1").length]).toEqual([[], ["k"], 4]);
    }
  });
  it("may play nobody", () => {
    const g = go();
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 4]);
  });
});

describe("OP08-060 King", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP08-060"], ...t });
    play(g, "k");
    return g;
  };
  const paid = (t: Table = {}) => {
    const g = go(t);
    accept(g);
    pay(g, 1);
    return g;
  };
  it("returns a DON!! to attack at once against five DON!!, given and rested ones too", () => {
    const g = paid({ theirs: [`a:${base}`], foeDon: { active: 1, rested: 1, leader: 1, on: { a: 2 } } });
    expect([field(g), canAttack(g, "k", FOE)]).toEqual([9, true]);
  });
  it("cannot attack against four DON!!, or when the DON!! is kept", () => {
    expect(canAttack(paid({ foeDon: { active: 4 } }), "k")).toBe(false);
    const g = go();
    decline(g);
    expect([field(g), canAttack(g, "k")]).toEqual([10, false]);
  });
  it("can still attack when the opponent falls to four DON!! later", () => {
    const h = paid({ mine: ["a:OP14-065"], foeHand: [`e:${PARRY}`], foeDon: { active: 5 } });
    attack(h, ME, FOE);
    toCounter(h);
    counterEvent(h, "e");
    pick(h, "a");
    pay(h, 1);
    settle(h);
    expect([field(h, "p2"), canAttack(h, "k")]).toEqual([4, true]);
  });
  it("has the right only in the turn it is played, and an active Character is no target", () => {
    const g = paid({ theirs: [`a:${base}`, `b:${base}!`] });
    expect([canAttack(g, "k", "a"), canAttack(g, "k", "b")]).toEqual([false, true]);
  });
});

describe("OP08-064 Charlotte Cracker", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP08-064"], hand: ["w:OP08-072", "v:OP08-072", `o:${C2}`, "h:OP08-073"], ...t });
  const paid = (t: Table = {}) => {
    const g = go(t);
    activate(g, "k");
    accept(g);
    pay(g, 1);
    return g;
  };
  it("returns a DON!! to play one [Biscuit Warrior] for free, once in a turn", () => {
    const g = paid();
    expect(targets(g).filter((o) => o === "o" || o === "h")).toEqual([]);
    take(g, targets(g)[0]!);
    expect([board(g, "p1").length, hand(g, "p1").length, field(g), active(g, "p1"), offers(g)]).toEqual([2, 3, 9, 9, []]);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("may play none after paying", () => {
    const g = paid();
    decline(g);
    expect([board(g, "p1"), field(g), canActivate(g, "k")]).toEqual([["k"], 9, false]);
  });
  it("can be used rested or just played, and lets each copy act", () => {
    const g = paid({ mine: ["k:OP08-064!*", "j:OP08-064"] });
    decline(g);
    expect(canActivate(g, "j")).toBe(true);
  });
  it("needs a DON!! on the field, given ones included", () => {
    expect(canActivate(go({ don: {} }), "k")).toBe(false);
    const g = paid({ don: { on: { k: 1 } } });
    take(g, targets(g)[0]!);
    expect([field(g), board(g, "p1").length]).toEqual([0, 2]);
  });
});

describe("OP08-066 Charlotte Brulee", () => {
  const on = (g: Game) => [field(g), rested(g, "p1"), active(g, "p1")];
  it("blocks, unless it is rested", () => {
    for (const [k, able] of [["k:OP08-066", true], ["k:OP08-066!", false]] as const) {
      const g = set({ turn: "p2", mine: [k] });
      attack(g, FOE, ME);
      expect(canBlock(g, "k")).toBe(able);
    }
  });
  it("K.O.'d by an effect, adds a rested DON!!", () => {
    const g = blast("k", { mine: ["k:OP08-066"], don: { active: 5 } });
    howMany(g, 1);
    expect([on(g), trash(g, "p1")]).toEqual([[6, 1, 5], ["k"]]);
  });
  it("does it K.O.'d while blocking, and on its player's own turn", () => {
    const g = set({ turn: "p2", mine: ["k:OP08-066"], don: { active: 5 } });
    attack(g, FOE, ME);
    block(g, "k");
    noDefense(g);
    howMany(g, 1);
    expect([on(g), trash(g, "p1")]).toEqual([[6, 1, 5], ["k"]]);
    const h = parry("k", { mine: ["k:OP08-066"], don: { active: 5 } });
    howMany(h, 1);
    expect(on(h)).toEqual([6, 1, 5]);
  });
  it("may add none, and cannot pass ten", () => {
    const g = blast("k", { mine: ["k:OP08-066"], don: { active: 5 } });
    noDon(g);
    expect(on(g)).toEqual([5, 0, 5]);
    const h = blast("k", { mine: ["k:OP08-066"] });
    howMany(h, 1);
    expect(field(h)).toBe(10);
  });
});

describe("OP08-068 Charlotte Perospero", () => {
  it("K.O.'d, adds a rested DON!!, or none", () => {
    const g = blast("k", { mine: ["k:OP08-068"], don: { active: 5 } });
    howMany(g, 1);
    expect([field(g), rested(g, "p1")]).toEqual([6, 1]);
    const h = blast("k", { mine: ["k:OP08-068"], don: { active: 5 } });
    noDon(h);
    expect(field(h)).toBe(5);
  });
  it("does it K.O.'d in battle", () => {
    const g = set({ turn: "p2", mine: ["k:OP08-068!"], don: { active: 5 } });
    strike(g, FOE, "k");
    howMany(g, 1);
    expect([field(g), rested(g, "p1")]).toEqual([6, 1]);
  });
  it("is played from Life for one DON!!", () => {
    const g = hit("OP08-068");
    trigger(g);
    accept(g);
    pay(g, 1);
    expect([board(g, "p1"), field(g), isRested(g, "p1", "t"), hand(g, "p1")]).toEqual([["t"], 9, false, []]);
  });
  it("cannot be played from Life without DON!!", () => {
    const g = hit("OP08-068", { don: {} });
    if (canTrigger(g)) trigger(g);
    if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    finish(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP08-070 Baron Tamago", () => {
  const list = ["h:OP08-073", "n:OP08-071", "w:OP08-072"];
  const pays = (g: Game) => {
    accept(g);
    pay(g, 1);
    return g;
  };
  it("blocks", () => {
    const g = set({ turn: "p2", mine: ["k:OP08-070"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("K.O.'d by an effect, returns a DON!! to play [Viscount Hiyoko] from the hand for free", () => {
    const g = pays(blast("k", { mine: ["k:OP08-070"], hand: list }));
    expect(targets(g)).toEqual(["h"]);
    take(g, "h");
    expect([board(g, "p1"), field(g), active(g, "p1"), hand(g, "p1")]).toEqual([["h"], 9, 9, ["n", "w"]]);
  });
  it("does it K.O.'d in battle, and on its player's own turn", () => {
    const g = set({ turn: "p2", mine: ["k:OP08-070!"], hand: list });
    strike(g, FOE, "k");
    pays(g);
    take(g, "h");
    expect(board(g, "p1")).toEqual(["h"]);
    const h = pays(parry("k", { mine: ["k:OP08-070"], hand: list }));
    take(h, "h");
    expect(board(h, "p1")).toEqual(["h"]);
  });
  it("may keep the DON!!, or play none", () => {
    const g = blast("k", { mine: ["k:OP08-070"], hand: list });
    decline(g);
    expect([field(g), board(g, "p1"), offers(g)]).toEqual([10, [], []]);
    const h = pays(blast("k", { mine: ["k:OP08-070"], hand: list }));
    decline(h);
    expect([field(h), board(h, "p1")]).toEqual([9, []]);
  });
  it("does nothing without DON!! on the field", () => {
    const g = blast("k", { mine: ["k:OP08-070"], hand: list, don: {} });
    expect([targets(g), board(g, "p1")]).toEqual([[], []]);
  });
});

/** The two that call each other from the deck, only on the opponent's turn. */
const heir = (me: string, wanted: string[], others: string[], byBattle: string) => {
  const top = [...wanted, ...others].map((card, i) => `d${i}:${card}`);
  const good = wanted.map((_, i) => `d${i}`);
  const dies = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`k:${me}!`], theirs: [`a:${byBattle}`], top, ...t });
    strike(g, "a", "k");
    return g;
  };
  const paid = (t: Table = {}) => {
    const g = dies(t);
    accept(g);
    pay(g, 1);
    return g;
  };
  it("K.O.'d on the opponent's turn, returns a DON!! to play its heir from the deck", () => {
    const g = paid();
    expect(targets(g)).toEqual(good);
    take(g, "d0");
    expect([board(g, "p1"), field(g), active(g, "p1"), deck(g, "p1").length, trash(g, "p1"), offers(g)]).toEqual([["d0"], 9, 9, 20 + top.length - 1, ["k"], []]);
  });
  it("shuffles the deck afterwards", () => {
    const kept = [...top.slice(1).map((c) => c.split(":")[0]!), ...Array.from({ length: 20 }, (_, i) => `p1-deck-${i + 1}`)];
    const g = paid();
    take(g, "d0");
    expect(deck(g, "p1")).not.toEqual(kept);
    expect(sorted(deck(g, "p1"))).toEqual(sorted(kept));
  });
  it("may play none, or keep the DON!!", () => {
    const g = paid();
    decline(g);
    expect([board(g, "p1"), field(g), deck(g, "p1").length]).toEqual([[], 9, 20 + top.length]);
    const h = dies();
    decline(h);
    expect([board(h, "p1"), field(h), offers(h)]).toEqual([[], 10, []]);
  });
  it("does nothing K.O.'d on its player's own turn", () => {
    const g = parry("k", { mine: [`k:${me}!`], top }, "OP10-040");
    expect([trash(g, "p1"), offers(g), field(g), board(g, "p1")]).toEqual([["k"], [], 10, []]);
  });
};
describe("OP08-071 Count Niwatori", () => {
  heir("OP08-071", ["OP08-070"], ["OP08-073", "OP08-072"], C7);
});

describe("OP08-073 Viscount Hiyoko", () => {
  heir("OP08-073", ["OP08-071"], ["OP08-070", "OP08-072"], C5);
  it("does it K.O.'d by an effect", () => {
    const g = blast("k", { mine: ["k:OP08-073"], top: ["n:OP08-071"] });
    accept(g);
    pay(g, 1);
    take(g, "n");
    expect(board(g, "p1")).toEqual(["n"]);
  });
});

describe("OP08-072 Biscuit Warrior", () => {
  it("may be in the deck any number of times, unlike others", () => {
    const errors = (card: string) => validateDeck({ leader: SWEETS, cards: { [card]: 46, "OP08-066": 4 } }).errors;
    expect(errors("OP08-072")).toEqual([]);
    expect(errors("OP08-064")).not.toEqual([]);
  });
  it("blocks for the Leader and for a Character, unless it is rested", () => {
    for (const [k, target, able] of [["k:OP08-072", ME, true], ["k:OP08-072", "m", true], ["k:OP08-072!", ME, false]] as const) {
      const g = set({ turn: "p2", mine: [k, `m:${base}!`] });
      attack(g, FOE, target);
      expect(canBlock(g, "k")).toBe(able);
    }
  });
  it("becomes the new target, rested", () => {
    const g = set({ turn: "p2", mine: ["k:OP08-072"], theirs: [`a:${C4}`] });
    attack(g, "a", ME);
    block(g, "k");
    expect(isRested(g, "p1", "k")).toBe(true);
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["k"], 3]);
  });
});

describe("OP08-075 Candy Maiden", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP08-075"], life: [`a:${base}^`, `b:${C2}`, `c:${C3}^`], theirs: [`x:${C2}`, `y:${C3}`, `z:${TALL}`], ...t });
    play(g, "e");
    return g;
  };
  const up = (g: Game) => g.state.players.p1.life.map((c) => c.faceUp === true);
  it("returns a DON!! to rest a Character of cost 2 or less, and turns all its Life face-down", () => {
    const g = go();
    accept(g);
    pay(g, 1);
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    expect([isRested(g, "p2", "x"), field(g), up(g), life(g, "p1")]).toEqual([true, 9, [false, false, false], ["a", "b", "c"]]);
  });
  it("turns the Life face-down even when nobody is rested", () => {
    const g = go();
    accept(g);
    pay(g, 1);
    decline(g);
    expect([isRested(g, "p2", "x"), up(g)]).toEqual([false, [false, false, false]]);
    const h = go({ theirs: [] });
    accept(h);
    pay(h, 1);
    expect(up(h)).toEqual([false, false, false]);
  });
  it("does neither when the DON!! is kept", () => {
    const g = go();
    decline(g);
    expect([field(g), isRested(g, "p2", "x"), up(g)]).toEqual([10, false, [true, false, true]]);
  });
  it("adds an active DON!! as a [Trigger], or none", () => {
    const g = hit("OP08-075", { don: { active: 5 } });
    trigger(g);
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), trash(g, "p1")]).toEqual([6, 0, ["t"]]);
    const h = hit("OP08-075", { don: { active: 5 } });
    trigger(h);
    noDon(h);
    expect(field(h)).toBe(5);
  });
});

describe("OP08-080 Queen", () => {
  const top = ["a:OP11-089", "q:OP08-080", "b:OP08-097", `c:${C2}`, `d:${C3}`, "z:OP08-078"];
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP08-080"], top, ...t });
    play(g, "k");
    return g;
  };
  it("takes one Animal Kingdom Pirates card among five, of any kind, but no [Queen]", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    order(g, 3, 1, 0, 2);
    expect([hand(g, "p1"), deck(g, "p1").slice(-4), deck(g, "p1")[0]]).toEqual([["b"], ["d", "q", "a", "c"], "z"]);
  });
  it("may take none", () => {
    const g = go();
    decline(g);
    order(g, 4, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1").slice(-5), deck(g, "p1")[0]]).toEqual([[], ["d", "c", "b", "q", "a"], "z"]);
  });
  it("leaves out another card with the same name", () => {
    const g = go({ top: ["e:EB04-032", "a:OP11-089"] });
    expect(targets(g)).toEqual(["a"]);
  });
});

describe("OP08-081 Guernica", () => {
  const cp = ["x:OP18-102", "y:OP08-091", "z:EB03-040"];
  const go = (t: Table = {}) => {
    const g = set({ mine: ["k:OP08-081", "s:OP08-083"], trash: [...cp, `n:${C2}`], theirs: [`a:${base}`, `b:${C2}`], don: { on: { s: 1 } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("puts three CP cards of the trash under the deck, in the order wanted, to K.O. a Character of cost 0", () => {
    const g = go();
    accept(g);
    expect(targets(g).includes("n")).toBe(false);
    pick(g, "x", "y", "z");
    order(g, 2, 0, 1);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([deck(g, "p1").slice(-3), trash(g, "p1"), trash(g, "p2"), board(g, "p2")]).toEqual([["z", "x", "y"], ["n"], ["a"], ["b"]]);
  });
  it("cannot pay with two CP cards", () => {
    const g = go({ trash: ["x:OP18-102", "y:OP08-091", `n:${C2}`] });
    expect([offers(g), trash(g, "p1").length]).toEqual([[], 3]);
  });
  it("may be refused, or K.O. nobody", () => {
    const g = go();
    decline(g);
    expect([trash(g, "p1").length, board(g, "p2")]).toEqual([4, ["a", "b"]]);
    const h = go();
    accept(h);
    pick(h, "x", "y", "z");
    anyOrder(h);
    decline(h);
    expect([trash(h, "p1"), board(h, "p2")]).toEqual([["n"], ["a", "b"]]);
  });
  it("cannot K.O. a Character of cost 1", () => {
    const g = go({ don: {} });
    if (offers(g).length > 0) {
      accept(g);
      pick(g, "x", "y", "z");
      anyOrder(g);
    }
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
});

describe("OP08-082 Sasaki", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP08-082", `m:${C2}`], theirs: [`a:${C4}`, `b:${base}`], don: { active: 2, rested: 1 }, ...t });
  it("rests itself and a DON!! to take 2 cost from an opposing Character for the turn", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([cost(g.state, "p2", "a"), cost(g.state, "p2", "b"), isRested(g, "p1", "k"), active(g, "p1"), rested(g, "p1"), field(g)]).toEqual([2, 1, true, 1, 2, 3]);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "a")).toBe(4);
  });
  it("leaves a cost 1 Character at 0", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    take(g, "b");
    expect(cost(g.state, "p2", "b")).toBe(0);
  });
  it("cannot be used rested, or without an active DON!!", () => {
    expect(canActivate(go({ mine: ["k:OP08-082!"] }), "k")).toBe(false);
    expect(canActivate(go({ don: { rested: 3, on: { k: 1 } } }), "k")).toBe(false);
  });
  it("can be used the turn it is played, and choose nobody", () => {
    const g = go({ mine: ["k:OP08-082*"] });
    activate(g, "k");
    accept(g);
    decline(g);
    expect([cost(g.state, "p2", "a"), isRested(g, "p1", "k"), rested(g, "p1")]).toEqual([4, true, 2]);
  });
});

describe("OP08-083 Sheepshead", () => {
  const costs = (on: number, t: Table = {}) => {
    const g = set({ mine: ["k:OP08-083", `m:${C2}`], theirs: [`a:${C4}`, `b:${base}`], don: { on: { k: on } }, ...t });
    return [cost(g.state, "p2", "a"), cost(g.state, "p2", "b"), cost(g.state, "p1", "m"), cost(g.state, "p1", "k")];
  };
  it("takes 1 cost from every opposing Character, whatever the number of DON!! given", () => {
    expect(costs(1)).toEqual([3, 0, 2, 2]);
    expect(costs(2)).toEqual([3, 0, 2, 2]);
  });
  it("does nothing without a DON!! or on the opponent's turn", () => {
    expect(costs(0)).toEqual([4, 1, 2, 2]);
    expect(costs(1, { turn: "p2" })).toEqual([4, 1, 2, 2]);
  });
  it("adds up with a second copy", () => {
    expect(costs(1, { mine: ["k:OP08-083", "j:OP08-083", `m:${C2}`], don: { on: { k: 1, j: 1 } } })).toEqual([2, 0, 2, 2]);
  });
  it("ends when the turn does", () => {
    const g = set({ mine: ["k:OP08-083"], theirs: [`a:${C4}`], don: { on: { k: 1 } } });
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "a")).toBe(4);
  });
});

describe("OP08-085 Jinbe", () => {
  const go = (ally: string, t: Table = {}) => {
    const g = set({ mine: ["k:OP08-085", `m:${ally}`], theirs: [`a:${C4}`, `b:${C5}`, `c:${base}`, `d:${TALL}`], don: { on: { k: 1 } }, ...t });
    attack(g, "k", FOE);
    return g;
  };
  it("K.O.s a Character of cost 4 or less with a cost 8 ally", () => {
    const g = go(C8);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([trash(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b", "c", "d"]]);
  });
  it("counts the cost on the field for its own side too", () => {
    expect(targets(go(TALL))).toEqual(["a", "c"]);
  });
  it("does nothing with a cost 7 ally, even if the opponent has a bigger one", () => {
    expect(offers(go(C7))).toEqual([]);
  });
  it("does nothing without a DON!! given to it", () => {
    expect(offers(go(C8, { don: { leader: 1, on: { m: 1 } } }))).toEqual([]);
  });
  it("may K.O. nobody", () => {
    const g = go(C8);
    decline(g);
    expect(board(g, "p2").length).toBe(4);
  });
});

describe("OP08-086 Ginrummy", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP08-086", `h:${C2}`], mine: ["s:OP08-083"], theirs: [`a:${base}`, `b:${C2}`], don: { active: 2, on: { s: 1 } }, ...t });
    play(g, "k");
    return g;
  };
  it("draws two and trashes two of any cards in hand, against a Character of cost 0", () => {
    const g = go();
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2"]);
    take(g, "h");
    take(g, "p1-deck-2");
    expect([hand(g, "p1"), sorted(trash(g, "p1")), offers(g)]).toEqual([["p1-deck-1"], ["h", "p1-deck-2"], []]);
  });
  it("must trash two", () => {
    const g = go();
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(canDecline(g)).toBe(false);
  });
  it("does nothing when the lowest opposing cost is 1", () => {
    const g = go({ theirs: [`b:${C2}`] });
    expect([offers(g), hand(g, "p1"), trash(g, "p1")]).toEqual([[], ["h"], []]);
    expect(hand(go({ don: { active: 3 } }), "p1")).toEqual(["h"]);
  });
});

describe("OP08-087 Scratchmen Apoo", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP08-087", `m:${base}`], theirs: [`a:${C4}`, `b:${base}`], ...t });
  it("blocks", () => {
    const g = go({ turn: "p2" });
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "m")]).toEqual([true, false]);
  });
  it("takes 1 cost from an opposing Character for the turn, once in a turn", () => {
    const g = go();
    activate(g, "k");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([cost(g.state, "p2", "a"), cost(g.state, "p2", "b"), canActivate(g, "k"), isRested(g, "p1", "k")]).toEqual([3, 1, false, false]);
    untilTurn(g, 12);
    expect([cost(g.state, "p2", "a"), canActivate(g, "k")]).toEqual([4, false]);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("can be used rested or just played, and choose nobody", () => {
    const g = go({ mine: ["k:OP08-087!*"] });
    activate(g, "k");
    decline(g);
    expect([cost(g.state, "p2", "a"), canActivate(g, "k")]).toEqual([4, false]);
  });
});

describe("OP08-088 Duval", () => {
  const go = () => {
    const g = set({ hand: ["k:OP08-088"], mine: [`m:${C2}`], theirs: [`a:${C2}`] });
    play(g, "k");
    return g;
  };
  it("gives 1 cost to one of its Characters until the opponent's next turn ends", () => {
    const g = go();
    expect(targets(g)).toEqual(["k", "m"]);
    take(g, "m");
    expect([cost(g.state, "p1", "m"), cost(g.state, "p1", "k")]).toEqual([3, 1]);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "m")).toBe(3);
    untilTurn(g, 13);
    expect(cost(g.state, "p1", "m")).toBe(2);
  });
  it("can choose itself, or nobody", () => {
    const g = go();
    take(g, "k");
    expect(cost(g.state, "p1", "k")).toBe(2);
    const h = go();
    decline(h);
    expect([cost(h.state, "p1", "k"), cost(h.state, "p1", "m")]).toEqual([1, 2]);
  });
});

describe("OP08-090 Hamlet", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP08-090", "h:OP08-083"], trash: ["a:OP11-090", "b:OP08-083", "c:EB01-025", `d:${C2}`, "e:OP08-082"], theirs: [`v:${base}`], ...t });
    play(g, "k");
    return g;
  };
  it("plays for free a SMILE Character of cost 2 or less from the trash", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([board(g, "p1"), active(g, "p1"), isRested(g, "p1", "a"), hand(g, "p1"), trash(g, "p1").length, offers(g)]).toEqual([["k", "a"], 7, false, ["h"], 4, []]);
  });
  it("starts the [On Play] of that Character", () => {
    const g = go({ trash: ["x:OP08-086"], mine: ["s:OP08-083"], don: { active: 3, on: { s: 1 } } });
    take(g, "x");
    expect([hand(g, "p1").length, offers(g).length]).toEqual([3, 3]);
  });
  it("may play none", () => {
    const g = go();
    decline(g);
    expect([board(g, "p1"), trash(g, "p1").length]).toEqual([["k"], 5]);
  });
});

describe("OP08-091 Who's.Who", () => {
  const theirs = [`a:${C3}`, `b:${C4}`, `c:${TALL}`, `d:${base}`];
  const go = (t: Table = {}) => {
    const g = set({ hand: ["k:OP08-091", `h:${C2}`, `i:${C3}`], mine: [`m:${base}`], theirs, ...t });
    play(g, "k");
    return g;
  };
  it("trashes a card of the hand to K.O. a Character of cost 3 or less", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["h", "i"]);
    take(g, "i");
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect([trash(g, "p1"), hand(g, "p1"), trash(g, "p2"), board(g, "p2")]).toEqual([["i"], ["h"], ["a"], ["b", "c", "d"]]);
  });
  it("may be refused, or K.O. nobody after paying", () => {
    const g = go();
    decline(g);
    expect([hand(g, "p1"), board(g, "p2").length]).toEqual([["h", "i"], 4]);
    const h = go();
    accept(h);
    take(h, "h");
    decline(h);
    expect([trash(h, "p1"), board(h, "p2").length]).toEqual([["h"], 4]);
  });
  it("does nothing with an empty hand", () => {
    const g = go({ hand: ["k:OP08-091"] });
    expect([targets(g), board(g, "p2").length]).toEqual([[], 4]);
  });
  it("K.O.s without paying as a [Trigger]", () => {
    const g = hit("OP08-091", { theirs, hand: [`h:${C2}`] });
    expect(triggerTargets(g)).toEqual(["a", "d"]);
    triggerOn(g, "a");
    expect([trash(g, "p2"), hand(g, "p1"), trash(g, "p1"), board(g, "p1")]).toEqual([["a"], ["h"], ["t"], []]);
  });
});

describe("OP08-092 Page One", () => {
  const go = () => {
    const g = set({ hand: ["k:OP08-092", "h:OP08-078"], trash: ["a:OP08-078", "b:EB05-032", "c:EB03-039", "d:OP08-083"] });
    play(g, "k");
    return g;
  };
  it("plays for free an [Ulti] of cost 4 or less from the trash", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([board(g, "p1"), active(g, "p1"), isRested(g, "p1", "b"), hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["k", "b"], 5, false, ["h"], ["a", "c", "d"]]);
    expect(canAttack(g, "b")).toBe(false);
  });
  it("may play none", () => {
    const g = go();
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
});

describe("OP08-093 X.Drake", () => {
  const at = (on: number, turn: PlayerId = "p1") => {
    const g = set({ turn, mine: ["k:OP08-093", `m:${C2}`], don: { on: { k: on } } });
    return [cost(g.state, "p1", "k"), cost(g.state, "p1", "m")];
  };
  it("costs 2 more with a DON!! given, on both turns, and no more with two", () => {
    expect([at(1), at(2), at(1, "p2")]).toEqual([[6, 2], [6, 2], [6, 2]]);
  });
  it("costs 4 without a DON!!", () => {
    expect([at(0), at(0, "p2")]).toEqual([[4, 2], [4, 2]]);
  });
  it("loses the bonus when the DON!! goes back", () => {
    const g = set({ mine: ["k:OP08-093"], don: { on: { k: 1 } } });
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "k")).toBe(6);
    untilTurn(g, 13);
    expect(cost(g.state, "p1", "k")).toBe(4);
  });
});

describe("OP08-094 Imperial Flame", () => {
  const pile = [`x:${C2}`, `y:${C3}`, `z:${BLOW}`, `w:${C4}`];
  const theirs = [`a:${C2}`, `b:${C3}`, `c:${TALL}`];
  const go = (t: Table = {}) => set({ hand: ["e:OP08-094"], trash: pile, theirs, ...t });
  it("puts three cards of the trash under the deck, in the order wanted, to K.O. a Character of cost 2 or less", () => {
    const g = go();
    play(g, "e");
    accept(g);
    pick(g, "x", "z", "w");
    order(g, 1, 2, 0);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([deck(g, "p1").slice(-3), sorted(trash(g, "p1")), trash(g, "p2")]).toEqual([["z", "w", "x"], ["e", "y"], ["a"]]);
  });
  it("works as a [Counter], without giving power", () => {
    const g = go({ turn: "p2" });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    pick(g, "x", "y", "z");
    anyOrder(g);
    take(g, "a");
    expect([trash(g, "p2"), defense(g), active(g, "p1")]).toEqual([["a"], 5000, 8]);
  });
  it("can K.O. the attacker, which ends the battle", () => {
    const g = go({ turn: "p2" });
    attack(g, "a", ME);
    toCounter(g);
    counterEvent(g, "e");
    accept(g);
    pick(g, "x", "y", "z");
    anyOrder(g);
    take(g, "a");
    settle(g);
    expect([trash(g, "p2"), life(g, "p1").length]).toEqual([["a"], 3]);
  });
  it("cannot pay with one other card in the trash", () => {
    const g = go({ trash: [`x:${C2}`] });
    if (canPlay(g, "e")) play(g, "e");
    finish(g);
    expect([board(g, "p2"), trash(g, "p1").includes("x")]).toEqual([["a", "b", "c"], true]);
  });
  it("may be refused, or K.O. nobody", () => {
    const g = go();
    play(g, "e");
    decline(g);
    expect([trash(g, "p1").length, board(g, "p2").length]).toEqual([5, 3]);
    const h = go();
    play(h, "e");
    accept(h);
    pick(h, "x", "y", "z");
    anyOrder(h);
    decline(h);
    expect([trash(h, "p1").length, board(h, "p2").length]).toEqual([2, 3]);
  });
  it("does the same from Life, at the same price", () => {
    const g = hit("OP08-094", { trash: pile, theirs });
    trigger(g);
    accept(g);
    pick(g, "x", "y", "z");
    anyOrder(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([trash(g, "p2"), sorted(trash(g, "p1")), field(g), active(g, "p1")]).toEqual([["a"], ["t", "w"], 10, 10]);
  });
});

describe("OP08-095 Iron Body Fang Flash", () => {
  const go = (n: number) => {
    const g = set({ hand: ["e:OP08-095"], mine: [`m:${base}`, `o:${C2}`], trash: same(n) });
    if (canPlay(g, "e")) play(g, "e");
    return g;
  };
  it("gives 2000 to a Character until the opponent's next turn ends, with ten cards in the trash", () => {
    const g = go(10);
    expect(targets(g)).toEqual(["m", "o"]);
    take(g, "m");
    expect([pw(g, "m"), pw(g, "o")]).toEqual([4000, 4000]);
    untilTurn(g, 12);
    expect(pw(g, "m")).toBe(4000);
    untilTurn(g, 13);
    expect(pw(g, "m")).toBe(2000);
  });
  it("counts itself as the tenth card, and does nothing at nine with itself", () => {
    expect(targets(go(9))).toEqual(["m", "o"]);
    expect(offers(go(8))).toEqual([]);
  });
  it("may choose nobody", () => {
    const g = go(10);
    decline(g);
    expect(pw(g, "m")).toBe(2000);
  });
  it("gives 2000 to the Leader or a Character for the turn as a [Trigger], whatever the trash", () => {
    const g = hit("OP08-095", { mine: [`m:${base}`] });
    expect(triggerTargets(g)).toEqual(["m", ME].sort());
    triggerOn(g, ME);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP08-096 People's Dreams Don't Ever End!!", () => {
  const go = (top: string) => {
    const g = set({ turn: "p2", hand: ["e:OP08-096"], mine: [`m:${base}`], top: [`x:${top}`] });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("trashes the top card and, when it costs 6 or more, gives 5000 for the battle", () => {
    for (const card of [C6, "OP08-077", "EB04-010"]) {
      const g = go(card);
      expect(targets(g)).toEqual(["m", ME].sort());
      take(g, ME);
      expect([defense(g), trash(g, "p1").includes("x"), deck(g, "p1").length]).toEqual([10000, true, 20]);
      settle(g);
      expect(pw(g, ME)).toBe(5000);
    }
  });
  it("gives nothing for a card of cost 5, which is trashed all the same", () => {
    for (const card of [C5, TALL]) {
      const g = go(card);
      expect([offers(g), defense(g), trash(g, "p1").includes("x")]).toEqual([[], 5000, true]);
    }
  });
  it("may give the power to nobody", () => {
    const g = go(C6);
    decline(g);
    expect(defense(g)).toBe(5000);
  });
  it("plays for free a black Character of cost 3 or less from the trash as a [Trigger]", () => {
    const g = hit("OP08-096", { trash: ["a:OP09-094", "b:OP05-083", `c:${C3}`, "d:OP08-078", "e:OP08-095"], hand: ["h:OP05-083"] });
    expect(triggerTargets(g)).toEqual(["a", "b"]);
    triggerOn(g, "a");
    expect([board(g, "p1"), active(g, "p1"), hand(g, "p1")]).toEqual([["a"], 10, ["h"]]);
  });
});

describe("OP08-097 Heliceratops", () => {
  const theirs = [`a:${C2}`, `b:${C3}`, `c:${TALL}`];
  const go = (t: Table = {}) => {
    const g = set({ lead: BEASTS, hand: ["e:OP08-097"], theirs, ...t });
    play(g, "e");
    return g;
  };
  it("takes 2 cost and then K.O.s a Character of cost 0", () => {
    const g = go();
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([trash(g, "p2"), board(g, "p2")]).toEqual([["a"], ["b", "c"]]);
  });
  it("cannot K.O. a Character left at cost 1, whose cost comes back next turn", () => {
    const g = go();
    take(g, "b");
    expect([targets(g), cost(g.state, "p2", "b")]).toEqual([[], 1]);
    finish(g);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "b")).toBe(3);
  });
  it("can K.O. another Character already at 0, and even without taking any cost", () => {
    const zero: Table = { theirs: [`a:${C3}`, `z:${base}`], mine: ["s:OP08-083"], don: { active: 3, on: { s: 1 } } };
    const g = go(zero);
    take(g, "a");
    expect(targets(g)).toEqual(["a", "z"]);
    take(g, "z");
    expect(board(g, "p2")).toEqual(["a"]);
    const h = go(zero);
    decline(h);
    expect(targets(h)).toEqual(["z"]);
    decline(h);
    expect(board(h, "p2")).toEqual(["a", "z"]);
  });
  it("does neither under another Leader", () => {
    const g = go({ lead: "FIX-LEADER-R", theirs: [`a:${C3}`, `z:${base}`], mine: ["s:OP08-083"], don: { active: 3, on: { s: 1 } } });
    expect([offers(g), cost(g.state, "p2", "a"), board(g, "p2")]).toEqual([[], 2, ["a", "z"]]);
  });
  it("K.O.s a Character of cost 3 or less as a [Trigger], under any Leader", () => {
    const g = hit("OP08-097", { theirs: [...theirs, `d:${C4}`] });
    expect(triggerTargets(g)).toEqual(["a", "b"]);
    triggerOn(g, "b");
    expect(trash(g, "p2")).toEqual(["b"]);
  });
});

describe("OP08-100 South Bird", () => {
  const YARD = "OP05-117";
  const six = [`a:${C2}`, `b:${C3}`, `c:${C4}`, `d:${C5}`, `e:${C6}`, `f:${C7}`];
  const go = (top: string[], t: Table = {}) => {
    const g = set({ hand: ["k:OP08-100"], top, ...t });
    play(g, "k");
    return g;
  };
  const stage = (g: Game) => g.state.players.p1.stage?.instanceId;
  it("plays for free [Upper Yard] found among seven cards, and puts the rest under the deck in the order wanted", () => {
    const g = go([...six, `y:${YARD}`, `z:${C8}`]);
    expect(targets(g)).toEqual(["y"]);
    take(g, "y");
    order(g, 5, 0, 4, 1, 3, 2);
    expect([stage(g), active(g, "p1"), deck(g, "p1").slice(-6)]).toEqual(["y", 9, ["f", "a", "e", "b", "d", "c"]]);
  });
  it("starts the [On Play] of the Stage", () => {
    const g = go([`y:${YARD}`, ...six, "s:OP05-108"]);
    take(g, "y");
    anyOrder(g);
    pick(g, "s");
    expect(hand(g, "p1")).toEqual(["s"]);
  });
  it("does not see the eighth card, nor another Sky Island card", () => {
    const g = go([...six, "s:OP05-108", `y:${YARD}`]);
    expect(targets(g).filter((o) => !o.startsWith("order"))).toEqual([]);
    if (canDecline(g)) decline(g);
    order(g, 6, 5, 4, 3, 2, 1, 0);
    expect([stage(g), deck(g, "p1").slice(-7), deck(g, "p1")[0]]).toEqual([undefined, ["s", "f", "e", "d", "c", "b", "a"], "y"]);
  });
  it("may leave the Stage in the deck, or replace the one in play", () => {
    const g = go([`y:${YARD}`, ...six]);
    decline(g);
    anyOrder(g);
    expect([stage(g), sorted(deck(g, "p1").slice(-7))]).toEqual([undefined, ["a", "b", "c", "d", "e", "f", "y"]]);
    const h = go([`y:${YARD}`, ...six], { stage: "OP06-117" });
    take(h, "y");
    finish(h);
    expect([stage(h), trash(h, "p1")]).toEqual(["y", ["stage"]]);
  });
});

describe("OP08-101 Charlotte Angel", () => {
  const go = (t: Table = {}) => set({ lead: SWEETS, mine: ["k:OP08-101"], life: [`a:${base}`, `b:${C2}`], ...t });
  const use = (g: Game) => {
    activate(g, "k");
    accept(g);
    pick(g, "a");
    return g;
  };
  it("trashes the top Life card for a new one from the deck when the turn ends", () => {
    const g = use(go());
    expect([life(g, "p1"), trash(g, "p1"), hand(g, "p1"), canActivate(g, "k")]).toEqual([["b"], ["a"], [], false]);
    untilTurn(g, 12);
    expect([life(g, "p1"), deck(g, "p1").length]).toEqual([["p1-deck-1", "b"], 19]);
    untilTurn(g, 13);
    expect([life(g, "p1").length, canActivate(g, "k")]).toEqual([2, true]);
  });
  it("offers only the top card", () => {
    const g = go();
    activate(g, "k");
    accept(g);
    expect(targets(g).filter((o) => o === "b")).toEqual([]);
  });
  it("gives nothing back under another Leader", () => {
    const g = use(go({ lead: "FIX-LEADER-R" }));
    untilTurn(g, 12);
    expect([life(g, "p1"), trash(g, "p1")]).toEqual([["b"], ["a"]]);
  });
  it("cannot be used without Life", () => {
    expect(canActivate(go({ life: 0 }), "k")).toBe(false);
  });
  it("works with the last Life card, rested or just played", () => {
    const g = use(go({ life: [`a:${base}`], mine: ["k:OP08-101!*"] }));
    expect(life(g, "p1")).toEqual([]);
    untilTurn(g, 12);
    expect(life(g, "p1")).toEqual(["p1-deck-1"]);
  });
});

describe("OP08-102 Charlotte Opera", () => {
  const go = (lives: number, t: Table = {}) => {
    const g = set({ hand: ["k:OP08-102", `h:${C2}`], life: lives, theirs: [`a:${C2}`, `b:${C3}`, `c:${C4}`, `d:${TALL}`], ...t });
    play(g, "k");
    return g;
  };
  it("trashes a card of the hand to K.O. a Character costing no more than its Life cards", () => {
    const g = go(3);
    accept(g);
    pick(g, "h");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([trash(g, "p1"), trash(g, "p2")]).toEqual([["h"], ["b"]]);
  });
  it("follows its own Life, not the opponent's", () => {
    for (const [n, list] of [[4, ["a", "b", "c"]], [2, ["a"]], [1, []]] as const) {
      const g = go(n, { foeLife: 5 });
      accept(g);
      pick(g, "h");
      expect(targets(g)).toEqual(list);
    }
  });
  it("reaches a Character of cost 0 without Life", () => {
    const g = go(0, { theirs: [`a:${base}`, `b:${C2}`], mine: ["s:OP08-083"], don: { active: 6, on: { s: 1 } } });
    accept(g);
    pick(g, "h");
    expect(targets(g)).toEqual(["a"]);
  });
  it("may be refused, or K.O. nobody", () => {
    const g = go(3);
    decline(g);
    expect([hand(g, "p1"), board(g, "p2").length]).toEqual([["h"], 4]);
    const h = go(3);
    accept(h);
    pick(h, "h");
    decline(h);
    expect([trash(h, "p1"), board(h, "p2").length]).toEqual([["h"], 4]);
  });
  it("does nothing with an empty hand", () => {
    const g = go(3, { hand: ["k:OP08-102"] });
    expect([targets(g), board(g, "p2").length]).toEqual([[], 4]);
  });
});

describe("OP08-103 Charlotte Custard", () => {
  const go = (t: Table = {}) => set({ mine: ["k:OP08-103", `m:${base}`], theirs: [`v:${base}`], life: [`a:OP08-095`, `b:${C2}`], ...t });
  const use = (g: Game) => {
    activate(g, "k");
    accept(g);
    pick(g, "a");
    return g;
  };
  it("takes the top Life card in hand to give 1000 to a Character until the opponent's next turn ends", () => {
    const g = use(go());
    expect([hand(g, "p1"), life(g, "p1"), targets(g)]).toEqual([["a"], ["b"], ["k", "m"]]);
    take(g, "m");
    expect([pw(g, "m"), pw(g, "k"), canActivate(g, "k")]).toEqual([3000, 3000, false]);
    untilTurn(g, 12);
    expect(pw(g, "m")).toBe(3000);
    untilTurn(g, 13);
    expect([pw(g, "m"), canActivate(g, "k")]).toEqual([2000, true]);
  });
  it("can choose itself, or nobody", () => {
    const g = use(go());
    take(g, "k");
    expect(pw(g, "k")).toBe(4000);
    const h = use(go());
    decline(h);
    expect([pw(h, "k"), pw(h, "m"), hand(h, "p1")]).toEqual([3000, 2000, ["a"]]);
  });
  it("cannot be used without Life", () => {
    expect(canActivate(go({ life: 0 }), "k")).toBe(false);
  });
  it("can be used rested or just played", () => {
    expect(canActivate(go({ mine: ["k:OP08-103!*"] }), "k")).toBe(true);
  });
});

describe("OP08-104 Charlotte Poire", () => {
  const skip = (g: Game) => {
    if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    finish(g);
  };
  it("is played from Life for a card of the hand, then draws one", () => {
    const g = hit("OP08-104", { hand: [`h:${C2}`, `i:${C3}`] });
    trigger(g);
    accept(g);
    expect(targets(g)).toEqual(["h", "i"]);
    take(g, "i");
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1"), active(g, "p1"), isRested(g, "p1", "t")]).toEqual([["t"], ["i"], ["h", "p1-deck-1"], 10, false]);
  });
  it("can go to the hand instead", () => {
    const g = hit("OP08-104", { hand: [`h:${C2}`] });
    skip(g);
    expect([hand(g, "p1"), board(g, "p1")]).toEqual([["h", "t"], []]);
  });
  it("neither enters play nor draws with an empty hand", () => {
    const g = hit("OP08-104");
    if (canTrigger(g)) trigger(g);
    skip(g);
    expect([board(g, "p1"), deck(g, "p1").length]).toEqual([[], 20]);
  });
  it("does nothing when it is played from the hand", () => {
    const g = set({ hand: ["k:OP08-104", `h:${C2}`] });
    play(g, "k");
    expect([offers(g), hand(g, "p1"), active(g, "p1")]).toEqual([[], ["h"], 9]);
  });
});

describe("OP08-107 Nitro", () => {
  const go = (t: Table = {}) => set({ lead: SWEETS, mine: ["k:OP08-107", "p:OP08-067", `m:${C2}`], theirs: ["v:OP08-067"], ...t });
  it("rests to give 2000 for the turn to a [Charlotte Pudding], Leader or Character", () => {
    for (const [id, start] of [[ME, 5000], ["p", 4000]] as const) {
      const g = go();
      activate(g, "k");
      accept(g);
      expect(targets(g)).toEqual(["p", ME]);
      take(g, id);
      expect([pw(g, id), isRested(g, "p1", "k"), canActivate(g, "k")]).toEqual([start + 2000, true, false]);
      untilTurn(g, 12);
      expect(pw(g, id)).toBe(start);
    }
  });
  it("cannot be used rested, but can be the turn it is played", () => {
    expect(canActivate(go({ mine: ["k:OP08-107!"] }), "k")).toBe(false);
    expect(canActivate(go({ mine: ["k:OP08-107*"] }), "k")).toBe(true);
  });
  it("gives nothing to others, and may choose nobody", () => {
    const g = go({ lead: "OP11-062", mine: ["k:OP08-107", `m:${C2}`] });
    if (canActivate(g, "k")) {
      activate(g, "k");
      accept(g);
    }
    expect(targets(g)).toEqual([]);
    const h = go();
    activate(h, "k");
    accept(h);
    decline(h);
    expect([pw(h, ME), pw(h, "p"), isRested(h, "p1", "k")]).toEqual([5000, 4000, true]);
  });
});

describe("OP08-113 S-Bear", () => {
  const theirs = [`a:${C3}`, `b:${C4}`, `c:${TALL}`, `d:${base}`];
  const go = (lives: number, t: Table = {}) => {
    const g = hit("OP08-113", { life: ["t:OP08-113", ...same(lives - 1, "l")], hand: [`h:${C2}`], theirs, ...t });
    if (canTrigger(g)) trigger(g);
    return g;
  };
  it("is played from Life for a card of the hand, with two Life cards left, and K.O.s a Character of cost 3 or less", () => {
    const g = go(3);
    accept(g);
    pick(g, "h");
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect([board(g, "p1"), trash(g, "p1"), trash(g, "p2"), life(g, "p1").length, active(g, "p1"), isRested(g, "p1", "t")]).toEqual([["t"], ["h"], ["a"], 2, 10, false]);
  });
  it("neither enters play nor K.O.s with three Life cards left", () => {
    const g = go(4);
    accept(g);
    pick(g, "h");
    if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    finish(g);
    expect([board(g, "p1"), board(g, "p2").length, life(g, "p1").length]).toEqual([[], 4, 3]);
  });
  it("may K.O. nobody", () => {
    const g = go(1);
    accept(g);
    pick(g, "h");
    decline(g);
    expect([board(g, "p1"), board(g, "p2").length]).toEqual([["t"], 4]);
  });
  it("needs a card in hand to pay", () => {
    const g = go(3, { hand: [] });
    if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    finish(g);
    expect([board(g, "p1"), board(g, "p2").length]).toEqual([[], 4]);
  });
});
