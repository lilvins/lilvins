// Referee tests, group G33: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canCounter, canDecline, canPlay, canTrigger, cards, choose, counterEvent, defense, deck, decline, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, toCounter, trash, trigger, untilTurn } from "./C-help.js";
import { mayReplace, replaceIt } from "./b-kit.js";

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
  if (t.foeTired) b.withRestedLeader("p2");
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
  if (canTrigger(g)) trigger(g);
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

const B3 = "OP09-094"; // black, cost 3
const B4 = "OP06-094"; // black, cost 4
const B1 = "ST14-008"; // black, cost 1
const SAINT = "OP13-085"; // Celestial Dragons, cost 2, no effect
const theCost = (g: Game, id: string, p: PlayerId = "p2") => cost(g.state, p, id);
const stand = (g: Game, id: string) => {
  (g.state.players.p1.board.find((c) => c.instanceId === id) as { rested: boolean }).rested = false;
};
/** Attacks and says yes to the optional effect. */
const attackYes = (g: Game, a: string, b = FOE) => {
  attack(g, a, b);
  accept(g);
};
const playYes = (g: Game, id: string) => {
  play(g, id);
  accept(g);
};

describe("OP05-078 Punk Rotten", () => {
  const T0: Table = { lead: "ST10-003", mine: ["k:OP05-064", `x:${base}`], hand: ["e:OP05-078"], don: { active: 3, rested: 1 } };
  const returnDon = (g: Game) => choose(g, offers(g).find((o) => o.startsWith("return-don")) ?? "none");
  it("returns one DON!! and gives 5000 to a Kid Pirates card until the turn ends", () => {
    const g = set(T0);
    playYes(g, "e");
    returnDon(g);
    expect(don(g)).toBe(3);
    expect(targets(g)).toEqual(["k", ME].sort());
    take(g, "k");
    expect(pw(g, "k")).toBe(7000);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(2000);
  });
  it("can go to the Leader, or to nobody", () => {
    const g = set(T0);
    playYes(g, "e");
    returnDon(g);
    const before = pw(g, ME);
    take(g, ME);
    expect(pw(g, ME)).toBe(before + 5000);
    const h = set(T0);
    playYes(h, "e");
    returnDon(h);
    decline(h);
    expect([don(h), pw(h, "k")]).toEqual([3, 2000]);
  });
  it("gives nothing when no DON!! is returned", () => {
    const g = set(T0);
    play(g, "e");
    take(g, "skip");
    expect([don(g), pw(g, "k"), offers(g).length]).toEqual([4, 2000, 0]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("offers no other card", () => {
    const g = set({ ...T0, lead: undefined, mine: [`x:${base}`] });
    if (canPlay(g, "e")) playYes(g, "e");
    returnDon(g);
    expect(targets(g)).toEqual([]);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Trigger] adds an active DON!!, if one is left", () => {
    const g = hit("OP05-078", { don: { active: 2, rested: 1 } });
    mostDon(g);
    choose(g, "apply");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 1]);
    const h = hit("OP05-078");
    expect(don(h)).toBe(10);
  });
});

describe("OP05-079 Viola", () => {
  const foeTrash = ["a", "b", "d", "e"].map((x) => `${x}:${base}`);
  it("has the opponent choose three of their trash and their order", () => {
    const g = set({ hand: ["c:OP05-079"], foeTrash, trash: [`m:${base}`] });
    play(g, "c");
    expect(g.player).toBe("p2");
    choose(g, "e", "a", "b");
    finish(g);
    expect(trash(g, "p2")).toEqual(["d"]);
    expect(deck(g, "p2").slice(-3)).toEqual(["e", "a", "b"]);
    expect(trash(g, "p1")).toEqual(["m"]);
    expect(g.player).toBe("p1");
  });
  it("cannot be refused, and nobody sends back more than three", () => {
    const g = set({ hand: ["c:OP05-079"], foeTrash });
    play(g, "c");
    expect(canDecline(g)).toBe(false);
    choose(g, "e", "a", "b");
    expect(targets(g).filter((o) => !o.startsWith("order"))).toEqual([]);
  });
  it("takes two when there are only two, and none when there are none", () => {
    const g = set({ hand: ["c:OP05-079"], foeTrash: foeTrash.slice(0, 2) });
    play(g, "c");
    choose(g, "b", "a");
    finish(g);
    expect(trash(g, "p2")).toEqual([]);
    expect(deck(g, "p2")).toHaveLength(22);
    const h = set({ hand: ["c:OP05-079"] });
    play(h, "c");
    expect([offers(h).length, deck(h, "p2").length]).toEqual([0, 20]);
  });
});

describe("OP05-080 Elizabello II", () => {
  const go = (n: number) => {
    const g = set({ mine: ["c:OP05-080"], trash: same(n, "t") });
    attack(g, "c", FOE);
    return g;
  };
  const pay = (g: Game) => {
    accept(g);
    for (let i = 0; i < 20; i += 1) if (offers(g).includes(`t${i}`)) take(g, `t${i}`);
    choose(g, "c");
  };
  it("gives the power to itself only", () => {
    const g = go(20);
    accept(g);
    for (let i = 0; i < 20; i += 1) choose(g, `t${i}`);
    expect(targets(g)).not.toContain(ME);
    expect(pw(g, "c")).toBe(15000);
  });
  it("shuffles twenty back, hits for two with 15000, for this battle only", () => {
    const g = go(21);
    pay(g);
    expect(trash(g, "p1")).toEqual(["t20"]);
    expect(deck(g, "p1")).toHaveLength(40);
    expect(deck(g, "p1").slice(-20)).not.toEqual(same(20, "t").map((s) => s.split(":")[0]));
    expect(pw(g, "c")).toBe(15000);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
    expect(pw(g, "c")).toBe(5000);
  });
  it("works with exactly twenty, not with nineteen", () => {
    const g = go(20);
    pay(g);
    expect([trash(g, "p1").length, pw(g, "c")]).toEqual([0, 15000]);
    const h = go(19);
    expect(offers(h)).toEqual([]);
    expect(pw(h, "c")).toBe(5000);
    settle(h);
    expect(life(h, "p2")).toHaveLength(2);
  });
  it("can be refused", () => {
    const g = go(20);
    decline(g);
    expect([trash(g, "p1").length, pw(g, "c")]).toEqual([20, 5000]);
  });
  it("works once in a turn", () => {
    const g = go(41);
    pay(g);
    settle(g);
    stand(g, "c");
    attack(g, "c", FOE);
    expect(offers(g)).toEqual([]);
    expect(pw(g, "c")).toBe(5000);
  });
});

