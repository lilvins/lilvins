// Referee tests, group G28: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canDecline, canPlay, canTrigger, cards, choose, counterEvent, defense, deck, decline, dons, finish, hand, isRested, life, noDefense, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
/** p2's turn: p2 removes a card of p1 with the Event "ko" of its hand. */
const KO5 = "ko:OP18-115"; // K.O., cost 5 or less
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
/** Plays a card and pays its optional cost with these cards. */
const pay = (g: Game, id: string, ...cost: string[]) => {
  play(g, id);
  accept(g);
  choose(g, ...cost);
};
/** The Character attacks a Leader and the damage is dealt: can the Life card use its [Trigger]? */
const banishes = (g: Game, attacker: string) => {
  strike(g, attacker, FOE);
  return !canTrigger(g) && trash(g, "p2").includes("t") && !hand(g, "p2").includes("t");
};
const HIT = ["t:EB02-030"]; // [Trigger]: draw 1

describe("OP09-091 Vasco Shot", () => {
  it("takes an attack on the Leader upon itself", () => {
    const g = set({ turn: "p2", mine: ["v:OP09-091"] });
    attack(g, FOE, ME);
    block(g, "v");
    noDefense(g);
    expect(trash(g, "p1")).toEqual(["v"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("cannot when rested", () => {
    const g = set({ turn: "p2", mine: ["v:OP09-091!"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "v")).toBe(false);
  });
});

describe("OP10-043 Moocy", () => {
  const D = "OP10-042";
  it("rests the Leader to give a Luffy Character Banish", () => {
    const g = set({ lead: D, hand: ["m:OP10-043"], mine: ["l:P-022", `x:${C4}`], theirs: ["f:P-022"], foeLife: HIT });
    play(g, "m");
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, ME);
    expect(targets(g)).toEqual(["l"]);
    take(g, "l");
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(banishes(g, "l")).toBe(true);
  });
  it("can rest a Stage instead", () => {
    const g = set({ lead: D, stage: "OP04-096", hand: ["m:OP10-043"], mine: ["l:P-022"] });
    pay(g, "m", "stage", "l");
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(false);
  });
  it("rests nothing when refused", () => {
    const g = set({ lead: D, hand: ["m:OP10-043"], mine: ["l:P-022"], foeLife: HIT });
    play(g, "m");
    decline(g);
    expect(g.state.players.p1.leaderRested).toBe(false);
    expect(banishes(g, "l")).toBe(false);
  });
  it("cannot rest a Leader or Stage of another type, or a rested one", () => {
    for (const t of [{ stage: "OP06-117" }, { lead: D, tired: true }]) {
      const g = set({ ...t, hand: ["m:OP10-043"], mine: ["l:P-022"], foeLife: HIT });
      play(g, "m");
      expect(offers(g)).toEqual([]);
      expect(banishes(g, "l")).toBe(false);
    }
  });
  it("gives Banish for this turn only", () => {
    const g = set({ lead: D, hand: ["m:OP10-043"], mine: ["l:P-022"], foeLife: HIT });
    pay(g, "m", ME, "l");
    untilTurn(g, 13);
    expect(banishes(g, "l")).toBe(false);
  });
});

describe("OP10-083 Kouzuki Momonosuke", () => {
  const D = "OP10-042";
  it("rests itself and the Leader to take 2 cost off an opposing Character this turn", () => {
    const g = set({ lead: D, mine: ["m:OP10-083*", `x:${C4}`], theirs: [`a:${C6}`, `b:${C5}`] });
    activate(g, "m");
    accept(g);
    choose(g, ME, "a");
    expect(isRested(g, "p1", "m")).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect([cost(g.state, "p2", "a"), cost(g.state, "p2", "b")]).toEqual([4, 5]);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "a")).toBe(6);
  });
  it("only aims at opposing Characters, and may choose nobody", () => {
    const g = set({ lead: D, mine: ["m:OP10-083", `x:${C4}`], theirs: [`a:${C6}`, `b:${C5}`] });
    activate(g, "m");
    accept(g);
    choose(g, ME);
    expect(targets(g)).toEqual(["a", "b"]);
    decline(g);
    expect(isRested(g, "p1", "m")).toBe(true);
    expect(cost(g.state, "p2", "a")).toBe(6);
  });
  it("can rest a Stage of the type under any Leader", () => {
    const g = set({ stage: "OP04-096", mine: ["m:OP10-083"], theirs: [`a:${C6}`] });
    activate(g, "m");
    accept(g);
    choose(g, "stage", "a");
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(false);
    expect(cost(g.state, "p2", "a")).toBe(4);
  });
  it("cannot be used when a part of the cost is missing", () => {
    const theirs = [`a:${C6}`];
    expect(canActivate(set({ lead: D, mine: ["m:OP10-083!"], theirs }), "m")).toBe(false);
    expect(canActivate(set({ lead: D, tired: true, mine: ["m:OP10-083"], theirs }), "m")).toBe(false);
    expect(canActivate(set({ stage: "OP06-117", mine: ["m:OP10-083"], theirs }), "m")).toBe(false);
  });
});

describe("OP10-116 Damned Punk", () => {
  const theirs = [`a:${C5}`, `b:${C6}`];
  it("looks at its own top Life card and can put it last, then K.O.s cost 5", () => {
    const g = set({ hand: ["e:OP10-116"], theirs, life: ["t:FIX-002"] });
    play(g, "e");
    expect(offers(g)).toEqual(expect.arrayContaining(["own-life", "opponent-life", "skip"]));
    take(g, "own-life");
    take(g, "bottom");
    expect(life(g, "p1").at(-1)).toBe("t");
    expect(life(g, "p1")).toHaveLength(3);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("can do it to the opponent's Life, or leave the card on top", () => {
    const run = (side: string) => {
      const g = set({ hand: ["e:OP10-116"], theirs, foeLife: ["t:FIX-002"] });
      play(g, "e");
      take(g, "opponent-life");
      take(g, side);
      decline(g);
      expect(board(g, "p2")).toEqual(["a", "b"]);
      return life(g, "p2").indexOf("t");
    };
    expect([run("bottom"), run("top")]).toEqual([2, 0]);
  });
  it("still K.O.s when no card is looked at, or there is none", () => {
    const g = set({ hand: ["e:OP10-116"], theirs });
    play(g, "e");
    take(g, "skip");
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    const h = set({ hand: ["e:OP10-116"], theirs, life: 0, foeLife: 0 });
    play(h, "e");
    if (offers(h).includes("skip")) take(h, "skip");
    choose(h, "a");
    expect(trash(h, "p2")).toEqual(["a"]);
  });
  it("keeps a face-up card face-up", () => {
    const g = set({ hand: ["e:OP10-116"], theirs, life: ["t:FIX-002^"] });
    play(g, "e");
    take(g, "own-life");
    take(g, "bottom");
    expect(life(g, "p1").at(-1)).toBe("t");
    expect(faceUp(g)).toEqual([false, false, true]);
  });
  it("[Trigger] draws two and trashes one", () => {
    const g = hit("OP10-116", { hand: ["h:FIX-001"] });
    trigger(g);
    expect(targets(g)).toEqual(["h", top(1), top(2)].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(trash(g, "p1").sort()).toEqual(["h", "t"]);
  });
});

describe("OP10-117 ROOM", () => {
  const fight = (t: Table = {}) => {
    const g = set({ turn: "p2", life: 1, hand: ["e:OP10-117"], mine: [`a:${C5}!`, `b:${C6}!`, `c:${base}!`], ...t });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("with one Life card gives 3000 and stands up a Character of cost 5 or less", () => {
    const g = fight();
    expect(targets(g)).toEqual([ME, "a", "b", "c"].sort());
    take(g, ME);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(defense(g)).toBe(8000);
    expect(isRested(g, "p1", "a")).toBe(false);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    expect(life(g, "p1")).toHaveLength(1);
  });
  it("may choose nobody for either part", () => {
    const g = fight();
    decline(g);
    expect(targets(g)).toEqual(["a", "c"]);
    decline(g);
    expect(defense(g)).toBe(5000);
    expect(isRested(g, "p1", "a")).toBe(true);
  });
  it("does nothing at all with two Life cards", () => {
    const g = fight({ life: 2 });
    finishYes(g);
    expect(defense(g)).toBe(5000);
    expect(["a", "b", "c"].every((i) => isRested(g, "p1", i))).toBe(true);
  });
  it("[Trigger] draws one", () => {
    const g = hit("OP10-117");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top()]);
  });
});

describe("OP11-049 Carrot", () => {
  it("puts the top three back on top in the order it likes", () => {
    const g = set({ hand: ["c:OP11-049"] });
    play(g, "c");
    arrange(g, "top", 1, 0, 2); // the last one placed ends on top
    expect(deck(g, "p1").slice(0, 4)).toEqual([top(3), top(1), top(2), top(4)]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("or all three at the bottom", () => {
    const g = set({ hand: ["c:OP11-049"] });
    play(g, "c");
    arrange(g, "bottom", 1, 2, 0);
    expect(deck(g, "p1")[0]).toBe(top(4));
    expect(deck(g, "p1").slice(-3)).toEqual([top(2), top(3), top(1)]);
  });
  it("trashes itself, even rested, to give the Leader 1000 for the battle", () => {
    const g = set({ turn: "p2", mine: ["c:OP11-049!", `x:${base}`] });
    attack(g, FOE, ME);
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(targets(g).filter((o) => o !== ME)).toEqual([]);
    choose(g, ME);
    expect(trash(g, "p1")).toEqual(["c"]);
    expect(defense(g)).toBe(6000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
  });
  it("stays when refused", () => {
    const g = set({ turn: "p2", mine: ["c:OP11-049"] });
    attack(g, FOE, ME);
    decline(g);
    expect(board(g, "p1")).toEqual(["c"]);
    expect(defense(g)).toBe(5000);
  });
  it("cannot answer once the attacker's effect has removed it", () => {
    const g = set({ turn: "p2", mine: ["c:OP11-049"], theirs: ["j:PRB02-007"] });
    attack(g, "j", ME);
    expect(g.player).toBe("p2");
    take(g, "c");
    expect(deck(g, "p1").at(-1)).toBe("c");
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(5000);
  });
  it("does nothing when its own side attacks", () => {
    const g = set({ mine: ["c:OP11-049"] });
    attack(g, ME, FOE);
    expect(g.player).toBe("p2");
    expect(offers(g)).toEqual([]);
  });
});

describe("OP11-102 Camie", () => {
  const event = (t: Table = {}) => {
    const g = set({ mine: ["c:OP11-102"], foeHand: [`e:${GUARD}`, `f:${GUARD}`], ...t });
    attack(g, ME, FOE);
    toCounter(g);
    counterEvent(g, "e");
    if (offers(g).includes(FOE)) take(g, FOE);
    return g;
  };
  const lives2 = (g: Game) => [life(g, "p1").length, life(g, "p2").length];
  it("answers an opposing Event by trashing the top Life card of each side", () => {
    const g = event({ life: ["m:FIX-002"], foeLife: ["o:FIX-002", "o2:FIX-001", "."] });
    expect(g.player).toBe("p1");
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(lives2(g)).toEqual([2, 1]);
    expect(trash(g, "p1")).toEqual(["m"]);
    expect(trash(g, "p2")).toContain("o");
  });
  it("can be refused", () => {
    const g = event();
    decline(g);
    expect(lives2(g)).toEqual([3, 3]);
  });
  it("trashes nothing when the opponent has one Life card", () => {
    const g = event({ foeLife: 1 });
    if (g.player === "p1") finishYes(g);
    expect(lives2(g)).toEqual([3, 1]);
  });
  it("works once in a turn", () => {
    const g = event();
    accept(g);
    counterEvent(g, "f");
    choose(g, FOE);
    if (g.player === "p1") finishYes(g);
    expect(lives2(g)).toEqual([2, 2]);
  });
  it("answers a [Trigger], whose card has already left the Life", () => {
    const run = (n: string[]) => {
      const g = set({ mine: ["c:OP11-102"], foeLife: n });
      strike(g, ME, FOE);
      trigger(g);
      if (g.player === "p1") finishYes(g);
      return lives2(g);
    };
    expect(run(HIT)).toEqual([2, 1]);
    expect(run([...HIT, "x:FIX-001", "."])).toEqual([3, 1]);
  });
  it("counts a Life card that the [Trigger] added", () => {
    const g = set({ mine: ["c:OP11-102"], foeLife: ["t:OP05-115", "x:FIX-001", "."], foeHand: ["a:FIX-001", "b:FIX-001"] });
    strike(g, ME, FOE);
    trigger(g);
    for (let i = 0; i < 8 && offers(g).length > 0; i += 1) finishYes(g);
    expect(trash(g, "p2")).toEqual(expect.arrayContaining(["a", "b", "p2-deck-1"]));
    expect(lives2(g)).toEqual([2, 1]);
  });
  it("goes before the opposing Leader's own effect", () => {
    const g = set({ mine: ["c:OP11-102"], foe: "OP05-098", foeLife: ["t:OP06-115", "."], foeHand: ["a:FIX-001", "b:FIX-001", "d:FIX-001"] });
    strike(g, ME, FOE);
    trigger(g);
    for (let i = 0; i < 10 && offers(g).length > 0; i += 1) finishYes(g);
    expect(lives2(g)).toEqual([3, 2]);
    expect(hand(g, "p2")).toHaveLength(1);
  });
  it("does nothing when the Event K.O.s it, in the opponent's turn, or for its own Event", () => {
    const g = event({ foeHand: ["e:EB01-010"] });
    choose(g, "c");
    finish(g);
    expect(trash(g, "p1")).toEqual(["c"]);
    expect(lives2(g)).toEqual([3, 3]);
    const h = set({ turn: "p2", mine: ["c:OP11-102"], foeHand: ["e:EB05-009"] });
    play(h, "e");
    expect(h.player).toBe("p2");
    expect(lives2(h)).toEqual([3, 3]);
    const o = set({ mine: ["c:OP11-102"], hand: ["e:EB05-009"] });
    play(o, "e");
    expect(offers(o)).toEqual([]);
    expect(lives2(o)).toEqual([3, 3]);
  });
});

describe("OP12-012 Buggy", () => {
  const mine = ["r:OP12-010", "f:EB01-041", "b:OP13-072", `x:${C4}`];
  it("gives Blocker to a Character of the crew, Former included, not to a Buggy", () => {
    const g = set({ hand: ["n:OP12-012"], mine });
    play(g, "n");
    expect(targets(g)).toEqual(["f", "r"]);
    take(g, "f");
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(["r", "f", "b", "n", "x"].map((i) => canBlock(g, i))).toEqual([false, true, false, false, false]);
  });
  it("lasts for one opposing turn", () => {
    const g = set({ hand: ["n:OP12-012"], mine });
    play(g, "n");
    take(g, "r");
    untilTurn(g, 14);
    attack(g, FOE, ME);
    expect(canBlock(g, "r")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = set({ hand: ["n:OP12-012"], mine });
    play(g, "n");
    decline(g);
    untilTurn(g, 12);
    attack(g, FOE, ME);
    expect(canBlock(g, "r")).toBe(false);
  });
});

describe("OP12-048 Donquixote Rosinante", () => {
  const run = (target: string, t: Table = {}, event = KO5) => {
    const g = set({ turn: "p2", mine: ["r:OP12-048", "v:OP12-052", "w:EB02-034", "z:OP09-049"], hand: ["h:FIX-001"], foeHand: [event], ...t });
    hitBy(g, target);
    return g;
  };
  it("rests and trashes a card to keep a blue Navy Character from a K.O. or a return", () => {
    for (const event of [KO5, BOUNCE6, "ko:OP11-061"]) {
      const g = run("v", {}, event);
      expect(g.player).toBe("p1");
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      choose(g, "h");
      expect(board(g, "p1")).toContain("v");
      expect(isRested(g, "p1", "r")).toBe(true);
      expect(trash(g, "p1")).toEqual(["h"]);
    }
  });
  it("can be refused", () => {
    const g = run("v");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["v"]);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(isRested(g, "p1", "r")).toBe(false);
  });
  it("saves itself too", () => {
    const g = run("r");
    replaceIt(g);
    choose(g, "h");
    expect(board(g, "p1")).toContain("r");
    expect(isRested(g, "p1", "r")).toBe(true);
  });
  it("does not save a Navy of another colour or a blue Character of another type", () => {
    for (const id of ["w", "z"]) {
      const g = run(id);
      expect(mayReplace(g)).toBe(false);
      expect(trash(g, "p1")).toEqual([id]);
    }
  });
  it("cannot when rested or without a card in hand", () => {
    for (const t of [{ mine: ["r:OP12-048!", "v:OP06-049"] }, { hand: [] }]) {
      const g = run("v", t);
      expect(mayReplace(g)).toBe(false);
      expect(trash(g, "p1")).toEqual(["v"]);
    }
  });
  it("does nothing in its own turn or in battle", () => {
    const g = set({ mine: ["r:OP12-048", "v:OP12-052"], hand: ["h:FIX-001"], foeLife: [`t:${KO4}`] });
    strike(g, ME, FOE);
    triggerTargets(g);
    triggerOn(g, "v");
    expect(trash(g, "p1")).toEqual(["v"]);
    const b = set({ turn: "p2", mine: ["r:OP12-048", "v:OP12-052!"], hand: ["h:FIX-001"], theirs: [`a:${C5}`] });
    beat(b, "a", "v");
    expect(trash(b, "p1")).toEqual(["v"]);
  });
});

describe("OP12-072 Zeff", () => {
  const S = "PRB01-001";
  const sugar = (t: Table = {}) => {
    const g = set({ lead: S, mine: ["z:OP12-072*", `y:${C4}*`], hand: ["s:EB05-034"], ...t });
    expect(canAttack(g, "z")).toBe(false);
    play(g, "s");
    accept(g);
    finishYes(g);
    return g;
  };
  it("can attack at once after a DON!! goes back under Sanji", () => {
    const g = sugar();
    expect(don(g)).toBe(8);
    expect([canAttack(g, "z"), canAttack(g, "y")]).toEqual([true, false]);
  });
  it("cannot under another Leader", () => {
    expect(canAttack(sugar({ lead: "OP05-041" }), "z")).toBe(false);
  });
  it("does not when the DON!! went back before it came", () => {
    const g = sugar({ hand: ["s:EB05-034", "n:OP12-072"] });
    play(g, "n");
    expect(canAttack(g, "n")).toBe(false);
  });
  it("does it also when an opposing effect sends the DON!! back", () => {
    const g = set({ lead: S, mine: ["z:OP12-072*"], theirs: ["p:OP14-065!"] });
    beat(g, ME, "p");
    finishYes(g);
    expect(don(g)).toBe(9);
    expect(canAttack(g, "z")).toBe(true);
  });
  it("does not for a DON!! of the opponent", () => {
    const g = set({ lead: S, mine: ["z:OP12-072*"], foe: "OP12-041", foeHand: ["e:EB05-039"] });
    attack(g, ME, FOE);
    toCounter(g);
    counterEvent(g, "e");
    finishYes(g);
    settle(g);
    expect(don(g, "p2")).toBe(9);
    expect(canAttack(g, "z")).toBe(false);
  });
});

describe("OP13-058 Phoenix Pyreapple", () => {
  const theirs = [`a:${P3}`, `b:${C2}`];
  it("rests one more DON!! to put a 3000 power Character under the deck", () => {
    const g = set({ hand: ["e:OP13-058"], theirs, mine: [`m:${base}`], don: { active: 2 } });
    play(g, "e");
    accept(g);
    expect(active(g, "p1")).toBe(0);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(deck(g, "p2").at(-1)).toBe("a");
    expect(board(g, "p2")).toEqual(["b"]);
  });
  it("moves nobody when refused or when no DON!! is left", () => {
    const g = set({ hand: ["e:OP13-058"], theirs, don: { active: 2 } });
    play(g, "e");
    decline(g);
    expect(active(g, "p1")).toBe(1);
    expect(board(g, "p2")).toEqual(["a", "b"]);
    const h = set({ hand: ["e:OP13-058"], theirs, don: { active: 1, rested: 3 } });
    if (canPlay(h, "e")) play(h, "e");
    expect(offers(h)).toEqual([]);
    expect(board(h, "p2")).toEqual(["a", "b"]);
  });
  it("as a Counter gives the Leader 3000 for the battle, with one DON!!", () => {
    const g = set({ turn: "p2", hand: ["e:OP13-058"], don: { active: 1 } });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP13-060 Amatsuki Toki", () => {
  const run = (target: string, event = KO5, mine = ["t:OP13-060!", "r:OP13-062", "f:OP12-003", `x:${C4}`]) => {
    const g = set({ turn: "p2", mine, foeHand: [event] });
    hitBy(g, target);
    return g;
  };
  it("goes to the trash for a crew member, Former included", () => {
    for (const id of ["r", "f"]) {
      const g = run(id);
      replaceIt(g);
      expect(trash(g, "p1")).toEqual(["t"]);
      expect(board(g, "p1")).toContain(id);
    }
  });
  it("can be refused", () => {
    const g = run("r");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["r"]);
    expect(board(g, "p1")).toContain("t");
  });
  it("can replace its own K.O.", () => {
    const g = run("t");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
  it("saves nobody of another type, nor from a return to the hand", () => {
    const g = run("x");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["x"]);
    const h = run("r", BOUNCE6);
    expect(mayReplace(h)).toBe(false);
    expect(hand(h, "p1")).toEqual(["r"]);
  });
  it("saves nobody in battle, but does in its own turn", () => {
    const b = set({ turn: "p2", mine: ["t:OP13-060", "r:OP12-004!"] });
    beat(b, FOE, "r");
    expect(trash(b, "p1")).toEqual(["r"]);
    const g = set({ mine: ["t:OP13-060", "r:OP12-004"], foeLife: [`t4:${KO4}`] });
    strike(g, ME, FOE);
    triggerTargets(g);
    triggerOn(g, "r");
    replaceIt(g);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP13-095 Saint Rosward", () => {
  const theirs = ["a:FIX-001", `b:${C3}`, `c:${C4}`, `d:${C2}`];
  it("trashes a card to K.O. two Characters of base cost 3 or less", () => {
    const g = set({ hand: ["r:OP13-095", "h:FIX-001"], mine: ["s:OP13-085"], theirs });
    play(g, "r");
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "h");
    expect(targets(g)).toEqual(["a", "b", "d"]);
    choose(g, "a", "b");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(board(g, "p2")).toEqual(["c", "d"]);
  });
  it("may take fewer, and nothing when refused", () => {
    const g = set({ hand: ["r:OP13-095", "h:FIX-001"], theirs });
    pay(g, "r", "h", "b");
    decline(g);
    expect(trash(g, "p2")).toEqual(["b"]);
    const h = set({ hand: ["r:OP13-095", "h:FIX-001"], theirs });
    play(h, "r");
    decline(h);
    expect(hand(h, "p1")).toEqual(["h"]);
    expect(board(h, "p2")).toHaveLength(4);
  });
  it("K.O.s nobody next to a Character of another type, or without a card to trash", () => {
    const g = set({ hand: ["r:OP13-095", "h:FIX-001"], mine: ["s:OP13-085", "x:FIX-001"], theirs });
    play(g, "r");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(4);
    const h = set({ hand: ["r:OP13-095"], theirs });
    play(h, "r");
    expect(offers(h)).toEqual([]);
    expect(board(h, "p2")).toHaveLength(4);
  });
  it("looks at the base cost, not at the cost of the moment", () => {
    const g = set({ foe: "OP10-042", hand: ["r:OP13-095", "h:FIX-001"], mine: ["s:OP05-084"], theirs: ["u:OP15-051", `c:${C4}`, "a:FIX-001"] });
    expect(cost(g.state, "p2", "c")).toBeLessThan(3);
    pay(g, "r", "h");
    expect(targets(g)).toEqual(["a", "u"]);
    const k = set({ foe: "OP10-042", hand: ["r:OP13-095", "h:FIX-001"], theirs: ["u:OP15-051", "a:FIX-001"] });
    expect(cost(k.state, "p2", "u")).toBe(4);
    pay(k, "r", "h");
    expect(targets(k)).toEqual(["a", "u"]);
  });
});

describe("OP13-112 Vegapunk", () => {
  const blocks = (split: Dons, foeDon: Dons = { active: 5 }) => {
    const g = set({ turn: "p2", mine: ["v:OP13-112", `x:${base}`], don: split, foeDon });
    attack(g, FOE, ME);
    return canBlock(g, "v");
  };
  it("blocks with two DON!! given in all, wherever they are", () => {
    expect(blocks({ active: 3, leader: 2 })).toBe(true);
    expect(blocks({ leader: 1, on: { x: 1 } })).toBe(true);
    expect(blocks({ on: { v: 2 } })).toBe(true);
    expect(blocks({ on: { x: 3 } })).toBe(true);
  });
  it("does not with one, nor for DON!! that are not given or are the opponent's", () => {
    expect(blocks({ active: 5, rested: 4, leader: 1 })).toBe(false);
    expect(blocks({ active: 5, rested: 5 })).toBe(false);
    expect(blocks({ active: 5 }, { active: 2, leader: 3 })).toBe(false);
  });
});

describe("OP13-117 Gum-Gum Dawn Stamp", () => {
  const theirs = [`a:${C6}`, `b:${C7}`];
  it("turns the top Life card up to K.O. a Character of base cost 6", () => {
    const g = set({ hand: ["e:OP13-117"], theirs });
    play(g, "e");
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "p1-life-1");
    expect(faceUp(g)).toEqual([true, false, false]);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("counts the base cost even when the cost is raised", () => {
    const g = set({ foe: "OP10-042", hand: ["e:OP13-117"], theirs: ["u:OP12-088", `b:${C7}`] });
    expect(cost(g.state, "p2", "u")).toBe(7);
    play(g, "e");
    finishYes(g);
    expect(trash(g, "p2")).toEqual(["u"]);
  });
  it("does nothing when refused", () => {
    const g = set({ hand: ["e:OP13-117"], theirs });
    play(g, "e");
    decline(g);
    expect(faceUp(g)).toEqual([false, false, false]);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("cannot pay with a top card already face-up or without Life", () => {
    for (const life of [["t:FIX-001^"], 0]) {
      const g = set({ hand: ["e:OP13-117"], theirs, life });
      if (canPlay(g, "e")) play(g, "e");
      expect(offers(g)).toEqual([]);
      expect(board(g, "p2")).toEqual(["a", "b"]);
    }
  });
  it("[Trigger] draws one", () => {
    const g = hit("OP13-117");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top()]);
  });
});

describe("OP14-065 Senor Pink", () => {
  it("K.O.'d by an effect, makes the opponent choose a DON!! to send back", () => {
    const g = set({ turn: "p2", mine: ["s:OP14-065"], foeHand: [KO5], foeDon: { active: 8, leader: 1 } });
    hitBy(g, "s");
    expect(g.player).toBe("p2");
    expect(canDecline(g)).toBe(false);
    expect(offers(g)).toHaveLength(3);
    take(g, offers(g).find((o) => o.endsWith("active"))!);
    expect([don(g, "p2"), active(g, "p2"), rested(g, "p2")]).toEqual([8, 3, 4]);
    expect(g.state.players.p2.donDeck).toHaveLength(2);
    expect(don(g)).toBe(10);
  });
  it("does it in battle too", () => {
    const g = set({ turn: "p2", mine: ["s:OP14-065!"] });
    beat(g, FOE, "s");
    finishYes(g);
    expect(don(g, "p2")).toBe(9);
  });
  it("does nothing when it goes back to the hand", () => {
    const g = set({ turn: "p2", mine: ["s:OP14-065"], foeHand: [BOUNCE6] });
    hitBy(g, "s");
    expect(offers(g)).toEqual([]);
    expect(don(g, "p2")).toBe(10);
  });
});

describe("OP14-106 Salome", () => {
  it("blocks, unless rested", () => {
    const g = set({ turn: "p2", mine: ["s:OP14-106", "r:OP14-106!"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "s"), canBlock(g, "r")]).toEqual([true, false]);
  });
  it("[Trigger] enters play for free", () => {
    const g = hit("OP14-106", { don: { rested: 2 } });
    trigger(g);
    expect(cardsOnField(g)).toEqual(["OP14-106"]);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("goes to the hand when the [Trigger] is not used", () => {
    const g = hit("OP14-106");
    settle(g);
    expect(hand(g, "p1")).toEqual(["t"]);
  });
});

describe("OP16-068 Trafalgar Law", () => {
  const DQ = "OP14-060";
  it("adds an active DON!!", () => {
    const g = set({ hand: ["l:OP16-068"], don: { active: 5 } });
    play(g, "l");
    mostDon(g);
    expect([don(g), active(g, "p1"), rested(g, "p1")]).toEqual([6, 2, 4]);
  });
  it("may add none", () => {
    const g = set({ hand: ["l:OP16-068"], don: { active: 5 } });
    play(g, "l");
    decline(g);
    expect([don(g), active(g, "p1")]).toEqual([5, 1]);
  });
  it("adds none when the DON!! deck is empty", () => {
    const g = set({ hand: ["l:OP16-068"] });
    play(g, "l");
    finishYes(g);
    expect([don(g), active(g, "p1")]).toEqual([10, 6]);
  });
  it("attacking under the right Leader gains 3000 for the turn", () => {
    const g = set({ lead: DQ, mine: ["l:OP16-068"] });
    expect(pw(g, "l")).toBe(3000);
    attack(g, "l", FOE);
    expect(pw(g, "l")).toBe(6000);
    settle(g);
    expect(life(g, "p2")).toHaveLength(2);
    expect(pw(g, "l")).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, "l")).toBe(3000);
  });
  it("gains nothing under another Leader, or when the Leader attacks", () => {
    const g = set({ mine: ["l:OP16-068"] });
    attack(g, "l", FOE);
    expect(pw(g, "l")).toBe(3000);
    const h = set({ lead: DQ, mine: ["l:OP16-068"] });
    attack(h, ME, FOE);
    expect(pw(h, "l")).toBe(3000);
  });
});

describe("OP16-072 Hannyabal", () => {
  const tops = ["a:EB01-032", "b:EB01-028", "c:FIX-001", "d:FIX-002", "e:EB05-025", "z:EB02-038"];
  it("takes one card of the type among five, the rest going last", () => {
    const g = set({ hand: ["n:OP16-072"], top: tops });
    play(g, "n");
    expect(tails(g).filter((o) => o !== "done" && o !== "skip")).toEqual(["a", "b", "e"]);
    pick(g, "b");
    finish(g);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("z");
    expect(sorted(deck(g, "p1").slice(-4))).toEqual(["a", "c", "d", "e"]);
  });
  it("lets the player choose the order", () => {
    const g = set({ hand: ["n:OP16-072"], top: tops });
    play(g, "n");
    pick(g, "b");
    order(g, 3, 1, 0, 2);
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "c", "a", "d"]);
  });
  it("may take none", () => {
    const g = set({ hand: ["n:OP16-072"], top: tops });
    play(g, "n");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("z");
  });
});

describe("OP17-012 Blenheim", () => {
  const cardsInHand = ["a:ST15-004", "b:EB01-005", "c:ST22-008", "d:FIX-001"];
  it("K.O.'d as a blocker, plays a cost 1 card of the crew or its Allies", () => {
    const g = set({ turn: "p2", mine: ["n:OP17-012"], hand: cardsInHand, don: { rested: 1 } });
    attack(g, FOE, ME);
    block(g, "n");
    noDefense(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(board(g, "p1")).toHaveLength(1);
    expect(cardsOnField(g)).toEqual(["EB01-005"]);
    expect(rested(g, "p1")).toBe(1);
  });
  it("K.O.'d by an effect too, and may play nobody", () => {
    const g = set({ turn: "p2", mine: ["n:OP17-012"], hand: cardsInHand, foeHand: [KO5] });
    hitBy(g, "n");
    expect(targets(g)).toEqual(["a", "b"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(4);
  });
  it("plays nobody when it goes back to the hand", () => {
    const g = set({ turn: "p2", mine: ["n:OP17-012"], hand: cardsInHand, foeHand: [BOUNCE6] });
    hitBy(g, "n");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("cannot block when rested", () => {
    const g = set({ turn: "p2", mine: ["n:OP17-012!"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "n")).toBe(false);
  });
});

describe("OP17-024 Howling Gab", () => {
  it("trashes the Life card it takes", () => {
    expect(banishes(set({ mine: ["g:OP17-024"], foeLife: HIT }), "g")).toBe(true);
  });
  it("rests an opposing Character of any cost", () => {
    const g = set({ hand: ["g:OP17-024"], mine: [`m:${base}`], theirs: [`a:${P10}`, `b:${base}`] });
    play(g, "g");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
  });
  it("may rest nobody", () => {
    const g = set({ hand: ["g:OP17-024"], theirs: [`a:${P10}`] });
    play(g, "g");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
});

describe("OP17-053 Barbell", () => {
  it("K.O.'d, makes the opponent put two cards of their choice under the deck", () => {
    const g = set({ turn: "p2", mine: ["b:OP17-053"], hand: ["m:FIX-001"], foeHand: [KO5, "x:FIX-001", "y:FIX-002", "z:P-041"] });
    hitBy(g, "b");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["x", "y", "z"]);
    expect(canDecline(g)).toBe(false);
    choose(g, "z", "x");
    finish(g);
    expect(hand(g, "p2")).toEqual(["y"]);
    expect(sorted(deck(g, "p2").slice(-2))).toEqual(["x", "z"]);
    expect(hand(g, "p1")).toEqual(["m"]);
  });
  it("takes the only card there is, and in battle too", () => {
    const g = set({ turn: "p2", mine: ["b:OP17-053!"], theirs: [`a:${C5}`], foeHand: ["x:FIX-001"] });
    beat(g, "a", "b");
    choose(g, "x");
    expect(hand(g, "p2")).toEqual([]);
    expect(deck(g, "p2").at(-1)).toBe("x");
    expect(g.state.phase).toBe("main");
  });
  it("trashes a card to gain 3000 for the turn, once", () => {
    const g = set({ mine: ["b:OP17-053"], hand: ["h:FIX-001", "i:FIX-001"] });
    activate(g, "b");
    accept(g);
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(pw(g, "b")).toBe(10000);
    expect(canActivate(g, "b")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "b")).toBe(7000);
    untilTurn(g, 13);
    expect(canActivate(g, "b")).toBe(true);
  });
  it("cannot with an empty hand", () => {
    expect(canActivate(set({ mine: ["b:OP17-053"] }), "b")).toBe(false);
  });
});

describe("OP18-007 Smoker", () => {
  const NAVY = "OP05-041";
  it("under a Navy Leader has 6000 power in both turns and Banish", () => {
    const g = set({ lead: NAVY, mine: ["s:OP18-007"], foeLife: HIT });
    expect(pw(g, "s")).toBe(6000);
    expect(banishes(g, "s")).toBe(true);
    expect(pw(set({ turn: "p2", lead: NAVY, mine: ["s:OP18-007"] }), "s")).toBe(6000);
  });
  it("has neither under another Leader", () => {
    const g = set({ mine: ["s:OP18-007"], foeLife: HIT });
    expect(pw(g, "s")).toBe(5000);
    expect(banishes(g, "s")).toBe(false);
  });
});

describe("OP18-017 Roronoa Zoro", () => {
  const mine = ["z:OP18-017", "a:ST37-004", "b:OP18-043", `x:${C4}`];
  const run = (target: string, events = [KO5]) => {
    const g = set({ turn: "p2", mine, foeHand: events });
    hitBy(g, target);
    return g;
  };
  it("saves an Alabasta Character, itself included, for 2000 power of the Leader", () => {
    for (const id of ["a", "z"])
      for (const event of [KO5, BOUNCE6, "ko:OP10-060"]) {
        const g = run(id, [event]);
        expect(mayReplace(g)).toBe(true);
        replaceIt(g);
        expect(board(g, "p1")).toEqual(["z", "a", "b", "x"]);
        expect(pw(g, ME)).toBe(3000);
        untilTurn(g, 13);
        expect(pw(g, ME)).toBe(5000);
      }
  });
  it("can be refused", () => {
    const g = run("a");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(pw(g, ME)).toBe(5000);
  });
  it("does it once in a turn", () => {
    const g = run("a", [KO5, "second:OP18-115"]);
    replaceIt(g);
    play(g, "second");
    take(g, "b");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(pw(g, ME)).toBe(3000);
  });
  it("saves no other type, and nobody in battle", () => {
    const g = run("x");
    expect(mayReplace(g)).toBe(false);
    expect(trash(g, "p1")).toEqual(["x"]);
    const b = set({ turn: "p2", mine: ["z:OP18-017", "a:ST37-004!"], theirs: [`k:${C5}`] });
    beat(b, "k", "a");
    expect(trash(b, "p1")).toEqual(["a"]);
  });
  it("attacking, gives Rush to an Alabasta Character, or to nobody", () => {
    const g = set({ mine: ["z:OP18-017", "a:ST37-004*", `x:${C4}*`] });
    attack(g, "z", FOE);
    expect(targets(g)).toEqual(["a", "z"]);
    take(g, "a");
    settle(g);
    expect([canAttack(g, "a"), canAttack(g, "x")]).toEqual([true, false]);
    const h = set({ mine: ["z:OP18-017", "a:ST37-004*"] });
    attack(h, "z", FOE);
    decline(h);
    settle(h);
    expect(canAttack(h, "a")).toBe(false);
  });
});

describe("OP18-018 Let's Go, Karoo!!", () => {
  it("gives 1000 for the turn to every Alabasta Character in play then", () => {
    const g = set({ lead: "ST37-001", hand: ["e:OP18-018", "n:ST37-004"], mine: ["a:ST37-004", "b:EB02-001", `x:${C4}`], theirs: ["f:ST37-004"] });
    const before = pw(g, ME);
    play(g, "e");
    play(g, "n");
    finish(g);
    expect(["a", "b", "x", "n"].map((i) => pw(g, i))).toEqual([7000, 8000, 6000, 6000]);
    expect(pw(g, "f", "p2")).toBe(6000);
    expect(pw(g, ME)).toBe(before);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(6000);
  });
  it("[Trigger] gives 2000 to the Leader or a Character of any type for the turn", () => {
    const g = hit("OP18-018", { mine: [`x:${C4}`], theirs: [`f:${C4}`] });
    trigger(g);
    expect(targets(g)).toEqual([ME, "x"].sort());
    take(g, ME);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Trigger] may choose nobody", () => {
    const g = hit("OP18-018", { mine: [`x:${C4}`] });
    trigger(g);
    decline(g);
    expect([pw(g, ME), pw(g, "x")]).toEqual([5000, 6000]);
  });
});

describe("OP18-032 Buggy", () => {
  const theirs = ["a:OP05-044!", `b:${C6}!`, `c:${base}!`, `d:${base}`];
  it("keeps a rested Character of 8000 power down through one refresh", () => {
    const g = set({ hand: ["n:OP18-032"], mine: [`m:${base}!`], theirs });
    play(g, "n");
    expect(targets(g)).toEqual(["b", "c"]);
    take(g, "b");
    untilTurn(g, 12);
    expect(["a", "b", "c"].map((i) => isRested(g, "p2", i))).toEqual([false, true, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "b")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = set({ hand: ["n:OP18-032"], theirs });
    play(g, "n");
    decline(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "b")).toBe(false);
  });
  it("does it when K.O.'d too, for the refresh still to come", () => {
    const g = set({ turn: "p2", mine: ["n:OP18-032"], theirs, foeHand: [KO5] });
    hitBy(g, "n");
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["b", "c"]);
    take(g, "c");
    untilTurn(g, 14);
    expect(["b", "c"].map((i) => isRested(g, "p2", i))).toEqual([false, true]);
    untilTurn(g, 16);
    expect(isRested(g, "p2", "c")).toBe(false);
  });
  it("does nothing when it goes back to the hand", () => {
    const g = set({ turn: "p2", mine: ["n:OP18-032"], theirs, foeHand: [BOUNCE6] });
    hitBy(g, "n");
    expect(offers(g)).toEqual([]);
  });
});

describe("OP18-040 Diable Jambe Flambé Shot", () => {
  const theirs = [`a:${C7}!`, `b:${P10}!`, `c:${base}`, `d:${base}!`];
  it("K.O.s a rested Character of cost 7 or less", () => {
    const g = set({ hand: ["e:OP18-040"], mine: [`m:${base}!`], theirs });
    play(g, "e");
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("may choose nobody", () => {
    const g = set({ hand: ["e:OP18-040"], theirs });
    play(g, "e");
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it("[Trigger] rests a Character of cost 7 or less", () => {
    const g = hit("OP18-040", { mine: [`m:${base}`], theirs: [`a:${C7}`, `b:${P10}`, `c:${base}`] });
    expect(triggerTargets(g)).toEqual(["a", "c"]);
    triggerOn(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("P-068 Sanji", () => {
  it("trashes itself, even rested or just played, to put five cards back on top in any order", () => {
    const g = set({ mine: ["s:P-068!*"] });
    activate(g, "s");
    accept(g);
    arrange(g, "top", 4, 3, 1, 0, 2);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(deck(g, "p1").slice(0, 6)).toEqual([top(3), top(1), top(2), top(4), top(5), top(6)]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("or all at the bottom", () => {
    const g = set({ mine: ["s:P-068"] });
    activate(g, "s");
    accept(g);
    arrange(g, "bottom", 4, 3, 2, 1, 0);
    expect(deck(g, "p1")[0]).toBe(top(6));
    expect(deck(g, "p1").slice(-5)).toEqual([top(5), top(4), top(3), top(2), top(1)]);
  });
  it("does nothing by being played", () => {
    const g = set({ hand: ["s:P-068"] });
    play(g, "s");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["s"]);
  });
});

describe("P-072 Ryuma", () => {
  const theirs = [`a:${C4}`, `b:${C5}`, `c:${base}`];
  it("rests an opposing Character of cost 4 or less, or nobody", () => {
    const g = set({ hand: ["r:P-072"], mine: [`m:${base}`], theirs });
    play(g, "r");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(["a", "b", "c"].map((i) => isRested(g, "p2", i))).toEqual([true, false, false]);
    const h = set({ hand: ["r:P-072"], theirs });
    play(h, "r");
    decline(h);
    expect(isRested(h, "p2", "a")).toBe(false);
  });
  it("does it when K.O.'d by an effect or in battle", () => {
    const g = set({ turn: "p2", mine: ["r:P-072"], theirs, foeHand: [KO5] });
    hitBy(g, "r");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "c");
    expect(isRested(g, "p2", "c")).toBe(true);
    const b = set({ turn: "p2", mine: ["r:P-072!"], theirs });
    strike(b, "b", "r");
    expect(targets(b)).toEqual(["a", "c"]);
  });
  it("does nothing when it goes back to the hand", () => {
    const g = set({ turn: "p2", mine: ["r:P-072"], theirs, foeHand: [BOUNCE6] });
    hitBy(g, "r");
    expect(offers(g)).toEqual([]);
  });
});

describe("P-135 Monkey.D.Luffy", () => {
  it("rests an opposing Character of cost 5 or less", () => {
    const g = set({ hand: ["l:P-135"], mine: [`m:${base}`], theirs: [`a:${C5}`, `b:${C6}`] });
    play(g, "l");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b")]).toEqual([true, false]);
  });
  it("may rest nobody", () => {
    const g = set({ hand: ["l:P-135"], theirs: [`a:${C5}`] });
    play(g, "l");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("blocks, unless rested", () => {
    const g = set({ turn: "p2", mine: ["l:P-135", "r:P-135!"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "l"), canBlock(g, "r")]).toEqual([true, false]);
  });
});

describe("P-152 Edward.Newgate", () => {
  const theirs = [`a:${P3}`, `b:${C2}`];
  it("gives 2000 to the Leader and every Character in play, itself included, for the turn", () => {
    const g = set({ hand: ["n:P-152"], mine: [`m:${base}`], theirs, don: { active: 10 } });
    play(g, "n");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([ME, "n", "m"].map((i) => pw(g, i))).toEqual([7000, 14000, 4000]);
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(pw(g, "b", "p2")).toBe(4000);
    untilTurn(g, 12);
    expect([ME, "n", "m"].map((i) => pw(g, i))).toEqual([5000, 12000, 2000]);
  });
  it("does not touch a Character played later", () => {
    const g = set({ hand: ["n:P-152"], theirs });
    play(g, "n");
    decline(g);
    expect(board(g, "p2")).toEqual(["a", "b"]);
    const p = g.state.players.p1;
    p.hand.push(instance("w", base));
    p.activeDon.push(...p.restedDon.splice(0, 1));
    play(g, "w");
    expect(pw(g, "w")).toBe(2000);
  });
});

describe("P-157 Monkey.D.Luffy", () => {
  const elves = ["a:OP17-094", "b:OP18-089", "c:OP17-085", "d:FIX-001", "e:OP17-097"];
  it("trashes a card to play an Elbaph Character of cost 4 or less from the trash", () => {
    const g = set({ hand: ["l:P-157", "h:FIX-001"], trash: elves });
    play(g, "l");
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "h");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(cardsOnField(g)).toEqual(["P-157", "OP17-094"]);
    expect(rested(g, "p1")).toBe(7);
    expect(trash(g, "p1")).toEqual(expect.arrayContaining(["b", "c", "d", "e", "h"]));
  });
  it("can play the very card it trashed", () => {
    const g = set({ hand: ["l:P-157", "h:OP17-094"] });
    pay(g, "l", "h", "h");
    expect(cardsOnField(g)).toEqual(["P-157", "OP17-094"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("may pay and play nobody, or refuse", () => {
    const g = set({ hand: ["l:P-157", "h:FIX-001"], trash: elves });
    pay(g, "l", "h");
    decline(g);
    expect(board(g, "p1")).toEqual(["l"]);
    const h = set({ hand: ["l:P-157", "h:FIX-001"], trash: elves });
    play(h, "l");
    decline(h);
    expect(hand(h, "p1")).toEqual(["h"]);
    expect(board(h, "p1")).toEqual(["l"]);
  });
  it("cannot with an empty hand", () => {
    const g = set({ hand: ["l:P-157"], trash: elves });
    play(g, "l");
    expect(offers(g)).toEqual([]);
  });
});

describe("PRB02-007 Jinbe", () => {
  const tops = ["a:EB01-023", "b:EB03-029", "c:OP07-045", "d:FIX-001", "e:OP07-044", "z:OP07-047"];
  it("takes a Warlords card that is not a Jinbe among five, the rest going last", () => {
    const g = set({ hand: ["n:PRB02-007"], top: tops });
    play(g, "n");
    expect(tails(g).filter((o) => o !== "done" && o !== "skip")).toEqual(["a", "b", "e"]);
    pick(g, "e");
    finish(g);
    expect(hand(g, "p1")).toEqual(["e"]);
    expect(deck(g, "p1")[0]).toBe("z");
    expect(sorted(deck(g, "p1").slice(-4))).toEqual(["a", "b", "c", "d"]);
  });
  it("may take none", () => {
    const g = set({ hand: ["n:PRB02-007"], top: tops });
    play(g, "n");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("z");
  });
  it("attacking, puts a cost 1 Character of either side under its owner's deck", () => {
    const run = () => {
      const g = set({ mine: ["n:PRB02-007", `m:${base}`], theirs: [`a:${base}`, `b:${C2}`] });
      attack(g, "n", FOE);
      return g;
    };
    const g = run();
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect(deck(g, "p2").at(-1)).toBe("a");
    const h = run();
    take(h, "m");
    expect(deck(h, "p1").at(-1)).toBe("m");
    const k = run();
    decline(k);
    expect([board(k, "p1"), board(k, "p2")]).toEqual([["n", "m"], ["a", "b"]]);
  });
});

describe("ST13-016 Yamato", () => {
  const LIFE = ["a:FIX-001^", "b:FIX-002", "c:P-041"];
  it("attacks at once", () => {
    const g = set({ hand: ["y:ST13-016"], life: 0 });
    play(g, "y");
    expect(offers(g)).toEqual([]);
    expect(canAttack(g, "y", FOE)).toBe(true);
  });
  it("must put one Life card on the deck and arranges the others, each keeping its face", () => {
    const g = set({ hand: ["y:ST13-016"], life: LIFE });
    play(g, "y");
    expect(targets(g)).toEqual(["a", "b", "c"]);
    expect(canDecline(g)).toBe(false);
    take(g, "b");
    order(g, 1, 0);
    expect(deck(g, "p1")[0]).toBe("b");
    expect(life(g, "p1")).toEqual(["c", "a"]);
    expect(faceUp(g)).toEqual([false, true]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("can leave them in the same order, or take the face-up one", () => {
    const g = set({ hand: ["y:ST13-016"], life: LIFE });
    play(g, "y");
    take(g, "a");
    order(g, 0, 1);
    expect(deck(g, "p1")[0]).toBe("a");
    expect(life(g, "p1")).toEqual(["b", "c"]);
    expect(faceUp(g)).toEqual([false, false]);
  });
  it("takes the last Life card", () => {
    const g = set({ hand: ["y:ST13-016"], life: ["a:FIX-002", "."] });
    play(g, "y");
    choose(g, "a");
    finish(g);
    expect(life(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("a");
  });
});

describe("ST19-002 Sengoku", () => {
  const NAVY = "OP05-041";
  const H = ["s:ST19-002", "a:EB02-043", "b:OP11-093", "c:EB02-042", "blue:OP06-049", "x:OP08-078"];
  it("trashes two black Navy cards to draw three", () => {
    const g = set({ lead: NAVY, hand: H });
    play(g, "s");
    expect(canDecline(g)).toBe(true);
    accept(g);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    choose(g, "a", "c");
    expect(sorted(trash(g, "p1"))).toEqual(["a", "c"]);
    expect(hand(g, "p1")).toEqual(["b", "blue", "x", top(1), top(2), top(3)]);
  });
  it("can be refused", () => {
    const g = set({ lead: NAVY, hand: H });
    play(g, "s");
    decline(g);
    expect(hand(g, "p1")).toHaveLength(5);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("draws nothing with a single card to trash or under another Leader", () => {
    const g = set({ lead: NAVY, hand: ["s:ST19-002", "a:EB02-043", "blue:OP06-049", "x:OP08-078"] });
    play(g, "s");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(3);
    const h = set({ hand: H });
    play(h, "s");
    finishYes(h);
    expect(hand(h, "p1").some((c) => c.startsWith("p1-deck"))).toBe(false);
  });
});

describe("ST20-001 Charlotte Katakuri", () => {
  it("blocks, unless rested", () => {
    const g = set({ turn: "p2", mine: ["k:ST20-001", "r:ST20-001!"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "k"), canBlock(g, "r")]).toEqual([true, false]);
  });
  const use = (t: Table = {}) => {
    const g = set({ mine: ["k:ST20-001", `m:${base}`], don: { active: 1, rested: 2 }, ...t });
    activate(g, "k");
    accept(g);
    choose(g, "p1-life-1");
    return g;
  };
  it("turns the top Life card up to give one rested DON!!, once in a turn", () => {
    const g = use();
    expect(faceUp(g)).toEqual([true, false, false]);
    expect(targets(g)).toEqual([ME, "k", "m"].sort());
    take(g, "m");
    expect([active(g, "p1"), rested(g, "p1"), pw(g, "m")]).toEqual([1, 1, 3000]);
    expect(canActivate(g, "k")).toBe(false);
  });
  it("can give it to the Leader or to nobody", () => {
    const g = use();
    take(g, ME);
    expect(g.state.players.p1.leaderAttachedDon).toHaveLength(1);
    const h = use();
    decline(h);
    expect([active(h, "p1"), rested(h, "p1")]).toEqual([1, 2]);
    expect(faceUp(h)[0]).toBe(true);
  });
  it("cannot be used with the top card already face-up or without Life", () => {
    const t = { mine: ["k:ST20-001"], don: { active: 1, rested: 2 } };
    expect(canActivate(set({ ...t, life: ["t:FIX-001^"] }), "k")).toBe(false);
    expect(canActivate(set({ ...t, life: 0 }), "k")).toBe(false);
  });
  it("never gives an active DON!!", () => {
    const g = set({ mine: ["k:ST20-001"], don: { active: 3 } });
    if (canActivate(g, "k")) activate(g, "k");
    finishYes(g);
    expect(active(g, "p1")).toBe(3);
  });
});

describe("ST22-009 Vista", () => {
  it("blocks, unless rested", () => {
    const g = set({ turn: "p2", mine: ["v:ST22-009", "r:ST22-009!"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "r")).toBe(false);
    block(g, "v");
    noDefense(g);
    expect(trash(g, "p1")).toEqual(["v"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("ST22-017 Fire Fist", () => {
  const t = { hand: ["e:ST22-017", "w:ST22-009", "y:EB01-005", "x:FIX-001"], mine: [`m:${base}`], theirs: [`a:${C5}`, `b:${C6}`] };
  it("shows two cards of the crew to draw one and put a cost 5 Character under its owner's deck", () => {
    const g = set(t);
    play(g, "e");
    expect(canDecline(g)).toBe(true);
    accept(g);
    choose(g, "w", "y");
    expect(sorted(hand(g, "p1"))).toEqual(sorted(["w", "y", "x", top()]));
    expect(targets(g)).toEqual(["a", "m"]);
    take(g, "a");
    expect(deck(g, "p2").at(-1)).toBe("a");
    expect(board(g, "p2")).toEqual(["b"]);
  });
  it("still draws when nobody is chosen", () => {
    const g = set(t);
    pay(g, "e", "w", "y");
    decline(g);
    expect(hand(g, "p1")).toHaveLength(4);
    expect(board(g, "p2")).toEqual(["a", "b"]);
  });
  it("does nothing when refused or with one such card only", () => {
    const g = set(t);
    play(g, "e");
    decline(g);
    expect(hand(g, "p1")).toEqual(["w", "y", "x"]);
    expect(board(g, "p2")).toEqual(["a", "b"]);
    const h = set({ ...t, hand: ["e:ST22-017", "w:ST22-009", "x:FIX-001", "x2:FIX-001"] });
    play(h, "e");
    expect(offers(h)).toEqual([]);
    expect(hand(h, "p1")).toHaveLength(3);
  });
  it("[Trigger] returns a cost 3 Character of either side to its owner's hand", () => {
    const g = hit("ST22-017", { mine: [`m:${base}`], theirs: [`a:${C3}`, `b:${C4}`] });
    expect(triggerTargets(g)).toEqual(["a", "m"]);
    triggerOn(g, "a");
    expect(hand(g, "p2")).toEqual(["a"]);
    expect(board(g, "p2")).toEqual(["b"]);
  });
});

describe("ST29-007 Tony Tony.Chopper", () => {
  const L = ["one:FIX-002", "two:FIX-002", "three:FIX-002"];
  const slain = (t: Table = {}, event = KO5) => {
    const g = set({ turn: "p2", mine: ["c:ST29-007"], hand: ["h:P-041"], life: L, foeHand: [event], ...t });
    hitBy(g, "c");
    return g;
  };
  it("takes the top or the bottom Life card and puts a hand card on top, face-down", () => {
    for (const [n, taken, left] of [["one", "one", ["two", "three"]], ["three", "three", ["one", "two"]]] as const) {
      const g = slain();
      expect(canDecline(g)).toBe(true);
      accept(g);
      expect(targets(g)).toEqual(["one", "three"]);
      take(g, n);
      expect(targets(g)).toEqual([taken, "h"].sort());
      take(g, "h");
      expect(hand(g, "p1")).toEqual([taken]);
      expect(life(g, "p1")).toEqual(["h", ...left]);
      expect(faceUp(g)).toEqual([false, false, false]);
    }
  });
  it("may take the Life card and give nothing back, or refuse", () => {
    const g = slain();
    accept(g);
    take(g, "one");
    decline(g);
    expect(hand(g, "p1")).toEqual(["h", "one"]);
    expect(life(g, "p1")).toEqual(["two", "three"]);
    const h = slain();
    decline(h);
    expect(life(h, "p1")).toEqual(["one", "two", "three"]);
    expect(hand(h, "p1")).toEqual(["h"]);
  });
  it("does nothing without Life, or going back to the hand", () => {
    const g = slain({ life: 0 });
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toEqual([]);
    expect(offers(slain({}, BOUNCE6))).toEqual([]);
  });
  it("[Trigger] gives 2000 to a Luffy, Leader or Character, for the turn", () => {
    const g = hit("ST29-007", { lead: "EB02-010", mine: ["l:P-022", `x:${C4}`], theirs: ["f:P-022"] });
    expect(triggerTargets(g)).toEqual(["l", ME].sort());
    triggerOn(g, ME);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Trigger] has nobody without a Luffy", () => {
    const g = hit("ST29-007", { mine: [`x:${C4}`] });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect([pw(g, ME), pw(g, "x")]).toEqual([5000, 6000]);
  });
});

describe("ST29-008 Nami", () => {
  const run = (target: string, t: Table = {}, event = KO5) => {
    const g = set({ turn: "p2", mine: ["n:ST29-008!", "e:OP07-108", `x:${C4}`], foeHand: [event], ...t });
    hitBy(g, target);
    return g;
  };
  it("turns the top Life card up to save an Egghead Character, itself included", () => {
    for (const id of ["e", "n"]) {
      const g = run(id);
      replaceIt(g);
      choose(g, "p1-life-1");
      expect(board(g, "p1")).toEqual(["n", "e", "x"]);
      expect(faceUp(g)).toEqual([true, false, false]);
    }
  });
  it("can be refused", () => {
    const g = run("e");
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(faceUp(g)).toEqual([false, false, false]);
  });
  it("cannot with the top card already face-up or without Life", () => {
    for (const life of [["t:FIX-001^"], 0]) {
      const g = run("e", { life });
      expect(mayReplace(g)).toBe(false);
      expect(trash(g, "p1")).toEqual(["e"]);
    }
  });
  it("saves no other type, and not from a return or a battle", () => {
    expect(trash(run("x"), "p1")).toEqual(["x"]);
    const g = run("e", {}, BOUNCE6);
    expect(mayReplace(g)).toBe(false);
    expect(hand(g, "p1")).toEqual(["e"]);
    const b = set({ turn: "p2", mine: ["n:ST29-008", "e:OP07-108!"], theirs: [`a:${C5}`] });
    beat(b, "a", "e");
    expect(trash(b, "p1")).toEqual(["e"]);
  });
  it("[Trigger] enters play under a Luffy Leader only", () => {
    const g = hit("ST29-008", { lead: "EB02-010" });
    trigger(g);
    expect(cardsOnField(g)).toEqual(["ST29-008"]);
    const h = hit("ST29-008");
    if (canTrigger(h)) trigger(h);
    settle(h);
    expect(cardsOnField(h)).toEqual([]);
  });
});
