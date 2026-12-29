// Referee tests, group G24: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, board, canActivate, canAttack, block, canBlock, canDecline, canPlay, canTrigger, cards, choose, counterEvent, canCounter, defense, deck, decline, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
/** Yes to a replacement, in either way it is asked. */
const save = (g: Game) =>
  mayReplace(g) ? replaceIt(g) : take(g, offers(g).find((o) => o !== "skip" && !o.startsWith("ko"))!);

const WB = "OP17-001";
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

const fire = (g: Game, id = "n") => (activate(g, id), accept(g), g);

/** The first offer that can be refused is refused; used when "none" must be possible. */
const nobody = (g: Game) => {
  expect(canDecline(g)).toBe(true);
  decline(g);
};
const use = (g: Game, id = "n") => (play(g, id), g);
const deckSize = (g: Game, p: PlayerId = "p1") => g.state.players[p].deck.length;
/** p2's Leader attacks; p1 stands in the Counter Step. */
const threatened = (t: Table, target = ME) => {
  const g = set({ turn: "p2", ...t });
  attack(g, FOE, target);
  toCounter(g);
  return g;
};
const costOf = (g: Game, id: string, p: PlayerId = "p2") => cost(g.state, p, id);

/** Active, rested and all DON!! on the field. */
const dons3 = (g: Game, p: PlayerId = "p1") => [active(g, p), rested(g, p), don(g, p)];
const up = (life = "a") => [`${life}:FIX-001^`];
const isUp = (g: Game, id: string) => g.state.players.p1.life.find((c) => c.instanceId === id)!.faceUp === true;
const MINK = "OP08-021";
const say = (g: Game, option: string) => { if (offers(g).includes(option)) take(g, option); };
const cardsInHand = (g: Game, p: PlayerId) => g.state.players[p].hand.map((c) => c.cardNumber);
const noQuestion = (g: Game) => expect(offers(g)).toEqual([]);

