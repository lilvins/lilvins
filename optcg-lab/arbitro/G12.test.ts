// Referee tests, group G12: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, menu, offers, power, take } from "./table.js";
import {
  accept,
  activate,
  active,
  bare,
  block,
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

describe("EB04-030 Kaido", () => {
  const N = "EB04-030";
  /** p2 K.O.s a Character of cost 7 or less, paying with a Life card. */
  const zap = (g: Game, target: string) => {
    play(g, "ko");
    accept(g);
    choose(g, "p2-life-1", target);
  };
  const KO7 = "ko:OP08-117";
  it("returning a DON!! saves it from a K.O. by an effect", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], foeHand: [KO7] });
    zap(g, "k");
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    pay(g, 1);
    expect(board(g, "p1")).toEqual(["k"]);
    expect([don(g), don(g, "p2")]).toEqual([9, 10]);
  });
  it("saves it in battle too, and can be refused", () => {
    const start = () => {
      const g = set({ turn: "p2", mine: [`k:${N}!`], theirs: ["a:OP05-044"] });
      strike(g, "a", "k");
      expect(tails(g)).toEqual(["k", "skip"]);
      return g;
    };
    const g = start();
    pick(g, "k");
    pay(g, 1);
    expect([board(g, "p1").length, don(g)]).toEqual([1, 9]);
    const no = start();
    decline(no);
    expect(trash(no, "p1")).toEqual(["k"]);
    expect(don(no)).toBe(10);
  });
  it("a DON!! given to a card can be returned; without DON!! on the field it is K.O.'d", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], foeHand: [KO7], don: { on: { k: 1 } } });
    zap(g, "k");
    replaceIt(g);
    pay(g, 1);
    expect([board(g, "p1").length, don(g)]).toEqual([1, 0]);
    const none = set({ turn: "p2", mine: [`k:${N}`], foeHand: [KO7], don: {} });
    zap(none, "k");
    expect(trash(none, "p1")).toEqual(["k"]);
  });
  it("does not save another Character, nor itself from going to the Life cards", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`, "a:FIX-001"], foeHand: [KO7] });
    zap(g, "a");
    expect(trash(g, "p1")).toEqual(["a"]);
    const l = set({ turn: "p2", foe: "OP12-020", mine: [`k:${N}`], foeHand: ["ko:OP12-117"] });
    play(l, "ko");
    finishYes(l);
    expect(board(l, "p1")).toEqual([]);
    expect(don(l)).toBe(10);
  });
  it("played for two DON!!, can attack at once and rests a Character of cost 7, not 8", () => {
    const g = set({ lead: "OP08-057", hand: [`k:${N}`], theirs: ["a:EB02-043", "b:OP05-044"] });
    play(g, "k");
    pay(g, 2);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "b"), don(g)]).toEqual([true, false, 8]);
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
  it("may rest nobody, or refuse the cost and gain nothing", () => {
    const g = set({ lead: "OP08-057", hand: [`k:${N}`], theirs: ["a:FIX-001"] });
    play(g, "k");
    pay(g, 2);
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(false);
    expect(canAttack(g, "k")).toBe(true);
    const no = set({ lead: "OP08-057", hand: [`k:${N}`], theirs: ["a:FIX-001"] });
    play(no, "k");
    decline(no);
    expect(offers(no)).toEqual([]);
    expect([don(no), canAttack(no, "k")]).toEqual([10, false]);
  });
  it("under a Leader of another type neither attacks at once nor rests anyone", () => {
    const g = set({ hand: [`k:${N}`], theirs: ["a:FIX-001"] });
    play(g, "k");
    pay(g, 2);
    finishYes(g);
    expect([canAttack(g, "k"), isRested(g, "p2", "a")]).toEqual([false, false]);
  });
});

describe("PRB02-014 Sabo", () => {
  const N = "PRB02-014";
  const pile = (n: number) => Array.from({ length: n }, (_, i) => `x${i}:FIX-001`);
  it("costs 3 with 15 cards in the trash, 6 with 14", () => {
    const g = set({ hand: [`s:${N}`], trash: pile(15), don: { active: 3 } });
    play(g, "s");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 3]);
    expect(canPlay(set({ hand: [`s:${N}`], trash: pile(15), don: { active: 2 } }), "s")).toBe(false);
    expect(canPlay(set({ hand: [`s:${N}`], trash: pile(14), don: { active: 5 } }), "s")).toBe(false);
    expect(canPlay(set({ hand: [`s:${N}`], trash: pile(14), don: { active: 6 } }), "s")).toBe(true);
  });
  it("does not count the opponent's trash, and costs 6 on the field", () => {
    expect(canPlay(set({ hand: [`s:${N}`], foeTrash: pile(20), don: { active: 5 } }), "s")).toBe(false);
    const g = set({ mine: [`s:${N}`], trash: pile(20) });
    expect(cost(g.state, "p1", "s")).toBe(6);
  });
  it("FAQ: Scarlet, trashed as the fifteenth card, can play it", () => {
    const g = set({ mine: ["r:EB01-042"], hand: [`s:${N}`], trash: pile(14) });
    activate(g, "r");
    accept(g);
    choose(g, "s");
    expect(board(g, "p1")).toEqual(["s"]);
    const no = set({ mine: ["r:EB01-042"], hand: [`s:${N}`], trash: pile(13) });
    if (canActivate(no, "r")) activate(no, "r");
    finishYes(no);
    expect(hand(no, "p1")).toEqual(["s"]);
  });
  it("blocks when active, not when rested", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`] });
    attack(g, FOE, ME);
    block(g, "s");
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(isRested(g, "p1", "s")).toBe(true);
    const no = set({ turn: "p2", mine: [`s:${N}!`] });
    attack(no, FOE, ME);
    expect(canBlock(no, "s")).toBe(false);
  });
});

