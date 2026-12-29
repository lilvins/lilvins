// Referee tests, group G11: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
  order,
  play,
  rested,
  strike,
  targets,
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
  foeTrash?: string[];
  top?: string[];
  /** Number of Life cards, or the cards on top of three. "^" means face-up. */
  life?: number | string[];
  foeLife?: number | string[];
  don?: Dons;
  foeDon?: Dons;
  stage?: string;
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
  if (t.stage) b.withStage("p1", instance("stage", t.stage));
  if (t.tired) b.withRestedLeader("p1");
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
/** p2's turn: p2 removes a card of p1 with the Event "ko" of its hand. */
const KO5 = "ko:OP18-115"; // K.O., cost 5 or less
const BOUNCE6 = "ko:OP09-058"; // to the hand, cost 6 or less
const hitBy = (g: Game, target: string) => {
  play(g, "ko");
  accept(g);
  choose(g, target);
};
/** Yes to a cost, then these cards. */
const yes = (g: Game, ...picks: string[]) => {
  accept(g);
  for (const id of picks) if (offers(g).length > 0) pick(g, id);
};
const sorted = (list: string[]) => [...list].sort();
const top = (n = 1, p: PlayerId = "p1") => `${p}-deck-${n}`;
const attackOn = (g: Game, target = ME) => {
  attack(g, FOE, target);
  toCounter(g);
};
/** A search: exactly these cards of the looked ones can be taken; takes `id`. */
const search = (g: Game, ok: string[], id: string) => {
  expect(tails(g).filter((o) => o !== "done" && o !== "skip")).toEqual(sorted(ok));
  pick(g, id);
};
const bottom = (g: Game, n: number, p: PlayerId = "p1") => deck(g, p).slice(-n);

describe("EB05-014 Shirahoshi", () => {
  const N = "EB05-014";
  const looked = ["m:OP11-112", "n:OP11-026", "n2:OP11-026", "x:OP05-082", "y:FIX-001", "z:OP11-026"];
  it("takes two Neptunians or Megalo among five and trashes the others", () => {
    const g = set({ hand: [`s:${N}`], top: looked });
    play(g, "s");
    expect(targets(g)).toEqual(["m", "n", "n2"]);
    choose(g, "n", "n2");
    expect(hand(g, "p1")).toEqual(["n", "n2"]);
    expect(offers(g)).toEqual([]);
    expect(sorted(trash(g, "p1"))).toEqual(["m", "x", "y"]);
    expect(deck(g, "p1")[0]).toBe("z");
  });
  it("may take one of them, or nothing: everything else is trashed", () => {
    const g = set({ hand: [`s:${N}`], top: looked });
    play(g, "s");
    take(g, "m");
    decline(g);
    expect(hand(g, "p1")).toEqual(["m"]);
    expect(trash(g, "p1")).toHaveLength(4);
    const none = set({ hand: [`s:${N}`], top: looked });
    play(none, "s");
    decline(none);
    expect(hand(none, "p1")).toEqual([]);
    expect(trash(none, "p1")).toHaveLength(5);
  });
  it("trashes all five when none fits", () => {
    const g = set({ hand: [`s:${N}`] });
    play(g, "s");
    finish(g);
    expect(sorted(trash(g, "p1"))).toEqual([1, 2, 3, 4, 5].map((n) => top(n)));
  });
  it("resting it lets a Neptunian of 6000 or less attack at once", () => {
    const g = set({ mine: [`s:${N}*`, "n:OP11-027*", "o:OP11-028*", "big:EB04-016*", "x:FIX-001*"], theirs: ["f:OP11-027"] });
    expect(canAttack(g, "n")).toBe(false);
    activate(g, "s");
    accept(g);
    expect(targets(g)).toEqual(["n", "o"]);
    take(g, "n");
    expect(isRested(g, "p1", "s")).toBe(true);
    expect([canAttack(g, "n", FOE), canAttack(g, "o"), canActivate(g, "s")]).toEqual([true, false, false]);
  });
  it("looks at the present power, given DON!! included", () => {
    const g = set({ mine: [`s:${N}`, "n:OP11-027*", "o:OP11-028*"], don: { active: 3, on: { n: 1, o: 1 } } });
    activate(g, "s");
    accept(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["o"]);
      take(g, "o");
    }
    expect([canAttack(g, "n"), canAttack(g, "o")]).toEqual([false, true]);
  });
  it("cannot be used when it is rested", () => {
    expect(canActivate(set({ mine: [`s:${N}!`, "n:OP11-027*"] }), "s")).toBe(false);
  });
});

describe("OP14-069 Donquixote Doflamingo", () => {
  const N = "OP14-069";
  const foes = ["a:FIX-001", "b:EB02-043", "c:EB02-004", "e:OP09-118"];
  const down = (t: Table = {}) => {
    const g = set({ lead: "OP14-060", hand: [`d:${N}`], theirs: foes, ...t });
    play(g, "d");
    return g;
  };
  it("returns three DON!! and K.O.s one of cost 8 or less", () => {
    const g = down({ mine: ["m:FIX-001"] });
    pay(g, 3, "rested");
    expect(don(g)).toBe(7);
    take(g, "ko");
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "c");
    expect(trash(g, "p2")).toEqual(["c"]);
    expect(offers(g)).toEqual([]);
  });
  it("may be declined, and may K.O. nobody", () => {
    const g = down();
    decline(g);
    expect([don(g), board(g, "p2").length]).toEqual([10, 4]);
    const none = down();
    pay(none, 3, "rested");
    take(none, "ko");
    decline(none);
    expect([don(none), board(none, "p2").length]).toEqual([7, 4]);
  });
  it("the other choice stops three of cost 7 or less from attacking until the opponent's turn ends", () => {
    const g = down({ theirs: ["a:FIX-001", "b:EB02-043", "c:EB02-004", "d2:FIX-002", "x:FIX-001"] });
    pay(g, 3, "rested");
    take(g, "lock");
    expect(targets(g)).toEqual(["a", "b", "d2", "x"]);
    choose(g, "a", "b", "d2");
    finish(g);
    untilTurn(g, 12);
    expect(["a", "b", "c", "d2", "x"].map((id) => canAttack(g, id))).toEqual([false, false, true, false, true]);
    untilTurn(g, 14);
    expect(["a", "b", "d2"].map((id) => canAttack(g, id))).toEqual([true, true, true]);
  });
  it("a locked [Blocker] cannot block, nor pay a cost by resting; fewer can be chosen", () => {
    const g = down({ mine: ["m:FIX-001"], theirs: ["k:ST33-001", "l:ST33-001"] });
    pay(g, 3, "rested");
    take(g, "lock");
    take(g, "k");
    decline(g);
    attack(g, ME, FOE);
    expect([canBlock(g, "k"), canBlock(g, "l")]).toEqual([false, true]);
    const s = down({ theirs: ["s:EB05-014", "n:OP11-027*"] });
    pay(s, 3, "rested");
    take(s, "lock");
    choose(s, "s");
    finish(s);
    untilTurn(s, 12);
    expect(canActivate(s, "s")).toBe(false);
  });
  it("under another Leader the K.O. does nothing, the other choice still works", () => {
    const g = down({ lead: "FIX-LEADER-R" });
    pay(g, 3, "rested");
    expect(don(g)).toBe(7);
    if (offers(g).includes("lock")) take(g, "lock");
    expect(targets(g)).toEqual(["a", "b"]);
    choose(g, "a", "b");
    finish(g);
    untilTurn(g, 12);
    expect([canAttack(g, "a"), canAttack(g, "b"), canAttack(g, "c")]).toEqual([false, false, true]);
    const ko = down({ lead: "FIX-LEADER-R" });
    pay(ko, 3, "rested");
    if (offers(ko).includes("ko")) {
      take(ko, "ko");
      finishYes(ko);
      expect(board(ko, "p2")).toHaveLength(4);
    }
  });
});

