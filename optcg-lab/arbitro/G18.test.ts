// Referee tests, group G18: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
  top?: string[];
  foeTop?: string[];
  /** The whole deck of p1. */
  deck?: string[];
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
  if (t.deck) {
    const all = cards(...t.deck);
    b.withState((state) => {
      state.players.p1.deck = all;
    });
  }
  if (t.top) b.withDeckTop("p1", cards(...t.top));
  if (t.foeTop) b.withDeckTop("p2", cards(...t.foeTop));
  if (t.life !== undefined) b.withLife("p1", lives("p1", t.life));
  if (t.foeLife !== undefined) b.withLife("p2", lives("p2", t.foeLife));
  if (t.don) dons(b, "p1", t.don);
  if (t.foeDon) dons(b, "p2", t.foeDon);
  return b.build();
};
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const costOf = (g: Game, id: string, p: PlayerId = "p1") => cost(g.state, p, id);
const given = (g: Game, id: string, p: PlayerId = "p1") => {
  const side = g.state.players[p];
  return id === `${p}-leader`
    ? side.leaderAttachedDon.length
    : side.board.find((c) => c.instanceId === id)!.attachedDon!.length;
};
/** DON!! on the field. */
const don = (g: Game, p: PlayerId = "p1") => 10 - g.state.players[p].donDeck.length;
/** Chooses how many of "up to N DON!!", when the engine asks. */
const howMany = (g: Game, n?: number) => {
  const all = offers(g)
    .filter((o) => /^(don|give)-\d+$/.test(o))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  if (all.length > 0)
    take(g, n === undefined ? all[0]! : all.find((o) => o.endsWith(`-${n}`))!);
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
/** Ends the battle without defending, choosing nothing. */
const settle = (g: Game) => {
  for (let i = 0; i < 12 && g.state.phase !== "main" && g.state.phase !== "finished"; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
/** The options without the prefix some questions put before the card. */
const tail = (o: string) => o.split(":").at(-1)!;
const tails = (g: Game) => offers(g).map(tail).sort();
const pick = (g: Game, id: string) => take(g, offers(g).find((o) => tail(o) === id) ?? id);
/** The cards on offer, without the words that decline. */
const shown = (g: Game) => tails(g).filter((o) => !["done", "skip", "apply"].includes(o));
/** Answers every question with a yes, the most DON!! or the first card, while the same player is asked. */
const finishYes = (g: Game) => {
  const player = g.player;
  for (let i = 0; i < 10 && g.player === player && offers(g).length > 0; i += 1) {
    const all = offers(g);
    if (all.some((o) => /^(don|give)-\d+$/.test(o))) howMany(g);
    else take(g, all.find((o) => o !== "skip" && o !== "done") ?? all[0]!);
  }
};
/** p2's turn: its Leader hits p1, whose top Life card is `card`. */
const hit = (card: string, t: Table = {}) => {
  const g = set({ life: [`t:${card}`], ...t, turn: "p2" });
  strike(g, FOE, ME);
  return g;
};
const numbersOn = (g: Game, p: PlayerId = "p1") => g.state.players[p].board.map((c) => c.cardNumber);
/** Yes to a cost, then these cards. */
const yes = (g: Game, ...picks: string[]) => {
  accept(g);
  for (const id of picks) if (offers(g).length > 0) pick(g, id);
};
const sorted = (list: string[]) => [...list].sort();
const top = (n = 1, p: PlayerId = "p1") => `${p}-deck-${n}`;
const bottom = (g: Game, n: number) => deck(g, "p1").slice(-n);
/** p1 plays the hand card "e" and goes as far as the first question. */
const use = (t: Table) => {
  const g = set(t);
  play(g, "e");
  return g;
};
/** p2's turn: p2 plays the Event "ko" of its hand on `target`. */
const KO5 = "ko:OP18-115"; // K.O., cost 5 or less
const KO_ANY = "ko:EB01-059"; // K.O., any
const BOUNCE6 = "ko:OP09-058"; // to the hand, cost 6 or less
const SINK = "ko:OP11-061"; // to the bottom of the deck, base cost 4 or less
const removed = (target: string, by: string, t: Table) => {
  const g = set({ ...t, turn: "p2", foeHand: [by, ...(t.foeHand ?? [])] });
  play(g, "ko");
  accept(g);
  if (offers(g).includes(target)) take(g, target);
  return g;
};
/** p1 K.O.s its own Character by an effect, on its own turn: Hakuba "h" attacks with 1 DON!!. */
const HAKUBA = "h:OP05-087";
const sacrifice = (target: string, t: Table) => {
  const g = set({ ...t, mine: [HAKUBA, ...(t.mine ?? [])], don: { on: { h: 1 }, ...t.don } });
  attack(g, "h", FOE);
  yes(g, target);
  return g;
};
/** p2's turn: its Leader attacks and p1 is at the Counter Step. */
const attackOn = (g: Game, target = ME, by = FOE) => {
  attack(g, by, target);
  toCounter(g);
};

describe("OP09-037 Lim", () => {
  const E = "e:OP09-037";
  const five = ["a:OP09-038", "b:FIX-001", "c:OP09-037", "d:OP09-039", "f:FIX-002"];
  it("offers the type's cards among five, Events too, except its own name", () => {
    const g = use({ hand: [E], top: [...five, "six:OP09-038"] });
    expect(shown(g)).toEqual(["a", "d"]);
    pick(g, "d");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["d"]);
    expect(deck(g, "p1")[0]).toBe("six");
    expect(bottom(g, 4)).toEqual(["f", "c", "b", "a"]);
  });
  it("may take nothing", () => {
    const g = use({ hand: [E], top: five });
    decline(g);
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 5))]).toEqual([[], ["a", "b", "c", "d", "f"]]);
  });
  const end = (...mine: string[]) => {
    const g = set({ mine });
    g.pass();
    finishYes(g);
    return g;
  };
  it("stands up at the end of its turn with exactly three rested Characters, itself included", () => {
    const g = end("l:OP09-037!", "m:FIX-001!", "n:FIX-001!");
    expect(["l", "m", "n"].map((id) => isRested(g, "p1", id))).toEqual([false, true, true]);
  });
  it("stays rested with two, whatever the active ones are", () => {
    const g = end("l:OP09-037!", "m:FIX-001!", "n:FIX-001");
    expect(isRested(g, "p1", "l")).toBe(true);
  });
  it("FAQ: of three alone on the field only one stands up", () => {
    const g = end("l:OP09-037!", "m:OP09-037!", "n:OP09-037!");
    expect(["l", "m", "n"].filter((id) => !isRested(g, "p1", id))).toHaveLength(1);
  });
});

describe("OP10-049 Sabo", () => {
  const S = "s:OP10-049";
  it("goes to the hand instead of a Character of cost 7 that would be K.O.'d", () => {
    const g = removed("m", KO_ANY, { mine: [S, "m:EB05-026"] });
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect([board(g, "p1"), g.state.players.p1.hand.map((c) => c.cardNumber)]).toEqual([["m"], ["OP10-049"]]);
  });
  it("answers a return to the hand and to the deck too", () => {
    for (const by of [BOUNCE6, SINK]) {
      const g = removed("m", by, { mine: [S, "m:FIX-002"] });
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      expect(board(g, "p1")).toEqual(["m"]);
    }
  });
  it("does not help at cost 8, nor another of its name, nor itself", () => {
    const eight = removed("m", KO_ANY, { mine: [S, "m:OP05-044"] });
    expect([mayReplace(eight), board(eight, "p1")]).toEqual([false, ["s"]]);
    const twin = removed("m", KO5, { mine: [S, "m:P-044"] });
    expect([mayReplace(twin), board(twin, "p1")]).toEqual([false, ["s"]]);
    const self = removed("s", KO5, { mine: [S, "m:FIX-001"] });
    expect([mayReplace(self), board(self, "p1")]).toEqual([false, ["m"]]);
  });
  it("reads the base cost: a 4 that costs 16 on the field is saved", () => {
    const g = removed("m", KO_ANY, { mine: [S, "m:OP17-089"] });
    expect(costOf(g, "m")).toBe(16);
    expect(mayReplace(g)).toBe(true);
  });
  it("can be refused", () => {
    const g = removed("m", KO5, { mine: [S, "m:FIX-001"] });
    refuseReplacement(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["s"], []]);
  });
  it("does not answer a lost battle, or an own effect", () => {
    const g = set({ turn: "p2", mine: [S, "m:FIX-001!"] });
    strike(g, FOE, "m");
    expect([mayReplace(g), board(g, "p1")]).toEqual([false, ["s"]]);
    const own = sacrifice("m", { mine: [S, "m:FIX-001"] });
    expect(mayReplace(own)).toBe(false);
    expect(board(own, "p1")).toEqual(["h", "s"]);
  });
  it("FAQ: also when both are K.O.'d together, in whatever order they were chosen", () => {
    for (const both of [["s", "m"], ["m", "s"]]) {
      const g = set({ turn: "p2", mine: [`${S}!`, "m:FIX-001!"], foeHand: ["ko:OP12-038"] });
      play(g, "ko");
      yes(g, ...both);
      if (offers(g).includes("done")) decline(g);
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      expect(board(g, "p1")).toEqual(["m"]);
      expect(g.state.players.p1.hand.map((c) => c.cardNumber)).toEqual(["OP10-049"]);
    }
  });
});