describe("OP05-081 One-Legged Toy Soldier", () => {
  it("is trashed, even just played, to take 3 cost from one opposing Character this turn", () => {
    const g = set({ mine: ["c*:OP05-081", `m:${C5}`], theirs: [`a:${C5}`, `b:${C2}`] });
    activate(g, "c");
    accept(g);
    expect(trash(g, "p1")).toEqual(["c"]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([theCost(g, "a"), theCost(g, "b")]).toEqual([2, 2]);
    untilTurn(g, 12);
    expect(theCost(g, "a")).toBe(5);
  });
  it("may choose nobody, and works when rested", () => {
    const g = set({ mine: ["c!:OP05-081"], theirs: [`a:${C5}`] });
    activate(g, "c");
    accept(g);
    decline(g);
    expect([theCost(g, "a"), board(g, "p1").length]).toEqual([5, 0]);
  });
  it("cannot be used from the hand", () => {
    const g = set({ hand: ["c:OP05-081"], theirs: [`a:${C5}`] });
    expect(canActivate(g, "c")).toBe(false);
  });
});

for (const [number, name, less] of [["OP05-084", "Saint Charlos", 4], ["OP05-092", "Saint Rosward", 6]] as const)
  describe(`${number} ${name}`, () => {
    const theirs = [`a:${C7}`, `b:${C2}`, `d:${P10}`];
    it("lowers every opposing cost in our turn while alone or with Celestial Dragons", () => {
      const g = set({ mine: [`c:${number}`, `s:${SAINT}`], theirs });
      expect([theCost(g, "a"), theCost(g, "d")]).toEqual([7 - less, 8 - less]);
      expect(theCost(g, "b")).toBeLessThanOrEqual(0);
      expect([theCost(g, "c", "p1"), theCost(g, "s", "p1")]).toEqual([number === "OP05-084" ? 3 : 5, 2]);
      expect(theCost(set({ mine: [`c:${number}`], theirs }), "a")).toBe(7 - less);
    });
    it("does nothing in the opposing turn", () => {
      expect(theCost(set({ turn: "p2", mine: [`c:${number}`], theirs }), "a")).toBe(7);
    });
    it("does nothing beside another type, and Leaders do not count", () => {
      expect(theCost(set({ mine: [`c:${number}`, `x:${base}`], theirs }), "a")).toBe(7);
      expect(theCost(set({ lead: "OP18-060", mine: [`c:${number}`], theirs }), "a")).toBe(7 - less);
    });
    it("adds up with a second one, and lasts through resting", () => {
      expect(theCost(set({ mine: ["c!:OP05-084", "d!:OP05-084"], theirs: ["a:P-041"] }), "a")).toBe(2);
      expect(theCost(set({ mine: ["c!:OP05-084", "d!:OP05-092"], theirs: ["a:P-041"] }), "a")).toBe(0);
    });
    it("is already off when another type's [On Play] looks for a cost", () => {
      const g = set({ mine: [`c:${number}`], hand: ["l:OP05-093"], trash: same(3, "t"), theirs: [`a:${C6}`] });
      expect(theCost(g, "a")).toBe(6 - less);
      playYes(g, "l");
      for (let i = 0; i < 3; i += 1) choose(g, `t${i}`);
      finish(g);
      expect([theCost(g, "a"), board(g, "p2")]).toEqual([6, ["a"]]);
    });
  });

describe("OP05-085 Nefeltari Cobra", () => {
  it("trashes the top card when played", () => {
    const g = set({ hand: ["c:OP05-085"], top: [`t:${base}`, `u:${base}`] });
    play(g, "c");
    expect([trash(g, "p1"), deck(g, "p1")[0], trash(g, "p2").length]).toEqual([["t"], "u", 0]);
  });
  it("blocks when active only", () => {
    expect(guards("OP05-085")).toBe(true);
    expect(canBlock(set({ turn: "p2", mine: ["c!:OP05-085"] }), "c")).toBe(false);
  });
});

describe("OP05-087 Hakuba", () => {
  const go = (n: number, t: Table = {}) => set({ mine: ["c:OP05-087", `x:${base}`, `y!:${C2}`], theirs: [`a:${C6}`, `b:${C2}`], don: { active: 3, on: { c: n } }, ...t });
  it("K.O.s one of ours to take 5 cost from an opposing Character until the turn ends", () => {
    const g = go(1);
    attackYes(g, "c");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(theCost(g, "a")).toBe(1);
    settle(g);
    expect(theCost(g, "a")).toBe(1);
    untilTurn(g, 12);
    expect(theCost(g, "a")).toBe(6);
  });
  it("needs a DON!! on it and another Character of ours", () => {
    const g = go(0);
    attack(g, "c", FOE);
    expect(offers(g)).toEqual([]);
    const h = go(1, { mine: ["c:OP05-087"] });
    attack(h, "c", FOE);
    expect(offers(h)).toEqual([]);
    expect([theCost(h, "a"), board(h, "p1")]).toEqual([6, ["c"]]);
  });
  it("can be refused", () => {
    const g = go(1);
    attack(g, "c", FOE);
    decline(g);
    expect(board(g, "p1")).toHaveLength(3);
    expect(theCost(g, "a")).toBe(6);
  });
  it("sets off the [On K.O.] of the one it K.O.s", () => {
    const g = go(1, { mine: ["c:OP05-087", "x:OP06-027"] });
    attackYes(g, "c");
    choose(g, "x");
    take(g, "a");
    expect(targets(g)).toContain("b");
    take(g, "b");
    expect(isRested(g, "p2", "b")).toBe(true);
  });
  it("gives nothing when the K.O. is replaced by something else", () => {
    const g = go(1, { mine: ["c:OP05-087", "x:OP05-100"] });
    attackYes(g, "c");
    choose(g, "x");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    if (targets(g).includes("a")) take(g, "a");
    expect(board(g, "p1")).toEqual(["c", "x"]);
    expect(life(g, "p1")).toHaveLength(2);
    expect(theCost(g, "a")).toBe(6);
  });
});

describe("OP05-088 Mansherry", () => {
  const pile = [`a:${base}`, `b:${C2}`, "k2:OP05-083", `k3:${B3}`, "k5:EB03-040", "k6:EB01-041", `r4:OP09-016`, "ev:OP05-096"];
  it("pays one DON!!, rests and puts two cards under the deck, for a black Character of cost 3 to 5", () => {
    const g = set({ mine: ["c:OP05-088"], trash: pile, don: { active: 2 } });
    activate(g, "c");
    accept(g);
    choose(g, "b", "a");
    order(g, 1, 0);
    expect(deck(g, "p1").slice(-2)).toEqual(["a", "b"]);
    expect([active(g, "p1"), rested(g, "p1"), isRested(g, "p1", "c")]).toEqual([1, 1, true]);
    expect(targets(g)).toEqual(["k3", "k5"]);
    take(g, "k5");
    expect(hand(g, "p1")).toEqual(["k5"]);
    expect(canActivate(g, "c")).toBe(false);
  });
  it("may take none; a card put under the deck cannot come back", () => {
    const g = set({ mine: ["c:OP05-088"], trash: pile });
    activate(g, "c");
    accept(g);
    choose(g, "k3", "a");
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").slice(-2)).toContain("k3");
    const h = set({ mine: ["c:OP05-088"], trash: pile });
    activate(h, "c");
    accept(h);
    choose(h, "k3", "a");
    order(h, 0, 1);
    expect(targets(h)).toEqual(["k5"]);
  });
  it("cannot with fewer than two cards in the trash", () => {
    expect(canActivate(set({ mine: ["c:OP05-088"], trash: pile.slice(3, 4) }), "c")).toBe(false);
    expect(canActivate(set({ mine: ["c:OP05-088"] }), "c")).toBe(false);
  });
  it("cannot without an active DON!!, or rested", () => {
    expect(canActivate(set({ mine: ["c:OP05-088"], trash: pile, don: { rested: 4 } }), "c")).toBe(false);
    expect(canActivate(set({ mine: ["c!:OP05-088"], trash: pile }), "c")).toBe(false);
  });
  it("can put two cards back even if nothing will be left to take", () => {
    const g = set({ mine: ["c:OP05-088"], trash: pile.slice(0, 2) });
    expect(canActivate(g, "c")).toBe(true);
    activate(g, "c");
    accept(g);
    choose(g, "a", "b");
    finish(g);
    expect(deck(g, "p1").slice(-2).sort()).toEqual(["a", "b"]);
  });
});

describe("OP05-089 Saint Mjosgard", () => {
  const pile = [`k1:${B1}`, "k2:OP05-083", `r1:${base}`, "ev:OP08-094"];
  it("pays one DON!!, rests itself and another, for a black Character of cost 1", () => {
    const g = set({ mine: ["c*:OP05-089", `x:${base}`, `y*:${C2}`, `z!:${C2}`], trash: pile, don: { active: 2 } });
    activate(g, "c");
    accept(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    expect([isRested(g, "p1", "c"), isRested(g, "p1", "y"), isRested(g, "p1", "x"), rested(g, "p1")]).toEqual([true, true, false, 1]);
    expect(targets(g)).toEqual(["k1"]);
    take(g, "k1");
    expect(hand(g, "p1")).toEqual(["k1"]);
  });
  it("may take none", () => {
    const g = set({ mine: ["c:OP05-089", `x:${base}`], trash: pile });
    activate(g, "c");
    accept(g);
    choose(g, "x");
    decline(g);
    expect([hand(g, "p1"), isRested(g, "p1", "x")]).toEqual([[], true]);
  });
  it("cannot alone, beside rested ones only, without active DON!!, or rested", () => {
    expect(canActivate(set({ mine: ["c:OP05-089"], trash: pile }), "c")).toBe(false);
    expect(canActivate(set({ mine: ["c:OP05-089", `x!:${base}`], trash: pile }), "c")).toBe(false);
    expect(canActivate(set({ mine: ["c:OP05-089", `x:${base}`], trash: pile, don: { rested: 3 } }), "c")).toBe(false);
    expect(canActivate(set({ mine: ["c!:OP05-089", `x:${base}`], trash: pile }), "c")).toBe(false);
  });
});

describe("OP05-090 Riku Doldo III", () => {
  const D = "EB05-041"; // Dressrosa, 4000
  it("played, gives 2000 to a Dressrosa Character for this turn, itself included", () => {
    const g = set({ lead: "EB01-040", hand: ["c:OP05-090"], mine: [`d:${D}`, `x:${base}`] });
    play(g, "c");
    expect(targets(g)).toEqual(["c", "d"]);
    take(g, "d");
    expect(pw(g, "d")).toBe(6000);
    untilTurn(g, 12);
    expect(pw(g, "d")).toBe(4000);
  });
  it("may give it to nobody", () => {
    const g = set({ hand: ["c:OP05-090"], mine: [`d:${D}`] });
    play(g, "c");
    decline(g);
    expect([pw(g, "d"), pw(g, "c")]).toEqual([4000, 5000]);
  });
  it("K.O.'d in the opposing turn, does the same until that turn ends", () => {
    const g = set({ turn: "p2", mine: ["c!:OP05-090", `d:${D}`, `x:${base}`], theirs: [`a:${C7}`] });
    strike(g, "a", "c");
    expect(targets(g)).toEqual(["d"]);
    take(g, "d");
    expect(pw(g, "d")).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, "d")).toBe(4000);
  });
  it("does nothing when it goes back to the hand", () => {
    const g = set({ turn: "p2", mine: ["c:OP05-090", `d:${D}`], foeHand: [BOUNCE6] });
    hitBy(g, "c");
    expect(board(g, "p1")).toEqual(["d"]);
    expect([offers(g).length, pw(g, "d")]).toEqual([0, 4000]);
  });
  it("blocks", () => expect(guards("OP05-090")).toBe(true));
});