describe("ST34-001 Charlotte Katakuri", () => {
  const N = "ST34-001";
  const t = { lead: "OP08-058", mine: [`k:${N}`, "c:OP08-064", "c2:OP08-064"], don: { active: 5 } };
  const back = (g: Game, id = "c") => {
    activate(g, id);
    pay(g, 1);
  };
  it("adds two rested DON!! when one goes back, once per turn", () => {
    const g = set(t);
    back(g);
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 2]);
    back(g, "c2");
    finishYes(g);
    expect(don(g)).toBe(5);
  });
  it("lets the player add only one, or none", () => {
    const g = set(t);
    back(g);
    expect(offers(g)).toContain("don-1");
    take(g, "don-1");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 1]);
  });
  it("adds only what the DON!! deck holds", () => {
    const g = set({ ...t, don: { active: 10 } });
    back(g);
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
  });
  it("a second one reacts to the same return, and has nothing left for a later one", () => {
    const both = { ...t, mine: [`k:${N}`, `k2:${N}`, "c:OP08-064", "c2:OP08-064"] };
    const g = set(both);
    back(g);
    finishYes(g);
    expect(don(g)).toBe(8);
    const full = set({ ...both, don: { active: 10 } });
    back(full);
    finishYes(full);
    expect(don(full)).toBe(10);
    back(full, "c2");
    finishYes(full);
    expect(don(full)).toBe(9);
  });
  it("needs a Leader of the type, and the own turn", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    back(g);
    finishYes(g);
    expect(don(g)).toBe(4);
    const foe = set({ ...t, turn: "p2", hand: ["e:OP07-076"] });
    attackOn(foe);
    counterEvent(foe, "e");
    pay(foe, 1);
    finish(foe);
    expect(don(foe)).toBe(4);
  });
  const pool = ["a:EB02-042", "b:EB02-043", "c:FIX-001", "ev:OP05-057"];
  it("K.O.'d, plays any Character of 8000 or less from the hand", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], hand: pool, foeHand: [KO5] });
    hitBy(g, "k");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["a"]);
    expect(isRested(g, "p1", "a")).toBe(false);
    expect(active(g, "p1")).toBe(10);
  });
  it("K.O.'d in battle works too, may play nobody, and a return to the hand gives nothing", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["f:EB02-043"], hand: pool });
    strike(g, "f", "k");
    expect(targets(g)).toEqual(["a", "c"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    const away = set({ turn: "p2", mine: [`k:${N}`], hand: pool, foeHand: [BOUNCE6] });
    hitBy(away, "k");
    expect(offers(away)).toEqual([]);
    expect(board(away, "p1")).toEqual([]);
  });
});