describe("OP12-085 Karasu", () => {
  const REV = "OP07-001";
  const five = ["1", "2", "3", "4", "5"].map((n) => `f${n}:FIX-001`);
  it("costs 8 under a Leader of its army on both turns, 5 under another", () => {
    for (const turn of ["p1", "p2"] as const) {
      expect(costOf(set({ turn, lead: REV, mine: ["k:OP12-085"] }), "k")).toBe(8);
      expect(costOf(set({ turn, mine: ["k:OP12-085"] }), "k")).toBe(5);
    }
  });
  it("attacking against five cards, makes the opponent trash one of their choice", () => {
    const g = set({ lead: REV, mine: ["k:OP12-085"], foeHand: five });
    attack(g, "k", FOE);
    expect(g.player).toBe("p2");
    expect(shown(g)).toEqual(["f1", "f2", "f3", "f4", "f5"]);
    expect(canDecline(g)).toBe(false);
    pick(g, "f3");
    expect([trash(g, "p2"), hand(g, "p2").length]).toEqual([["f3"], 4]);
  });
  it("does nothing against four cards, or under another Leader", () => {
    for (const t of [{ lead: REV, foeHand: five.slice(1) }, { foeHand: five }]) {
      const g = set({ mine: ["k:OP12-085"], ...t });
      attack(g, "k", FOE);
      settle(g);
      expect(trash(g, "p2")).toEqual([]);
    }
  });
});

describe("OP12-090 Belo Betty", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["b:OP12-090"], theirs: ["x:EB02-029", "y:FIX-001"], ...t });
    attack(g, "b", FOE);
    return g;
  };
  it("for two deck cards, takes 2 from an opposing cost for the turn", () => {
    const g = go();
    accept(g);
    expect(shown(g)).toEqual(["x", "y"]);
    pick(g, "x");
    expect(sorted(trash(g, "p1"))).toEqual([top(1), top(2)]);
    expect(costOf(g, "x", "p2")).toBe(1);
    settle(g);
    expect(costOf(g, "x", "p2")).toBe(1);
    untilTurn(g, 12);
    expect(costOf(g, "x", "p2")).toBe(3);
  });
  it("does not go under 0", () => {
    const g = go();
    yes(g, "y");
    expect(costOf(g, "y", "p2")).toBe(0);
  });
  it("can be refused, or choose nobody after paying", () => {
    const no = go();
    decline(no);
    expect([trash(no, "p1"), costOf(no, "x", "p2")]).toEqual([[], 3]);
    const none = go();
    accept(none);
    decline(none);
    expect([trash(none, "p1").length, costOf(none, "x", "p2")]).toEqual([2, 3]);
  });
  it("cannot be paid with one card in the deck", () => {
    const g = go({ deck: ["one:FIX-001"] });
    expect(offers(g)).toEqual([]);
    expect([deck(g, "p1"), costOf(g, "x", "p2")]).toEqual([["one"], 3]);
  });
});

describe("OP12-095 Lindbergh", () => {
  it("costs 8 under a Leader of its army on both turns, 4 under another", () => {
    for (const turn of ["p1", "p2"] as const) {
      expect(costOf(set({ turn, lead: "OP07-001", mine: ["k:OP12-095"] }), "k")).toBe(8);
      expect(costOf(set({ turn, mine: ["k:OP12-095"] }), "k")).toBe(4);
    }
  });
  it("costs 4 to play under any Leader", () => {
    const g = use({ lead: "OP07-001", hand: ["e:OP12-095"] });
    finishYes(g);
    expect(active(g, "p1")).toBe(6);
  });
  it("played, draws one and trashes one, the drawn one too", () => {
    const g = use({ hand: ["e:OP12-095", "a:FIX-001"] });
    expect(shown(g)).toEqual(["a", top()]);
    expect(canDecline(g)).toBe(false);
    pick(g, "a");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["a"]]);
  });
});

describe("OP13-061 Inuarashi", () => {
  const E = "e:OP13-061";
  const theirs = ["x:FIX-001", "y:FIX-002"];
  it("with a DON!! given, adds a rested one, then K.O.s a cost of 1", () => {
    for (const don1 of [{ active: 3, leader: 1 }, { active: 3, on: { m: 1 } }]) {
      const g = use({ hand: [E], mine: ["m:FIX-001"], theirs, don: don1 });
      howMany(g);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 4]);
      expect(shown(g)).toEqual(["x"]);
      pick(g, "x");
      expect(board(g, "p2")).toEqual(["y"]);
    }
  });
  it("without any given, does neither", () => {
    const g = use({ hand: [E], theirs, don: { active: 5 } });
    expect(offers(g)).toEqual([]);
    expect([don(g), board(g, "p2")]).toEqual([5, ["x", "y"]]);
  });
  it("only one's own given DON!! count", () => {
    const g = use({ hand: [E], theirs, don: { active: 5 }, foeDon: { on: { y: 2 } } });
    expect([offers(g), don(g)]).toEqual([[], 5]);
  });
  it("may add none and still K.O., or K.O. nobody", () => {
    const g = use({ hand: [E], theirs, don: { active: 3, leader: 1 } });
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(don(g)).toBe(4);
    expect(shown(g)).toEqual(["x"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["x", "y"]);
  });
  it("K.O.s also when the DON!! deck is empty", () => {
    const g = use({ hand: [E], theirs, don: { active: 9, leader: 1 } });
    howMany(g);
    expect(shown(g)).toEqual(["x"]);
  });
});