describe("OP05-093 Rob Lucci", () => {
  const theirs = [`a1:${base}`, `b1:${base}`, `a2:${C2}`, `b2:${C2}`, `a3:${C3}`];
  const go = (t: Table = {}) => set({ hand: ["c:OP05-093"], trash: same(4, "t"), theirs, ...t });
  const pay = (g: Game) => {
    playYes(g, "c");
    choose(g, "t2", "t0", "t1");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1, 2);
  };
  it("puts three under the deck, then K.O.s one of cost 2 or less and one of 1 or less", () => {
    const g = go();
    pay(g);
    expect(trash(g, "p1")).toEqual(["t3"]);
    expect(deck(g, "p1").slice(-3)).toEqual(["t2", "t0", "t1"]);
    expect(targets(g)).toEqual(["a1", "a2", "b1", "b2"]);
    take(g, "a2");
    expect(targets(g)).toEqual(["a1", "b1"]);
    take(g, "a1");
    expect(board(g, "p2")).toEqual(["b1", "b2", "a3"]);
    expect(offers(g)).toEqual([]);
  });
  it("can K.O. two of cost 1, but not two of cost 2", () => {
    const g = go();
    pay(g);
    take(g, "a1");
    choose(g, "b1");
    expect(board(g, "p2")).toEqual(["a2", "b2", "a3"]);
    const h = go({ theirs: theirs.slice(2) });
    pay(h);
    take(h, "a2");
    expect([offers(h).length, board(h, "p2")]).toEqual([0, ["b2", "a3"]]);
  });
  it("may K.O. only the second, or nobody", () => {
    const g = go({ theirs: [`a1:${base}`, `a2:${C2}`] });
    pay(g);
    decline(g);
    if (targets(g).includes("a1")) take(g, "a1");
    finish(g);
    expect(board(g, "p2")).toContain("a2");
    const h = go();
    pay(h);
    finish(h);
    expect([board(h, "p2").length, trash(h, "p1")]).toEqual([5, ["t3"]]);
  });
  it("does nothing when refused, or with two cards in the trash", () => {
    const g = go();
    play(g, "c");
    decline(g);
    expect([trash(g, "p1").length, board(g, "p2").length]).toEqual([4, 5]);
    const h = go({ trash: same(2, "t") });
    play(h, "c");
    expect([offers(h).length, trash(h, "p1").length, board(h, "p2").length]).toEqual([0, 2, 5]);
  });
});

describe("OP05-096 I Bid 500 Million!!", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["e:OP05-096"], mine: [`s:${SAINT}`], theirs: [`a:${base}`, `b:${C2}`], ...t });
    play(g, "e");
    return g;
  };
  it("K.O.s one of cost 1 or less, then draws", () => {
    const g = go();
    expect(offers(g).sort()).toEqual(["bounce", "ko", "life"]);
    take(g, "ko");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([trash(g, "p2"), board(g, "p2"), hand(g, "p1")]).toEqual([["a"], ["b"], [top()]]);
  });
  it("or returns it to the hand", () => {
    const g = go();
    take(g, "bounce");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([g.state.players.p2.hand.map((c) => c.cardNumber), board(g, "p2"), hand(g, "p1")]).toEqual([[base], ["b"], [top()]]);
  });
  it("or puts it face-up in the opposing Life, on top or at the bottom", () => {
    for (const side of ["top", "bottom"]) {
      const g = go();
      take(g, "life");
      expect(targets(g)).toEqual(["a"]);
      take(g, "a");
      take(g, `life-${side}`);
      const up = faceUp(g, "p2");
      expect(up).toEqual(side === "top" ? [true, false, false, false] : [false, false, false, true]);
      expect([life(g, "p1").length, hand(g, "p1")]).toEqual([3, [top()]]);
    }
  });
  it("choosing nobody still draws; a Leader or an opposing Celestial Dragon does not make it draw", () => {
    const g = go();
    take(g, "ko");
    decline(g);
    expect([board(g, "p2").length, hand(g, "p1")]).toEqual([2, [top()]]);
    const h = go({ lead: "OP18-060", mine: [`x:${base}`], theirs: [`a:${base}`, `s:${SAINT}`] });
    take(h, "ko");
    take(h, "a");
    expect([board(h, "p2"), hand(h, "p1")]).toEqual([["s"], []]);
  });
  it("can be played with nobody to choose, only to draw", () => {
    const g = go({ theirs: [] });
    if (offers(g).length > 0) take(g, "ko");
    finish(g);
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("[Trigger] K.O.s or returns one of cost 6 or less, and draws nothing", () => {
    for (const way of ["ko", "bounce"]) {
      const g = hit("OP05-096", { mine: [`s:${SAINT}`], theirs: [`a:${C6}`, `b:${C7}`] });
      expect(targets(g)).toEqual(["a"]);
      take(g, "a");
      take(g, way);
      expect([board(g, "p2"), trash(g, "p2").length, g.state.players.p2.hand.length]).toEqual([["b"], way === "ko" ? 1 : 0, way === "ko" ? 0 : 1]);
      expect(hand(g, "p1")).toEqual([]);
    }
    const h = hit("OP05-096", { theirs: [`a:${C6}`] });
    decline(h);
    expect(board(h, "p2")).toEqual(["a"]);
  });
});