describe("ST16-004 Shanks", () => {
  const N = "ST16-004";
  const field = { hand: [`s:${N}`], mine: ["m:FIX-001!"], theirs: ["a:OP09-004!", "b:FIX-001!", "c:FIX-001"] };
  it("K.O.s one rested Character of any cost, never an active one or its own", () => {
    const g = set(field);
    play(g, "s");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
    expect(board(g, "p2")).toEqual(["b", "c"]);
    expect(offers(g)).toEqual([]);
  });
  it("may K.O. nobody", () => {
    const g = set(field);
    play(g, "s");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("asks nothing when all are active", () => {
    const g = set({ ...field, theirs: ["c:FIX-001"] });
    play(g, "s");
    expect(targets(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["c"]);
  });
});

describe("EB05-018 Rebecca", () => {
  const N = "EB05-018";
  const field = { hand: [`r:${N}`], mine: ["m:FIX-001!"], theirs: ["six:EB01-041!", "sev:EB02-043!", "act:FIX-001", "o:FIX-001!"] };
  it("offers the opponent's rested Characters of cost 6 or less", () => {
    const g = set(field);
    play(g, "r");
    expect(targets(g)).toEqual(["o", "six"]);
  });
  it("the chosen one stays rested in the next Refresh Phase only", () => {
    const g = set(field);
    play(g, "r");
    take(g, "six");
    untilTurn(g, 12);
    expect(["six", "sev", "o"].map((id) => isRested(g, "p2", id))).toEqual([true, false, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "six")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = set(field);
    play(g, "r");
    decline(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "six")).toBe(false);
  });
});

describe("OP06-091 Victoria Cindry", () => {
  const N = "OP06-091";
  it("under a Thriller Bark Leader trashes the top five of its own deck", () => {
    const g = set({ lead: "OP06-080", hand: [`v:${N}`] });
    play(g, "v");
    finishYes(g);
    expect([...trash(g, "p1")].sort()).toEqual([1, 2, 3, 4, 5].map((n) => top(n)));
    expect([deck(g, "p1").length, deck(g, "p2").length, trash(g, "p2").length]).toEqual([15, 20, 0]);
  });
  it("does nothing under another Leader", () => {
    const g = set({ hand: [`v:${N}`] });
    play(g, "v");
    expect(trash(g, "p1")).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(20);
  });
  it("does nothing when it is already on the field", () => {
    const g = set({ lead: "OP06-080", mine: [`v:${N}`] });
    expect(canActivate(g, "v")).toBe(false);
  });
});

describe("OP07-101 Shaka", () => {
  const N = "OP07-101";
  it("blocks when active, not when rested", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`] });
    attack(g, FOE, ME);
    block(g, "s");
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(board(g, "p1")).toEqual(["s"]);
    const no = set({ turn: "p2", mine: [`s:${N}!`] });
    attack(no, FOE, ME);
    expect(canBlock(no, "s")).toBe(false);
  });
  it("from Life under Vegapunk is played free and active", () => {
    const g = hit(N, { lead: "OP07-097", don: {} });
    expect(canTrigger(g)).toBe(true);
    trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect(isRested(g, "p1", "t")).toBe(false);
  });
  it("from Life under another Leader is not played", () => {
    const g = hit(N, { lead: "OP12-081" });
    if (canTrigger(g)) trigger(g);
    settle(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("the [Trigger] can be declined: the card goes to the hand", () => {
    const g = hit(N, { lead: "OP07-097" });
    settle(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], ["t"]]);
  });
});

describe("OP09-011 Hongo", () => {
  const N = "OP09-011";
  it("rests to take 2000 from an opposing Character for the turn", () => {
    const g = set({ lead: "OP09-001", mine: [`h:${N}*`, "m:FIX-001"], theirs: ["a:OP05-044", "b:FIX-001"] });
    activate(g, "h");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), isRested(g, "p1", "h"), canActivate(g, "h")]).toEqual([8000, true, false]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
  it("may choose nobody", () => {
    const g = set({ lead: "OP09-001", mine: [`h:${N}`], theirs: ["a:OP05-044"] });
    activate(g, "h");
    accept(g);
    decline(g);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
  it("lowers nobody under another Leader, and needs to be active", () => {
    const g = set({ mine: [`h:${N}`], theirs: ["a:OP05-044"] });
    if (canActivate(g, "h")) activate(g, "h");
    finishYes(g);
    expect(pw(g, "a", "p2")).toBe(10000);
    expect(canActivate(set({ lead: "OP09-001", mine: [`h:${N}!`], theirs: ["a:OP05-044"] }), "h")).toBe(false);
  });
});

describe("OP10-032 Tashigi", () => {
  const N = "OP10-032";
  const under = (event: string, target: string, mine: string[]) => {
    const g = set({ turn: "p2", mine, foeHand: [event] });
    hitBy(g, target);
    return g;
  };
  it("rests to save another green Character from a K.O. or a return to the hand", () => {
    for (const event of [KO5, BOUNCE6]) {
      const g = under(event, "a", [`t:${N}`, "a:EB01-018"]);
      expect(mayReplace(g)).toBe(true);
      replaceIt(g);
      expect(board(g, "p1")).toEqual(["t", "a"]);
      expect([isRested(g, "p1", "t"), isRested(g, "p1", "a")]).toEqual([true, false]);
    }
  });
  it("can be refused", () => {
    const g = under(KO5, "a", [`t:${N}`, "a:EB01-018"]);
    refuseReplacement(g);
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(isRested(g, "p1", "t")).toBe(false);
  });
  it("cannot when it is already rested", () => {
    const g = under(KO5, "a", [`t:${N}!`, "a:EB01-018"]);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
  it("does not save itself, another Tashigi or a Character of another colour", () => {
    expect(trash(under(KO5, "t", [`t:${N}`]), "p1")).toEqual(["t"]);
    expect(trash(under(KO5, "a", [`t:${N}`, "a:EB05-015"]), "p1")).toEqual(["a"]);
    expect(trash(under(KO5, "a", [`t:${N}`, "a:EB02-001"]), "p1")).toEqual(["a"]);
  });
  it("does not save from a battle or from the player's own effect", () => {
    const g = set({ turn: "p2", mine: [`t:${N}`, "a:FIX-001!", "gr:OP08-027!"] });
    strike(g, FOE, "gr");
    settle(g);
    expect(trash(g, "p1")).toEqual(["gr"]);
    const own = set({ mine: [`t:${N}`, "a:OP08-027"], hand: ["e:OP05-057"] });
    play(own, "e");
    choose(own, ME, "a");
    expect(board(own, "p1")).toEqual(["t"]);
  });
  it("FAQ: K.O.'d together with another green Character, it can still save that one", () => {
    const g = set({ turn: "p2", mine: [`t:${N}`, "a:OP08-035"], theirs: ["k:OP08-119"] });
    attack(g, "k", ME);
    accept(g);
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    finish(g);
    expect(board(g, "p1")).toEqual(["a"]);
  });
});

describe("OP13-021 Gum-Gum Gatling Gun", () => {
  const N = "OP13-021";
  it("gives a rested DON!! to a Luffy, then takes 2000 from an opposing Character for the turn", () => {
    const g = set({ lead: "OP13-001", hand: [`e:${N}`], mine: ["l:OP10-111", "o:FIX-001"], theirs: ["a:OP05-044"] });
    play(g, "e");
    mostDon(g);
    expect(targets(g)).toEqual(["l", ME]);
    take(g, "l");
    choose(g, "a");
    expect([given(g, "l"), given(g, ME), rested(g, "p1"), active(g, "p1")]).toEqual([1, 0, 0, 9]);
    expect(pw(g, "a", "p2")).toBe(8000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
  it("without a Luffy still lowers a Character", () => {
    const g = set({ hand: [`e:${N}`], mine: ["o:FIX-001"], theirs: ["a:OP05-044"] });
    play(g, "e");
    if (targets(g).length === 0) decline(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(pw(g, "a", "p2")).toBe(8000);
    expect(rested(g, "p1")).toBe(1);
  });
  it("may give no DON!! and still lower a Character, or the other way round", () => {
    const g = set({ lead: "OP13-001", hand: [`e:${N}`], theirs: ["a:OP05-044"] });
    play(g, "e");
    decline(g);
    choose(g, "a");
    expect([given(g, ME), pw(g, "a", "p2")]).toEqual([0, 8000]);
    const b = set({ lead: "OP13-001", hand: [`e:${N}`], theirs: ["a:OP05-044"] });
    play(b, "e");
    mostDon(b);
    choose(b, ME);
    decline(b);
    expect([given(b, ME), pw(b, "a", "p2")]).toEqual([1, 10000]);
  });
  it("from Life takes 2000 for the turn", () => {
    const g = hit(N, { theirs: ["a:OP05-044", "b:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["a", "b"]);
    triggerOn(g, "a");
    settle(g);
    expect([pw(g, "a", "p2"), trash(g, "p1")]).toEqual([8000, ["t"]]);
    untilTurn(g, 13);
    expect(pw(g, "a", "p2")).toBe(10000);
  });
});

describe("OP14-097 Hurry Up and Make Me the Pirate King!", () => {
  const N = "OP14-097";
  it("takes a Thriller Bark card among the top three and trashes the rest", () => {
    const g = set({ hand: [`e:${N}`], top: ["a:OP06-094", "b:FIX-001", "c:OP06-098", "d:OP06-094"] });
    play(g, "e");
    expect(tails(g).filter((o) => o.length === 1)).toEqual(["a", "c"]);
    pick(g, "c");
    finish(g);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "b", "e"]);
    expect(deck(g, "p1")[0]).toBe("d");
  });
  it("never offers another copy of itself", () => {
    const g = set({ hand: [`e:${N}`], top: [`a:${N}`, "b:FIX-001", "c:FIX-001"] });
    play(g, "e");
    expect(tails(g)).not.toContain("a");
    finish(g);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "b", "c", "e"]);
  });
  it("may take nothing; all three are trashed", () => {
    const g = set({ hand: [`e:${N}`], top: ["a:OP06-094", "b:FIX-001", "c:FIX-001"] });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "b", "c", "e"]);
  });
  it("from Life does the same", () => {
    const g = hit(N, { top: ["a:OP06-094", "b:FIX-001", "c:FIX-001"] });
    trigger(g);
    pick(g, "a");
    finish(g);
    settle(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(sorted(trash(g, "p1"))).toEqual(["b", "c", "t"]);
  });
});

describe("OP16-012 Benn.Beckman", () => {
  const N = "OP16-012";
  const field = { lead: "OP09-001", hand: [`b:${N}`, "s:P-016", "o:FIX-001", "g:OP09-016"] };
  it("rests one more DON!! to play a Shanks of any cost free", () => {
    const g = set(field);
    play(g, "b");
    accept(g);
    expect(targets(g)).toEqual(["s"]);
    take(g, "s");
    expect(board(g, "p1")).toEqual(["b", "s"]);
    expect([isRested(g, "p1", "s"), active(g, "p1"), rested(g, "p1")]).toEqual([false, 4, 6]);
  });
  it("may refuse the cost, or pay and play nobody", () => {
    const g = set(field);
    play(g, "b");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["b"], 5]);
    const p = set(field);
    play(p, "b");
    take(p, "apply");
    decline(p);
    expect([board(p, "p1"), active(p, "p1")]).toEqual([["b"], 4]);
  });
  it("plays nobody with nine DON!! on the field, or under another Leader", () => {
    for (const other of [{ ...field, don: { active: 9 } }, { ...field, lead: "FIX-LEADER-R" }]) {
      const g = set(other);
      play(g, "b");
      finishYes(g);
      expect(board(g, "p1")).toEqual(["b"]);
    }
  });
  it("counts given and rested DON!! for the ten, and needs an active one for the cost", () => {
    const g = set({ ...field, don: { active: 6, rested: 2, leader: 2 } });
    play(g, "b");
    finishYes(g);
    expect(board(g, "p1")).toEqual(["b", "s"]);
    const no = set({ ...field, don: { active: 5, rested: 5 } });
    play(no, "b");
    finishYes(no);
    expect(board(no, "p1")).toEqual(["b"]);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`] });
    attack(g, FOE, ME);
    block(g, "b");
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("OP16-103 Van Augur", () => {
  const N = "OP16-103";
  const fall = (t: Table = {}) => {
    const g = set({ turn: "p2", lead: "OP16-080", mine: [`v:${N}!`], theirs: ["a:OP05-044"], ...t });
    strike(g, FOE, "v");
    return g;
  };
  it("K.O.'d on the opponent's turn draws and takes 3000 from a Leader or Character for the turn", () => {
    const g = fall();
    accept(g);
    expect(targets(g)).toEqual(["a", FOE]);
    take(g, "a");
    settle(g);
    expect([hand(g, "p1"), trash(g, "p1"), pw(g, "a", "p2")]).toEqual([[top()], ["v"], 7000]);
    untilTurn(g, 13);
    expect(pw(g, "a", "p2")).toBe(10000);
    const l = fall();
    accept(l);
    take(l, FOE);
    expect(pw(l, FOE, "p2")).toBe(2000);
  });
  it("may lower nobody and still draws", () => {
    const g = fall();
    accept(g);
    decline(g);
    expect([hand(g, "p1"), pw(g, "a", "p2"), pw(g, FOE, "p2")]).toEqual([[top()], 10000, 5000]);
  });
  it("does nothing under another Leader", () => {
    const g = fall({ lead: "FIX-LEADER-R" });
    settle(g);
    expect([hand(g, "p1"), trash(g, "p1"), pw(g, "a", "p2")]).toEqual([[], ["v"], 10000]);
  });
  it("from Life does the same, with the type of the Leader checked", () => {
    const g = hit(N, { lead: "OP16-080", theirs: ["a:OP05-044"] });
    trigger(g);
    accept(g);
    expect(targets(g)).toEqual(["a", FOE]);
    take(g, "a");
    settle(g);
    expect([hand(g, "p1"), trash(g, "p1"), pw(g, "a", "p2")]).toEqual([[top()], ["t"], 7000]);
    const no = hit(N, { theirs: ["a:OP05-044"] });
    if (canTrigger(no)) trigger(no);
    settle(no);
    expect([hand(no, "p1").includes(top()), pw(no, "a", "p2")]).toEqual([false, 10000]);
  });
  it("does nothing when K.O.'d on its own turn", () => {
    const g = set({ lead: "OP16-080", mine: [`v:${N}`, "k:OP08-119"], theirs: ["a:OP05-044"] });
    attack(g, "k", FOE);
    finishYes(g);
    expect([trash(g, "p1"), hand(g, "p1"), pw(g, FOE, "p2")]).toEqual([["v"], [], 5000]);
  });
});

describe("OP17-117 Maser Saber", () => {
  const N = "OP17-117";
  const guard = (t: Table) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], ...t });
    attackOn(g);
    return g;
  };
  it("gives 3000 to a Linlin for the battle", () => {
    const g = guard({ lead: "OP17-099", mine: ["c:ST20-005", "o:EB01-055"] });
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["c", ME]);
    take(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("helps no other card", () => {
    const g = guard({ mine: ["o:EB01-055"] });
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(defense(g)).toBe(5000);
  });
  const strike3 = (n: number) => {
    const g = hit(N, { theirs: ["six:EB01-041", "sev:EB02-043", "x:FIX-001"], foeHand: Array.from({ length: n }, (_, i) => `h${i}:FIX-001`) });
    trigger(g);
    return g;
  };
  it("from Life lets the opponent trash three cards of their choice to avoid the K.O.", () => {
    const g = strike3(4);
    expect(g.player).toBe("p2");
    take(g, "trash");
    choose(g, "h0", "h2", "h3");
    settle(g);
    expect([hand(g, "p2"), board(g, "p2").length]).toEqual([["h1"], 3]);
  });
  it("from Life, when the opponent refuses, K.O.s one Character of cost 6 or less", () => {
    const g = strike3(3);
    take(g, "decline");
    expect(g.player).toBe("p1");
    expect(targets(g)).toEqual(["six", "x"]);
    take(g, "six");
    settle(g);
    expect([hand(g, "p2").length, board(g, "p2")]).toEqual([3, ["sev", "x"]]);
  });
  it("from Life, may K.O. nobody", () => {
    const g = strike3(3);
    take(g, "decline");
    decline(g);
    settle(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("FAQ: with two cards in the opponent's hand the K.O. cannot be avoided", () => {
    const g = strike3(2);
    if (g.player === "p2") take(g, "decline");
    expect(g.player).toBe("p1");
    take(g, "six");
    settle(g);
    expect(board(g, "p2")).toEqual(["sev", "x"]);
  });
  it("FAQ: the opponent may trash those two cards all the same", () => {
    const g = strike3(2);
    expect(g.player).toBe("p2");
    take(g, "trash");
    choose(g, "h0", "h1");
    expect([g.player, hand(g, "p2"), targets(g)]).toEqual(["p1", [], ["six", "x"]]);
  });
});

describe("EB05-043 Perona", () => {
  const N = "EB05-043";
  const fall = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`p:${N}`], theirs: ["six:EB01-041", "sev:EB02-043"], foeHand: [KO5], ...t });
    hitBy(g, "p");
    return g;
  };
  /** Names the mode first or the card first, however it is asked. */
  const mode = (g: Game, word: RegExp, id: string) => {
    for (let i = 0; i < 4 && g.player === "p1" && offers(g).length > 0; i += 1) {
      const all = g.legalActions(g.player).filter((a) => a.type === "resolve-effect");
      const best =
        all.find((a) => word.test(a.summary) && a.optionId.includes(id)) ??
        all.find((a) => word.test(a.summary)) ??
        all.find((a) => a.optionId.includes(id)) ??
        all[0]!;
      g.submit(best);
    }
  };
  it("K.O.'d by an effect, K.O.s a Character of cost 6", () => {
    const g = fall();
    mode(g, /K\.O\./, "six");
    expect(trash(g, "p2")).toContain("six");
    expect(board(g, "p2")).toEqual(["sev"]);
  });
  it("or rests it instead", () => {
    const g = fall();
    mode(g, /[Rr]est/, "six");
    expect(isRested(g, "p2", "six")).toBe(true);
    expect(isRested(g, "p2", "sev")).toBe(false);
  });
  it("may do nothing, and never reaches a cost of 7", () => {
    const g = fall();
    if (!canDecline(g)) take(g, "ko");
    expect(targets(g).some((o) => o.includes("sev"))).toBe(false);
    decline(g);
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toHaveLength(2);
    expect(isRested(g, "p2", "six")).toBe(false);
    const no = fall({ theirs: ["sev:EB02-043"] });
    finishYes(no);
    expect(board(no, "p2")).toEqual(["sev"]);
    expect(isRested(no, "p2", "sev")).toBe(false);
  });
  it("works in battle, not when returned to the hand", () => {
    const g = set({ turn: "p2", mine: [`p:${N}!`], theirs: ["six:EB01-041"] });
    strike(g, FOE, "p");
    expect(offers(g).length).toBeGreaterThan(0);
    const no = fall({ foeHand: [BOUNCE6] });
    expect(g.player).toBe("p1");
    expect([no.player, hand(no, "p1"), offers(no)]).toEqual(["p2", ["p"], []]);
  });
});