describe("OP13-119 Portgas.D.Ace", () => {
  const E = "e:OP13-119";
  const theirs = ["x:EB01-032", "y:OP11-093"];
  const foeHand = ["four:OP07-027", "five:OP12-076", "ev:OP18-115"];
  /** Gives the DON!!, when the engine asks how many. */
  const go = (t: Table = {}) => {
    const g = use({ hand: [E], theirs, foeHand, ...t });
    howMany(g);
    return g;
  };
  it("can attack at once with exactly 3 Life cards, not with 4", () => {
    const three = go({ theirs: [] });
    finish(three);
    expect(canAttack(three, "e")).toBe(true);
    const four = go({ theirs: [], life: 4 });
    finish(four);
    expect(canAttack(four, "e")).toBe(false);
  });
  it("gives the Leader a rested DON!!, returns a cost of 5, and the opponent plays a 4 from the hand", () => {
    const g = go();
    expect([given(g, ME), rested(g, "p1")]).toEqual([1, 5]);
    accept(g);
    expect(shown(g)).toEqual(["x"]);
    yes(g, "x");
    expect(g.state.players.p2.hand.map((c) => c.cardNumber)).toContain("EB01-032");
    expect(g.player).toBe("p2");
    expect(shown(g)).toEqual(["four"]);
    pick(g, "four");
    expect(numbersOn(g, "p2")).toEqual(["OP11-093", "OP07-027"]);
    expect([isRested(g, "p2", "four"), active(g, "p2"), g.player]).toEqual([false, 10, "p1"]);
  });
  it("FAQ: the opponent may play nobody", () => {
    const g = go();
    yes(g, "x");
    decline(g);
    expect([board(g, "p2"), g.player]).toEqual([["y"], "p1"]);
  });
  it("FAQ: when nobody is returned, by choice or for want of one, the opponent plays nobody", () => {
    const g = go();
    decline(g);
    expect([given(g, ME), g.player, offers(g), board(g, "p2")]).toEqual([1, "p1", [], ["x", "y"]]);
    const none = go({ theirs: ["y:OP11-093"] });
    expect([none.player, offers(none), board(none, "p2")]).toEqual(["p1", [], ["y"]]);
  });
  it("FAQ: when the chosen one does not get to the hand, the opponent plays nobody", () => {
    const g = go({ theirs: ["l:OP15-105", "x:EB01-032"] });
    yes(g, "x");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect(board(g, "p2")).toEqual(["l", "x"]);
    expect([g.player, offers(g)]).toEqual(["p1", []]);
  });
  it("FAQ: lets the player give no DON!!, and the rest happens all the same", () => {
    const g = use({ hand: [E], theirs, foeHand });
    expect(given(g, ME)).toBe(0);
    decline(g);
    yes(g, "x");
    expect([given(g, ME), shown(g)]).toEqual([0, ["four"]]);
  });
  it("FAQ: the opposing Leader Koala does not answer the Character its own player plays", () => {
    const g = go({ foe: "OP12-081", foeLife: 3 });
    yes(g, "x");
    pick(g, "four");
    expect([offers(g), life(g, "p2").length, g.player]).toEqual([[], 3, "p1"]);
  });
});

describe("OP14-022 Usopp", () => {
  const end = (t: Table = {}) => {
    const g = set({ mine: ["u:OP14-022"], don: { active: 1, rested: 3 }, ...t });
    g.pass();
    return g;
  };
  it("sets two DON!! active at the end of its turn, under either type of Leader", () => {
    for (const lead of ["ST11-001", "ST14-001"]) {
      const g = end({ lead });
      finishYes(g);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
    }
  });
  it("may set one, or none", () => {
    const one = end({ lead: "ST14-001" });
    howMany(one, 1);
    expect(active(one, "p1")).toBe(2);
    const none = end({ lead: "ST14-001" });
    decline(none);
    expect(active(none, "p1")).toBe(1);
  });
  it("does nothing under another Leader, or at the end of the opponent's turn", () => {
    const g = end();
    expect([offers(g), active(g, "p1"), g.state.turn]).toEqual([[], 1, 12]);
    const foe = set({ turn: "p2", lead: "ST14-001", mine: ["u:OP14-022"], don: { rested: 3 } });
    foe.pass();
    expect([offers(foe), foe.state.turn]).toEqual([[], 13]);
  });
});

describe("OP14-051 Hatchan", () => {
  const H = "k:OP14-051";
  it("draws when K.O.'d in battle with two DON!!, not with one", () => {
    for (const [n, drawn] of [[2, [top()]], [1, []]] as const) {
      const g = set({ turn: "p2", mine: [`${H}!`], don: { on: { k: n } } });
      strike(g, FOE, "k");
      expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], drawn]);
    }
  });
  it("draws when K.O.'d by an effect, on either turn", () => {
    expect(hand(removed("k", KO5, { mine: [H], don: { on: { k: 2 } } }), "p1")).toEqual([top()]);
    const g = sacrifice("k", { mine: [H], don: { on: { h: 1, k: 2 } } });
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("does not draw when it leaves in another way", () => {
    const g = removed("k", SINK, { mine: [H], don: { on: { k: 2 } } });
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], []]);
  });
});

describe("OP14-081 Spider Mice", () => {
  it("played, trashes three cards from the deck", () => {
    const g = use({ hand: ["e:OP14-081"] });
    expect(offers(g)).toEqual([]);
    expect(sorted(trash(g, "p1"))).toEqual([top(1), top(2), top(3)]);
    expect(deck(g, "p1")).toHaveLength(17);
  });
  it("K.O.'d, K.O.s an opposing base cost of 1, on either turn", () => {
    const g = removed("k", KO5, { mine: ["k:OP14-081"], theirs: ["x:FIX-001", "y:FIX-002"] });
    expect(g.player).toBe("p1");
    expect(shown(g)).toEqual(["x"]);
    pick(g, "x");
    expect([board(g, "p1"), board(g, "p2")]).toEqual([[], ["y"]]);
    const own = sacrifice("k", { mine: ["k:OP14-081"], theirs: ["x:FIX-001", "y:FIX-002"] });
    if (shown(own).includes("y")) decline(own); // the attacker's own effect
    expect(shown(own)).toEqual(["x"]);
    pick(own, "x");
    expect(board(own, "p2")).toEqual(["y"]);
  });
  it("may K.O. nobody", () => {
    const g = removed("k", KO5, { mine: ["k:OP14-081"], theirs: ["x:FIX-001"] });
    decline(g);
    expect(board(g, "p2")).toEqual(["x"]);
  });
  it("reads the base cost: 1 raised to 2 is good, 2 lowered to 1 is not", () => {
    const up = removed("k", KO5, {
      mine: ["k:OP14-081"],
      theirs: ["x:FIX-001", "y:FIX-002"],
      foe: "ST14-001",
      foeDon: { active: 6, leader: 1 },
    });
    expect(costOf(up, "x", "p2")).toBe(2);
    expect(shown(up)).toEqual(["x"]);
    const down = set({ lead: "OP14-080", mine: ["k:OP14-081"], theirs: ["y:FIX-002", "z:FIX-001"], hand: ["x:OP17-097"] });
    play(down, "x");
    expect([costOf(down, "y", "p2"), costOf(down, "z", "p2")]).toEqual([1, 0]);
    activate(down, ME);
    yes(down, "k");
    expect(board(down, "p1")).toEqual([]);
    expect(shown(down)).toEqual(["z"]);
  });
});

describe("OP14-115 Rindo", () => {
  const K = "k:OP14-115";
  it("K.O.'d by an effect in the opponent's turn, adds a Life card, then takes 1 damage", () => {
    const g = removed("k", KO5, { mine: [K] });
    accept(g);
    expect([life(g, "p1").length, hand(g, "p1")]).toEqual([3, [top()]]);
    expect(deck(g, "p1")).toHaveLength(19);
  });
  it("works the same in a lost battle", () => {
    const g = set({ turn: "p2", mine: [`${K}!`] });
    strike(g, FOE, "k");
    accept(g);
    expect([life(g, "p1").length, hand(g, "p1")]).toEqual([3, [top()]]);
  });
  it("FAQ: without adding the card, the damage is taken all the same", () => {
    const g = removed("k", KO5, { mine: [K] });
    decline(g);
    expect([life(g, "p1").length, hand(g, "p1").length, deck(g, "p1").length]).toEqual([2, 1, 20]);
  });
  it("at 0 Life the added card saves the game, and refusing it loses", () => {
    const saved = removed("k", KO5, { mine: [K], life: 0 });
    accept(saved);
    expect([saved.state.phase, hand(saved, "p1")]).toEqual(["main", [top()]]);
    const lost = removed("k", KO5, { mine: [K], life: 0 });
    decline(lost);
    expect(lost.state.phase).toBe("finished");
  });
  it("does nothing when K.O.'d in its own turn", () => {
    const g = sacrifice("k", { mine: [K] });
    settle(g);
    expect(board(g, "p1")).toEqual(["h"]);
    expect([life(g, "p1").length, hand(g, "p1"), deck(g, "p1").length]).toEqual([3, [], 20]);
  });
  it("[Trigger] plays it under a Leader of its type only", () => {
    const g = hit("OP14-115", { lead: "OP07-038" });
    trigger(g);
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["t"], 10]);
    const other = hit("OP14-115");
    if (canTrigger(other)) trigger(other);
    expect(board(other, "p1")).toEqual([]);
  });
});