describe("OP05-099 Amazon", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["c:OP05-099"], theirs: [`a:${C5}`], ...t });
    attack(g, FOE, ME);
    return g;
  };
  it("rests; the opponent may trash their top Life card and lose no power", () => {
    const g = go();
    accept(g);
    expect(isRested(g, "p1", "c")).toBe(true);
    expect(g.player).toBe("p2");
    take(g, "trash-life");
    expect([life(g, "p2"), trash(g, "p2")]).toEqual([["p2-life-2", "p2-life-3"], ["p2-life-1"]]);
    expect(g.player === "p1" ? targets(g) : []).toEqual([]);
    expect([pw(g, FOE, "p2"), pw(g, "a", "p2")]).toEqual([5000, 7000]);
  });
  it("otherwise takes 2000 from an opposing Leader or Character for the turn", () => {
    const g = go();
    accept(g);
    take(g, "take-debuff");
    expect([g.player, targets(g)]).toEqual(["p1", ["a", FOE]]);
    take(g, "a");
    expect([pw(g, "a", "p2"), life(g, "p2").length]).toEqual([5000, 3]);
    settle(g);
    expect(pw(g, "a", "p2")).toBe(5000);
    untilTurn(g, 13);
    expect(pw(g, "a", "p2")).toBe(7000);
    const h = go();
    accept(h);
    take(h, "take-debuff");
    decline(h);
    expect([pw(h, FOE, "p2"), pw(h, "a", "p2")]).toEqual([5000, 7000]);
  });
  it("an opponent without Life cannot avoid it", () => {
    const g = go({ foeLife: 0 });
    accept(g);
    if (g.player === "p2") choose(g, "take-debuff");
    take(g, FOE);
    expect(pw(g, FOE, "p2")).toBe(3000);
  });
  it("can be refused, and is not asked when rested or in our own attack", () => {
    const g = go();
    take(g, "skip");
    expect([isRested(g, "p1", "c"), pw(g, FOE, "p2")]).toEqual([false, 5000]);
    expect(offers(go({ mine: ["c!:OP05-099"] }))).toEqual([]);
    const h = set({ mine: ["c:OP05-099"] });
    attack(h, ME, FOE);
    expect(offers(h)).toEqual([]);
  });
});

describe("OP05-100 Enel", () => {
  const BIG = "OP05-044"; // cost 8, power 10000
  const go = (t: Table = {}) => set({ turn: "p2", mine: ["c!:OP05-100"], theirs: [`a:${BIG}`, `b:${BIG}`], ...t });
  const save = (g: Game) => offers(g).find((o) => o.startsWith("mechanic:") || o.startsWith("replace"));
  it("has Rush, also beside a Luffy", () => {
    expect(canAttack(set({ mine: ["c*:OP05-100"] }), "c", FOE)).toBe(true);
    expect(canAttack(set({ mine: ["c*:OP05-100", "l:P-022"] }), "c", FOE)).toBe(true);
  });
  it("losing a battle, stays for the top Life card, once in a turn", () => {
    const g = go();
    strike(g, "a", "c");
    expect(save(g)).toBeDefined();
    take(g, save(g)!);
    expect([board(g, "p1"), life(g, "p1"), trash(g, "p1")]).toEqual([["c"], ["p1-life-2", "p1-life-3"], ["p1-life-1"]]);
    strike(g, "b", "c");
    expect(board(g, "p1")).toEqual([]);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("can be let go", () => {
    const g = go();
    strike(g, "a", "c");
    take(g, "skip");
    expect([board(g, "p1").length, life(g, "p1").length, trash(g, "p1")]).toEqual([0, 3, ["c"]]);
  });
  it("cannot stay without Life", () => {
    const g = go({ life: 0 });
    strike(g, "a", "c");
    expect(board(g, "p1")).toEqual([]);
  });
  it("a Luffy Character on either side negates it; a Luffy Leader does not", () => {
    for (const t of [{ mine: ["c!:OP05-100", "l:P-022"] }, { theirs: [`a:${C7}`, "l:P-022"] }] as Table[]) {
      const g = go({ theirs: [`a:${C7}`], ...t });
      strike(g, "a", "c");
      expect(save(g)).toBeUndefined();
      expect([board(g, "p1").includes("c"), life(g, "p1").length]).toEqual([false, 3]);
    }
    const g = go({ foe: "OP15-098", theirs: [`a:${C7}`] });
    strike(g, "a", "c");
    expect(save(g)).toBeDefined();
  });
  it("also stays instead of a K.O. by an opposing effect", () => {
    const g = go({ foeHand: ["e:EB01-059"], foeLife: 3 });
    play(g, "e");
    choose(g, "c");
    expect(save(g)).toBeDefined();
    take(g, save(g)!);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["c"], 2]);
  });
  it("stays when our own effect would return it, and what follows that cost does not happen", () => {
    const g = set({ mine: ["c:OP05-100"], hand: ["e:OP13-059"], theirs: [`a:${C2}`] });
    playYes(g, "e");
    choose(g, "c");
    expect(save(g)).toBeDefined();
    take(g, save(g)!);
    if (targets(g).includes("a")) take(g, "a");
    expect([board(g, "p1"), life(g, "p1").length, board(g, "p2")]).toEqual([["c"], 2, ["a"]]);
  });
});

describe("OP05-101 Ohm", () => {
  const H = "OP05-110";
  it("has 1000 more with two Life cards or fewer, in both turns", () => {
    for (const turn of ["p1", "p2"] as const)
      expect([3, 2, 0].map((n) => pw(set({ turn, mine: ["c:OP05-101"], life: n }), "c"))).toEqual([5000, 6000, 6000]);
  });
  it("finds a Holly in five cards, puts the rest under the deck, then plays one", () => {
    const g = set({ hand: ["c:OP05-101"], top: [`a:${base}`, `h:${H}`, "o:OP05-108", `b:${C2}`, `d:${C3}`, `h6:${H}`] });
    play(g, "c");
    expect(targets(g)).toEqual(["h"]);
    take(g, "h");
    order(g, 3, 2, 1, 0);
    expect(deck(g, "p1").slice(-4)).toEqual(["d", "b", "o", "a"]);
    expect(deck(g, "p1")[0]).toBe("h6");
    expect([hand(g, "p1"), targets(g)]).toEqual([["h"], ["h"]]);
    take(g, "h");
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["c", "h"], 6]);
  });
  it("finding none, can still play one from the hand", () => {
    const g = set({ hand: ["c:OP05-101", `h:${H}`, "o:OP05-108"], top: [`x:${H}`] });
    play(g, "c");
    decline(g);
    while (offers(g).some((o) => o.startsWith("order:"))) take(g, offers(g)[0]!);
    expect(deck(g, "p1").slice(-5)).toContain("x");
    expect(targets(g)).toEqual(["h"]);
    take(g, "h");
    expect(board(g, "p1")).toEqual(["c", "h"]);
  });
  it("may keep the Holly in the hand", () => {
    const g = set({ hand: ["c:OP05-101"], top: [`h:${H}`] });
    play(g, "c");
    take(g, "h");
    finish(g);
    expect([hand(g, "p1"), board(g, "p1")]).toEqual([["h"], ["c"]]);
  });
});

describe("OP05-103 Kotori", () => {
  const theirs = [`a:${C2}`, `b:${C3}`, `d:${C4}`];
  const go = (t: Table) => {
    const g = set({ hand: ["c:OP05-103"], mine: ["h:OP05-111"], theirs, ...t });
    play(g, "c");
    return g;
  };
  it("with Hotori, K.O.s one costing no more than the opposing Life count", () => {
    const g = go({ foeLife: 3, life: 1 });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(trash(g, "p2")).toEqual(["b"]);
    expect(targets(go({ foeLife: 2, life: 5 }))).toEqual(["a"]);
  });
  it("may K.O. nobody", () => {
    const g = go({});
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing without Hotori, or with an opposing one", () => {
    expect(offers(go({ mine: [`x:${base}`] }))).toEqual([]);
    expect(offers(go({ mine: [], theirs: [...theirs, "h:OP05-111"] }))).toEqual([]);
    expect(offers(go({ mine: [], trash: ["h:OP05-111"], hand: ["c:OP05-103", "h2:OP05-111"] }))).toEqual([]);
  });
});

describe("OP05-104 Conis", () => {
  it("puts our Stage under the deck to draw one and trash one", () => {
    const g = set({ hand: ["c:OP05-104", `x:${base}`], stage: "OP05-117", foeStage: "OP05-117" });
    playYes(g, "c");
    choose(g, "stage");
    expect(stageOf(g)).toBeUndefined();
    expect(stageOf(g, "p2")).toBe("foeStage");
    expect(byNumber(g).at(-1)).toBe("OP05-117");
    expect(targets(g)).toEqual([top(), "x"].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["x"]]);
  });
  it("can be refused", () => {
    const g = set({ hand: ["c:OP05-104", `x:${base}`], stage: "OP05-117" });
    play(g, "c");
    decline(g);
    expect([stageOf(g), hand(g, "p1")]).toEqual(["stage", ["x"]]);
  });
  it("does nothing without a Stage of ours", () => {
    const g = set({ hand: ["c:OP05-104", `x:${base}`], foeStage: "OP05-117" });
    play(g, "c");
    expect([offers(g).length, hand(g, "p1")]).toEqual([0, ["x"]]);
  });
});

