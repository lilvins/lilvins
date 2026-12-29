// Referee tests, group G27: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canDecline, canPlay, canTrigger, cards, choose, counterEvent, canCounter, defense, deck, decline, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
import { pay as returnDon } from "./b-kit.js";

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
/** The cards on offer, without the words that decline. */
const cardsOffered = (g: Game) => tails(g).filter((o) => o !== "done" && o !== "skip" && o !== "apply");
const bottom = (g: Game, n: number, p: PlayerId = "p1") => deck(g, p).slice(-n);
const isTired = (g: Game, id: string, p: PlayerId = "p1") => isRested(g, p, id);
/** Can this blocker stop an attack of p2's Leader on ours? */
const blocksFor = (g: Game, id: string) => {
  attack(g, FOE, ME);
  return canBlock(g, id);
};

const given = (g: Game, id: string, p: PlayerId = "p1") =>
  g.state.players[p].board.find((c) => c.instanceId === id)!.attachedDon!.length;
const leaderDon = (g: Game, p: PlayerId = "p1") => g.state.players[p].leaderAttachedDon.length;
/** p2 K.O.s that Character of p1 with an Event, in its own turn. */
const slain = (id: string, t: Table = {}) => {
  const g = set({ turn: "p2", foeHand: [KO5], ...t });
  hitBy(g, id);
  return g;
};


/** Cards on the field of p1 after its card "n" is played with five others there: n is trashed by the rule, not K.O.'d. */
const crowd = (number: string, t: Table = {}) => {
  const g = set({ ...t, mine: [`n:${number}`, ...same(4, "c")], hand: ["new:FIX-001", ...(t.hand ?? [])] });
  play(g, "new");
  if (offers(g).includes("n")) take(g, "n");
  else if (board(g, "p1").includes("n")) g.play((a) => JSON.stringify(a).includes('"n"'));
  return g;
};
const fire = (g: Game, id = "n") => (activate(g, id), accept(g), g);

/** The first offer that can be refused is refused; used when "none" must be possible. */
const nobody = (g: Game) => {
  expect(canDecline(g)).toBe(true);
  decline(g);
};
const use = (g: Game, id = "n") => (play(g, id), g);
/** p2's Leader attacks; p1 stands in the Counter Step. */
const threatened = (t: Table, target = ME) => {
  const g = set({ turn: "p2", ...t });
  attack(g, FOE, target);
  toCounter(g);
  return g;
};
const costOf = (g: Game, id: string, p: PlayerId = "p2") => cost(g.state, p, id);
/** Cards seen in a search: only the ones that can be chosen are offered. */
const MINUS1 = "minus:OP17-097"; // every opposing Character −1 cost

/** Cards that are now rested DON!!, active DON!! and all DON!! on the field. */
const dons3 = (g: Game, p: PlayerId = "p1") => [active(g, p), rested(g, p), don(g, p)];
const up = (life = "a") => [`${life}:FIX-001^`];
const isUp = (g: Game, id: string) => g.state.players.p1.life.find((c) => c.instanceId === id)!.faceUp === true;
const MINK = "OP08-021";
const cardsInHand = (g: Game, p: PlayerId) => g.state.players[p].hand.map((c) => c.cardNumber);
const noQuestion = (g: Game) => expect(offers(g)).toEqual([]);

const NAVY = "OP12-040";
const REV = "OP07-001";
const APOO = "ko:EB01-015"; // Character that rests one of cost 2 or less when played
/** p1 attacks with `by`, and p2 blocks with `with_`. */
const blocked = (g: Game, by: string, with_: string) => {
  attack(g, by, FOE);
  block(g, with_);
  return g;
};
const lifeCount = (g: Game, p: PlayerId = "p2") => g.state.players[p].life.length;