describe("OP14-117 Brick Bat", () => {
  const E = "e:OP14-117";
  const mine = ["l:OP06-094", "m:FIX-001"];
  it("[Counter] gives 3000 to the Leader or a Character of its type, for the battle", () => {
    const g = set({ turn: "p2", lead: "OP14-080", mine, hand: [E] });
    attackOn(g);
    counterEvent(g, "e");
    expect(shown(g)).toEqual(["l", ME]);
    pick(g, ME);
    expect([defense(g), active(g, "p1")]).toEqual([8000, 9]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter] cannot help a Leader of another type, but still a Character of its own", () => {
    const g = set({ turn: "p2", mine, hand: [E] });
    attackOn(g);
    counterEvent(g, "e");
    expect(shown(g)).not.toContain(ME);
    choose(g, "l");
    expect([defense(g), pw(g, "l")]).toEqual([5000, 9000]);
  });
  it("[Trigger] plays a Character of its type of cost 4 or less from the trash, rested", () => {
    const g = hit("OP14-117", { trash: ["a:OP06-094", "b:OP14-101", "c:FIX-001", "d:OP14-117", "f:OP14-033"] });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a")]).toEqual([["a"], true]);
  });
  it("[Trigger] may play nobody, and does not take from the hand", () => {
    const g = hit("OP14-117", { trash: ["a:OP06-094"], hand: ["h:OP06-094"] });
    expect(triggerTargets(g)).toEqual(["a"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP15-012 Buggy", () => {
  const go = (t: Table = {}) => {
    const g = set({
      mine: ["b:OP15-012", "m:FIX-001"],
      theirs: ["x:FIX-001"],
      don: { active: 2, rested: 2 },
      foeDon: { active: 2, rested: 2 },
      ...t,
    });
    attack(g, "b", FOE);
    return g;
  };
  it("FAQ: gives a rested DON!! of either player to that player's own cards", () => {
    const g = go();
    expect(shown(g)).toEqual(["b", "m", ME, FOE, "x"]);
    pick(g, "m");
    expect([given(g, "m"), rested(g, "p1"), rested(g, "p2")]).toEqual([1, 1, 2]);
    const foe = go();
    pick(foe, "x");
    expect([given(foe, "x", "p2"), rested(foe, "p1"), rested(foe, "p2"), active(foe, "p2")]).toEqual([1, 2, 1, 2]);
  });
  it("FAQ: the DON!! does not cross over: a side without rested ones cannot receive", () => {
    expect(shown(go({ foeDon: { active: 2 } }))).toEqual(["b", "m", ME]);
    const g = go({ don: { active: 2 } });
    expect(shown(g)).toEqual([FOE, "x"]);
  });
  it("may give none", () => {
    const g = go();
    decline(g);
    expect([rested(g, "p1"), rested(g, "p2")]).toEqual([2, 2]);
  });
  it("FAQ: a Leader Nami that only now gets the DON!! cannot answer the attack", () => {
    const late = go({ foe: "OP11-041", foeHand: ["f:FIX-001"] });
    pick(late, FOE);
    expect([given(late, FOE, "p2"), offers(late)]).toEqual([1, []]);
    const before = go({ foe: "OP11-041", foeHand: ["f:FIX-001"], foeDon: { rested: 1, leader: 1 } });
    decline(before);
    expect([before.player, offers(before).length > 0]).toEqual(["p2", true]);
  });
  it("draws when K.O.'d, on either turn", () => {
    expect(hand(removed("b", KO5, { mine: ["b:OP15-012"] }), "p1")).toEqual([top()]);
    const g = sacrifice("b", { mine: ["b:OP15-012"] });
    expect(hand(g, "p1")).toEqual([top()]);
  });
});

describe("OP15-027 Dracule Mihawk", () => {
  const E = "e:OP15-027";
  it("rests an opposing Character with a DON!! given, whatever its cost", () => {
    const g = use({ hand: [E], mine: ["m:FIX-001"], theirs: ["x:OP05-044", "y:FIX-001"], foeDon: { on: { x: 1 } } });
    choose(g, "x");
    expect([isRested(g, "p2", "x"), isRested(g, "p2", "y")]).toEqual([true, false]);
  });
  it("offers only those with a DON!!", () => {
    const theirs = ["x:FIX-001", "y:FIX-002", "z:FIX-001"];
    const g = use({ hand: [E], theirs, foeDon: { leader: 1, on: { x: 1, y: 2 } } });
    expect(shown(g)).toEqual(["x", "y"]);
    decline(g);
    expect(isRested(g, "p2", "x")).toBe(false);
  });
  it("does nothing when nobody has one, own given DON!! not counting", () => {
    const g = use({ hand: [E], mine: ["m:FIX-001"], theirs: ["x:FIX-001"], don: { active: 4, on: { m: 1 } } });
    expect([offers(g), isRested(g, "p2", "x")]).toEqual([[], false]);
  });
});

describe("OP15-056 Would You Let Me Eat the Flame-Flame Fruit?", () => {
  const E = "e:OP15-056";
  it("[Main] draws two; the Leader Lucy has 3000 more and deals 2 damage, this turn", () => {
    const g = use({ lead: "OP15-002", hand: [E] });
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(pw(g, ME)).toBe(8000);
    strike(g, ME, FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("FAQ: under another Leader draws two all the same, and gives nothing", () => {
    const g = use({ hand: [E], mine: ["l:OP07-112"] });
    expect(hand(g, "p1")).toHaveLength(2);
    expect([pw(g, ME), pw(g, "l")]).toEqual([5000, 7000]);
    strike(g, ME, FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(2);
  });
  it("[Trigger] draws two and gives no power", () => {
    const g = hit("OP15-056", { lead: "OP15-002" });
    trigger(g);
    expect([hand(g, "p1"), pw(g, ME)]).toEqual([[top(1), top(2)], 5000]);
  });
});

describe("OP15-101 Kalgara", () => {
  const E = "e:OP15-101";
  const five = ["a:OP08-109", "b:OP15-101", "c:OP08-115", "d:FIX-001", "f:OP05-110"];
  it("trashing a card, takes two among Noland and the type's cards, Events and its own name too", () => {
    const g = use({ hand: [E, "x:FIX-001"], top: [...five, "six:OP06-105"] });
    accept(g);
    if (offers(g).length > 0 && shown(g).includes("x")) pick(g, "x");
    expect(shown(g)).toEqual(["a", "b", "c"]);
    pick(g, "a");
    expect(shown(g)).toEqual(["b", "c"]);
    pick(g, "c");
    order(g, 2, 1, 0);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["a", "c"], ["x"]]);
    expect([deck(g, "p1")[0], bottom(g, 3)]).toEqual(["six", ["f", "d", "b"]]);
  });
  it("may take one, or none", () => {
    for (const n of [1, 0]) {
      const g = use({ hand: [E, "x:FIX-001"], top: five });
      yes(g, "x");
      if (n) pick(g, "a");
      decline(g);
      finish(g);
      expect(hand(g, "p1")).toEqual(n ? ["a"] : []);
      expect(bottom(g, 5 - n)).not.toContain("p1-deck-1");
    }
  });
  it("the cost can be refused, and cannot be paid with an empty hand", () => {
    const no = use({ hand: [E, "x:FIX-001"], top: five });
    decline(no);
    expect([hand(no, "p1"), deck(no, "p1")[0]]).toEqual([["x"], "a"]);
    const none = use({ hand: [E], top: five });
    finishYes(none);
    expect([hand(none, "p1"), deck(none, "p1")[0]]).toEqual([[], "a"]);
  });
});

describe("OP16-094 Portgas.D.Ace", () => {
  const A = "a:OP16-094";
  it("K.O.'d, makes the opponent trash two cards of their choice, on either turn", () => {
    const g = removed("a", KO5, { mine: [A], foeHand: ["f1:FIX-001", "f2:FIX-001", "f3:FIX-001"] });
    expect(g.player).toBe("p2");
    expect(canDecline(g)).toBe(false);
    choose(g, "f1", "f3");
    expect([hand(g, "p2"), sorted(trash(g, "p2"))]).toEqual([["f2"], ["f1", "f3", "ko"]]);
    const own = sacrifice("a", { mine: [A], foeHand: ["f1:FIX-001", "f2:FIX-001"] });
    choose(own, "f1", "f2");
    expect(hand(own, "p2")).toEqual([]);
  });
  it("takes the only card when there is one", () => {
    const g = removed("a", KO5, { mine: [A], foeHand: ["f1:FIX-001"] });
    choose(g, "f1");
    expect(hand(g, "p2")).toEqual([]);
  });
  it("FAQ: gives a rested DON!! only to its own type, once per turn", () => {
    const g = set({ mine: [A, "w:OP12-023", "m:FIX-001"], don: { active: 1, rested: 3 } });
    activate(g, "a");
    expect(shown(g)).toEqual(["a", "w"]);
    pick(g, "w");
    expect([given(g, "w"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 2, 1]);
    expect(canActivate(g, "a")).toBe(false);
  });
  it("can give it to a Leader of the type, or to nobody", () => {
    const g = set({ lead: "EB01-001", mine: [A], don: { rested: 2 } });
    activate(g, "a");
    expect(shown(g)).toEqual(["a", ME]);
    decline(g);
    expect([given(g, ME), rested(g, "p1")]).toEqual([0, 2]);
  });
  it("active DON!! are not used", () => {
    const g = set({ mine: [A], don: { active: 3 } });
    if (canActivate(g, "a")) {
      activate(g, "a");
      finishYes(g);
    }
    expect([given(g, "a"), active(g, "p1")]).toEqual([0, 3]);
  });
});

describe("OP17-028 Bonk Punch & Monster", () => {
  const E = "e:OP17-028";
  it("can block when active, not when rested", () => {
    for (const [spec, can] of [["k:OP17-028", true], ["k:OP17-028!", false]] as const) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "k")).toBe(can);
    }
  });
  it("played, K.O.s a rested opposing Character of cost 6 or less", () => {
    const g = use({ hand: [E], mine: ["m:FIX-001!"], theirs: ["six:EB01-041!", "seven:EB05-026!", "up:FIX-001", "one:FIX-001!"] });
    expect(shown(g)).toEqual(["one", "six"]);
    pick(g, "six");
    expect(board(g, "p2")).toEqual(["seven", "up", "one"]);
  });
  it("may K.O. nobody", () => {
    const g = use({ hand: [E], theirs: ["one:FIX-001!"] });
    decline(g);
    expect(board(g, "p2")).toEqual(["one"]);
  });
});

// Two cards with the same effect for two names: [card, its name at cost 5, its name at another cost, the other name].
for (const [title, card, five, wrongCost, wrongName] of [
  ["ST13-007 Sabo", "ST13-007", "ST13-008", "OP05-007", "ST13-011"],
  ["ST13-010 Portgas.D.Ace", "ST13-010", "ST13-011", "OP16-094", "ST13-008"],
] as const)
  describe(title, () => {
    const go = (t: Table = {}) => {
      const g = set({ mine: [`s:${card}`], life: [`t:${five}`], ...t });
      activate(g, "s");
      return g;
    };
    it("trashes itself, plays its name of cost 5 from the Life, and the Leader has 2000 more until the end of the next opposing turn", () => {
      const g = go();
      accept(g);
      expect(shown(g)).toEqual([ME]);
      pick(g, ME);
      finish(g);
      expect([board(g, "p1"), trash(g, "p1"), life(g, "p1").length]).toEqual([["t"], ["s"], 2]);
      expect([pw(g, ME), active(g, "p1")]).toEqual([7000, 10]);
      untilTurn(g, 12);
      expect(pw(g, ME)).toBe(7000);
      untilTurn(g, 13);
      expect(pw(g, ME)).toBe(5000);
    });
    it("may leave the card in the Life: then no power", () => {
      const g = go();
      decline(g);
      finish(g);
      expect([board(g, "p1"), trash(g, "p1"), life(g, "p1")[0], pw(g, ME)]).toEqual([[], ["s"], "t", 5000]);
    });
    it("may give the power to nobody", () => {
      const g = go();
      accept(g);
      decline(g);
      finish(g);
      expect([board(g, "p1"), pw(g, ME)]).toEqual([["t"], 5000]);
    });
    it("does nothing with another cost, another name, or another card on top", () => {
      for (const id of [wrongCost, wrongName, "FIX-001"]) {
        const g = go({ life: [`t:${id}`, `u:${five}`] });
        expect(offers(g)).toEqual([]);
        expect([board(g, "p1"), trash(g, "p1"), pw(g, ME)]).toEqual([[], ["s"], 5000]);
        expect(life(g, "p1").slice(0, 2)).toEqual(["t", "u"]);
        expect(g.state.players.p1.life[0]!.faceUp ?? false).toBe(false);
      }
    });
    it("can be activated on the turn it is played, and rested", () => {
      const g = go({ mine: [`s:${card}!*`] });
      accept(g);
      finish(g);
      expect(board(g, "p1")).toEqual(["t"]);
    });
  });

describe("ST13-013 Monkey.D.Garp", () => {
  const E = "e:ST13-013";
  it("offers the three names of cost 5 or less among five", () => {
    const g = use({ hand: [E], top: ["a:ST13-008", "b:ST13-011", "c:ST13-013", "d:OP05-007", "f:ST13-007", "six:ST13-010"] });
    expect(shown(g)).toEqual(["a", "b", "f"]);
    pick(g, "b");
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], bottom(g, 4)]).toEqual([["b"], "six", ["f", "d", "c", "a"]]);
  });
  it("takes a Luffy of cost 5, not one of cost 8", () => {
    const g = use({ hand: [E], top: ["a:OP07-091", "b:P-061", "c:FIX-001", "d:FIX-001", "f:FIX-001"] });
    expect(shown(g)).toEqual(["a"]);
  });
  it("may take nothing", () => {
    const g = use({ hand: [E], top: ["a:ST13-008", "b:FIX-001", "c:FIX-001", "d:FIX-001", "f:FIX-001"] });
    decline(g);
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 5))]).toEqual([[], ["a", "b", "c", "d", "f"]]);
  });
});