describe("OP05-107 Lieutenant Spacey", () => {
  const LIFE = "OP06-017"; // Event: a Life card to the hand, 3000 power
  const useLife = (g: Game, id: string) => {
    playYes(g, id);
    if (!offers(g).includes(ME)) take(g, offers(g)[0]!);
    take(g, ME);
  };
  it("gains 2000 for the turn when a Life card comes to our hand, once in a turn", () => {
    const g = set({ mine: ["c:OP05-107"], hand: [`e:${LIFE}`, `f:${LIFE}`] });
    useLife(g, "e");
    expect([life(g, "p1").length, pw(g, "c")]).toEqual([2, 6000]);
    useLife(g, "f");
    expect([life(g, "p1").length, pw(g, "c")]).toEqual([1, 6000]);
    untilTurn(g, 12);
    expect(pw(g, "c")).toBe(4000);
  });
  it("does not when the opposing Life goes to the opposing hand, or when we draw", () => {
    const g = set({ mine: ["c:OP05-107"], hand: ["p:OP05-104"], stage: "OP05-117" });
    strike(g, ME, FOE);
    expect(life(g, "p2")).toHaveLength(2);
    expect(pw(g, "c")).toBe(4000);
    playYes(g, "p");
    choose(g, "stage", top());
    expect(hand(g, "p1").length + trash(g, "p1").length).toBeGreaterThan(0);
    expect(pw(g, "c")).toBe(4000);
  });
  it("does not in the opposing turn", () => {
    const g = set({ turn: "p2", mine: ["c:OP05-107"] });
    strike(g, FOE, ME);
    expect(hand(g, "p1")).toHaveLength(1);
    expect(pw(g, "c")).toBe(4000);
  });
});

describe("OP05-109 Pagaya", () => {
  const DRAW = "OP06-116"; // [Trigger]: one card
  it("draws two and trashes two of the hand when our [Trigger] activates", () => {
    const g = hit(DRAW, { mine: ["c:OP05-109"], hand: [`x:${base}`] });
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual([top(1), top(2), top(3), "x"].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    take(g, top(1));
    finish(g);
    expect(hand(g, "p1")).toEqual([top(2), top(3)]);
    expect(trash(g, "p1")).toEqual(expect.arrayContaining(["x", top(1), "t"]));
  });
  it("does it for an opposing [Trigger] too", () => {
    const g = set({ mine: ["c:OP05-109"], foeLife: [`t:${DRAW}`] });
    strike(g, ME, FOE);
    trigger(g);
    expect(g.player).toBe("p1");
    choose(g, top(1), top(2));
    expect([hand(g, "p1"), trash(g, "p1").length, g.state.players.p2.hand.length]).toEqual([[], 2, 1]);
  });
  it("does nothing when the [Trigger] is not used", () => {
    const g = set({ turn: "p2", mine: ["c:OP05-109"], life: [`t:${DRAW}`] });
    strike(g, FOE, ME);
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect([offers(g).length, hand(g, "p1")]).toEqual([0, ["t"]]);
  });
  it("works once in a turn", () => {
    const g = hit(DRAW, { mine: ["c:OP05-109"], theirs: [`a:${C5}`], life: [`t:${DRAW}`, `u:${DRAW}`] });
    choose(g, top(1), top(2));
    strike(g, "a", ME);
    trigger(g);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([top(3), top(4)]);
  });
});

describe("OP05-111 Hotori", () => {
  const KOTORI = "OP15-064";
  const theirs = [`a:${C3}`, `b:${C4}`];
  it("plays Kotori from the hand to put one of cost 3 or less in the opposing Life, face-up", () => {
    for (const side of ["top", "bottom"]) {
      const g = set({ hand: ["c:OP05-111", `k:${KOTORI}`, `x:${base}`], theirs });
      playYes(g, "c");
      choose(g, "k");
      expect([board(g, "p1"), active(g, "p1")]).toEqual([["c", "k"], 7]);
      expect(targets(g)).toEqual(["a"]);
      take(g, "a");
      take(g, `life-${side}`);
      expect(faceUp(g, "p2")).toEqual(side === "top" ? [true, false, false, false] : [false, false, false, true]);
      expect(board(g, "p2")).toEqual(["b"]);
    }
  });
  it("may choose nobody after playing her, or refuse", () => {
    const g = set({ hand: ["c:OP05-111", `k:${KOTORI}`], theirs });
    playYes(g, "c");
    choose(g, "k");
    decline(g);
    choose(g, "life-top"); // asked, but nobody was chosen
    expect([board(g, "p1"), board(g, "p2").length, life(g, "p2").length]).toEqual([["c", "k"], 2, 3]);
    const h = set({ hand: ["c:OP05-111", `k:${KOTORI}`], theirs });
    play(h, "c");
    decline(h);
    expect([hand(h, "p1"), board(h, "p2").length]).toEqual([["k"], 2]);
  });
  it("does nothing without Kotori in the hand, even with one on the field", () => {
    const g = set({ hand: ["c:OP05-111", `x:${base}`], mine: [`k:${KOTORI}`], theirs });
    play(g, "c");
    expect([offers(g).length, board(g, "p2").length]).toEqual([0, 2]);
  });
  it("a Kotori with [On Play] then finds him, and counts the Life he added", () => {
    const g = set({ hand: ["c:OP05-111", "k:OP05-103"], theirs });
    playYes(g, "c");
    choose(g, "k");
    take(g, "a");
    take(g, "life-top");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect([trash(g, "p2"), life(g, "p2").length]).toEqual([["b"], 4]);
  });
});

describe("OP05-112 Captain McKinley", () => {
  const cardsInHand = ["s1:OP05-104", "s2:OP05-113", `x1:${base}`, "e:OP05-114"];
  it("K.O.'d, plays a Sky Island Character of cost 1 from the hand", () => {
    const g = set({ turn: "p2", mine: ["c!:OP05-112"], hand: cardsInHand });
    strike(g, FOE, "c");
    expect(targets(g)).toEqual(["s1"]);
    take(g, "s1");
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["s1"], 10]);
  });
  it("may play none", () => {
    const g = set({ turn: "p2", mine: ["c!:OP05-112"], hand: cardsInHand });
    strike(g, FOE, "c");
    decline(g);
    expect([board(g, "p1").length, hand(g, "p1").length]).toEqual([0, 4]);
  });
  it("does nothing when returned to the hand", () => {
    const g = set({ turn: "p2", mine: ["c:OP05-112"], hand: cardsInHand, foeHand: [BOUNCE6] });
    hitBy(g, "c");
    expect([offers(g).length, board(g, "p1").length, hand(g, "p1").length]).toEqual([0, 0, 5]);
  });
  it("blocks", () => expect(guards("OP05-112")).toBe(true));
});

describe("OP05-113 Yama", () => {
  it("blocks, taking the attack", () => {
    const g = set({ turn: "p2", mine: ["c:OP05-113"] });
    attack(g, FOE, ME);
    block(g, "c");
    settle(g);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["c"], 3]);
  });
  it("cannot when rested", () => {
    const g = set({ turn: "p2", mine: ["c!:OP05-113"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "c")).toBe(false);
  });
});

describe("OP05-114 El Thor", () => {
  const go = (foeLife: number, t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:OP05-114"], mine: [`x:${base}`], foeLife, ...t });
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 2000 for the battle, 4000 against two Life cards or fewer", () => {
    for (const [n, total] of [[3, 7000], [2, 9000], [0, 9000]] as const) {
      const g = go(n, { life: 2 });
      expect(targets(g)).toEqual([ME, "x"].sort());
      take(g, ME);
      expect(defense(g)).toBe(total);
      expect(active(g, "p1")).toBe(9);
      settle(g);
      expect(pw(g, ME)).toBe(5000);
    }
  });
  it("puts both on the same Character, or on nobody", () => {
    const g = go(2);
    take(g, "x");
    finish(g);
    expect([pw(g, "x"), defense(g)]).toEqual([6000, 5000]);
    const h = go(2);
    decline(h);
    finish(h);
    expect([pw(h, "x"), defense(h)]).toEqual([2000, 5000]);
  });
  it("[Trigger] K.O.s one costing no more than the opposing Life count", () => {
    const theirs = [`a:${C2}`, `b:${C3}`];
    const g = hit("OP05-114", { theirs, foeLife: 2, life: [`t:OP05-114`, `u:${base}`, `v:${base}`, `w:${base}`, "."] });
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    const h = hit("OP05-114", { theirs, foeLife: 3 });
    expect(targets(h)).toEqual(["a", "b"]);
    decline(h);
    expect(board(h, "p2")).toHaveLength(2);
  });
});