describe("OP07-098 Atlas", () => {
  const N = "OP07-098";
  const hitAtlas = (mine: number, foe: number) => {
    const g = set({ turn: "p2", mine: [`a:${N}!`], theirs: ["b:OP05-044"], life: mine, foeLife: foe });
    strike(g, "b", "a");
    settle(g);
    return board(g, "p1");
  };
  it("survives a lost battle only with less Life than the opponent", () => {
    expect(hitAtlas(2, 3)).toEqual(["a"]);
    expect(hitAtlas(3, 3)).toEqual([]);
    expect(hitAtlas(4, 3)).toEqual([]);
  });
  it("is still K.O.'d by an effect", () => {
    const g = set({ turn: "p2", mine: [`a:${N}`], life: 1, foeHand: [KO5] });
    hitBy(g, "a");
    expect(trash(g, "p1")).toEqual(["a"]);
  });
  it("from Life is played under Vegapunk only", () => {
    const g = hit(N, { lead: "OP07-097" });
    trigger(g);
    finishYes(g);
    expect([board(g, "p1"), isRested(g, "p1", "t")]).toEqual([["t"], false]);
    const no = hit(N);
    if (canTrigger(no)) trigger(no);
    settle(no);
    expect(board(no, "p1")).toEqual([]);
  });
});