describe("ST17-003 Buggy", () => {
  it("puts the three top cards back on top in any order", () => {
    const tops = new Set<string>();
    for (const o of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const g = use({ hand: ["e:ST17-003"], top: ["a:FIX-001", "b:FIX-002", "c:EB01-005", "d:FIX-001"] });
      order(g, ...o);
      expect(deck(g, "p1")[3]).toBe("d");
      expect(sorted(deck(g, "p1").slice(0, 3))).toEqual(["a", "b", "c"]);
      expect(hand(g, "p1")).toEqual([]);
      tops.add(deck(g, "p1").slice(0, 3).join());
    }
    expect(tops.size).toBe(6);
  });
  it("with two cards in the deck, orders those two", () => {
    const g = use({ hand: ["e:ST17-003"], deck: ["a:FIX-001", "b:FIX-002"] });
    if (offers(g).length > 0) order(g, 1, 0);
    expect(sorted(deck(g, "p1"))).toEqual(["a", "b"]);
  });
});

describe("ST22-007 Squard", () => {
  const go = (card: string, t: Table = {}) => {
    const g = set({ mine: ["q:ST22-007", "m:FIX-001"], top: [`r:${card}`], don: { active: 1, rested: 2 }, ...t });
    activate(g, "q");
    return g;
  };
  it("revealing a card of the crew, gives a rested DON!! to the Leader or a Character", () => {
    const g = go("ST22-010");
    expect(shown(g)).toEqual(["m", ME, "q"]);
    pick(g, "m");
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 1]);
  });
  it("FAQ: the revealed card goes back on top", () => {
    const g = go("ST22-010");
    pick(g, ME);
    expect([deck(g, "p1")[0], hand(g, "p1"), trash(g, "p1")]).toEqual(["r", [], []]);
  });
  it("accepts types that contain the crew's name, Events too", () => {
    for (const id of ["ST22-004", "OP08-055", "EB01-005"]) expect(shown(go(id))).toContain(ME);
  });
  it("with any other card gives nothing, and the turn's use is spent", () => {
    const g = go("FIX-001");
    expect(offers(g)).toEqual([]);
    expect([rested(g, "p1"), deck(g, "p1")[0], canActivate(g, "q")]).toEqual([2, "r", false]);
  });
  it("may give none", () => {
    const g = go("ST22-010");
    decline(g);
    expect([rested(g, "p1"), canActivate(g, "q")]).toEqual([2, false]);
  });
});

