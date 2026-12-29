// Referee tests, group G16: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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

const events = (n: number) => Array.from({ length: n }, (_, i) => `ev${i}:OP18-115`);
/** The cards on offer among the looked ones or in a list, without the words that decline. */
const cardsOffered = (g: Game) => tails(g).filter((o) => o !== "done" && o !== "skip");
const bottom = (g: Game, n: number) => deck(g, "p1").slice(-n);
/** p1 plays the hand card "e" and goes as far as the first question. */
const use = (t: Table) => {
  const g = set(t);
  play(g, "e");
  return g;
};
/** p2's turn: p2 plays "ko" on `target`. */
const removed = (target: string, by: string, t: Table) => {
  const g = set({ ...t, turn: "p2", foeHand: [by, ...(t.foeHand ?? [])] });
  hitBy(g, target);
  return g;
};

describe("OP10-078 I Do Not Forgive Those Who Laugh at My Family!!!", () => {
  const N = "OP10-078";
  const top4 = ["a:OP05-035", "b:FIX-001", `c:${N}`, "d:OP05-035"];
  it("[Main] offers the family's cards among three, except its own name", () => {
    const g = use({ hand: [`e:${N}`], top: top4 });
    expect(cardsOffered(g)).toEqual(["a"]);
    pick(g, "a");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(bottom(g, 2)).toEqual(["c", "b"]);
  });
  it("takes an Event or a card of two types too", () => {
    const g = use({ hand: [`e:${N}`], top: ["a:OP10-079", "b:OP12-064", "c:FIX-001"] });
    expect(cardsOffered(g)).toEqual(["a", "b"]);
  });
  it("may take nothing: the three go to the bottom", () => {
    const g = use({ hand: [`e:${N}`], top: top4 });
    decline(g);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([[], "d"]);
    expect(sorted(bottom(g, 3))).toEqual(["a", "b", "c"]);
  });
  it("[Counter] does the same, for one DON!!, and gives no power", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], top: top4, don: { active: 1 } });
    attackOn(g);
    counterEvent(g, "e");
    pick(g, "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect([defense(g), active(g, "p1")]).toEqual([5000, 0]);
  });
});

describe("OP12-056 Monkey.D.Garp", () => {
  const N = "OP12-056";
  const E = `e:${N}`;
  it("trashing a card, plays a blue Navy Character of 8000 or less that has another name", () => {
    const g = use({
      hand: [E, "x:FIX-001", "eight:OP12-045", "two:ST37-011", "ten:OP05-044", "garp:OP06-055", "green:OP10-031", "pirate:OP13-049", "ev:OP06-056"],
    });
    accept(g);
    pick(g, "x");
    expect(cardsOffered(g)).toEqual(["eight", "two"]);
    pick(g, "eight");
    expect(cardsOnField(g)).toEqual([N, "OP12-045"]);
    expect([trash(g, "p1"), active(g, "p1")]).toEqual([["x"], 2]);
  });
  it("the cost can be refused", () => {
    const g = use({ hand: [E, "x:FIX-001", "eight:OP12-045"] });
    decline(g);
    expect([hand(g, "p1"), board(g, "p1").length]).toEqual([["x", "eight"], 1]);
  });
  it("having paid, may play nobody", () => {
    const g = use({ hand: [E, "x:FIX-001", "eight:OP12-045"] });
    yes(g, "x");
    decline(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["eight"], ["x"]]);
  });
  it("does nothing with an empty hand", () => {
    const g = use({ hand: [E] });
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toHaveLength(1);
  });
  it("FAQ: what the Leader Kuzan draws for the trashed card comes too late to be played", () => {
    const g = use({ lead: "OP12-040", hand: [E, "x:FIX-001", "eight:OP12-045"], top: ["late:OP12-052"] });
    yes(g, "x");
    expect(cardsOffered(g)).toEqual(["eight"]);
    pick(g, "eight");
    finishYes(g);
    expect(hand(g, "p1")).toEqual(["late"]);
  });
});

describe("OP14-071 Pica", () => {
  const mine = ["c:OP14-071"];
  const end = (t: Table) => {
    const g = set({ mine, lead: "OP14-060", don: { active: 1, rested: 2 }, ...t });
    g.pass();
    return g;
  };
  it("ending its own turn, adds an active DON!!", () => {
    const g = end({});
    if (g.state.turn === 11) finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 2]);
  });
  it("may add none", () => {
    const g = end({});
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(don(g)).toBe(3);
  });
  it("does nothing under another Leader", () => {
    const g = end({ lead: "FIX-LEADER-R" });
    expect([g.state.turn, don(g)]).toEqual([12, 3]);
  });
  it("does nothing at the end of the opponent's turn, or with the DON!! deck empty", () => {
    const g = set({ mine, lead: "OP14-060", turn: "p2", don: { active: 1 } });
    g.pass();
    expect(g.state.turn).toBe(13);
    expect(don(g)).toBe(3); // the two of the DON!! Phase
    const full = end({ don: { rested: 10 } });
    finishYes(full);
    expect([don(full), active(full, "p1")]).toEqual([10, 0]);
  });
});