describe("OP10-075 Foxy", () => {
  const N = "OP10-075";
  const use = (don: Dons, foeDon: Dons) => {
    const g = set({ mine: [`f:${N}*`], don, foeDon });
    if (canActivate(g, "f")) activate(g, "f");
    finishYes(g);
    return g;
  };
  it("is trashed to draw with fewer or as many DON!! as the opponent", () => {
    for (const n of [4, 5]) {
      const g = use({ active: n }, { active: 5 });
      expect([hand(g, "p1"), trash(g, "p1"), board(g, "p1")]).toEqual([[top()], ["f"], []]);
    }
  });
  it("counts rested and given DON!! too", () => {
    expect(hand(use({ active: 1, rested: 1, leader: 3 }, { active: 4 }), "p1")).toEqual([]);
    expect(hand(use({ active: 5 }, { rested: 3, leader: 2 }), "p1")).toEqual([top()]);
  });
  it("draws nothing with one DON!! more", () => {
    expect(hand(use({ active: 6 }, { active: 5 }), "p1")).toEqual([]);
  });
  it("can be used when rested", () => {
    const g = set({ mine: [`f:${N}!`] });
    activate(g, "f");
    accept(g);
    expect(hand(g, "p1")).toEqual([top()]);
  });
});

describe("OP12-026 Kuina", () => {
  const N = "OP12-026";
  const zoro = (t: Table = {}) => {
    const g = set({ lead: "OP12-020", mine: [`k:${N}`], theirs: ["a:OP07-027", "b:EB01-018"], don: { rested: 4, active: 2 }, ...t });
    activate(g, "k");
    accept(g);
    return g;
  };
  it("rests to rest a Character of base cost 4, not 5, and gives three rested DON!! to Zoro", () => {
    const g = zoro();
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    mostDon(g);
    finishYes(g);
    expect([isRested(g, "p1", "k"), isRested(g, "p2", "a")]).toEqual([true, true]);
    expect([given(g, ME), rested(g, "p1"), active(g, "p1")]).toEqual([3, 1, 2]);
    expect(canActivate(g, "k")).toBe(false);
  });
  it("looks at the base cost", () => {
    const g = zoro({ foe: "ST14-001", foeDon: { leader: 1 } });
    expect(cost(g.state, "p2", "a")).toBe(5);
    expect(targets(g)).toEqual(["a"]);
  });
  it("may rest nobody and still give DON!!", () => {
    const g = zoro();
    decline(g);
    mostDon(g);
    finishYes(g);
    expect([isRested(g, "p2", "a"), given(g, ME)]).toEqual([false, 3]);
  });
  it("lets the player give only one DON!!, or none", () => {
    const g = zoro();
    take(g, "a");
    expect(offers(g)).toContain("don-1");
    take(g, "don-1");
    finishYes(g);
    expect(given(g, ME)).toBe(1);
    const no = zoro();
    take(no, "a");
    decline(no);
    expect(given(no, ME)).toBe(0);
  });
  it("gives what is rested, and nothing under another Leader or to a Zoro Character", () => {
    const g = zoro({ don: { rested: 2, active: 5 } });
    take(g, "a");
    mostDon(g);
    finishYes(g);
    expect([given(g, ME), active(g, "p1")]).toEqual([2, 5]);
    const no = zoro({ lead: "FIX-LEADER-R", mine: [`k:${N}`, "z:OP07-034"] });
    take(no, "a");
    finishYes(no);
    expect([isRested(no, "p2", "a"), given(no, ME), given(no, "z"), rested(no, "p1")]).toEqual([true, 0, 0, 4]);
  });
});

describe("OP12-051 Hina", () => {
  const N = "OP12-051";
  const field = { mine: [`h:${N}`], hand: ["c:FIX-001", "d:FIX-001"], theirs: ["two:EB01-017", "other:OP05-024", "six:EB03-019"] };
  const stop = (id: string) => {
    const g = set(field);
    activate(g, "h");
    accept(g);
    choose(g, "c");
    expect(targets(g)).toEqual(["other", "two"]);
    take(g, id);
    return g;
  };
  it("rests and trashes a card to stop one blocker of base cost 4 or less", () => {
    const g = stop("two");
    expect([isRested(g, "p1", "h"), trash(g, "p1"), hand(g, "p1")]).toEqual([true, ["c"], ["d"]]);
    attack(g, ME, FOE);
    expect(["two", "other", "six"].map((id) => canBlock(g, id))).toEqual([false, true, true]);
  });
  it("lasts for this turn only", () => {
    const g = stop("two");
    untilTurn(g, 13);
    attack(g, ME, FOE);
    expect(canBlock(g, "two")).toBe(true);
  });
  it("may stop nobody", () => {
    const g = set(field);
    activate(g, "h");
    accept(g);
    choose(g, "c");
    decline(g);
    attack(g, ME, FOE);
    expect(canBlock(g, "two")).toBe(true);
  });
  it("cannot be paid with an empty hand, or when rested", () => {
    expect(canActivate(set({ ...field, hand: [] }), "h")).toBe(false);
    expect(canActivate(set({ ...field, mine: [`h:${N}!`] }), "h")).toBe(false);
  });
  it("looks at the base cost", () => {
    const g = set({ ...field, theirs: ["four:EB03-007"], foe: "ST14-001", foeDon: { leader: 1 } });
    activate(g, "h");
    accept(g);
    choose(g, "c");
    expect(targets(g)).toEqual(["four"]);
  });
});