describe("ST26-002 Tony Tony.Chopper", () => {
  const E = "e:ST26-002";
  const theirs = ["x:FIX-001", "y:FIX-002"];
  it("can block when active, not when rested", () => {
    for (const [spec, can] of [["k:ST26-002", true], ["k:ST26-002!", false]] as const) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "k")).toBe(can);
    }
  });
  it("returning two DON!!, rests an opposing Character of cost 1, or a DON!!", () => {
    const g = use({ hand: [E], theirs });
    pay(g, 2);
    expect([don(g), offers(g).length]).toEqual([8, 3]);
    expect(offers(g)).not.toContain("y");
    take(g, "x");
    expect([isRested(g, "p2", "x"), isRested(g, "p2", "y"), rested(g, "p2")]).toEqual([true, false, 0]);
    const other = use({ hand: [E], theirs });
    pay(other, 2);
    pick(other, "don");
    expect([isRested(other, "p2", "x"), active(other, "p2"), rested(other, "p2")]).toEqual([false, 9, 1]);
  });
  it("can be refused, or rest nothing after paying", () => {
    const no = use({ hand: [E], theirs });
    decline(no);
    expect([don(no), isRested(no, "p2", "x")]).toEqual([10, false]);
    const none = use({ hand: [E], theirs });
    pay(none, 2);
    decline(none);
    expect([don(none), rested(none, "p2")]).toEqual([8, 0]);
  });
});

describe("ST38-015 Don't Be So Full of Yourself. Fish Bait.", () => {
  const E = "e:ST38-015";
  const t = { lead: "ST38-001", hand: [E], mine: ["m:FIX-001", "n:EB02-029"], theirs: ["x:FIX-002", "y:EB02-029"] };
  it("[Main] sends a Character of cost 2 or less of either side to its owner's hand", () => {
    const g = use(t);
    expect(shown(g)).toEqual(["m", "x"]);
    pick(g, "x");
    pick(g, "to-hand");
    expect([board(g, "p2"), g.state.players.p2.hand.map((c) => c.cardNumber)]).toEqual([["y"], ["FIX-002"]]);
  });
  it("[Main] or to the bottom of its owner's deck", () => {
    const g = use(t);
    pick(g, "x");
    pick(g, "to-deck-bottom");
    expect([board(g, "p2"), g.state.players.p2.deck.at(-1)!.cardNumber, hand(g, "p2")]).toEqual([["y"], "FIX-002", []]);
    const own = use(t);
    pick(own, "m");
    pick(own, "to-hand");
    expect([board(own, "p1"), hand(own, "p1").length]).toEqual([["n"], 1]);
  });
  it("[Main] may choose nobody, and does nothing under another Leader", () => {
    const g = use(t);
    decline(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["m", "n"], ["x", "y"]]);
    const other = set({ ...t, lead: "FIX-LEADER-R" });
    play(other, "e");
    expect(offers(other)).toEqual([]);
    expect(board(other, "p2")).toEqual(["x", "y"]);
  });
  it("[Counter] gives the Leader 3000 for the battle, under any Leader", () => {
    const g = set({ turn: "p2", hand: [E] });
    attackOn(g);
    counterEvent(g, "e");
    expect([defense(g), active(g, "p1")]).toEqual([8000, 9]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter] does not strengthen an attacked Character", () => {
    const g = set({ turn: "p2", hand: [E], mine: ["m:FIX-001!"] });
    attackOn(g, "m");
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect(defense(g)).toBe(2000);
  });
});

describe("EB01-015 Scratchmen Apoo", () => {
  const E = "e:EB01-015";
  const theirs = ["x:FIX-001", "y:FIX-002", "z:EB02-029"];
  it("played, rests an opposing Character of cost 2 or less", () => {
    const g = use({ hand: [E], mine: ["m:FIX-001"], theirs });
    expect(shown(g)).toEqual(["x", "y"]);
    pick(g, "y");
    expect(["x", "y", "z"].map((id) => isRested(g, "p2", id))).toEqual([false, true, false]);
  });
  it("may rest nobody", () => {
    const g = use({ hand: [E], theirs });
    decline(g);
    expect(isRested(g, "p2", "x")).toBe(false);
  });
});

describe("EB03-031 Vinsmoke Reiju", () => {
  const E = "e:EB03-031";
  const SANJI = "PRB01-001";
  const bin = ["seven:OP15-056", "eight:OP05-058", "kill:OP18-115", "char:FIX-001"];
  it("returning a DON!!, activates the [Main] of an Event of cost 7 or less in the trash, for free", () => {
    const g = use({ lead: SANJI, hand: [E], trash: bin });
    pay(g, 1);
    expect([don(g), active(g, "p1")]).toEqual([9, 4]);
    expect(shown(g)).toEqual(["kill", "seven"]);
    pick(g, "seven");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[top(1), top(2)], sorted(bin.map((c) => c.split(":")[0]!))]);
    expect([don(g), active(g, "p1")]).toEqual([9, 4]);
  });
  it("the chosen Event asks for its own target", () => {
    const g = use({ lead: "OP12-041", hand: [E], trash: ["kill:OP18-115"], theirs: ["x:FIX-001", "y:OP11-093"] });
    pay(g, 1);
    pick(g, "kill");
    expect(shown(g)).toEqual(["x"]);
    pick(g, "x");
    expect(board(g, "p2")).toEqual(["y"]);
  });
  it("cannot choose an Event that has no [Main]", () => {
    const g = use({ lead: SANJI, hand: [E], trash: ["c:ST13-018", "kill:OP18-115"] });
    pay(g, 1);
    expect(shown(g)).toEqual(["kill"]);
  });
  it("can be refused, or activate nothing after paying", () => {
    const no = use({ lead: SANJI, hand: [E], trash: bin });
    decline(no);
    expect([don(no), hand(no, "p1")]).toEqual([10, []]);
    const none = use({ lead: SANJI, hand: [E], trash: bin });
    pay(none, 1);
    decline(none);
    expect([don(none), hand(none, "p1")]).toEqual([9, []]);
  });
  it("activates nothing under another Leader", () => {
    const g = use({ hand: [E], trash: bin });
    finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("does nothing when played in the opponent's turn", () => {
    const g = removed("k", KO5, { lead: SANJI, mine: ["k:ST34-001"], hand: [E], trash: bin });
    pick(g, "e");
    expect(board(g, "p1")).toEqual(["e"]);
    expect([offers(g), don(g), hand(g, "p1")]).toEqual([[], 10, []]);
  });
});

describe("EB03-056 Belo Betty", () => {
  const E = "e:EB03-056";
  const theirs = ["three:EB02-029", "four:OP07-027", "one:FIX-001"];
  const upside = (g: Game) => g.state.players.p1.life.map((c) => c.faceUp ?? false);
  it("turning the top Life card face-up, K.O.s an opposing base cost of 3 or less", () => {
    const g = use({ hand: [E], theirs });
    accept(g);
    if (!upside(g)[0]) take(g, offers(g)[0]!);
    expect(upside(g)).toEqual([true, false, false]);
    expect(shown(g)).toEqual(["one", "three"]);
    pick(g, "three");
    expect([board(g, "p2"), life(g, "p1").length]).toEqual([["four", "one"], 3]);
  });
  it("does not let the bottom Life card be turned instead", () => {
    const g = use({ hand: [E], theirs });
    accept(g);
    expect(offers(g)).not.toContain("p1-life-3");
  });
  it("cannot be paid when the top one is already face-up, or without Life", () => {
    for (const l of [["t:FIX-001^"], 0]) {
      const g = use({ hand: [E], theirs, life: l });
      finishYes(g);
      expect(board(g, "p2")).toEqual(["three", "four", "one"]);
    }
  });
  it("can be refused, or K.O. nobody after paying", () => {
    const no = use({ hand: [E], theirs });
    decline(no);
    expect([upside(no)[0], board(no, "p2").length]).toEqual([false, 3]);
    const none = use({ hand: [E], theirs });
    accept(none);
    if (!upside(none)[0]) take(none, offers(none)[0]!);
    decline(none);
    expect([upside(none)[0], board(none, "p2").length]).toEqual([true, 3]);
  });
  it("reads the base cost: 3 raised to 4 is good, 4 lowered to 3 is not", () => {
    const up = use({ hand: [E], theirs, foe: "ST14-001", foeDon: { active: 5, leader: 1 } });
    expect(costOf(up, "three", "p2")).toBe(4);
    accept(up);
    if (!upside(up)[0]) take(up, offers(up)[0]!);
    expect(shown(up)).toEqual(["one", "three"]);
    const down = set({ hand: [E, "x:OP17-097"], theirs: ["four:OP07-027", "one:FIX-001"] });
    play(down, "x");
    expect(costOf(down, "four", "p2")).toBe(3);
    play(down, "e");
    accept(down);
    if (!upside(down)[0]) take(down, offers(down)[0]!);
    expect(shown(down)).toEqual(["one"]);
  });
});