describe("OP05-115 Two-Hundred Million Volts Amaru", () => {
  const theirs = [`a:${C4}`, `b:${C5}`];
  const go = (t: Table) => {
    const g = set({ hand: ["e:OP05-115"], mine: [`x:${base}`], theirs, ...t });
    play(g, "e");
    return g;
  };
  it("gives 3000 this turn, and with one Life card rests one of cost 4 or less", () => {
    const g = go({ life: 1, foeLife: 5 });
    expect(targets(g)).toEqual([ME, "x"].sort());
    take(g, "x");
    expect(pw(g, "x")).toBe(5000);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
    untilTurn(g, 12);
    expect(pw(g, "x")).toBe(2000);
  });
  it("rests nobody with two Life cards", () => {
    const g = go({ life: 2, foeLife: 1 });
    take(g, ME);
    expect(offers(g)).toEqual([]);
    expect([pw(g, ME), isRested(g, "p2", "a")]).toEqual([8000, false]);
  });
  it("may give no power and still rest one, or give it and rest nobody", () => {
    const g = go({ life: 0 });
    decline(g);
    take(g, "a");
    expect([pw(g, "x"), pw(g, ME), isRested(g, "p2", "a")]).toEqual([2000, 5000, true]);
    const h = go({ life: 1 });
    take(h, ME);
    decline(h);
    expect([pw(h, ME), isRested(h, "p2", "a")]).toEqual([8000, false]);
  });
  it("[Trigger] trashes two cards for the top card of the deck in the Life", () => {
    const g = hit("OP05-115", { hand: [`h1:${base}`, `h2:${base}`, `h3:${base}`] });
    accept(g);
    choose(g, "h1", "h3");
    accept(g);
    choose(g, offers(g).find((o) => o !== "done" && o !== "skip") ?? "none");
    expect([hand(g, "p1"), life(g, "p1")]).toEqual([["h2"], [top(), "p1-l-1", "p1-l-2"]]);
    expect(faceUp(g)[0]).toBe(false);
  });
  it("[Trigger] does nothing with one card in the hand, or when refused", () => {
    const g = hit("OP05-115", { hand: [`h1:${base}`] });
    finish(g);
    expect(life(g, "p1")).toHaveLength(2);
    expect(hand(g, "p1")).toContain("h1");
    const h = hit("OP05-115", { hand: [`h1:${base}`, `h2:${base}`] });
    decline(h);
    expect([hand(h, "p1").length, life(h, "p1").length]).toEqual([2, 2]);
  });
});

describe("OP06-002 Inazuma", () => {
  const go = (n: number, t: Table = {}) => set({ mine: ["c:OP06-002"], don: { on: { c: n } }, foeLife: ["t:OP06-116"], ...t });
  it("banishes with 7000 power, without a [Trigger]", () => {
    const g = go(2);
    strike(g, "c", FOE);
    expect(canTrigger(g)).toBe(false);
    expect([trash(g, "p2"), life(g, "p2").length, g.state.players.p2.hand.length]).toEqual([["t"], 2, 0]);
  });
  it("does not with 6000", () => {
    const g = go(1);
    strike(g, "c", FOE);
    expect(canTrigger(g)).toBe(true);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("loses it when its power falls during the battle", () => {
    const g = go(2, { theirs: ["z:OP05-099"] });
    attack(g, "c", FOE);
    accept(g);
    choose(g, "take-debuff");
    choose(g, "c");
    expect(pw(g, "c")).toBe(5000);
    while (["block", "counter"].includes(g.state.phase)) g.pass();
    expect(canTrigger(g)).toBe(true);
  });
});

describe("OP06-003 Emporio.Ivankov", () => {
  const go = (...topCards: string[]) => {
    const g = set({ hand: ["c:OP06-003", "z:OP05-006"], top: topCards });
    play(g, "c");
    return g;
  };
  it("plays a Revolutionary Army Character of 5000 power or less among three, for free; the rest goes under the deck", () => {
    const g = go("a:OP05-012", "b:OP12-083", "d:EB05-041", "e:OP05-006");
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    order(g, 1, 0);
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["c", "a"], 5]);
    expect(deck(g, "p1").slice(-2)).toEqual(["d", "b"]);
    expect(deck(g, "p1")[0]).toBe("e");
  });
  it("passes over other types and Events", () => {
    const g = go(`a:${base}`, "b:OP05-019", "d:OP12-083");
    expect(targets(g).filter((o) => !o.startsWith("order"))).toEqual([]);
    finish(g);
    expect([board(g, "p1"), deck(g, "p1").length]).toEqual([["c"], 23]);
  });
  it("may play none", () => {
    const g = go("a:OP05-012", `b:${base}`, `d:${C2}`);
    decline(g);
    finish(g);
    expect(board(g, "p1")).toEqual(["c"]);
    expect(deck(g, "p1").slice(-3).sort()).toEqual(["a", "b", "d"]);
  });
  it("sets off the [On Play] of the one it plays", () => {
    const g = set({ lead: "OP05-001", hand: ["c:OP06-003"], top: ["a:OP05-006", `b:${base}`, `d:${base}`], theirs: [`x:${C2}`] });
    play(g, "c");
    take(g, "a");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1);
    take(g, "x");
    expect(pw(g, "x", "p2")).toBe(1000);
  });
});

describe("OP06-004 Baron Omatsuri", () => {
  it("plays Lily Carnation from the hand for free", () => {
    const g = set({ hand: ["c:OP06-004", "l:OP06-015", "m:OP06-013", `x:${base}`] });
    play(g, "c");
    expect(targets(g)).toEqual(["l"]);
    take(g, "l");
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["c", "l"], 8]);
    expect(isRested(g, "p1", "l")).toBe(false);
  });
  it("may not, and never takes her from the trash", () => {
    const g = set({ hand: ["c:OP06-004", "l:OP06-015"] });
    play(g, "c");
    decline(g);
    expect(hand(g, "p1")).toEqual(["l"]);
    const h = set({ hand: ["c:OP06-004"], trash: ["l:OP06-015"] });
    play(h, "c");
    expect([offers(h).length, board(h, "p1")]).toEqual([0, ["c"]]);
  });
});

describe("OP06-006 Saga", () => {
  const go = (n: number, mine: string[] = []) => {
    const g = set({ mine: ["c:OP06-006", ...mine], don: { on: { c: n } } });
    attack(g, "c", FOE);
    accept(g);
    settle(g);
    return g;
  };
  it("gains 1000 up to the start of our next turn, and a FILM Character is trashed at the end of this one", () => {
    const g = go(1, ["f:OP06-008", `x:${base}`]);
    expect(pw(g, "c")).toBe(7000);
    g.pass();
    expect(targets(g)).toEqual(["c", "f"]);
    expect(canDecline(g)).toBe(false);
    take(g, "f");
    expect([trash(g, "p1"), g.state.turn, pw(g, "c")]).toEqual([["f"], 12, 6000]);
    untilTurn(g, 13);
    expect(pw(g, "c")).toBe(5000);
  });
  it("trashes itself when it is the only one", () => {
    const g = go(1, [`x:${base}`]);
    g.pass();
    choose(g, "c");
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["x"], ["c"]]);
  });
  it("does nothing without a DON!!", () => {
    const g = go(0, ["f:OP06-008"]);
    expect(pw(g, "c")).toBe(5000);
    g.pass();
    expect([g.state.turn, board(g, "p1").length]).toEqual([12, 2]);
  });
  it("having left the field, still costs another FILM Character", () => {
    const g = set({ mine: ["c:OP06-006", "f:OP06-008", `x:${base}`], hand: ["e:OP13-059"], don: { active: 6, on: { c: 1 } } });
    attack(g, "c", FOE);
    accept(g);
    settle(g);
    playYes(g, "e");
    choose(g, "c");
    finish(g);
    expect(board(g, "p1")).toEqual(["f", "x"]);
    g.pass();
    choose(g, "f");
    expect(board(g, "p1")).toEqual(["x"]);
  });
  it("trashes, it does not K.O.", () => {
    const g = go(1, ["f:EB03-007"]);
    g.pass();
    take(g, "f");
    expect(g.state.turn).toBe(12);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP06-010 Douglas Bullet", () => {
  it("blocks under a FILM Leader only", () => {
    expect(guards("OP06-010", { lead: "OP06-001" })).toBe(true);
    expect(guards("OP06-010")).toBe(false);
    expect(guards("OP06-010", { foe: "OP06-001" })).toBe(false);
  });
});