describe("P-092 Koby", () => {
  it("has 3000 less in the opponent's turn only", () => {
    expect(pw(set({ mine: ["n:P-092"] }), "n")).toBe(7000);
    expect(pw(set({ turn: "p2", mine: ["n:P-092"] }), "n")).toBe(4000);
  });
  it("attacking, brings a Navy Leader to 7000 through the opponent's next turn", () => {
    const g = set({ lead: NAVY, mine: ["n:P-092", "a:FIX-001"] });
    attack(g, "n", FOE);
    expect([pw(g, ME), pw(g, "a")]).toEqual([7000, 2000]);
    settle(g);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("changes the base, so given DON!! still count", () => {
    const g = set({ lead: NAVY, mine: ["n:P-092"], don: { active: 2, leader: 2 } });
    attack(g, "n", FOE);
    expect(pw(g, ME)).toBe(9000);
  });
  it("does nothing for a Leader of another type, or when another card attacks", () => {
    const g = set({ mine: ["n:P-092"] });
    attack(g, "n", FOE);
    expect(pw(g, ME)).toBe(5000);
    const other = set({ lead: NAVY, mine: ["n:P-092", "a:FIX-002"] });
    attack(other, "a", FOE);
    expect(pw(other, ME)).toBe(5000);
  });
});

describe("P-105 Sabo", () => {
  it("blocks and costs 8 under a Revolutionary Army Leader", () => {
    const g = set({ turn: "p2", lead: REV, mine: ["n:P-105"] });
    expect(costOf(g, "n", "p1")).toBe(8);
    expect(blocksFor(g, "n")).toBe(true);
  });
  it("does neither under another Leader", () => {
    const g = set({ turn: "p2", mine: ["n:P-105"] });
    expect(costOf(g, "n", "p1")).toBe(4);
    expect(blocksFor(g, "n")).toBe(false);
  });
  const T: Table = { hand: ["n:P-105"], mine: ["a:FIX-001"], life: ["t:FIX-002", "m:FIX-001", "b:FIX-002"], don: { active: 4 } };
  const pay = (g: Game, end: "top" | "bottom") => {
    accept(g);
    const id = end === "top" ? "t" : "b";
    take(g, offers(g).find((o) => tail(o) === id || o.includes(end))!);
    return g;
  };
  it("takes the top or the bottom Life card to give one rested DON!!, whatever the Leader", () => {
    const g = pay(use(set(T)), "top");
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(cardsOffered(g)).toEqual(["a", "n", ME].sort());
    take(g, "a");
    expect([given(g, "a"), rested(g, "p1")]).toEqual([1, 3]);
    const low = pay(use(set(T)), "bottom");
    take(low, ME);
    expect(hand(low, "p1")).toEqual(["b"]);
    expect(life(low, "p1")).toEqual(["t", "m"]);
    expect(leaderDon(low)).toBe(1);
  });
  it("may be refused, or give none", () => {
    const g = use(set(T));
    nobody(g);
    expect(lifeCount(g, "p1")).toBe(3);
    const none = pay(use(set(T)), "top");
    nobody(none);
    expect(rested(none, "p1")).toBe(4);
  });
  it("cannot be paid without Life", () => {
    const g = use(set({ ...T, life: 0 }));
    finishYes(g);
    expect(rested(g, "p1")).toBe(4);
  });
});

describe("P-154 Monkey.D.Luffy", () => {
  const H = ["n:P-154", "eight:P-153", "ten:OP07-119", "trio:OP13-007", "l:P-022"];
  const T: Table = { lead: "OP16-001", hand: H, don: { active: 9 } };
  it("rests three DON!! to play an Ace of 8000 power at most", () => {
    const g = use(set(T));
    accept(g);
    expect(cardsOffered(g)).toEqual(["eight"]);
    take(g, "eight");
    expect(board(g, "p1")).toEqual(["n", "eight"]);
    expect(isTired(g, "eight")).toBe(false);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 9]);
  });
  it("may be refused, or play none", () => {
    const g = use(set(T));
    nobody(g);
    expect(active(g, "p1")).toBe(3);
    const none = use(set(T));
    accept(none);
    nobody(none);
    expect(board(none, "p1")).toEqual(["n"]);
    expect(active(none, "p1")).toBe(0);
  });
  it("cannot be paid with two active DON!!", () => {
    const g = use(set({ ...T, don: { active: 8, rested: 2 } }));
    finishYes(g);
    expect(board(g, "p1")).toEqual(["n"]);
    expect(active(g, "p1")).toBe(2);
  });
  it("plays nothing under another Leader", () => {
    const g = use(set({ ...T, lead: "OP17-001" }));
    finishYes(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
});

describe("PRB02-009 Mr.3(Galdino)", () => {
  /** p2 plays a Character that rests the chosen one. */
  const restedBy = (t: Table, id = "n") => {
    const g = set({ turn: "p2", foeHand: [APOO], ...t });
    play(g, "ko");
    choose(g, id);
    return g;
  };
  it("rested by an opposing effect, may trash itself to draw two", () => {
    const g = restedBy({ mine: ["n:PRB02-009"] });
    expect(g.player).toBe("p1");
    accept(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
  it("may stay, rested", () => {
    const g = restedBy({ mine: ["n:PRB02-009"] });
    nobody(g);
    expect(isTired(g, "n")).toBe(true);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("does it in its own turn too, rested by an opposing [Trigger]", () => {
    const g = set({ mine: ["n:PRB02-009"], foeLife: ["t:EB05-016"] });
    strike(g, ME, FOE);
    const options = triggerTargets(g);
    expect(options).toContain("n");
    triggerOn(g, "n");
    expect(g.player).toBe("p1");
    accept(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
  it("does nothing when another Character is rested, or when it was rested already", () => {
    const g = restedBy({ mine: ["n:PRB02-009", "a:FIX-001"] }, "a");
    noQuestion(g);
    expect(hand(g, "p1")).toEqual([]);
    const tired = set({ turn: "p2", foeHand: [APOO], mine: ["n:PRB02-009!"] });
    play(tired, "ko");
    if (cardsOffered(tired).includes("n")) take(tired, "n");
    expect(tired.player).toBe("p2");
    expect(hand(tired, "p1")).toEqual([]);
  });
  it("does nothing when it attacks, or is rested to pay its own player's cost", () => {
    const g = set({ mine: ["n:PRB02-009"] });
    attack(g, "n", FOE);
    expect(hand(g, "p1")).toEqual([]);
    expect(g.player).toBe("p2");
    const own = use(set({ hand: ["e:OP14-038"], mine: ["n:PRB02-009"], don: { active: 1 } }), "e");
    accept(own);
    choose(own, "n", ME);
    finish(own);
    expect(board(own, "p1")).toEqual(["n"]);
    expect(hand(own, "p1")).toEqual([top()]);
  });
  it("blocks, without drawing", () => {
    const g = set({ turn: "p2", mine: ["n:PRB02-009"] });
    expect(blocksFor(g, "n")).toBe(true);
    block(g, "n");
    noQuestion(g);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("ST10-006 Monkey.D.Luffy", () => {
  const FOES = ["b:EB01-017", "eight:EB01-041", "nine:EB02-043", "b2:EB01-017"];
  it("attacks in the turn it is played", () => {
    expect(canAttack(set({ mine: ["n:ST10-006*"] }), "n", FOE)).toBe(true);
  });
  it("K.O.s one of 8000 power at most when a [Blocker] is used, the blocker or another", () => {
    const g = blocked(set({ mine: ["n:ST10-006"], theirs: FOES }), "n", "b");
    expect(g.player).toBe("p1");
    expect(cardsOffered(g)).toEqual(["b", "b2", "eight"]);
    take(g, "eight");
    expect(trash(g, "p2")).toEqual(["eight"]);
    expect(g.state.phase).toBe("counter");
  });
  it("ends the battle at once when the blocker falls", () => {
    const g = blocked(set({ mine: ["n:ST10-006"], theirs: FOES }), "n", "b");
    take(g, "b");
    expect(trash(g, "p2")).toEqual(["b"]);
    expect(g.state.phase).toBe("main");
    expect(g.state.activeAttack ?? null).toBeNull();
    expect(lifeCount(g)).toBe(3);
  });
  it("may K.O. nobody", () => {
    const g = blocked(set({ mine: ["n:ST10-006"], theirs: FOES }), "n", "b");
    nobody(g);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("does it for the attack of another card, and once in a turn", () => {
    const g = blocked(set({ mine: ["n:ST10-006", "a:OP05-044"], theirs: FOES }), "a", "b");
    expect(g.player).toBe("p1");
    take(g, "eight");
    settle(g);
    blocked(g, "n", "b2");
    expect(g.player).toBe("p2");
    expect(trash(g, "p2")).not.toContain("b2");
  });
  it("does nothing when nobody blocks, or when its own side blocks", () => {
    const g = set({ mine: ["n:ST10-006"], theirs: FOES });
    strike(g, "n", FOE);
    expect(trash(g, "p2")).toEqual([]);
    const own = set({ turn: "p2", mine: ["n:ST10-006", "w:EB01-017"], theirs: FOES });
    attack(own, FOE, ME);
    block(own, "w");
    noQuestion(own);
    expect(trash(own, "p2")).toEqual([]);
  });
});

describe("ST30-007 Portgas.D.Ace", () => {
  it("rests one DON!! to attack at once", () => {
    const g = use(set({ hand: ["n:ST30-007"], don: { active: 5 } }));
    accept(g);
    expect(active(g, "p1")).toBe(0);
    expect(canAttack(g, "n", FOE)).toBe(true);
  });
  it("does not attack when that is refused, or cannot be paid", () => {
    const g = use(set({ hand: ["n:ST30-007"], don: { active: 5 } }));
    nobody(g);
    expect([active(g, "p1"), canAttack(g, "n")]).toEqual([1, false]);
    const poor = use(set({ hand: ["n:ST30-007"], don: { active: 4, rested: 3 } }));
    finishYes(poor);
    expect(canAttack(poor, "n")).toBe(false);
  });
  it("attacking, takes 1000 from one opposing Character for the turn", () => {
    const g = set({ mine: ["n:ST30-007"], theirs: ["x:FIX-002", "y:EB02-043"] });
    attack(g, "n", FOE);
    expect(cardsOffered(g)).toEqual(["x", "y"]);
    take(g, "y");
    settle(g);
    expect([pw(g, "y", "p2"), pw(g, "x", "p2")]).toEqual([8000, 4000]);
    untilTurn(g, 12);
    expect(pw(g, "y", "p2")).toBe(9000);
  });
  it("may take it from nobody", () => {
    const g = set({ mine: ["n:ST30-007"], theirs: ["x:FIX-002"] });
    attack(g, "n", FOE);
    nobody(g);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
});

describe("EB01-039 Conquerer of Three Worlds Ragnaraku", () => {
  const F = ["eight:OP05-044", "nine:EB05-021", "x:FIX-001"];
  it("returns one DON!! to K.O. one of cost 8 at most", () => {
    const g = use(set({ hand: ["n:EB01-039"], theirs: F, don: { active: 6 } }));
    accept(g);
    returnDon(g, 1);
    expect(don(g)).toBe(5);
    expect(cardsOffered(g)).toEqual(["eight", "x"]);
    take(g, "eight");
    expect(trash(g, "p2")).toEqual(["eight"]);
  });
  it("may be refused, or K.O. nobody", () => {
    const g = use(set({ hand: ["n:EB01-039"], theirs: F, don: { active: 5 } }));
    nobody(g);
    expect([don(g), trash(g, "p2").length]).toEqual([5, 0]);
    const none = use(set({ hand: ["n:EB01-039"], theirs: F, don: { active: 5 } }));
    accept(none);
    nobody(none);
    expect([don(none), trash(none, "p2").length]).toEqual([4, 0]);
  });
  it("pays before it chooses: a Shanks protected by the tenth DON!! falls", () => {
    const at = (foeDon: number) => {
      const g = use(set({ hand: ["n:EB01-039"], theirs: ["s:P-104"], don: { active: 10 }, foeDon: { active: foeDon } }));
      accept(g);
      returnDon(g, 1);
      choose(g, ...(offers(g).includes("s") ? ["s"] : []));
      return trash(g, "p2");
    };
    expect(at(9)).toEqual(["s"]);
    expect(at(10)).toEqual([]);
  });
  it("[Trigger] adds one active DON!!, when the DON!! deck has one", () => {
    const g = hit("EB01-039", { don: { active: 3, rested: 1 } });
    trigger(g);
    mostDon(g);
    expect(dons3(g)).toEqual([4, 1, 5]);
    const full = hit("EB01-039");
    if (canTrigger(full)) trigger(full);
    expect(don(full)).toBe(10);
  });
});

describe("EB02-040 BRAND NEW WORLD", () => {
  const TOP = ["four:EB02-034", "three:EB02-029", "ev:EB01-039", "low:FIX-001", "fifth:EB02-043"];
  it("takes one card of cost 4 or more among four, and orders the rest at the bottom", () => {
    const g = use(set({ hand: ["n:EB02-040"], top: TOP }));
    expect(cardsOffered(g)).toEqual(["ev", "four"]);
    pick(g, "four");
    order(g, 2, 0, 1);
    expect(hand(g, "p1")).toEqual(["four"]);
    expect(bottom(g, 3)).toEqual(["low", "three", "ev"]);
    expect(deck(g, "p1")[0]).toBe("fifth");
  });
  it("may take none", () => {
    const g = use(set({ hand: ["n:EB02-040"], top: TOP }));
    nobody(g);
    if (offers(g).length > 0) finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 4))).toEqual(["ev", "four", "low", "three"]);
  });
  it("[Trigger] does the same", () => {
    const g = hit("EB02-040", { top: TOP });
    trigger(g);
    pick(g, "ev");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(deck(g, "p1")[0]).toBe("fifth");
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("EB02-044 Sengoku", () => {
  const T = ["four:OP11-084", "five:EB01-049", "green:OP12-035", "bb:OP09-094", "ev:OP11-099"];
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:EB02-044"] }), "n")).toBe(true);
  });
  it("plays a black Navy Character of cost 4 at most from the trash, rested", () => {
    const g = use(set({ hand: ["n:EB02-044"], trash: T }));
    expect(cardsOffered(g)).toEqual(["four"]);
    take(g, "four");
    expect(cardsOnField(g)).toEqual(["EB02-044", "OP11-084"]);
    expect(g.state.players.p1.board.map((c) => c.rested)).toEqual([false, true]);
  });
  it("may play none, and does not look in the hand", () => {
    const g = use(set({ hand: ["n:EB02-044", "h:OP11-084"], trash: T }));
    expect(cardsOffered(g)).toEqual(["four"]);
    nobody(g);
    expect(board(g, "p1")).toEqual(["n"]);
    const none = use(set({ hand: ["n:EB02-044", "h:OP11-084"], trash: T.slice(1) }));
    expect(cardsOffered(none)).toEqual([]);
  });
  it("lets the [On Play] of that Character happen", () => {
    const g = use(set({ hand: ["n:EB02-044"], trash: ["hina:ST06-008"], theirs: ["x:EB01-041"] }));
    choose(g, "hina");
    choose(g, "x");
    expect(costOf(g, "x")).toBe(2);
  });
});

describe("EB02-045 Trafalgar Law", () => {
  const start = (t: Table = {}) => use(set({ hand: ["n:EB02-045"], trash: ["a:FIX-001", "b:FIX-002", "c:FIX-001"], foeHand: same(5, "h"), ...t }));
  const paid = (g: Game) => {
    accept(g);
    choose(g, "c", "a");
    return g;
  };
  /** Chooses the option by its place in the text. */
  const option = (g: Game, n: number) => take(g, cardsOffered(g).length > 0 ? offers(g).filter((o) => o !== "skip" && o !== "done")[n]! : offers(g)[n]!);
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:EB02-045"] }), "n")).toBe(true);
  });
  it("places two cards of the trash at the bottom, in the wanted order, to draw one", () => {
    const g = paid(start());
    expect(bottom(g, 2)).toEqual(["c", "a"]);
    expect(trash(g, "p1")).toEqual(["b"]);
    option(g, 0);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(hand(g, "p2")).toHaveLength(5);
  });
  it("or makes the opponent trash one of five cards, of the opponent's choice", () => {
    const g = paid(start());
    option(g, 1);
    expect(g.player).toBe("p2");
    expect(cardsOffered(g)).toHaveLength(5);
    take(g, "h3");
    expect(trash(g, "p2")).toEqual(["h3"]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("takes nothing from a hand of four, and can still draw", () => {
    const g = paid(start({ foeHand: same(4, "h") }));
    if (offers(g).length > 1) option(g, 1);
    expect(hand(g, "p2")).toHaveLength(4);
    const draw = paid(start({ foeHand: same(4, "h") }));
    if (offers(draw).length > 0) option(draw, 0);
    expect(hand(draw, "p1")).toEqual([top()]);
  });
  it("may be refused, and cannot be paid with one card", () => {
    const g = start();
    nobody(g);
    expect(trash(g, "p1")).toHaveLength(3);
    const poor = start({ trash: ["a:FIX-001"] });
    finishYes(poor);
    expect(trash(poor, "p1")).toEqual(["a"]);
    expect(hand(poor, "p1")).toEqual([]);
  });
});

describe("EB03-021 Alvida", () => {
  const F = ["low:P-026", "p4:OP05-083", "three:EB02-029", "five:OP12-076", "weak4:OP05-101"];
  const start = (t: Table = {}) => use(set({ hand: ["n:EB03-021", "h:FIX-001"], theirs: F, mine: ["m:FIX-002", "own4:OP07-027"], ...t }));
  it("trashes a card to place one of 4000 base power at most, and one of base cost 3 at most of either side", () => {
    const g = start();
    accept(g);
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(cardsOffered(g)).toEqual(["p4"]);
    take(g, "p4");
    expect(cardsOffered(g)).toEqual(["m", "three"]);
    take(g, "m");
    expect(bottom(g, 1)).toEqual(["m"]);
    expect(bottom(g, 1, "p2")).toEqual(["p4"]);
  });
  it("may choose nobody for either part", () => {
    const g = start();
    accept(g);
    choose(g, "h");
    nobody(g);
    expect(cardsOffered(g)).toEqual(["m", "p4", "three"]);
    nobody(g);
    expect(board(g, "p2")).toHaveLength(5);
    expect(board(g, "p1")).toHaveLength(3);
  });
  it("counts the base cost and power, not changed ones", () => {
    const now = set({ hand: ["n:EB03-021", "h:FIX-001", MINUS1], mine: ["a:P-026"], theirs: ["four:OP07-027", "x:FIX-001"] });
    play(now, "minus");
    expect(costOf(now, "four")).toBe(3);
    play(now, "n");
    accept(now);
    choose(now, "h");
    expect(cardsOffered(now)).toEqual(["x"]);
    nobody(now);
    expect(cardsOffered(now)).toEqual(["x"]);
  });
  it("does not count a lowered power either", () => {
    const g = set({ hand: ["n:EB03-021", "h:FIX-001"], mine: ["ace:ST30-007"], theirs: ["five:OP07-108"] });
    attack(g, "ace", FOE);
    choose(g, "five");
    settle(g);
    expect(pw(g, "five", "p2")).toBe(5000);
    play(g, "n");
    accept(g);
    choose(g, "h");
    expect(cardsOffered(g)).toEqual([]);
  });
  it("may be refused, and needs a card in hand", () => {
    const g = start();
    nobody(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    const poor = start({ hand: ["n:EB03-021"] });
    finishYes(poor);
    expect(board(poor, "p2")).toHaveLength(5);
  });
});

describe("EB03-034 Charlotte Linlin", () => {
  it("played, draws one, puts one card of the hand on top of the deck and adds an active DON!!", () => {
    const g = use(set({ hand: ["n:EB03-034", "h:FIX-002"], don: { active: 8 } }));
    expect(cardsOffered(g)).toEqual(["h", top()]);
    take(g, "h");
    mostDon(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(deck(g, "p1").slice(0, 2)).toEqual(["h", top(2)]);
    expect(dons3(g)).toEqual([2, 7, 9]);
  });
  it("may add none, and cannot with all ten on the field", () => {
    const g = use(set({ hand: ["n:EB03-034", "h:FIX-002"], don: { active: 8 } }));
    take(g, "h");
    take(g, offers(g).find((o) => o === "don-0") ?? offers(g).find((o) => o === "skip" || o === "done")!);
    expect(don(g)).toBe(8);
    const full = use(set({ hand: ["n:EB03-034", "h:FIX-002"] }));
    take(full, "h");
    mostDon(full);
    expect(dons3(full)).toEqual([3, 7, 10]);
  });
  // Cost 7: only an Event without a cost limit reaches it.
  const fall = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: ["n:EB03-034"], foeHand: ["ko:EB01-059"], ...t });
    hitBy(g, "n");
    return g;
  };
  it("K.O.'d, returns one DON!! to put the top card of the deck on top of the Life cards", () => {
    const g = fall({ don: { active: 4 } });
    accept(g);
    returnDon(g, 1);
    if (offers(g).length > 0) take(g, offers(g).find((o) => o !== "skip" && o !== "done")!);
    expect(don(g)).toBe(3);
    expect(life(g, "p1")).toHaveLength(4);
    expect(life(g, "p1")[0]).toBe(top());
    expect(trash(g, "p1")).toEqual(["n"]);
  });
  it("may be refused then, and cannot be paid without DON!!", () => {
    const g = fall({ don: { active: 4 } });
    nobody(g);
    expect([don(g), life(g, "p1").length]).toEqual([4, 3]);
    expect(life(fall({ don: {} }), "p1")).toHaveLength(3);
  });
});

describe("EB03-050 Conis", () => {
  const T: Table = { hand: ["n:EB03-050"], mine: ["s:OP05-108", "o:FIX-002"] };
  it("gives [Double Attack] to a Sky Island Character", () => {
    const g = use(set(T));
    expect(cardsOffered(g)).toEqual(["n", "s"]);
    take(g, "s");
    strike(g, "s", FOE);
    settle(g);
    expect(lifeCount(g)).toBe(1);
  });
  it("may give it to nobody", () => {
    const g = use(set(T));
    nobody(g);
    strike(g, "s", FOE);
    settle(g);
    expect(lifeCount(g)).toBe(2);
  });
  it("lasts for this turn", () => {
    const g = use(set({ ...T, foeLife: 5 }));
    take(g, "s");
    untilTurn(g, 13);
    strike(g, "s", FOE);
    settle(g);
    expect(lifeCount(g)).toBe(4);
  });
});

describe("EB04-004 Zeff", () => {
  it("attacking, brings any Leader to 7000 until the end of the opponent's next turn", () => {
    const g = set({ mine: ["n:EB04-004", "a:FIX-001"] });
    attack(g, "n", FOE);
    settle(g);
    expect([pw(g, ME), pw(g, "a"), pw(g, FOE, "p2")]).toEqual([7000, 2000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("changes the base of a 6000 Leader, given DON!! apart", () => {
    const g = set({ lead: "OP13-002", mine: ["n:EB04-004"], don: { active: 3, leader: 1 } });
    attack(g, "n", FOE);
    expect(pw(g, ME)).toBe(8000);
  });
  it("does nothing when it is played, or when another card attacks", () => {
    const g = use(set({ hand: ["n:EB04-004"], mine: ["a:FIX-002"] }));
    attack(g, "a", FOE);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("EB04-017 Mystoms", () => {
  const F = ["x:EB01-041", "y:FIX-002"];
  const M = ["n:EB04-017", "m1:OP08-027", "m2:OP08-035"];
  it("with three Minks, itself included, takes 1 from the cost of every opposing Character in its turn", () => {
    const g = set({ mine: M, theirs: F });
    expect([costOf(g, "x"), costOf(g, "y"), costOf(g, "m1", "p1")]).toEqual([5, 1, 1]);
  });
  it("takes nothing with two Minks, or in the opponent's turn", () => {
    expect(costOf(set({ mine: [...M.slice(0, 2), "o:FIX-001"], theirs: F }), "x")).toBe(6);
    expect(costOf(set({ turn: "p2", mine: M, theirs: F }), "x")).toBe(6);
  });
  const H = ["n:EB04-017", "five:OP08-023", "six:OP12-032", "o:FIX-001"];
  it("played under a Minks Leader, plays a Minks Character of cost 5 at most", () => {
    const g = use(set({ lead: MINK, hand: H }));
    expect(cardsOffered(g)).toEqual(["five"]);
    take(g, "five");
    expect(board(g, "p1")).toEqual(["n", "five"]);
    expect(isTired(g, "five")).toBe(false);
  });
  it("may play none, and plays nothing under another Leader", () => {
    const g = use(set({ lead: MINK, hand: H }));
    nobody(g);
    expect(board(g, "p1")).toEqual(["n"]);
    noQuestion(use(set({ hand: H })));
  });
});

describe("EB04-045 Ginny", () => {
  const T: Table = { lead: REV, mine: ["n:EB04-045", "r:EB05-041", "o:FIX-001", "w:OP12-095"], theirs: ["e:OP05-044", "s:EB02-043"] };
  it("rests to raise a Revolutionary Army card by 1000, with two Characters of cost 8 on the whole field", () => {
    const g = fire(set(T));
    expect(isTired(g, "n")).toBe(true);
    expect(cardsOffered(g)).toEqual(["n", ME, "r", "w"].sort());
    take(g, "r");
    expect(pw(g, "r")).toBe(5000);
    untilTurn(g, 12);
    expect(pw(g, "r")).toBe(4000);
  });
  it("can raise the Leader, or nobody", () => {
    const g = fire(set(T));
    take(g, ME);
    expect(pw(g, ME)).toBe(6000);
    const none = fire(set(T));
    nobody(none);
    expect(["n", "r", "w"].map((id) => pw(none, id))).toEqual([2000, 4000, 5000]);
  });
  it("does not choose a Leader of another type", () => {
    const g = fire(set({ ...T, lead: "FIX-LEADER-R", theirs: ["e:OP05-044", "e2:OP05-044"] }));
    expect(cardsOffered(g)).toEqual(["n", "r", "w"]);
  });
  it("with one such Character only, can still rest itself, for nothing", () => {
    const g = set({ ...T, theirs: ["s:EB02-043"] });
    expect(canActivate(g, "n")).toBe(true);
    fire(g);
    expect(isTired(g, "n")).toBe(true);
    expect(cardsOffered(g)).toEqual([]);
  });
  it("cannot be used while rested", () => {
    expect(canActivate(set({ ...T, mine: ["n:EB04-045!", "w:OP12-095"] }), "n")).toBe(false);
  });
});

describe("EB05-011 Otohime", () => {
  const SHIRA = "OP11-022";
  const F = ["five:OP12-076", "six:EB01-041"];
  const T: Table = { lead: SHIRA, hand: ["n:EB05-011"], life: up(), theirs: F };
  const turned = (g: Game) => {
    accept(g);
    if (offers(g).includes("a")) take(g, "a");
    return g;
  };
  it("turns the top Life card face-down to rest one of cost 5 at most", () => {
    const g = turned(use(set(T)));
    expect(isUp(g, "a")).toBe(false);
    expect(cardsOffered(g)).toEqual(["five"]);
    take(g, "five");
    expect(isTired(g, "five", "p2")).toBe(true);
  });
  it("may be refused, or rest nobody", () => {
    const g = use(set(T));
    nobody(g);
    expect(isUp(g, "a")).toBe(true);
    const none = turned(use(set(T)));
    nobody(none);
    expect([isUp(none, "a"), isTired(none, "five", "p2")]).toEqual([false, false]);
  });
  it("cannot be paid with the top card face-down, even if a lower one is face-up", () => {
    const g = use(set({ ...T, life: ["d:FIX-001", "a:FIX-001^"] }));
    noQuestion(g);
    expect(isUp(g, "a")).toBe(true);
    noQuestion(use(set({ ...T, life: 0 })));
  });
  it("does nothing under another Leader", () => {
    const g = use(set({ ...T, lead: MINK }));
    finishYes(g);
    expect(isTired(g, "five", "p2")).toBe(false);
  });
});

const defend = (number: string, t: Table = {}, target = ME) => {
  const g = set({ turn: "p2", lead: "OP14-040", mine: [`n:${number}`, "a:FIX-001!"], ...t });
  attack(g, FOE, target);
  return g;
};
/** Uses the effect offered in answer to the attack, on either way of asking. */
const answer = (g: Game) => {
  if (canActivate(g, "n")) activate(g, "n");
  accept(g);
};

describe("EB05-013 Shirley", () => {
  it("rests one DON!! to raise a Fish-Man or Merfolk Leader by 2000 for the battle", () => {
    for (const lead of ["OP14-040", "OP11-022"]) {
      const g = defend("EB05-013", { lead });
      answer(g);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
      expect([pw(g, ME), pw(g, "n")]).toEqual([7000, 4000]);
      settle(g);
      expect(pw(g, ME)).toBe(5000);
      expect(lifeCount(g, "p1")).toBe(3);
    }
  });
  it("may be refused", () => {
    const g = defend("EB05-013");
    nobody(g);
    expect([active(g, "p1"), pw(g, ME)]).toEqual([10, 5000]);
  });
  it("cannot be paid without an active DON!!", () => {
    const g = defend("EB05-013", { don: { rested: 3 } });
    noQuestion(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("works once in a turn", () => {
    const g = defend("EB05-013", { theirs: ["x:OP12-076"] });
    answer(g);
    settle(g);
    attack(g, "x", ME);
    noQuestion(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("is offered when a Character is attacked too, for the Leader only", () => {
    const g = defend("EB05-013", {}, "a");
    answer(g);
    expect(active(g, "p1")).toBe(9);
    expect([pw(g, ME), defense(g)]).toEqual([7000, 2000]);
  });
  it("raises nothing under a Leader of another type", () => {
    const g = defend("EB05-013", { lead: NAVY });
    finishYes(g);
    expect([pw(g, ME), pw(g, "n")]).toEqual([5000, 4000]);
  });
});

describe("EB05-017 Mermaid Cafe Dancers", () => {
  it("rests one DON!! and trashes itself to raise the Leader by 4000 for the battle", () => {
    const g = defend("EB05-017");
    answer(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(rested(g, "p1")).toBe(1);
    expect(pw(g, ME)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("works while rested, and twice with two of them", () => {
    const g = defend("EB05-017", { lead: "OP11-022", mine: ["n:EB05-017!", "n2:EB05-017"] });
    finishYes(g);
    if (offers(g).length > 0) finishYes(g);
    expect(sorted(trash(g, "p1"))).toEqual(["n", "n2"]);
    expect(pw(g, ME)).toBe(13000);
  });
  it("may be refused, and needs an active DON!!", () => {
    const g = defend("EB05-017");
    nobody(g);
    expect(board(g, "p1")).toContain("n");
    const poor = defend("EB05-017", { don: { rested: 3 } });
    noQuestion(poor);
    expect(board(poor, "p1")).toContain("n");
  });
  it("is offered when a Character is attacked too, for the Leader only", () => {
    const g = defend("EB05-017", {}, "a");
    answer(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect([pw(g, ME), defense(g)]).toEqual([9000, 2000]);
  });
  it("raises nothing under a Leader of another type", () => {
    const g = defend("EB05-017", { lead: NAVY });
    finishYes(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("EB05-022 Octopako", () => {
  it("K.O.'d by an effect or in battle, draws two", () => {
    expect(hand(slain("n", { mine: ["n:EB05-022"] }), "p1")).toEqual([top(1), top(2)]);
    const g = set({ turn: "p2", mine: ["n:EB05-022!"] });
    strike(g, FOE, "n");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
  it("draws nothing when it goes back to the hand, or is trashed by the rule", () => {
    const g = slain("n", { mine: ["n:EB05-022"], foeHand: [BOUNCE6] });
    expect(cardsInHand(g, "p1")).toEqual(["EB05-022"]);
    const full = crowd("EB05-022");
    expect(trash(full, "p1")).toEqual(["n"]);
    expect(hand(full, "p1")).toEqual([]);
  });
});

describe("EB05-029 Kimono Sleeve Cage", () => {
  const F = ["six:EB01-041", "seven:EB02-043", "x:FIX-001"];
  const start = (t: Table = {}) => use(set({ hand: ["n:EB05-029", "h:FIX-001"], theirs: F, ...t }));
  it("trashes a card to return one of cost 6 at most to the hand", () => {
    const g = start();
    accept(g);
    choose(g, "h");
    expect(sorted(trash(g, "p1"))).toEqual(["h", "n"]);
    expect(cardsOffered(g)).toEqual(["six", "x"]);
    take(g, "six");
    expect(cardsInHand(g, "p2")).toEqual(["EB01-041"]);
    expect(board(g, "p2")).toEqual(["seven", "x"]);
  });
  it("silences first an effect that would keep the Character on the field", () => {
    for (const number of ["ST15-005", "OP12-053", "OP08-045"]) {
      const g = start({ theirs: [`k:${number}`], foeHand: ["f:FIX-001"] });
      accept(g);
      choose(g, "h");
      choose(g, "k");
      expect(g.player).toBe("p1");
      expect(sorted(cardsInHand(g, "p2"))).toEqual(sorted(["FIX-001", number]));
      expect(trash(g, "p2")).toEqual([]);
    }
  });
  it("may be refused, or return nobody", () => {
    const g = start();
    nobody(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    const none = start();
    accept(none);
    choose(none, "h");
    nobody(none);
    expect(board(none, "p2")).toHaveLength(3);
  });
  it("cannot be paid with no other card in hand", () => {
    const g = set({ hand: ["n:EB05-029"], theirs: F });
    if (canPlay(g, "n")) play(g, "n");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("[Trigger] draws two and trashes one", () => {
    const g = hit("EB05-029", { hand: ["h:FIX-001"] });
    trigger(g);
    expect(cardsOffered(g)).toEqual(["h", top(1), top(2)].sort());
    take(g, top(1));
    expect(sorted(hand(g, "p1"))).toEqual(["h", top(2)].sort());
    expect(sorted(trash(g, "p1"))).toEqual(sorted([top(1), "t"]));
  });
});

describe("EB05-035 Speed", () => {
  const TOP = ["a:EB01-025", "b:OP11-087", "c:FIX-001", "d:OP06-076", "e:FIX-002", "sixth:OP08-083"];
  const start = (t: Table = {}) => use(set({ hand: ["n:EB05-035", "s:OP11-090", "o:FIX-001"], top: TOP, don: { active: 8 }, ...t }));
  const paid = (g: Game) => {
    accept(g);
    returnDon(g, 1);
    return g;
  };
  it("returns one DON!!, takes two SMILE cards among five, then plays two of 5000 power at most", () => {
    const g = paid(start());
    expect(don(g)).toBe(7);
    expect(cardsOffered(g)).toEqual(["a", "b", "d"]);
    pick(g, "a");
    pick(g, "b");
    order(g, 2, 0, 1);
    expect(bottom(g, 3)).toEqual(["e", "c", "d"]);
    expect(cardsOffered(g)).toEqual(["a", "s"]);
    take(g, "a");
    take(g, "s");
    expect(sorted(board(g, "p1"))).toEqual(["a", "n", "s"]);
    expect(sorted(hand(g, "p1"))).toEqual(["b", "o"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
  });
  it("may take none and still play from the hand, or play none", () => {
    const g = paid(start());
    nobody(g);
    if (offers(g).some((o) => o.startsWith("order"))) order(g, 0, 1, 2, 3, 4);
    expect(cardsOffered(g)).toEqual(["s"]);
    nobody(g);
    expect(board(g, "p1")).toEqual(["n"]);
    expect(sorted(hand(g, "p1"))).toEqual(["o", "s"]);
  });
  it("may be refused altogether", () => {
    const g = start();
    nobody(g);
    expect([don(g), deck(g, "p1")[0], board(g, "p1").length]).toEqual([8, "a", 1]);
  });
});

describe("EB05-038 Russian", () => {
  const T: Table = { hand: ["n:EB05-038"], mine: ["p:OP14-065", "q:OP10-067", "o:FIX-001"], theirs: ["x:OP14-065"] };
  it("raises one own Senor Pink by 3000 for the turn", () => {
    const g = use(set(T));
    expect(cardsOffered(g)).toEqual(["p", "q"]);
    take(g, "p");
    expect([pw(g, "p"), pw(g, "q")]).toEqual([8000, 6000]);
    untilTurn(g, 12);
    expect(pw(g, "p")).toBe(5000);
  });
  it("may raise nobody, and raises no other card", () => {
    const g = use(set(T));
    nobody(g);
    expect(pw(g, "p")).toBe(5000);
    const none = use(set({ ...T, mine: ["o:FIX-001"] }));
    expect(cardsOffered(none)).toEqual([]);
    expect([pw(none, "o"), pw(none, ME)]).toEqual([2000, 5000]);
  });
});

describe("OP03-048 Nojiko", () => {
  const T: Table = { hand: ["n:OP03-048"], mine: ["m:FIX-001"], theirs: ["five:OP12-076", "six:EB01-041"] };
  it("under Nami, returns an opposing Character of cost 5 at most", () => {
    for (const lead of ["OP11-041", "P-117"]) {
      const g = use(set({ ...T, lead }));
      expect(cardsOffered(g)).toEqual(["five"]);
      take(g, "five");
      expect(cardsInHand(g, "p2")).toEqual(["OP12-076"]);
    }
  });
  it("may return nobody", () => {
    const g = use(set({ ...T, lead: "P-117" }));
    nobody(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("does nothing under another Leader", () => {
    const g = use(set({ ...T, lead: "OP11-022" }));
    noQuestion(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
});

describe("OP05-086 Nefeltari Vivi", () => {
  const at = (n: number, mark = "") => set({ turn: "p2", mine: [`n:OP05-086${mark}`], trash: same(n, "t"), foeHand: ["ko:OP11-091"] });
  it("blocks with ten cards in the trash, or more", () => {
    expect(blocksFor(at(10), "n")).toBe(true);
    expect(blocksFor(at(11), "n")).toBe(true);
  });
  it("does not block with nine, or rested", () => {
    expect(blocksFor(at(9), "n")).toBe(false);
    expect(blocksFor(at(10, "!"), "n")).toBe(false);
  });
  it("loses it when the trash falls to nine", () => {
    const g = set({ mine: ["n:OP05-086", "l:EB02-045*"], hand: ["law:EB02-045"], trash: same(11, "t") });
    play(g, "law");
    accept(g);
    choose(g, "t0", "t1");
    finishYes(g);
    expect(trash(g, "p1")).toHaveLength(9);
    untilTurn(g, 12);
    expect(blocksFor(g, "n")).toBe(false);
  });
});

describe("OP05-116 Hino Bird Zap", () => {
  const F = ["one:FIX-001", "three:EB02-029", "four:OP07-027"];
  it("K.O.s one whose cost is no more than the opponent's Life", () => {
    const g = use(set({ hand: ["n:OP05-116"], life: 5, foeLife: 3, theirs: F }));
    expect(cardsOffered(g)).toEqual(["one", "three"]);
    take(g, "three");
    expect(trash(g, "p2")).toEqual(["three"]);
  });
  it("reaches nobody with no opposing Life, and may choose nobody", () => {
    const g = use(set({ hand: ["n:OP05-116"], foeLife: 0, theirs: F }));
    expect(cardsOffered(g)).toEqual([]);
    const none = use(set({ hand: ["n:OP05-116"], foeLife: 4, theirs: F }));
    expect(cardsOffered(none)).toHaveLength(3);
    nobody(none);
    expect(board(none, "p2")).toHaveLength(3);
  });
  it("[Trigger] does the same, by the Life of the attacker", () => {
    const g = hit("OP05-116", { foeLife: 4, theirs: ["five:OP12-076", ...F] });
    expect(triggerTargets(g)).toEqual(["four", "one", "three"]);
    triggerOn(g, "four");
    expect(trash(g, "p2")).toEqual(["four"]);
  });
});

describe("OP06-066 Vinsmoke Yonji", () => {
  const T: Table = {
    lead: "OP06-042",
    mine: ["n:OP06-066"],
    hand: ["h4:OP06-067", "h2:OP06-066", "o:OP07-027"],
    trash: ["t4:OP11-046", "niji:OP11-045"],
    don: { active: 3 },
  };
  const paid = (g: Game) => {
    activate(g, "n");
    accept(g);
    returnDon(g, 1);
    accept(g);
    return g;
  };
  it("returns one DON!! and trashes itself to play a Yonji of cost 4 from the hand or the trash", () => {
    const g = paid(set(T));
    expect(don(g)).toBe(2);
    expect(trash(g, "p1")).toContain("n");
    expect(cardsOffered(g)).toEqual(["h4", "t4"]);
    take(g, "t4");
    expect(cardsOnField(g)).toEqual(["OP11-046"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(false);
    const low = paid(set(T));
    take(low, "h4");
    expect(cardsOnField(low)).toEqual(["OP06-067"]);
  });
  it("may play none", () => {
    const g = paid(set(T));
    nobody(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("needs a DON!! on the field; a given one will do", () => {
    expect(canActivate(set({ ...T, don: {} }), "n")).toBe(false);
    const g = paid(set({ ...T, don: { leader: 1 } }));
    expect(don(g)).toBe(0);
    expect(cardsOffered(g)).toEqual(["h4", "t4"]);
  });
  it("plays nothing under another Leader", () => {
    const g = set({ ...T, lead: "FIX-LEADER-R" });
    if (canActivate(g, "n")) paid(g);
    finishYes(g);
    expect(cardsOnField(g)).not.toContain("OP06-067");
    expect(cardsOnField(g)).not.toContain("OP11-046");
  });
});

describe("OP07-002 Ain", () => {
  it("brings one opposing Character to 0 power for the turn", () => {
    const g = use(set({ hand: ["n:OP07-002"], mine: ["m:FIX-001"], theirs: ["x:EB02-043", "y:FIX-002"] }));
    expect(cardsOffered(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([0, 4000]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(9000);
  });
  it("may choose nobody", () => {
    const g = use(set({ hand: ["n:OP07-002"], theirs: ["x:EB02-043"] }));
    nobody(g);
    expect(pw(g, "x", "p2")).toBe(9000);
  });
  it("lets a Counter raise it from 0", () => {
    const g = use(set({ hand: ["n:OP07-002"], theirs: ["x:EB02-043!"], foeHand: ["k:OP05-086"] }));
    take(g, "x");
    attack(g, ME, "x");
    toCounter(g);
    g.play({ type: "counter", cardInstanceId: "k" });
    expect(defense(g)).toBe(1000);
  });
  it("wipes an earlier gain for this turn only", () => {
    const g = set({ hand: ["n:OP07-002"], mine: ["a:FIX-002"], theirs: ["x:OP05-012"], foeHand: ["k:OP07-018"] });
    attack(g, "a", FOE);
    toCounter(g);
    counterEvent(g, "k");
    choose(g, "x");
    settle(g);
    expect(pw(g, "x", "p2")).toBe(7000);
    play(g, "n");
    take(g, "x");
    expect(pw(g, "x", "p2")).toBe(0);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, "x", "p2")).toBe(5000);
  });
  it("does nothing to a power already below 0", () => {
    const g = set({ hand: ["n:OP07-002", "b:OP09-008"], mine: ["s:OP09-008"], theirs: ["x:FIX-001"] });
    fire(g, "s");
    choose(g, "x");
    expect(pw(g, "x", "p2")).toBe(-1000);
    play(g, "n");
    choose(g, "x");
    expect(pw(g, "x", "p2")).toBe(-1000);
  });
});

describe("OP07-083 Gecko Moria", () => {
  const TB = ["t1:OP06-094", "t2:EB05-049", "t3:OP06-087", "t4:OP07-082"];
  const paid = (t: Table = {}) => {
    const g = fire(set({ mine: ["n:OP07-083"], trash: [...TB, "o:FIX-001"], ...t }));
    choose(g, "t3", "t1", "t4", "t2");
    if (offers(g).length > 0) order(g, 0, 1, 2, 3);
    return g;
  };
  it("places four Thriller Bark cards at the bottom, in the wanted order, for 1000 power and [Banish]", () => {
    const g = paid({ foeLife: ["l:OP05-116"] });
    expect(trash(g, "p1")).toEqual(["o"]);
    expect(bottom(g, 4)).toEqual(["t3", "t1", "t4", "t2"]);
    expect(pw(g, "n")).toBe(6000);
    strike(g, "n", FOE);
    expect(canTrigger(g)).toBe(false);
    expect([trash(g, "p2"), hand(g, "p2")]).toEqual([["l"], []]);
  });
  it("without it, a Life card goes to the hand", () => {
    const g = set({ mine: ["n:OP07-083"], foeLife: ["l:FIX-002"] });
    strike(g, "n", FOE);
    expect(hand(g, "p2")).toEqual(["l"]);
  });
  it("lasts for the turn", () => {
    const g = paid();
    untilTurn(g, 13);
    expect(pw(g, "n")).toBe(5000);
    strike(g, "n", FOE);
    expect(trash(g, "p2")).toEqual([]);
  });
  it("cannot be paid with three such cards", () => {
    expect(canActivate(set({ mine: ["n:OP07-083"], trash: [...TB.slice(1), "o:FIX-001"] }), "n")).toBe(false);
  });
  it("can be paid twice in a turn, even after attacking", () => {
    const g = paid({ trash: [...TB, "u1:OP06-094", "u2:OP06-094", "u3:OP06-094", "u4:OP06-094"] });
    strike(g, "n", FOE);
    settle(g);
    fire(g);
    choose(g, "u1", "u2", "u3", "u4");
    finish(g);
    expect(pw(g, "n")).toBe(7000);
  });
});

describe("OP08-046 Shakuyaku", () => {
  const T: Table = { mine: ["n:OP08-046"], theirs: ["x:FIX-001", "y:FIX-001"], hand: [KO5, "ko2:OP18-115"], foeHand: same(5, "h") };
  it("after an own effect removes a Character, the opponent places one of five cards at the bottom, and she rests", () => {
    const g = set(T);
    hitBy(g, "x");
    expect(g.player).toBe("p2");
    expect(cardsOffered(g)).toHaveLength(5);
    take(g, "h2");
    expect(bottom(g, 1, "p2")).toEqual(["h2"]);
    expect(hand(g, "p2")).toHaveLength(4);
    expect(isTired(g, "n")).toBe(true);
  });
  it("does it while rested already, and once in a turn", () => {
    const g = set({ ...T, mine: ["n:OP08-046!"], foeHand: same(7, "h") });
    hitBy(g, "x");
    take(g, "h2");
    expect(hand(g, "p2")).toHaveLength(6);
    play(g, "ko2");
    choose(g, "y");
    expect(trash(g, "p2")).toHaveLength(2);
    expect(hand(g, "p2")).toHaveLength(6);
  });
  it("does nothing with four cards in the opposing hand, and does not rest", () => {
    const g = set({ ...T, foeHand: same(4, "h") });
    hitBy(g, "x");
    expect(g.player).toBe("p1");
    expect(hand(g, "p2")).toHaveLength(4);
    expect(isTired(g, "n")).toBe(false);
  });
  it("counts a return to the hand, the returned card included in the five", () => {
    const g = set({ ...T, hand: [BOUNCE6], foeHand: same(4, "h") });
    hitBy(g, "x");
    expect(g.player).toBe("p2");
    expect(cardsOffered(g)).toHaveLength(5);
  });
  it("counts an own Character too", () => {
    const g = set({ ...T, mine: ["n:OP08-046", "bw:OP14-095"], hand: ["m:EB05-045"] });
    play(g, "m");
    take(g, "bw");
    expect(g.player).toBe("p2");
    take(g, "h0");
    expect(isTired(g, "n")).toBe(true);
  });
  it("does nothing for a K.O. in battle, or for one in the opponent's turn", () => {
    const g = set({ ...T, theirs: ["x:FIX-001!"] });
    strike(g, ME, "x");
    expect(trash(g, "p2")).toEqual(["x"]);
    expect(hand(g, "p2")).toHaveLength(5);
    const foe = slain("p", { mine: ["n:OP08-046", "p:EB05-043"], theirs: ["x:FIX-001"], foeHand: [KO5, ...same(5, "h")] });
    const say_ = offers(foe).find((o) => /ko/i.test(o));
    if (!offers(foe).includes("x") && say_) take(foe, say_);
    choose(foe, "x");
    expect(trash(foe, "p2")).toContain("x");
    expect(hand(foe, "p2")).toHaveLength(5);
    expect(isTired(foe, "n")).toBe(false);
  });
});

describe("OP08-111 S-Shark", () => {
  const at = (given_: number) => {
    const g = set({ mine: ["n:OP08-111", "a:FIX-001"], theirs: ["b:EB01-017"], don: { active: 2, on: { n: given_ } } });
    return g;
  };
  it("with a DON!!, cannot be blocked", () => {
    const g = at(1);
    attack(g, "n", FOE);
    expect(canBlock(g, "b")).toBe(false);
  });
  it("can be blocked without one, and frees no other attack", () => {
    const g = at(0);
    attack(g, "n", FOE);
    expect(canBlock(g, "b")).toBe(true);
    const next = at(1);
    strike(next, "n", FOE);
    settle(next);
    attack(next, ME, FOE);
    expect(canBlock(next, "b")).toBe(true);
  });
  it("[Trigger] trashes a card to be played with two Life cards left", () => {
    const g = hit("OP08-111", { hand: ["h:FIX-001"] });
    trigger(g);
    accept(g);
    choose(g, "h");
    expect(life(g, "p1")).toHaveLength(2);
    expect(cardsOnField(g)).toEqual(["OP08-111"]);
    expect(trash(g, "p1")).toEqual(["h"]);
  });
  it("[Trigger] does not play it with three left, or without a card to trash", () => {
    const g = hit("OP08-111", { hand: ["h:FIX-001"], life: ["t:OP08-111", "l1:FIX-001", "l2:FIX-001", "l3:FIX-001"] });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(cardsOnField(g)).toEqual([]);
    const poor = hit("OP08-111");
    if (canTrigger(poor)) trigger(poor);
    finishYes(poor);
    expect(cardsOnField(poor)).toEqual([]);
  });
});

describe("OP09-008 Building Snake", () => {
  const T: Table = { mine: ["n:OP09-008!"], theirs: ["x:FIX-002", "y:EB02-043"] };
  it("goes to the bottom of the deck to take 3000 from an opposing Character for the turn", () => {
    const g = fire(set(T));
    expect(cardsOnField(g)).toEqual([]);
    expect(g.state.players.p1.deck.at(-1)!.cardNumber).toBe("OP09-008");
    expect(cardsOffered(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([pw(g, "x", "p2"), pw(g, "y", "p2"), pw(g, FOE, "p2")]).toEqual([1000, 9000, 5000]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("may take it from nobody", () => {
    const g = fire(set(T));
    nobody(g);
    expect([pw(g, "x", "p2"), board(g, "p1").length]).toEqual([4000, 0]);
  });
  it("can be used without an opposing Character", () => {
    const g = set({ mine: ["n:OP09-008"] });
    expect(canActivate(g, "n")).toBe(true);
    fire(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP09-018 Get Out of Here!", () => {
  const start = (theirs: string[]) => use(set({ hand: ["n:OP09-018"], theirs }));
  it("K.O.s two whose powers make 4000", () => {
    const g = start(["a:FIX-001", "b:FIX-001", "five:EB02-029"]);
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    take(g, "a");
    choose(g, "b");
    expect(sorted(trash(g, "p2"))).toEqual(["a", "b"]);
  });
  it("does not take two that make 5000", () => {
    const g = start(["a:FIX-001", "c:EB01-005"]);
    take(g, "a");
    expect(cardsOffered(g)).toEqual([]);
    if (offers(g).length > 0) decline(g);
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("may take one of 4000, or nobody", () => {
    const g = start(["four:FIX-002", "a:FIX-001"]);
    take(g, "four");
    if (offers(g).length > 0) decline(g);
    expect(trash(g, "p2")).toEqual(["four"]);
    const none = start(["a:FIX-001"]);
    nobody(none);
    expect(trash(none, "p2")).toEqual([]);
  });
  it("adds a power below 0 to one above 4000", () => {
    const g = set({ hand: ["n:OP09-018"], mine: ["s:OP09-008"], theirs: ["a:FIX-001", "five:EB02-029", "six:OP07-027"] });
    fire(g, "s");
    take(g, "a");
    play(g, "n");
    take(g, "a");
    expect(cardsOffered(g)).toEqual(["five"]);
    choose(g, "five");
    expect(sorted(trash(g, "p2"))).toEqual(["a", "five"]);
  });
});

const TIRED2 = ["r1:FIX-001!", "r2:FIX-001!"];

describe("OP09-024 Usopp", () => {
  it("with two rested Characters, draws two and trashes two, any of the hand", () => {
    const g = use(set({ hand: ["n:OP09-024", "h:FIX-001"], mine: TIRED2 }));
    expect(cardsOffered(g)).toEqual(["h", top(1), top(2)].sort());
    take(g, "h");
    take(g, top(2));
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(sorted(trash(g, "p1"))).toEqual(["h", top(2)].sort());
  });
  it("does nothing with one, whoever else is rested", () => {
    const g = use(set({ hand: ["n:OP09-024", "h:FIX-001"], mine: ["r1:FIX-001!", "a:FIX-001"], theirs: ["x:FIX-001!"], tired: true }));
    noQuestion(g);
    expect(hand(g, "p1")).toEqual(["h"]);
  });
  it("counts itself when it is played rested", () => {
    const g = use(set({ lead: "OP09-022", hand: ["n:OP09-024", "h:FIX-001"], mine: ["r1:FIX-001!"] }));
    choose(g, "h", top(1));
    expect(hand(g, "p1")).toEqual([top(2)]);
    expect(trash(g, "p1")).toHaveLength(2);
  });
});

describe("OP09-025 Crocodile", () => {
  const hitBy_ = (by: string, t: Table = {}) => {
    const g = set({ turn: "p2", lead: "OP09-022", mine: ["n:OP09-025!"], theirs: ["big:OP12-064"], ...t });
    strike(g, by, "n");
    return board(g, "p1");
  };
  it("under an ODYSSEY Leader, does not fall to a Leader's attack", () => {
    expect(hitBy_(FOE)).toEqual(["n"]);
  });
  it("falls to a Character's attack, or to a Leader's under another Leader", () => {
    expect(hitBy_("big")).toEqual([]);
    expect(hitBy_(FOE, { lead: MINK })).toEqual([]);
  });
  it("falls to an effect", () => {
    const g = slain("n", { lead: "OP09-022", mine: ["n:OP09-025"] });
    expect(trash(g, "p1")).toEqual(["n"]);
  });
  it("attacking a stronger Leader, stays too", () => {
    const g = set({ lead: "OP09-022", mine: ["n:OP09-025"], foe: "OP13-002" });
    strike(g, "n", FOE);
    expect(board(g, "p1")).toEqual(["n"]);
  });
});

describe("OP09-026 Sakazuki", () => {
  const F = ["five:OP12-076", "six:EB01-041"];
  it("with two rested Characters, K.O.s one of cost 5 at most", () => {
    const g = use(set({ hand: ["n:OP09-026"], mine: TIRED2, theirs: F }));
    expect(cardsOffered(g)).toEqual(["five"]);
    take(g, "five");
    expect(trash(g, "p2")).toEqual(["five"]);
  });
  it("may K.O. nobody", () => {
    const g = use(set({ hand: ["n:OP09-026"], mine: TIRED2, theirs: F }));
    nobody(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("does nothing with one", () => {
    const g = use(set({ hand: ["n:OP09-026"], mine: ["r1:FIX-001!", "a:FIX-001"], theirs: F }));
    noQuestion(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
});

describe("OP09-032 Donquixote Rosinante", () => {
  /** Lets it become active, however that is asked. */
  const wake = (g: Game) => {
    if (canActivate(g, "n")) activate(g, "n");
    accept(g);
  };
  it("rested, becomes active when the opponent attacks, and can block that attack", () => {
    const g = set({ turn: "p2", mine: ["n:OP09-032!"] });
    attack(g, FOE, ME);
    wake(g);
    expect(isTired(g, "n")).toBe(false);
    expect(canBlock(g, "n")).toBe(true);
    block(g, "n");
    expect(isTired(g, "n")).toBe(true);
  });
  it("does it once in a turn", () => {
    const g = set({ turn: "p2", mine: ["n:OP09-032!"], theirs: ["x:FIX-001", "y:FIX-001"] });
    attack(g, "x", ME);
    wake(g);
    block(g, "n");
    settle(g);
    attack(g, "y", ME);
    noQuestion(g);
    expect(isTired(g, "n")).toBe(true);
    expect(canBlock(g, "n")).toBe(false);
  });
  it("does it after being rested by the attacker's own effect", () => {
    const g = set({ turn: "p2", mine: ["n:OP09-032"], theirs: ["s:OP14-027"] });
    attack(g, "s", ME);
    take(g, "n");
    wake(g);
    expect(isTired(g, "n")).toBe(false);
    expect(canBlock(g, "n")).toBe(true);
  });
  it("stays rested when its own player attacks", () => {
    const g = set({ mine: ["n:OP09-032!"] });
    attack(g, ME, FOE);
    noQuestion(g);
    expect(isTired(g, "n")).toBe(true);
  });
});

describe("OP09-033 Nico Robin", () => {
  const M = ["o:OP09-038!", "s:OP05-065!", "f:FIX-001"];
  const start = (t: Table = {}) => use(set({ hand: ["n:OP09-033"], mine: M, foeHand: [KO5, "k2:OP18-115"], theirs: ["big:EB01-032"], ...t }));
  /** The Characters left after p2 tries to K.O. this one with an Event. */
  const after = (g: Game, id: string, turn = 12) => {
    untilTurn(g, turn);
    play(g, "ko");
    if (offers(g).includes(id)) take(g, id);
    return board(g, "p1");
  };
  it("with two rested Characters, keeps ODYSSEY and Straw Hat Characters from the K.O. by effects", () => {
    expect(after(start(), "o")).toContain("o");
    expect(after(start(), "n")).toContain("n");
    expect(after(start(), "f")).not.toContain("f");
  });
  it("lets them fall in battle", () => {
    const g = start();
    attack(g, "f", FOE);
    settle(g);
    attack(g, ME, FOE);
    settle(g);
    untilTurn(g, 12);
    strike(g, "big", "o");
    expect(trash(g, "p1")).toContain("o");
  });
  it("ends after the opponent's next turn", () => {
    expect(after(start(), "o", 14)).not.toContain("o");
  });
  it("does nothing with one rested Character", () => {
    expect(after(start({ mine: ["o:OP09-038!", "s:OP05-065", "f:FIX-001"] }), "o")).not.toContain("o");
  });
  it("covers the effects of its own player too", () => {
    const g = start({ hand: ["n:OP09-033", "m:EB05-045"], mine: ["c:OP09-025!", "r:FIX-001!"] });
    play(g, "m");
    if (offers(g).includes("c")) take(g, "c");
    expect(board(g, "p1")).toContain("c");
  });
});

describe("OP09-039 Gum-Gum Cuatro Jet Cross Shock Bazooka", () => {
  const T: Table = { lead: "OP09-022", hand: ["e:OP09-039"], mine: TIRED2, theirs: ["x:FIX-001"] };
  it("[Counter] raises the Leader or a Character by 2000 for the whole turn", () => {
    const g = threatened(T);
    counterEvent(g, "e");
    expect(cardsOffered(g)).toEqual([ME, "r1", "r2"]);
    take(g, ME);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] may raise another card, or none", () => {
    const g = threatened(T);
    counterEvent(g, "e");
    take(g, "r1");
    expect([pw(g, "r1"), defense(g)]).toEqual([4000, 5000]);
    const none = threatened(T);
    counterEvent(none, "e");
    nobody(none);
    expect(defense(none)).toBe(5000);
  });
  it("[Counter] raises nothing with one rested Character, or under another Leader", () => {
    for (const t of [{ mine: ["r1:FIX-001!", "a:FIX-001"] }, { lead: MINK }]) {
      const g = threatened({ ...T, ...t });
      if (canCounter(g, "e")) counterEvent(g, "e");
      finishYes(g);
      expect(defense(g)).toBe(5000);
    }
  });
  it("[Trigger] K.O.s a rested one of cost 4 at most, whatever the Leader", () => {
    const g = hit("OP09-039", { theirs: ["four:OP07-027!", "five:OP12-076!", "up:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["four"]);
    triggerOn(g, "four");
    expect(trash(g, "p2")).toEqual(["four"]);
  });
});

describe("OP09-071 Nico Robin", () => {
  it("blocks, resting to become the target", () => {
    const g = set({ turn: "p2", mine: ["n:OP09-071"] });
    expect(blocksFor(g, "n")).toBe(true);
    block(g, "n");
    expect(isTired(g, "n")).toBe(true);
    settle(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("does not block when rested", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP09-071!"] }), "n")).toBe(false);
  });
});