describe("OP15-019 Barrier Bulls", () => {
  const N = "OP15-019";
  it("[Main] draws one and strengthens the Leader until the end of the next opposing turn", () => {
    const g = use({ hand: [`e:${N}`], mine: ["m:FIX-001"] });
    expect(hand(g, "p1")).toEqual([top()]);
    expect([pw(g, ME), pw(g, "m")]).toEqual([6000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Trigger] takes 4000 from an opposing Character for the turn", () => {
    const g = hit(N, { mine: ["m:FIX-001"], theirs: ["x:EB01-041", "y:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["x", "y"]);
    triggerOn(g, "x");
    expect([pw(g, "x", "p2"), hand(g, "p1")]).toEqual([4000, []]);
    settle(g);
    untilTurn(g, 13);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("[Trigger] may choose nobody", () => {
    const g = hit(N, { theirs: ["x:EB01-041"] });
    trigger(g);
    decline(g);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
});

describe("OP15-105 Jewelry Bonney", () => {
  const B = "b:OP15-105";
  it("saves a Character of 7000 base power from a K.O. by an opposing effect, for the top Life card", () => {
    const g = removed("m", KO5, { mine: [B, "m:EB01-032"], life: ["top:FIX-002"] });
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect(board(g, "p1")).toEqual(["b", "m"]);
    expect([hand(g, "p1"), life(g, "p1").length]).toEqual([["top"], 2]);
  });
  it("saves from other removals, looking at base power only", () => {
    const g = removed("m", BOUNCE6, { mine: [B, "m:OP17-002"], life: ["top:FIX-002"] });
    expect(pw(g, "m")).toBe(9000);
    replaceIt(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["b", "m"], ["top"]]);
  });
  it("does not save 8000 base power", () => {
    const g = removed("m", BOUNCE6, { mine: [B, "m:EB01-041"] });
    expect(mayReplace(g)).toBe(false);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["b"], 3]);
  });
  it("can be refused, saves itself, and needs a Life card", () => {
    const no = removed("m", KO5, { mine: [B, "m:FIX-001"] });
    refuseReplacement(no);
    expect([board(no, "p1"), life(no, "p1").length]).toEqual([["b"], 3]);
    const self = removed("b", KO5, { mine: [B] });
    replaceIt(self);
    expect(board(self, "p1")).toEqual(["b"]);
    const none = removed("m", KO5, { mine: [B, "m:FIX-001"], life: 0 });
    expect(mayReplace(none)).toBe(false);
    expect(board(none, "p1")).toEqual(["b"]);
  });
  it("does not save from a lost battle, or from an own effect", () => {
    const g = set({ turn: "p2", mine: [B, "m:FIX-001!"] });
    strike(g, FOE, "m");
    expect([mayReplace(g), board(g, "p1")]).toEqual([false, ["b"]]);
    const own = set({ mine: [B, "m:OP06-083"] });
    activate(own, "m");
    choose(own, "m");
    finishYes(own);
    expect(life(own, "p1")).toHaveLength(3);
  });
  it("FAQ: one Life card saves all those that would leave together", () => {
    const g = set({ turn: "p2", mine: [B, "m:FIX-001", "n:FIX-002"], foeHand: ["ko:OP05-058"], life: ["top:FIX-002"] });
    play(g, "ko");
    order(g, 0, 1, 2);
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect(mayReplace(g)).toBe(false);
    expect(sorted(board(g, "p1"))).toEqual(["b", "m", "n"]);
    expect(life(g, "p1")).toHaveLength(2);
  });
});

describe("OP17-090 Franky", () => {
  const N = "OP17-090";
  const GIANT = "OP17-089"; // costs 16 on the field
  const foes = ["one:FIX-001", "two:FIX-002", "three:EB02-029"];
  it("has 3000 more beside a Character of cost 12 or more on either side, on both turns", () => {
    expect(pw(set({ mine: ["f:OP17-090"] }), "f")).toBe(2000);
    expect(pw(set({ mine: ["f:OP17-090", `g:${GIANT}`] }), "f")).toBe(5000);
    expect(pw(set({ turn: "p2", mine: ["f:OP17-090"], theirs: [`g:${GIANT}`] }), "f")).toBe(5000);
  });
  /** Raises a Character by 3, then plays Franky. */
  const raised = (big: string) => {
    const g = set({ mine: [`big:${big}`], theirs: foes, hand: ["u:ST14-016", `e:${N}`], don: { active: 3 } });
    play(g, "u");
    pick(g, "big");
    play(g, "e");
    return g;
  };
  it("at exactly 12, K.O.s an opposing Character of cost 2 or less", () => {
    const g = raised("ST23-002");
    expect(cost(g.state, "p1", "big")).toBe(12);
    expect(targets(g)).toEqual(["one", "two"]);
    take(g, "two");
    expect(board(g, "p2")).toEqual(["one", "three"]);
    expect(pw(g, board(g, "p1").at(-1)!)).toBe(5000);
  });
  it("at 11 does neither", () => {
    const g = raised("P-061");
    expect(cost(g.state, "p1", "big")).toBe(11);
    expect(targets(g)).toEqual([]);
    expect([board(g, "p2").length, pw(g, board(g, "p1").at(-1)!)]).toEqual([3, 2000]);
  });
  it("may K.O. nobody", () => {
    const g = raised("ST23-002");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("PRB02-015 Shiryu", () => {
  const TEACH = "OP09-081";
  const S = "s:PRB02-015";
  it("under a Blackbeard Pirates Leader blocks and costs 8", () => {
    const g = set({ turn: "p2", lead: TEACH, mine: [S] });
    expect(cost(g.state, "p1", "s")).toBe(8);
    attack(g, FOE, ME);
    expect(canBlock(g, "s")).toBe(true);
  });
  it("under another Leader does neither, and K.O.s nobody", () => {
    const g = set({ turn: "p2", mine: ["s:PRB02-015"], theirs: ["x:FIX-001"], foeHand: [KO5] });
    expect(cost(g.state, "p1", "s")).toBe(4);
    attack(g, FOE, ME);
    expect(canBlock(g, "s")).toBe(false);
    settle(g);
    hitBy(g, "s");
    expect([offers(g), board(g, "p1"), board(g, "p2")]).toEqual([[], [], ["x"]]);
  });
  const foes = ["four:EB02-034", "giant:OP17-089", "five:EB01-032", "big:OP05-044"];
  it("K.O.'d in battle, K.O.s an opposing Character of base cost 4 or less", () => {
    const g = set({ turn: "p2", lead: TEACH, mine: ["s:PRB02-015!", "m:FIX-001"], theirs: foes });
    strike(g, "big", "s");
    expect(targets(g)).toEqual(["four", "giant"]);
    take(g, "giant");
    expect(board(g, "p2")).toEqual(["four", "five", "big"]);
    expect(trash(g, "p1")).toEqual(["s"]);
  });
  it("K.O.'d by an effect does it too, and may choose nobody", () => {
    const g = removed("s", "ko:EB04-049", { lead: TEACH, mine: [S], theirs: foes });
    expect(targets(g)).toEqual(["four", "giant"]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it("returned to the hand, does nothing", () => {
    const g = set({ turn: "p2", lead: TEACH, mine: [S], theirs: foes, foeHand: ["ko:OP11-061"] });
    hitBy(g, "s");
    expect([board(g, "p1"), offers(g)]).toEqual([[], []]);
  });
});

describe("ST13-014 Monkey.D.Luffy", () => {
  const L = "l:ST13-014";
  const go = (card: string, t: Table = {}) => {
    const g = set({ mine: [L, "m:FIX-001"], life: [`t:${card}`, "u:FIX-002"], ...t });
    activate(g, "l");
    return g;
  };
  it("trashed, plays the Luffy of cost 5 on top of the Life, and the Leader gains 2000 until the next opposing turn ends", () => {
    const g = go("ST13-015");
    finishYes(g);
    expect(cardsOnField(g)).toEqual(["FIX-001", "ST13-015"]);
    expect([trash(g, "p1"), life(g, "p1").length]).toEqual([["l"], 2]);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it.each([
    ["a Luffy of cost 4", "P-022"],
    ["a Luffy of cost 6", "P-001"],
    ["another name of cost 5", "EB01-032"],
  ])("%s stays on top, with no power", (_, card) => {
    const g = go(card);
    expect(offers(g).filter((o) => o === "t")).toEqual([]);
    finish(g);
    expect(life(g, "p1").slice(0, 2)).toEqual(["t", "u"]);
    expect([board(g, "p1"), faceUp(g), pw(g, ME)]).toEqual([["m"], [], 5000]);
  });
  it("the player may leave the Luffy there, and then gains nothing", () => {
    const g = go("ST13-015");
    decline(g);
    finish(g);
    expect([life(g, "p1")[0], life(g, "p1").length]).toEqual(["t", 3]);
    expect([board(g, "p1"), trash(g, "p1"), pw(g, ME)]).toEqual([["m"], ["l"], 5000]);
  });
});

describe("ST34-005 Baron Tamago & Pekoms", () => {
  const A = "a:ST34-005";
  const FRANKY = "OP17-090"; // base 2000, 5000 beside a cost of 12
  const foes = ["two:FIX-001", "three:EB01-005", `f:${FRANKY}`, "g:OP17-089"];
  const go = (t: Table = {}) => {
    const g = set({ mine: [A, "m:FIX-001"], theirs: foes, don: { active: 1, rested: 2 }, ...t });
    attack(g, "a", FOE);
    return g;
  };
  it("attacking, returns a DON!! to K.O. an opposing Character of 2000 base power or less", () => {
    const g = go();
    expect(pw(g, "f", "p2")).toBe(5000);
    expect(targets(g)).toEqual(["f", "two"]);
    take(g, "f");
    pay(g, 1, "rested");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 1]);
    choose(g, "f");
    expect(board(g, "p2")).toEqual(["two", "three", "g"]);
  });
  it("may refuse the cost, or choose nobody after it", () => {
    const g = go();
    decline(g);
    expect([don(g), board(g, "p2").length]).toEqual([3, 4]);
    const h = go();
    take(h, "two"); // the engine names a target before the payment, and asks again after it
    pay(h, 1);
    decline(h);
    expect([don(h), board(h, "p2").length]).toEqual([2, 4]);
  });
  it("cannot do it without DON!!, nor when another attacks", () => {
    const g = go({ don: {} });
    expect([offers(g), board(g, "p2").length]).toEqual([[], 4]);
    const o = set({ mine: [A], theirs: foes });
    attack(o, ME, FOE);
    expect(offers(o)).toEqual([]);
  });
});

describe("EB04-015 Jinbe", () => {
  const FISH = "OP14-040";
  const mine = ["j:EB04-015!", "m:FIX-001", "r:FIX-001!"];
  const greens = ["six:OP12-025", "eight:P-061", "purple:OP05-065"];
  const lost = (t: Table = {}) => {
    const g = set({ turn: "p2", lead: FISH, mine, theirs: ["x:OP05-044"], hand: greens, don: { active: 1, rested: 1 }, ...t });
    strike(g, "x", "j");
    return g;
  };
  it("blocks", () => {
    const g = set({ turn: "p2", mine: ["j:EB04-015"] });
    attack(g, FOE, ME);
    expect(canBlock(g, "j")).toBe(true);
  });
  it("K.O.'d, rests an active card of its player, never itself, to play a green Character of cost 6 or less", () => {
    const g = lost({ stage: "OP09-099" });
    accept(g);
    expect(targets(g)).toEqual(sorted(["m", ME, "p1-don-1", "stage"]));
    take(g, "m");
    expect(isRested(g, "p1", "m")).toBe(true);
    expect(targets(g)).toEqual(["six"]);
    take(g, "six");
    expect(cardsOnField(g)).toEqual(["FIX-001", "FIX-001", "OP12-025"]);
    expect([active(g, "p1"), trash(g, "p1")]).toEqual([1, ["j"]]);
  });
  it("a DON!! can pay, and then nobody may be played", () => {
    const g = lost();
    accept(g);
    take(g, "p1-don-1");
    decline(g);
    expect([active(g, "p1"), rested(g, "p1"), hand(g, "p1").length]).toEqual([0, 2, 3]);
  });
  it("can be refused", () => {
    const g = lost();
    decline(g);
    expect([active(g, "p1"), isRested(g, "p1", "m"), hand(g, "p1").length]).toEqual([1, false, 3]);
  });
  it("plays nobody under another Leader, or with every card rested", () => {
    const g = lost({ lead: "FIX-LEADER-R" });
    finishYes(g);
    expect(hand(g, "p1")).toHaveLength(3);
    const tired = lost({ tired: true, mine: ["j:EB04-015!"], don: { rested: 2 } });
    finishYes(tired);
    expect(hand(tired, "p1")).toHaveLength(3);
  });
  it("works for a K.O. by an effect too, under a Merfolk Leader", () => {
    const h = removed("j", "ko:EB01-059", { lead: "OP11-022", mine: ["j:EB04-015"], hand: greens });
    yes(h, ME, "six");
    expect(cardsOnField(h)).toEqual(["OP12-025"]);
  });
});

describe("EB04-020 Shark Brick Fist", () => {
  const N = "EB04-020";
  const go = (lead: string, mine = ["m:FIX-001!", "f:OP05-012!", "h:OP07-027!"]) => {
    const g = set({ turn: "p2", lead, mine, hand: [`e:${N}`] });
    attackOn(g);
    counterEvent(g, "e");
    return g;
  };
  it("[Counter] gives 3000 to a Fish-Man Leader or Character, then sets a Fish-Man Character active", () => {
    const g = go("OP14-040");
    expect(targets(g)).toEqual(["f", "h", ME]);
    take(g, ME);
    expect(defense(g)).toBe(8000);
    expect(targets(g)).toEqual(["f", "h"]);
    take(g, "f");
    expect(["m", "f", "h"].map((id) => isRested(g, "p1", id))).toEqual([true, false, true]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("does not strengthen another Leader; both choices may be nobody", () => {
    const g = go("FIX-LEADER-R");
    expect(targets(g)).toEqual(["f", "h"]);
    decline(g);
    expect(targets(g)).toEqual(["f", "h"]);
    decline(g);
    expect([pw(g, "f"), isRested(g, "p1", "f"), defense(g)]).toEqual([5000, true, 5000]);
  });
  it("[Trigger] rests an opposing Character of cost 4 or less, or nobody", () => {
    const foes = ["four:EB02-034", "five:EB01-032"];
    const g = hit(N, { theirs: foes });
    expect(triggerTargets(g)).toEqual(["four"]);
    triggerOn(g, "four");
    expect([isRested(g, "p2", "four"), isRested(g, "p2", "five")]).toEqual([true, false]);
    const no = hit(N, { theirs: foes });
    trigger(no);
    decline(no);
    expect(isRested(no, "p2", "four")).toBe(false);
  });
});

describe("EB04-026 Bluegrass", () => {
  const N = "EB04-026";
  it("played, puts an opposing Character of cost 1 or less under its owner's deck", () => {
    const g = use({ hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: ["one:FIX-001", "uno:EB01-005", "two:FIX-002"] });
    expect(targets(g)).toEqual(["one", "uno"]);
    take(g, "uno");
    expect(board(g, "p2")).toEqual(["one", "two"]);
    expect(g.state.players.p2.deck.at(-1)!.cardNumber).toBe("EB01-005");
    expect(hand(g, "p1")).toEqual([]);
  });
  it("may choose nobody", () => {
    const g = use({ hand: [`e:${N}`], theirs: ["one:FIX-001", "two:FIX-002"] });
    decline(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("attacking, draws one and trashes one of the hand, not when another attacks", () => {
    const g = set({ mine: ["b:EB04-026", "m:EB01-032"], hand: ["z:FIX-001"] });
    attack(g, "m", FOE);
    settle(g);
    expect(hand(g, "p1")).toEqual(["z"]);
    attack(g, "b", FOE);
    expect(offers(g).sort()).toEqual([top(), "z"]);
    take(g, "z");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top()], ["z"]]);
  });
});

describe("OP02-068 Gum-Gum Rain", () => {
  const N = "OP02-068";
  const go = (more: string[]) => {
    const g = set({ turn: "p2", mine: ["m:FIX-001"], hand: [`e:${N}`, ...more], don: {} });
    attackOn(g);
    counterEvent(g, "e");
    return g;
  };
  it("[Counter] costs no DON!!; a trashed card gives the attacked one 3000 for the battle", () => {
    const g = go(["z:FIX-001"]);
    yes(g, "z", ME);
    expect([defense(g), sorted(trash(g, "p1"))]).toEqual([8000, ["e", "z"]]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("FAQ: can be used without trashing, for nothing", () => {
    const g = go(["z:FIX-001"]);
    decline(g);
    expect([defense(g), hand(g, "p1"), trash(g, "p1")]).toEqual([5000, ["z"], ["e"]]);
  });
  it("having trashed, the player chooses any own card, or nobody", () => {
    const g = go(["z:FIX-001"]);
    yes(g, "z");
    expect(targets(g)).toEqual(["m", ME]);
    decline(g);
    expect([defense(g), pw(g, "m")]).toEqual([5000, 2000]);
  });
  it("as the only card in hand gives nothing", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`] });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger] returns a Character of cost 2 or less of either player", () => {
    const t = { mine: ["m:FIX-001"], theirs: ["two:FIX-002", "three:EB02-029"] };
    const g = hit(N, t);
    expect(triggerTargets(g)).toEqual(["m", "two"]);
    triggerOn(g, "two");
    expect([board(g, "p2"), g.state.players.p2.hand.length]).toEqual([["three"], 1]);
    const own = hit(N, t);
    triggerOn(own, "m");
    expect([board(own, "p1"), hand(own, "p1").length]).toEqual([[], 1]);
  });
});

describe("OP03-008 Buggy", () => {
  const N = "OP03-008";
  const lost = (by: string) => {
    const g = set({ turn: "p2", mine: [`b:${N}!`], theirs: [`x:${by}`] });
    strike(g, "x", "b");
    return board(g, "p1");
  };
  it("survives a battle lost to a Slash card, not to another attribute", () => {
    expect(lost("OP05-044")).toEqual(["b"]);
    expect(lost("EB01-041")).toEqual([]);
  });
  it("is still K.O.'d by an effect", () => {
    const g = removed("b", KO5, { mine: [`b:${N}`] });
    expect(board(g, "p1")).toEqual([]);
  });
  it("played, takes a red Event among five", () => {
    const five = ["a:ST10-015", "b:OP06-056", "c:FIX-001", "d:OP15-019", "f:OP18-115", "six:ST10-015"];
    const g = use({ hand: [`e:${N}`], top: five });
    expect(cardsOffered(g)).toEqual(["a", "d"]);
    pick(g, "d");
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([["d"], "six"]);
    expect(bottom(g, 4)).toEqual(["f", "c", "b", "a"]);
    const no = use({ hand: [`e:${N}`], top: five });
    decline(no);
    finish(no);
    expect([hand(no, "p1"), deck(no, "p1")[0]]).toEqual([[], "six"]);
  });
});

describe("OP06-062 Vinsmoke Judge", () => {
  const N = "OP06-062";
  const family = ["i:OP06-060", "n:OP06-064", "y:OP06-066", "y2:OP06-066", "r:OP06-068", "five:OP06-069", "o:FIX-001"];
  const go = (t: Table = {}) => use({ hand: [`e:${N}`, "a:FIX-001", "b:FIX-001"], trash: family, ...t });
  const cost2 = (g: Game) => {
    pay(g, 1, "rested");
    yes(g, "a", "b");
  };
  it("returning a DON!! and trashing two, plays four GERMA 66 of different names and 4000 or less", () => {
    const g = go();
    cost2(g);
    expect(don(g)).toBe(9);
    expect(targets(g)).toEqual(["i", "n", "r", "y", "y2"]);
    take(g, "y");
    expect(targets(g)).toEqual(["i", "n", "r"]);
    choose(g, "i", "n", "r");
    expect(cardsOnField(g)).toEqual([N, "OP06-066", "OP06-060", "OP06-064", "OP06-068"]);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "b", "five", "o", "y2"]);
  });
  it("may play fewer, or none", () => {
    const g = go();
    cost2(g);
    take(g, "n");
    decline(g);
    expect(cardsOnField(g)).toEqual([N, "OP06-064"]);
    const none = go();
    cost2(none);
    decline(none);
    expect(cardsOnField(none)).toEqual([N]);
  });
  it("may refuse", () => {
    const g = go();
    decline(g);
    finish(g);
    expect([don(g), hand(g, "p1"), board(g, "p1").length]).toEqual([10, ["a", "b"], 1]);
  });
  it("cannot be paid with one card in hand: no DON!! is lost", () => {
    const g = go({ hand: [`e:${N}`, "a:FIX-001"] });
    finishYes(g);
    expect([don(g), hand(g, "p1"), board(g, "p1").length]).toEqual([10, ["a"], 1]);
  });
  const field = { mine: [`j:${N}`], don: { active: 2 }, foeDon: { active: 2, rested: 1 } };
  it("returning a DON!!, rests an opposing one, once a turn", () => {
    const g = set(field);
    activate(g, "j");
    finishYes(g);
    expect([don(g), active(g, "p2"), rested(g, "p2")]).toEqual([1, 1, 2]);
    expect(canActivate(g, "j")).toBe(false);
    untilTurn(g, 13);
    expect(canActivate(g, "j")).toBe(true);
    expect(canActivate(set({ ...field, don: {} }), "j")).toBe(false);
  });
  it("lets the player rest none of them", () => {
    const g = set(field);
    activate(g, "j");
    pay(g, 1);
    expect(canDecline(g)).toBe(true);
  });
});

describe("OP07-046 Sengoku", () => {
  const five = ["a:OP07-040", "b:FIX-001", "c:OP10-078", "d:OP12-045", "f:OP14-040", "six:OP07-040"];
  it("takes a Seven Warlords card of any kind among five", () => {
    const g = use({ hand: ["e:OP07-046"], top: five });
    expect(cardsOffered(g)).toEqual(["a", "c", "f"]);
    pick(g, "c");
    order(g, 3, 1, 2, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([["c"], "six"]);
    expect(bottom(g, 4)).toEqual(["f", "b", "d", "a"]);
  });
  it("may take nothing", () => {
    const g = use({ hand: ["e:OP07-046"], top: five });
    decline(g);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], deck(g, "p1").length]).toEqual([[], "six", 26]);
  });
});

describe("OP13-066 Silvers Rayleigh", () => {
  const N = "OP13-066";
  const foes = ["five:EB01-032", "six:EB01-041", "one:FIX-001"];
  const go = (d: Dons, t: Table = {}) => use({ hand: [`e:${N}`], theirs: foes, don: d, ...t });
  it("attacks at once", () => {
    const g = go({ active: 8 });
    expect(canAttack(g, "e", FOE)).toBe(true);
  });
  it("with a given DON!!, rests an opposing Character of cost 5 or less and ends the turn with one more active DON!!", () => {
    const g = go({ active: 8, leader: 1 });
    expect(targets(g)).toEqual(["five", "one"]);
    take(g, "five");
    finishYes(g);
    expect([isRested(g, "p2", "five"), isRested(g, "p2", "one")]).toEqual([true, false]);
    expect(active(g, "p1")).toBe(0);
    g.pass();
    if (g.state.turn === 11) finishYes(g);
    expect([don(g), active(g, "p1")]).toEqual([10, 1]);
  });
  it("a DON!! given to a Character counts, and resting nobody still adds the DON!!", () => {
    const g = go({ active: 8, on: { m: 1 } }, { mine: ["m:FIX-001"] });
    decline(g);
    finishYes(g);
    g.pass();
    if (g.state.turn === 11) finishYes(g);
    expect([don(g), active(g, "p1"), isRested(g, "p2", "one")]).toEqual([10, 1, false]);
  });
  it("lets the player add no DON!!", () => {
    const g = go({ active: 8, leader: 1 });
    decline(g);
    if (!canDecline(g)) g.pass();
    expect([g.state.turn, canDecline(g)]).toEqual([11, true]);
  });
  it("without a given DON!! does neither", () => {
    const g = go({ active: 8 });
    expect(offers(g)).toEqual([]);
    g.pass();
    finishYes(g);
    expect(don(g)).toBe(8);
  });
});

describe("OP14-089 Ryuma", () => {
  const N = "OP14-089";
  it("K.O.'d, draws two and trashes two of the hand", () => {
    const g = set({ turn: "p2", mine: [`r:${N}!`], theirs: ["x:EB01-041"], hand: ["h:FIX-002"] });
    strike(g, "x", "r");
    expect(targets(g)).toEqual(["h", top(1), top(2)]);
    choose(g, top(1), "h");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[top(2)], ["h", top(1), "r"]]);
  });
  it("does it K.O.'d by an effect, not when returned to the hand", () => {
    const g = removed("r", KO5, { mine: [`r:${N}`] });
    finishYes(g);
    expect([hand(g, "p1").length, trash(g, "p1").length, deck(g, "p1").length]).toEqual([0, 3, 18]);
    const back = removed("r", BOUNCE6, { mine: [`r:${N}`] });
    expect([deck(back, "p1").length, trash(back, "p1").length]).toEqual([20, 0]);
  });
  const pile = ["four:OP06-094", "five:OP14-033", "two:OP06-087", "o:FIX-001", "ev:OP06-097"];
  it("[Trigger] plays a Thriller Bark Character of cost 4 or less from the trash, rested, not itself", () => {
    const g = hit(N, { trash: pile });
    expect(triggerTargets(g)).toEqual(["four", "two"]);
    triggerOn(g, "four");
    expect(cardsOnField(g)).toEqual(["OP06-094"]);
    expect(g.state.players.p1.board[0]!.rested).toBe(true);
    expect(trash(g, "p1")).toContain("t");
  });
  it("[Trigger] may play nobody", () => {
    const g = hit(N, { trash: pile });
    trigger(g);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP15-011 Pearl", () => {
  const EAST = "P-117";
  const P = "p:OP15-011";
  it("on the opponent's turn, under an East Blue Leader, blocks and has 2000 more", () => {
    const g = set({ turn: "p2", lead: EAST, mine: [P] });
    expect(pw(g, "p")).toBe(6000);
    attack(g, FOE, ME);
    expect(canBlock(g, "p")).toBe(true);
    expect(pw(set({ lead: EAST, mine: [P] }), "p")).toBe(4000);
  });
  const foes = ["six:OP08-078", "seven:EB01-032", "strong:OP17-002", "x:EB01-041"];
  it("under another Leader does nothing of all this", () => {
    const g = set({ turn: "p2", mine: [`${P}!`, "q:OP15-011"], theirs: foes });
    expect(pw(g, "p")).toBe(4000);
    attack(g, "x", "p");
    expect(canBlock(g, "q")).toBe(false);
    settle(g);
    expect([board(g, "p1"), board(g, "p2").length]).toEqual([["q"], 4]);
  });
  it("K.O.'d, K.O.s an opposing Character of 6000 base power or less", () => {
    const g = set({ turn: "p2", lead: EAST, mine: [`${P}!`, "m:FIX-001"], theirs: foes });
    strike(g, "x", "p");
    expect(targets(g)).toEqual(["six", "strong"]);
    take(g, "strong");
    expect(board(g, "p2")).toEqual(["six", "seven", "x"]);
  });
  it("looks at base power, and may choose nobody", () => {
    const g = set({ turn: "p2", lead: EAST, mine: [`${P}!`], theirs: foes, foeDon: { active: 6, on: { six: 3 } } });
    expect(pw(g, "six", "p2")).toBe(9000);
    strike(g, "x", "p");
    expect(targets(g)).toEqual(["six", "strong"]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
});

describe("OP15-083 Spoil", () => {
  const N = "OP15-083";
  const pile = (n: number) => Array.from({ length: n }, (_, i) => `x${i}:FIX-001`);
  const go = (n: number, d: Dons = { active: 1, rested: 2 }) => {
    const g = set({ mine: [`s:${N}`, "m:FIX-001"], trash: pile(n), don: d });
    activate(g, "s");
    accept(g);
    return g;
  };
  it("played, trashes the top three cards", () => {
    const g = use({ hand: [`e:${N}`] });
    expect(sorted(trash(g, "p1"))).toEqual([top(1), top(2), top(3)]);
  });
  it("FAQ: with 14 in the trash its own card makes 15, and a rested DON!! is given", () => {
    const g = go(14);
    expect(trash(g, "p1")).toContain("s");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, "m");
    finishYes(g);
    expect([given(g, "m"), active(g, "p1"), rested(g, "p1")]).toEqual([1, 1, 1]);
  });
  it("with 13 gives nothing", () => {
    const g = go(13);
    finishYes(g);
    expect([given(g, "m"), given(g, ME), rested(g, "p1")]).toEqual([0, 0, 2]);
  });
  it("may give none, and never an active one", () => {
    const g = go(20);
    decline(g);
    expect(rested(g, "p1")).toBe(2);
    const no = go(20, { active: 2 });
    finishYes(no);
    expect([active(no, "p1"), given(no, ME) + given(no, "m")]).toEqual([2, 0]);
  });
});

describe("OP15-102 Gan.Fall", () => {
  const N = "OP15-102";
  const can = (mine: string[], d: Dons, t: Table = {}) => canPlay(set({ hand: [`e:${N}`], mine, don: d, ...t }), "e");
  it("costs 3 less beside an own Sky Island Character of 7000 power or more", () => {
    expect(can(["s:OP05-108"], { active: 1 })).toBe(true);
    expect(can(["s:OP05-108"], {})).toBe(false);
    expect(can(["s:OP12-103"], { active: 3 })).toBe(false); // 6000
    expect(can(["s:OP12-103"], { active: 1, on: { s: 1 } })).toBe(true); // 7000 with a DON!!
    expect(can(["s:EB01-032"], { active: 3 })).toBe(false); // another type
    expect(can([], { active: 3 }, { theirs: ["s:OP05-108"] })).toBe(false);
    expect(can([], { active: 4 })).toBe(true);
  });
  const foes = ["one:FIX-001", "three:EB02-029", "four:EB02-034"];
  it("rests an opposing Character that costs no more than the opponent's Life cards", () => {
    const g = use({ hand: [`e:${N}`], theirs: foes, foeLife: 3, life: 5 });
    expect(targets(g)).toEqual(["one", "three"]);
    take(g, "three");
    expect([isRested(g, "p2", "three"), isRested(g, "p2", "one")]).toEqual([true, false]);
    const two = use({ hand: [`e:${N}`], theirs: foes, foeLife: 1 });
    expect(targets(two)).toEqual(["one"]);
    decline(two);
    expect(isRested(two, "p2", "one")).toBe(false);
  });
});

describe("OP16-102 Avalo Pizarro", () => {
  const N = "OP16-102";
  const lost = (t: Table) => {
    const g = set({ turn: "p2", mine: [`p:${N}!`], theirs: ["x:EB01-041"], ...t });
    strike(g, "x", "p");
    return g;
  };
  it("K.O.'d, draws one, then plays a Fullalead from the hand or the trash", () => {
    const g = lost({ hand: ["a:OP09-099", "o:FIX-001"], trash: ["b:OP17-057", "c:FIX-001"] });
    expect(hand(g, "p1")).toContain(top());
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(g.state.players.p1.stage?.cardNumber).toBe("OP17-057");
    expect(sorted(trash(g, "p1"))).toEqual(["c", "p"]);
  });
  it("can play the one it has just drawn, or none", () => {
    const g = lost({ top: ["new:OP09-099"] });
    expect(targets(g)).toEqual(["new"]);
    decline(g);
    expect([g.state.players.p1.stage ?? null, hand(g, "p1")]).toEqual([null, ["new"]]);
  });
  it("does it K.O.'d by an effect, not when returned to the hand", () => {
    expect(hand(removed("p", KO5, { mine: [`p:${N}`] }), "p1")).toEqual([top()]);
    expect(deck(removed("p", BOUNCE6, { mine: [`p:${N}`] }), "p1")).toHaveLength(20);
  });
  it("[Trigger] does the same", () => {
    const g = hit(N, { trash: ["b:OP17-057"] });
    trigger(g);
    expect(hand(g, "p1")).toEqual([top()]);
    take(g, "b");
    expect(g.state.players.p1.stage?.cardNumber).toBe("OP17-057");
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP18-016 Monkey.D.Luffy", () => {
  const N = "OP18-016";
  it("trashes the Life card it hits, without a [Trigger]", () => {
    const g = set({ mine: [`l:${N}`], foeLife: ["t:OP18-115"] });
    attack(g, "l", FOE);
    while (g.state.phase === "block" || g.state.phase === "counter") g.pass();
    expect(g.state.phase).toBe("main");
    expect([trash(g, "p2"), hand(g, "p2"), life(g, "p2").length]).toEqual([["t"], [], 2]);
  });
  const hold = ["six:ST37-004", "seven:EB02-001", "other:FIX-001", "ev:OP18-019", "zero:OP05-009"];
  it("K.O.'d, plays an Alabasta Character of 6000 power or less from the hand", () => {
    const g = set({ turn: "p2", mine: [`l:${N}!`], theirs: ["x:EB01-041"], hand: hold });
    strike(g, "x", "l");
    expect(targets(g)).toEqual(["six", "zero"]);
    take(g, "six");
    expect(cardsOnField(g)).toEqual(["ST37-004"]);
    expect(isRested(g, "p1", board(g, "p1")[0]!)).toBe(false);
  });
  it("K.O.'d by an effect does it too, and may play nobody", () => {
    const g = removed("l", "ko:EB01-059", { mine: [`l:${N}`], hand: hold });
    expect(targets(g)).toEqual(["six", "zero"]);
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 5]);
  });
});

describe("ST22-011 Whitey Bay", () => {
  const N = "ST22-011";
  const LEAD = "ST22-001";
  const hold = ["a:ST22-010", "b:ST22-004", "o:FIX-001", "ev:OP13-058"];
  const go = (t: Table = {}) => use({ lead: LEAD, hand: [`e:${N}`, ...hold], ...t });
  it("revealing two Whitebeard Pirates cards, allied or former ones included, gives the Leader 2000 for the turn", () => {
    const g = go();
    accept(g);
    expect(targets(g)).toEqual(["a", "b", "ev"]);
    choose(g, "b", "ev");
    finishYes(g);
    expect([pw(g, ME), sorted(hand(g, "p1"))]).toEqual([7000, ["a", "b", "ev", "o"]]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("can be refused", () => {
    const g = go();
    decline(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("needs two such cards, and a Leader of that kind", () => {
    const one = go({ hand: [`e:${N}`, "a:ST22-010", "o:FIX-001"] });
    finishYes(one);
    expect(pw(one, ME)).toBe(5000);
    const other = go({ lead: "FIX-LEADER-R" });
    finishYes(other);
    expect(pw(other, ME)).toBe(5000);
  });
  it("does nothing when played on the opponent's turn", () => {
    const g = set({ turn: "p2", lead: LEAD, mine: ["j:ST37-013!"], theirs: ["x:EB01-041"], hand: [`e:${N}`, ...hold] });
    strike(g, "x", "j");
    take(g, "e");
    finishYes(g);
    expect(cardsOnField(g)).toEqual([N]);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("ST28-002 Izo", () => {
  const N = "ST28-002";
  it("blocks only with two DON!! given", () => {
    const can = (n: number) => {
      const g = set({ turn: "p2", mine: [`i:${N}`], don: { active: 1, on: { i: n } } });
      attack(g, FOE, ME);
      return canBlock(g, "i");
    };
    expect([can(1), can(2)]).toEqual([false, true]);
  });
  const swing = (lead: string, wait = false) => {
    const g = use({ lead, hand: [`e:${N}`], foeLife: ["t:FIX-002"] });
    finishYes(g);
    if (wait) untilTurn(g, 13);
    strike(g, ME, FOE);
    settle(g);
    return [trash(g, "p2").includes("t"), hand(g, "p2").includes("t")];
  };
  it("played, the Land of Wano Leader trashes the Life card it hits this turn", () => {
    expect(swing("EB01-001")).toEqual([true, false]);
  });
  it("not another Leader, nor in a later turn", () => {
    expect(swing("FIX-LEADER-R")).toEqual([false, true]);
    expect(swing("EB01-001", true)).toEqual([false, true]);
  });
});

describe("ST37-017 I'm Gonna Defeat You!!!", () => {
  const N = "ST37-017";
  const foes = ["ten:OP05-044", "twelve:P-041", "ko:OP14-089"];
  const go = (mine: string[], t: Table = {}) => use({ hand: [`e:${N}`], mine, theirs: foes, ...t });
  it("with only Alabasta Characters, trashes an opposing Character of 10000 base power or less", () => {
    const g = go(["a:ST37-004", "b:ST37-011"]);
    expect(targets(g)).toEqual(["ko", "ten"]);
    take(g, "ten");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["twelve", "ko"], ["ten"]]);
  });
  it("trashing is not a K.O.", () => {
    const g = go(["a:ST37-004"]);
    take(g, "ko");
    expect([offers(g), hand(g, "p2"), trash(g, "p2")]).toEqual([[], [], ["ko"]]);
  });
  it("may choose nobody", () => {
    const g = go(["a:ST37-004"]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing beside a Character of another type or, FAQ, without Characters", () => {
    for (const mine of [["a:ST37-004", "o:FIX-001"], []]) {
      const g = go(mine);
      finishYes(g);
      expect(board(g, "p2")).toHaveLength(3);
    }
  });
  it("[Trigger] takes 3000 from an opposing Leader or Character for the turn", () => {
    const g = hit(N, { mine: ["m:FIX-001"], theirs: ["x:EB01-041"] });
    expect(triggerTargets(g)).toEqual([FOE, "x"].sort());
    triggerOn(g, FOE);
    settle(g);
    expect([pw(g, FOE, "p2"), pw(g, "x", "p2")]).toEqual([2000, 8000]);
    untilTurn(g, 13);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
});

describe("EB04-054 Bartholomew Kuma", () => {
  const N = "EB04-054";
  it("played with two Life cards, adds the top of the deck on top of them", () => {
    const g = use({ hand: [`e:${N}`], life: 2 });
    finishYes(g);
    expect([life(g, "p1").length, life(g, "p1")[0], deck(g, "p1").length]).toEqual([3, top(), 19]);
    expect(faceUp(g)).toEqual([]);
  });
  it("with three adds nothing", () => {
    const g = use({ hand: [`e:${N}`], life: 3 });
    finishYes(g);
    expect([life(g, "p1").length, deck(g, "p1").length]).toEqual([3, 20]);
  });
  const lost = (foeLife: number) => {
    const g = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["x:EB01-041"], foeLife });
    strike(g, "x", "k");
    return g;
  };
  it("K.O.'d, moves the opponent's top Life card to the opponent's hand", () => {
    const g = lost(2);
    finishYes(g);
    expect([hand(g, "p2"), life(g, "p2").length, hand(g, "p1")]).toEqual([["p2-l-1"], 1, []]);
    const none = lost(0);
    finishYes(none);
    expect([hand(none, "p2"), none.state.phase]).toEqual([[], "main"]);
  });
  it("does it K.O.'d by an effect too", () => {
    const g = removed("k", "ko:ST10-016", { mine: [`k:${N}`] });
    finishYes(g);
    expect([board(g, "p1"), life(g, "p2").length, hand(g, "p2").length]).toEqual([[], 2, 1]);
  });
  it("lets its player add no card to the Life", () => {
    expect(canDecline(use({ hand: [`e:${N}`], life: 2 }))).toBe(true);
  });
  it("lets its player leave the opponent's Life alone", () => {
    expect(canDecline(lost(2))).toBe(true);
  });
});

describe("EB05-027 Hibari", () => {
  const N = "EB05-027";
  const t = { hand: [`e:${N}`, "z:FIX-002"], mine: ["m:FIX-001"], theirs: ["two:FIX-002", "three:EB02-029"] };
  it("draws three, trashes two, then puts a Character of cost 2 or less of either player under the deck", () => {
    const g = use(t);
    expect(targets(g)).toEqual([top(1), top(2), top(3), "z"]);
    choose(g, "z", top(2));
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[top(1), top(3)], [top(2), "z"]]);
    expect(targets(g)).toEqual(["m", "two"]);
    take(g, "two");
    expect(board(g, "p2")).toEqual(["three"]);
    expect(g.state.players.p2.deck.at(-1)!.cardNumber).toBe("FIX-002");
  });
  it("may choose nobody, or an own one", () => {
    const g = use(t);
    choose(g, "z", top(1));
    decline(g);
    expect([board(g, "p1").length, board(g, "p2").length]).toEqual([2, 2]);
    const own = use(t);
    choose(own, "z", top(1), "m");
    expect([cardsOnField(own), deck(own, "p1").length]).toEqual([[N], 18]);
  });
});

describe("OP07-036 Demonic Aura Nine-Sword Style Asura Demon Nine Flash", () => {
  const N = "OP07-036";
  const foes = ["five:EB01-032", "six:EB01-041"];
  const mine = ["three:EB02-029", "two:FIX-002", "tired:EB02-034!"];
  it("[Main] gives 3000 for the turn, then rests an own Character of cost 3 or more to rest an opposing one of 5 or less", () => {
    const g = use({ hand: [`e:${N}`], mine, theirs: foes });
    expect(targets(g)).toEqual(sorted(["three", "two", "tired", ME]));
    take(g, "two");
    expect(pw(g, "two")).toBe(7000);
    accept(g);
    expect(targets(g)).toEqual(["three"]);
    choose(g, "three");
    expect(isRested(g, "p1", "three")).toBe(true);
    expect(targets(g)).toEqual(["five"]);
    take(g, "five");
    expect(isRested(g, "p2", "five")).toBe(true);
    untilTurn(g, 12);
    expect(pw(g, "two")).toBe(4000);
  });
  it("choosing nobody for the power still allows the second part, which can be refused", () => {
    const g = use({ hand: [`e:${N}`], mine, theirs: foes });
    decline(g);
    expect(offers(g)).not.toEqual([]);
    decline(g);
    expect([isRested(g, "p1", "three"), isRested(g, "p2", "five")]).toEqual([false, false]);
  });
  it("without an active Character of cost 3 rests nobody", () => {
    const g = use({ hand: [`e:${N}`], mine: ["two:FIX-002", "tired:EB02-034!"], theirs: foes });
    take(g, ME);
    finishYes(g);
    expect([pw(g, ME), isRested(g, "p2", "five")]).toEqual([8000, false]);
  });
  it("[Trigger] rests an opposing Character of cost 4 or less", () => {
    const g = hit(N, { theirs: ["four:EB02-034", ...foes] });
    expect(triggerTargets(g)).toEqual(["four"]);
    triggerOn(g, "four");
    expect(isRested(g, "p2", "four")).toBe(true);
  });
});

describe("OP07-040 Crocodile", () => {
  const N = "OP07-040";
  const t = { hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: ["two:FIX-002", "three:EB02-029"], don: { active: 6 } };
  it("for one DON!!, returns a Character of cost 2 or less of either player", () => {
    const g = use(t);
    accept(g);
    expect(targets(g)).toEqual(["m", "two"]);
    take(g, "two");
    expect([board(g, "p2"), hand(g, "p2").length, active(g, "p1")]).toEqual([["three"], 1, 1]);
  });
  it("can be refused without paying", () => {
    const g = use(t);
    decline(g);
    expect([active(g, "p1"), board(g, "p2").length]).toEqual([2, 2]);
  });
  it("with nobody to return, the player may keep the DON!!", () => {
    const g = use({ ...t, mine: [], theirs: ["three:EB02-029"] });
    if (canDecline(g)) decline(g);
    expect(active(g, "p1")).toBe(2);
  });
  it("cannot be paid with no active DON!! left", () => {
    const g = use({ ...t, don: { active: 4, rested: 3 } });
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(2);
  });
});

describe("OP08-077 Conquest of the Sea", () => {
  const N = "OP08-077";
  const foes = ["six:EB01-041", "six2:EB01-041", "seven:EB02-043", "one:FIX-001"];
  const go = (lead: string) => use({ lead, hand: [`e:${N}`], theirs: foes, don: { active: 6, rested: 2 } });
  it.each(["OP08-057", "OP11-062"])("under %s, returns two DON!! and K.O.s up to two Characters of cost 6 or less", (lead) => {
    const g = go(lead);
    pay(g, 2);
    expect(don(g)).toBe(6);
    expect(targets(g)).toEqual(["one", "six", "six2"]);
    choose(g, "six", "one");
    expect(board(g, "p2")).toEqual(["six2", "seven"]);
    expect(offers(g)).toEqual([]);
  });
  it("may stop at one, or refuse the cost", () => {
    const g = go("OP08-057");
    pay(g, 2);
    take(g, "six2");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
    const no = go("OP08-057");
    decline(no);
    expect([don(no), board(no, "p2").length]).toEqual([8, 4]);
  });
  it("K.O.s nobody under another Leader", () => {
    const g = go("FIX-LEADER-R");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
});

describe('OP11-101 Capone"Gang"Bege', () => {
  const B = "b:OP11-101";
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [B] });
    attack(g, FOE, ME);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("puts a Supernovas Character face-down on top of the Life instead of leaving, once a turn", () => {
    const g = set({ turn: "p2", mine: [B, "m:OP10-101", "n:OP10-101"], foeHand: [KO5, "again:OP18-115"] });
    hitBy(g, "m");
    replaceIt(g);
    expect([board(g, "p1"), life(g, "p1").length, trash(g, "p1")]).toEqual([["b", "n"], 4, []]);
    expect(g.state.players.p1.life[0]!.cardNumber).toBe("OP10-101");
    expect(faceUp(g)).toEqual([]);
    play(g, "again");
    choose(g, "n");
    expect(mayReplace(g)).toBe(false);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([["b"], 4]);
  });
  it("works for a return to the hand, and can be refused", () => {
    const g = removed("m", BOUNCE6, { mine: [B, "m:OP07-028"] });
    replaceIt(g);
    expect([life(g, "p1").length, hand(g, "p1")]).toEqual([4, []]);
    const no = removed("m", BOUNCE6, { mine: [B, "m:OP07-028"] });
    refuseReplacement(no);
    expect([life(no, "p1").length, hand(no, "p1").length]).toEqual([3, 1]);
  });
  it("does not save another type, a Capone Bege, or a loser of a battle", () => {
    for (const [id, mine] of [["m", [B, "m:EB01-032"]], ["b", [B]], ["m", [B, "m:OP11-048"]]] as [string, string[]][]) {
      const g = removed(id, KO5, { mine });
      expect(mayReplace(g)).toBe(false);
      expect([board(g, "p1").includes(id), life(g, "p1").length]).toEqual([false, 3]);
    }
    const g = set({ turn: "p2", mine: [B, "m:OP14-008!"], theirs: ["x:EB01-041"] });
    strike(g, "x", "m");
    expect([mayReplace(g), board(g, "p1"), life(g, "p1").length]).toEqual([false, ["b"], 3]);
  });
});

describe("OP14-054 Fisher Tiger", () => {
  const N = "OP14-054";
  it("played under a Fish-Man Leader, draws three; not under another", () => {
    expect(hand(use({ lead: "OP14-040", hand: [`e:${N}`] }), "p1")).toEqual([top(1), top(2), top(3)]);
    expect(hand(use({ lead: "OP11-022", hand: [`e:${N}`] }), "p1")).toEqual([]);
  });
  const end = (n: number, turn: PlayerId = "p1") => {
    const g = set({ turn, mine: [`f:${N}`], hand: events(n) });
    g.pass();
    return g;
  };
  it("ending the turn with seven in hand, its player trashes two of choice", () => {
    const g = end(7);
    expect(canDecline(g)).toBe(false);
    choose(g, "ev6", "ev0");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["ev1", "ev2", "ev3", "ev4", "ev5"], ["ev0", "ev6"]]);
    expect(g.state.turn).toBe(12);
  });
  it("FAQ: with five or fewer trashes nothing", () => {
    for (const n of [5, 2]) {
      const g = end(n);
      expect([g.state.turn, hand(g, "p1").length]).toEqual([12, n]);
    }
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = end(8, "p2");
    expect([g.state.turn, trash(g, "p1")]).toEqual([13, []]);
  });
});

describe("OP17-002 Atmos", () => {
  it("has 3000 more on the opponent's turn only", () => {
    const g = set({ mine: ["a:OP17-002", "m:FIX-001"] });
    expect(pw(g, "a")).toBe(6000);
    untilTurn(g, 12);
    expect([pw(g, "a"), pw(g, "m"), pw(g, ME)]).toEqual([9000, 2000, 5000]);
    untilTurn(g, 13);
    expect(pw(g, "a")).toBe(6000);
  });
  it("counts it in battle: 8000 fails, 9000 wins", () => {
    const by = (x: string) => {
      const g = set({ turn: "p2", mine: ["a:OP17-002!"], theirs: [`x:${x}`] });
      strike(g, "x", "a");
      return board(g, "p1");
    };
    expect([by("EB01-041"), by("EB02-043")]).toEqual([["a"], []]);
  });
});

describe("OP17-069 Jack", () => {
  const N = "OP17-069";
  const foes = ["up:EB01-041", "down:FIX-001!"];
  const go = (lead = "OP08-057") => use({ lead, hand: [`e:${N}`], theirs: foes });
  it("on the turn it is played attacks Characters, not the Leader", () => {
    const g = go();
    decline(g);
    expect([canAttack(g, "e", "down"), canAttack(g, "e", "up"), canAttack(g, "e", FOE)]).toEqual([true, false, false]);
    untilTurn(g, 13);
    expect(canAttack(g, "e", FOE)).toBe(true);
  });
  it("returning a DON!!, takes 2000 from an opposing Character for the turn", () => {
    const g = go();
    pay(g, 1);
    expect(targets(g)).toEqual(["down", "up"]);
    take(g, "up");
    expect([don(g), pw(g, "up", "p2")]).toEqual([9, 6000]);
    untilTurn(g, 12);
    expect(pw(g, "up", "p2")).toBe(8000);
  });
  it("may refuse the cost, or choose nobody", () => {
    const g = go();
    decline(g);
    expect([don(g), pw(g, "up", "p2")]).toEqual([10, 8000]);
    const h = go();
    pay(h, 1);
    decline(h);
    expect([don(h), pw(h, "up", "p2")]).toEqual([9, 8000]);
  });
  it("under another Leader takes no power, and still attacks Characters", () => {
    const g = go("OP11-062");
    finishYes(g);
    expect([pw(g, "up", "p2"), pw(g, "down", "p2")]).toEqual([8000, 2000]);
    expect(canAttack(g, "e", "down")).toBe(true);
  });
});

describe("ST10-015 Gum-Gum Giant Sumo Slap", () => {
  const go = (t: Table = {}) => {
    const g = set({ turn: "p2", hand: ["e:ST10-015"], mine: ["m:FIX-001"], theirs: ["two:FIX-001", "three:EB01-005", "raised:FIX-001"], foeDon: { active: 1, on: { raised: 1 } }, ...t });
    attackOn(g);
    counterEvent(g, "e");
    return g;
  };
  it("gives 2000 for the battle and K.O.s an opposing Character that has 2000 power or less now", () => {
    const g = go();
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(7000);
    expect(targets(g)).toEqual(["two"]);
    take(g, "two");
    expect(board(g, "p2")).toEqual(["three", "raised"]);
    settle(g);
    expect([pw(g, ME), life(g, "p1").length]).toEqual([5000, 3]);
  });
  it("each half may choose nobody", () => {
    const g = go();
    decline(g);
    expect(targets(g)).toEqual(["two"]);
    decline(g);
    expect([defense(g), board(g, "p2").length]).toEqual([5000, 3]);
  });
});

describe("ST37-006 Portgas.D.Ace", () => {
  const N = "ST37-006";
  it("blocks, unless it is rested", () => {
    for (const [spec, can] of [[`a:${N}`, true], [`a:${N}!`, false]] as [string, boolean][]) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "a")).toBe(can);
    }
  });
  it("played, takes 3000 from an opposing Character for the turn, never from the Leader", () => {
    const g = use({ hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: ["x:EB01-041", "y:FIX-001"] });
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([pw(g, "x", "p2"), pw(g, "y", "p2"), canAttack(g, "e")]).toEqual([5000, 2000, false]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
  it("may choose nobody", () => {
    const g = use({ hand: [`e:${N}`], theirs: ["x:EB01-041"] });
    decline(g);
    expect(pw(g, "x", "p2")).toBe(8000);
  });
});

describe("ST38-005 Miss Doublefinger(Zala)", () => {
  const N = "ST38-005";
  const looked = ["a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001"];
  /** Puts the looked cards back in that order, on top (0) or at the bottom (3). */
  const put = (g: Game, perm: string, where: 0 | 3) => {
    const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.endsWith(`|${where}`));
    const [optionId, actionId] = [asked.type === "resolve-effect" ? asked.optionId : "", asked.actionId].map((s) =>
      s.replace(/order:[^|]*/, `order:${perm}`),
    ) as [string, string];
    g.submit({ ...asked, optionId, actionId } as typeof asked);
  };
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`z:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "z")).toBe(true);
  });
  it("played, can leave any of the three on top and draws it, then trashes one", () => {
    const drawn = ["0,1,2", "0,2,1", "1,2,0"].map((perm) => {
      const g = use({ hand: [`e:${N}`, "h:FIX-002"], top: looked });
      put(g, perm, 0);
      const got = targets(g).filter((id) => id !== "h");
      take(g, "h");
      expect([hand(g, "p1"), trash(g, "p1")]).toEqual([got, ["h"]]);
      expect(sorted([...got, ...deck(g, "p1").slice(0, 2)])).toEqual(["a", "b", "c"]);
      return got[0]!;
    });
    expect(sorted(drawn)).toEqual(["a", "b", "c"]);
  });
  it("can put them at the bottom, all together (FAQ), and draws the next one", () => {
    const g = use({ hand: [`e:${N}`, "h:FIX-002"], top: looked });
    expect(offers(g).map((o) => o.split("|")[1])).toEqual(["0", "3"]);
    put(g, "2,0,1", 3);
    expect(bottom(g, 3)).toEqual(["c", "a", "b"]);
    expect(targets(g)).toEqual(["d", "h"]);
    take(g, "d");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["h"], ["d"]]);
  });
  it("K.O.'d in battle does the same", () => {
    const g = set({ turn: "p2", mine: [`z:${N}!`], theirs: ["x:EB01-041"], hand: ["h:FIX-002"], top: looked });
    strike(g, "x", "z");
    put(g, "0,1,2", 3);
    take(g, "h");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["d"], ["h", "z"]]);
  });
  it("K.O.'d by its own Leader's effect, does it after the Leader's draw", () => {
    const g = set({ lead: "ST38-001", mine: [`z:${N}`], top: ["first:FIX-002", ...looked] });
    activate(g, ME);
    yes(g, "z");
    expect(hand(g, "p1")).toEqual(["first"]);
    put(g, "0,1,2", 3);
    take(g, "first");
    expect([hand(g, "p1"), sorted(bottom(g, 3))]).toEqual([["d"], ["a", "b", "c"]]);
  });
});

describe("EB02-021 Gum-Gum Giant Pistol", () => {
  const N = "EB02-021";
  const mine = ["s:ST14-005!", "s2:ST14-010!", "o:FIX-001!"];
  const go = () => use({ lead: "ST14-001", hand: [`e:${N}`], mine });
  it("[Main] gives a Straw Hat Character 6000 for the turn; it stays rested in the next Refresh Phase only", () => {
    const g = go();
    expect(targets(g)).toEqual(["s", "s2"]);
    take(g, "s");
    expect([pw(g, "s"), pw(g, "s2")]).toEqual([12000, 7000]);
    untilTurn(g, 12);
    expect(pw(g, "s")).toBe(6000);
    untilTurn(g, 13);
    expect(["s", "s2", "o"].map((id) => isRested(g, "p1", id))).toEqual([true, false, false]);
    untilTurn(g, 15);
    expect(isRested(g, "p1", "s")).toBe(false);
  });
  it("may choose nobody, and then all become active", () => {
    const g = go();
    decline(g);
    expect(pw(g, "s")).toBe(6000);
    untilTurn(g, 13);
    expect(["s", "s2"].map((id) => isRested(g, "p1", id))).toEqual([false, false]);
  });
  it("[Trigger] rests an opposing Character of cost 4 or less", () => {
    const g = hit(N, { theirs: ["four:EB02-034", "five:EB01-032"] });
    expect(triggerTargets(g)).toEqual(["four"]);
    triggerOn(g, "four");
    expect(isRested(g, "p2", "four")).toBe(true);
  });
});

describe("EB04-040 Flame Dragon Torch", () => {
  const N = "EB04-040";
  const theirs = ["x:P-041", "y:FIX-001"];
  const go = (t: Table = {}) => use({ hand: [`e:${N}`], mine: ["k:P-010", "m:FIX-001"], theirs, ...t });
  it("[Main] resting six DON!!, gives a Kaido 3000 for the turn, then rests any opposing Character", () => {
    const g = go({ lead: "OP17-058" });
    accept(g);
    expect(active(g, "p1")).toBe(3);
    expect(targets(g)).toEqual(["k", ME]);
    take(g, "k");
    expect(pw(g, "k")).toBe(12000);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([isRested(g, "p2", "x"), isRested(g, "p2", "y")]).toEqual([true, false]);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(9000);
  });
  it("FAQ: without a Kaido still rests a Character", () => {
    const g = go({ mine: ["m:FIX-001"] });
    accept(g);
    choose(g, "y");
    expect([active(g, "p1"), isRested(g, "p2", "y"), pw(g, "m")]).toEqual([3, true, 2000]);
  });
  it("[Main] can be refused, both choices may be nobody, and seven DON!! are needed in all", () => {
    const no = go();
    decline(no);
    expect(active(no, "p1")).toBe(9);
    const none = go();
    accept(none);
    decline(none);
    decline(none);
    expect([pw(none, "k"), isRested(none, "p2", "x")]).toEqual([9000, false]);
    const g = set({ hand: [`e:${N}`], theirs, don: { active: 6 } });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect([isRested(g, "p2", "x"), isRested(g, "p2", "y")]).toEqual([false, false]);
  });
  const counter = (d: Dons = { active: 2 }) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["m:FIX-001"], don: d });
    attackOn(g);
    counterEvent(g, "e");
    return g;
  };
  it("[Counter] returning a DON!!, gives the Leader 4000 for the battle", () => {
    const g = counter();
    pay(g, 1);
    expect([defense(g), don(g)]).toEqual([9000, 1]);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] can be refused", () => {
    const g = counter();
    decline(g);
    expect([defense(g), don(g)]).toEqual([5000, 2]);
  });
});