describe("EB03-006 Nami", () => {
  const N = "EB03-006";
  it("giving the active Leader -5000 for the turn draws one", () => {
    const g = set({ hand: [`n:${N}`] });
    play(g, "n");
    yes(g, ME);
    expect(pw(g, ME)).toBe(0);
    expect(hand(g, "p1")).toEqual([top(1)]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("can be paid again at 0 power, and declined", () => {
    const g = set({ hand: [`n:${N}`, `n2:${N}`] });
    play(g, "n");
    yes(g, ME);
    play(g, "n2");
    yes(g, ME);
    expect(pw(g, ME)).toBe(-5000);
    expect(hand(g, "p1")).toHaveLength(2);
    const no = set({ hand: [`n:${N}`] });
    play(no, "n");
    decline(no);
    expect([pw(no, ME), hand(no, "p1").length]).toEqual([5000, 0]);
  });
  it("cannot be paid with a rested Leader", () => {
    const g = set({ hand: [`n:${N}`], tired: true });
    play(g, "n");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("once per turn takes 1000 from an opponent's Character for the turn", () => {
    const g = set({ lead: "ST37-001", mine: [`n:${N}*`, "m:FIX-001"], theirs: ["a:FIX-001", "b:FIX-002"] });
    activate(g, "n");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([pw(g, "b", "p2"), isRested(g, "p1", "n"), canActivate(g, "n")]).toEqual([3000, false, false]);
    untilTurn(g, 12);
    expect(pw(g, "b", "p2")).toBe(4000);
  });
  it("does nothing under a Leader of another type", () => {
    const g = set({ mine: [`n:${N}`], theirs: ["a:FIX-001"] });
    if (canActivate(g, "n")) activate(g, "n");
    finishYes(g);
    expect(pw(g, "a", "p2")).toBe(2000);
  });
});

/** "h:FIX-001" n times, with ids h1, h2... */
const many = (n: number, id = "h") => Array.from({ length: n }, (_, i) => `${id}${i + 1}:FIX-001`);

describe("EB04-022 Issho", () => {
  const N = "EB04-022";
  const mineH = [`i:${N}`, "a:FIX-001", "b:FIX-001", "c:FIX-001"];
  it("trashing two cards makes an opponent with six place two of its choice, in its order", () => {
    const g = set({ hand: mineH, foeHand: many(6) });
    play(g, "i");
    yes(g, "a", "b");
    expect(trash(g, "p1")).toEqual(["a", "b"]);
    expect(g.player).toBe("p2");
    expect(targets(g)).toHaveLength(6);
    choose(g, "h5", "h2");
    finish(g);
    expect(hand(g, "p2")).toEqual(["h1", "h3", "h4", "h6"]);
    expect(sorted(bottom(g, 2, "p2"))).toEqual(["h2", "h5"]);
    expect(g.player).toBe("p1");
  });
  it("against five cards can be paid, and nothing is placed", () => {
    const g = set({ hand: mineH, foeHand: many(5) });
    play(g, "i");
    yes(g, "a", "b");
    expect(trash(g, "p1")).toEqual(["a", "b"]);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p2")).toHaveLength(5);
  });
  it("may be declined, and needs two cards", () => {
    const g = set({ hand: mineH, foeHand: many(6) });
    play(g, "i");
    decline(g);
    expect([hand(g, "p1").length, hand(g, "p2").length]).toEqual([3, 6]);
    const one = set({ hand: mineH.slice(0, 2), foeHand: many(6) });
    play(one, "i");
    finishYes(one);
    expect([hand(one, "p1").length, hand(one, "p2").length]).toEqual([1, 6]);
  });
  const swing = (n: number) => {
    const g = set({ mine: [`i:${N}`], hand: ["a:FIX-001", "b:FIX-002"], theirs: ["x:FIX-001", "y:FIX-002"], don: { active: 2, on: { i: n } } });
    attack(g, "i", FOE);
    return g;
  };
  it("attacking with a DON!!, trashes one card to take 2000 for the turn", () => {
    const g = swing(1);
    yes(g, "a");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    expect(trash(g, "p1")).toEqual(["a"]);
    settle(g);
    expect(pw(g, "y", "p2")).toBe(2000);
    untilTurn(g, 12);
    expect(pw(g, "y", "p2")).toBe(4000);
  });
  it("does nothing without a DON!!, and may be declined", () => {
    expect(offers(swing(0))).toEqual([]);
    const g = swing(1);
    decline(g);
    expect([hand(g, "p1").length, pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([2, 2000, 4000]);
  });
});

describe("EB04-059 Black Rope Dragon Twister", () => {
  const N = "EB04-059";
  const foes = ["six:EB02-042", "five:OP12-045", "two:FIX-002", "seven:EB02-043"];
  it("turns the top Life card and K.O.s one of cost 6 and one of cost 5 or less", () => {
    const g = set({ hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: foes });
    play(g, "e");
    yes(g, "p1-life-1");
    expect(faceUp(g)).toEqual(["p1-life-1"]);
    expect(targets(g)).toEqual(["five", "six", "two"].filter((id) => cost(g.state, "p2", id) <= 6));
    take(g, "six");
    expect(targets(g)).toEqual(["five", "two"].filter((id) => cost(g.state, "p2", id) <= 5));
    take(g, targets(g)[0]!);
    expect(board(g, "p2")).toHaveLength(2);
    expect(trash(g, "p2")).toContain("six");
  });
  it("may skip either of the two", () => {
    const g = set({ hand: [`e:${N}`], theirs: foes });
    play(g, "e");
    yes(g, "p1-life-1");
    decline(g);
    expect(targets(g)).not.toContain("six");
    take(g, "two");
    expect(trash(g, "p2")).toEqual(["two"]);
  });
  it("with as many Characters as the opponent K.O.s nobody", () => {
    const g = set({ hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: ["two:FIX-002"] });
    play(g, "e");
    finishYes(g);
    expect(board(g, "p2")).toEqual(["two"]);
  });
  it("cannot be paid with the top Life card already face-up", () => {
    const g = set({ hand: [`e:${N}`], theirs: foes, life: ["u:FIX-001^"] });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it("cannot be paid without Life; can be declined", () => {
    const g = set({ hand: [`e:${N}`], theirs: foes, life: 0 });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(4);
    const no = set({ hand: [`e:${N}`], theirs: foes });
    play(no, "e");
    decline(no);
    expect([board(no, "p2").length, faceUp(no).length]).toEqual([4, 0]);
  });
  it("[Trigger]: draws two and trashes one", () => {
    const g = hit(N, { hand: ["x:FIX-002"] });
    trigger(g);
    take(g, "x");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(sorted(trash(g, "p1"))).toEqual(["t", "x"]);
  });
});

describe("OP05-082 Shirahoshi", () => {
  const N = "OP05-082";
  const t = { mine: [`s:${N}*`], trash: ["x:FIX-001", "y:FIX-002", "z:FIX-001"] };
  it("rests, places two from the trash and makes an opponent with six cards trash one of its choice", () => {
    const g = set({ ...t, foeHand: many(6) });
    activate(g, "s");
    accept(g);
    choose(g, "z", "x");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
    expect(isRested(g, "p1", "s")).toBe(true);
    expect(trash(g, "p1")).toEqual(["y"]);
    expect(sorted(bottom(g, 2))).toEqual(["x", "z"]);
    expect(g.player).toBe("p2");
    take(g, "h4");
    expect(trash(g, "p2")).toEqual(["h4"]);
    expect(hand(g, "p2")).toHaveLength(5);
  });
  it("against five cards can be paid, and nothing is trashed", () => {
    const g = set({ ...t, foeHand: many(5) });
    activate(g, "s");
    accept(g);
    choose(g, "z", "x");
    finish(g);
    expect(trash(g, "p1")).toEqual(["y"]);
    expect(hand(g, "p2")).toHaveLength(5);
    expect(g.player).toBe("p1");
  });
  it("cannot be paid with one card in the trash, or when it is rested", () => {
    expect(canActivate(set({ ...t, foeHand: many(6), trash: ["x:FIX-001", "y:FIX-001"] }), "s")).toBe(true);
    expect(canActivate(set({ ...t, foeHand: many(6), trash: ["x:FIX-001"] }), "s")).toBe(false);
    expect(canActivate(set({ ...t, foeHand: many(6), mine: [`s:${N}!`] }), "s")).toBe(false);
  });
});

describe("OP08-106 Nami", () => {
  const N = "OP08-106";
  const foes = ["a:OP12-076", "six:EB02-042", "b:FIX-001"];
  it("trashes a card with a [Trigger], K.O.s one of cost 5 and draws with three cards left", () => {
    const g = set({ hand: [`n:${N}`, "t:ST29-005", "e:EB04-059", "x:FIX-001", "y:FIX-001"], theirs: foes });
    play(g, "n");
    accept(g);
    expect(targets(g)).toEqual(["e", "t"]);
    take(g, "e");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(hand(g, "p1")).toEqual(["t", "x", "y", top(1)]);
  });
  it("does not draw with four cards left", () => {
    const g = set({ hand: [`n:${N}`, "t:ST29-005", ...many(4)], theirs: foes });
    play(g, "n");
    yes(g, "t");
    take(g, "b");
    expect(hand(g, "p1")).toHaveLength(4);
    expect(board(g, "p2")).toEqual(["a", "six"]);
  });
  it("draws without a K.O. too", () => {
    const g = set({ hand: [`n:${N}`, "t:ST29-005"], theirs: foes });
    play(g, "n");
    yes(g, "t");
    decline(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("may be declined, and needs a card with a [Trigger]", () => {
    for (const other of ["t:ST29-005", "x:FIX-001"]) {
      const g = set({ hand: [`n:${N}`, other], theirs: foes });
      play(g, "n");
      if (offers(g).length > 0) decline(g);
      expect([hand(g, "p1").length, board(g, "p2").length]).toEqual([1, 3]);
    }
  });
  it("[Trigger]: the same effect, and the card is trashed", () => {
    const g = hit(N, { hand: ["t2:ST29-005", "x:FIX-001"], theirs: foes });
    trigger(g);
    yes(g, "t2");
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(hand(g, "p1")).toEqual(["x", top(1)]);
    expect(sorted(trash(g, "p1"))).toEqual(["t", "t2"]);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("ST21-015 Roronoa Zoro", () => {
  const N = "ST21-015";
  it("can attack at once with two DON!! given, not with one", () => {
    for (const n of [1, 2]) {
      const g = set({ mine: [`z:${N}*`], don: { on: { z: n } } });
      expect(canAttack(g, "z", FOE)).toBe(n === 2);
    }
  });
  const pool = ["a:P-022", "b:EB02-001", "z2:OP01-025", "blue:ST38-011", "ev:OP05-019", "s:EB01-005"];
  it("K.O.'d by an effect, plays a red Character of 6000 or less that is not a Zoro", () => {
    const g = set({ turn: "p2", mine: [`z:${N}`], hand: pool, foeHand: [KO5] });
    hitBy(g, "z");
    expect(targets(g)).toEqual(["a", "s"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["a"]);
    expect(active(g, "p1")).toBe(10);
  });
  it("K.O.'d in battle works, and nobody has to be played", () => {
    const g = set({ turn: "p2", mine: [`z:${N}!`], hand: pool });
    strike(g, FOE, "z");
    expect(targets(g)).toEqual(["a", "s"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(6);
  });
  it("a return to the hand gives nothing", () => {
    const g = set({ turn: "p2", mine: [`z:${N}`], hand: pool, foeHand: [BOUNCE6] });
    hitBy(g, "z");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toHaveLength(7);
  });
});

describe("ST29-005 Jinbe", () => {
  const N = "ST29-005";
  it("[Trigger]: is played under a Leader Luffy of any kind", () => {
    for (const lead of ["ST29-001", "P-047"]) {
      const g = hit(N, { lead });
      trigger(g);
      expect(cardsOnField(g)).toEqual([N]);
      expect(isRested(g, "p1", board(g, "p1")[0]!)).toBe(false);
      expect([hand(g, "p1").length, trash(g, "p1").length, active(g, "p1")]).toEqual([0, 0, 10]);
    }
  });
  it("is not played under another Leader", () => {
    const g = hit(N, { lead: "OP07-097" });
    if (canTrigger(g)) trigger(g);
    settle(g);
    expect(board(g, "p1")).toEqual([]);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("can go to the hand instead", () => {
    const g = hit(N, { lead: "ST29-001" });
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(board(g, "p1")).toEqual([]);
  });
});
describe("OP06-035 Hody Jones", () => {
  const N = "OP06-035";
  const t = { hand: [`h:${N}`], theirs: ["a:FIX-001", "b:OP05-044"], foeDon: { active: 3, rested: 1 } };
  it("attacks at once, after taking the top Life card", () => {
    const g = set({ ...t, life: ["l:ST29-005"] });
    play(g, "h");
    decline(g);
    expect(hand(g, "p1")).toEqual(["l"]);
    expect(life(g, "p1")).toHaveLength(2);
    expect(g.state.phase).toBe("main");
    expect(canAttack(g, "h", FOE)).toBe(true);
    expect([isRested(g, "p2", "a"), active(g, "p2")]).toEqual([false, 3]);
  });
  it("rests two Characters of any cost", () => {
    const g = set(t);
    play(g, "h");
    choose(g, "a", "b");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), active(g, "p2")]).toEqual([true, true, 3]);
    expect(offers(g)).toEqual([]);
    expect(canAttack(g, "h", "b")).toBe(true);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("rests a Character and a DON!!, or two DON!!, or one card only", () => {
    const g = set(t);
    play(g, "h");
    choose(g, "a", "don");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), active(g, "p2"), rested(g, "p2")]).toEqual([true, false, 2, 2]);
    const two = set(t);
    play(two, "h");
    choose(two, "don", "don");
    expect([active(two, "p2"), rested(two, "p2"), offers(two).length]).toEqual([1, 3, 0]);
    const one = set(t);
    play(one, "h");
    take(one, "don");
    decline(one);
    expect([active(one, "p2"), life(one, "p1").length]).toEqual([2, 2]);
  });
  it("does not touch the player's own cards, and works without Life", () => {
    const g = set({ ...t, mine: ["m:FIX-001"], life: 0 });
    play(g, "h");
    expect(targets(g)).not.toContain("m");
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(canAttack(g, "h")).toBe(true);
  });
});

describe("OP12-087 Nico Robin", () => {
  const N = "OP12-087";
  it("under a Leader Koala or Luffy blocks and costs 9", () => {
    for (const [lead, on] of [["OP12-081", true], ["ST29-001", true], ["OP15-022", false]] as const) {
      const g = set({ turn: "p2", lead, mine: [`r:${N}`] });
      expect(cost(g.state, "p1", "r")).toBe(on ? 9 : 6);
      attack(g, FOE, ME);
      expect(canBlock(g, "r")).toBe(on);
    }
  });
  it("still costs six DON!! to play", () => {
    expect(canPlay(set({ lead: "ST29-001", hand: [`r:${N}`], don: { active: 6 } }), "r")).toBe(true);
    expect(canPlay(set({ lead: "ST29-001", hand: [`r:${N}`], don: { active: 5 } }), "r")).toBe(false);
  });
  it("trashing a card makes an opponent with five trash two of its choice", () => {
    const g = set({ hand: [`r:${N}`, "x:FIX-001", "y:FIX-001"], foeHand: many(5) });
    play(g, "r");
    yes(g, "x");
    expect(g.player).toBe("p2");
    expect(targets(g)).toHaveLength(5);
    choose(g, "h2", "h5");
    expect(sorted(trash(g, "p2"))).toEqual(["h2", "h5"]);
    expect(hand(g, "p1")).toEqual(["y"]);
    expect(g.player).toBe("p1");
  });
  it("against four cards nothing is trashed, and the cost can still be paid", () => {
    const g = set({ hand: [`r:${N}`, "x:FIX-001"], foeHand: many(4) });
    play(g, "r");
    yes(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(hand(g, "p2")).toHaveLength(4);
  });
  it("may be declined, and needs a card to trash", () => {
    const g = set({ hand: [`r:${N}`, "x:FIX-001"], foeHand: many(5) });
    play(g, "r");
    decline(g);
    expect([hand(g, "p1").length, hand(g, "p2").length]).toEqual([1, 5]);
    const none = set({ hand: [`r:${N}`], foeHand: many(5) });
    play(none, "r");
    expect(offers(none)).toEqual([]);
    expect(hand(none, "p2")).toHaveLength(5);
  });
});

describe("OP15-028 Meowban Brothers", () => {
  const N = "OP15-028";
  const t = { lead: "OP15-001", hand: [`m:${N}`], mine: ["o:FIX-001"], theirs: ["a:FIX-001", "b:OP05-044"] };
  it("gives a DON!! of the opponent's cost area to one of its Characters", () => {
    for (const foeDon of [{ active: 1 }, { rested: 1 }]) {
      const g = set({ ...t, foeDon });
      play(g, "m");
      expect(targets(g)).toEqual(["a", "b"]);
      take(g, "b");
      finishYes(g);
      expect([given(g, "b", "p2"), active(g, "p2") + rested(g, "p2")]).toEqual([1, 0]);
      expect(pw(g, "b", "p2")).toBe(10000);
    }
  });
  it("the player chooses between an active and a rested one", () => {
    const left = (pool: string) => {
      const g = set({ ...t, foeDon: { active: 2, rested: 2 } });
      play(g, "m");
      for (let i = 0; i < 3 && offers(g).length > 0; i += 1) {
        const o = offers(g);
        take(g, o.find((x) => x.includes(pool)) ?? (o.includes("a") ? "a" : o[0]!));
      }
      expect(given(g, "a", "p2")).toBe(1);
      return [active(g, "p2"), rested(g, "p2")];
    };
    expect([left("active"), left("rested")]).toEqual([[1, 2], [2, 1]]);
  });
  it("may give none", () => {
    const g = set({ ...t, foeDon: { active: 2 } });
    play(g, "m");
    decline(g);
    expect(active(g, "p2")).toBe(2);
  });
  it("does nothing under another Leader, nor with given DON!! only", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R", foeDon: { active: 2 } });
    play(g, "m");
    expect(offers(g)).toEqual([]);
    expect(active(g, "p2")).toBe(2);
    const none = set({ ...t, foeDon: { leader: 2 } });
    play(none, "m");
    finishYes(none);
    expect([given(none, "a", "p2"), given(none, "b", "p2"), given(none, FOE, "p2")]).toEqual([0, 0, 2]);
  });
});

describe("OP15-096 Swallow Bond en Avant", () => {
  const N = "OP15-096";
  it("resting one DON!! trashes five cards from the deck", () => {
    const g = set({ lead: "OP15-022", hand: [`e:${N}`], don: { active: 2 } });
    play(g, "e");
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 1]);
    expect(sorted(trash(g, "p1"))).toEqual(sorted(["e", ...[1, 2, 3, 4, 5].map((n) => top(n))]));
  });
  it("trashes nothing under another Leader, without an active DON!!, or when declined", () => {
    for (const t of [{ lead: "FIX-LEADER-R" }, { lead: "OP15-022", don: { rested: 3 } }]) {
      const g = set({ ...t, hand: [`e:${N}`] });
      if (canPlay(g, "e")) play(g, "e");
      finishYes(g);
      expect(deck(g, "p1")).toHaveLength(20);
    }
    const no = set({ lead: "OP15-022", hand: [`e:${N}`] });
    play(no, "e");
    decline(no);
    expect([active(no, "p1"), deck(no, "p1").length]).toEqual([10, 20]);
  });
  it("as a Counter, trashing a card gives a Leader or Character 3000 for that battle, without any DON!!", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`, "x:FIX-001"], mine: ["a:FIX-001!"], don: {} });
    attackOn(g, "a");
    counterEvent(g, "e");
    yes(g, "x");
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["a", ME]);
      take(g, "a");
    }
    expect(defense(g)).toBe(5000);
    expect(sorted(trash(g, "p1"))).toEqual(["e", "x"]);
    settle(g);
    expect(trash(g, "p1")).toContain("a");
    const lead = set({ turn: "p2", hand: [`e:${N}`, "x:FIX-001"] });
    attackOn(lead);
    counterEvent(lead, "e");
    yes(lead, "x", ME);
    expect(defense(lead)).toBe(8000);
    settle(lead);
    expect(life(lead, "p1")).toHaveLength(3);
    expect(pw(lead, ME)).toBe(5000);
  });
  it("as a Counter gives nothing without another card in the hand", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`] });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP18-071 Trebol", () => {
  const N = "OP18-071";
  it("returning a DON!! saves a Character of the type, or itself", () => {
    for (const id of ["d", "t"]) {
      const g = set({ turn: "p2", mine: [`t:${N}`, "d:OP10-068"], foeHand: [KO5] });
      hitBy(g, id);
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      finishYes(g);
      expect(board(g, "p1")).toEqual(["t", "d"]);
      expect(don(g)).toBe(9);
    }
  });
  it("saves from the hand and the deck too; can be refused", () => {
    const g = set({ turn: "p2", mine: [`t:${N}`, "d:OP10-073"], foeHand: ["ko:OP10-060"] });
    hitBy(g, "d");
    replaceIt(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual(["t", "d"]);
    const no = set({ turn: "p2", mine: [`t:${N}`, "d:OP10-073"], foeHand: [BOUNCE6] });
    hitBy(no, "d");
    refuseReplacement(no);
    expect(hand(no, "p1")).toEqual(["d"]);
    expect(don(no)).toBe(10);
  });
  it("only once per turn", () => {
    const g = set({ turn: "p2", mine: [`t:${N}`, "d:OP10-068"], foeHand: [KO5, "ko2:OP18-115"] });
    hitBy(g, "d");
    replaceIt(g);
    finishYes(g);
    play(g, "ko2");
    accept(g);
    choose(g, "d");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["d"]);
  });
  it("does not save another type, from a battle, or without DON!!", () => {
    const other = set({ turn: "p2", mine: [`t:${N}`, "x:FIX-001"], foeHand: [KO5] });
    hitBy(other, "x");
    expect(trash(other, "p1")).toEqual(["x"]);
    const battle = set({ turn: "p2", mine: [`t:${N}`, "d:OP05-035!"] });
    strike(battle, FOE, "d");
    settle(battle);
    expect(trash(battle, "p1")).toEqual(["d"]);
    const poor = set({ turn: "p2", mine: [`t:${N}`, "d:OP10-068"], foeHand: [KO5], don: {} });
    hitBy(poor, "d");
    expect(trash(poor, "p1")).toEqual(["d"]);
  });
  it("on the opponent's turn under the Leader Sugar has 2000 more and blocks", () => {
    const g = set({ turn: "p2", lead: "OP10-003", mine: [`t:${N}`] });
    expect(pw(g, "t")).toBe(8000);
    attack(g, FOE, ME);
    expect(canBlock(g, "t")).toBe(true);
    expect(pw(set({ lead: "OP10-003", mine: [`t:${N}`] }), "t")).toBe(6000);
    const no = set({ turn: "p2", lead: "OP12-061", mine: [`t:${N}`, "s:OP10-065"] });
    expect(pw(no, "t")).toBe(6000);
    attack(no, FOE, ME);
    expect(canBlock(no, "t")).toBe(false);
  });
});

describe("ST32-003 Dracule Mihawk", () => {
  const N = "ST32-003";
  const pool = ["p:ST12-005", "p2:OP14-033", "s:EB05-015", "six:OP08-099", "x:OP12-076", "l:FIX-002"];
  it("under a <Slash> Leader plays a Perona or a <Slash> Character of cost 5 or less", () => {
    const g = set({ lead: "OP12-020", hand: [`m:${N}`, ...pool] });
    play(g, "m");
    for (const id of ["six", "x"]) expect(targets(g)).not.toContain(id);
    expect(targets(g)).toEqual(expect.arrayContaining(["p", "p2", "s"]));
    take(g, "s");
    expect(board(g, "p1")).toEqual(["m", "s"]);
    expect([rested(g, "p1"), isRested(g, "p1", "s"), offers(g).length]).toEqual([6, false, 0]);
  });
  it("may play nobody, and does nothing under a Leader without <Slash>", () => {
    const g = set({ lead: "OP12-020", hand: [`m:${N}`, ...pool] });
    play(g, "m");
    decline(g);
    expect(board(g, "p1")).toEqual(["m"]);
    const no = set({ lead: "ST29-001", hand: [`m:${N}`, ...pool] });
    play(no, "m");
    expect(offers(no)).toEqual([]);
    expect(board(no, "p1")).toEqual(["m"]);
  });
  it("attacking rests it: draws one and trashes one", () => {
    const g = set({ mine: [`m:${N}`], hand: ["x:FIX-001"] });
    attack(g, "m", FOE);
    expect(targets(g)).toEqual([top(1), "x"].sort());
    take(g, "x");
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(trash(g, "p1")).toEqual(["x"]);
  });
  it("being rested as a cost on the own turn counts too", () => {
    const g = set({ lead: "OP14-020", mine: [`m:${N}`], hand: ["x:FIX-001"], don: { active: 1, rested: 4 } });
    activate(g, ME);
    accept(g);
    take(g, "m");
    for (let i = 0; i < 5 && offers(g).length > 0; i += 1) {
      if (offers(g).includes("x")) take(g, "x");
      else if (offers(g).some((o) => o.startsWith("don-"))) mostDon(g);
      else take(g, offers(g)[0]!);
    }
    expect(isRested(g, "p1", "m")).toBe(true);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
  it("another Character becoming rested, or the opponent's turn, gives nothing", () => {
    const g = set({ mine: [`m:${N}`, "a:FIX-001"], hand: ["x:FIX-001"] });
    attack(g, "a", FOE);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["x"]);
    const foe = set({ turn: "p2", mine: [`m:${N}`], hand: ["x:FIX-001"], foeHand: ["r:OP10-041"] });
    play(foe, "r");
    choose(foe, "m");
    finish(foe);
    expect(isRested(foe, "p1", "m")).toBe(true);
    expect(hand(foe, "p1")).toEqual(["x"]);
  });
});

describe("OP05-106 Shura", () => {
  const N = "OP05-106";
  const looked = ["a:OP05-108", "e:OP05-116", "s:OP15-067", "x:FIX-001", "b:EB02-052", "z:OP05-110"];
  it("takes a Sky Island card of any kind that is not a Shura", () => {
    const g = set({ hand: [`s0:${N}`], top: looked });
    play(g, "s0");
    search(g, ["a", "b", "e"], "e");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["e"]);
    expect(deck(g, "p1")[0]).toBe("z");
    expect(bottom(g, 4)).toEqual(["b", "x", "s", "a"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`s0:${N}`], top: looked });
    play(g, "s0");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "b", "e", "s", "x"]);
  });
  it("[Trigger]: is played, and looks at the deck", () => {
    const g = hit(N, { top: looked });
    trigger(g);
    expect(cardsOnField(g)).toEqual([N]);
    search(g, ["a", "b", "e"], "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("under Enel, played from the last Life card, its player chooses which effect comes first", () => {
    for (const first of ["t", ME]) {
      const g = set({ turn: "p2", lead: "OP05-098", life: [`t:${N}`], top: looked });
      g.state.players.p1.life.splice(1);
      strike(g, FOE, ME);
      trigger(g);
      take(g, `reaction:${first}`);
      pick(g, "e");
      if (offers(g).some((o) => o.startsWith("order:"))) take(g, offers(g)[0]!);
      finishYes(g);
      expect(cardsOnField(g)).toEqual([N]);
      expect(life(g, "p1")).toEqual([first === "t" ? "z" : "a"]);
      expect(hand(g, "p1")).toEqual(first === "t" ? [] : ["e"]);
      expect(trash(g, "p1")).toEqual(first === "t" ? ["e"] : []);
    }
  });
});

describe("OP06-119 Sanji", () => {
  const N = "OP06-119";
  const down = (card: string) => {
    const g = set({ hand: [`s:${N}`], top: [`a:${card}`, "z:FIX-002"] });
    play(g, "s");
    return g;
  };
  it("plays the revealed Character of cost 9", () => {
    const g = down("OP09-119");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    finish(g);
    expect(board(g, "p1")).toEqual(["s", "a"]);
    expect(rested(g, "p1")).toBe(9);
    expect(deck(g, "p1")[0]).toBe("z");
  });
  it("the Character it plays uses its [On Play]", () => {
    const g = down("OP15-047");
    expect(targets(g)).toEqual([]);
    const s = down("OP13-065");
    take(s, "a");
    expect(board(s, "p1")).toEqual(["s", "a"]);
    if (offers(s).length > 0) finish(s);
    expect(deck(s, "p1")).toHaveLength(21);
  });
  it("puts it at the bottom when it is not played", () => {
    const g = down("EB02-042");
    decline(g);
    expect(board(g, "p1")).toEqual(["s"]);
    expect([deck(g, "p1")[0], bottom(g, 1)[0]]).toEqual(["z", "a"]);
  });
  it("does not play cost 10, a Sanji, an Event or a Stage", () => {
    for (const card of ["OP09-118", "OP15-047", "OP05-019", "OP06-117"]) {
      const g = down(card);
      expect(targets(g)).toEqual([]);
      finish(g);
      expect(board(g, "p1")).toEqual(["s"]);
      expect([deck(g, "p1")[0], bottom(g, 1)[0]]).toEqual(["z", "a"]);
    }
  });
});

describe("OP07-057 Perfume Femur", () => {
  const N = "OP07-057";
  const t = { lead: "OP14-041", hand: [`e:${N}`], mine: ["w:ST17-005", "x:FIX-001"], theirs: ["k:ST33-001"] };
  it("offers the Leader and Characters of the type, and gives 2000 for the turn", () => {
    const g = set({ ...t, theirs: ["k:ST33-001", "f:ST17-005"] });
    play(g, "e");
    expect(targets(g)).toEqual([ME, "w"].sort());
    const before = pw(g, "w");
    take(g, "w");
    expect(pw(g, "w")).toBe(before + 2000);
    untilTurn(g, 12);
    expect(pw(g, "w")).toBe(before);
  });
  it("the chosen card cannot be blocked, the others can", () => {
    for (const [picked, attacker, can] of [[ME, ME, false], [ME, "x", true], ["w", ME, true]] as const) {
      const g = set(t);
      play(g, "e");
      take(g, picked);
      attack(g, attacker, FOE);
      expect(canBlock(g, "k")).toBe(can);
    }
  });
  it("may choose nobody, and does not offer another Leader", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    play(g, "e");
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["w"]);
      decline(g);
    }
    expect(pw(g, ME)).toBe(5000);
    attack(g, ME, FOE);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("[Trigger]: draws one", () => {
    const g = hit(N);
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP10-060 Barrier-Barrier Pistol", () => {
  const N = "OP10-060";
  const foes = ["a:FIX-001", "six:P-022", "seven:EB02-001"];
  it("puts one of 6000 or less under its owner's deck", () => {
    const g = set({ hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: foes });
    play(g, "e");
    expect(targets(g)).toEqual(["a", "six"]);
    take(g, "six");
    expect(board(g, "p2")).toEqual(["a", "seven"]);
    expect(bottom(g, 1, "p2")).toEqual(["six"]);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("looks at the present power: 7000 less 1000 is enough", () => {
    const g = set({ lead: "ST37-001", hand: [`e:${N}`], mine: ["n:EB03-006"], theirs: ["seven:EB02-001"] });
    activate(g, "n");
    choose(g, "seven");
    play(g, "e");
    choose(g, "seven");
    expect(board(g, "p2")).toEqual([]);
  });
  it("may choose nobody", () => {
    const g = set({ hand: [`e:${N}`], theirs: foes });
    play(g, "e");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("[Trigger]: the same; DON!! given on the opponent's turn counts", () => {
    const g = hit(N, { theirs: foes, foeDon: { active: 1, on: { six: 1 } } });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect(bottom(g, 1, "p2")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});
/** Can the player answer "none" to an "up to 1 DON!!" being asked? */
const mayRefuseDon = (g: Game) => canDecline(g) || offers(g).includes("don-0");
const refuseDon = (g: Game) => {
  if (canDecline(g)) decline(g);
  else take(g, "don-0");
};

describe("OP13-068 Douglas Bullet", () => {
  const N = "OP13-068";
  it("has 2000 more with eight DON!! on the field, given ones included, on both turns", () => {
    const at = (don: Dons, turn: PlayerId = "p1") => pw(set({ turn, mine: [`b:${N}`], don }), "b");
    expect([at({ active: 7 }), at({ active: 8 }), at({ active: 3, rested: 3, leader: 2 }), at({ rested: 8 }, "p2"), at({ active: 7 }, "p2")]).toEqual([4000, 6000, 6000, 6000, 4000]);
  });
  it("adds a rested DON!! under a Leader whose type includes the words", () => {
    for (const lead of ["OP13-003", "OP12-001"]) {
      const g = set({ lead, hand: [`b:${N}`], don: { active: 7 } });
      play(g, "b");
      finishYes(g);
      expect([active(g, "p1"), rested(g, "p1"), pw(g, "b")]).toEqual([4, 4, 6000]);
    }
  });
  it("may add none", () => {
    const g = set({ lead: "OP13-003", hand: [`b:${N}`], don: { active: 7 } });
    play(g, "b");
    expect(mayRefuseDon(g)).toBe(true);
    refuseDon(g);
    expect(don(g)).toBe(7);
  });
  it("adds none under another Leader, or with an empty DON!! deck", () => {
    const g = set({ hand: [`b:${N}`], don: { active: 7 } });
    play(g, "b");
    finishYes(g);
    expect(don(g)).toBe(7);
    const full = set({ lead: "OP13-003", hand: [`b:${N}`] });
    play(full, "b");
    finishYes(full);
    expect(don(full)).toBe(10);
  });
});

describe("OP13-072 Buggy", () => {
  const N = "OP13-072";
  const down = (t: Table) => {
    const g = set({ lead: "OP13-003", hand: [`b:${N}`], mine: ["m:FIX-001"], ...t });
    play(g, "b");
    return g;
  };
  it("adds a rested DON!! when one is given to the Leader or to a Character", () => {
    for (const given of [{ leader: 1 }, { on: { m: 1 } }]) {
      for (const lead of ["OP13-003", "OP12-001"]) {
        const g = down({ lead, don: { active: 3, ...given } });
        finishYes(g);
        expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 3]);
      }
    }
  });
  it("may add none", () => {
    const g = down({ don: { active: 3, leader: 1 } });
    expect(mayRefuseDon(g)).toBe(true);
    refuseDon(g);
    expect(don(g)).toBe(4);
  });
  it("adds none without a given DON!!, when only the opponent has one given, or under another Leader", () => {
    for (const t of [{ don: { active: 3 } }, { don: { active: 3 }, foeDon: { leader: 2 } }, { lead: "FIX-LEADER-R", don: { active: 3, leader: 1 } }]) {
      const g = down(t);
      const before = don(g);
      finishYes(g);
      expect(don(g)).toBe(before);
      expect(rested(g, "p1")).toBe(2);
    }
  });
});

describe("OP13-075 Guess We'll Have Another Scrap", () => {
  const N = "OP13-075";
  const main = (t: Table) => {
    const g = set({ lead: "OP13-003", hand: [`e:${N}`], don: { active: 4, leader: 1 }, ...t });
    if (canPlay(g, "e")) play(g, "e");
    return g;
  };
  it("resting one more DON!! adds a rested one", () => {
    const g = main({});
    accept(g);
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1"), don(g)]).toEqual([2, 3, 6]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("may be declined, and may add none", () => {
    const g = main({});
    decline(g);
    expect([active(g, "p1"), don(g)]).toEqual([3, 5]);
    const none = main({});
    accept(none);
    expect(mayRefuseDon(none)).toBe(true);
    refuseDon(none);
    expect([active(none, "p1"), don(none)]).toEqual([2, 5]);
  });
  it("adds none without a given DON!!, under another Leader of the type, or with no DON!! left to rest", () => {
    for (const t of [{ don: { active: 5 } }, { lead: "OP12-001" }, { don: { active: 1, rested: 2, leader: 1 } }]) {
      const g = main(t);
      const before = don(g);
      finishYes(g);
      expect(don(g)).toBe(before);
    }
  });
  it("as a Counter gives any Leader 3000 for that battle, and no Character", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], don: { active: 1 } });
    attackOn(g);
    counterEvent(g, "e");
    expect([defense(g), active(g, "p1")]).toEqual([8000, 0]);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
    const c = set({ turn: "p2", hand: [`e:${N}`], mine: ["a:FIX-001!"] });
    attackOn(c, "a");
    if (canCounter(c, "e")) counterEvent(c, "e");
    expect(defense(c)).toBe(2000);
  });
});

describe("OP14-086 Miss Doublefinger(Zala)", () => {
  const N = "OP14-086";
  const mine = [`z:${N}`, "b:EB05-045", "f:EB01-061", "x:FIX-001"];
  it("with seven cards in the trash has 1000 more, and the type costs 2 more", () => {
    for (const turn of ["p1", "p2"] as const) {
      const g = set({ turn, mine, theirs: ["o:EB05-045"], trash: many(7) });
      expect([pw(g, "z"), pw(g, "b")]).toEqual([7000, 3000]);
      expect(["z", "b", "f", "x"].map((id) => cost(g.state, "p1", id))).toEqual([7, 4, 6, 1]);
      expect(cost(g.state, "p2", "o")).toBe(2);
    }
  });
  it("with six, or seven in the opponent's trash, gives nothing", () => {
    for (const t of [{ trash: many(6) }, { foeTrash: many(7) }]) {
      const g = set({ mine, ...t });
      expect(pw(g, "z")).toBe(6000);
      expect(["z", "b", "f"].map((id) => cost(g.state, "p1", id))).toEqual([5, 2, 4]);
    }
  });
  it("two of them add up for the cost, not for the power", () => {
    const g = set({ mine: [`z:${N}`, `z2:${N}`], trash: many(7) });
    expect([cost(g.state, "p1", "z"), cost(g.state, "p1", "z2"), pw(g, "z")]).toEqual([9, 9, 7000]);
  });
  it("does not raise the cost of cards in the hand", () => {
    const g = set({ mine: [`z:${N}`], trash: many(7), hand: ["b:EB05-045"], don: { active: 2 } });
    expect(canPlay(g, "b")).toBe(true);
  });
  it("the raised cost protects from a K.O. by cost", () => {
    const g = set({ turn: "p2", mine: [`z:${N}`, "x:FIX-001"], trash: many(7), foeHand: [KO5] });
    play(g, "ko");
    accept(g);
    expect(targets(g)).toEqual(["x"]);
  });
});

describe("OP15-046 Sabo", () => {
  const N = "OP15-046";
  it("blocks when it is active", () => {
    for (const [spec, can] of [[`s:${N}`, true], [`s:${N}!`, false]] as const) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "s")).toBe(can);
    }
  });
  const down = (t: Table) => {
    const g = set({ lead: "OP15-039", ...t, hand: [`s:${N}`, ...(t.hand ?? [])] });
    play(g, "s");
    return g;
  };
  it("activates a Dressrosa Event of the hand without paying for it", () => {
    const g = down({ hand: ["e:OP10-059", "n:OP05-057", "c:ST17-005"], top: ["a:OP15-047", "b:FIX-001"], don: { active: 7 } });
    expect(targets(g)).toEqual(["e"]);
    take(g, "e");
    search(g, ["a"], "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["n", "c", "a"]);
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(rested(g, "p1")).toBe(7);
  });
  it("an Event whose own cost cannot be paid does nothing", () => {
    const g = down({ hand: ["e:OP13-019"], theirs: ["f:FIX-002", "k:FIX-001"] });
    expect(active(g, "p1")).toBe(3);
    if (offers(g).includes("e")) take(g, "e");
    finishYes(g);
    expect(board(g, "p2")).toEqual(["f", "k"]);
    expect(active(g, "p1")).toBe(3);
  });
  it("counts as activating an Event: the Leader Lucy can draw", () => {
    const g = down({ lead: "OP15-002", hand: ["e:OP15-019"] });
    take(g, "e");
    finish(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
    activate(g, ME);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
  it("cannot use the [Counter] of an Event", () => {
    const g = down({ hand: ["e:OP05-095"], trash: many(16), theirs: ["a:FIX-001"] });
    if (offers(g).includes("e")) take(g, "e");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p2")).toEqual(["a"]);
    expect([pw(g, ME), pw(g, "s")]).toEqual([5000, 9000]);
  });
  it("may activate none, and does nothing under another Leader", () => {
    const g = down({ hand: ["e:OP10-059"] });
    decline(g);
    expect(hand(g, "p1")).toEqual(["e"]);
    const no = down({ lead: "ST29-001", hand: ["e:OP10-059"] });
    expect(offers(no)).toEqual([]);
    expect(hand(no, "p1")).toEqual(["e"]);
  });
});

describe("OP16-005 Thatch", () => {
  const N = "OP16-005";
  const least = (mine: string[], t: Table = {}) => {
    for (let n = 1; n <= 8; n += 1)
      if (canPlay(set({ ...t, hand: [`t:${N}`], mine, don: { active: n, ...t.don } }), "t")) return n;
    return 9;
  };
  it("costs 5 with a Character of the type at 8000, 8 without", () => {
    expect(least([])).toBe(8);
    expect(least(["a:OP16-004"])).toBe(5);
    expect(least(["a:OP16-016"])).toBe(5);
    expect(least([`a:${N}`])).toBe(5);
  });
  it("neither 7000, nor another type, nor the opponent's Character is enough", () => {
    expect(least(["a:OP13-049"])).toBe(8);
    expect(least(["a:EB02-043"])).toBe(8);
    expect(least([], { theirs: ["a:OP16-004"] })).toBe(8);
  });
  it("counts the present power, and only once", () => {
    expect(least(["a:OP13-049"], { don: { on: { a: 1 } } })).toBe(5);
    expect(least(["a:OP16-004", "b:OP16-016"])).toBe(5);
  });
  it("rests five DON!! when played cheaper; on the field it costs 8", () => {
    const g = set({ hand: [`t:${N}`], mine: ["a:OP16-004"] });
    play(g, "t");
    expect([rested(g, "p1"), cost(g.state, "p1", "t")]).toEqual([5, 8]);
  });
  it("blocks when it is active", () => {
    for (const [spec, can] of [[`t:${N}`, true], [`t:${N}!`, false]] as const) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "t")).toBe(can);
    }
  });
});

describe("ST37-009 Igaram", () => {
  const N = "ST37-009";
  it("goes under the deck to save a Character of the type, from a K.O., the hand or the deck", () => {
    for (const ko of ["ko:OP18-115", "ko:OP09-058", "ko:OP10-060"]) {
      const g = set({ turn: "p2", mine: [`i:${N}`, "a:ST37-004"], foeHand: [ko] });
      hitBy(g, "a");
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      expect(board(g, "p1")).toEqual(["a"]);
      expect(bottom(g, 1)).toEqual(["i"]);
      expect(trash(g, "p1")).toEqual([]);
    }
  });
  it("can use it on itself", () => {
    const g = set({ turn: "p2", mine: [`i:${N}`, "a:ST37-004"], foeHand: [KO5] });
    hitBy(g, "i");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect(bottom(g, 1)).toEqual(["i"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("can be refused", () => {
    const g = set({ turn: "p2", mine: [`i:${N}`, "a:ST37-004"], foeHand: [KO5] });
    hitBy(g, "a");
    refuseReplacement(g);
    expect(board(g, "p1")).toEqual(["i"]);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
  it("does not save another type, or from a battle", () => {
    const g = set({ turn: "p2", mine: [`i:${N}`, "x:FIX-001"], foeHand: [KO5] });
    hitBy(g, "x");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual(["x"]);
    const b = set({ turn: "p2", mine: [`i:${N}`, "a:EB05-045!", "k:ST37-009!"] });
    strike(b, FOE, "k");
    settle(b);
    expect(trash(b, "p1")).toEqual(["k"]);
    expect(board(b, "p1")).toEqual(["i", "a"]);
  });
  it("does not save from the player's own effect", () => {
    const g = set({ mine: [`i:${N}`, "a:ST37-009"], hand: ["e:OP05-057"] });
    play(g, "e");
    choose(g, ME, "a");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["i"]);
  });
});

describe("OP06-007 Shanks", () => {
  const N = "OP06-007";
  it("K.O.s one of 10000 or less, of the opponent only", () => {
    const g = set({ hand: [`s:${N}`], mine: ["m:FIX-001"], theirs: ["a:EB02-004", "b:OP08-043", "c:FIX-001"] });
    play(g, "s");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(offers(g)).toEqual([]);
  });
  it("may K.O. nobody", () => {
    const g = set({ hand: [`s:${N}`], theirs: ["a:EB02-004", "c:FIX-001"] });
    play(g, "s");
    decline(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
});

describe("OP08-076 It's to Die For...", () => {
  const N = "OP08-076";
  const run = (theirs: string[], n = 4) => {
    const g = set({ hand: [`e:${N}`], theirs, don: { active: n } });
    play(g, "e");
    return g;
  };
  it("adds one active DON!!, two against a Character of 6000", () => {
    const one = run(["a:OP05-035"]);
    finishYes(one);
    expect([active(one, "p1"), rested(one, "p1")]).toEqual([2, 3]);
    const two = run(["a:P-022"]);
    finishYes(two);
    expect([active(two, "p1"), rested(two, "p1")]).toEqual([3, 3]);
  });
  it("may add none first and one after, or none at all", () => {
    const g = run(["a:P-022"]);
    expect(mayRefuseDon(g)).toBe(true);
    refuseDon(g);
    finishYes(g);
    expect(don(g)).toBe(5);
    const none = run(["a:P-022"]);
    refuseDon(none);
    refuseDon(none);
    expect(don(none)).toBe(4);
  });
  it("adds only what the DON!! deck holds; the player's own Character does not count", () => {
    const g = run(["a:P-022"], 9);
    finishYes(g);
    expect(don(g)).toBe(10);
    const own = set({ hand: [`e:${N}`], mine: ["a:P-022"], don: { active: 4 } });
    play(own, "e");
    finishYes(own);
    expect(don(own)).toBe(5);
  });
  it("[Trigger]: adds one active DON!!, whatever the opponent has", () => {
    const g = hit(N, { theirs: ["a:P-022"], don: { rested: 2 } });
    trigger(g);
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP09-107 Nico Robin", () => {
  const N = "OP09-107";
  it("trashes the opponent's top Life card when it has three", () => {
    const g = set({ hand: [`r:${N}`], foeLife: ["t:ST29-005"] });
    play(g, "r");
    choose(g, "t");
    expect(trash(g, "p2")).toEqual(["t"]);
    expect([life(g, "p2").length, hand(g, "p2").length, board(g, "p2").length]).toEqual([2, 0, 0]);
  });
  it("may trash none, and does nothing against two", () => {
    const g = set({ hand: [`r:${N}`] });
    play(g, "r");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p2")).toHaveLength(3);
    const two = set({ hand: [`r:${N}`], foeLife: 2 });
    play(two, "r");
    expect(offers(two)).toEqual([]);
    expect(life(two, "p2")).toHaveLength(2);
  });
  it("[Trigger]: plays a yellow Character of cost 3 or less from the hand", () => {
    const h = ["a:OP05-110", "b:EB05-058", "r:EB01-005", "ev:OP05-115"];
    const g = hit(N, { hand: h });
    expect(triggerTargets(g)).toEqual(["a"]);
    triggerOn(g, "a");
    expect(board(g, "p1")).toEqual(["a"]);
    expect([active(g, "p1"), trash(g, "p1")]).toEqual([10, ["t"]]);
  });
});
describe("OP09-108 Bartholomew Kuma", () => {
  const N = "OP09-108";
  const lead = "OP07-001";
  it("[Trigger]: is played with five Life cards in all, itself not counted", () => {
    const g = hit(N, { lead });
    expect(life(g, "p1").length + life(g, "p2").length).toBe(5);
    trigger(g);
    expect(cardsOnField(g)).toEqual([N]);
    expect([active(g, "p1"), trash(g, "p1").length, hand(g, "p1").length]).toEqual([10, 0, 0]);
  });
  it("is not played with six, or under another Leader", () => {
    for (const t of [{ lead, foeLife: 4 }, { lead: "FIX-LEADER-R" }, { lead, life: [`t:${N}`, "b:FIX-001", "c:FIX-001", "d:FIX-001"] }]) {
      const g = hit(N, t);
      if (canTrigger(g)) trigger(g);
      settle(g);
      expect(board(g, "p1")).toEqual([]);
    }
  });
});

describe("OP09-119 Monkey.D.Luffy", () => {
  const N = "OP09-119";
  const down = (t: Table = {}) => {
    const g = set({ hand: [`l:${N}`], ...t });
    play(g, "l");
    return g;
  };
  const back = (g: Game, n: number, pool = "rested") => {
    accept(g);
    if (offers(g).includes(`return:${n}`)) take(g, `return:${n}`);
    pay(g, n, pool);
  };
  it("returning one DON!! draws one and lets it attack at once", () => {
    const g = down();
    back(g, 1);
    expect(don(g)).toBe(9);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(canAttack(g, "l", FOE)).toBe(true);
  });
  it("returning more, given ones too, still draws only one", () => {
    const g = down({ don: { active: 9, leader: 1 } });
    accept(g);
    expect(offers(g)).toEqual(expect.arrayContaining(["return:1", "return:10"]));
    take(g, "return:3");
    pay(g, 3, "p1-leader");
    expect([don(g), hand(g, "p1").length]).toEqual([7, 1]);
  });
  it("the Leader that counts two returned DON!! sees them", () => {
    for (const n of [1, 2]) {
      const g = down({ lead: "OP09-061", don: { active: 9 } });
      back(g, n);
      finishYes(g);
      expect(don(g)).toBe(n === 1 ? 8 : 9);
      expect(active(g, "p1")).toBe(n === 1 ? 0 : 1);
    }
  });
  it("may be declined: no card, no attack", () => {
    const g = down();
    decline(g);
    expect([don(g), hand(g, "p1").length, canAttack(g, "l")]).toEqual([10, 0, false]);
  });
});

describe("OP13-065 Shanks", () => {
  const N = "OP13-065";
  const looked = ["a:OP13-072", "f:EB01-041", "s:OP12-007", "e:OP13-075", "x:P-104", "z:OP13-072"];
  it("takes a card whose type includes the words, of any kind, never a Shanks", () => {
    const g = set({ hand: [`s0:${N}`], top: looked });
    play(g, "s0");
    search(g, ["a", "e", "f"], "f");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["f"]);
    expect(deck(g, "p1")[0]).toBe("z");
    expect(bottom(g, 4)).toEqual(["x", "e", "s", "a"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`s0:${N}`], top: looked });
    play(g, "s0");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "e", "f", "s", "x"]);
  });
});

describe("ST34-002 Charlotte Cracker", () => {
  const N = "ST34-002";
  const down = (t: Table = {}) => {
    const g = set({ lead: "OP08-058", hand: [`c:${N}`], theirs: ["a:FIX-002", "b:FIX-001", "k:OP05-035"], don: { active: 5 }, ...t });
    play(g, "c");
    return g;
  };
  it("adds a rested DON!! and K.O.s one of cost 2 or less", () => {
    const g = down();
    if (offers(g).includes("don-1")) take(g, "don-1");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 5]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("lets the player add no DON!!", () => {
    expect(offers(down())).toContain("don-1");
  });
  it("may K.O. nobody; adds the DON!! without a target too", () => {
    const g = down();
    if (offers(g).includes("don-1")) take(g, "don-1");
    decline(g);
    expect([board(g, "p2").length, don(g)]).toEqual([3, 6]);
    const none = down({ theirs: ["k:OP05-035"] });
    finishYes(none);
    expect([board(none, "p2").length, don(none)]).toEqual([1, 6]);
  });
  it("K.O.s with an empty DON!! deck", () => {
    const g = down({ don: { active: 10 } });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([don(g), trash(g, "p2")]).toEqual([10, ["b"]]);
  });
  it("under another Leader does neither", () => {
    const g = down({ lead: "FIX-LEADER-R" });
    finishYes(g);
    expect([don(g), board(g, "p2").length]).toEqual([5, 3]);
  });
});

describe("EB05-037 Black Maria", () => {
  const N = "EB05-037";
  const looked = ["a:EB05-032", "x:FIX-001", "e:EB04-040", "z:EB05-032"];
  it("takes an Animal Kingdom Pirates card of any kind among three", () => {
    const g = set({ hand: [`m:${N}`], top: looked });
    play(g, "m");
    search(g, ["a", "e"], "a");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(deck(g, "p1")[0]).toBe("z");
    expect(bottom(g, 2)).toEqual(["e", "x"]);
  });
  it("may take another copy of itself, or nothing", () => {
    const g = set({ hand: [`m:${N}`], top: [`m2:${N}`, "x:FIX-001", "y:FIX-001"] });
    play(g, "m");
    search(g, ["m2"], "m2");
    finish(g);
    expect(hand(g, "p1")).toEqual(["m2"]);
    const none = set({ hand: [`m:${N}`], top: looked });
    play(none, "m");
    decline(none);
    finish(none);
    expect(hand(none, "p1")).toEqual([]);
    expect(sorted(bottom(none, 3))).toEqual(["a", "e", "x"]);
  });
});

describe("OP07-104 Nico Robin", () => {
  const N = "OP07-104";
  it("[Trigger]: draws two under an Egghead Leader, and is trashed", () => {
    const g = hit(N, { lead: "ST29-001" });
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("draws nothing under another Leader", () => {
    const g = hit(N);
    if (canTrigger(g)) trigger(g);
    settle(g);
    expect(hand(g, "p1")).not.toContain(top(1));
    expect(deck(g, "p1")).toHaveLength(20);
  });
});

describe("OP15-047 Sanji", () => {
  const N = "OP15-047";
  it("blocks when it is active", () => {
    for (const [spec, can] of [[`s:${N}`, true], [`s:${N}!`, false]] as const) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "s")).toBe(can);
    }
  });
  const t = { hand: [`s:${N}`], mine: ["a:FIX-002", "b:FIX-002"], theirs: ["k:ST33-001"] };
  it("one own Character cannot be blocked during this turn", () => {
    const g = set(t);
    play(g, "s");
    expect(targets(g)).toEqual(["a", "b", "s"]);
    take(g, "a");
    attack(g, "a", FOE);
    expect(canBlock(g, "k")).toBe(false);
    settle(g);
    attack(g, "b", FOE);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("it is over on the next own turn", () => {
    const g = set({ ...t, theirs: ["k:ST33-001"] });
    play(g, "s");
    take(g, "a");
    untilTurn(g, 13);
    attack(g, "a", FOE);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("may choose nobody, and can choose itself", () => {
    const g = set(t);
    play(g, "s");
    decline(g);
    attack(g, "a", FOE);
    expect(canBlock(g, "k")).toBe(true);
    const own = set({ ...t, mine: [] });
    play(own, "s");
    choose(own, "s");
    expect(canAttack(own, "s")).toBe(false);
  });
});

describe("OP15-103 Genbo", () => {
  const N = "OP15-103";
  it("[Trigger]: draws one, and is played with two Life cards left", () => {
    const g = hit(N);
    trigger(g);
    expect(life(g, "p1")).toHaveLength(2);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(cardsOnField(g)).toEqual([N]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("with three left only draws, and is trashed", () => {
    const g = hit(N, { life: [`t:${N}`, "b:FIX-001", "c:FIX-001", "d:FIX-001"] });
    trigger(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(board(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("ST17-004 Boa Hancock", () => {
  const N = "ST17-004";
  it("blocks when it is active", () => {
    for (const [spec, can] of [[`h:${N}`, true], [`h:${N}!`, false]] as const) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "h")).toBe(can);
    }
  });
  const t = { lead: "OP14-020", hand: [`h:${N}`], mine: ["w:ST17-005", "x:FIX-001"], top: ["a:FIX-001", "b:FIX-002", "c:FIX-001"] };
  /** Puts the looked cards back in this order, `up` of them on top. */
  const place = (g: Game, permutation: string, up: number) => {
    const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:"));
    const optionId = `order:${permutation}|${up}`;
    g.submit({ ...asked, optionId, actionId: asked.actionId.replace(/order:.*$/, optionId) } as typeof asked);
  };
  it("puts the three cards all on top or all at the bottom, in any order", () => {
    const orders = ["0,1,2", "0,2,1", "1,0,2", "1,2,0", "2,0,1", "2,1,0"];
    const all = ["a,b,c", "a,c,b", "b,a,c", "b,c,a", "c,a,b", "c,b,a"];
    const after = (permutation: string, up: number) => {
      const g = set(t);
      play(g, "h");
      place(g, permutation, up);
      return g;
    };
    const ups = orders.map((o) => after(o, 3));
    expect(ups.map((g) => deck(g, "p1").slice(0, 3).join()).sort()).toEqual(all);
    expect(deck(ups[0]!, "p1")[3]).toBe(top(1));
    const downs = orders.map((o) => after(o, 0));
    expect(downs.map((g) => bottom(g, 3).join()).sort()).toEqual(all);
    expect(deck(downs[0]!, "p1")[0]).toBe(top(1));
    expect(() => after("0,1,2", 1)).toThrow();
  });
  it("then gives a rested DON!! to a Leader or Character of the type, itself included", () => {
    const g = set(t);
    play(g, "h");
    place(g, "0,1,2", 3);
    expect(targets(g)).toEqual(["h", ME, "w"].sort());
    take(g, "w");
    expect([given(g, "w"), active(g, "p1"), rested(g, "p1")]).toEqual([1, 6, 3]);
    expect(offers(g)).toEqual([]);
  });
  it("may give none, and does not offer another Leader", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    play(g, "h");
    place(g, "0,1,2", 3);
    expect(targets(g)).toEqual(["h", "w"]);
    decline(g);
    expect(rested(g, "p1")).toBe(4);
  });
});

describe("EB01-056 Charlotte Flampe", () => {
  const N = "EB01-056";
  const lifeCards = ["a:FIX-001", "b:FIX-001", "c:FIX-002"];
  it("takes the top or the bottom Life card and draws one", () => {
    for (const id of ["a", "c"]) {
      const g = set({ hand: [`f:${N}`], life: lifeCards });
      play(g, "f");
      accept(g);
      expect(targets(g)).toEqual(["a", "c"]);
      take(g, id);
      expect(hand(g, "p1")).toEqual([id, top(1)]);
      expect(life(g, "p1")).toEqual(["a", "b", "c"].filter((x) => x !== id));
    }
  });
  it("may be declined", () => {
    const g = set({ hand: [`f:${N}`], life: lifeCards });
    play(g, "f");
    decline(g);
    expect([hand(g, "p1").length, life(g, "p1").length]).toEqual([0, 3]);
  });
  it("works with the last Life card, and draws nothing without Life", () => {
    const g = set({ hand: [`f:${N}`], life: 1 });
    play(g, "f");
    accept(g);
    choose(g, "p1-l-1");
    expect([hand(g, "p1").length, life(g, "p1").length]).toEqual([2, 0]);
    const none = set({ hand: [`f:${N}`], life: 0 });
    play(none, "f");
    expect(offers(none)).toEqual([]);
    expect(hand(none, "p1")).toEqual([]);
  });
  it("a card with a [Trigger] taken this way does not activate it", () => {
    const g = set({ hand: [`f:${N}`], life: ["a:OP07-057"] });
    play(g, "f");
    accept(g);
    choose(g, "a");
    expect(canTrigger(g)).toBe(false);
    expect(hand(g, "p1")).toEqual(["a", top(1)]);
  });
});
