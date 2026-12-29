// Referee tests, group G22: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
import { mayReplace, pay, refuseReplacement, replaceIt } from "./b-kit.js";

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

const sorted = (list: string[]) => [...list].sort();
const top = (n = 1, p: PlayerId = "p1") => `${p}-deck-${n}`;
const attackOn = (g: Game, target = ME) => {
  attack(g, FOE, target);
  toCounter(g);
};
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
/** Lets p2 hit p1's Leader up to the Counter Step and uses the Event there. */
const counter = (g: Game, id: string, target = ME) => {
  attackOn(g, target);
  counterEvent(g, id);
};
const EGG = "ST29-001";
const BEASTS = "OP17-058";
const MULTI = "OP16-022"; // green and blue

const leaderDon = (g: Game, p: PlayerId = "p1") => g.state.players[p].leaderAttachedDon.length;
/** p2 K.O.s that Character of p1 with an Event, in its own turn. */
const slain = (id: string, t: Table = {}) => {
  const g = set({ turn: "p2", foeHand: [KO5], ...t });
  hitBy(g, id);
  return g;
};

/** Agrees to "DON!! -N" and pays it. */
const fee = (g: Game, n = 1) => {
  accept(g);
  pay(g, n);
};
/** Can this card on offer be chosen by the open question? */
const offered = (g: Game, id: string) => cardsOffered(g).includes(id);
const GERMA = "OP06-042";
const EIGHT = "OP05-044"; // cost 8, 10000 power
const LUFFY4 = "P-022"; // [Monkey.D.Luffy], Supernovas, cost 4, 6000 power
/** Uses the [Trigger] of `card`, taken from the Life of p1. */
const sprung = (card: string, t: Table = {}) => {
  const g = hit(card, t);
  if (canTrigger(g)) trigger(g);
  return g;
};
const fire = (g: Game, id: string, ...picks: string[]) => {
  activate(g, id);
  accept(g);
  choose(g, ...picks);
  finish(g);
};
/** Starts an [Activate: Main] and stops at its first choice. */
const fireAsk = (g: Game, id: string) => {
  activate(g, id);
  accept(g);
};
const LIGHT = { active: 3, rested: 2 };