describe("EB03-062 Trafalgar Law", () => {
  const L8 = "l:EB03-062";
  const mine = [`${L8}*`];
  it("can attack on the turn it is played", () => {
    const g = use({ hand: ["e:EB03-062"] });
    expect(canAttack(g, "e", FOE)).toBe(true);
  });
  it("trashing a card and itself, adds a Life card and plays a Law of cost 7 or less from the hand", () => {
    const g = set({ mine, hand: ["x:FIX-001", "seven:OP10-119", "six:OP12-106", "eight:EB03-062", "other:FIX-002"] });
    activate(g, "l");
    pick(g, "x");
    if (offers(g).includes("apply")) take(g, "apply");
    expect(life(g, "p1")).toEqual([top(), "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect(shown(g)).toEqual(["seven", "six"]);
    pick(g, "six");
    expect([board(g, "p1"), sorted(trash(g, "p1")), active(g, "p1")]).toEqual([["six"], ["l", "x"], 10]);
  });
  it("may add no Life card", () => {
    const g = set({ mine, hand: ["x:FIX-001", "six:OP12-106"] });
    activate(g, "l");
    pick(g, "x");
    // Refusing must be possible before the card is added.
    expect(life(g, "p1")).toHaveLength(3);
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("may play nobody", () => {
    const g = set({ mine, hand: ["x:FIX-001", "six:OP12-106"] });
    activate(g, "l");
    pick(g, "x");
    if (offers(g).includes("apply")) take(g, "apply");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1"), life(g, "p1").length]).toEqual([[], ["six"], 4]);
  });
  it("cannot be activated with an empty hand", () => {
    const g = set({ mine });
    if (canActivate(g, "l")) {
      activate(g, "l");
      finishYes(g);
    }
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["l"], 3]);
  });
});

describe("EB05-042 Shinobu", () => {
  it("played, draws two and trashes two of any in the hand", () => {
    const g = use({ hand: ["e:EB05-042", "a:FIX-001", "b:FIX-001"] });
    expect(shown(g)).toEqual(["a", "b", top(1), top(2)]);
    expect(canDecline(g)).toBe(false);
    pick(g, "a");
    pick(g, top(2));
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["b", top(1)], ["a", top(2)]]);
  });
  it("with nothing else in hand, trashes the two just drawn", () => {
    const g = use({ hand: ["e:EB05-042"] });
    finishYes(g);
    expect([hand(g, "p1"), trash(g, "p1").length, deck(g, "p1").length]).toEqual([[], 2, 18]);
  });
});