describe("OP06-012 Bear.King", () => {
  const go = (theirs: string[], t: Table = {}) => set({ turn: "p2", mine: ["c!:OP06-012"], theirs, ...t });
  it("survives battles while an opposing card has 6000 base power", () => {
    for (const [attacker, list] of [["a", [`a:${C4}`]], ["a", [`a:${C7}`]], [FOE, [`a!:${C4}`]]] as const) {
      const g = go([...list], { foeDon: { leader: 3 } });
      strike(g, attacker, "c");
      expect(board(g, "p1")).toEqual(["c"]);
    }
  });
  it("falls when the 6000 comes from given DON!!, or belongs to our side", () => {
    const g = go([`a:${C3}`], { foeDon: { on: { a: 2 } }, mine: ["c!:OP06-012", `x:${C7}`] });
    strike(g, "a", "c");
    expect(board(g, "p1")).toEqual(["x"]);
  });
  it("is still K.O.'d by effects", () => {
    const g = go([`a:${C7}`], { foeHand: ["e:EB01-059"] });
    play(g, "e");
    choose(g, "c");
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP06-013 Monkey.D.Luffy", () => {
  const top3 = ["a:OP06-019", "b:OP06-008", `d:${C2}`, "e:OP06-008"];
  it("takes a FILM card, also an Event, among three; the rest goes under the deck", () => {
    const g = set({ hand: ["c:OP06-013"], top: top3 });
    play(g, "c");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    order(g, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1").slice(-2), deck(g, "p1")[0]]).toEqual([["a"], ["d", "b"], "e"]);
  });
  it("may take none", () => {
    const g = set({ hand: ["c:OP06-013"], top: top3 });
    play(g, "c");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1").slice(-3).sort()]).toEqual([[], ["a", "b", "d"]]);
  });
  it("[Trigger] does the same without being played", () => {
    const g = hit("OP06-013", { top: top3 });
    take(g, "b");
    finish(g);
    expect([hand(g, "p1"), board(g, "p1"), trash(g, "p1")]).toEqual([["b"], [], ["t"]]);
  });
});

describe("OP06-014 Ratchet", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["c:OP06-014", `x:${base}`], hand: ["f1:OP06-008", "f2:OP06-019", "f3:OP06-008", `n:${base}`], ...t });
    attack(g, FOE, ME);
    return g;
  };
  it("gives one card 1000 for each FILM card trashed, for this battle", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["f1", "f2", "f3"]);
    choose(g, "f1", "f2");
    decline(g);
    expect(targets(g)).toEqual(["c", ME, "x"].sort());
    take(g, ME);
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(7000);
    expect(trash(g, "p1").sort()).toEqual(["f1", "f2"]);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME), isRested(g, "p1", "c")]).toEqual([3, 5000, false]);
  });
  it("can go on a Character, and take all three", () => {
    const g = go();
    accept(g);
    choose(g, "f1", "f2", "f3");
    if (!targets(g).includes("x")) decline(g);
    take(g, "x");
    expect([pw(g, "x"), defense(g)]).toEqual([5000, 5000]);
  });
  it("works at every opposing attack, even rested", () => {
    const g = go({ mine: ["c!:OP06-014"], theirs: [`a:${C3}`] });
    accept(g);
    take(g, "f1");
    decline(g);
    choose(g, ME);
    settle(g);
    attack(g, "a", ME);
    expect(offers(g).length).toBeGreaterThan(0);
    accept(g);
    expect(targets(g)).toEqual(["f2", "f3"]);
  });
  it("can be refused, does nothing without FILM cards, or in our own attack", () => {
    const g = go();
    decline(g);
    finish(g);
    expect([defense(g), hand(g, "p1").length]).toEqual([5000, 4]);
    const h = go({ hand: [`n:${base}`] });
    finish(h);
    expect([defense(h), hand(h, "p1")]).toEqual([5000, ["n"]]);
    const k = set({ mine: ["c:OP06-014"], hand: ["f1:OP06-008"] });
    attack(k, ME, FOE);
    expect(offers(k)).toEqual([]);
  });
});

describe("OP06-015 Lily Carnation", () => {
  const pile = ["p1:OP06-073", "p2:OP06-013", "p5:OP06-008", "p6:OP07-007", "ev:OP06-019", `n:${C2}`];
  it("trashes one of ours of 6000 or more to play a FILM one of 2000 to 5000 power, rested", () => {
    const g = set({ mine: ["c*:OP06-015", `a:${C4}`, `b:${C3}`, `d!:${C7}`], trash: pile });
    activate(g, "c");
    accept(g);
    expect(targets(g)).toEqual(["a", "d"]);
    take(g, "a");
    expect(targets(g)).toEqual(["p2", "p5"]);
    take(g, "p5");
    expect([board(g, "p1"), isRested(g, "p1", "p5"), isRested(g, "p1", "c")]).toEqual([["c", "b", "d", "p5"], true, false]);
    expect(trash(g, "p1")).toContain("a");
    expect(canActivate(g, "c")).toBe(false);
    expect(active(g, "p1")).toBe(10);
  });
  it("may play none after the cost", () => {
    const g = set({ mine: ["c:OP06-015", `a:${C4}`], trash: pile });
    activate(g, "c");
    accept(g);
    choose(g, "a");
    decline(g);
    expect(board(g, "p1")).toEqual(["c"]);
  });
  it("counts the power given by DON!!, and can bring back the very card trashed", () => {
    const g = set({ mine: ["c:OP06-015", "f:OP06-008"], don: { active: 1, on: { f: 1 } } });
    activate(g, "c");
    accept(g);
    choose(g, "f");
    expect(targets(g)).toHaveLength(1);
    take(g, targets(g)[0]!);
    expect(g.state.players.p1.board.map((c) => [c.cardNumber, c.rested])).toEqual([["OP06-015", false], ["OP06-008", true]]);
  });
  it("cannot with nobody of 6000 power", () => {
    expect(canActivate(set({ mine: ["c:OP06-015", `b:${C3}`], theirs: [`a:${C7}`], trash: pile }), "c")).toBe(false);
  });
});