describe("OP08-030 Pedro", () => {
  const foes = ["six:OP05-065!", "eight:OP05-044!", "up:FIX-001"];
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP08-030"] }), "n")).toBe(true);
  });
  it("K.O.'d, can rest one opposing DON!!", () => {
    const g = slain("n", { mine: ["n:OP08-030"], theirs: foes });
    const before = active(g, "p2");
    take(g, "rest-don");
    say(g, "don-1");
    expect(active(g, "p2")).toBe(before - 1);
    expect(rested(g, "p2")).toBe(10 - before + 1);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("K.O.'d, can K.O. a rested Character of cost six at most instead", () => {
    const g = slain("n", { mine: ["n:OP08-030"], theirs: foes });
    const before = active(g, "p2");
    take(g, "ko");
    if (offers(g).length > 0) {
      expect(cardsOffered(g)).toEqual(["six"]);
      take(g, "six");
    }
    expect(trash(g, "p2")).toContain("six");
    expect(active(g, "p2")).toBe(before);
  });
  it("may choose nobody", () => {
    const g = slain("n", { mine: ["n:OP08-030"], theirs: ["six:OP05-065!", "x:FIX-001!"] });
    take(g, "ko");
    nobody(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("works in a lost battle", () => {
    const g = set({ turn: "p2", mine: ["n:OP08-030!"], theirs: ["big:OP05-044"] });
    strike(g, "big", "n");
    expect(offers(g).sort()).toEqual(["ko", "rest-don"]);
  });
  it("does nothing when returned to the hand", () => {
    const g = slain("n", { mine: ["n:OP08-030"], foeHand: [BOUNCE6], theirs: foes });
    expect(hand(g, "p1")).toHaveLength(1);
    noQuestion(g);
  });
});

describe("OP08-032 Milky", () => {
  it("rests to set one DON!! as active", () => {
    const g = set({ lead: MINK, mine: ["n:OP08-032"], don: { active: 2, rested: 3 } });
    fire(g);
    mostDon(g);
    expect(dons3(g)).toEqual([3, 2, 5]);
    expect(isTired(g, "n")).toBe(true);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("may set none", () => {
    const g = set({ lead: MINK, mine: ["n:OP08-032"], don: { active: 2, rested: 3 } });
    nobody(fire(g));
    expect(dons3(g)).toEqual([2, 3, 5]);
  });
  it("can be rested for nothing under another Leader", () => {
    const g = set({ mine: ["n:OP08-032"], don: { active: 2, rested: 3 } });
    expect(canActivate(g, "n")).toBe(true);
    fire(g);
    finishYes(g);
    expect(dons3(g)).toEqual([2, 3, 5]);
    expect(isTired(g, "n")).toBe(true);
  });
  it("cannot be used while rested", () => {
    expect(canActivate(set({ lead: MINK, mine: ["n:OP08-032!"], don: { rested: 3 } }), "n")).toBe(false);
  });
  it("can be rested when no DON!! is rested, for nothing", () => {
    expect(canActivate(set({ lead: MINK, mine: ["n:OP08-032"], don: { active: 5 } }), "n")).toBe(true);
  });
  it("can be used in the turn it comes", () => {
    expect(canActivate(set({ lead: MINK, mine: ["n:OP08-032*"], don: { rested: 3 } }), "n")).toBe(true);
  });
});

describe("OP08-034 Wanda", () => {
  const seen = ["a:OP08-027", "same:OP08-034", "red:ST35-002", "ev:EB04-019", "no:FIX-001", "six:OP08-023"];
  it("looks at five and takes one Minks card, an Event too, but not its own name", () => {
    const g = use(set({ hand: ["n:OP08-034"], top: seen }));
    expect(cardsOffered(g)).toEqual(["a", "ev", "red"]);
    pick(g, "ev");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(sorted(bottom(g, 4))).toEqual(["a", "no", "red", "same"]);
    expect(deck(g, "p1")[0]).toBe("six");
  });
  it("lets the player order the rest", () => {
    const g = use(set({ hand: ["n:OP08-034"], top: seen }));
    pick(g, "a");
    order(g, 3, 1, 0, 2);
    expect(bottom(g, 4)).toEqual(["no", "red", "same", "ev"]);
  });
  it("may take nothing", () => {
    const g = use(set({ hand: ["n:OP08-034"], top: seen }));
    nobody(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "ev", "no", "red", "same"]);
  });
});

describe("OP08-039 Zou", () => {
  it("rests to set one DON!! as active", () => {
    const g = fire(set({ lead: MINK, stage: "OP08-039", don: { active: 2, rested: 3 } }), "stage");
    mostDon(g);
    expect(dons3(g)).toEqual([3, 2, 5]);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(canActivate(g, "stage")).toBe(false);
  });
  it("can be rested for nothing under another Leader", () => {
    const g = set({ stage: "OP08-039", don: { active: 2, rested: 3 } });
    expect(canActivate(g, "stage")).toBe(true);
    fire(g, "stage");
    finishYes(g);
    expect(dons3(g)).toEqual([2, 3, 5]);
  });
  it("can be rested when no DON!! is rested, for nothing", () => {
    expect(canActivate(set({ lead: MINK, stage: "OP08-039", don: { active: 5 } }), "stage")).toBe(true);
  });
  it("sets one Minks Character as active when its player's turn ends, under any Leader", () => {
    const g = set({ stage: "OP08-039", mine: ["a:OP08-027!", "b:OP06-100!", "no:FIX-001!"] });
    g.pass();
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    pick(g, "b");
    expect(g.state.turnPlayerId).toBe("p2");
    expect([isTired(g, "a"), isTired(g, "b"), isTired(g, "no")]).toEqual([true, false, true]);
  });
  it("may set nobody", () => {
    const g = set({ stage: "OP08-039", mine: ["a:OP08-027!", "b:OP06-100!"] });
    g.pass();
    nobody(g);
    expect([isTired(g, "a"), isTired(g, "b")]).toEqual([true, true]);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", stage: "OP08-039", mine: ["a:OP08-027!", "b:OP06-100!"] });
    g.pass();
    noQuestion(g);
  });
});

describe("OP08-053 Thank You...for Loving Me!!", () => {
  const seen = ["wb:ST22-010", "ally:EB01-005", "luffy:P-041", "deep:ST22-010"];
  it("looks at three and takes a card of the crew or a Luffy", () => {
    const g = use(set({ lead: WB, hand: ["n:OP08-053"], top: seen }));
    expect(cardsOffered(g)).toEqual(["ally", "luffy", "wb"]);
    pick(g, "luffy");
    expect(hand(g, "p1")).toEqual(["luffy"]);
  });
  it("does not take other cards", () => {
    const g = use(set({ lead: WB, hand: ["n:OP08-053"], top: ["wb:ST22-010", "x:FIX-001", "zoro:ST14-013"] }));
    expect(cardsOffered(g)).toEqual(["wb"]);
  });
  const rest = (place: string, way = "1,0") => {
    const g = use(set({ lead: WB, hand: ["n:OP08-053"], top: seen }));
    pick(g, "luffy");
    const asked = g.action((a) => a.type === "resolve-effect" && a.optionId === `order:0,1|${place}`) as { optionId: string; actionId: string };
    const swap = (s: string) => s.replace("order:0,1", `order:${way}`);
    g.submit({ ...asked, optionId: swap(asked.optionId), actionId: swap(asked.actionId) } as never);
    return g;
  };
  it("puts the rest on the bottom in any order", () => {
    const g = rest("0");
    expect(bottom(g, 2)).toEqual(["ally", "wb"]);
    expect(deck(g, "p1")[0]).toBe("deep");
  });
  it("or on the top in any order", () => {
    const both = ["0,1", "1,0"].map((way) => deck(rest("2", way), "p1").slice(0, 3).join(" "));
    expect(both.sort()).toEqual(["ally wb deep", "wb ally deep"]);
  });
  it("may take nothing", () => {
    const g = use(set({ lead: WB, hand: ["n:OP08-053"], top: seen }));
    nobody(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("does nothing under another Leader", () => {
    const g = use(set({ hand: ["n:OP08-053"], top: seen }));
    noQuestion(g);
    expect(deck(g, "p1").slice(0, 3)).toEqual(["wb", "ally", "luffy"]);
  });
  it("draws one from the Life, under any Leader", () => {
    const g = hit("OP08-053");
    trigger(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP08-063 Charlotte Katakuri", () => {
  it("turns the top Life card face-down and adds an active DON!!", () => {
    const g = use(set({ hand: ["n:OP08-063"], life: up(), don: { active: 6 } }));
    accept(g);
    choose(g, "a");
    mostDon(g);
    expect(isUp(g, "a")).toBe(false);
    expect(dons3(g)).toEqual([1, 6, 7]);
  });
  it("may refuse", () => {
    const g = use(set({ hand: ["n:OP08-063"], life: up(), don: { active: 6 } }));
    nobody(g);
    expect(isUp(g, "a")).toBe(true);
    expect(don(g)).toBe(6);
  });
  it("cannot when the top card is face-down already, even if a lower one is face-up", () => {
    const g = use(set({ hand: ["n:OP08-063"], life: ["a:FIX-001", "b:FIX-001^"], don: { active: 6 } }));
    noQuestion(g);
    expect(don(g)).toBe(6);
    expect(isUp(g, "b")).toBe(true);
  });
  it("turns only the top one of two", () => {
    const g = use(set({ hand: ["n:OP08-063"], life: ["a:FIX-001^", "b:FIX-001^"], don: { active: 6 } }));
    accept(g);
    expect(offers(g)).not.toContain("b");
    choose(g, "a");
    finishYes(g);
    expect([isUp(g, "a"), isUp(g, "b")]).toEqual([false, true]);
  });
  it("cannot with no Life", () => {
    const g = use(set({ hand: ["n:OP08-063"], life: 0, don: { active: 6 } }));
    noQuestion(g);
    expect(don(g)).toBe(6);
  });
});

describe("OP08-115 The Earth Will Not Lose!", () => {
  const t: Table = { lead: "OP08-098", mine: ["m:FIX-001"], hand: ["n:OP08-115", "u:OP05-117", "o:OP04-096"] };
  it("gives 3000 to the Leader and plays that Stage", () => {
    const g = threatened(t);
    counterEvent(g, "n");
    choose(g, ME);
    expect(defense(g)).toBe(8000);
    expect(cardsOffered(g)).toEqual(["u"]);
    pick(g, "u");
    expect(g.state.players.p1.stage!.instanceId).toBe("u");
  });
  it("activates what the Stage does when played", () => {
    const g = threatened({ ...t, top: ["s:OP05-110", "x:FIX-001"] });
    counterEvent(g, "n");
    choose(g, ME, "u");
    expect(cardsOffered(g)).toEqual(["s"]);
  });
  it("may play nothing, and may help a Character", () => {
    const g = threatened(t);
    counterEvent(g, "n");
    choose(g, "m");
    nobody(g);
    expect(pw(g, "m")).toBe(5000);
    expect(defense(g)).toBe(5000);
    expect(g.state.players.p1.stage).toBeNull();
  });
  it("still plays the Stage when nobody is chosen for the power", () => {
    const g = threatened(t);
    counterEvent(g, "n");
    nobody(g);
    expect(cardsOffered(g)).toEqual(["u"]);
  });
  it("does neither under another Leader", () => {
    const g = threatened({ ...t, lead: undefined });
    if (canCounter(g, "n")) counterEvent(g, "n");
    noQuestion(g);
    expect(defense(g)).toBe(5000);
    expect(g.state.players.p1.stage).toBeNull();
  });
  it("from the Life draws two and trashes one, under any Leader", () => {
    const g = hit("OP08-115", { hand: ["h:FIX-001"] });
    trigger(g);
    expect(cardsOffered(g)).toEqual(["h", top(1), top(2)].sort());
    take(g, "h");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(sorted(trash(g, "p1"))).toEqual(["h", "t"]);
  });
});

describe("OP09-010 Bonk Punch", () => {
  it("played, plays a Monster and nothing else", () => {
    const g = use(set({ hand: ["n:OP09-010", "m:OP09-012", "x:FIX-001"] }));
    expect(cardsOffered(g)).toEqual(["m"]);
    pick(g, "m");
    expect(board(g, "p1")).toEqual(["n", "m"]);
    expect(rested(g, "p1")).toBe(4);
  });
  it("may play nobody", () => {
    const g = use(set({ hand: ["n:OP09-010", "m:OP09-012"] }));
    nobody(g);
    expect(hand(g, "p1")).toEqual(["m"]);
  });
  it("attacking with a DON!!, gains 2000 for the turn", () => {
    const g = set({ mine: ["n:OP09-010"], don: { active: 3, on: { n: 1 } } });
    strike(g, "n", FOE);
    settle(g);
    expect(pw(g, "n")).toBe(8000);
    untilTurn(g, 13);
    expect(pw(g, "n")).toBe(5000);
  });
  it("gains nothing without a DON!!", () => {
    const g = set({ mine: ["n:OP09-010"] });
    attack(g, "n", FOE);
    expect(pw(g, "n")).toBe(5000);
  });
  it("gains nothing when another card attacks", () => {
    const g = set({ mine: ["n:OP09-010"], don: { on: { n: 1 } } });
    attack(g, ME, FOE);
    expect(pw(g, "n")).toBe(6000);
  });
});

describe("OP09-012 Monster", () => {
  const pair = ["b:OP09-010", "n:OP09-012"];
  it("is trashed to save Bonk Punch from an effect", () => {
    const g = slain("b", { mine: pair });
    save(g);
    expect(board(g, "p1")).toEqual(["b"]);
    expect(trash(g, "p1")).toEqual(["n"]);
  });
  it("may let it go", () => {
    const g = slain("b", { mine: pair });
    refuseReplacement(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
  it("does not save another Character, or itself", () => {
    for (const id of ["n", "x"]) {
      const g = slain(id, { mine: [...pair, "x:FIX-001"] });
      noQuestion(g);
      expect(trash(g, "p1")).toEqual([id]);
    }
  });
  it("does not help in battle", () => {
    const g = set({ turn: "p2", mine: ["b:OP09-010!", "n:OP09-012"], theirs: ["big:OP05-044"] });
    strike(g, "big", "b");
    settle(g);
    expect(trash(g, "p1")).toEqual(["b"]);
  });
  it("does not help against a return to the hand", () => {
    const g = slain("b", { mine: pair, foeHand: [BOUNCE6] });
    expect(board(g, "p1")).toEqual(["n"]);
    expect(hand(g, "p1")).toHaveLength(1);
  });
  it("saves nobody of the opponent", () => {
    const g = set({ hand: [KO5], mine: ["n:OP09-012"], theirs: ["b:OP09-010"] });
    hitBy(g, "b");
    expect(trash(g, "p2")).toEqual(["b"]);
  });
});

describe("OP09-023 Adio", () => {
  const LIM = "OP09-022";
  it("sets three DON!! as active", () => {
    const g = use(set({ lead: LIM, hand: ["n:OP09-023"] }));
    mostDon(g);
    expect(dons3(g)).toEqual([4, 6, 10]);
  });
  it("can set fewer, or none", () => {
    const g = use(set({ lead: LIM, hand: ["n:OP09-023"] }));
    expect(offers(g)).toEqual(expect.arrayContaining(["don-1", "don-2"]));
    nobody(g);
    expect(active(g, "p1")).toBe(1);
  });
  it("sets none under another Leader", () => {
    const g = use(set({ hand: ["n:OP09-023"] }));
    noQuestion(g);
    expect(active(g, "p1")).toBe(1);
  });
  const hitMe = (t: Table = {}, target = ME) => {
    const g = set({ turn: "p2", mine: ["n:OP09-023", "m:FIX-001!"], theirs: ["x:FIX-001"], don: { active: 2 }, ...t });
    attack(g, FOE, target);
    return g;
  };
  it("on an attack, rests a DON!! for 2000 in that battle, under any Leader", () => {
    const g = hitMe();
    accept(g);
    expect(cardsOffered(g)).toEqual(["m", "n", ME]);
    pick(g, ME);
    expect(dons3(g)).toEqual([1, 1, 2]);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("only once in a turn", () => {
    const g = hitMe();
    accept(g);
    pick(g, ME);
    settle(g);
    attack(g, "x", ME);
    noQuestion(g);
  });
  it("can be kept for a later attack", () => {
    const g = hitMe();
    nobody(g);
    expect(active(g, "p1")).toBe(2);
    settle(g);
    attack(g, "x", ME);
    expect(offers(g)).toContain("apply");
  });
  it("cannot without an active DON!!, but can while Adio is rested", () => {
    noQuestion(hitMe({ don: { rested: 2 } }));
    expect(offers(hitMe({ mine: ["n:OP09-023!", "m:FIX-001!"] }))).toContain("apply");
  });
});

describe("OP09-046 Crocodile", () => {
  const all = ["guild:OP09-053", "works:ST38-002", "former:ST30-013", "six:OP12-069", "no:FIX-001", "ev:ST38-017", "green:OP09-025"];
  const croc = () => use(set({ hand: ["n:OP09-046", ...all] }));
  it("offers Characters of the Guild and of the Works, former ones too, of cost five at most", () => {
    expect(cardsOffered(croc())).toEqual(["former", "green", "guild", "works"]);
  });
  it("plays one of them for free", () => {
    const g = croc();
    pick(g, "works");
    finish(g);
    expect(board(g, "p1")).toEqual(["n", "works"]);
    expect(rested(g, "p1")).toBe(7);
  });
  it("may play nobody", () => {
    const g = croc();
    nobody(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
});

describe("OP09-070 Nami", () => {
  const nami = (don: Dons, mine = ["m:FIX-001"]) => use(set({ hand: ["n:OP09-070"], mine, don }));
  const payOne = (g: Game, pool = "return-don:active") => {
    accept(g);
    say(g, "return:1");
    say(g, pool);
  };
  it("returns one DON!! to give two rested ones to one card", () => {
    const g = nami({ active: 5, rested: 2 });
    payOne(g);
    take(g, "m");
    expect(given(g, "m")).toBe(2);
    expect(dons3(g)).toEqual([1, 3, 6]);
  });
  it("can give them to the Leader, or only one, or none", () => {
    const start = () => {
      const g = nami({ active: 5 });
      payOne(g);
      return g;
    };
    const a = start();
    take(a, ME);
    expect(leaderDon(a)).toBe(2);
    const b = start();
    take(b, `give:${ME}:1`);
    expect(leaderDon(b)).toBe(1);
    const c = start();
    nobody(c);
    expect(don(c)).toBe(4);
  });
  it("may return more than one", () => {
    const g = nami({ active: 5, rested: 2 });
    accept(g);
    take(g, "return:3");
    for (let i = 0; i < 3; i += 1) say(g, "return-don:rested");
    nobody(g);
    expect(dons3(g)).toEqual([2, 2, 4]);
  });
  it("may refuse", () => {
    const g = nami({ active: 5, rested: 2 });
    nobody(g);
    noQuestion(g);
    expect(don(g)).toBe(7);
  });
  it("gives only what is rested", () => {
    const g = nami({ active: 4 });
    accept(g);
    take(g, "return:3");
    for (let i = 0; i < 3; i += 1) say(g, "return-don:rested");
    expect(dons3(g)).toEqual([1, 0, 1]);
    finishYes(g);
    expect(leaderDon(g)).toBe(0);
    expect(active(g, "p1")).toBe(1);
  });
});

describe("OP09-109 Jaguar.D.Saul", () => {
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP09-109"] }), "n")).toBe(true);
  });
  it("comes from the Life under Nico Robin, of either kind", () => {
    for (const lead of ["OP09-062", "EB05-010"]) {
      const g = hit("OP09-109", { lead, don: { rested: 3 } });
      trigger(g);
      expect(cardsOnField(g)).toEqual(["OP09-109"]);
      expect(g.state.players.p1.board[0]!.rested).toBe(false);
    }
  });
  it("does not under another Leader", () => {
    const g = hit("OP09-109");
    if (canTrigger(g)) trigger(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP09-116 Never Underestimate the Power of Miracles!!", () => {
  it("gives 2000 to the Leader for the battle", () => {
    const g = threatened({ mine: ["m:FIX-001"], hand: ["n:OP09-116"] });
    counterEvent(g, "n");
    choose(g, ME);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("gives it to a Character, or to nobody", () => {
    const start = () => {
      const g = threatened({ mine: ["m:FIX-001!"], hand: ["n:OP09-116"] }, "m");
      counterEvent(g, "n");
      return g;
    };
    const a = start();
    choose(a, "m");
    expect(defense(a)).toBe(4000);
    const b = start();
    nobody(b);
    expect(defense(b)).toBe(2000);
  });
  const mine = ["four:ST35-001", "one:ST30-002", "five:OP13-081", "no:FIX-001", "ev:OP07-016"];
  it("from the Life plays a Revolutionary of cost four at most", () => {
    const g = hit("OP09-116", { hand: mine });
    expect(triggerTargets(g)).toEqual(["four", "one"]);
    triggerOn(g, "four");
    expect(board(g, "p1")).toEqual(["four"]);
    expect(active(g, "p1")).toBe(10);
  });
  it("from the Life may play nobody", () => {
    const g = hit("OP09-116", { hand: mine });
    trigger(g);
    nobody(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP10-016 Monet", () => {
  const monet = (t: Table = {}) => fire(set({ mine: ["n:OP10-016", "m:FIX-001"], theirs: ["x:FIX-002", "y:FIX-001"], don: { active: 3, rested: 3 }, ...t }));
  it("rests to give two DON!! and then take 1000 for the turn", () => {
    const g = monet();
    take(g, "m");
    expect(given(g, "m")).toBe(2);
    expect(dons3(g)).toEqual([3, 1, 6]);
    expect(cardsOffered(g)).toEqual(["x", "y"]);
    pick(g, "x");
    expect(pw(g, "x", "p2")).toBe(3000);
    expect(isTired(g, "n")).toBe(true);
    expect(canActivate(g, "n")).toBe(false);
    g.pass();
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("can give one, or none, and choose nobody", () => {
    const a = monet();
    take(a, `give:${ME}:1`);
    expect(leaderDon(a)).toBe(1);
    nobody(a);
    expect(pw(a, "x", "p2")).toBe(4000);
    const b = monet();
    nobody(b);
    expect(cardsOffered(b)).toEqual(["x", "y"]);
  });
  it("still weakens without a rested DON!!", () => {
    const g = monet({ don: { active: 3 } });
    if (!cardsOffered(g).includes("x")) nobody(g);
    pick(g, "x");
    expect(pw(g, "x", "p2")).toBe(3000);
    expect(active(g, "p1")).toBe(3);
  });
  it("still gives without an opposing Character", () => {
    const g = monet({ theirs: [] });
    take(g, ME);
    expect(leaderDon(g)).toBe(2);
    noQuestion(g);
  });
  it("cannot when rested", () => {
    expect(canActivate(set({ mine: ["n:OP10-016!"], don: { rested: 3 } }), "n")).toBe(false);
  });
});

describe("OP10-057 Leo", () => {
  const USOPP = "OP10-042";
  const seen = ["a:OP10-050", "same:OP10-057", "ev:OP05-094", "no:FIX-001", "b:OP10-054", "six:OP10-031"];
  const leo = (t: Table = {}) => use(set({ lead: USOPP, hand: ["n:OP10-057", "h:FIX-001"], top: seen, ...t }));
  const leaderTired = (g: Game) => g.state.players.p1.leaderRested;
  it("rests the Leader to take two Dressrosa cards, then trashes one", () => {
    const g = leo();
    accept(g);
    choose(g, ME);
    expect(leaderTired(g)).toBe(true);
    expect(cardsOffered(g)).toEqual(["a", "b", "ev"]);
    pick(g, "a");
    pick(g, "ev");
    order(g, 2, 1, 0);
    expect(cardsOffered(g)).toEqual(["a", "ev", "h"]);
    take(g, "h");
    expect(sorted(hand(g, "p1"))).toEqual(["a", "ev"]);
    expect(bottom(g, 3)).toEqual(["b", "no", "same"]);
    expect(trash(g, "p1")).toEqual(["h"]);
  });
  it("can rest a Stage instead, of any type", () => {
    const g = leo({ stage: "OP05-117" });
    accept(g);
    expect(cardsOffered(g)).toEqual([ME, "stage"].sort());
    take(g, "stage");
    expect(leaderTired(g)).toBe(false);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(cardsOffered(g)).toEqual(["a", "b", "ev"]);
  });
  it("must trash even when nothing was taken", () => {
    const g = leo();
    accept(g);
    choose(g, ME);
    nobody(g);
    if (offers(g)[0]?.startsWith("order:")) take(g, offers(g)[0]!);
    choose(g, "h");
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "b", "ev", "no", "same"]);
  });
  it("may refuse, and then trashes nothing", () => {
    const g = leo();
    nobody(g);
    noQuestion(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(leaderTired(g)).toBe(false);
  });
  it("cannot with a rested Leader and no Stage", () => {
    noQuestion(leo({ tired: true }));
  });
  it("does nothing under another Leader", () => {
    const g = leo({ lead: undefined });
    accept(g);
    choose(g, ME);
    noQuestion(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(deck(g, "p1")[0]).toBe("a");
  });
});

describe("OP10-076 Baby 5", () => {
  const baby = (t: Table = {}) => use(set({ lead: "OP10-003", hand: ["n:OP10-076", "h:FIX-001", "i:FIX-002"], don: { active: 5 }, ...t }));
  it("trashes a card to add an active DON!!", () => {
    const g = baby();
    accept(g);
    expect(cardsOffered(g)).toEqual(["h", "i"]);
    take(g, "i");
    mostDon(g);
    expect(trash(g, "p1")).toEqual(["i"]);
    expect(dons3(g)).toEqual([3, 3, 6]);
  });
  it("may refuse", () => {
    const g = baby();
    nobody(g);
    expect(don(g)).toBe(5);
    expect(hand(g, "p1")).toEqual(["h", "i"]);
  });
  it("cannot with an empty hand", () => {
    const g = baby({ hand: ["n:OP10-076"] });
    noQuestion(g);
    expect(don(g)).toBe(5);
  });
  it("adds nothing under another Leader", () => {
    const g = baby({ lead: undefined });
    accept(g);
    choose(g, "h");
    finishYes(g);
    expect(don(g)).toBe(5);
    expect(trash(g, "p1")).toEqual(["h"]);
  });
});

describe("OP10-095 Roronoa Zoro", () => {
  const zoro = (t: Table = {}) => use(set({ lead: "OP10-042", hand: ["n:OP10-095"], theirs: ["four:OP07-027", "five:OP12-023"], ...t }));
  it("rests the Leader to K.O. a cost of four at most, then trashes two of the deck", () => {
    const g = zoro();
    accept(g);
    choose(g, ME);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(cardsOffered(g)).toEqual(["four"]);
    pick(g, "four");
    expect(trash(g, "p2")).toEqual(["four"]);
    expect(sorted(trash(g, "p1"))).toEqual([top(1), top(2)]);
  });
  it("can rest a Dressrosa Stage, under any Leader", () => {
    const g = zoro({ lead: undefined, stage: "OP04-096" });
    accept(g);
    choose(g, "stage");
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(g.state.players.p1.leaderRested).toBe(false);
    expect(cardsOffered(g)).toEqual(["four"]);
  });
  it("trashes two even when it K.O.s nobody", () => {
    const g = zoro();
    accept(g);
    choose(g, ME);
    nobody(g);
    expect(board(g, "p2")).toHaveLength(2);
    expect(trash(g, "p1")).toHaveLength(2);
    const h = zoro({ theirs: [] });
    accept(h);
    choose(h, ME);
    expect(trash(h, "p1")).toHaveLength(2);
  });
  it("may refuse, and then trashes nothing", () => {
    const g = zoro();
    nobody(g);
    noQuestion(g);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("cannot be paid with cards of another type, or rested ones", () => {
    for (const t of [{ lead: undefined, stage: "OP05-117" }, { tired: true }]) {
      const g = zoro(t);
      noQuestion(g);
      expect(trash(g, "p1")).toEqual([]);
    }
  });
});

describe("OP11-081 Cognac Mama-Mash", () => {
  const mash = (guess: number, t: Table = {}) => {
    const g = use(set({ hand: ["n:OP11-081"], theirs: ["one:FIX-001", "eight:OP05-044", "ten:P-041"], ...t }));
    take(g, `cost-${guess}`);
    return g;
  };
  it("K.O.s a base cost of eight at most when the guess is right", () => {
    const g = mash(1);
    expect(cardsOffered(g)).toEqual(["eight", "one"]);
    pick(g, "eight");
    expect(trash(g, "p2")).toEqual(["eight"]);
    expect(deck(g, "p2")[0]).toBe("p2-deck-1");
    expect(deckSize(g, "p2")).toBe(20);
  });
  it("may K.O. nobody", () => {
    const g = mash(1);
    nobody(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing when the guess is wrong", () => {
    const g = mash(2);
    noQuestion(g);
    expect(board(g, "p2")).toHaveLength(3);
    expect(deck(g, "p2")[0]).toBe("p2-deck-1");
  });
  it("reads the base cost, not the current one", () => {
    const g = mash(1, { foe: "OP09-061", foeDon: { active: 5, leader: 1 } });
    expect(costOf(g, "eight")).toBe(9);
    expect(cardsOffered(g)).toEqual(["eight", "one"]);
  });
  it("from the Life adds an active DON!!, or none", () => {
    const g = hit("OP11-081", { don: { active: 4 } });
    trigger(g);
    mostDon(g);
    expect(dons3(g)).toEqual([5, 0, 5]);
  });
});

const SHIRA = "OP11-022";

describe("OP11-103 Long-Jaw Neptunian", () => {
  const t: Table = { lead: SHIRA, mine: ["n:OP11-103"], theirs: ["three:OP05-012", "four:OP07-027"], life: up() };
  it("rests and turns the top Life card face-down to K.O. a cost of three at most", () => {
    const g = fire(set(t));
    choose(g, "a");
    expect(cardsOffered(g)).toEqual(["three"]);
    pick(g, "three");
    expect(trash(g, "p2")).toEqual(["three"]);
    expect(isTired(g, "n")).toBe(true);
    expect(isUp(g, "a")).toBe(false);
  });
  it("may K.O. nobody", () => {
    const g = fire(set(t));
    choose(g, "a");
    nobody(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("cannot when the top card is face-down, or there is no Life", () => {
    expect(canActivate(set({ ...t, life: ["a:FIX-001", "b:FIX-001^"] }), "n")).toBe(false);
    expect(canActivate(set({ ...t, life: 0 }), "n")).toBe(false);
  });
  it("cannot when rested, or under another Leader", () => {
    expect(canActivate(set({ ...t, mine: ["n:OP11-103!"] }), "n")).toBe(false);
    expect(canActivate(set({ ...t, lead: undefined }), "n")).toBe(false);
  });
});

describe("OP11-108 Neptune", () => {
  const nep = (t: Table = {}) => use(set({ lead: SHIRA, hand: ["n:OP11-108", "h:FIX-001"], life: up(), ...t }));
  it("turns the top Life card face-down to draw two and trash one", () => {
    const g = nep();
    accept(g);
    choose(g, "a");
    expect(isUp(g, "a")).toBe(false);
    expect(cardsOffered(g)).toEqual(["h", top(1), top(2)]);
    take(g, top(1));
    expect(hand(g, "p1")).toEqual(["h", top(2)]);
    expect(trash(g, "p1")).toEqual([top(1)]);
  });
  it("may refuse", () => {
    const g = nep();
    nobody(g);
    noQuestion(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(isUp(g, "a")).toBe(true);
  });
  it("cannot when the top card is face-down, or under another Leader", () => {
    for (const t of [{ life: ["a:FIX-001", "b:FIX-001^"] }, { lead: undefined }]) {
      const g = nep(t);
      noQuestion(g);
      expect(hand(g, "p1")).toEqual(["h"]);
    }
  });
});

describe("OP11-112 Megalo", () => {
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP11-112"] }), "n")).toBe(true);
  });
  it("has 6000 in the opponent's turn under Shirahoshi", () => {
    const g = set({ turn: "p2", lead: SHIRA, mine: ["n:OP11-112"] });
    expect(pw(g, "n")).toBe(6000);
    attack(g, FOE, ME);
    block(g, "n");
    settle(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
  it("has 2000 in its own turn, or under another Leader", () => {
    expect(pw(set({ lead: SHIRA, mine: ["n:OP11-112"] }), "n")).toBe(2000);
    expect(pw(set({ turn: "p2", mine: ["n:OP11-112"] }), "n")).toBe(2000);
  });
});

describe("OP11-118 Monkey.D.Luffy", () => {
  const luffy = (t: Table = {}) => {
    const g = set({ mine: ["n:OP11-118*", "own:FIX-001"], theirs: ["four:OP07-027", "five:OP12-023"], hand: ["h:FIX-002"], don: { active: 2, rested: 3 }, ...t });
    attack(g, "n", FOE);
    return g;
  };
  it("attacks in the turn it comes, and trashes a card to return a cost of four at most, of either side", () => {
    const g = luffy();
    accept(g);
    choose(g, "h");
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(cardsOffered(g)).toEqual(["four", "own"]);
    pick(g, "four");
    expect(cardsInHand(g, "p2")).toEqual(["OP07-027"]);
    take(g, ME);
    expect(leaderDon(g)).toBe(1);
    expect(dons3(g)).toEqual([2, 2, 5]);
  });
  it("can return an own Character to its owner", () => {
    const g = luffy();
    accept(g);
    choose(g, "h", "own");
    expect(cardsInHand(g, "p1")).toEqual(["FIX-001"]);
  });
  it("still gives a DON!! after returning nobody, or gives none", () => {
    const g = luffy();
    accept(g);
    choose(g, "h");
    nobody(g);
    expect(cardsOffered(g)).toEqual(["n", "own", ME]);
    nobody(g);
    expect(dons3(g)).toEqual([2, 3, 5]);
    expect(g.state.activeAttack).toBeTruthy();
  });
  it("may refuse, and then nothing follows", () => {
    const g = luffy();
    nobody(g);
    noQuestion(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(rested(g, "p1")).toBe(3);
  });
  it("cannot with an empty hand", () => {
    const g = luffy({ hand: [] });
    noQuestion(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
});

describe("OP12-003 Crocus", () => {
  const mine = ["e1:OP09-116", "e2:OP09-116", "low:EB01-005", "high:OP05-012", "purple:OP13-061"];
  const crocus = (t: Table = {}) => slain("n", { mine: ["n:OP12-003"], hand: mine, ...t });
  it("K.O.'d, reveals two Events, even alike, to play a red Character of 3000 at most", () => {
    const g = crocus();
    accept(g);
    choose(g, "e1", "e2");
    expect(cardsOffered(g)).toEqual(["low"]);
    pick(g, "low");
    expect(board(g, "p1")).toEqual(["low"]);
    expect(sorted(hand(g, "p1"))).toEqual(["e1", "e2", "high", "purple"]);
  });
  it("may play nobody, or refuse", () => {
    const a = crocus();
    accept(a);
    choose(a, "e1", "e2");
    nobody(a);
    expect(hand(a, "p1")).toHaveLength(5);
    const b = crocus();
    nobody(b);
    noQuestion(b);
    expect(board(b, "p1")).toEqual([]);
  });
  it("cannot with one Event", () => {
    noQuestion(crocus({ hand: ["e1:OP09-116", "low:EB01-005"] }));
  });
  it("works in a lost battle, not on a return to the hand", () => {
    const g = set({ turn: "p2", mine: ["n:OP12-003!"], hand: mine });
    strike(g, FOE, "n");
    expect(offers(g)).toContain("apply");
    noQuestion(crocus({ foeHand: [BOUNCE6] }));
  });
});

describe("OP12-004 Kouzuki Oden", () => {
  const oden = (t: Table = {}) => set({ mine: ["n:OP12-004"], hand: ["e1:OP09-116", "e2:OP09-116", "h:FIX-001"], ...t });
  it("reveals two Events, even alike, to gain 2000 for the turn", () => {
    const g = fire(oden());
    choose(g, "e1", "e2");
    expect(pw(g, "n")).toBe(5000);
    expect(hand(g, "p1")).toHaveLength(3);
    g.pass();
    expect(pw(g, "n")).toBe(3000);
  });
  it("once per turn, and again in the next", () => {
    const g = fire(oden());
    choose(g, "e1", "e2");
    expect(canActivate(g, "n")).toBe(false);
    untilTurn(g, 13);
    expect(canActivate(g, "n")).toBe(true);
  });
  it("does not rest him, and works while rested", () => {
    const g = fire(oden());
    choose(g, "e1", "e2");
    expect(isTired(g, "n")).toBe(false);
    expect(canActivate(oden({ mine: ["n:OP12-004!"] }), "n")).toBe(true);
  });
  it("cannot with one Event", () => {
    expect(canActivate(oden({ hand: ["e1:OP09-116", "h:FIX-001"] }), "n")).toBe(false);
  });
});

describe("OP12-007 Shanks", () => {
  const shanks = (mine: string[]) => use(set({ mine, hand: ["n:OP12-007"] }));
  const crew = ["now:OP09-005*", "former:EB01-041*", "same:OP12-007*", "no:FIX-001*"];
  it("lets one of the Roger crew, former or not, attack at once", () => {
    const g = shanks(crew);
    expect(cardsOffered(g)).toEqual(["former", "now"]);
    pick(g, "former");
    expect(["now", "former", "same", "no", "n"].filter((id) => canAttack(g, id, FOE))).toEqual(["former"]);
  });
  it("may choose nobody", () => {
    const g = shanks(crew);
    nobody(g);
    expect(canAttack(g, "now")).toBe(false);
  });
  it("cannot choose itself", () => {
    const g = shanks([]);
    noQuestion(g);
    expect(canAttack(g, "n")).toBe(false);
  });
});

describe("OP12-013 Hatchan", () => {
  const t: Table = { mine: ["n:OP12-013", "m:FIX-001"], hand: ["e1:OP09-116", "e2:OP09-116"], don: { active: 2, rested: 3 } };
  const hatchan = () => {
    const g = fire(set(t));
    choose(g, "e1", "e2");
    return g;
  };
  it("rests and reveals two Events, even alike, to give two DON!!", () => {
    const g = hatchan();
    take(g, "m");
    expect(given(g, "m")).toBe(2);
    expect(dons3(g)).toEqual([2, 1, 5]);
    expect(isTired(g, "n")).toBe(true);
    expect(hand(g, "p1")).toEqual(["e1", "e2"]);
  });
  it("can give one, or none", () => {
    const a = hatchan();
    take(a, `give:${ME}:1`);
    expect(leaderDon(a)).toBe(1);
    noQuestion(a);
    const b = hatchan();
    nobody(b);
    expect(rested(b, "p1")).toBe(3);
  });
  it("can be rested when no DON!! is rested, for nothing", () => {
    expect(canActivate(set({ ...t, don: { active: 5 } }), "n")).toBe(true);
  });
  it("cannot with one Event, or rested", () => {
    expect(canActivate(set({ ...t, hand: ["e1:OP09-116", "h:FIX-001"] }), "n")).toBe(false);
    expect(canActivate(set({ ...t, mine: ["n:OP12-013!"] }), "n")).toBe(false);
  });
});

describe("OP12-050 Jaguar.D.Saul", () => {
  it("blocks, unless rested", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP12-050"] }), "n")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP12-050!"] }), "n")).toBe(false);
  });
});

describe("OP12-053 Borsalino", () => {
  const NAVY = "OP05-041";
  const t: Table = { mine: ["n:OP12-053", "m:FIX-001"], hand: ["h:FIX-001", "i:FIX-002"] };
  it("stays when a card is trashed, against a K.O. or a return", () => {
    for (const foeHand of [[KO5], [BOUNCE6]]) {
      const g = slain("n", { ...t, foeHand });
      save(g);
      choose(g, "i");
      expect(board(g, "p1")).toEqual(["n", "m"]);
      expect(trash(g, "p1")).toEqual(["i"]);
      expect(hand(g, "p1")).toEqual(["h"]);
    }
  });
  it("may let it happen", () => {
    const g = slain("n", t);
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(hand(g, "p1")).toEqual(["h", "i"]);
  });
  it("only once in a turn", () => {
    const g = slain("n", { ...t, foeHand: [KO5, "again:OP09-058"] });
    save(g);
    choose(g, "h");
    play(g, "again");
    accept(g);
    choose(g, "n");
    noQuestion(g);
    expect(board(g, "p1")).toEqual(["m"]);
  });
  it("cannot with an empty hand, and does not save others", () => {
    expect(board(slain("n", { ...t, hand: [] }), "p1")).toEqual(["m"]);
    expect(board(slain("m", t), "p1")).toEqual(["n"]);
  });
  it("does not stay in a lost battle, or against an own effect", () => {
    const g = set({ turn: "p2", ...t, mine: ["n:OP12-053!"], theirs: ["big:OP05-044"] });
    strike(g, "big", "n");
    settle(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    const o = set({ mine: ["n:OP12-053", "l:OP11-118"], hand: ["h:FIX-001", "i:FIX-002"] });
    attack(o, "l", FOE);
    accept(o);
    choose(o, "h", "n");
    expect(mayReplace(o)).toBe(false);
    expect(board(o, "p1")).toEqual(["l"]);
  });
  it("lets the Leader Kuzan draw for the card trashed", () => {
    const g = slain("n", { ...t, lead: "OP12-040" });
    save(g);
    choose(g, "h");
    finishYes(g);
    expect(hand(g, "p1")).toEqual(["i", top()]);
  });
  it("in the opponent's turn blocks with 6000 under a Navy Leader only", () => {
    const g = set({ turn: "p2", lead: NAVY, mine: ["n:OP12-053"] });
    expect(pw(g, "n")).toBe(6000);
    expect(blocksFor(g, "n")).toBe(true);
    const o = set({ turn: "p2", mine: ["n:OP12-053"] });
    expect(pw(o, "n")).toBe(5000);
    expect(blocksFor(o, "n")).toBe(false);
    expect(pw(set({ lead: NAVY, mine: ["n:OP12-053"] }), "n")).toBe(5000);
  });
});

const SANJI = "OP12-041";

describe("OP12-062 Vinsmoke Sora", () => {
  const sora = (mineDon: number, foe: number, t: Table = {}) => use(set({ lead: SANJI, hand: ["n:OP12-062"], don: { active: mineDon }, foeDon: { active: foe }, ...t }));
  it("with as many DON!! as the opponent or fewer, adds a rested one and draws", () => {
    for (const foe of [5, 7]) {
      const g = sora(5, foe);
      mostDon(g);
      expect(dons3(g)).toEqual([4, 2, 6]);
      expect(hand(g, "p1")).toEqual([top()]);
    }
  });
  it("still draws when no DON!! is taken, or none is left", () => {
    const g = sora(5, 5);
    nobody(g);
    expect(don(g)).toBe(5);
    expect(hand(g, "p1")).toEqual([top()]);
    const full = sora(10, 10);
    finishYes(full);
    expect(hand(full, "p1")).toEqual([top()]);
  });
  it("does neither with one DON!! more, or under another Leader", () => {
    for (const g of [sora(6, 5), sora(5, 5, { lead: undefined })]) {
      noQuestion(g);
      expect(hand(g, "p1")).toEqual([]);
      expect(rested(g, "p1")).toBe(1);
    }
  });
  it("works under the other Sanji too", () => {
    const g = sora(5, 5, { lead: "PRB01-001" });
    mostDon(g);
    expect(don(g)).toBe(6);
  });
});

describe("OP12-066 Carne", () => {
  const events = (n: number) => same(n, "e", "OP09-116");
  it("blocks with four Events in the trash", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP12-066"], trash: events(4) }), "n")).toBe(true);
  });
  it("does not with three, whatever else is there", () => {
    const g = set({ turn: "p2", mine: ["n:OP12-066"], trash: [...events(3), "x:FIX-001", "s:OP05-117"], foeTrash: ["f:OP09-116"] });
    expect(blocksFor(g, "n")).toBe(false);
  });
});

describe("OP12-074 Patty", () => {
  const patty = (t: Table = {}) => use(set({ lead: SANJI, hand: ["n:OP12-074", "e:OP05-076", "f:OP09-116", "h:FIX-001"], don: { active: 5 }, ...t }));
  it("trashes an Event to add an active DON!!", () => {
    const g = patty();
    accept(g);
    expect(cardsOffered(g)).toEqual(["e", "f"]);
    take(g, "f");
    mostDon(g);
    expect(trash(g, "p1")).toEqual(["f"]);
    expect(dons3(g)).toEqual([3, 3, 6]);
  });
  it("may refuse", () => {
    const g = patty();
    nobody(g);
    expect(don(g)).toBe(5);
    expect(hand(g, "p1")).toHaveLength(3);
  });
  it("cannot without an Event", () => {
    const g = patty({ hand: ["n:OP12-074", "h:FIX-001", "s:OP05-117"] });
    noQuestion(g);
    expect(don(g)).toBe(5);
  });
  it("adds nothing under another Leader", () => {
    const g = patty({ lead: undefined });
    accept(g);
    choose(g, "e");
    finishYes(g);
    expect(don(g)).toBe(5);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
});

describe("OP12-104 Sentomaru", () => {
  const t: Table = { mine: ["m:FIX-001"], theirs: ["four:OP07-027", "five:OP12-023", "one:FIX-001"] };
  it("from the Life K.O.s an opposing cost of four at most", () => {
    const g = hit("OP12-104", t);
    expect(triggerTargets(g)).toEqual(["four", "one"]);
    triggerOn(g, "four");
    expect(trash(g, "p2")).toEqual(["four"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
  it("may K.O. nobody", () => {
    const g = hit("OP12-104", t);
    trigger(g);
    nobody(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing when played", () => {
    const g = use(set({ ...t, hand: ["n:OP12-104"] }));
    noQuestion(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("OP12-118 Jewelry Bonney", () => {
  // Playing her rests five DON!!: the other rested cards are counted on top of these.
  const bonney = (t: Table = {}) => use(set({ hand: ["n:OP12-118", "h:FIX-001"], mine: ["a:FIX-001!", "b:FIX-001!", "c:FIX-001!"], don: { active: 6 }, ...t }));
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP12-118"] }), "n")).toBe(true);
  });
  it("with eight rested cards draws two, trashes one and sets a DON!! as active", () => {
    const g = bonney();
    expect(cardsOffered(g)).toEqual(["h", top(1), top(2)]);
    take(g, "h");
    mostDon(g);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(dons3(g)).toEqual([2, 4, 6]);
  });
  it("may leave the DON!! rested", () => {
    const g = bonney();
    take(g, "h");
    nobody(g);
    expect(dons3(g)).toEqual([1, 5, 6]);
  });
  it("counts the Leader and the Stage", () => {
    const g = set({ hand: ["n:OP12-118", "h:FIX-001"], tired: true, stage: "OP08-039", mine: [], don: { active: 5, rested: 1 } });
    fire(g, "stage");
    play(g, "n");
    expect(cardsOffered(g)).toEqual(["h", top(1), top(2)]);
  });
  it("with seven does nothing at all, whatever the opponent has rested", () => {
    const g = bonney({ mine: ["a:FIX-001!", "b:FIX-001!", "c:FIX-001"], theirs: ["x:FIX-001!", "y:FIX-001!"] });
    noQuestion(g);
    expect(hand(g, "p1")).toEqual(["h"]);
    expect(dons3(g)).toEqual([1, 5, 6]);
  });
});

describe("OP13-024 Gordon", () => {
  const gordon = (t: Table = {}) => use(set({ hand: ["n:OP13-024", "film:ST16-001", "music:ST11-003", "no:FIX-002"], don: { active: 3, rested: 3 }, ...t }));
  it("reveals a card of either type; two DON!! are set as active when the turn ends", () => {
    const g = gordon();
    accept(g);
    expect(cardsOffered(g)).toEqual(["film", "music"]);
    take(g, "music");
    expect(dons3(g)).toEqual([2, 4, 6]);
    expect(hand(g, "p1")).toHaveLength(3);
    g.pass();
    mostDon(g);
    expect(dons3(g)).toEqual([4, 2, 6]);
    expect(g.state.turnPlayerId).toBe("p2");
  });
  it("can set one or none then", () => {
    const g = gordon();
    accept(g);
    take(g, "film");
    g.pass();
    expect(offers(g)).toContain("don-1");
    nobody(g);
    expect(dons3(g)).toEqual([2, 4, 6]);
  });
  it("may refuse", () => {
    const g = gordon();
    nobody(g);
    g.pass();
    noQuestion(g);
    expect(dons3(g)).toEqual([2, 4, 6]);
  });
  it("cannot without such a card", () => {
    const g = gordon({ hand: ["n:OP13-024", "no:FIX-002"] });
    noQuestion(g);
    g.pass();
    expect(active(g, "p1")).toBe(2);
  });
});

describe("OP13-052 Boa Marigold", () => {
  const mine = ["six:EB03-026", "two:OP12-014", "seven:OP16-032", "no:FIX-001", "sis:OP13-052"];
  const mari = (t: Table = {}) => use(set({ lead: "OP07-038", hand: ["n:OP13-052", ...mine], ...t }));
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP13-052"] }), "n")).toBe(true);
  });
  it("plays a Hancock of cost six at most, of any colour", () => {
    const g = mari();
    expect(cardsOffered(g)).toEqual(["six", "two"]);
    pick(g, "six");
    finish(g);
    expect(board(g, "p1")).toEqual(["n", "six"]);
    expect(rested(g, "p1")).toBe(5);
  });
  it("may play nobody", () => {
    const g = mari();
    nobody(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
  it("does nothing under another Leader", () => {
    noQuestion(mari({ lead: undefined }));
  });
});

describe("OP13-062 Crocus", () => {
  const crocus = (t: Table) => use(set({ hand: ["n:OP13-062"], ...t }));
  it("adds an active DON!! when one is given to the Leader or to a Character", () => {
    for (const d of [{ active: 6, leader: 1 }, { active: 6, on: { m: 1 } }]) {
      const g = crocus({ mine: ["m:FIX-001"], don: d });
      mostDon(g);
      expect(dons3(g)).toEqual([2, 5, 8]);
    }
  });
  it("may add none", () => {
    const g = crocus({ don: { active: 6, leader: 1 } });
    nobody(g);
    expect(don(g)).toBe(7);
  });
  it("adds none when no own DON!! is given", () => {
    const g = crocus({ don: { active: 6 }, foeDon: { active: 6, leader: 1 } });
    noQuestion(g);
    expect(don(g)).toBe(6);
  });
  it("attacking, returns an opposing Character of 3000 base power at most", () => {
    const g = set({ mine: ["n:OP13-062", "m:FIX-001"], theirs: ["three:EB01-005", "four:FIX-002"] });
    attack(g, "n", FOE);
    expect(cardsOffered(g)).toEqual(["three"]);
    pick(g, "three");
    expect(cardsInHand(g, "p2")).toEqual(["EB01-005"]);
  });
  it("may return nobody", () => {
    const g = set({ mine: ["n:OP13-062"], theirs: ["three:EB01-005"] });
    attack(g, "n", FOE);
    nobody(g);
    expect(board(g, "p2")).toEqual(["three"]);
  });
  it("reads the base power, not the current one", () => {
    const g = set({ mine: ["n:OP13-062"], hand: ["k:OP15-021"], theirs: ["three:EB01-005", "four:FIX-002"] });
    play(g, "k");
    pick(g, "four");
    expect(pw(g, "four", "p2")).toBe(1000);
    attack(g, "n", FOE);
    expect(cardsOffered(g)).toEqual(["three"]);
  });
});

describe("OP13-064 Gol.D.Roger", () => {
  const ROGER = "r:OP13-064";
  const payThree = (g: Game) => {
    accept(g);
    for (let i = 0; i < 3; i += 1) say(g, offers(g).find((o) => o.startsWith("return-don")) ?? "");
  };
  const roger = (t: Table = {}) => use(set({ lead: "OP05-041", hand: [ROGER], mine: ["m:FIX-002"], theirs: ["x:FIX-002", "y:P-041"], foeHand: ["new:FIX-002"], ...t }), "r");
  it("returns three DON!! to strengthen the Leader and weaken every opposing Character", () => {
    const g = roger();
    payThree(g);
    expect(don(g)).toBe(7);
    expect(pw(g, ME)).toBe(7000);
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([2000, 10000]);
    expect(pw(g, "m")).toBe(4000);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("lasts for the opponent's next turn only, and not for a Character that comes later", () => {
    const g = roger();
    payThree(g);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(7000);
    expect(pw(g, "x", "p2")).toBe(2000);
    play(g, "new");
    expect(pw(g, "new", "p2")).toBe(4000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
    expect(pw(g, "x", "p2")).toBe(4000);
  });
  it("may refuse", () => {
    const g = roger();
    nobody(g);
    noQuestion(g);
    expect(don(g)).toBe(10);
    expect(pw(g, ME)).toBe(5000);
  });
  it("silences the Leader, and only the own one", () => {
    const t: Table = { lead: "OP05-041", hand: ["h:FIX-001"] };
    expect(canActivate(set(t), ME)).toBe(true);
    expect(canActivate(set({ ...t, mine: [ROGER] }), ME)).toBe(false);
    expect(canActivate(set({ turn: "p2", foe: "OP05-041", foeHand: ["h:FIX-001"], mine: [ROGER] }), FOE)).toBe(true);
  });
  it("silences own Characters outside the Roger crew", () => {
    const g = set({ turn: "p2", mine: [ROGER, "p:OP08-030", "o:OP13-063"], theirs: ["q:OP08-030"] });
    attack(g, FOE, ME);
    expect([canBlock(g, "p"), canBlock(g, "o")]).toEqual([false, true]);
    const h = set({ theirs: [ROGER.replace("r", "s")], mine: ["w:OP08-032"], lead: MINK, don: { rested: 2 } });
    expect(canActivate(h, "w")).toBe(true);
  });
  it("silences what a Character does when it is played", () => {
    const g = use(set({ mine: [ROGER], hand: ["n:OP08-034"], top: ["a:OP08-027"] }));
    noQuestion(g);
    expect(deck(g, "p1")[0]).toBe("a");
  });
  it("silences what a Character does when it is K.O.'d, by an effect or in battle", () => {
    const k = slain("p", { mine: [ROGER, "p:PRB02-008"] });
    const b = set({ turn: "p2", mine: [ROGER, "p:PRB02-008!"], theirs: ["big:OP05-044"] });
    strike(b, "big", "p");
    for (const g of [k, b]) {
      expect(trash(g, "p1")).toEqual(["p"]);
      expect(hand(g, "p1")).toEqual([]);
    }
  });
  it("frees a Leader from its own ban on attacking", () => {
    expect(canAttack(set({ lead: SHIRA }), ME)).toBe(false);
    expect(canAttack(set({ lead: SHIRA, mine: [ROGER] }), ME)).toBe(true);
  });
  it("lets the crew work, former members too", () => {
    const g = set({ mine: [ROGER, "n:OP12-004", "f:OP12-003"], hand: ["e1:OP09-116", "e2:OP09-116"] });
    expect(canActivate(g, "n")).toBe(true);
    const k = slain("f", { mine: [ROGER, "f:OP12-003"], hand: ["e1:OP09-116", "e2:OP09-116"] });
    expect(offers(k)).toContain("apply");
  });
});

describe("OP13-097 The World's Equilibrium Cannot Be Maintained Forever", () => {
  const foes = ["six:OP05-065", "seven:EB05-026", "one:FIX-001"];
  const cast = (t: Table = {}) => {
    const g = use(set({ hand: ["n:OP13-097"], mine: ["m:OP13-085"], theirs: foes, foeStage: "OP05-117", ...t }));
    accept(g);
    return g;
  };
  it("rests five DON!! to K.O. a base cost of six at most, not a Stage", () => {
    const g = cast();
    expect(rested(g, "p1")).toBe(6);
    expect(cardsOffered(g)).toEqual(["one", "six"]);
    pick(g, "six");
    expect(trash(g, "p2")).toEqual(["six"]);
  });
  it("may refuse, or K.O. nobody", () => {
    const g = use(set({ hand: ["n:OP13-097"], mine: ["m:OP13-085"], theirs: foes }));
    nobody(g);
    noQuestion(g);
    expect(rested(g, "p1")).toBe(1);
    const h = cast();
    nobody(h);
    expect(board(h, "p2")).toHaveLength(3);
  });
  it("reads the base cost, not the current one", () => {
    const g = cast({ mine: ["m:OP05-084"] });
    expect(costOf(g, "seven")).toBe(3);
    expect(cardsOffered(g)).toEqual(["one", "six"]);
  });
  it("K.O.s nobody with another type on the field, or with no Character", () => {
    for (const mine of [["m:OP13-085", "x:FIX-001"], []]) {
      const g = cast({ mine });
      noQuestion(g);
      expect(board(g, "p2")).toHaveLength(3);
    }
  });
  it("needs five active DON!! besides its cost", () => {
    const has5 = cast({ don: { active: 6 } });
    expect(cardsOffered(has5)).toEqual(["one", "six"]);
    const g = set({ hand: ["n:OP13-097"], mine: ["m:OP13-085"], theirs: foes, don: { active: 5 } });
    if (canPlay(g, "n")) play(g, "n");
    noQuestion(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("as a Counter gives 3000 to the Leader for the battle", () => {
    const g = threatened({ hand: ["n:OP13-097"] });
    counterEvent(g, "n");
    noQuestion(g);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
    const c = threatened({ mine: ["m:FIX-001!"], hand: ["n:OP13-097"] }, "m");
    if (canCounter(c, "n")) counterEvent(c, "n");
    expect(defense(c)).toBe(2000);
  });
});

describe("OP13-110 Stussy", () => {
  const mine = ["five:ST29-013", "one:OP08-104", "six:ST29-005", "plain:FIX-001", "ev:OP09-116"];
  const stussy = (t: Table = {}) => use(set({ lead: "ST29-001", hand: ["n:OP13-110", ...mine], ...t }));
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: ["n:OP13-110"] }), "n")).toBe(true);
  });
  it("plays a Character with a [Trigger] of cost five at most, of any type", () => {
    const g = stussy();
    expect(cardsOffered(g)).toEqual(["five", "one"]);
    pick(g, "five");
    expect(board(g, "p1")).toEqual(["n", "five"]);
    expect(rested(g, "p1")).toBe(7);
  });
  it("may play nobody", () => {
    const g = stussy();
    nobody(g);
    expect(board(g, "p1")).toEqual(["n"]);
  });
  it("does nothing under another Leader", () => {
    noQuestion(stussy({ lead: undefined }));
  });
});