describe("OP05-011 Bartholomew Kuma", () => {
  const E = "e:OP05-011";
  const theirs = ["x:FIX-001", "y:EB01-005", "z:FIX-002"];
  it("played, K.O.s an opposing Character of 2000 power or less", () => {
    const g = use({ hand: [E], mine: ["m:FIX-001"], theirs });
    expect(shown(g)).toEqual(["x"]);
    pick(g, "x");
    expect(board(g, "p2")).toEqual(["y", "z"]);
  });
  it("counts the power of the moment, and may K.O. nobody", () => {
    const g = set({ hand: [E], mine: ["r:OP06-016"], theirs });
    activate(g, "r");
    pick(g, "z");
    play(g, "e");
    expect(shown(g)).toEqual(["x", "z"]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("[Trigger] plays it under a Leader of two colours, with its [On Play]", () => {
    const g = hit("OP05-011", { lead: "OP05-002", theirs });
    trigger(g);
    expect([board(g, "p1"), shown(g)]).toEqual([["t"], ["x"]]);
    const mono = hit("OP05-011");
    if (canTrigger(mono)) trigger(mono);
    expect(board(mono, "p1")).toEqual([]);
  });
});

describe("OP06-016 Raise Max", () => {
  const go = (t: Table = {}) => {
    const g = set({ mine: ["r:OP06-016", "m:FIX-001"], theirs: ["x:EB01-041", "y:FIX-001"], ...t });
    activate(g, "r");
    return g;
  };
  it("going to the bottom of the deck, takes 3000 from an opposing Character for the turn", () => {
    const g = go();
    expect(shown(g)).toEqual(["x", "y"]);
    pick(g, "x");
    expect([board(g, "p1"), g.state.players.p1.deck.at(-1)!.cardNumber, trash(g, "p1")]).toEqual([["m"], "OP06-016", []]);
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([5000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("works rested and on the turn it is played, and can bring the power under 0 without K.O.", () => {
    const g = go({ mine: ["r:OP06-016!*"] });
    pick(g, "y");
    expect([pw(g, "y", "p2"), board(g, "p2")]).toEqual([-1000, ["x", "y"]]);
  });
  it("may choose nobody", () => {
    const g = go();
    decline(g);
    expect([board(g, "p1"), pw(g, "x", "p2")]).toEqual([["m"], 8000]);
  });
});

describe("OP06-043 Aramaki", () => {
  const A = "a:OP06-043";
  const t = { mine: [A, "m:FIX-001", "n:EB02-029"], theirs: ["x:FIX-002", "y:EB02-029"], hand: ["h:FIX-001", "i:FIX-001"] };
  it("can block", () => {
    const g = set({ turn: "p2", mine: [A] });
    attack(g, FOE, ME);
    expect(canBlock(g, "a")).toBe(true);
  });
  it("trashing a card and sinking a Character of cost 2 or less of either side, has 3000 more this turn", () => {
    const g = set(t);
    activate(g, "a");
    pick(g, "h");
    expect(shown(g)).toEqual(["m", "x"]);
    pick(g, "x");
    expect([pw(g, "a"), trash(g, "p1"), board(g, "p2")]).toEqual([11000, ["h"], ["y"]]);
    expect(g.state.players.p2.deck.at(-1)!.cardNumber).toBe("FIX-002");
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(8000);
  });
  it("once per turn", () => {
    const g = set(t);
    activate(g, "a");
    pick(g, "h");
    pick(g, "m");
    expect([board(g, "p1"), canActivate(g, "a")]).toEqual([["a", "n"], false]);
  });
  it("FAQ: not without a Character of cost 2 or less, nor without a card in hand", () => {
    for (const other of [{ ...t, mine: [A], theirs: ["y:EB02-029"] }, { ...t, hand: [] }]) {
      const g = set(other);
      if (canActivate(g, "a")) {
        activate(g, "a");
        finishYes(g);
      }
      expect([pw(g, "a"), trash(g, "p1")]).toEqual([8000, []]);
    }
  });
});

describe("OP06-090 Dr. Hogback", () => {
  const E = "e:OP06-090";
  const bin = ["a:OP06-094", "b:FIX-001", "c:FIX-002", "d:OP06-090", "f:OP14-117"];
  it("sinking two trash cards, takes a card of its type, Events too, except its own name", () => {
    const g = use({ hand: [E], trash: bin });
    yes(g, "b", "c");
    order(g, 1, 0);
    expect(bottom(g, 2)).toEqual(["c", "b"]);
    expect(shown(g)).toEqual(["a", "f"]);
    pick(g, "f");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["f"], ["a", "d"]]);
  });
  it("cannot take a card it has just sunk", () => {
    const g = use({ hand: [E], trash: ["a:OP06-094", "b:FIX-001"] });
    yes(g, "a", "b");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
    expect(shown(g)).toEqual([]);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[], []]);
  });
  it("can be refused, or take nothing after paying", () => {
    const no = use({ hand: [E], trash: bin });
    decline(no);
    expect([trash(no, "p1").length, hand(no, "p1")]).toEqual([5, []]);
    const none = use({ hand: [E], trash: bin });
    yes(none, "b", "c");
    order(none, 0, 1);
    decline(none);
    expect([trash(none, "p1").length, hand(none, "p1")]).toEqual([3, []]);
  });
  it("cannot be paid with one card in the trash", () => {
    const g = use({ hand: [E], trash: ["a:OP06-094"] });
    finishYes(g);
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["a"], []]);
  });
});

describe("OP08-109 Mont Blanc Noland", () => {
  const t = { lead: "OP08-098", hand: ["e:OP08-109"], mine: ["k:OP08-099"] };
  it("beside a Kalgara under a Leader of the type, adds the top deck card to the top of the Life", () => {
    const g = use(t);
    finishYes(g);
    expect(life(g, "p1")).toEqual([top(), "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect(g.state.players.p1.life[0]!.faceUp ?? false).toBe(false);
  });
  it("may add none", () => {
    const g = use(t);
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("does nothing without the Leader's type, or without a Kalgara of one's own", () => {
    for (const change of [{ lead: "OP12-081" }, { mine: ["k:OP06-105"] }, { mine: [], theirs: ["k:OP08-099"] }]) {
      const g = use({ ...t, ...change });
      finishYes(g);
      expect(life(g, "p1")).toHaveLength(3);
    }
  });
});

describe("OP09-013 Yasopp", () => {
  it("played, gives the Leader 1000 until the end of the next opposing turn", () => {
    const g = use({ hand: ["e:OP09-013"], mine: ["m:FIX-001"] });
    expect(shown(g)).toEqual([ME]);
    pick(g, ME);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("may give it to nobody", () => {
    const g = use({ hand: ["e:OP09-013"] });
    decline(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("FAQ: played in the opponent's turn, it lasts until the end of that turn", () => {
    const g = removed("z", KO5, { mine: ["z:ST21-015"], hand: ["y:OP09-013"] });
    pick(g, "y");
    pick(g, ME);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("attacking with a DON!!, takes 1000 from an opposing Character for the turn", () => {
    const g = set({ mine: ["y:OP09-013"], theirs: ["x:FIX-002", "z:FIX-001"], don: { on: { y: 1 } } });
    attack(g, "y", FOE);
    expect(shown(g)).toEqual(["x", "z"]);
    pick(g, "x");
    settle(g);
    expect(pw(g, "x", "p2")).toBe(3000);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("attacking without a DON!!, nothing; with one, may choose nobody", () => {
    const g = set({ mine: ["y:OP09-013"], theirs: ["x:FIX-002"] });
    attack(g, "y", FOE);
    expect(offers(g)).toEqual([]);
    const none = set({ mine: ["y:OP09-013"], theirs: ["x:FIX-002"], don: { on: { y: 1 } } });
    attack(none, "y", FOE);
    decline(none);
    expect(pw(none, "x", "p2")).toBe(4000);
  });
});

describe("OP09-027 Sabo", () => {
  it("attacking, draws with three rested Characters, itself included", () => {
    const g = set({ mine: ["s:OP09-027", "m:FIX-001!", "n:FIX-001!", "o:FIX-001"] });
    attack(g, "s", FOE);
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("does not draw with two; the opponent's do not count", () => {
    const g = set({ mine: ["s:OP09-027", "m:FIX-001!", "o:FIX-001"], theirs: ["x:FIX-001!"] });
    attack(g, "s", FOE);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("draws once per turn: set active and attacking again, no more", () => {
    const g = set({
      lead: "ST12-001",
      mine: ["s:OP09-027", "m:FIX-001!", "n:FIX-001!", "o:FIX-002!"],
      don: { leader: 1 },
    });
    strike(g, "s", FOE);
    settle(g);
    expect(hand(g, "p1")).toEqual([top()]);
    attack(g, ME, FOE);
    yes(g, "o", "s");
    settle(g);
    expect(isRested(g, "p1", "s")).toBe(false);
    const before = hand(g, "p1").length;
    attack(g, "s", FOE);
    expect(g.state.players.p1.board.filter((c) => c.rested)).toHaveLength(3);
    expect(hand(g, "p1")).toHaveLength(before);
  });
});

describe("OP09-031 Donquixote Doflamingo", () => {
  const end = (...mine: string[]) => {
    const g = set({ mine });
    g.pass();
    finishYes(g);
    return g;
  };
  it("can block when active, not when rested", () => {
    for (const [spec, can] of [["k:OP09-031", true], ["k:OP09-031!", false]] as const) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "k")).toBe(can);
    }
  });
  it("stands up at the end of its turn with two rested Characters, itself included, and can then block", () => {
    const g = end("k:OP09-031!", "m:FIX-001!");
    expect([isRested(g, "p1", "k"), isRested(g, "p1", "m")]).toEqual([false, true]);
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("stays rested when it is the only one", () => {
    expect(isRested(end("k:OP09-031!", "m:FIX-001"), "p1", "k")).toBe(true);
  });
  it("FAQ: of two alone on the field only one stands up", () => {
    const g = end("k:OP09-031!", "m:OP09-031!");
    expect(["k", "m"].filter((id) => !isRested(g, "p1", id))).toHaveLength(1);
  });
});

describe("OP09-112 Belo Betty", () => {
  it("played, draws with 2 Life cards, not with 3", () => {
    expect(hand(use({ hand: ["e:OP09-112"], life: 2 }), "p1")).toEqual([top()]);
    expect(hand(use({ hand: ["e:OP09-112"], life: 3 }), "p1")).toEqual([]);
  });
  it("FAQ: [Trigger] plays it with 5 Life cards in all, itself not counted, then it draws", () => {
    const g = hit("OP09-112", { lead: "OP07-001" });
    trigger(g);
    expect([life(g, "p1").length, life(g, "p2").length, board(g, "p1")]).toEqual([2, 3, ["t"]]);
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("[Trigger] does not play it with 6, or under another Leader", () => {
    for (const t of [{ lead: "OP07-001", foeLife: 4 }, {}]) {
      const g = hit("OP09-112", t);
      if (canTrigger(g)) trigger(g);
      expect(board(g, "p1")).toEqual([]);
    }
  });
});

describe("OP11-071 Charlotte Perospero", () => {
  const go = (n: number, t: Table = {}) => {
    const g = set({ mine: ["p:OP11-071"], hand: ["h:FIX-001", "i:FIX-001"], foeTop: ["r:FIX-002"], don: { active: 2 }, ...t });
    activate(g, "p");
    pick(g, "h");
    take(g, `cost-${n}`);
    return g;
  };
  it("naming the cost of the opponent's top card, draws one and adds an active DON!!", () => {
    const g = go(2);
    howMany(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["i", top()], ["h"]]);
    expect([active(g, "p1"), rested(g, "p1"), deck(g, "p2")[0]]).toEqual([3, 0, "r"]);
  });
  it("an Event has a cost too", () => {
    const g = go(7, { foeTop: ["r:OP15-056"] });
    expect(hand(g, "p1")).toHaveLength(2);
  });
  it("naming another cost, gets nothing and has spent the turn's use", () => {
    const g = go(3);
    expect([offers(g), hand(g, "p1"), don(g), canActivate(g, "p")]).toEqual([[], ["i"], 2, false]);
  });
  it("may add no DON!!, and draws also when the DON!! deck is empty", () => {
    const g = go(2);
    decline(g);
    expect([hand(g, "p1").length, don(g)]).toEqual([2, 2]);
    const full = go(2, { don: { active: 10 } });
    howMany(full);
    expect([hand(full, "p1").length, don(full)]).toEqual([2, 10]);
  });
  it("cannot be activated with an empty hand", () => {
    const g = set({ mine: ["p:OP11-071"], hand: [] });
    if (canActivate(g, "p")) {
      activate(g, "p");
      finishYes(g);
    }
    expect([hand(g, "p1"), don(g)]).toEqual([[], 10]);
  });
});