describe("OP06-019 Blue Dragon Seal Water Stream", () => {
  const theirs = [`p4:${C2}`, `p5:${C3}`, `p6:${C4}`];
  it("K.O.s one of 5000 power or less", () => {
    const g = set({ hand: ["e:OP06-019"], theirs, mine: [`x:${base}`] });
    play(g, "e");
    expect(targets(g)).toEqual(["p4", "p5"]);
    take(g, "p5");
    expect([trash(g, "p2"), active(g, "p1")]).toEqual([["p5"], 7]);
  });
  it("may K.O. nobody", () => {
    const g = set({ hand: ["e:OP06-019"], theirs });
    play(g, "e");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("[Trigger] stops at 4000, given DON!! included in the turn of their owner", () => {
    const g = hit("OP06-019", { theirs: [...theirs, `q4:${C2}`], foeDon: { on: { q4: 1 } } });
    expect(targets(g)).toEqual(["p4"]);
    take(g, "p4");
    expect(trash(g, "p2")).toEqual(["p4"]);
    const h = hit("OP06-019", { theirs });
    decline(h);
    expect(board(h, "p2")).toHaveLength(3);
  });
});

describe("OP06-023 Arlong", () => {
  const go = (t: Table = {}) => {
    const g = set({ hand: ["c:OP06-023", `x:${base}`], theirs: [`a:${C4}`], foeTired: true, ...t });
    play(g, "c");
    return g;
  };
  it("trashes a card to stop the rested opposing Leader through the next opposing turn", () => {
    const g = go();
    accept(g);
    choose(g, "x");
    choose(g, FOE);
    expect(trash(g, "p1")).toEqual(["x"]);
    untilTurn(g, 12);
    expect(g.state.players.p2.leaderRested).toBe(false);
    expect(canAttack(g, FOE)).toBe(false);
    expect(canAttack(g, "a")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, FOE)).toBe(true);
  });
  it("may choose nobody after the cost, or be refused", () => {
    const g = go();
    accept(g);
    choose(g, "x");
    decline(g);
    untilTurn(g, 12);
    expect(canAttack(g, FOE)).toBe(true);
    const h = go();
    decline(h);
    expect(hand(h, "p1")).toEqual(["x"]);
  });
  it("does nothing to an active Leader, or without a card to trash", () => {
    const g = go({ foeTired: false });
    if (offers(g).length > 0) accept(g);
    choose(g, ...(targets(g).includes("x") ? ["x"] : []));
    expect(targets(g)).toEqual([]);
    finish(g);
    untilTurn(g, 12);
    expect(canAttack(g, FOE)).toBe(true);
    const h = go({ hand: ["c:OP06-023"] });
    expect(offers(h)).toEqual([]);
  });
  it("[Trigger] rests one of cost 4 or less", () => {
    const g = hit("OP06-023", { theirs: [`a:${C4}`, `b:${C5}`] });
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
    const h = hit("OP06-023", { theirs: [`a:${C4}`] });
    decline(h);
    expect(isRested(h, "p2", "a")).toBe(false);
  });
});

describe("OP06-024 Ikaros Much", () => {
  const cardsInHand = ["c:OP06-024", `f4:${C4}`, "f2:ST21-005", "f5:OP12-023", "m:EB05-014", `x:${base}`, "ev:OP05-020"];
  const HODY = "OP06-020";
  it("plays a Fish-Man of cost 4 or less from the hand, then takes the top Life card", () => {
    const g = set({ lead: HODY, hand: cardsInHand });
    play(g, "c");
    expect(targets(g)).toEqual(["f2", "f4"]);
    take(g, "f4");
    expect([board(g, "p1"), active(g, "p1"), life(g, "p1")]).toEqual([["c", "f4"], 5, ["p1-life-2", "p1-life-3"]]);
    expect(hand(g, "p1")).toContain("p1-life-1");
  });
  it("takes the Life card even when it plays nobody, by choice or not", () => {
    const g = set({ lead: HODY, hand: cardsInHand });
    play(g, "c");
    decline(g);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["c"], 2]);
    const h = set({ lead: HODY, hand: ["c:OP06-024"] });
    play(h, "c");
    finish(h);
    expect([hand(h, "p1"), life(h, "p1").length]).toEqual([["p1-life-1"], 2]);
  });
  it("does nothing at all under another Leader, even a Fish-Man", () => {
    for (const lead of [undefined, "OP14-040"]) {
      const g = set({ ...(lead ? { lead } : {}), hand: cardsInHand });
      play(g, "c");
      expect([offers(g).length, life(g, "p1").length, board(g, "p1")]).toEqual([0, 3, ["c"]]);
    }
  });
  it("can still play one without Life", () => {
    const g = set({ lead: HODY, hand: cardsInHand, life: 0 });
    play(g, "c");
    take(g, "f4");
    expect(board(g, "p1")).toEqual(["c", "f4"]);
  });
});

describe("OP06-026 Koushirou", () => {
  const S3 = "OP12-035"; // <Slash>, cost 3
  const mine = [`s3!:${S3}`, "s4!:OP06-094"];
  const go = (t: Table = {}) => {
    const g = set({ hand: ["c:OP06-026", "r:OP05-100"], mine, theirs: [`t!:${base}`], ...t });
    play(g, "c");
    return g;
  };
  it("stands a <Slash> Character of cost 4 or less; no attack on a Leader follows in this turn", () => {
    const g = go({ mine: [...mine, "s5!:EB05-015", "n!:EB02-029"] });
    expect(targets(g).filter((o) => o !== "c")).toEqual(["s3", "s4"]);
    take(g, "s4");
    expect([isRested(g, "p1", "s4"), isRested(g, "p1", "s3")]).toEqual([false, true]);
    for (const id of ["s4", ME]) {
      expect(canAttack(g, id, FOE)).toBe(false);
      expect(canAttack(g, id, "t")).toBe(true);
    }
    untilTurn(g, 13);
    expect(canAttack(g, "s4", FOE)).toBe(true);
  });
  it("forbids it also when nobody is stood, and to cards that arrive later", () => {
    const g = go();
    decline(g);
    expect(isRested(g, "p1", "s4")).toBe(true);
    expect([canAttack(g, ME, FOE), canAttack(g, ME, "t")]).toEqual([false, true]);
    play(g, "r");
    expect([canAttack(g, "r", FOE), canAttack(g, "r", "t")]).toEqual([false, true]);
    const h = go({ mine: [] });
    finish(h);
    expect(canAttack(h, ME, FOE)).toBe(false);
  });
  it("does not bind the opponent, and can follow an attack on a Leader", () => {
    const g = set({ hand: ["c:OP06-026"], mine: [`s3:${S3}`] });
    strike(g, "s3", FOE);
    play(g, "c");
    take(g, "s3");
    expect(isRested(g, "p1", "s3")).toBe(false);
    expect(canAttack(g, "s3", FOE)).toBe(false);
    untilTurn(g, 12);
    expect(canAttack(g, FOE, ME)).toBe(true);
  });
});

describe("OP06-027 Gyro", () => {
  const theirs = [`a:${C3}`, `b:${C4}`];
  it("K.O.'d, rests an opposing Character of cost 3 or less", () => {
    const g = set({ turn: "p2", mine: ["c!:OP06-027"], theirs });
    strike(g, FOE, "c");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(isRested(g, "p2", "a")).toBe(true);
  });
  it("may rest nobody", () => {
    const g = set({ turn: "p2", mine: ["c!:OP06-027"], theirs });
    strike(g, FOE, "c");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("does nothing when returned to the hand", () => {
    const g = set({ turn: "p2", mine: ["c:OP06-027"], theirs, foeHand: [BOUNCE6] });
    hitBy(g, "c");
    expect([offers(g).length, isRested(g, "p2", "a")]).toEqual([0, false]);
  });
});

describe("OP06-028 Zeo", () => {
  const HODY = "OP06-020";
  const go = (n: number, t: Table = {}) => {
    const g = set({ lead: HODY, mine: ["c:OP06-028"], don: { active: 1, rested: 3, on: { c: n } }, ...t });
    attack(g, "c", FOE);
    return g;
  };
  it("stands one DON!!, gains 1000 for the turn and takes the top Life card", () => {
    const g = go(1);
    mostDon(g);
    accept(g);
    choose(g, "c");
    expect([active(g, "p1"), rested(g, "p1"), pw(g, "c")]).toEqual([2, 2, 5000]);
    expect([life(g, "p1").length, hand(g, "p1")]).toEqual([2, ["p1-life-1"]]);
    settle(g);
    untilTurn(g, 12);
    expect(pw(g, "c")).toBe(3000);
  });
  it("may stand none, and still gains the power and takes the card", () => {
    const g = go(1);
    decline(g);
    finish(g);
    expect([active(g, "p1"), pw(g, "c"), life(g, "p1").length]).toEqual([1, 5000, 2]);
  });
  it("does the rest with no rested DON!!", () => {
    const g = go(1, { don: { active: 2, on: { c: 1 } } });
    finish(g);
    expect([active(g, "p1"), pw(g, "c"), life(g, "p1").length]).toEqual([2, 5000, 2]);
  });
  it("does nothing without a DON!! on it, or under another Leader", () => {
    const g = go(0);
    expect([offers(g).length, pw(g, "c"), life(g, "p1").length]).toEqual([0, 3000, 3]);
    const h = go(1, { lead: "OP11-022" });
    expect([offers(h).length, pw(h, "c"), rested(h, "p1"), life(h, "p1").length]).toEqual([0, 4000, 3, 3]);
  });
});