describe("OP12-089 Hack", () => {
  const N = "OP12-089";
  it("under a Revolutionary Army Leader costs 8 and blocks", () => {
    const g = set({ turn: "p2", lead: "OP12-081", mine: [`h:${N}`] });
    expect(cost(g.state, "p1", "h")).toBe(8);
    attack(g, FOE, ME);
    block(g, "h");
    settle(g);
    expect([life(g, "p1").length, board(g, "p1")]).toEqual([3, []]);
  });
  it("under another Leader costs 4, does not block and K.O.s nobody", () => {
    const g = set({ turn: "p2", mine: [`h:${N}`], theirs: ["a:FIX-001"], foeHand: [KO5] });
    expect(cost(g.state, "p1", "h")).toBe(4);
    attack(g, FOE, ME);
    expect(canBlock(g, "h")).toBe(false);
    settle(g);
    hitBy(g, "h");
    expect(trash(g, "p1")).toContain("h");
    expect([offers(g), board(g, "p2")]).toEqual([[], ["a"]]);
  });
  const fall = (t: Table = {}) => {
    const g = set({ turn: "p2", lead: "OP12-081", mine: [`h:${N}!`], theirs: ["four:OP07-027", "five:EB01-018"], ...t });
    strike(g, FOE, "h");
    return g;
  };
  it("K.O.'d, K.O.s a Character of base cost 4, not 5", () => {
    const g = fall();
    expect(targets(g)).toEqual(["four"]);
    take(g, "four");
    settle(g);
    expect([trash(g, "p1"), board(g, "p2")]).toEqual([["h"], ["five"]]);
  });
  it("may K.O. nobody, and looks at the base cost", () => {
    const g = fall({ foe: "ST14-001", foeDon: { leader: 1 } });
    expect(targets(g)).toEqual(["four"]);
    decline(g);
    settle(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("still costs 4 to play", () => {
    const g = set({ lead: "OP12-081", hand: [`h:${N}`], don: { active: 4 } });
    play(g, "h");
    expect(rested(g, "p1")).toBe(4);
  });
});

describe("OP13-098 Never Existed... in the First Place...", () => {
  const N = "OP13-098";
  it("under Imu rests one more DON!! to K.O. a Stage of cost 7", () => {
    const g = set({ lead: "OP13-079", hand: [`e:${N}`], foeStage: "EB04-010" });
    play(g, "e");
    accept(g);
    choose(g, "foeStage");
    finishYes(g);
    expect(g.state.players.p2.stage).toBeNull();
    expect([trash(g, "p2"), rested(g, "p1")]).toEqual([["foeStage"], 2]);
  });
  it("leaves a Stage of cost 1, its own Stage of cost 7, and any Stage under another Leader", () => {
    const survives = (t: Table, p: PlayerId = "p2") => {
      const g = set({ lead: "OP13-079", hand: [`e:${N}`], ...t });
      if (canPlay(g, "e")) play(g, "e");
      finishYes(g);
      return g.state.players[p].stage !== null;
    };
    expect(survives({ foeStage: "OP05-117" })).toBe(true);
    expect(survives({ stage: "OP13-099" }, "p1")).toBe(true);
    expect(survives({ lead: "FIX-LEADER-R", foeStage: "EB04-010" })).toBe(true);
    expect(survives({ foeStage: "EB04-010", don: { active: 1 } })).toBe(true);
  });
  it("the cost can be refused", () => {
    const g = set({ lead: "OP13-079", hand: [`e:${N}`], foeStage: "EB04-010" });
    play(g, "e");
    decline(g);
    finish(g);
    expect([g.state.players.p2.stage === null, rested(g, "p1")]).toEqual([false, 1]);
  });
  it("as a counter gives 4000 to the Leader or a Character for the battle", () => {
    const g = set({ turn: "p2", lead: "OP13-079", hand: [`e:${N}`], mine: ["m:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("gives nothing as a counter under another Leader", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`] });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP14-109 Victoria Cindry", () => {
  const N = "OP14-109";
  const heap = ["four:OP06-094", "three:OP14-109", "five:OP14-033", "st:OP06-098", "oth:FIX-001"];
  it("blocks when active, not when rested", () => {
    const g = set({ turn: "p2", mine: [`v:${N}`] });
    attack(g, FOE, ME);
    block(g, "v");
    settle(g);
    expect([life(g, "p1").length, trash(g, "p1")]).toEqual([3, ["v"]]);
    const no = set({ turn: "p2", mine: [`v:${N}!`] });
    attack(no, FOE, ME);
    expect(canBlock(no, "v")).toBe(false);
  });
  it("from Life plays a Thriller Bark Character of cost 4 or less from the trash, rested", () => {
    const g = hit(N, { trash: heap });
    trigger(g);
    expect(targets(g)).toEqual(["four", "three"]);
    take(g, "four");
    settle(g);
    expect([board(g, "p1"), isRested(g, "p1", "four")]).toEqual([["four"], true]);
    expect(trash(g, "p1")).toContain("t");
  });
  it("may play nobody; FAQ: it cannot play itself", () => {
    const g = hit(N, { trash: heap });
    trigger(g);
    decline(g);
    settle(g);
    expect(board(g, "p1")).toEqual([]);
    const self = hit(N, { trash: ["oth:FIX-001"] });
    if (canTrigger(self)) trigger(self);
    expect(targets(self)).toEqual([]);
    settle(self);
    expect(board(self, "p1")).toEqual([]);
  });
});

describe("OP15-038 It's an Order! Do Not Defy Me!!!", () => {
  const N = "OP15-038";
  const field = {
    hand: [`e:${N}`],
    theirs: ["a:OP05-044!", "one:FIX-001!", "act:FIX-001", "nine:OP08-069!"],
    foeDon: { on: { a: 2, one: 1, act: 2, nine: 2 } },
  };
  it("keeps a rested Character of cost 8 with two DON!! rested for one Refresh Phase", () => {
    const g = set(field);
    play(g, "e");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    untilTurn(g, 12);
    expect([isRested(g, "p2", "a"), isRested(g, "p2", "one"), isRested(g, "p2", "nine")]).toEqual([true, false, false]);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = set(field);
    play(g, "e");
    decline(g);
    untilTurn(g, 12);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("as a counter gives 4000 to a Krieg for the battle", () => {
    const g = set({ turn: "p2", lead: "OP15-001", hand: [`e:${N}`], mine: ["k:OP15-008", "o:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["k", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("as a counter helps no other card", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["o:FIX-001"] });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP16-026 Emporio.Ivankov", () => {
  const N = "OP16-026";
  const field = { hand: [`i:${N}`, "two:FIX-002", "three:EB02-029", "ev:OP14-097"], top: ["a:OP16-025", "b:FIX-001", "c:OP11-064", "d:OP16-025"] };
  /** Answers the order question, if there is one. */
  const under = (g: Game) => {
    const asked = offers(g).find((o) => o.startsWith("order:"));
    if (asked) take(g, asked);
  };
  it("takes an Impel Down card, puts the rest at the bottom, then plays a Character of cost 2 or less", () => {
    const g = set(field);
    play(g, "i");
    expect(tails(g).filter((o) => o.length === 1)).toEqual(["a", "c"]);
    pick(g, "c");
    under(g);
    expect(sorted(deck(g, "p1").slice(-2))).toEqual(["a", "b"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(targets(g)).toEqual(["two"]);
    take(g, "two");
    expect([board(g, "p1"), isRested(g, "p1", "two"), rested(g, "p1")]).toEqual([["i", "two"], false, 4]);
    expect(hand(g, "p1")).toEqual(["three", "ev", "c"]);
  });
  it("can play the card it just took", () => {
    const g = set(field);
    play(g, "i");
    pick(g, "a");
    under(g);
    expect(targets(g)).toEqual(["a", "two"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["i", "a"]);
  });
  it("FAQ: taking nothing, still plays", () => {
    const g = set(field);
    play(g, "i");
    pick(g, "skip");
    under(g);
    take(g, "two");
    expect(board(g, "p1")).toEqual(["i", "two"]);
    expect(deck(g, "p1").slice(-3).sort()).toEqual(["a", "b", "c"]);
  });
  it("lets the player order the cards that go to the bottom", () => {
    const g = set(field);
    play(g, "i");
    pick(g, "c");
    order(g, 1, 0);
    expect(deck(g, "p1").slice(-2)).toEqual(["b", "a"]);
  });
  it("may play nobody", () => {
    const g = set(field);
    play(g, "i");
    pick(g, "a");
    finish(g);
    expect(board(g, "p1")).toEqual(["i"]);
    expect(hand(g, "p1")).toHaveLength(4);
  });
});

describe("ST31-002 Jinbe", () => {
  const N = "ST31-002";
  it("draws, then plays a Straw Hat card of cost 1, the drawn one included", () => {
    const g = set({ hand: [`j:${N}`, "n:OP13-026", "two:OP09-071", "ev:OP12-059", "oth:FIX-001"], top: ["d:OP07-034"] });
    play(g, "j");
    expect(hand(g, "p1")).toContain("d");
    expect(targets(g)).toEqual(["d", "n"]);
    take(g, "d");
    expect([board(g, "p1"), isRested(g, "p1", "d"), rested(g, "p1")]).toEqual([["j", "d"], false, 5]);
  });
  it("FAQ: can play a Stage of cost 1", () => {
    const g = set({ hand: [`j:${N}`, "s:EB02-041", "t:EB02-009"] });
    play(g, "j");
    expect(targets(g)).toEqual(["s"]);
    take(g, "s");
    expect(g.state.players.p1.stage?.instanceId).toBe("s");
  });
  it("may play nothing and still draws", () => {
    const g = set({ hand: [`j:${N}`, "n:OP13-026"] });
    play(g, "j");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([["j"], ["n", top()]]);
  });
  it("blocks when active, not when rested", () => {
    const g = set({ turn: "p2", mine: [`j:${N}`] });
    attack(g, FOE, ME);
    block(g, "j");
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    const no = set({ turn: "p2", mine: [`j:${N}!`] });
    attack(no, FOE, ME);
    expect(canBlock(no, "j")).toBe(false);
  });
});

describe("ST38-010 Mr.2.Bon.Kurei(Bentham)", () => {
  const N = "ST38-010";
  const fall = (cardsInHand: string[], t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`b:${N}!`], hand: cardsInHand, ...t });
    strike(g, FOE, "b");
    return g;
  };
  const pool = ["five:OP14-095", "four:EB02-023", "oth:FIX-001", "ev:EB05-048"];
  it("K.O.'d, plays a Baroque Works Character of cost 5 or less free and active", () => {
    const g = fall(pool);
    expect(targets(g)).toEqual(["five", "four"]);
    take(g, "five");
    settle(g);
    expect([board(g, "p1"), isRested(g, "p1", "five"), active(g, "p1")]).toEqual([["five"], false, 10]);
  });
  it("accepts a former member too", () => {
    const g = fall(["f:OP09-055", "five:OP14-095"]);
    expect(targets(g)).toEqual(["f", "five"]);
  });
  it("does not offer a cost of 6 or more", () => {
    const g = fall(["big:OP14-120", "five:OP14-095"]);
    expect(targets(g)).toEqual(["five"]);
  });
  it("may play nobody, and works when K.O.'d by an effect", () => {
    const g = fall(pool);
    decline(g);
    settle(g);
    expect(board(g, "p1")).toEqual([]);
    const e = set({ turn: "p2", mine: [`b:${N}`], hand: pool, foeHand: [KO5] });
    hitBy(e, "b");
    take(e, "four");
    expect(board(e, "p1")).toEqual(["four"]);
  });
  it("does nothing when returned to the hand", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`], hand: pool, foeHand: [BOUNCE6] });
    hitBy(g, "b");
    expect([g.player, offers(g), board(g, "p1")]).toEqual(["p2", [], []]);
  });
});

describe("EB04-003 Smoker & Tashigi", () => {
  const N = "EB04-003";
  it("attacks the turn it is played", () => {
    const g = set({ hand: [`s:${N}`] });
    play(g, "s");
    expect(canAttack(g, "s", FOE)).toBe(true);
  });
  it("on the opponent's turn makes the base power of a Navy Leader 7000", () => {
    expect(pw(set({ turn: "p2", lead: "OP12-040", mine: [`s:${N}`] }), ME)).toBe(7000);
    expect(pw(set({ turn: "p2", lead: "OP12-040", mine: [`s:${N}`, `s2:${N}`] }), ME)).toBe(7000);
    const g = set({ turn: "p2", lead: "OP12-040", mine: [`s:${N}`] });
    attackOn(g);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("not on its own turn, for another Leader or for the opponent's", () => {
    expect(pw(set({ lead: "OP12-040", mine: [`s:${N}`] }), ME)).toBe(5000);
    expect(pw(set({ turn: "p2", mine: [`s:${N}`] }), ME)).toBe(5000);
    expect(pw(set({ turn: "p2", foe: "OP12-040", mine: [`s:${N}`] }), FOE, "p2")).toBe(5000);
  });
});

describe("EB05-054 Charlotte Brulee", () => {
  const N = "EB05-054";
  const pool = ["a:EB05-054", "b:OP17-107", "c:OP08-070", "nine:EB01-055", "oth:EB05-041", "ev:OP17-117"];
  const open = () => {
    const g = hit(N, { hand: pool });
    trigger(g);
    return g;
  };
  it("from Life plays two Big Mom Characters of 4000 power from the hand", () => {
    const g = open();
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    take(g, "c");
    settle(g);
    expect(sorted(board(g, "p1"))).toEqual(["a", "c"]);
    expect([isRested(g, "p1", "a"), trash(g, "p1")]).toEqual([false, ["t"]]);
    expect(active(g, "p1")).toBe(10);
  });
  it("may play one or none", () => {
    const g = open();
    take(g, "b");
    decline(g);
    settle(g);
    expect(board(g, "p1")).toEqual(["b"]);
    const no = open();
    decline(no);
    settle(no);
    expect(board(no, "p1")).toEqual([]);
  });
  it("does nothing when played from the hand", () => {
    const g = set({ hand: [`x:${N}`, ...pool] });
    play(g, "x");
    expect([offers(g), board(g, "p1")]).toEqual([[], ["x"]]);
  });
});

describe("OP07-109 Monkey.D.Luffy", () => {
  const N = "OP07-109";
  const field = { mine: [`l:${N}*`], theirs: ["four:OP07-027", "five:EB01-018"], life: 2 };
  it("with two Life cards is trashed to K.O. a Character of cost 4, then draws", () => {
    const g = set(field);
    activate(g, "l");
    accept(g);
    expect(targets(g)).toEqual(["four"]);
    take(g, "four");
    expect([board(g, "p2"), trash(g, "p1"), hand(g, "p1")]).toEqual([["five"], ["l"], [top()]]);
  });
  it("may K.O. nobody and still draws", () => {
    const g = set(field);
    activate(g, "l");
    accept(g);
    decline(g);
    expect([board(g, "p2").length, hand(g, "p1")]).toEqual([2, [top()]]);
  });
  it("draws when there is nobody to K.O.", () => {
    const g = set({ ...field, theirs: [] });
    activate(g, "l");
    accept(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("with three Life cards neither K.O.s nor draws", () => {
    const g = set({ ...field, life: 3 });
    if (canActivate(g, "l")) activate(g, "l");
    finishYes(g);
    expect([board(g, "p2").length, hand(g, "p1")]).toEqual([2, []]);
  });
  it("from Life K.O.s a Character of cost 4 or less, whatever the Life", () => {
    const g = hit(N, { theirs: field.theirs });
    expect(triggerTargets(g)).toEqual(["four"]);
    triggerOn(g, "four");
    settle(g);
    expect([board(g, "p2"), hand(g, "p1")]).toEqual([["five"], []]);
  });
});

describe("OP09-002 Uta", () => {
  const N = "OP09-002";
  const field = { hand: [`u:${N}`], top: ["a:OP09-016", "b:FIX-001", "c:OP10-019", "d:FIX-001", "e:OP17-021", "f:OP09-016"] };
  it("takes a Red-Haired card among the top five and orders the rest at the bottom", () => {
    const g = set(field);
    play(g, "u");
    expect(tails(g).filter((o) => o.length === 1)).toEqual(["a", "c"]);
    pick(g, "c");
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([["c"], "f"]);
    expect(deck(g, "p1").slice(-4)).toEqual(["e", "d", "b", "a"]);
  });
  it("may take nothing", () => {
    const g = set(field);
    play(g, "u");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1").slice(-5).sort()]).toEqual([[], ["a", "b", "c", "d", "e"]]);
  });
  it("finding nothing puts all five at the bottom", () => {
    const g = set({ hand: [`u:${N}`] });
    play(g, "u");
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], trash(g, "p1")]).toEqual([[], top(6), []]);
  });
});

describe("OP12-086 Koala", () => {
  const N = "OP12-086";
  const see = (list: string[], lead = "OP12-081") => {
    const g = set({ lead, hand: [`k:${N}`], top: list });
    play(g, "k");
    return g;
  };
  it("takes a Revolutionary Army card and trashes the rest", () => {
    const g = see(["a:OP12-083", "b:OP12-097", "c:FIX-001", "d:OP12-083"]);
    expect(tails(g).filter((o) => o.length === 1)).toEqual(["a", "b"]);
    pick(g, "b");
    finish(g);
    expect([hand(g, "p1"), sorted(trash(g, "p1")), deck(g, "p1")[0]]).toEqual([["b"], ["a", "c"], "d"]);
  });
  it("offers a Nico Robin of any type, never a Koala", () => {
    const g = see(["a:EB05-041", "b:OP05-010", "c:OP12-086"]);
    expect(tails(g).filter((o) => o.length === 1)).toEqual(["b"]);
    pick(g, "b");
    finish(g);
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["b"], ["a", "c"]]);
  });
  it("takes one card in all, or none", () => {
    const g = see(["a:OP12-083", "b:OP05-010", "c:FIX-001"]);
    pick(g, "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    const no = see(["a:OP12-083", "b:OP05-010", "c:FIX-001"]);
    decline(no);
    finish(no);
    expect([hand(no, "p1"), trash(no, "p1").length]).toEqual([[], 3]);
  });
  it("does nothing under another Leader", () => {
    const g = see(["a:OP12-083", "b:OP05-010", "c:FIX-001"], "FIX-LEADER-R");
    expect([offers(g), hand(g, "p1"), trash(g, "p1")]).toEqual([[], [], []]);
  });
});

describe("OP12-094 Monkey.D.Dragon", () => {
  const N = "OP12-094";
  const heap = ["r1:OP12-083", "r2:OP12-083", "r3:OP12-097", "r4:OP05-012", "six:OP05-065", "sev:EB05-026", "st:OP05-021"];
  const field = { lead: "OP12-081", hand: [`d:${N}`], trash: heap };
  it("puts three Revolutionary Army cards under the deck to play a Character of cost 6 from the trash", () => {
    const g = set(field);
    play(g, "d");
    accept(g);
    expect(targets(g)).toEqual(["r1", "r2", "r3", "r4", "st"]);
    choose(g, "r1", "r3", "st");
    if (offers(g).some((o) => o.startsWith("order:"))) order(g, 2, 1, 0);
    expect(sorted(deck(g, "p1").slice(-3))).toEqual(["r1", "r3", "st"]);
    expect(targets(g)).toEqual(["r2", "r4", "six"]);
    take(g, "six");
    expect([board(g, "p1"), isRested(g, "p1", "six"), rested(g, "p1")]).toEqual([["d", "six"], false, 8]);
  });
  it("lets the player choose the order under the deck", () => {
    const seen = [["r1", "r2", "r3"], ["r3", "r1", "r2"]].map((want) => {
      const g = set(field);
      play(g, "d");
      accept(g);
      choose(g, ...want);
      if (offers(g).some((o) => o.startsWith("order:"))) order(g, 0, 1, 2);
      return deck(g, "p1").slice(-3).join();
    });
    expect(seen[0]).not.toBe(seen[1]);
  });
  it("can be refused, or play nobody", () => {
    const g = set(field);
    play(g, "d");
    decline(g);
    expect([offers(g), trash(g, "p1").length, board(g, "p1")]).toEqual([[], 7, ["d"]]);
    const p = set(field);
    play(p, "d");
    accept(p);
    choose(p, "r1", "r2", "r3");
    finish(p);
    expect([board(p, "p1"), trash(p, "p1").length]).toEqual([["d"], 4]);
  });
  it("cannot be paid with two such cards", () => {
    const g = set({ ...field, trash: ["r1:OP12-083", "r2:OP12-083", "six:OP05-065"] });
    play(g, "d");
    finishYes(g);
    expect([board(g, "p1"), trash(g, "p1").length]).toEqual([["d"], 3]);
  });
  it("plays nobody under another Leader", () => {
    const g = set({ ...field, lead: "FIX-LEADER-R" });
    play(g, "d");
    finishYes(g);
    expect(board(g, "p1")).toEqual(["d"]);
  });
});

describe("OP14-042 Arlong", () => {
  const N = "OP14-042";
  const see = (lead: string) => {
    const g = set({ lead, hand: [`a:${N}`], top: ["one:FIX-001", "two:FIX-002", "ev:OP09-058", "x:EB01-005", "five:EB01-018"] });
    play(g, "a");
    return g;
  };
  it("under a Fish-Man Leader takes a card of cost 2 or more among the top four", () => {
    const g = see("OP14-040");
    expect(tails(g).filter((o) => ["one", "two", "ev", "x", "five"].includes(o))).toEqual(["ev", "two"]);
    pick(g, "two");
    order(g, 2, 0, 1);
    expect([hand(g, "p1"), deck(g, "p1")[0], deck(g, "p1").slice(-3)]).toEqual([["two"], "five", ["x", "one", "ev"]]);
  });
  it("may take nothing", () => {
    const g = see("OP14-040");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), sorted(deck(g, "p1").slice(-4))]).toEqual([[], ["ev", "one", "two", "x"]]);
  });
  it("does nothing under a Leader of another type, Fish-Man Island included", () => {
    for (const lead of ["FIX-LEADER-R", "OP11-022"]) {
      const g = see(lead);
      expect([offers(g), hand(g, "p1"), deck(g, "p1")[0]]).toEqual([[], [], "one"]);
    }
  });
});

describe("OP15-020 Fire Fist", () => {
  const N = "OP15-020";
  const field = { hand: [`e:${N}`, "h1:FIX-001", "h2:FIX-001", "h3:FIX-001"], theirs: ["eight:EB01-041", "ten:OP05-044", "zero:EB05-024"] };
  const fire = (target: string, t: Table = {}) => {
    const g = set({ ...field, ...t });
    play(g, "e");
    expect(targets(g)).toEqual(sorted((t.theirs ?? field.theirs).map((s) => s.split(":")[0]!)));
    take(g, target);
    return g;
  };
  it("gives its Leader 3000 for the turn and takes 8000 until the end of the opponent's turn", () => {
    const g = fire("ten");
    decline(g);
    finish(g);
    expect([pw(g, ME), pw(g, "ten", "p2"), hand(g, "p1").length]).toEqual([8000, 2000, 3]);
    untilTurn(g, 12);
    expect([pw(g, ME), pw(g, "ten", "p2")]).toEqual([5000, 2000]);
    untilTurn(g, 13);
    expect(pw(g, "ten", "p2")).toBe(10000);
  });
  it("trashing two cards K.O.s a Character with 0 power", () => {
    const g = fire("eight");
    accept(g);
    choose(g, "h1", "h3");
    expect(targets(g)).toEqual(["eight", "zero"]);
    take(g, "eight");
    expect([board(g, "p2"), hand(g, "p1")]).toEqual([["ten", "zero"], ["h2"]]);
  });
  it("without trashing K.O.s nobody", () => {
    const g = fire("eight");
    decline(g);
    finish(g);
    expect([board(g, "p2").length, pw(g, "eight", "p2")]).toEqual([3, 0]);
  });
  it("may lower nobody and still K.O. one with 0 power", () => {
    const g = set(field);
    play(g, "e");
    decline(g);
    accept(g);
    choose(g, "h1", "h2");
    choose(g, "zero");
    expect([board(g, "p2"), pw(g, ME)]).toEqual([["eight", "ten"], 8000]);
  });
  it("FAQ: with one card in hand it may be trashed, but nobody is K.O.'d", () => {
    const g = fire("eight", { hand: [`e:${N}`, "h1:FIX-001"] });
    expect(offers(g)).not.toEqual([]);
    accept(g);
    choose(g, "h1");
    finishYes(g);
    expect([trash(g, "p1").includes("h1"), board(g, "p2").length]).toEqual([true, 3]);
  });
  it("with an empty hand K.O.s nobody", () => {
    const g = fire("eight", { hand: [`e:${N}`] });
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("ST18-005 Luffy-Tarou", () => {
  const N = "ST18-005";
  const field = { hand: [`l:${N}`, "p5:OP05-066", "p4:OP09-063", "p6:OP05-065", "red:OP10-013", "oth:EB01-032"] };
  it("returns a DON!! to play a purple Straw Hat Character of cost 5 or less", () => {
    const g = set(field);
    play(g, "l");
    pay(g, 1);
    expect(targets(g)).toEqual(["p4", "p5"]);
    take(g, "p5");
    expect([board(g, "p1"), isRested(g, "p1", "p5"), don(g)]).toEqual([["l", "p5"], false, 9]);
  });
  it("may refuse the cost, or pay and play nobody", () => {
    const g = set(field);
    play(g, "l");
    decline(g);
    expect([offers(g), don(g), board(g, "p1")]).toEqual([[], 10, ["l"]]);
    const p = set(field);
    play(p, "l");
    pay(p, 1);
    decline(p);
    expect([don(p), board(p, "p1")]).toEqual([9, ["l"]]);
  });
  it("FAQ: from 7 DON!! to the opponent's 6, the Character played counts 6", () => {
    const g = set({ hand: [`l:${N}`, "s:EB02-035"], don: { active: 7 }, foeDon: { active: 6 } });
    play(g, "l");
    pay(g, 1, "rested");
    take(g, "s");
    finishYes(g);
    expect(hand(g, "p1")).toEqual([top()]);
  });
});

describe("ST22-002 Izo", () => {
  const N = "ST22-002";
  const field = { hand: [`i:${N}`], top: ["a:OP09-049", "b:EB01-005", "c:PRB02-008", "d:OP09-044", "e:FIX-001", "f:OP09-049"] };
  it("takes a card whose type includes the crew, former and allied ones too, not another Izo", () => {
    const g = set(field);
    play(g, "i");
    expect(tails(g).filter((o) => o.length === 1)).toEqual(["a", "b", "c"]);
    pick(g, "a");
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], deck(g, "p1").slice(-4)]).toEqual([["a"], "f", ["e", "d", "c", "b"]]);
  });
  it("may take nothing", () => {
    const g = set(field);
    play(g, "i");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([[], "f"]);
  });
  const attacked = (t: Table = {}) => {
    const g = set({ turn: "p2", mine: [`i:${N}`], hand: ["h:FIX-001"], ...t });
    attack(g, FOE, ME);
    return g;
  };
  /** Uses the effect, whether it is asked at once or listed among the actions. */
  const use = (g: Game) => {
    accept(g);
    if (board(g, "p1").includes("i")) {
      const found = g.legalActions(g.player).find((a) => a.type === "resolve-effect" && a.optionId !== "skip");
      if (found) g.submit(found);
    }
  };
  it("on an attack is trashed to draw one and put one card of the hand under the deck", () => {
    const g = attacked();
    use(g);
    expect(targets(g)).toEqual(["h", top()]);
    take(g, "h");
    expect([hand(g, "p1"), trash(g, "p1"), deck(g, "p1").at(-1)]).toEqual([[top()], ["i"], "h"]);
    settle(g);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("can put the drawn card itself under the deck; can be refused", () => {
    const g = attacked();
    use(g);
    take(g, top());
    expect([hand(g, "p1"), deck(g, "p1").at(-1)]).toEqual([["h"], top()]);
    const no = attacked();
    decline(no);
    settle(no);
    expect(board(no, "p1")).toEqual(["i"]);
    expect(trash(no, "p1")).toEqual([]);
  });
  it("is not asked on its own attack", () => {
    const g = set({ mine: [`i:${N}`], hand: ["h:FIX-001"] });
    attack(g, ME, FOE);
    expect([g.player, offers(g)]).toEqual(["p2", []]);
  });
});

describe("OP06-101 O-Nami", () => {
  const N = "OP06-101";
  const field = { hand: [`o:${N}`], mine: ["m:EB02-001"], theirs: ["f:FIX-001"], foeLife: ["t:EB05-051"] };
  it("gives [Banish] to its Leader or a Character for the turn", () => {
    const g = set(field);
    play(g, "o");
    expect(targets(g)).toEqual(["m", "o", ME]);
    take(g, ME);
    strike(g, ME, FOE);
    expect(canTrigger(g)).toBe(false);
    settle(g);
    expect([trash(g, "p2"), hand(g, "p2"), life(g, "p2").length]).toEqual([["t"], [], 2]);
  });
  it("only the chosen card has it, and choosing nobody is allowed", () => {
    const g = set(field);
    play(g, "o");
    take(g, "m");
    strike(g, ME, FOE);
    expect(canTrigger(g)).toBe(true);
    const no = set(field);
    play(no, "o");
    decline(no);
    strike(no, ME, FOE);
    expect(canTrigger(no)).toBe(true);
  });
  it("it is over on the next turn", () => {
    const g = set(field);
    play(g, "o");
    take(g, "m");
    untilTurn(g, 13);
    strike(g, "m", FOE);
    expect(canTrigger(g)).toBe(true);
  });
  it("from Life K.O.s a Character of cost 5, not 6", () => {
    const g = hit(N, { theirs: ["five:EB01-018", "six:EB01-041"] });
    expect(triggerTargets(g)).toEqual(["five"]);
    triggerOn(g, "five");
    settle(g);
    expect(board(g, "p2")).toEqual(["six"]);
  });
});

describe("OP08-069 Charlotte Linlin", () => {
  const N = "OP08-069";
  const field = { hand: [`l:${N}`, "c:FIX-001", "d:FIX-001"], theirs: ["six:EB01-041", "sev:EB02-043"] };
  const paid = (t: Table = {}) => {
    const g = set({ ...field, ...t });
    play(g, "l");
    pay(g, 1);
    choose(g, "c");
    return g;
  };
  /** Puts the chosen Character on that side of the Life cards. */
  const side = (g: Game, word: string) => {
    const found = g.legalActions(g.player).find((a) => a.type === "resolve-effect" && new RegExp(word, "i").test(a.optionId + a.summary));
    g.submit(found!);
  };
  it("adds the top card of the deck to its Life and a Character of cost 6 to the opponent's, face-up on top", () => {
    const g = paid();
    accept(g);
    expect([life(g, "p1").length, life(g, "p1")[0]]).toEqual([4, top()]);
    expect(faceUp(g)).toEqual([]);
    expect(targets(g).some((o) => o.includes("sev"))).toBe(false);
    pick(g, "six");
    side(g, "top");
    expect([board(g, "p2"), g.state.players.p2.life[0]!.cardNumber, life(g, "p2").length]).toEqual([["sev"], "EB01-041", 4]);
    expect(faceUp(g, "p2")).toHaveLength(1);
    expect([don(g), trash(g, "p1")]).toEqual([9, ["c"]]);
  });
  it("or at the bottom", () => {
    const g = paid();
    accept(g);
    pick(g, "six");
    side(g, "bottom");
    expect(g.state.players.p2.life.map((c) => c.cardNumber)).toEqual(["FIX-001", "FIX-001", "FIX-001", "EB01-041"]);
  });
  it("lets the player add no Life card, and leave the Characters", () => {
    const g = paid();
    expect(life(g, "p1")).toHaveLength(3);
    decline(g);
    decline(g);
    if (offers(g).includes("top")) take(g, "top");
    expect([life(g, "p1").length, life(g, "p2").length, board(g, "p2").length]).toEqual([3, 3, 2]);
  });
  it("can be refused", () => {
    const g = set(field);
    play(g, "l");
    decline(g);
    finish(g);
    expect([don(g), hand(g, "p1").length, life(g, "p1").length, board(g, "p2").length]).toEqual([10, 2, 3, 2]);
  });
  it("does not take a DON!! when the hand is empty and the cost cannot be paid", () => {
    const no = set({ ...field, hand: [`l:${N}`] });
    play(no, "l");
    finishYes(no);
    expect([don(no), life(no, "p1").length, board(no, "p2").length]).toEqual([10, 3, 2]);
  });
});

describe("OP14-063 Sugar", () => {
  const N = "OP14-063";
  it("adds an active DON!! when played", () => {
    const g = set({ hand: [`s:${N}`], don: { active: 4 } });
    play(g, "s");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
  });
  it("may add none", () => {
    const g = set({ hand: [`s:${N}`], don: { active: 4 } });
    play(g, "s");
    decline(g);
    expect(don(g)).toBe(4);
  });
  it("adds none when all ten are on the field", () => {
    const g = set({ hand: [`s:${N}`] });
    play(g, "s");
    finishYes(g);
    expect([active(g, "p1"), don(g)]).toEqual([6, 10]);
  });
  const pool = ["five:OP10-068", "four:OP10-073", "six:OP14-066", "oth:FIX-001"];
  const fall = (foeDon: Dons) => {
    const g = set({ turn: "p2", mine: [`s:${N}!`], hand: pool, foeDon });
    strike(g, FOE, "s");
    return g;
  };
  it("K.O.'d against six DON!!, plays a Donquixote Character of cost 5 or less", () => {
    const g = fall({ active: 2, rested: 3, leader: 1 });
    expect(targets(g)).toEqual(["five", "four"]);
    take(g, "five");
    settle(g);
    expect([board(g, "p1"), isRested(g, "p1", "five")]).toEqual([["five"], false]);
  });
  it("not against five, and may play nobody", () => {
    const no = fall({ active: 5 });
    expect(offers(no)).toEqual([]);
    expect([board(no, "p1"), trash(no, "p1")]).toEqual([[], ["s"]]);
    const g = fall({ active: 6 });
    decline(g);
    settle(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP15-003 Alvida", () => {
  const N = "OP15-003";
  const saveFrom = (cardsInHand: string[]) => {
    const g = set({ turn: "p2", mine: [`a:${N}`], hand: cardsInHand, foeHand: [KO5] });
    hitBy(g, "a");
    return g;
  };
  it("trashing a Character of 6000 power or less saves it from a K.O. by an effect", () => {
    const g = saveFrom(["six:OP07-027", "sev:EB01-018", "ev:OP14-097"]);
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    expect(targets(g).some((o) => o.includes("sev") || o.includes("ev"))).toBe(false);
    finishYes(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["a"], ["six"]]);
  });
  it("saves it in battle too", () => {
    const g = set({ turn: "p2", mine: [`a:${N}!`], theirs: ["b:OP05-044"], hand: ["one:FIX-001"] });
    strike(g, "b", "a");
    expect(g.player).toBe("p1");
    take(g, offers(g).find((o) => o !== "skip" && !o.startsWith("ko:"))!);
    finishYes(g);
    settle(g);
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["a"], ["one"]]);
  });
  it("can be refused, and is K.O.'d without such a card in hand", () => {
    const g = saveFrom(["one:FIX-001"]);
    refuseReplacement(g);
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["a"], ["one"]]);
    const no = saveFrom(["sev:EB01-018", "ev:OP14-097", "st:EB02-041"]);
    expect(trash(no, "p1")).toEqual(["a"]);
  });
  const field = { mine: [`a:${N}`, "m:FIX-001"], theirs: ["f:FIX-001", "f2:FIX-001"], don: { active: 2, rested: 3 }, foeDon: { active: 2, rested: 3 } };
  const start = (t: Table = {}) => {
    const g = set({ ...field, ...t });
    activate(g, "a");
    accept(g);
    choose(g, "f");
    return g;
  };
  /** Gives the second DON!! to that card, naming the side first when asked. */
  const second = (g: Game, id: string) => {
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1) {
      const all = offers(g);
      const owner = id.startsWith("p2") || id.startsWith("f") ? /opponent|p2/ : /self|own|you|p1/;
      take(g, all.find((o) => tail(o) === id) ?? all.find((o) => owner.test(o)) ?? all.find((o) => o === "don-1") ?? all[0]!);
    }
  };
  it("gives a rested DON!! of the opponent to its Character, then one of its own to its Leader", () => {
    const g = start();
    expect([given(g, "f", "p2"), rested(g, "p2"), active(g, "p2")]).toEqual([1, 2, 2]);
    second(g, ME);
    expect([given(g, ME), rested(g, "p1"), active(g, "p1"), rested(g, "p2")]).toEqual([1, 2, 2, 2]);
    expect(canActivate(g, "a")).toBe(false);
  });
  it("FAQ: the second may be the opponent's, to its Leader or Character", () => {
    const g = start();
    second(g, "f2");
    expect([given(g, "f2", "p2"), rested(g, "p2"), rested(g, "p1")]).toEqual([1, 1, 3]);
    const l = start();
    second(l, FOE);
    expect([given(l, FOE, "p2"), rested(l, "p2"), rested(l, "p1")]).toEqual([1, 1, 3]);
  });
  it("may give no second DON!!", () => {
    const g = start();
    decline(g);
    finish(g);
    expect([given(g, ME), given(g, "m"), rested(g, "p1"), rested(g, "p2")]).toEqual([0, 0, 3, 2]);
  });
  it("FAQ: cannot be used when the opponent has no Character or no rested DON!!", () => {
    expect(canActivate(set({ ...field, theirs: [] }), "a")).toBe(false);
    expect(canActivate(set({ ...field, foeDon: { active: 5, leader: 1 } }), "a")).toBe(false);
  });
});

describe("ST32-005 Roronoa Zoro", () => {
  const N = "ST32-005";
  const field = { lead: "OP12-020", hand: [`z:${N}`], theirs: ["two:FIX-002", "three:EB02-029!"] };
  it("the turn it is played attacks Characters, not the Leader", () => {
    const g = set(field);
    play(g, "z");
    decline(g);
    expect([canAttack(g, "z", "three"), canAttack(g, "z", "two"), canAttack(g, "z", FOE)]).toEqual([true, false, false]);
    untilTurn(g, 13);
    expect(canAttack(g, "z", FOE)).toBe(true);
  });
  it("under a Slash Leader rests a Character of cost 2, which it can then attack", () => {
    const g = set({ ...field, theirs: ["two:FIX-002", "act:EB02-029"] });
    play(g, "z");
    expect(targets(g)).toEqual(["two"]);
    take(g, "two");
    expect([isRested(g, "p2", "two"), canAttack(g, "z", "two")]).toEqual([true, true]);
  });
  it("rests nobody under a Leader with another attribute, but still attacks Characters", () => {
    const g = set({ ...field, lead: "FIX-LEADER-R" });
    play(g, "z");
    expect(offers(g)).toEqual([]);
    expect([isRested(g, "p2", "two"), canAttack(g, "z", "three")]).toEqual([false, true]);
  });
});