describe("EB05-039 Pink Hornet", () => {
  it("[Main] returns a DON!! to take 4000 from an opposing Character, for the turn", () => {
    const g = set({ lead: GERMA, hand: ["n:EB05-039"], mine: ["a:FIX-001"], theirs: ["x:EB01-041", "y:FIX-001"], don: { active: 3 } });
    play(g, "n");
    fee(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([4000, 2000]);
    expect(don(g)).toBe(2);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("[Main] does nothing under a Leader of another type", () => {
    const g = set({ hand: ["n:EB05-039"], theirs: ["x:EB01-041"], don: { active: 3 } });
    if (canPlay(g, "n")) {
      play(g, "n");
      fee(g);
      choose(g, "x");
    }
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("[Main] can be refused, or aimed at nobody", () => {
    const g = set({ lead: GERMA, hand: ["n:EB05-039"], theirs: ["x:EB01-041"], don: { active: 3 } });
    play(g, "n");
    decline(g);
    expect([don(g), pw(g, "x", "p2"), hand(g, "p1").length]).toEqual([3, 8000, 0]);
    const h = set({ lead: GERMA, hand: ["n:EB05-039"], theirs: ["x:EB01-041"], don: { active: 3 } });
    play(h, "n");
    fee(h);
    decline(h);
    expect([don(h), pw(h, "x", "p2")]).toEqual([2, 8000]);
  });
  it("[Counter] returns a DON!! for 4000 to the Leader, for that battle, under any Leader", () => {
    const g = set({ turn: "p2", hand: ["n:EB05-039"], mine: ["a:FIX-001"], don: { active: 2 } });
    counter(g, "n");
    fee(g);
    finish(g);
    expect(defense(g)).toBe(9000);
    expect(don(g)).toBe(1);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("[Counter] can return the DON!! rested to pay for it", () => {
    const g = set({ turn: "p2", hand: ["n:EB05-039"], don: { active: 1 } });
    counter(g, "n");
    fee(g);
    finish(g);
    expect([defense(g), don(g)]).toEqual([9000, 0]);
  });
  it("[Counter] helps the Leader even when a Character is attacked", () => {
    const g = set({ turn: "p2", hand: ["n:EB05-039"], mine: ["a:FIX-001!"], don: { active: 2 } });
    counter(g, "n", "a");
    fee(g);
    finish(g);
    expect([defense(g), pw(g, "a")]).toEqual([2000, 2000]);
  });
});

describe("OP05-037 Because the Side of Justice Will Be Whichever Side Wins!!", () => {
  it("[Counter] trashes a card for 3000 to the Leader or a Character, for that battle", () => {
    const g = set({ turn: "p2", hand: ["n:OP05-037", "h:FIX-001", "k:FIX-002"], mine: ["a:FIX-001"] });
    counter(g, "n");
    accept(g);
    expect(targets(g)).toEqual(["h", "k"]);
    take(g, "k");
    expect(targets(g)).toEqual(["a", ME]);
    take(g, ME);
    finish(g);
    expect(defense(g)).toBe(8000);
    expect(sorted(trash(g, "p1"))).toEqual(["k", "n"]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] saves a Character too", () => {
    const g = set({ turn: "p2", hand: ["n:OP05-037", "h:FIX-001"], mine: ["a:EB02-029!"] });
    counter(g, "n", "a");
    accept(g);
    choose(g, "h");
    choose(g, "a");
    finish(g);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(board(g, "p1")).toEqual(["a"]);
  });
  it("[Counter] gives nothing when no card is trashed", () => {
    const g = set({ turn: "p2", hand: ["n:OP05-037", "h:FIX-001"] });
    counter(g, "n");
    decline(g);
    expect([defense(g), hand(g, "p1")]).toEqual([5000, ["h"]]);
    const h = set({ turn: "p2", hand: ["n:OP05-037"] });
    attackOn(h);
    if (canCounter(h, "n")) {
      counterEvent(h, "n");
      accept(h);
      choose(h, ME);
    }
    expect(defense(h)).toBe(5000);
  });
  it("has no [Main]", () => {
    expect(canPlay(set({ hand: ["n:OP05-037", "h:FIX-001"], theirs: ["x:FIX-001"] }), "n")).toBe(false);
  });
  it("[Trigger] rests an opposing Character of cost 4, not 5, or nobody", () => {
    const g = hit("OP05-037", { theirs: ["x:OP07-027", "y:EB01-032"], mine: ["a:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["x"]);
    triggerOn(g, "x");
    settle(g);
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([true, false]);
    const h = hit("OP05-037", { theirs: ["x:OP07-027"] });
    triggerTargets(h);
    if (offers(h).length > 0) decline(h);
    settle(h);
    expect(isTired(h, "x", "p2")).toBe(false);
  });
});

describe("OP06-065 Vinsmoke Niji", () => {
  const FOES = ["c2:FIX-002", "c3:EB02-029", "c4:OP07-027", "c5:EB01-032"];
  const niji = (t: Table, mode: string) => {
    const g = set({ hand: ["n:OP06-065"], mine: ["a:FIX-001"], theirs: FOES, ...t });
    play(g, "n");
    accept(g);
    if (offers(g).includes(mode)) take(g, mode);
    return g;
  };
  it("with as many DON!! as the opponent, K.O.s one of cost 2 or less", () => {
    const g = niji({}, "ko");
    expect(targets(g)).toEqual(["c2"]);
    choose(g, "c2");
    finish(g);
    expect(trash(g, "p2")).toEqual(["c2"]);
    expect(board(g, "p2")).toEqual(["c3", "c4", "c5"]);
  });
  it("or returns one of cost 4 or less, not both", () => {
    const g = niji({}, "bounce");
    expect(targets(g)).toEqual(["c2", "c3", "c4"]);
    take(g, "c4");
    finish(g);
    expect(hand(g, "p2").length).toBe(1);
    expect(board(g, "p2")).toEqual(["c2", "c3", "c5"]);
    expect(offers(g)).toEqual([]);
  });
  it("counts rested and given DON!! of both, and stops at one more", () => {
    const more = niji({ don: { active: 5, leader: 1 }, foeDon: { active: 2, rested: 3 } }, "ko");
    expect(offers(more)).toEqual([]);
    const same6 = niji({ don: { active: 5, leader: 1 }, foeDon: { active: 2, rested: 3, leader: 1 } }, "ko");
    expect(targets(same6)).toEqual(["c2"]);
    const less = niji({ don: { active: 5 } }, "bounce");
    expect(targets(less)).toEqual(["c2", "c3", "c4"]);
  });
  it("may choose nobody", () => {
    const g = niji({}, "bounce");
    decline(g);
    expect(board(g, "p2").length).toBe(4);
  });
});

describe("OP07-078 Megaton Nine-Tails Rush", () => {
  it("sets one Foxy as active, Character or Leader, and nobody else", () => {
    const g = set({ lead: "OP07-059", tired: true, hand: ["n:OP07-078"], mine: ["f:OP07-071!", "k:OP10-075!", "a:EB02-034!"] });
    play(g, "n");
    accept(g);
    expect(targets(g)).toEqual(["f", "k", ME]);
    take(g, "f");
    finish(g);
    expect([isTired(g, "f"), isTired(g, "k"), g.state.players.p1.leaderRested]).toEqual([false, true, true]);
  });
  it("can choose the Leader, or nobody", () => {
    const t: Table = { lead: "OP07-059", tired: true, hand: ["n:OP07-078"], mine: ["f:OP07-071!"] };
    const g = set(t);
    play(g, "n");
    accept(g);
    take(g, ME);
    finish(g);
    expect([g.state.players.p1.leaderRested, isTired(g, "f")]).toEqual([false, true]);
    const h = set(t);
    play(h, "n");
    decline(h);
    expect([h.state.players.p1.leaderRested, isTired(h, "f")]).toEqual([true, true]);
  });
  it("needs no more DON!! than the opponent", () => {
    const go = (foe: number) => {
      const g = set({ hand: ["n:OP07-078"], mine: ["f:OP07-071!"], don: { active: 4, rested: 1 }, foeDon: { active: foe } });
      if (canPlay(g, "n")) {
        play(g, "n");
        accept(g);
        choose(g, "f");
        finish(g);
      }
      return isTired(g, "f");
    };
    expect([go(4), go(5), go(6)]).toEqual([true, false, false]);
  });
  it("[Trigger] adds an active DON!! from the DON!! deck, whatever the opponent has", () => {
    const g = sprung("OP07-078", { don: LIGHT, foeDon: { active: 1 } });
    mostDon(g);
    accept(g);
    settle(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 2]);
  });
  it("[Trigger] lets the player add none", () => {
    const g = sprung("OP07-078", { don: LIGHT });
    expect(canDecline(g)).toBe(true);
    decline(g);
    settle(g);
    expect(don(g)).toBe(5);
  });
});

describe("OP07-110 York", () => {
  const york = (t: Table = {}) => {
    const g = set({ hand: ["n:OP07-110"], life: ["u:FIX-001", "m:FIX-001", "b:FIX-001"], theirs: ["x:FIX-002", "y:EB02-029"], ...t });
    play(g, "n");
    return g;
  };
  it.each([["top", "u"], ["bottom", "b"]])("takes the %s Life card to K.O. one of cost 2, not 3", (_side, card) => {
    const g = york();
    accept(g);
    expect(cardsOffered(g)).toEqual(["b", "u"]);
    pick(g, card);
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect(hand(g, "p1")).toEqual([card]);
    expect(life(g, "p1").length).toBe(2);
    expect(trash(g, "p2")).toEqual(["x"]);
  });
  it("can be refused, or aimed at nobody", () => {
    const g = york();
    decline(g);
    expect([life(g, "p1").length, board(g, "p2").length]).toEqual([3, 2]);
    const h = york();
    accept(h);
    pick(h, "u");
    decline(h);
    expect([life(h, "p1").length, board(h, "p2").length]).toEqual([2, 2]);
  });
  it("does nothing without Life cards", () => {
    const g = york({ life: 0 });
    accept(g);
    choose(g, "x");
    expect(board(g, "p2")).toEqual(["x", "y"]);
  });
  it("[Trigger] plays it under Vegapunk, with its [On Play]", () => {
    const g = sprung("OP07-110", { lead: "OP07-097", theirs: ["x:FIX-001"] });
    expect(cardsOnField(g)).toEqual(["OP07-110"]);
    accept(g);
    pick(g, cardsOffered(g)[0]!);
    choose(g, "x");
    settle(g);
    expect([life(g, "p1").length, board(g, "p2").length]).toEqual([1, 0]);
  });
  it("[Trigger] does nothing under another Leader", () => {
    const g = sprung("OP07-110", { lead: EGG });
    settle(g);
    expect(cardsOnField(g)).toEqual([]);
  });
});

describe("OP08-119 Kaido & Linlin", () => {
  const T: Table = { mine: ["n:OP08-119", "a:FIX-001"], theirs: ["x:FIX-001", `y:${EIGHT}`] };
  const go = (t: Table = {}, target = FOE) => {
    const g = set({ ...T, ...t });
    attack(g, "n", target);
    return g;
  };
  it("returns ten DON!! to K.O. every other Character of both, then moves the Life cards", () => {
    const g = go({ don: { active: 5, rested: 2, leader: 1, on: { n: 1, a: 1 } } });
    accept(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["n"], []]);
    finishYes(g);
    settle(g);
    expect(don(g)).toBe(0);
    expect(life(g, "p1").length).toBe(4);
    expect(life(g, "p1")[0]).toBe(top(1));
    // One Life card trashed by the effect, one taken by the attack.
    expect([life(g, "p2").length, hand(g, "p2")]).toEqual([1, ["p2-life-2"]]);
    expect(trash(g, "p2")).toContain("p2-life-1");
  });
  it("can be refused", () => {
    const g = go();
    decline(g);
    expect([don(g), board(g, "p1"), board(g, "p2")]).toEqual([10, ["n", "a"], ["x", "y"]]);
  });
  it("cannot be paid with nine DON!!", () => {
    const g = go({ don: { active: 9 } });
    accept(g);
    expect([don(g), board(g, "p2").length, life(g, "p1").length]).toEqual([9, 2, 3]);
  });
  it("may leave the Life of both alone", () => {
    const g = go();
    accept(g);
    decline(g);
    expect(offers(g).length).toBeGreaterThan(0);
    decline(g);
    expect([life(g, "p1").length, life(g, "p2").length]).toEqual([3, 3]);
  });
  it("ends the battle when the attacked Character is K.O.'d", () => {
    const g = go({ theirs: ["x:FIX-001!"] }, "x");
    accept(g);
    finishYes(g);
    settle(g);
    expect(g.state.phase).toBe("main");
    expect(board(g, "p2")).toEqual([]);
    expect(life(g, "p2").length).toBe(2);
  });
});

describe("OP09-035 Portgas.D.Ace", () => {
  const ace = (mine: string[], t: Table = {}) => {
    const g = set({ hand: ["n:OP09-035"], mine, theirs: ["x:EB01-032", "y:OP11-093"], ...t });
    play(g, "n");
    accept(g);
    return g;
  };
  it("with two rested Characters rests one of cost 5, not 6", () => {
    const g = ace(["a:FIX-001!", "b:FIX-001!"]);
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([true, false]);
  });
  it("needs two: one rested, one active is not enough, nor the opponent's or the Leader", () => {
    expect(offers(ace(["a:FIX-001!", "b:FIX-001"], { tired: true, theirs: ["x:FIX-001", "z:FIX-001!"] }))).toEqual([]);
  });
  it("counts itself when it comes into play rested", () => {
    const g = ace(["a:FIX-001!"], { lead: "OP09-022" });
    expect(isTired(g, "n")).toBe(true);
    expect(targets(g)).toEqual(["x"]);
  });
  it("may rest nobody", () => {
    const g = ace(["a:FIX-001!", "b:FIX-001!"]);
    decline(g);
    expect(isTired(g, "x", "p2")).toBe(false);
  });
});

describe("OP09-114 Lindbergh", () => {
  const go = (mine: number, theirs: number, foes = ["x:FIX-001", "y:EB05-003"]) => {
    const g = set({ hand: ["n:OP09-114"], life: mine, foeLife: theirs, theirs: foes });
    play(g, "n");
    accept(g);
    return g;
  };
  it("with five Life cards in all K.O.s one of 2000 power, not 3000", () => {
    const g = go(3, 2);
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect(board(g, "p2")).toEqual(["y"]);
  });
  it("does nothing with six", () => {
    const g = go(3, 3);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["x", "y"]);
  });
  it("may K.O. nobody, and looks at the power of the moment", () => {
    const g = go(1, 1);
    decline(g);
    expect(board(g, "p2").length).toBe(2);
    const h = set({ hand: ["n:OP09-114"], life: 1, foeLife: 1, mine: ["l:ST23-004"], theirs: ["y:EB05-003"] });
    fire(h, "l", "y");
    play(h, "n");
    accept(h);
    expect(targets(h)).toEqual(["y"]);
  });
  it("[Trigger] plays it with five others in all, itself not counted, and not with six", () => {
    const five = sprung("OP09-114", { life: ["t:OP09-114"], foeLife: 3 });
    expect(cardsOnField(five)).toEqual(["OP09-114"]);
    const six = sprung("OP09-114", { life: ["t:OP09-114"], foeLife: 4 });
    settle(six);
    expect(cardsOnField(six)).toEqual([]);
  });
});

describe("OP10-019 Divine Departure", () => {
  const go = (don: Dons = { active: 6 }) => set({ hand: ["n:OP10-019"], mine: ["a:FIX-001"], theirs: ["x:EB01-041", "y:EB02-043"], don });
  it("[Main] rests five more DON!! to K.O. one of 8000 power, not 9000", () => {
    const g = go();
    play(g, "n");
    accept(g);
    expect(targets(g)).toEqual(["x"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 6]);
    choose(g, "x");
    finish(g);
    expect([board(g, "p2"), board(g, "p1")]).toEqual([["y"], ["a"]]);
  });
  it("[Main] cannot be paid with four left after its cost", () => {
    const g = go({ active: 5, rested: 5 });
    if (canPlay(g, "n")) {
      play(g, "n");
      accept(g);
      choose(g, "x");
      finish(g);
    }
    expect(board(g, "p2")).toEqual(["x", "y"]);
  });
  it("[Main] can be refused, or aimed at nobody", () => {
    const g = go();
    play(g, "n");
    decline(g);
    expect([active(g, "p1"), rested(g, "p1"), board(g, "p2").length]).toEqual([5, 1, 2]);
    const h = go();
    play(h, "n");
    accept(h);
    decline(h);
    expect([rested(h, "p1"), board(h, "p2").length]).toEqual([6, 2]);
  });
  it("[Counter] gives 3000 to the Leader for that battle, for its cost alone", () => {
    const g = set({ turn: "p2", hand: ["n:OP10-019"], mine: ["a:FIX-001"], don: { active: 1 } });
    counter(g, "n");
    expect(offered(g, "a")).toBe(false);
    choose(g, ME);
    finish(g);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] does not help an attacked Character", () => {
    const g = set({ turn: "p2", hand: ["n:OP10-019"], mine: ["a:FIX-001!"] });
    counter(g, "n", "a");
    choose(g, ME);
    finish(g);
    expect(defense(g)).toBe(2000);
  });
});

describe("OP10-103 Capone\"Gang\"Bege", () => {
  const bege = (t: Table = {}) => {
    const g = set({ hand: ["n:OP10-103", `s:${LUFFY4}`, "h:FIX-001"], life: ["u:FIX-001", "m:FIX-001", "b:OP10-101"], ...t });
    play(g, "n");
    return g;
  };
  it("takes a Life card and puts a Supernovas Character on top of the Life, face-up", () => {
    const g = bege();
    expect(tails(g)).toEqual(["bottom", "skip", "top"]);
    pick(g, "top");
    expect(targets(g)).toEqual(["s"]);
    choose(g, "s");
    finish(g);
    expect(sorted(hand(g, "p1"))).toEqual(["h", "u"]);
    expect(life(g, "p1")).toEqual(["s", "m", "b"]);
    expect(faceUp(g)).toEqual(["s"]);
  });
  it("can use the very card taken from the bottom", () => {
    const g = bege();
    pick(g, "bottom");
    expect(targets(g)).toEqual(["b", "s"]);
    take(g, "b");
    finish(g);
    expect(life(g, "p1")).toEqual(["b", "u", "m"]);
  });
  it("takes only Characters of that type", () => {
    const g = bege({ hand: ["n:OP10-103", "e:OP13-038", "h:FIX-001"], life: 2 });
    pick(g, "top");
    expect(cardsOffered(g)).toEqual([]);
    finish(g);
    expect(life(g, "p1").length).toBe(1);
  });
  it("can be refused, or add no card", () => {
    const g = bege();
    decline(g);
    expect([life(g, "p1").length, hand(g, "p1").length]).toEqual([3, 2]);
    const h = bege();
    pick(h, "top");
    decline(h);
    expect([life(h, "p1").length, hand(h, "p1").length]).toEqual([2, 3]);
  });
  it("does nothing without Life cards", () => {
    const g = bege({ life: 0 });
    accept(g);
    choose(g, "s");
    expect(life(g, "p1")).toEqual([]);
  });
});
/** Changes the power of a Character from now to the end of the turn. */
const shift = (g: Game, id: string, amount: number, p: PlayerId = "p2") => {
  g.state.players[p].board.find((c) => c.instanceId === id)!.powerModifiers = [{ amount, expiresAtTurn: g.state.turn }];
};
const price = (g: Game, id: string, p: PlayerId = "p1") => cost(g.state, p, id);
const BLOCK2 = "OP09-054"; // [Blocker], 2000 power
const BLOCK7 = "OP12-050"; // [Blocker], 7000 power
/** The blockers p2 can use against an attack of p1 on its Leader. */
const blocksBy = (g: Game, attacker: string, ...names: string[]) => {
  attack(g, attacker, FOE);
  finish(g);
  const can = names.filter((id) => g.state.phase === "block" && canBlock(g, id));
  settle(g);
  return can;
};

describe("OP11-013 Prince Grus", () => {
  const grus = () => set({ mine: ["n:OP11-013"], theirs: [`b:${BLOCK2}`, `c:${BLOCK7}`] });
  it("attacking, stops blockers of 2000 power or less, for the whole turn", () => {
    const g = grus();
    expect(blocksBy(g, "n", "b", "c")).toEqual(["c"]);
    expect(blocksBy(g, ME, "b", "c")).toEqual(["c"]);
  });
  it("stops nobody when another card attacks first, and nobody in the next turn", () => {
    expect(blocksBy(grus(), ME, "b", "c")).toEqual(["b", "c"]);
    const g = grus();
    blocksBy(g, "n");
    untilTurn(g, 13);
    expect(blocksBy(g, ME, "b", "c")).toEqual(["b", "c"]);
  });
  it("FAQ: leaves free a Character that arrives later", () => {
    const g = grus();
    blocksBy(g, "n");
    g.state.players.p2.board.push(character("late", BLOCK2));
    expect(blocksBy(g, ME, "b", "c", "late")).toEqual(["c", "late"]);
  });
  it("FAQ: leaves free one that falls to 2000 later, and holds one that rises", () => {
    const g = grus();
    blocksBy(g, "n");
    shift(g, "c", -6000);
    shift(g, "b", 3000);
    expect([pw(g, "c", "p2"), pw(g, "b", "p2")]).toEqual([1000, 5000]);
    expect(blocksBy(g, ME, "b", "c")).toEqual(["c"]);
  });
  it("looks at the power of the moment", () => {
    const g = grus();
    shift(g, "c", -5000);
    shift(g, "b", 1000);
    expect(blocksBy(g, "n", "b", "c")).toEqual(["b"]);
  });
});

describe("OP11-066 Charlotte Oven", () => {
  const oven = (guess: number, t: Table = {}) => {
    const g = set({ mine: ["n:OP11-066", "a:FIX-001"], theirs: ["x:EB02-029", "y:OP07-027"], don: LIGHT, ...t });
    fireAsk(g, "n");
    take(g, `cost-${guess}`);
    return g;
  };
  it("guessing right, K.O.s one of base cost 3 or less, then adds a rested DON!!", () => {
    const g = oven(1);
    expect(isTired(g, "n")).toBe(true);
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    mostDon(g);
    accept(g);
    expect(trash(g, "p2")).toEqual(["x"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 3]);
    expect(deck(g, "p2")[0]).toBe(top(1, "p2"));
    expect(deck(g, "p2").length).toBe(20);
  });
  it("FAQ: guessing wrong does neither", () => {
    const g = oven(2);
    expect(offers(g)).toEqual([]);
    expect([board(g, "p2").length, don(g), isTired(g, "n")]).toEqual([2, 5, true]);
  });
  it("looks at the base cost, not at the reduced one", () => {
    const g = set({ mine: ["n:OP11-066", "l:EB01-048"], theirs: ["y:OP07-027"], don: LIGHT });
    fire(g, "l", "y");
    expect(price(g, "y", "p2")).toBe(0);
    activate(g, "n");
    accept(g);
    take(g, "cost-1");
    if (offers(g).includes("y")) take(g, "y");
    expect(board(g, "p2")).toEqual(["y"]);
  });
  it("may K.O. nobody and still add the DON!!, or K.O. one and add none", () => {
    const g = oven(1);
    decline(g);
    mostDon(g);
    accept(g);
    expect([board(g, "p2").length, rested(g, "p1")]).toEqual([2, 3]);
    const h = oven(1);
    take(h, "x");
    expect(canDecline(h)).toBe(true);
    decline(h);
    expect([board(h, "p2").length, don(h)]).toEqual([1, 5]);
  });
  it("cannot be used rested, but can in the turn it is played", () => {
    expect(canActivate(set({ mine: ["n:OP11-066!"], theirs: ["x:FIX-001"] }), "n")).toBe(false);
    expect(canActivate(set({ mine: ["n:OP11-066*"], theirs: ["x:FIX-001"] }), "n")).toBe(true);
  });
});

describe("OP12-009 Jinbe", () => {
  const jinbe = (...h: string[]) => {
    const g = set({ hand: ["n:OP12-009", ...h] });
    play(g, "n");
    return g;
  };
  it("shows two Events, even alike, to attack at once with 1000 more to the end of the opposing turn", () => {
    const g = jinbe("e:ST13-018", "f:ST13-018", "h:FIX-001", "k:OP18-115");
    accept(g);
    expect(targets(g)).toEqual(["e", "f", "k"]);
    choose(g, "e", "f");
    finish(g);
    expect(hand(g, "p1").length).toBe(4);
    expect([pw(g, "n"), canAttack(g, "n", FOE)]).toEqual([5000, true]);
    untilTurn(g, 12);
    expect(pw(g, "n")).toBe(5000);
    untilTurn(g, 13);
    expect(pw(g, "n")).toBe(4000);
  });
  it("refused, gets neither", () => {
    const g = jinbe("e:ST13-018", "f:ST13-018");
    decline(g);
    expect([pw(g, "n"), canAttack(g, "n")]).toEqual([4000, false]);
  });
  it("cannot with one Event only", () => {
    const g = jinbe("e:ST13-018", "h:FIX-001");
    accept(g);
    choose(g, "e");
    expect([pw(g, "n"), canAttack(g, "n")]).toEqual([4000, false]);
  });
});

describe("OP13-015 Makino", () => {
  const LUFFY = "ST21-001";
  it("rests itself to give 2000 to a Luffy, Leader or Character, for the turn", () => {
    const g = set({ lead: LUFFY, mine: ["n:OP13-015", `l:${LUFFY4}`, "a:FIX-001"], theirs: [`x:${LUFFY4}`] });
    fireAsk(g, "n");
    expect(targets(g)).toEqual(["l", ME]);
    take(g, "l");
    finish(g);
    expect([pw(g, "l"), pw(g, ME), isTired(g, "n")]).toEqual([8000, 5000, true]);
    untilTurn(g, 12);
    expect(pw(g, "l")).toBe(6000);
  });
  it("helps the Leader, or nobody", () => {
    const g = set({ lead: LUFFY, mine: ["n:OP13-015*", `l:${LUFFY4}`] });
    fire(g, "n", ME);
    expect(pw(g, ME)).toBe(7000);
    const h = set({ lead: LUFFY, mine: ["n:OP13-015", `l:${LUFFY4}`] });
    fireAsk(h, "n");
    decline(h);
    expect([pw(h, ME), pw(h, "l"), isTired(h, "n")]).toEqual([5000, 6000, true]);
  });
  it("cannot when rested, and helps no other card", () => {
    expect(canActivate(set({ lead: LUFFY, mine: ["n:OP13-015!"] }), "n")).toBe(false);
    const g = set({ mine: ["n:OP13-015", "a:FIX-001"] });
    if (canActivate(g, "n")) fire(g, "n", "a", ME);
    expect([pw(g, "a"), pw(g, ME)]).toEqual([2000, 5000]);
  });
});

describe("OP13-120 Sabo", () => {
  const sabo = (t: Table = {}) => set({ mine: ["n:OP13-120", "a:FIX-001", "t:P-041"], theirs: ["x:FIX-001"], don: LIGHT, ...t });
  it("blocks", () => {
    expect(blocksFor(sabo({ turn: "p2" }), "n")).toBe(true);
    expect(blocksFor(sabo({ turn: "p2", mine: ["n:OP13-120!"] }), "n")).toBe(false);
  });
  it("gives 2 cost to an own Character to the end of the opposing turn, then a rested DON!! to the Leader", () => {
    const g = sabo();
    activate(g, "n");
    expect(targets(g)).toEqual(["a", "n", "t"]);
    take(g, "a");
    accept(g);
    mostDon(g);
    finish(g);
    expect(price(g, "a")).toBe(3);
    expect([leaderDon(g), active(g, "p1"), rested(g, "p1"), isTired(g, "n")]).toEqual([1, 3, 1, false]);
    expect(canActivate(g, "n")).toBe(false);
    untilTurn(g, 12);
    expect(price(g, "a")).toBe(3);
    untilTurn(g, 13);
    expect(price(g, "a")).toBe(1);
    expect(canActivate(g, "n")).toBe(true);
  });
  it("FAQ: goes over ten", () => {
    const g = sabo();
    activate(g, "n");
    take(g, "t");
    finish(g);
    expect(price(g, "t")).toBe(12);
  });
  it("may choose nobody and still give the DON!!", () => {
    const g = sabo();
    activate(g, "n");
    decline(g);
    accept(g);
    mostDon(g);
    expect([price(g, "a"), leaderDon(g)]).toEqual([1, 1]);
  });
  it("lets the player give no DON!!", () => {
    const g = sabo();
    activate(g, "n");
    take(g, "a");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(leaderDon(g)).toBe(0);
  });
  it("never gives an active DON!!", () => {
    const h = sabo({ don: { active: 3 } });
    activate(h, "n");
    take(h, "a");
    accept(h);
    mostDon(h);
    expect([leaderDon(h), price(h, "a")]).toEqual([0, 3]);
  });
});

describe("OP14-023 Kikunojo", () => {
  it("stands up at the end of its player's turn, alone", () => {
    const g = set({ mine: ["n:OP14-023!", "a:FIX-001!"] });
    g.pass();
    finishYes(g);
    expect(g.state.turn).toBe(12);
    expect([isTired(g, "n"), isTired(g, "a")]).toEqual([false, true]);
  });
  it("does so after having attacked, and can then not be attacked", () => {
    const g = set({ mine: ["n:OP14-023"] });
    attack(g, "n", FOE);
    settle(g);
    expect(isTired(g, "n")).toBe(true);
    g.pass();
    finishYes(g);
    expect(isTired(g, "n")).toBe(false);
    expect(canAttack(g, FOE, "n")).toBe(false);
  });
});

describe("OP15-024 Usopp", () => {
  const usopp = (t: Table = {}) => set({ turn: "p2", mine: ["n:OP15-024", "a:FIX-001"], ...t });
  it("blocks in the opposing turn, unless rested", () => {
    expect(blocksFor(usopp(), "n")).toBe(true);
    expect(blocksFor(usopp({ mine: ["n:OP15-024!"] }), "n")).toBe(false);
  });
  it("is not rested by a Character or by the Leader of the opponent in that turn", () => {
    const g = usopp({ theirs: ["k:ST12-002"] });
    fireAsk(g, "k");
    if (offers(g).includes("n")) take(g, "n");
    expect(isTired(g, "n")).toBe(false);
    const h = usopp({ foe: "OP06-021" });
    activate(h, FOE);
    for (let i = 0; i < 3 && offers(h).length > 0; i += 1) take(h, offers(h).find((o) => o === "n") ?? offers(h)[0]!);
    expect(isTired(h, "n")).toBe(false);
  });
  it("is rested by an Event, and then does not block", () => {
    const g = usopp({ foeHand: ["ev:OP13-038"] });
    play(g, "ev");
    expect(targets(g)).toEqual(["a", "n"]);
    take(g, "n");
    finish(g);
    expect(isTired(g, "n")).toBe(true);
    expect(blocksFor(g, "n")).toBe(false);
  });
  it("in its own player's turn can be rested by the opposing Leader", () => {
    const g = set({ foe: "OP07-019", mine: ["n:OP15-024"] });
    attack(g, ME, FOE);
    accept(g);
    choose(g, "n");
    finish(g);
    expect(isTired(g, "n")).toBe(true);
  });
  it("K.O.'d, rests the opposing Leader or a Character of cost 7, not 8", () => {
    const g = slain("n", { mine: ["n:OP15-024", "a:FIX-001"], theirs: ["x:EB02-043", `y:${EIGHT}`] });
    expect(targets(g)).toEqual([FOE, "x"].sort());
    take(g, "x");
    finish(g);
    expect([isTired(g, "x", "p2"), g.state.players.p2.leaderRested]).toEqual([true, false]);
    const h = slain("n", { mine: ["n:OP15-024"], theirs: ["x:EB02-043"] });
    take(h, FOE);
    finish(h);
    expect(h.state.players.p2.leaderRested).toBe(true);
    expect(canAttack(h, FOE)).toBe(false);
  });
  it("does it K.O.'d in battle too, and may rest nobody", () => {
    const g = usopp({ mine: ["n:OP15-024!"], theirs: ["x:EB02-043"] });
    strike(g, FOE, "n");
    expect(g.player).toBe("p1");
    expect(targets(g)).toContain("x");
    decline(g);
    expect(isTired(g, "x", "p2")).toBe(false);
    expect(trash(g, "p1")).toEqual(["n"]);
  });
});

describe("OP15-036 Ryuma", () => {
  const FOES = ["x:OP07-027!", "y:OP07-027", "z:EB01-032!"];
  it("played, K.O.s a rested one of cost 4, not an active one nor cost 5", () => {
    const g = set({ hand: ["n:OP15-036"], mine: ["a:FIX-001!"], theirs: FOES });
    play(g, "n");
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect(board(g, "p2")).toEqual(["y", "z"]);
  });
  it("does it attacking too", () => {
    const g = set({ mine: ["n:OP15-036"], theirs: FOES });
    attack(g, "n", FOE);
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect(trash(g, "p2")).toEqual(["x"]);
    settle(g);
    expect(life(g, "p2").length).toBe(2);
  });
  it("can K.O. the very Character it attacks, which ends the battle", () => {
    const g = set({ mine: ["n:OP15-036"], theirs: ["x:OP07-027!"] });
    attack(g, "n", "x");
    choose(g, "x");
    finish(g);
    settle(g);
    expect([board(g, "p2").length, life(g, "p2").length, g.state.phase]).toEqual([0, 3, "main"]);
  });
  it("may K.O. nobody", () => {
    const g = set({ hand: ["n:OP15-036"], theirs: FOES });
    play(g, "n");
    decline(g);
    expect(board(g, "p2").length).toBe(3);
  });
});

describe("OP15-041 Orlumbus", () => {
  it("K.O.'d by an effect or in battle, draws one", () => {
    expect(hand(slain("n", { mine: ["n:OP15-041", "a:FIX-001"] }), "p1")).toEqual([top(1)]);
    const g = set({ turn: "p2", mine: ["n:OP15-041!"] });
    strike(g, FOE, "n");
    settle(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
  it("puts an own Character under the deck to attack in the turn it is played, once in a turn", () => {
    const g = set({ mine: ["n:OP15-041*", "a:FIX-002", "b:FIX-001"], theirs: ["x:FIX-001"] });
    expect(canAttack(g, "n")).toBe(false);
    activate(g, "n");
    accept(g);
    expect(targets(g)).toEqual(["a", "b", "n"]);
    take(g, "a");
    finish(g);
    expect(board(g, "p1")).toEqual(["n", "b"]);
    expect(g.state.players.p1.deck.at(-1)!.cardNumber).toBe("FIX-002");
    expect(canAttack(g, "n", FOE)).toBe(true);
    expect(canActivate(g, "n")).toBe(false);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("FAQ: can put itself there, and gains nothing", () => {
    const g = set({ mine: ["n:OP15-041*", "a:FIX-001*"] });
    activate(g, "n");
    accept(g);
    choose(g, "n");
    expect(board(g, "p1")).toEqual(["a"]);
    expect(g.state.players.p1.deck.at(-1)!.cardNumber).toBe("OP15-041");
    expect([canAttack(g, "a"), hand(g, "p1").length]).toEqual([false, 0]);
  });
});

describe("OP16-037 Mr.3(Galdino)", () => {
  const galdino = (lead?: string) => {
    const g = set({ ...(lead ? { lead } : {}), hand: ["n:OP16-037"], theirs: ["x:EB01-032", "y:OP11-093"] });
    play(g, "n");
    accept(g);
    return g;
  };
  it("under an Impel Down Leader rests one of cost 5, not 6", () => {
    const g = galdino("OP16-022");
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect([isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([true, false]);
  });
  it("does nothing under another", () => {
    const g = galdino();
    expect(offers(g)).toEqual([]);
    expect(isTired(g, "x", "p2")).toBe(false);
  });
  it("may rest nobody", () => {
    const g = galdino("EB01-021");
    decline(g);
    expect(isTired(g, "x", "p2")).toBe(false);
  });
});
const TRIG = "OP06-104"; // a Character with a [Trigger]
const SEVEN = "EB02-043"; // cost 7, 9000 power

describe("OP16-111 Boa Sandersonia", () => {
  it("blocks, unless rested", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP16-111"] }), "n")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP16-111!"] }), "n")).toBe(false);
  });
  it("[Trigger] FAQ: plays it when three Life cards become two", () => {
    const g = sprung("OP16-111");
    expect(cardsOnField(g)).toEqual(["OP16-111"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(false);
  });
  it("[Trigger] does nothing with three others", () => {
    const g = sprung("OP16-111", { life: ["t:OP16-111", "u:FIX-001", "v:FIX-001", "w:FIX-001"] });
    settle(g);
    expect(cardsOnField(g)).toEqual([]);
  });
});

describe("OP17-078 Drunken Dragon Bagua", () => {
  const T: Table = { lead: BEASTS, hand: ["n:OP17-078", "a:FIX-001", "b:FIX-001", "c:FIX-001"], don: { active: 5 } };
  it("[Main] rests two DON!! and trashes two cards to add three rested DON!!", () => {
    const g = set(T);
    play(g, "n");
    accept(g);
    choose(g, "a", "c");
    mostDon(g);
    finish(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 7]);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "c", "n"]);
  });
  it.each([0, 1, 2])("[Main] can add only %i", (n) => {
    const g = set(T);
    play(g, "n");
    accept(g);
    choose(g, "a", "b");
    if (n === 0) decline(g);
    else take(g, `don-${n}`);
    expect(don(g)).toBe(5 + n);
  });
  it("[Main] adds nothing under a Leader of another type, and can be refused", () => {
    const g = set({ ...T, lead: EGG });
    play(g, "n");
    accept(g);
    choose(g, "a", "b");
    mostDon(g);
    expect(don(g)).toBe(5);
    const h = set(T);
    play(h, "n");
    decline(h);
    expect([active(h, "p1"), rested(h, "p1"), hand(h, "p1").length]).toEqual([3, 2, 3]);
  });
  const forced = (t: Table) => {
    const g = set({ ...T, ...t });
    play(g, "n");
    accept(g);
    for (const id of ["a", "b"]) if (offered(g, id)) take(g, id);
    mostDon(g);
    return [don(g), active(g, "p1"), hand(g, "p1").length];
  };
  it("[Main] cannot be paid with one other card in hand, or none", () => {
    expect(forced({ hand: ["n:OP17-078", "a:FIX-001"] })).toEqual([5, 3, 1]);
    expect(forced({ hand: ["n:OP17-078"] })).toEqual([5, 3, 0]);
  });
  it("[Main] cannot be paid with one active DON!! left", () => {
    expect(forced({ don: { active: 3, rested: 2 } })).toEqual([5, 1, 3]);
  });
  it("[Counter] gives 4000 to the Leader or a Character for that battle, under any Leader", () => {
    const g = set({ turn: "p2", hand: ["n:OP17-078"], mine: ["a:FIX-001"], don: { active: 2 } });
    counter(g, "n");
    expect(targets(g)).toEqual(["a", ME]);
    take(g, ME);
    finish(g);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    const h = set({ turn: "p2", hand: ["n:OP17-078"], mine: ["a:FIX-001!"] });
    counter(h, "n", "a");
    choose(h, "a");
    finish(h);
    expect(defense(h)).toBe(6000);
  });
});

describe("OP18-091 Brogy", () => {
  const TRASH = ["c1:FIX-001", "c2:FIX-002", "c3:EB02-029", "e:ST13-018"];
  const brogy = (t: Table = {}) => {
    const g = set({ mine: ["n:OP18-091"], hand: ["h:FIX-002", "k:EB02-029"], trash: TRASH, ...t });
    attack(g, "n", FOE);
    return g;
  };
  it("costs sixteen on the field, in both turns, but four to play", () => {
    const g = set({ hand: ["n:OP18-091"], don: { active: 4 } });
    play(g, "n");
    expect(price(g, "n")).toBe(16);
    untilTurn(g, 12);
    expect(price(g, "n")).toBe(16);
  });
  it("attacking, trashes a card to take back a Character of cost 2 or less", () => {
    const g = brogy();
    accept(g);
    expect(targets(g)).toEqual(["h", "k"]);
    take(g, "k");
    expect(targets(g)).toEqual(["c1", "c2"]);
    take(g, "c2");
    finish(g);
    expect(sorted(hand(g, "p1"))).toEqual(["c2", "h"]);
    expect(sorted(trash(g, "p1"))).toEqual(["c1", "c3", "e", "k"]);
  });
  it("can take back the card just trashed, or none", () => {
    const g = brogy({ trash: [] });
    accept(g);
    choose(g, "h");
    choose(g, "h");
    finish(g);
    expect(sorted(hand(g, "p1"))).toEqual(["h", "k"]);
    const h = brogy();
    accept(h);
    choose(h, "h");
    decline(h);
    expect(hand(h, "p1")).toEqual(["k"]);
  });
  it("does nothing refused, or with an empty hand", () => {
    const g = brogy();
    decline(g);
    expect([hand(g, "p1").length, trash(g, "p1").length]).toEqual([2, 4]);
    const h = brogy({ hand: [] });
    accept(h);
    choose(h, "c1");
    expect(hand(h, "p1")).toEqual([]);
  });
});

describe("PRB02-017 Boa Hancock", () => {
  const T: Table = { hand: ["n:PRB02-017", `t:${TRIG}`, "u:FIX-001"], theirs: ["x:FIX-001", "y:EB02-029!", `l:${LUFFY4}`] };
  const hancock = (tiredFoe: boolean, t: Table = {}) => {
    const g = set({ ...T, ...t });
    g.state.players.p2.leaderRested = tiredFoe;
    play(g, "n");
    return g;
  };
  it("trashes a card with a [Trigger] to stop a Character, active or rested, but no Luffy", () => {
    const g = hancock(false);
    accept(g);
    if (offers(g).includes("t")) take(g, "t");
    expect(trash(g, "p1")).toEqual(["t"]);
    if (offers(g).includes("character")) take(g, "character");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    untilTurn(g, 12);
    expect([canAttack(g, "x"), canAttack(g, "y"), canAttack(g, FOE)]).toEqual([false, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "x")).toBe(true);
  });
  it("or stops the Leader when it is rested, and then nobody else", () => {
    const g = hancock(true);
    accept(g);
    if (offers(g).includes("t")) take(g, "t");
    take(g, "leader");
    choose(g, FOE);
    expect(offers(g)).toEqual([]);
    untilTurn(g, 12);
    expect([canAttack(g, FOE), canAttack(g, "x")]).toEqual([false, true]);
    untilTurn(g, 14);
    expect(canAttack(g, FOE)).toBe(true);
  });
  it("cannot stop an active Leader", () => {
    const g = hancock(false, { theirs: [] });
    accept(g);
    if (offers(g).includes("t")) take(g, "t");
    choose(g, "leader");
    expect(offered(g, FOE)).toBe(false);
    finish(g);
    untilTurn(g, 12);
    expect(canAttack(g, FOE)).toBe(true);
  });
  it("needs a card with a [Trigger], and can be refused", () => {
    const g = hancock(false, { hand: ["n:PRB02-017", "u:FIX-001"] });
    accept(g);
    choose(g, "u");
    expect(hand(g, "p1")).toEqual(["u"]);
    const h = hancock(false);
    decline(h);
    expect(hand(h, "p1").length).toBe(2);
    untilTurn(h, 12);
    expect(canAttack(h, "x")).toBe(true);
  });
  it("[Trigger] K.O.s one of cost 4, not 5", () => {
    const g = hit("PRB02-017", { theirs: ["x:OP07-027", "y:EB01-032"] });
    expect(triggerTargets(g)).toEqual(["x"]);
    triggerOn(g, "x");
    settle(g);
    expect(board(g, "p2")).toEqual(["y"]);
  });
});

describe("ST14-007 Nico Robin", () => {
  const T: Table = { theirs: ["x:EB02-043", "y:FIX-001"] };
  it("played beside a Character of cost 8, takes 5 cost from an opposing one for the turn", () => {
    const g = set({ ...T, hand: ["n:ST14-007"], mine: [`e:${EIGHT}`] });
    play(g, "n");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    expect(price(g, "x", "p2")).toBe(2);
    untilTurn(g, 12);
    expect(price(g, "x", "p2")).toBe(7);
  });
  it("does it attacking too, and may choose nobody", () => {
    const g = set({ ...T, mine: ["n:ST14-007", `e:${EIGHT}`] });
    attack(g, "n", FOE);
    take(g, "x");
    finish(g);
    expect(price(g, "x", "p2")).toBe(2);
    const h = set({ ...T, mine: ["n:ST14-007", `e:${EIGHT}`] });
    attack(h, "n", FOE);
    decline(h);
    expect(price(h, "x", "p2")).toBe(7);
  });
  it("needs cost 8 on its own side: 7 is not enough", () => {
    const g = set({ theirs: [`x:${EIGHT}`], hand: ["n:ST14-007"], mine: [`e:${SEVEN}`] });
    play(g, "n");
    expect(offers(g)).toEqual([]);
    expect(price(g, "x", "p2")).toBe(8);
  });
  it("FAQ: counts itself when its cost is raised to 8", () => {
    const g = set({ ...T, mine: ["n:ST14-007", "s:OP13-120"] });
    activate(g, "s");
    take(g, "n");
    finish(g);
    expect(price(g, "n")).toBe(8);
    attack(g, "n", FOE);
    choose(g, "x");
    expect(price(g, "x", "p2")).toBe(2);
  });
});

describe("ST21-010 Nico Robin", () => {
  const robin = (n: number) => {
    const g = set({ mine: ["n:ST21-010"], theirs: ["x:FIX-002", "y:EB02-029"], don: { active: 3, on: { n } } });
    attack(g, "n", FOE);
    return g;
  };
  it("attacking with two DON!!, K.O.s one of 4000, not 5000", () => {
    const g = robin(2);
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect(board(g, "p2")).toEqual(["y"]);
  });
  it("does nothing with one, and may K.O. nobody", () => {
    const g = robin(1);
    expect(offers(g)).toEqual([]);
    settle(g);
    const h = robin(3);
    decline(h);
    expect([board(g, "p2").length, board(h, "p2").length]).toEqual([2, 2]);
  });
});

describe("ST30-011 Buggy", () => {
  const SIX = "a:ST22-010"; // base power 6000, cost 5
  const buggy = (t: Table = {}, target = "a") => {
    const g = set({ turn: "p2", foeHand: [KO5], mine: ["n:ST30-011", SIX], ...t });
    hitBy(g, target);
    return g;
  };
  it("rests to save a Character of 6000 base power from a K.O. or from going back to the hand", () => {
    for (const card of [KO5, BOUNCE6]) {
      const g = buggy({ foeHand: [card] });
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      finish(g);
      expect(board(g, "p1")).toEqual(["n", "a"]);
      expect(isTired(g, "n")).toBe(true);
    }
  });
  it("can be refused, and cannot when rested", () => {
    const g = buggy();
    refuseReplacement(g);
    expect([board(g, "p1"), isTired(g, "n")]).toEqual([["n"], false]);
    const h = buggy({ mine: ["n:ST30-011!", SIX] });
    expect(mayReplace(h)).toBe(false);
    expect(board(h, "p1")).toEqual(["n"]);
  });
  it("FAQ: saves neither 5000 nor 7000 base power, nor itself", () => {
    for (const number of ["EB02-029", "EB01-032"]) {
      const g = buggy({ mine: ["n:ST30-011", `a:${number}`] });
      expect(mayReplace(g)).toBe(false);
      expect(board(g, "p1")).toEqual(["n"]);
    }
    const h = buggy({}, "n");
    expect(mayReplace(h)).toBe(false);
    expect(board(h, "p1")).toEqual(["a"]);
  });
  it("looks at the base power, not at the changed one", () => {
    const low = set({ turn: "p2", foeHand: [KO5], mine: ["n:ST30-011", SIX] });
    shift(low, "a", -2000, "p1");
    hitBy(low, "a");
    expect(mayReplace(low)).toBe(true);
    const up = set({ turn: "p2", foeHand: [KO5], mine: ["n:ST30-011", "a:EB02-029"] });
    shift(up, "a", 1000, "p1");
    hitBy(up, "a");
    expect(mayReplace(up)).toBe(false);
  });
  it("does not save from a battle, nor from an effect of its own player", () => {
    const g = set({ turn: "p2", theirs: [`x:${EIGHT}`], mine: ["n:ST30-011", `${SIX}!`] });
    strike(g, "x", "a");
    expect(mayReplace(g)).toBe(false);
    settle(g);
    expect(board(g, "p1")).toEqual(["n"]);
    const h = set({ mine: ["n:ST30-011", SIX, "o:OP15-041"] });
    activate(h, "o");
    accept(h);
    take(h, "a");
    expect(mayReplace(h)).toBe(false);
    expect(board(h, "p1")).toEqual(["n", "o"]);
  });
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:ST30-011"] }), "n")).toBe(true);
  });
});
const CROC = "ST38-001"; // Baroque Works Leader

describe("ST32-004 Silvers Rayleigh", () => {
  const FOES = ["x:FIX-002", "y:FIX-001", "z:EB02-029", "w:FIX-001!"];
  const rayleigh = (lead: string) => {
    const g = set({ lead, hand: ["n:ST32-004"], theirs: FOES });
    play(g, "n");
    return g;
  };
  it("played, rests up to two of cost 2 or less", () => {
    const g = rayleigh(EGG);
    expect(offered(g, "z")).toBe(false);
    take(g, "x");
    take(g, "y");
    finish(g);
    expect(["x", "y", "z"].map((id) => isTired(g, id, "p2"))).toEqual([true, true, false]);
  });
  it("may rest one or none", () => {
    const g = rayleigh(EGG);
    take(g, "x");
    decline(g);
    expect(["x", "y"].map((id) => isTired(g, id, "p2"))).toEqual([true, false]);
    const h = rayleigh(EGG);
    decline(h);
    expect(["x", "y"].map((id) => isTired(h, id, "p2"))).toEqual([false, false]);
  });
  it("under a Slash Leader attacks rested Characters at once, but not the Leader", () => {
    const g = rayleigh("OP12-001");
    take(g, "x");
    finish(g);
    expect([canAttack(g, "n", "x"), canAttack(g, "n", "w"), canAttack(g, "n", "z"), canAttack(g, "n", FOE)]).toEqual([true, true, false, false]);
    strike(g, "n", "x");
    settle(g);
    expect(board(g, "p2")).toEqual(["y", "z", "w"]);
  });
  it("under another Leader waits for the next turn", () => {
    const g = rayleigh(EGG);
    finish(g);
    expect(canAttack(g, "n")).toBe(false);
    untilTurn(g, 13);
    expect(canAttack(g, "n", FOE)).toBe(true);
  });
});

describe("ST38-011 Mr.3(Galdino)", () => {
  it("played, draws one and trashes one, any card", () => {
    const g = set({ hand: ["n:ST38-011", "h:FIX-002"] });
    play(g, "n");
    expect(targets(g)).toEqual(["h", top(1)].sort());
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top(1)], ["h"]]);
  });
  it("K.O.'d, K.O.s an opposing one of cost 2, not 3, or nobody", () => {
    const t: Table = { mine: ["n:ST38-011", "a:FIX-001"], theirs: ["x:FIX-002", "y:EB02-029"] };
    const g = slain("n", t);
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect(board(g, "p2")).toEqual(["y"]);
    const h = slain("n", t);
    decline(h);
    expect(board(h, "p2").length).toBe(2);
  });
  it("does it K.O.'d in battle, not when returned to the hand", () => {
    const g = set({ turn: "p2", mine: ["n:ST38-011!"], theirs: ["x:FIX-002"] });
    strike(g, FOE, "n");
    choose(g, "x");
    finish(g);
    expect(board(g, "p2")).toEqual([]);
    const h = slain("n", { foeHand: [BOUNCE6], mine: ["n:ST38-011"], theirs: ["x:FIX-002"] });
    expect([offers(h), board(h, "p2"), hand(h, "p1").length]).toEqual([[], ["x"], 1]);
  });
});

describe("ST38-013 Mr.5(Gem)", () => {
  const gem = (theirs: string[], t: Table = {}) => {
    const g = set({ lead: CROC, hand: ["n:ST38-013"], mine: ["a:OP07-027", "b:OP07-027"], theirs, ...t });
    play(g, "n");
    accept(g);
    return g;
  };
  it("under Baroque Works, against two of base cost 4, K.O.s one of cost 5, not 6", () => {
    const g = gem(["x:EB01-032", "y:OP11-093", "z:FIX-001"]);
    expect(targets(g)).toEqual(["x", "z"]);
    take(g, "x");
    finish(g);
    expect(board(g, "p2")).toEqual(["y", "z"]);
  });
  it("does nothing against one of base cost 4 and one of 3, or under another Leader", () => {
    expect(offers(gem(["x:OP07-027", "y:EB02-029"]))).toEqual([]);
    expect(offers(gem(["x:OP07-027", "y:OP07-027"], { lead: EGG }))).toEqual([]);
  });
  it("counts by the base cost and K.O.s by the cost of the moment", () => {
    const g = set({ lead: CROC, hand: ["n:ST38-013"], mine: ["l:EB01-048"], theirs: ["x:OP11-093", "y:OP11-093"] });
    fire(g, "l", "x");
    play(g, "n");
    accept(g);
    expect(targets(g)).toEqual(["x"]);
  });
  it("may K.O. nobody", () => {
    const g = gem(["x:EB01-032", "y:OP11-093"]);
    decline(g);
    expect(board(g, "p2").length).toBe(2);
  });
  const fall = (n: number) => {
    const g = set({ turn: "p2", mine: ["n:ST38-013!"], theirs: [`x:${EIGHT}`], foeHand: same(n, "h") });
    strike(g, "x", "n");
    return g;
  };
  it("FAQ: K.O.'d against six cards in hand, the opponent chooses two to trash", () => {
    const g = fall(6);
    expect(g.player).toBe("p2");
    expect(targets(g).length).toBe(6);
    expect(canDecline(g)).toBe(false);
    choose(g, "h1", "h4");
    expect(trash(g, "p2")).toEqual(["h1", "h4"]);
    expect(hand(g, "p2").length).toBe(4);
  });
  it("against five nothing is trashed", () => {
    const g = fall(5);
    settle(g);
    expect(hand(g, "p2").length).toBe(5);
  });
  it.each([[6, 4], [5, 5]])("K.O.'d by an effect it works too: %i cards become %i, the Event no longer counting", (n, left) => {
    const g = slain("n", { mine: ["n:ST38-013"], foeHand: ["ko:OP11-018", ...same(n, "h")] });
    choose(g, "n");
    expect(trash(g, "p1")).toEqual(["n"]);
    choose(g, "h0", "h1");
    expect(hand(g, "p2").length).toBe(left);
  });
});

describe("ST38-017 I've Won. Soon the Poison Will Start to Take Effect.", () => {
  const T: Table = {
    hand: ["n:ST38-017"],
    mine: ["b:OP14-095", "f:OP09-055", "a:FIX-001"],
    theirs: ["x:EB01-032", "y:OP11-093", "w:OP14-095"],
  };
  const poison = (t: Table = {}) => {
    const g = set({ ...T, ...t });
    play(g, "n");
    return g;
  };
  it("K.O.s an opposing one of cost 5, not 6, then an own Baroque Works one", () => {
    const g = poison();
    expect(targets(g)).toEqual(["w", "x"]);
    take(g, "x");
    expect(offered(g, "a")).toBe(false);
    expect(offered(g, "w")).toBe(false);
    choose(g, "b");
    finish(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([["f", "a"], ["y", "w"]]);
  });
  it("accepts a former member too", () => {
    const g = poison();
    take(g, "x");
    expect(targets(g)).toEqual(["b", "f"]);
  });
  it("FAQ: the first without the second, and the second without the first", () => {
    const g = poison();
    take(g, "x");
    decline(g);
    expect([board(g, "p1").length, board(g, "p2").length]).toEqual([3, 2]);
    const h = poison();
    decline(h);
    choose(h, "b");
    finish(h);
    expect([board(h, "p1"), board(h, "p2").length]).toEqual([["f", "a"], 3]);
    const k = poison({ theirs: [], mine: ["b:OP14-095"] });
    choose(k, "b");
    finish(k);
    expect(board(k, "p1")).toEqual([]);
  });
  it("[Trigger] does the same", () => {
    const g = sprung("ST38-017", { mine: ["b:OP14-095"], theirs: ["x:EB01-032", "y:OP11-093"] });
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    choose(g, "b");
    settle(g);
    expect([board(g, "p1"), board(g, "p2")]).toEqual([[], ["y"]]);
  });
});

describe("EB01-048 Laboon", () => {
  it("rests itself to take 4 cost from an opposing Character for the turn", () => {
    const g = set({ mine: ["n:EB01-048*", "a:FIX-001"], theirs: ["x:EB01-032", "y:FIX-001"] });
    fireAsk(g, "n");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    finish(g);
    expect([price(g, "x", "p2"), price(g, "y", "p2"), isTired(g, "n")]).toEqual([1, 1, true]);
    untilTurn(g, 12);
    expect(price(g, "x", "p2")).toBe(5);
  });
  it("may choose nobody, and cannot when rested", () => {
    const g = set({ mine: ["n:EB01-048"], theirs: ["x:EB01-032"] });
    fireAsk(g, "n");
    decline(g);
    expect([price(g, "x", "p2"), isTired(g, "n")]).toEqual([5, true]);
    expect(canActivate(set({ mine: ["n:EB01-048!"], theirs: ["x:EB01-032"] }), "n")).toBe(false);
  });
});

describe("EB02-026 Nefeltari Vivi", () => {
  const vivi = (lead: string, n: number) => {
    const g = set({ lead, hand: ["n:EB02-026", ...same(n, "h")] });
    play(g, "n");
    finishYes(g);
    return hand(g, "p1").length;
  };
  it("under a multicolored Leader, with five other cards or fewer, draws two", () => {
    expect([vivi(MULTI, 0), vivi(MULTI, 5)]).toEqual([2, 7]);
  });
  it("draws nothing with six, or under a Leader of one color", () => {
    expect([vivi(MULTI, 6), vivi(EGG, 0)]).toEqual([6, 0]);
  });
});

describe("EB03-037 Lim", () => {
  const lim = (don: Dons, lead = "OP09-022") => {
    const g = set({ lead, hand: ["n:EB03-037"], mine: ["o:OP09-038", "a:FIX-001"], theirs: ["x:OP09-038"], don });
    play(g, "n");
    finishYes(g);
    return g;
  };
  it("with seven DON!! gives 1000 to every own ODYSSEY card, Leader and itself too", () => {
    const g = lim({ active: 4, rested: 2, leader: 0, on: { a: 1 } });
    expect([pw(g, ME), pw(g, "n"), pw(g, "o"), pw(g, "a"), pw(g, "x", "p2")]).toEqual([6000, 6000, 7000, 3000, 6000]);
  });
  it("lasts to the end of the opposing turn", () => {
    const g = lim({ active: 7 });
    untilTurn(g, 12);
    expect([pw(g, ME), pw(g, "n"), pw(g, "o")]).toEqual([6000, 6000, 7000]);
    untilTurn(g, 13);
    expect([pw(g, ME), pw(g, "n"), pw(g, "o")]).toEqual([5000, 5000, 6000]);
  });
  it("gives nothing to a Character that arrives later", () => {
    const g = set({ lead: "OP09-022", hand: ["n:EB03-037", "m:OP09-038"], don: { active: 9 } });
    play(g, "n");
    play(g, "m");
    expect([pw(g, "n"), pw(g, "m")]).toEqual([6000, 6000]);
  });
  it("does nothing with six, and leaves out a Leader of another type", () => {
    const g = lim({ active: 6 });
    expect([pw(g, ME), pw(g, "n"), pw(g, "o")]).toEqual([5000, 5000, 6000]);
    const h = lim({ active: 7 }, EGG);
    expect([pw(h, ME), pw(h, "n"), pw(h, "o")]).toEqual([5000, 6000, 7000]);
  });
});

describe("EB04-050 I'll Whip You Into Shape.", () => {
  const KOBY = "OP11-001";
  const T: Table = { lead: KOBY, hand: ["n:EB04-050"], mine: ["d:OP11-017", "a:FIX-001"], theirs: ["x:FIX-001"] };
  it("[Main] lets a SWORD Character attack active Characters in that turn, alone", () => {
    const g = set(T);
    expect(canAttack(g, "d", "x")).toBe(false);
    play(g, "n");
    expect(targets(g)).toEqual(["d", ME]);
    take(g, "d");
    finish(g);
    expect([canAttack(g, "d", "x"), canAttack(g, "d", FOE), canAttack(g, ME, "x"), canAttack(g, "a", "x")]).toEqual([true, true, false, false]);
    untilTurn(g, 13);
    expect(canAttack(g, "d", "x")).toBe(false);
  });
  it("[Main] can choose the Leader, or nobody", () => {
    const g = set(T);
    play(g, "n");
    take(g, ME);
    finish(g);
    strike(g, ME, "x");
    settle(g);
    expect(board(g, "p2")).toEqual([]);
    const h = set(T);
    play(h, "n");
    decline(h);
    expect([canAttack(h, ME, "x"), canAttack(h, "d", "x")]).toEqual([false, false]);
  });
  it("[Main] leaves out a Leader of another type", () => {
    const g = set({ ...T, lead: EGG });
    play(g, "n");
    choose(g, "d");
    finish(g);
    expect([canAttack(g, "d", "x"), canAttack(g, ME, "x")]).toEqual([true, false]);
  });
  it("[Counter] gives 3000 to the Leader for that battle, under any Leader", () => {
    const g = set({ turn: "p2", hand: ["n:EB04-050"] });
    counter(g, "n");
    finish(g);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    const h = set({ turn: "p2", hand: ["n:EB04-050"], mine: ["a:FIX-001!"] });
    counter(h, "n", "a");
    finish(h);
    expect(defense(h)).toBe(2000);
  });
});

describe("EB05-031 Vinsmoke Reiju", () => {
  const reiju = (t: Table = {}) => {
    const g = set({ lead: "OP12-041", hand: ["n:EB05-031"], don: { active: 6 }, ...t });
    play(g, "n");
    return g;
  };
  it("played, returns a DON!! to trash ten cards of the deck", () => {
    const g = reiju();
    fee(g);
    finish(g);
    expect(trash(g, "p1").sort()).toEqual(Array.from({ length: 10 }, (_, i) => top(i + 1)).sort());
    expect([deck(g, "p1").length, don(g)]).toEqual([10, 5]);
  });
  it("can be refused, and trashes nothing under another Leader", () => {
    const g = reiju();
    decline(g);
    expect([don(g), trash(g, "p1").length]).toEqual([6, 0]);
    const h = reiju({ lead: EGG });
    fee(h);
    expect(trash(h, "p1").length).toBe(0);
  });
  const leave = (theirs: string[], don: Dons = LIGHT) => {
    const g = set({ mine: ["n:EB05-031*"], theirs, don });
    fireAsk(g, "n");
    return g;
  };
  it("trashes itself, against 8000 base power, for four active DON!!, under any Leader", () => {
    const g = leave(["x:EB01-041"]);
    expect(trash(g, "p1")).toEqual(["n"]);
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([7, 2]);
  });
  it("can add fewer, and no more than the DON!! deck holds", () => {
    const g = leave(["x:EB01-041"]);
    take(g, "don-2");
    expect(active(g, "p1")).toBe(5);
    const h = leave(["x:EB01-041"]);
    decline(h);
    expect(don(h)).toBe(5);
    const k = leave(["x:EB01-041"], { active: 8 });
    mostDon(k);
    accept(k);
    expect(don(k)).toBe(10);
  });
  it("adds nothing against 7000 base power, even raised to 8000", () => {
    const g = set({ mine: ["n:EB05-031"], theirs: ["x:OP11-093"], don: LIGHT });
    shift(g, "x", 1000);
    if (canActivate(g, "n")) {
      fireAsk(g, "n");
      mostDon(g);
    }
    expect(don(g)).toBe(5);
  });
  it("can still trash itself then, for nothing", () => {
    expect(canActivate(set({ mine: ["n:EB05-031"], theirs: ["x:OP11-093"] }), "n")).toBe(true);
  });
});

describe("OP07-047 Trafalgar Law", () => {
  const law = (n: number, spec = "n:OP07-047*") => {
    const g = set({ mine: [spec, "a:FIX-001"], foeHand: same(n, "h") });
    fireAsk(g, "n");
    return g;
  };
  it("goes back to the hand and the opponent, with six cards, puts one of their choice under their deck", () => {
    const g = law(6);
    expect(cardsOnField(g)).toEqual(["FIX-001"]);
    expect(g.state.players.p1.hand.map((c) => c.cardNumber)).toEqual(["OP07-047"]);
    expect(g.player).toBe("p2");
    expect(targets(g).length).toBe(6);
    expect(canDecline(g)).toBe(false);
    take(g, "h3");
    expect(hand(g, "p2").length).toBe(5);
    expect(deck(g, "p2").length).toBe(21);
    expect(bottom(g, 1, "p2")).toEqual(["h3"]);
    expect(g.player).toBe("p1");
  });
  it("with five in the opposing hand still goes back, and nothing more", () => {
    const g = law(5);
    expect([hand(g, "p1").length, hand(g, "p2").length, g.player]).toEqual([1, 5, "p1"]);
  });
  it("can do it rested", () => {
    expect(canActivate(set({ mine: ["n:OP07-047!"], foeHand: same(6, "h") }), "n")).toBe(true);
  });
});

describe("OP07-116 Blaze Slice", () => {
  const blaze = (foeLife: number, t: Table = {}) => {
    const g = set({ hand: ["n:OP07-116"], mine: ["a:FIX-001"], theirs: ["x:OP07-027", "y:EB01-032"], foeLife, ...t });
    play(g, "n");
    return g;
  };
  it("[Main] gives 1000 for the turn, then against two Life cards rests one of cost 4, not 5", () => {
    const g = blaze(2);
    expect(targets(g)).toEqual(["a", ME]);
    take(g, "a");
    expect(targets(g)).toEqual(["x"]);
    choose(g, "x");
    finish(g);
    expect([pw(g, "a"), isTired(g, "x", "p2"), isTired(g, "y", "p2")]).toEqual([3000, true, false]);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(2000);
  });
  it("against three Life cards rests nobody", () => {
    const g = blaze(3);
    take(g, ME);
    expect(offers(g)).toEqual([]);
    expect([pw(g, ME), isTired(g, "x", "p2")]).toEqual([6000, false]);
  });
  it("may give the power to nobody and still rest one, or the other way round", () => {
    const g = blaze(1);
    decline(g);
    choose(g, "x");
    finish(g);
    expect([pw(g, "a"), pw(g, ME), isTired(g, "x", "p2")]).toEqual([2000, 5000, true]);
    const h = blaze(1);
    take(h, ME);
    decline(h);
    expect([pw(h, ME), isTired(h, "x", "p2")]).toEqual([6000, false]);
  });
  it("[Counter] lasts beyond the battle, and rests an attacker to be", () => {
    const g = set({ turn: "p2", hand: ["n:OP07-116"], theirs: ["x:OP07-027"], foeLife: 2 });
    counter(g, "n");
    take(g, ME);
    choose(g, "x");
    finish(g);
    expect(defense(g)).toBe(6000);
    settle(g);
    expect([pw(g, ME), canAttack(g, "x"), life(g, "p1").length]).toEqual([6000, false, 3]);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] can help an attacked Character, or the Leader instead", () => {
    const g = set({ turn: "p2", hand: ["n:OP07-116"], mine: ["a:EB02-029!"], foeLife: 3 });
    counter(g, "n", "a");
    expect(targets(g)).toEqual(["a", ME]);
    take(g, "a");
    finish(g);
    expect(defense(g)).toBe(6000);
  });
  it("[Trigger] rests one of cost 4, not 5, whatever the Life", () => {
    const g = hit("OP07-116", { theirs: ["x:OP07-027", "y:EB01-032"], foeLife: 4 });
    expect(triggerTargets(g)).toEqual(["x"]);
    triggerOn(g, "x");
    settle(g);
    expect(isTired(g, "x", "p2")).toBe(true);
  });
});

describe("OP08-114 S-Hawk", () => {
  const SLASH7 = "OP11-093"; // <Slash>, 7000 power
  const STRIKE10 = "P-061"; // <Strike>, 10000 power
  const hawk = (t: Table = {}) => set({ turn: "p2", mine: ["n:OP08-114!"], don: { on: { n: 1 } }, life: 2, foeLife: 3, ...t });
  it("FAQ: with a DON!! and less Life has 2000 more, in both turns", () => {
    expect(pw(hawk(), "n")).toBe(7000);
    expect(pw(hawk({ turn: "p1" }), "n")).toBe(8000);
  });
  it("gains nothing with equal Life or without a DON!!", () => {
    expect(pw(hawk({ life: 3 }), "n")).toBe(5000);
    expect(pw(hawk({ don: { active: 3 } }), "n")).toBe(5000);
  });
  it("is not K.O.'d in battle by a Slash card, but is by another", () => {
    const g = hawk({ theirs: [`s:${SLASH7}`, `t:${STRIKE10}`, `u:${EIGHT}`] });
    for (const id of ["s", "u"]) {
      strike(g, id, "n");
      settle(g);
      expect(board(g, "p1")).toEqual(["n"]);
    }
    strike(g, "t", "n");
    settle(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("is K.O.'d by a Slash card when the condition fails", () => {
    const g = hawk({ life: 3, theirs: [`s:${SLASH7}`] });
    strike(g, "s", "n");
    settle(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("is K.O.'d by an effect all the same", () => {
    const g = hawk({ foeHand: [KO5] });
    hitBy(g, "n");
    expect(board(g, "p1")).toEqual([]);
  });
  it("[Trigger] trashes a card to play it with two Life cards left, not three", () => {
    const go = (more: string[], h: string[] = ["h:FIX-001"]) => {
      const g = sprung("OP08-114", { hand: h, life: ["t:OP08-114", "u:FIX-001", "v:FIX-001", ...more] });
      accept(g);
      choose(g, "h");
      settle(g);
      return cardsOnField(g).length;
    };
    expect([go([]), go(["w:FIX-001"]), go([], [])]).toEqual([1, 0, 0]);
  });
  it("[Trigger] can be started and its cost refused", () => {
    const g = hit("OP08-114", { hand: ["h:FIX-001"] });
    trigger(g);
    if (offers(g).includes("skip") || offers(g).includes("done")) decline(g);
    settle(g);
    expect([cardsOnField(g), hand(g, "p1").includes("h")]).toEqual([[], true]);
  });
});

describe("OP10-058 Rebecca", () => {
  const D2 = "k:EB05-041"; // Dressrosa, cost 2
  const D4 = "c:OP10-045"; // Dressrosa, cost 4
  const D5 = "s:OP10-031"; // Dressrosa, cost 5
  const rebecca = (h: string[], t: Table = {}) => {
    const g = set({ hand: ["n:OP10-058", ...h], theirs: [`x:${EIGHT}`], ...t });
    play(g, "n");
    accept(g);
    return g;
  };
  const state = (g: Game) =>
    Object.fromEntries(g.state.players.p1.board.map((c) => [c.cardNumber, c.rested ? "rested" : "active"]));
  it("with a Character of cost 8 on either side draws one", () => {
    expect(hand(rebecca([]), "p1")).toEqual([top(1)]);
    expect(hand(rebecca([], { theirs: [], mine: [`x:${EIGHT}`] }), "p1")).toEqual([top(1)]);
  });
  it("with none of cost 8 does nothing at all", () => {
    const g = rebecca([D2, D4], { theirs: [`x:${SEVEN}`] });
    expect(hand(g, "p1").length).toBe(2);
    expect(offers(g)).toEqual([]);
  });
  it("plays one of the two revealed active and the other, of cost 4 or less, rested", () => {
    const g = rebecca([D4, D5]);
    choose(g, "c", "s");
    choose(g, "s");
    finish(g);
    expect(state(g)).toEqual({ "OP10-058": "active", "OP10-031": "active", "OP10-045": "rested" });
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
  it("leaves in the hand the other one when it costs 5", () => {
    const g = rebecca([D4, D5]);
    choose(g, "c", "s");
    choose(g, "c");
    finish(g);
    expect(state(g)).toEqual({ "OP10-058": "active", "OP10-045": "active" });
    expect(sorted(hand(g, "p1"))).toEqual([top(1), "s"].sort());
  });
  it("FAQ: one revealed alone comes active", () => {
    const g = rebecca([D4, D2]);
    choose(g, "c");
    decline(g);
    choose(g, "c");
    expect(state(g)).toEqual({ "OP10-058": "active", "OP10-045": "active" });
  });
  it("offers Dressrosa Characters up to cost 7, no Rebecca, and may reveal none", () => {
    const g = rebecca([D2, "g:OP10-050", "h:OP12-082", "r:EB05-018", "f:FIX-001", "z:OP10-058"]);
    expect(targets(g)).toEqual(["g", "k"]);
    decline(g);
    finish(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
  it("lets the [On Play] of a Character so played work", () => {
    const g = rebecca(["l:ST36-004", "e:P-022"]);
    choose(g, "l");
    if (offered(g, "l")) take(g, "l");
    accept(g);
    choose(g, "e");
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(hand(g, "p1").length).toBe(3);
  });
});
